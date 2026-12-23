import Peer, { type DataConnection } from 'peerjs';
import { CHASSIS_CATALOG, GLIDER_CATALOG, PLAYER_COLORS, TIRE_CATALOG } from '../game/catalog';
import type {
  ChassisId,
  CourseId,
  GliderId,
  GpStanding,
  NetMessage,
  PlayerLobbyInfo,
  RoomSettings,
  TimeOfDay,
  TireId,
} from '../game/types';

export type NetConnectionStatus = 'idle' | 'connecting' | 'connected' | 'error';

export interface PeerRoomCallbacks {
  onStatusChange: (
    status: NetConnectionStatus,
    errorMsg?: string,
    statusDetail?: string
  ) => void;
  onLobbyUpdate: (players: PlayerLobbyInfo[], settings: RoomSettings, localPlayerId: string) => void;
  onRaceStart: (
    settings: RoomSettings,
    players: PlayerLobbyInfo[],
    seed: number,
    gpCourseIdx?: number,
    gpStandings?: GpStanding[]
  ) => void;
  onRaceMessage: (msg: NetMessage) => void;
  onReturnToLobby: () => void;
}

const ROOM_CODE_LENGTH = 6;
// Unambiguous alphabet explicitly excluding 0, O, 1, I
const ROOM_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const ROOM_DIGITS = '23456789';
const ROOM_ALNUM = ROOM_LETTERS + ROOM_DIGITS;
export const PEER_ID_PREFIX = 'geokart-world-v1-';
const MAX_HUMAN_PLAYERS = 8;
const CONNECT_TIMEOUT_MS = 10000;
const HEARTBEAT_INTERVAL_MS = 4000;

export function normalizeRoomCode(raw: string): string {
  const halfWidth = raw.replace(/[！-～]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0xfee0)
  );
  return halfWidth
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, ROOM_CODE_LENGTH);
}

/** Deterministic shared Peer ID conversion for both host creation and guest connect() */
export function toHostPeerId(rawCode: string): string {
  return `${PEER_ID_PREFIX}${normalizeRoomCode(rawCode)}`;
}

export function formatPeerErrorMessage(errType?: string, rawMessage?: string): string {
  switch (errType) {
    case 'peer-unavailable':
      return 'そのルームコードが見つかりません（ホストが待機中か確認してください）';
    case 'unavailable-id':
      return 'そのコードは既に使用されています。別のコードで作り直してください';
    case 'network':
    case 'server-error':
    case 'socket-error':
    case 'socket-closed':
    case 'disconnected':
      return 'シグナリングサーバーに接続できませんでした。少し待って再試行してください';
    default:
      return `通信エラーが発生しました（${errType || rawMessage || 'unknown'}）`;
  }
}

export function generateRoomCode(): string {
  const chars: string[] = [
    ROOM_LETTERS[Math.floor(Math.random() * ROOM_LETTERS.length)],
    ROOM_LETTERS[Math.floor(Math.random() * ROOM_LETTERS.length)],
    ROOM_DIGITS[Math.floor(Math.random() * ROOM_DIGITS.length)],
    ROOM_DIGITS[Math.floor(Math.random() * ROOM_DIGITS.length)],
    ROOM_ALNUM[Math.floor(Math.random() * ROOM_ALNUM.length)],
    ROOM_ALNUM[Math.floor(Math.random() * ROOM_ALNUM.length)],
  ];
  for (let i = chars.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

function generateClientId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36).slice(-4);
  return `${PEER_ID_PREFIX}${prefix}-${rand}${ts}`;
}

function buildWsRoomUrl(params: Record<string, string>): string | null {
  if (typeof window === 'undefined' || !window.location?.host) return null;
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const query = new URLSearchParams(params).toString();
  return `${proto}//${window.location.host}/ws/room?${query}`;
}

function sanitizeParts(chassisId: ChassisId, tireId: TireId, gliderId: GliderId) {
  return {
    chassisId: CHASSIS_CATALOG.some((c) => c.id === chassisId) ? chassisId : 'pipe',
    tireId: TIRE_CATALOG.some((t) => t.id === tireId) ? tireId : 'standard',
    gliderId: GLIDER_CATALOG.some((g) => g.id === gliderId) ? gliderId : 'super_wing',
  };
}

