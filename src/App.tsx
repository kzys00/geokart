import { useCallback, useEffect, useRef, useState } from 'react';
import { GarageLobby } from './components/GarageLobby';
import { RaceHud } from './components/RaceHud';
import { RaceViewport, type RaceRecorderHandle } from './components/RaceViewport';
import { PauseModal, ResultsModal } from './components/ResultsModal';
import { SettingsModal } from './components/SettingsModal';
import { TitleMenu } from './components/TitleMenu';
import { soundEngine } from './game/audio';
import {
  CPU_NAMES,
  loadSettings,
  PLAYER_COLORS,
  saveSettings,
} from './game/catalog';
import { buildFallbackTrackSync, loadCourseGeoData } from './game/geoEngine';
import { applyRaceToGpStandings, getGpCourseSequence } from './game/gp';
import {
  downloadHighlightClip,
  isRecordingSupported,
  type RecordedHighlightClip,
} from './game/recorder';
import type { ReplayRecording } from './game/replay';
import { getCity, getCourse } from './game/worlds';
import { PeerRoomManager } from './net/peerManager';
import type {
  BuiltTrackData,
  CameraMode,
  ChassisId,
  GameScreen,
  GameSettings,
  GeoLoadProgress,
  GliderId,
  GpStanding,
  NetMessage,
  PlayerLobbyInfo,
  PlayMode,
  RaceHudState,
  RaceResultEntry,
  RoomSettings,
  TireId,
} from './game/types';

const INITIAL_ROOM_SETTINGS: RoomSettings = {
  courseId: 'jp_tokyo',
  timeOfDay: 'day',
  laps: 3,
  cpuCount: 3,
  cpuDifficulty: 'normal',
  itemsEnabled: true,
  raceMode: 'single',
};

const INITIAL_HUD: RaceHudState = {
  countdown: 3,
  rank: 1,
  totalRacers: 4,
  lap: 1,
  totalLaps: 3,
  finalLapBannerTimer: 0,
  lapBannerTimer: 0,
  lapBannerText: '',
  coins: 0,
  speedKmh: 0,
  itemSlot1: null,
  itemSlot2: null,
  itemCharges: 0,
  rouletteActive: false,
  rouletteDisplay: null,
  boostActive: false,
  starActive: false,
  spinActive: false,
  rocketState: 'none',
  gliding: false,
  driftTier: 0,
  wrongWay: false,
  elapsedMs: 0,
  localFinished: false,
  finishedCount: 0,
  localFinishTimeMs: null,
  dataSourceLabel: '',
  minimapKarts: [],
  nameplates: [],
};

function buildRaceRoster(
  humanPlayers: PlayerLobbyInfo[],
  cpuCount: number
): PlayerLobbyInfo[] {
  const roster = [...humanPlayers];
  const chassisChoices: ChassisId[] = ['pipe', 'aero_gt', 'street_b', 'hyper_f1', 'off_quad'];
  const tireChoices: TireId[] = ['standard', 'slick_pro', 'offroad', 'roller_mini', 'cyber_disc'];
  const gliderChoices: GliderId[] = ['super_wing', 'cloud_kite', 'cyber_delta', 'gold_paraglider'];

  for (let i = 0; i < cpuCount && roster.length < 8; i++) {
    roster.push({
      id: `cpu_${i}`,
      name: CPU_NAMES[i % CPU_NAMES.length],
      color: PLAYER_COLORS[(roster.length) % PLAYER_COLORS.length],
      chassisId: chassisChoices[(i + 1) % chassisChoices.length],
      tireId: tireChoices[(i + 2) % tireChoices.length],
      gliderId: gliderChoices[i % gliderChoices.length],
      ready: true,
      isHost: false,
      isCpu: true,
    });
  }
  return roster;
}