export const PEER_CONFIG = {
  debug: 1,
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:global.stun.twilio.com:3478' },
    ],
  },
};

interface ClientTransport {
  channel: 'peerjs' | 'ws';
  isOpen: () => boolean;
  send: (msg: NetMessage) => void;
  close: () => void;
}

export class PeerRoomManager {
  private peer: Peer | null = null;
  private isHost = false;
  private localId = '';
  private roomId = '';
  private connections = new Map<string, ClientTransport>();
  private hostConn: DataConnection | null = null;
  private hostWs: WebSocket | null = null;
  private guestWs: WebSocket | null = null;
  private guestTransport: 'peerjs' | 'ws' | null = null;
  private heartbeatTimer: number | null = null;
  private lastPongAt = 0;
  private players: PlayerLobbyInfo[] = [];
  private settings: RoomSettings = {
    courseId: 'tokyo_avenue',
    timeOfDay: 'day',
    laps: 3,
    cpuCount: 3,
    cpuDifficulty: 'normal',
    itemsEnabled: true,
    raceMode: 'single',
  };
  private callbacks: PeerRoomCallbacks;
  private colorCursor = 0;
  private inRace = false;
  private destroyed = false;
  private timers: number[] = [];

  constructor(callbacks: PeerRoomCallbacks) {
    this.callbacks = callbacks;
  }

  getRoomId(): string {
    return this.roomId;
  }
  getLocalId(): string {
    return this.localId;
  }
  getIsHost(): boolean {
    return this.isHost;
  }
  getPlayers(): PlayerLobbyInfo[] {
    return this.players;
  }
  getSettings(): RoomSettings {
    return this.settings;
  }

  private setManagedTimeout(fn: () => void, ms: number): number {
    const id = window.setTimeout(fn, ms);
    this.timers.push(id);
    return id;
  }

  private clearManagedTimers() {
    for (const id of this.timers) {
      window.clearTimeout(id);
      window.clearInterval(id);
    }
    this.timers = [];
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private startHeartbeat() {
    if (this.heartbeatTimer !== null) window.clearInterval(this.heartbeatTimer);
    this.lastPongAt = Date.now();
    this.heartbeatTimer = window.setInterval(() => {
      if (this.destroyed) return;
      const msg: NetMessage = { type: 'ping', ts: Date.now() };
      if (this.isHost) {
        this.broadcast(msg);
      } else {
        this.sendClientToHost(msg);
      }
    }, HEARTBEAT_INTERVAL_MS);
  }

  createRoom(
    hostName: string,
    chassisId: ChassisId,
    tireId: TireId,
    gliderId: GliderId,
    courseId: CourseId = 'tokyo_avenue',
    timeOfDay: TimeOfDay = 'day'
  ): Promise<string> {
    this.destroy();
    this.destroyed = false;
    this.isHost = true;
    this.inRace = false;
    this.colorCursor = 0;
    this.settings = { ...this.settings, courseId, timeOfDay };
    this.callbacks.onStatusChange('connecting', undefined, 'サーバーに接続中...');
    return this.attemptCreateRoom(hostName, chassisId, tireId, gliderId, 0);
  }

  private attemptCreateRoom(
    hostName: string,
    chassisId: ChassisId,
    tireId: TireId,
    gliderId: GliderId,
    attempt: number
  ): Promise<string> {
    const code = generateRoomCode();
    const hostPeerId = toHostPeerId(code);
    this.roomId = code;
    this.localId = hostPeerId;
    console.info(`[PeerJS][Host] creating room code=${code} peerId=${hostPeerId} (attempt=${attempt + 1})`);

    return new Promise((resolve, reject) => {
      let settled = false;
      let peerReady = false;
      let wsReady = false;
      let peerFailed = false;
      let wsFailed = false;
      let lastPeerErrMsg = '';

      const finishSuccess = () => {
        if (settled || this.destroyed) return;
        settled = true;
        this.clearManagedTimers();
        const parts = sanitizeParts(chassisId, tireId, gliderId);
        const hostPlayer: PlayerLobbyInfo = {
          id: hostPeerId,
          name: hostName.trim().slice(0, 14) || 'HOST',
          color: PLAYER_COLORS[0],
          ...parts,
          ready: false,
          isHost: true,
          isCpu: false,
        };
        this.colorCursor = 1;
        this.players = [hostPlayer];
        this.startHeartbeat();
        console.info(`[PeerJS][Host] room ready code=${code} peerReady=${peerReady} wsReady=${wsReady}`);
        this.callbacks.onStatusChange('connected');
        this.callbacks.onLobbyUpdate(this.players, this.settings, this.localId);
        resolve(code);
      };

      const retry = (reason: string) => {
        if (settled || this.destroyed) return;
        settled = true;
        console.warn(`[PeerJS][Host] retrying room creation: ${reason}`);
        this.clearManagedTimers();
        this.cleanupSocketsAndPeer();
        if (attempt >= 3) {
          const msg = reason || 'そのコードは既に使用されています。別のコードで作り直してください';
          this.callbacks.onStatusChange('error', msg);
          reject(new Error(msg));
          return;
        }
        this.callbacks.onStatusChange('connecting', undefined, 'ルームコードを割り当て中...');
        this.attemptCreateRoom(hostName, chassisId, tireId, gliderId, attempt + 1).then(resolve, reject);
      };

      const failAll = (msg: string) => {
        if (settled || this.destroyed) return;
        settled = true;
        console.error(`[PeerJS][Host] room creation failed: ${msg}`);
        this.clearManagedTimers();
        this.cleanupSocketsAndPeer();
        this.callbacks.onStatusChange('error', msg);
        reject(new Error(msg));
      };

      let peer: Peer;
      try {
        peer = new Peer(hostPeerId, PEER_CONFIG);
      } catch (err) {
        const msg = formatPeerErrorMessage(
          undefined,
          err instanceof Error ? err.message : 'Peer init error'
        );
        peerFailed = true;
        lastPeerErrMsg = msg;
        peer = null as unknown as Peer;
      }
      this.peer = peer || null;

      // Same-origin WebSocket relay (runs alongside PeerJS for rock-solid fallback)
      const wsUrl = buildWsRoomUrl({ role: 'host', room: code, clientId: hostPeerId });
      if (wsUrl) {
        try {
          const ws = new WebSocket(wsUrl);
          this.hostWs = ws;
          ws.onmessage = (ev) => {
            if (this.destroyed || this.hostWs !== ws) return;
            try {
              const payload = JSON.parse(String(ev.data)) as {
                kind?: string;
                code?: string;
                fromId?: string;
                clientId?: string;
                msg?: NetMessage;
              };
              if (payload.kind === 'room_ready') {
                wsReady = true;
                console.info(`[WS][Host] relay ready room=${code}`);
                if (peerReady || peerFailed) finishSuccess();
                return;
              }
              if (payload.kind === 'error' && payload.code === 'ROOM_TAKEN') {
                wsFailed = true;
                if (!settled) {
                  retry(formatPeerErrorMessage('unavailable-id'));
                }
                return;
              }
              if (payload.kind === 'msg' && payload.fromId && payload.msg) {
                const senderId = payload.fromId;
                const transport: ClientTransport = {
                  channel: 'ws',
                  isOpen: () => ws.readyState === WebSocket.OPEN,
                  send: (m) => {
                    if (ws.readyState === WebSocket.OPEN) {
                      ws.send(JSON.stringify({ kind: 'send', targetId: senderId, msg: m }));
                    }
                  },
                  close: () => {},
                };
                this.handleHostIncoming(senderId, payload.msg, transport);
                return;
              }
              if (payload.kind === 'guest_left' && payload.clientId) {
                const existing = this.connections.get(payload.clientId);
                if (existing?.channel === 'ws') this.removePlayer(payload.clientId);
              }
            } catch {
              // ignore malformed frame
            }
          };
          ws.onerror = () => {
            wsFailed = true;
            console.warn('[WS][Host] relay error (continuing via PeerJS if available)');
            if (peerFailed) {
              failAll(lastPeerErrMsg || formatPeerErrorMessage('server-error'));
            }
          };
          ws.onclose = () => {
            if (!settled && !wsReady) wsFailed = true;
          };
        } catch {
          wsFailed = true;
        }
      } else {
        wsFailed = true;
      }

      if (peer) {
        peer.on('open', (id) => {
          if (this.destroyed || this.peer !== peer) return;
          peerReady = true;
          console.info(`[PeerJS][Host] peer open id=${id}`);
          finishSuccess();
        });
        peer.on('connection', (conn) => {
          if (this.destroyed || this.peer !== peer) return;
          console.info(`[PeerJS][Host] incoming connection from ${conn.peer}`);
          this.setupHostPeerConnection(conn);
        });
        peer.on('disconnected', () => {
          if (this.destroyed || this.peer !== peer) return;
          console.warn('[PeerJS][Host] disconnected from signaling server; attempting reconnect');
          try {
            peer.reconnect();
          } catch {
            // ignore
          }
        });
        peer.on('error', (err) => {
          if (this.destroyed || this.peer !== peer) return;
          const errType = (err as { type?: string }).type;
          const msg = formatPeerErrorMessage(errType, err.message);
          console.error(`[PeerJS][Host] error type=${errType}`, err);
          lastPeerErrMsg = msg;
          if (errType === 'unavailable-id' && !settled) {
            retry(msg);
            return;
          }
          peerFailed = true;
          if (!settled) {
            if (wsReady) finishSuccess();
            else if (wsFailed) failAll(msg);
          }
        });
      }

      // If WS relay is already ready and PeerJS signaling is slow, allow lobby entry while PeerJS finishes opening
      this.setManagedTimeout(() => {
        if (!settled && wsReady) finishSuccess();
      }, 2200);

      this.setManagedTimeout(() => {
        if (!settled) {
          if (wsReady || peerReady) finishSuccess();
          else failAll('接続がタイムアウトしました。コードを確認して再試行してください');
        }
      }, CONNECT_TIMEOUT_MS);
    });
  }

  joinRoom(
    targetRoomId: string,
    playerName: string,
    chassisId: ChassisId,
    tireId: TireId,
    gliderId: GliderId
  ): Promise<void> {
    // Always destroy any prior Peer instance / sockets before starting a fresh join
    this.destroy();
    this.destroyed = false;
    this.isHost = false;

    const code = normalizeRoomCode(targetRoomId);
    if (code.length !== ROOM_CODE_LENGTH) {
      const msg = '英数字6桁のルームコードを入力してください';
      this.callbacks.onStatusChange('error', msg);
      return Promise.reject(new Error(msg));
    }

    this.roomId = code;
    const myPeerId = generateClientId('guest');
    this.localId = myPeerId;
    this.guestTransport = null;
    const hostPeerId = toHostPeerId(code);

    console.info(`[PeerJS][Guest] joining code=${code} hostPeerId=${hostPeerId} myPeerId=${myPeerId}`);
    this.callbacks.onStatusChange('connecting', undefined, 'サーバーに接続中...');

    const joinReq: NetMessage = {
      type: 'join_request',
      name: playerName.trim().slice(0, 14) || 'RACER',
      chassisId,
      tireId,
      gliderId,
    };

    return new Promise((resolve, reject) => {
      let settled = false;
      let peerUnavailable = false;
      let peerErrored = false;
      let peerErrorMsg = '';
      let wsRoomNotFound = false;
      let wsErrored = false;
      let wsStarted = false;
      let peerRetryInterval: number | null = null;
      let wsRetryInterval: number | null = null;

      const clearIntervals = () => {
        if (peerRetryInterval !== null) window.clearInterval(peerRetryInterval);
        if (wsRetryInterval !== null) window.clearInterval(wsRetryInterval);
        peerRetryInterval = null;
        wsRetryInterval = null;
      };

      const failJoin = (msg: string) => {
        if (settled || this.destroyed) return;
        settled = true;
        console.error(`[PeerJS][Guest] join failed: ${msg}`);
        clearIntervals();
        this.clearManagedTimers();
        this.cleanupSocketsAndPeer();
        this.callbacks.onStatusChange('error', msg);
        reject(new Error(msg));
      };

      const completeJoin = (
        transport: 'peerjs' | 'ws',
        welcomeMsg: Extract<NetMessage, { type: 'welcome' }>
      ) => {
        if (settled || this.destroyed) return;
        settled = true;
        this.guestTransport = transport;
        clearIntervals();
        this.clearManagedTimers();

        // Cleanly close the unused competing transport
        if (transport === 'peerjs' && this.guestWs) {
          const oldWs = this.guestWs;
          this.guestWs = null;
          try {
            oldWs.close();
          } catch {
            // ignore
          }
        } else if (transport === 'ws' && this.hostConn) {
          const oldConn = this.hostConn;
          this.hostConn = null;
          try {
            oldConn.close();
          } catch {
            // ignore
          }
        }

        this.localId = welcomeMsg.playerId;
        this.players = welcomeMsg.players;
        this.settings = welcomeMsg.settings;
        this.startHeartbeat();
        console.info(`[PeerJS][Guest] joined room=${code} via=${transport} playerId=${this.localId}`);
        this.callbacks.onStatusChange('connected');
        this.callbacks.onLobbyUpdate(this.players, this.settings, this.localId);
        resolve();
      };

      const maybeFailEarly = () => {
        if (settled || this.destroyed) return;
        // Only fail early if BOTH channels definitively cannot find or reach the host
        if (peerUnavailable && (wsRoomNotFound || wsErrored)) {
          failJoin(formatPeerErrorMessage('peer-unavailable'));
        } else if (peerErrored && wsErrored) {
          failJoin(peerErrorMsg || formatPeerErrorMessage('network'));
        } else if (peerErrored && wsRoomNotFound) {
          failJoin(peerErrorMsg || formatPeerErrorMessage('peer-unavailable'));
        }
      };

      const startWsFallback = () => {
        if (wsStarted || settled || this.destroyed) return;
        wsStarted = true;
        const wsUrl = buildWsRoomUrl({ role: 'guest', room: code, clientId: myPeerId });
        if (!wsUrl) {
          wsErrored = true;
          maybeFailEarly();
          return;
        }
        try {
          const ws = new WebSocket(wsUrl);
          this.guestWs = ws;
          ws.onmessage = (ev) => {
            if (this.destroyed || this.guestWs !== ws) return;
            try {
              const payload = JSON.parse(String(ev.data)) as {
                kind?: string;
                code?: string;
                msg?: NetMessage;
              };
              if (payload.kind === 'error') {
                if (payload.code === 'ROOM_NOT_FOUND') wsRoomNotFound = true;
                else wsErrored = true;
                maybeFailEarly();
                return;
              }
              if (payload.kind === 'joined') {
                if (!settled) {
                  this.callbacks.onStatusChange('connecting', undefined, 'ホストと接続中...');
                }
                const sendReq = () => {
                  if (!settled && ws.readyState === WebSocket.OPEN) {
                    ws.send(JSON.stringify({ kind: 'send', msg: joinReq }));
                  }
                };
                sendReq();
                wsRetryInterval = window.setInterval(sendReq, 1000);
                this.timers.push(wsRetryInterval);
                return;
              }
              if (payload.kind === 'host_closed') {
                if (!settled) {
                  wsRoomNotFound = true;
                  maybeFailEarly();
                } else if (this.guestTransport === 'ws') {
                  this.callbacks.onStatusChange('error', 'ホストとの接続が切断されました');
                }
                return;
              }
              if (payload.kind === 'msg' && payload.msg) {
                const msg = payload.msg;
                if (msg.type === 'welcome') {
                  completeJoin('ws', msg);
                  return;
                }
                if (msg.type === 'join_rejected') {
                  failJoin(msg.reason);
                  return;
                }
                if (settled && this.guestTransport === 'ws') this.handleClientMessage(msg);
              }
            } catch {
              // ignore
            }
          };
          ws.onerror = () => {
            wsErrored = true;
            maybeFailEarly();
          };
          ws.onclose = () => {
            if (settled && !this.destroyed && this.guestTransport === 'ws') {
              this.callbacks.onStatusChange('error', 'ホストとの接続が切断されました');
            }
          };
        } catch {
          wsErrored = true;
          maybeFailEarly();
        }
      };

      const peer = new Peer(myPeerId, PEER_CONFIG);
      this.peer = peer;

      // CRITICAL: wait for guest peer.on('open') BEFORE calling peer.connect()!
      peer.on('open', (id) => {
        if (this.destroyed || settled || this.peer !== peer) return;
        console.info(`[PeerJS][Guest] signaling open id=${id}; searching for ${hostPeerId}`);
        this.callbacks.onStatusChange('connecting', undefined, 'ルームを検索中...');

        let conn: DataConnection;
        try {
          conn = peer.connect(hostPeerId, { reliable: true, serialization: 'json' });
        } catch (err) {
          peerErrored = true;
          peerErrorMsg = formatPeerErrorMessage(
            undefined,
            err instanceof Error ? err.message : 'connect failed'
          );
          console.error('[PeerJS][Guest] peer.connect threw', err);
          startWsFallback();
          maybeFailEarly();
          return;
        }

        this.hostConn = conn;
        this.callbacks.onStatusChange('connecting', undefined, 'ホストと接続中...');

        conn.on('open', () => {
          if (settled || this.destroyed || this.hostConn !== conn) return;
          console.info(`[PeerJS][Guest] DataConnection open to ${hostPeerId}; sending join_request`);
          const sendJoin = () => {
            if (!settled && !this.destroyed && conn.open) {
              try {
                conn.send(joinReq);
              } catch (err) {
                console.warn('[PeerJS][Guest] failed to send join_request', err);
              }
            }
          };
          sendJoin();
          peerRetryInterval = window.setInterval(sendJoin, 1000);
          this.timers.push(peerRetryInterval);
        });

        conn.on('data', (raw) => {
          if (this.destroyed) return;
          const msg = raw as NetMessage;
          if (msg.type === 'welcome') {
            completeJoin('peerjs', msg);
            return;
          }
          if (msg.type === 'join_rejected') {
            failJoin(msg.reason);
            return;
          }
          if (settled && this.guestTransport === 'peerjs') {
            this.handleClientMessage(msg);
          }
        });

        conn.on('close', () => {
          if (settled && !this.destroyed && this.guestTransport === 'peerjs') {
            this.callbacks.onStatusChange('error', 'ホストとの接続が切断されました');
          }
        });

        conn.on('error', (err) => {
          const errType = (err as { type?: string }).type;
          console.error(`[PeerJS][Guest] connection error type=${errType}`, err);
          peerErrored = true;
          peerErrorMsg = formatPeerErrorMessage(errType, err.message);
          if (!settled) {
            startWsFallback();
            maybeFailEarly();
          }
        });
      });

      peer.on('error', (err) => {
        if (this.destroyed || this.peer !== peer) return;
        const errType = (err as { type?: string }).type;
        const msg = formatPeerErrorMessage(errType, err.message);
        console.error(`[PeerJS][Guest] peer error type=${errType}`, err);
        if (errType === 'peer-unavailable') {
          peerUnavailable = true;
        }
        peerErrored = true;
        peerErrorMsg = msg;
        if (!settled) {
          startWsFallback();
          maybeFailEarly();
        }
      });

      // Kick in same-origin WS relay slightly after PeerJS starts so both NAT-traversal and local relay work seamlessly
      this.setManagedTimeout(() => {
        if (!settled) startWsFallback();
      }, 1200);

      // Strict 10s timeout -> clean destroy & friendly retry prompt
      this.setManagedTimeout(() => {
        if (!settled) {
          failJoin('接続がタイムアウトしました。コードを確認して再試行してください');
        }
      }, CONNECT_TIMEOUT_MS);
    });
  }

  private setupHostPeerConnection(conn: DataConnection) {
    const peerId = conn.peer;
    const pendingOutgoing: NetMessage[] = [];
    let isConnOpen = Boolean(conn.open);

    const flushPending = () => {
      while (pendingOutgoing.length > 0 && conn.open) {
        const next = pendingOutgoing.shift();
        if (!next) break;
        try {
          conn.send(next);
        } catch (err) {
          console.warn(`[PeerJS][Host] send failed to ${peerId}`, err);
        }
      }
    };

    const transport: ClientTransport = {
      channel: 'peerjs',
      isOpen: () => isConnOpen && conn.open,
      send: (m) => {
        if (isConnOpen && conn.open) {
          try {
            conn.send(m);
          } catch (err) {
            console.warn(`[PeerJS][Host] send failed to ${peerId}`, err);
          }
        } else {
          pendingOutgoing.push(m);
        }
      },
      close: () => {
        try {
          conn.close();
        } catch {
          // ignore
        }
      },
    };

    const markOpen = () => {
      if (this.destroyed) return;
      if (isConnOpen) return;
      isConnOpen = true;
      console.info(`[PeerJS][Host] DataConnection open with ${peerId}`);
      flushPending();
    };

    if (conn.open) {
      markOpen();
    } else {
      conn.on('open', markOpen);
    }

    conn.on('data', (raw) => {
      if (this.destroyed) return;
      if (!isConnOpen && conn.open) markOpen();
      this.handleHostIncoming(peerId, raw as NetMessage, transport);
    });

    conn.on('close', () => {
      isConnOpen = false;
      console.info(`[PeerJS][Host] DataConnection closed: ${peerId}`);
      if (this.connections.get(peerId) === transport) {
        this.removePlayer(peerId);
      }
    });

    conn.on('error', (err) => {
      console.warn(`[PeerJS][Host] DataConnection error (${peerId})`, err);
      isConnOpen = false;
      if (this.connections.get(peerId) === transport) {
        this.removePlayer(peerId);
      }
    });
  }

  private handleHostIncoming(playerId: string, msg: NetMessage, transport: ClientTransport) {
    if (msg.type === 'ping') {
      transport.send({ type: 'pong', ts: msg.ts });
      return;
    }
    if (msg.type === 'pong') {
      this.lastPongAt = Date.now();
      return;
    }

    if (msg.type === 'join_request') {
      const existing = this.players.find((p) => p.id === playerId);
      if (!existing && this.inRace) {
        transport.send({ type: 'join_rejected', reason: 'レース進行中のため参加できません' });
        return;
      }
      if (!existing && this.players.length >= MAX_HUMAN_PLAYERS) {
        transport.send({
          type: 'join_rejected',
          reason: `ルームが満員です（最大${MAX_HUMAN_PLAYERS}人）`,
        });
        return;
      }

      // Avoid killing an already-open primary transport when a late duplicate join arrives from fallback
      const prev = this.connections.get(playerId);
      if (!prev || !prev.isOpen() || prev === transport) {
        this.connections.set(playerId, transport);
      }

      const parts = sanitizeParts(msg.chassisId, msg.tireId, msg.gliderId);
      const playerInfo: PlayerLobbyInfo = {
        id: playerId,
        name: msg.name.trim().slice(0, 14) || 'RACER',
        color: existing ? existing.color : PLAYER_COLORS[this.colorCursor++ % PLAYER_COLORS.length],
        ...parts,
        ready: existing ? existing.ready : false,
        isHost: false,
        isCpu: false,
      };
      this.players = existing
        ? this.players.map((p) => (p.id === playerId ? playerInfo : p))
        : [...this.players, playerInfo];

      console.info(
        `[PeerJS][Host] sending welcome to ${playerId} via=${transport.channel} total=${this.players.length}`
      );
      transport.send({
        type: 'welcome',
        playerId,
        players: this.players,
        settings: this.settings,
      });
      this.broadcastLobbyState();
      return;
    }

    if (msg.type === 'player_update') {
      const parts = sanitizeParts(msg.chassisId, msg.tireId, msg.gliderId);
      this.players = this.players.map((p) =>
        p.id === playerId
          ? {
              ...p,
              ...parts,
              ready: msg.ready,
              name: msg.name ? msg.name.trim().slice(0, 14) || p.name : p.name,
            }
          : p
      );
      this.broadcastLobbyState();
      return;
    }

    // Relay live race updates to other clients
    for (const [otherId, t] of this.connections.entries()) {
      if (otherId !== playerId && t.isOpen()) t.send(msg);
    }
    this.callbacks.onRaceMessage(msg);
  }

  private removePlayer(playerId: string) {
    this.connections.delete(playerId);
    const before = this.players.length;
    this.players = this.players.filter((p) => p.id !== playerId);
    if (this.players.length !== before) this.broadcastLobbyState();
  }

  private handleClientMessage(msg: NetMessage) {
    if (msg.type === 'ping') {
      this.sendClientToHost({ type: 'pong', ts: msg.ts });
      return;
    }
    if (msg.type === 'pong') {
      this.lastPongAt = Date.now();
      return;
    }
    if (msg.type === 'lobby_state') {
      this.players = msg.players;
      this.settings = msg.settings;
      this.callbacks.onLobbyUpdate(this.players, this.settings, this.localId);
      return;
    }
    if (msg.type === 'start_race') {
      this.inRace = true;
      this.players = msg.players;
      this.settings = msg.settings;
      this.callbacks.onRaceStart(
        msg.settings,
        msg.players,
        msg.seed,
        msg.gpCourseIdx ?? 0,
        msg.gpStandings ?? []
      );
      return;
    }
    if (msg.type === 'gp_advance') {
      this.inRace = true;
      this.players = msg.players;
      this.settings = msg.settings;
      this.callbacks.onRaceStart(
        msg.settings,
        msg.players,
        msg.seed,
        msg.gpCourseIdx,
        msg.gpStandings
      );
      return;
    }
    if (msg.type === 'return_to_lobby') {
      this.inRace = false;
      this.callbacks.onReturnToLobby();
      return;
    }
    this.callbacks.onRaceMessage(msg);
  }

  private broadcastLobbyState() {
    this.broadcast({ type: 'lobby_state', players: this.players, settings: this.settings });
    this.callbacks.onLobbyUpdate(this.players, this.settings, this.localId);
  }

  private sendClientToHost(msg: NetMessage) {
    if (this.guestTransport === 'peerjs' && this.hostConn?.open) {
      try {
        this.hostConn.send(msg);
      } catch {
        // ignore
      }
    } else if (this.guestTransport === 'ws' && this.guestWs?.readyState === WebSocket.OPEN) {
      try {
        this.guestWs.send(JSON.stringify({ kind: 'send', msg }));
      } catch {
        // ignore
      }
    }
  }

  updateLocalPlayer(
    chassisId: ChassisId,
    tireId: TireId,
    gliderId: GliderId,
    ready: boolean,
    name?: string
  ) {
    const parts = sanitizeParts(chassisId, tireId, gliderId);
    if (this.isHost) {
      this.players = this.players.map((p) =>
        p.id === this.localId ? { ...p, ...parts, ready, name: name ?? p.name } : p
      );
      this.broadcastLobbyState();
    } else {
      this.sendClientToHost({ type: 'player_update', ...parts, ready, name });
    }
  }

  updateHostSettings(next: RoomSettings) {
    if (!this.isHost) return;
    this.settings = next;
    this.broadcastLobbyState();
  }

  hostStartRace(gpCourseIdx = 0, gpStandings: GpStanding[] = []) {
    if (!this.isHost || this.players.length === 0) return;
    this.inRace = true;
    const seed = Math.floor(Math.random() * 100000);
    this.broadcast({
      type: 'start_race',
      settings: this.settings,
      players: this.players,
      seed,
      gpCourseIdx,
      gpStandings,
    });
    this.callbacks.onRaceStart(this.settings, this.players, seed, gpCourseIdx, gpStandings);
  }

  hostAdvanceGpCourse(courseId: CourseId, gpCourseIdx: number, gpStandings: GpStanding[]) {
    if (!this.isHost || this.players.length === 0) return;
    this.inRace = true;
    this.settings = { ...this.settings, courseId, raceMode: 'gp' };
    const seed = Math.floor(Math.random() * 100000);
    this.broadcast({
      type: 'gp_advance',
      settings: this.settings,
      players: this.players,
      gpCourseIdx,
      gpStandings,
      seed,
    });
    this.callbacks.onRaceStart(this.settings, this.players, seed, gpCourseIdx, gpStandings);
  }

  sendRaceMessage(msg: NetMessage) {
    if (this.isHost) this.broadcast(msg);
    else this.sendClientToHost(msg);
  }

  sendReturnToLobby() {
    if (!this.isHost) return;
    this.inRace = false;
    this.players = this.players.map((p) => ({ ...p, ready: false }));
    this.broadcast({ type: 'return_to_lobby' });
    this.broadcastLobbyState();
    this.callbacks.onReturnToLobby();
  }

  private broadcast(msg: NetMessage) {
    for (const t of this.connections.values()) {
      if (t.isOpen()) t.send(msg);
    }
  }

  private cleanupSocketsAndPeer() {
    for (const t of this.connections.values()) {
      try {
        t.close();
      } catch {
        // ignore
      }
    }
    this.connections.clear();
    try {
      this.hostConn?.close();
    } catch {
      // ignore
    }
    try {
      this.hostWs?.close();
    } catch {
      // ignore
    }
    try {
      this.guestWs?.close();
    } catch {
      // ignore
    }
    try {
      this.peer?.destroy();
    } catch {
      // ignore
    }
    this.hostConn = null;
    this.hostWs = null;
    this.guestWs = null;
    this.peer = null;
  }

  destroy() {
    this.destroyed = true;
    this.inRace = false;
    this.guestTransport = null;
    this.clearManagedTimers();
    this.cleanupSocketsAndPeer();
    this.players = [];
  }
}