export default function App() {
  const autostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [screen, setScreen] = useState<GameScreen>(autostart ? 'playing' : 'title');
  const [playMode, setPlayMode] = useState<PlayMode>('solo');
  const [playerName, setPlayerName] = useState('GEO RACER');
  const [chassisId, setChassisId] = useState<ChassisId>('pipe');
  const [tireId, setTireId] = useState<TireId>('standard');
  const [gliderId, setGliderId] = useState<GliderId>('super_wing');
  const [isReady, setIsReady] = useState(false);

  const [roomSettings, setRoomSettings] = useState<RoomSettings>(INITIAL_ROOM_SETTINGS);
  const [roomId, setRoomId] = useState('');
  const [localPlayerId, setLocalPlayerId] = useState('local_p1');
  const [cameraMode, setCameraMode] = useState<CameraMode>('chase');
  const [spectateTargetId, setSpectateTargetId] = useState('local_p1');
  const [isRecording, setIsRecording] = useState(false);
  const [recordElapsedSec, setRecordElapsedSec] = useState(0);
  const [recordError, setRecordError] = useState<string | null>(null);
  const [recordedClip, setRecordedClip] = useState<RecordedHighlightClip | null>(null);
  const [replayRecording, setReplayRecording] = useState<ReplayRecording | null>(null);
  const [replayActive, setReplayActive] = useState(false);
  const [replayExportToken, setReplayExportToken] = useState(0);
  const [replayExporting, setReplayExporting] = useState(false);
  const [replayExportError, setReplayExportError] = useState<string | null>(null);
  const recorderHandleRef = useRef<RaceRecorderHandle | null>(null);
  const recordingSupported = isRecordingSupported();
  const [lobbyPlayers, setLobbyPlayers] = useState<PlayerLobbyInfo[]>([
    {
      id: 'local_p1',
      name: 'GEO RACER',
      color: PLAYER_COLORS[0],
      chassisId: 'pipe',
      tireId: 'standard',
      gliderId: 'super_wing',
      ready: false,
      isHost: true,
      isCpu: false,
    },
  ]);

  useEffect(() => {
    setSpectateTargetId(localPlayerId);
  }, [localPlayerId]);

  useEffect(() => {
    soundEngine.setCourseId(roomSettings.courseId);
  }, [roomSettings.courseId]);

  useEffect(() => {
    if (!isRecording) return;
    const t = window.setInterval(() => {
      const handle = recorderHandleRef.current;
      if (handle?.isRecording()) {
        setRecordElapsedSec(handle.getElapsedSec());
      }
    }, 250);
    return () => window.clearInterval(t);
  }, [isRecording]);

  useEffect(() => {
    return () => {
      if (recordedClip?.url) URL.revokeObjectURL(recordedClip.url);
    };
  }, [recordedClip]);

  const handleToggleRecord = useCallback(async () => {
    const handle = recorderHandleRef.current;
    if (!handle) {
      setRecordError('録画エンジンが準備中です。少し待ってからお試しください。');
      return;
    }
    setRecordError(null);
    if (handle.isRecording()) {
      try {
        const clip = await handle.stop();
        setIsRecording(false);
        setRecordElapsedSec(0);
        setRecordedClip((prev) => {
          if (prev?.url) URL.revokeObjectURL(prev.url);
          return clip;
        });
        downloadHighlightClip(clip, roomSettings.courseId);
      } catch (err) {
        setIsRecording(false);
        setRecordElapsedSec(0);
        setRecordError(err instanceof Error ? err.message : '録画の保存に失敗しました。');
      }
    } else {
      try {
        handle.start();
        setIsRecording(true);
        setRecordElapsedSec(0);
      } catch (err) {
        setIsRecording(false);
        setRecordError(err instanceof Error ? err.message : '録画を開始できませんでした。');
      }
    }
  }, [roomSettings.courseId]);

  const [gameSettings, setGameSettings] = useState<GameSettings>(() => loadSettings());
  const [showSettings, setShowSettings] = useState(false);
  const [netStatus, setNetStatus] = useState<'idle' | 'connecting' | 'connected' | 'error'>('idle');
  const [netError, setNetError] = useState<string | null>(null);
  const [netStage, setNetStage] = useState<string | null>(null);

  const [activeTrack, setActiveTrack] = useState<BuiltTrackData | null>(() =>
    autostart ? buildFallbackTrackSync('jp_tokyo') : null
  );
  const [raceRoster, setRaceRoster] = useState<PlayerLobbyInfo[]>(() =>
    autostart ? buildRaceRoster(lobbyPlayers, 3) : []
  );
  const [loadProgress, setLoadProgress] = useState<GeoLoadProgress>({
    stage: 'road',
    label: 'コースデータを準備中...',
    pct: 0,
    detail: '',
  });
  const [raceSessionId, setRaceSessionId] = useState(1);
  const [hud, setHud] = useState<RaceHudState>(INITIAL_HUD);
  const [results, setResults] = useState<RaceResultEntry[]>([]);
  const [gpCourseIdx, setGpCourseIdx] = useState(0);
  const [gpStandings, setGpStandings] = useState<GpStanding[]>([]);

  const peerManagerRef = useRef<PeerRoomManager | null>(null);
  const raceNetHandlerRef = useRef<((msg: NetMessage) => void) | null>(null);
  const touchStateRef = useRef({
    left: false,
    right: false,
    forward: false,
    drift: false,
    itemJustPressed: false,
  });

  const registerNetHandler = useCallback((fn: (msg: NetMessage) => void) => {
    raceNetHandlerRef.current = fn;
  }, []);

  // Sync body[data-state]
  useEffect(() => {
    document.body.dataset.state = screen;
  }, [screen]);

  // Sync audio mute & volume
  useEffect(() => {
    soundEngine.setMuted(gameSettings.muted);
    soundEngine.setVolume(gameSettings.volume);
  }, [gameSettings.muted, gameSettings.volume]);

  // BGM mode & world-region routing
  useEffect(() => {
    const city = getCity(getCourse(roomSettings.courseId).cityId);
    soundEngine.setRegion(city.region);
    if (screen === 'title') soundEngine.setBgmMode('title');
    else if (screen === 'lobby' || screen === 'loading') soundEngine.setBgmMode('garage');
    else if (screen === 'playing') soundEngine.setBgmMode('race');
    else if (screen === 'gameover') soundEngine.setBgmMode('results');
    else soundEngine.setBgmMode('none');
  }, [screen, roomSettings.courseId]);

  // Keyboard shortcuts (Esc / P pause, M mute)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'KeyM') {
        setGameSettings((prev) => {
          const next = { ...prev, muted: !prev.muted };
          saveSettings(next);
          return next;
        });
      }
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (showSettings) {
          setShowSettings(false);
          return;
        }
        setScreen((prev) => (prev === 'playing' ? 'paused' : prev === 'paused' ? 'playing' : prev));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showSettings]);

  const launchRace = useCallback(
    async (settings: RoomSettings, humanList: PlayerLobbyInfo[], skipNetwork = false) => {
      setScreen('loading');
      setHud(INITIAL_HUD);
      setResults([]);
      setReplayRecording(null);
      setReplayActive(false);
      setReplayExporting(false);
      setReplayExportError(null);
      const courseMeta = getCourse(settings.courseId);
      setLoadProgress({
        stage: 'road',
        label: 'Fetching Real Map Data...（道路・建物データを取得中）',
        pct: 12,
        detail: `${courseMeta.cityNameJa} · ${courseMeta.courseNameJa}`,
      });

      const built = await loadCourseGeoData(settings.courseId, setLoadProgress, skipNetwork);
      const roster = buildRaceRoster(humanList, settings.cpuCount);
      setActiveTrack(built);
      setRaceRoster(roster);
      setRaceSessionId((id) => id + 1);
      setScreen('playing');
    },
    []
  );

  const ensurePeerManager = () => {
    if (peerManagerRef.current) return peerManagerRef.current;
    const mgr = new PeerRoomManager({
      onStatusChange: (status, err, detail) => {
        setNetStatus(status);
        if (err) {
          setNetError(err);
        } else if (status === 'connected' || status === 'idle') {
          setNetError(null);
        }
        setNetStage(status === 'connecting' ? (detail ?? 'サーバーに接続中...') : null);
      },
      onLobbyUpdate: (p, s, lid) => {
        setLobbyPlayers(p);
        setRoomSettings(s);
        setLocalPlayerId(lid);
      },
      onRaceStart: (s, p, _seed, incomingGpIdx = 0, incomingGpStandings = []) => {
        setGpCourseIdx(incomingGpIdx);
        setGpStandings(incomingGpStandings);
        setRoomSettings(s);
        launchRace(s, p);
      },
      onRaceMessage: (msg) => {
        raceNetHandlerRef.current?.(msg);
      },
      onReturnToLobby: () => {
        setGpCourseIdx(0);
        setGpStandings([]);
        setScreen('lobby');
      },
    });
    peerManagerRef.current = mgr;
    return mgr;
  };

  const handlePlaySolo = () => {
    soundEngine.unlock();
    soundEngine.playClick();
    peerManagerRef.current?.destroy();
    peerManagerRef.current = null;
    setRoomId('');
    setPlayMode('solo');
    const soloP: PlayerLobbyInfo = {
      id: 'local_p1',
      name: playerName.trim() || 'GEO RACER',
      color: PLAYER_COLORS[0],
      chassisId,
      tireId,
      gliderId,
      ready: true,
      isHost: true,
      isCpu: false,
    };
    setLocalPlayerId('local_p1');
    setLobbyPlayers([soloP]);
    setNetError(null);
    setNetStage(null);
    setScreen('lobby');
  };

  const handleCreateRoom = async () => {
    soundEngine.unlock();
    soundEngine.playClick();
    setNetError(null);
    setNetStage('サーバーに接続中...');
    setPlayMode('host');
    const mgr = ensurePeerManager();
    try {
      const code = await mgr.createRoom(
        playerName.trim() || 'HOST',
        chassisId,
        tireId,
        gliderId,
        roomSettings.courseId,
        roomSettings.timeOfDay
      );
      setRoomId(code);
      setNetStage(null);
      setScreen('lobby');
    } catch (err) {
      setNetStage(null);
      setNetError(err instanceof Error ? err.message : 'ルーム作成に失敗しました');
    }
  };

  const handleJoinRoom = async (code: string) => {
    soundEngine.unlock();
    soundEngine.playClick();
    setNetError(null);
    setNetStage('サーバーに接続中...');
    setPlayMode('client');
    const mgr = ensurePeerManager();
    try {
      await mgr.joinRoom(code, playerName.trim() || 'RACER', chassisId, tireId, gliderId);
      setRoomId(mgr.getRoomId());
      setNetStage(null);
      setScreen('lobby');
    } catch (err) {
      setNetStage(null);
      setNetError(err instanceof Error ? err.message : 'ルーム参加に失敗しました');
    }
  };

  const handlePartsChange = (c: ChassisId, t: TireId, g: GliderId) => {
    setChassisId(c);
    setTireId(t);
    setGliderId(g);
    if (playMode === 'solo') {
      setLobbyPlayers((prev) =>
        prev.map((p) => (p.id === localPlayerId ? { ...p, chassisId: c, tireId: t, gliderId: g } : p))
      );
    } else {
      peerManagerRef.current?.updateLocalPlayer(c, t, g, isReady, playerName.trim());
    }
  };

  const handleUpdateSettings = (next: RoomSettings) => {
    setRoomSettings(next);
    if (playMode === 'host') {
      peerManagerRef.current?.updateHostSettings(next);
    }
  };

  const handleToggleReady = () => {
    const nextReady = !isReady;
    setIsReady(nextReady);
    peerManagerRef.current?.updateLocalPlayer(chassisId, tireId, gliderId, nextReady, playerName.trim());
  };

  const handleStartRace = () => {
    soundEngine.unlock();
    soundEngine.playClick();
    if (roomSettings.raceMode === 'gp') {
      const cityId = getCourse(roomSettings.courseId).cityId;
      const firstCourse = getGpCourseSequence(cityId)[0] ?? roomSettings.courseId;
      const gpSettings: RoomSettings = { ...roomSettings, courseId: firstCourse, raceMode: 'gp' };
      setRoomSettings(gpSettings);
      setGpCourseIdx(0);
      setGpStandings([]);
      if (playMode === 'host') {
        peerManagerRef.current?.updateHostSettings(gpSettings);
        peerManagerRef.current?.hostStartRace(0, []);
      } else {
        launchRace(gpSettings, lobbyPlayers);
      }
      return;
    }
    setGpCourseIdx(0);
    setGpStandings([]);
    if (playMode === 'host') {
      peerManagerRef.current?.hostStartRace(0, []);
    } else {
      launchRace(roomSettings, lobbyPlayers);
    }
  };

  const handleNextGpCourse = () => {
    soundEngine.unlock();
    soundEngine.playClick();
    const cityId = getCourse(roomSettings.courseId).cityId;
    const seq = getGpCourseSequence(cityId);
    const nextIdx = gpCourseIdx + 1;
    const nextCourseId = seq[nextIdx];
    if (!nextCourseId) return;
    const nextSettings: RoomSettings = { ...roomSettings, courseId: nextCourseId, raceMode: 'gp' };
    setRoomSettings(nextSettings);
    setGpCourseIdx(nextIdx);
    if (playMode === 'host') {
      peerManagerRef.current?.hostAdvanceGpCourse(nextCourseId, nextIdx, gpStandings);
    } else {
      launchRace(nextSettings, lobbyPlayers);
    }
  };

  const handleBackTitle = () => {
    peerManagerRef.current?.destroy();
    peerManagerRef.current = null;
    setRoomId('');
    setIsReady(false);
    setGpCourseIdx(0);
    setGpStandings([]);
    setReplayRecording(null);
    setReplayActive(false);
    setReplayExporting(false);
    setReplayExportError(null);
    setNetStage(null);
    setScreen('title');
  };

  const handleToggleMute = () => {
    setGameSettings((prev) => {
      const next = { ...prev, muted: !prev.muted };
      saveSettings(next);
      return next;
    });
  };

  const handleTouchInput = (
    key: 'left' | 'right' | 'forward' | 'drift' | 'item',
    pressed: boolean
  ) => {
    if (key === 'item') {
      if (pressed) touchStateRef.current.itemJustPressed = true;
    } else {
      touchStateRef.current[key] = pressed;
    }
  };

  return (
    <div className="w-screen h-[100dvh] overflow-hidden bg-slate-950 text-slate-50 relative">
      {screen === 'title' && (
        <TitleMenu
          playerName={playerName}
          onPlayerNameChange={setPlayerName}
          chassisId={chassisId}
          tireId={tireId}
          gliderId={gliderId}
          muted={gameSettings.muted}
          onToggleMute={handleToggleMute}
          onOpenSettings={() => setShowSettings(true)}
          onPlaySolo={handlePlaySolo}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          netError={netError}
          connecting={netStatus === 'connecting'}
          statusDetail={netStage}
        />
      )}

      {screen === 'lobby' && (
        <GarageLobby
          playMode={playMode}
          roomId={roomId}
          localPlayerId={localPlayerId}
          players={lobbyPlayers}
          roomSettings={roomSettings}
          chassisId={chassisId}
          tireId={tireId}
          gliderId={gliderId}
          isReady={isReady}
          onChangeParts={handlePartsChange}
          onUpdateSettings={handleUpdateSettings}
          onToggleReady={handleToggleReady}
          onStartRace={handleStartRace}
          onBackTitle={handleBackTitle}
        />
      )}

      {screen === 'loading' && (
        <div className="w-full h-full flex flex-col items-center justify-center bg-slate-950 p-6 gap-5">
          <div className="font-display text-4xl font-black italic text-white">
            GEO KART <span className="text-sky-400">WORLD</span>
          </div>
          <div className="w-full max-w-md rounded-xl bg-slate-900 border border-sky-400/35 p-6 flex flex-col gap-3">
            <div className="text-sm font-black text-amber-300">{loadProgress.label}</div>
            <div className="h-3 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-sky-400 transition-all duration-300"
                style={{ width: `${loadProgress.pct}%` }}
              />
            </div>
            <div className="text-xs font-bold text-slate-400">{loadProgress.detail}</div>
          </div>
        </div>
      )}

      {(screen === 'playing' || screen === 'paused' || screen === 'gameover') && activeTrack && (
        <>
          <RaceViewport
            key={`${activeTrack.courseId}_${raceSessionId}`}
            track={activeTrack}
            players={raceRoster}
            localPlayerId={localPlayerId}
            roomSettings={roomSettings}
            gameSettings={gameSettings}
            paused={screen === 'paused'}
            cameraMode={cameraMode}
            spectateTargetId={spectateTargetId}
            recorderHandleRef={recorderHandleRef}
            touchStateRef={touchStateRef}
            onHudUpdate={setHud}
            onRaceFinish={async (res, replay) => {
              if (recorderHandleRef.current?.isRecording()) {
                try {
                  const clip = await recorderHandleRef.current.stop();
                  setIsRecording(false);
                  setRecordElapsedSec(0);
                  setRecordedClip((prev) => {
                    if (prev?.url) URL.revokeObjectURL(prev.url);
                    return clip;
                  });
                } catch {
                  setIsRecording(false);
                }
              }
              setReplayRecording(replay);
              setReplayActive(false);
              setReplayExporting(false);
              setReplayExportError(null);
              setResults(res);
              if (roomSettings.raceMode === 'gp') {
                setGpStandings((prev) => applyRaceToGpStandings(prev, res));
              }
              setScreen('gameover');
            }}
            onSendNet={(msg) => peerManagerRef.current?.sendRaceMessage(msg)}
            registerNetHandler={registerNetHandler}
            replayRecording={replayRecording}
            replayActive={replayActive}
            replayExportToken={replayExportToken}
            onReplayExportDone={(clip) => {
              setReplayExporting(false);
              setReplayExportError(null);
              setRecordedClip((prev) => {
                if (prev?.url) URL.revokeObjectURL(prev.url);
                return clip;
              });
              downloadHighlightClip(clip, roomSettings.courseId);
            }}
            onReplayExportError={(msg) => {
              setReplayExporting(false);
              setReplayExportError(msg);
            }}
          />
          {screen !== 'gameover' && (
            <RaceHud
              hud={hud}
              track={activeTrack}
              racers={raceRoster}
              muted={gameSettings.muted}
              cameraMode={cameraMode}
              spectateTargetId={spectateTargetId}
              recordingSupported={recordingSupported}
              isRecording={isRecording}
              recordElapsedSec={recordElapsedSec}
              recordError={recordError}
              onChangeCameraMode={setCameraMode}
              onChangeSpectateTarget={setSpectateTargetId}
              onToggleRecord={handleToggleRecord}
              onToggleMute={handleToggleMute}
              onPause={() => setScreen('paused')}
              onTouchInput={handleTouchInput}
            />
          )}
        </>
      )}

      {screen === 'paused' && (
        <PauseModal
          canRestart={playMode === 'solo' && roomSettings.raceMode !== 'gp'}
          onResume={() => setScreen('playing')}
          onRestart={() => launchRace(roomSettings, lobbyPlayers, true)}
          onReturnGarage={() => {
            setGpCourseIdx(0);
            setGpStandings([]);
            setReplayRecording(null);
            setReplayActive(false);
            setReplayExporting(false);
            setReplayExportError(null);
            if (playMode === 'host') peerManagerRef.current?.sendReturnToLobby();
            setScreen('lobby');
          }}
          onBackTitle={handleBackTitle}
        />
      )}

      {screen === 'gameover' && (
        <ResultsModal
          results={results}
          raceMode={roomSettings.raceMode}
          cityNameJa={getCity(getCourse(roomSettings.courseId).cityId).nameJa}
          courseNameJa={`${getCourse(roomSettings.courseId).cityNameJa} · ${getCourse(roomSettings.courseId).courseNameJa}`}
          gpCourseIdx={gpCourseIdx}
          gpStandings={gpStandings}
          isHost={playMode === 'solo' || playMode === 'host'}
          canRestart={playMode === 'solo' && roomSettings.raceMode !== 'gp'}
          recordedClip={recordedClip}
          replayRecording={replayRecording}
          replayActive={replayActive}
          replayExporting={replayExporting}
          replayExportError={replayExportError}
          cameraMode={cameraMode}
          spectateTargetId={spectateTargetId}
          onChangeCameraMode={setCameraMode}
          onChangeSpectateTarget={setSpectateTargetId}
          onToggleReplayPreview={() => setReplayActive((v) => !v)}
          onExportReplayVideo={() => {
            if (!replayRecording || replayExporting) return;
            setReplayExporting(true);
            setReplayExportError(null);
            setReplayActive(true);
            setReplayExportToken((t) => t + 1);
          }}
          onDownloadClip={() => {
            if (recordedClip) downloadHighlightClip(recordedClip, roomSettings.courseId);
          }}
          onNextGpCourse={handleNextGpCourse}
          onPlayAgain={() => {
            if (roomSettings.raceMode === 'gp') {
              handleStartRace();
            } else {
              launchRace(roomSettings, lobbyPlayers, true);
            }
          }}
          onReturnGarage={() => {
            setGpCourseIdx(0);
            setGpStandings([]);
            setReplayRecording(null);
            setReplayActive(false);
            setReplayExporting(false);
            setReplayExportError(null);
            if (playMode === 'host') peerManagerRef.current?.sendReturnToLobby();
            setScreen('lobby');
          }}
          onBackTitle={handleBackTitle}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={gameSettings}
          onChange={(next) => {
            setGameSettings(next);
            saveSettings(next);
          }}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
