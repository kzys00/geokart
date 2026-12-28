import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from '../game/audio';
import { getCoursePalette } from '../game/cityPalettes';
import { sampleNearestTrackPoint } from '../game/geoEngine';
import {
  buildKartMesh,
  buildTrackWorldMesh,
  createBananaMesh,
  createCoinMesh,
  createItemBoxMesh,
  createShellMesh,
  type KartMeshRig,
} from '../game/models';
import {
  computeAutopilotInput,
  computeCpuInput,
  createInitialKarts,
  createTrackCoins,
  createTrackItemBoxes,
  evaluateRocketStart,
  resolveKartCollisions,
  stepHazardsAndProjectiles,
  stepItemBoxesAndCoins,
  stepKartPhysics,
  updateRaceRankings,
} from '../game/physics';
import { RaceVideoRecorder, type RecordedHighlightClip } from '../game/recorder';
import { RaceReplayBuffer, sampleReplayFrame, type ReplayRecording } from '../game/replay';
import { getCity } from '../game/worlds';
import type {
  BuiltTrackData,
  CameraMode,
  GameSettings,
  HazardEntity,
  InputState,
  KartState,
  NameplateProjection,
  NetMessage,
  PlayerLobbyInfo,
  ProjectileEntity,
  RaceHudState,
  RaceResultEntry,
  RoomSettings,
} from '../game/types';

export interface RaceRecorderHandle {
  start: () => void;
  stop: () => Promise<RecordedHighlightClip>;
  isRecording: () => boolean;
  getElapsedSec: () => number;
}

interface RaceViewportProps {
  track: BuiltTrackData;
  players: PlayerLobbyInfo[];
  localPlayerId: string;
  roomSettings: RoomSettings;
  gameSettings: GameSettings;
  paused: boolean;
  cameraMode: CameraMode;
  spectateTargetId: string;
  recorderHandleRef: React.MutableRefObject<RaceRecorderHandle | null>;
  touchStateRef: React.MutableRefObject<{
    left: boolean;
    right: boolean;
    forward: boolean;
    drift: boolean;
    itemJustPressed: boolean;
  }>;
  onHudUpdate: (hud: RaceHudState) => void;
  onRaceFinish: (results: RaceResultEntry[], replay: ReplayRecording) => void;
  onSendNet: (msg: NetMessage) => void;
  registerNetHandler: (fn: (msg: NetMessage) => void) => void;
  replayRecording?: ReplayRecording | null;
  replayActive?: boolean;
  replayExportToken?: number;
  onReplayExportDone?: (clip: RecordedHighlightClip) => void;
  onReplayExportError?: (msg: string) => void;
}

const POST_FINISH_WAIT_MAX_SEC = 25.0;
const _camPos = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camFwd = new THREE.Vector3();
const _projVec = new THREE.Vector3();

export function RaceViewport({
  track,
  players,
  localPlayerId,
  roomSettings,
  gameSettings,
  paused,
  cameraMode,
  spectateTargetId,
  recorderHandleRef,
  touchStateRef,
  onHudUpdate,
  onRaceFinish,
  onSendNet,
  registerNetHandler,
  replayRecording = null,
  replayActive = false,
  replayExportToken = 0,
  onReplayExportDone,
  onReplayExportError,
}: RaceViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const settingsRef = useRef(gameSettings);
  settingsRef.current = gameSettings;
  const cameraModeRef = useRef<CameraMode>(cameraMode);
  cameraModeRef.current = cameraMode;
  const spectateIdRef = useRef<string>(spectateTargetId);
  spectateIdRef.current = spectateTargetId;
  const onHudRef = useRef(onHudUpdate);
  onHudRef.current = onHudUpdate;
  const onFinishRef = useRef(onRaceFinish);
  onFinishRef.current = onRaceFinish;
  const onSendNetRef = useRef(onSendNet);
  onSendNetRef.current = onSendNet;
  const replayDataRef = useRef<ReplayRecording | null>(replayRecording);
  replayDataRef.current = replayRecording;
  const replayActiveRef = useRef(replayActive);
  replayActiveRef.current = replayActive;
  const replayExportTokenRef = useRef(replayExportToken);
  replayExportTokenRef.current = replayExportToken;
  const onReplayExportDoneRef = useRef(onReplayExportDone);
  onReplayExportDoneRef.current = onReplayExportDone;
  const onReplayExportErrorRef = useRef(onReplayExportError);
  onReplayExportErrorRef.current = onReplayExportError;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const city = getCity(track.cityId);
    soundEngine.setRegion(city.region);
    soundEngine.setCourseId(track.courseId);

    const tod = roomSettings.timeOfDay;
    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const getViewportSize = () => {
      const w = Math.max(1, container.clientWidth || window.innerWidth);
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      return { w, h, aspect: w / h, isPortrait: h > w };
    };

    const cityPalette = getCoursePalette(track.courseId);
    const scene = new THREE.Scene();
    const skyColor =
      tod === 'night'
        ? cityPalette.skyNight
        : tod === 'sunset'
          ? cityPalette.skySunset
          : cityPalette.skyDay;
    const fogColor =
      tod === 'night'
        ? cityPalette.fogNight
        : tod === 'sunset'
          ? cityPalette.fogSunset
          : cityPalette.fogDay;
    scene.background = new THREE.Color(skyColor);
    scene.fog = new THREE.FogExp2(fogColor, tod === 'night' ? 0.0017 : 0.00082);

    const initSize = getViewportSize();
    const baseFov = initSize.isPortrait ? 60 : 48;
    const camera = new THREE.PerspectiveCamera(baseFov, initSize.aspect, 0.5, 1400);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true, // ensures rock-solid captureStream frames for video export
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = tod === 'night' ? 1.15 : 0.92;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(initSize.w, initSize.h);
    container.appendChild(renderer.domElement);

    // Wire MediaRecorder handle tapping WebGL canvas + Web Audio mixed output!
    const recorder = new RaceVideoRecorder();
    recorderHandleRef.current = {
      start: () => {
        soundEngine.unlock();
        recorder.start({
          canvas: renderer.domElement,
          audioStream: soundEngine.getAudioStream(),
          fps: 30,
          videoBitsPerSecond: 2_400_000,
          audioBitsPerSecond: 128_000,
        });
      },
      stop: () => recorder.stop(),
      isRecording: () => recorder.isRecording,
      getElapsedSec: () => recorder.elapsedSec,
    };

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    if ('environmentIntensity' in scene) {
      (scene as THREE.Scene & { environmentIntensity: number }).environmentIntensity =
        tod === 'night' ? 0.45 : 0.35;
    }
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(
      tod === 'night' ? '#93c5fd' : tod === 'sunset' ? '#fde68a' : '#e0f2fe',
      tod === 'night' ? '#1e293b' : tod === 'sunset' ? '#6b4f47' : '#556873',
      tod === 'night' ? 0.92 : tod === 'sunset' ? 0.95 : 1.02
    );
    const key = new THREE.DirectionalLight(
      tod === 'night' ? '#bfdbfe' : tod === 'sunset' ? '#fdba74' : '#fffaf0',
      tod === 'night' ? 0.95 : tod === 'sunset' ? 1.32 : 1.42
    );
    key.position.set(110, tod === 'sunset' ? 85 : 185, 95);
    if (!isSoftwareGl) {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.left = -90;
      key.shadow.camera.right = 90;
      key.shadow.camera.top = 90;
      key.shadow.camera.bottom = -90;
      key.shadow.bias = -0.0005;
    }
    scene.add(hemi, key);

    const world = buildTrackWorldMesh(
      track,
      city,
      tod,
      renderer.capabilities.getMaxAnisotropy()
    );
    scene.add(world.group);

    // Simulation state
    const karts: KartState[] = createInitialKarts(track, players, localPlayerId);
    const boxes = createTrackItemBoxes(track);
    const coins = createTrackCoins(track);
    const hazards: HazardEntity[] = [];
    const projectiles: ProjectileEntity[] = [];

    // Kart 3D rigs
    const kartRigs = new Map<string, KartMeshRig>();
    for (const k of karts) {
      const rig = buildKartMesh(k.chassisId, k.tireId, k.gliderId, k.color);
      rig.root.position.set(k.x, k.y, k.z);
      rig.root.rotation.y = k.heading;
      scene.add(rig.root);
      kartRigs.set(k.id, rig);
    }

    // Crisp white 3D slipstream wind-streak lines ahead of the focused kart
    const slipGroup = new THREE.Group();
    const slipMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
    });
    const slipGeo = new THREE.CylinderGeometry(0.035, 0.015, 2.8, 5);
    slipGeo.rotateX(Math.PI / 2);
    const slipStreaks: Array<{ mesh: THREE.Mesh; baseX: number; baseY: number; phase: number }> = [];
    for (let i = 0; i < 10; i++) {
      const mesh = new THREE.Mesh(slipGeo, slipMat);
      const side = i % 2 === 0 ? -1 : 1;
      const baseX = side * (1.2 + (i % 5) * 0.48);
      const baseY = 0.55 + ((i * 0.37) % 1.45);
      mesh.position.set(baseX, baseY, 4 + i * 0.7);
      slipGroup.add(mesh);
      slipStreaks.push({ mesh, baseX, baseY, phase: i * 0.65 });
    }
    slipGroup.visible = false;
    scene.add(slipGroup);

    // Lightweight transient 3D FX system (expanding rings, sparkles, finish confetti)
    const fxRingGeo = new THREE.RingGeometry(0.65, 1.0, 24);
    fxRingGeo.rotateX(-Math.PI / 2);
    const fxSparkGeo = new THREE.OctahedronGeometry(0.26, 0);
    const fxConfettiGeo = new THREE.PlaneGeometry(0.42, 0.24);
    const fxMaterials: THREE.Material[] = [];
    const activeFx: Array<{
      mesh: THREE.Mesh;
      vx: number;
      vy: number;
      vz: number;
      rotV: number;
      age: number;
      maxAge: number;
      kind: 'ring' | 'spark' | 'confetti';
      maxRadius?: number;
      mat: THREE.MeshBasicMaterial;
    }> = [];

    const spawnBurstRing = (x: number, y: number, z: number, colorHex: number, maxRadius = 4.2) => {
      if (activeFx.length > 90) return;
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      fxMaterials.push(mat);
      const mesh = new THREE.Mesh(fxRingGeo, mat);
      mesh.position.set(x, y + 0.18, z);
      mesh.scale.setScalar(0.35);
      scene.add(mesh);
      activeFx.push({ mesh, vx: 0, vy: 0, vz: 0, rotV: 0, age: 0, maxAge: 0.42, kind: 'ring', maxRadius, mat });
    };

    const spawnSparkles = (x: number, y: number, z: number, colorHex: number, count = 8) => {
      for (let i = 0; i < count; i++) {
        if (activeFx.length > 105) break;
        const mat = new THREE.MeshBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity: 0.95,
          depthWrite: false,
        });
        fxMaterials.push(mat);
        const mesh = new THREE.Mesh(fxSparkGeo, mat);
        const a = (i / count) * Math.PI * 2 + Math.random() * 0.5;
        const spd = 2.6 + Math.random() * 3.8;
        mesh.position.set(x, y + 0.9, z);
        scene.add(mesh);
        activeFx.push({
          mesh,
          vx: Math.cos(a) * spd,
          vy: 3.2 + Math.random() * 4.2,
          vz: Math.sin(a) * spd,
          rotV: 5 + Math.random() * 6,
          age: 0,
          maxAge: 0.48 + Math.random() * 0.25,
          kind: 'spark',
          mat,
        });
      }
    };

    const spawnConfetti = (x: number, y: number, z: number) => {
      const palette = [0xfde047, 0x38bdf8, 0xf472b6, 0x4ade80, 0xfb923c, 0xffffff];
      for (let i = 0; i < 34; i++) {
        if (activeFx.length > 130) break;
        const mat = new THREE.MeshBasicMaterial({
          color: palette[i % palette.length],
          transparent: true,
          opacity: 1,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        fxMaterials.push(mat);
        const mesh = new THREE.Mesh(fxConfettiGeo, mat);
        const a = Math.random() * Math.PI * 2;
        const spd = 3.5 + Math.random() * 8.5;
        mesh.position.set(x, y + 1.8 + Math.random() * 2.0, z);
        mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
        scene.add(mesh);
        activeFx.push({
          mesh,
          vx: Math.cos(a) * spd,
          vy: 8.5 + Math.random() * 8.0,
          vz: Math.sin(a) * spd,
          rotV: 4 + Math.random() * 8,
          age: 0,
          maxAge: 1.8 + Math.random() * 0.8,
          kind: 'confetti',
          mat,
        });
      }
    };

    const boxMeshes = new Map<string, THREE.Group>();
    for (const b of boxes) {
      const m = createItemBoxMesh();
      m.position.set(b.x, b.y, b.z);
      scene.add(m);
      boxMeshes.set(b.id, m);
    }

    const coinMeshes = new Map<string, THREE.Group>();
    for (const c of coins) {
      const m = createCoinMesh();
      m.position.set(c.x, c.y, c.z);
      scene.add(m);
      coinMeshes.set(c.id, m);
    }

    const hazardMeshes = new Map<string, THREE.Group>();
    const projectileMeshes = new Map<string, THREE.Group>();

    const spawnHazardMesh = (h: HazardEntity) => {
      if (hazardMeshes.has(h.id)) return;
      const m = createBananaMesh();
      m.position.set(h.x, h.y, h.z);
      scene.add(m);
      hazardMeshes.set(h.id, m);
    };

    const spawnProjectileMesh = (p: ProjectileEntity) => {
      if (projectileMeshes.has(p.id)) return;
      const m = createShellMesh(p.type);
      m.position.set(p.x, p.y, p.z);
      scene.add(m);
      projectileMeshes.set(p.id, m);
    };

    // Keyboard input listener
    const keys = new Set<string>();
    let itemEdge = false;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'Space'
      ) {
        e.preventDefault();
      }
      if (
        !keys.has(e.code) &&
        (e.code === settingsRef.current.bindings.item || e.code === 'Space' || e.code === 'KeyE')
      ) {
        itemEdge = true;
      }
      keys.add(e.code);
      soundEngine.unlock();
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
    const onBlur = () => keys.clear();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    // Wire remote multiplayer messages
    registerNetHandler((msg: NetMessage) => {
      if (msg.type === 'kart_sync') {
        const target = karts.find((k) => k.id === msg.id);
        if (target && !target.isLocal) {
          target.x = msg.x;
          target.y = msg.y;
          target.z = msg.z;
          target.heading = msg.heading;
          target.speed = msg.speed;
          target.steerAngle = msg.steerAngle;
          target.gliding = msg.gliding;
          target.driftTier = msg.driftTier;
          target.boostTimer = msg.boostTimer;
          target.starTimer = msg.starTimer;
          target.spinTimer = msg.spinTimer;
          if (msg.rocketState !== undefined) target.rocketState = msg.rocketState;
          if (msg.rocketFxTimer !== undefined) target.rocketFxTimer = msg.rocketFxTimer;
          target.coins = msg.coins;
          target.lap = msg.lap;
          target.trackProgress = msg.trackProgress;
          target.finished = msg.finished;
          target.finishTimeMs = msg.finishTimeMs;
        }
      } else if (msg.type === 'spawn_hazard') {
        hazards.push(msg.hazard);
        spawnHazardMesh(msg.hazard);
      } else if (msg.type === 'spawn_projectile') {
        projectiles.push(msg.projectile);
        spawnProjectileMesh(msg.projectile);
      } else if (msg.type === 'item_box_taken') {
        const b = boxes.find((x) => x.id === msg.boxId);
        if (b) b.respawnTimer = 4.2;
      } else if (msg.type === 'coin_taken') {
        const c = coins.find((x) => x.id === msg.coinId);
        if (c) c.respawnTimer = 8.0;
      } else if (msg.type === 'hazard_removed') {
        const i = hazards.findIndex((h) => h.id === msg.hazardId);
        if (i >= 0) hazards.splice(i, 1);
        const hm = hazardMeshes.get(msg.hazardId);
        if (hm) {
          scene.remove(hm);
          hazardMeshes.delete(msg.hazardId);
        }
      } else if (msg.type === 'projectile_removed') {
        const i = projectiles.findIndex((p) => p.id === msg.projectileId);
        if (i >= 0) projectiles.splice(i, 1);
        const pm = projectileMeshes.get(msg.projectileId);
        if (pm) {
          scene.remove(pm);
          projectileMeshes.delete(msg.projectileId);
        }
      }
    });

    // Lightweight in-memory highlight replay buffer (~18Hz, capped at 95s)
    const replayBuffer = new RaceReplayBuffer(track.courseId);
    let replayTimeSec = 0;
    let lastHandledExportToken = 0;
    let exportInFlight = false;
    const replayRecorder = new RaceVideoRecorder();

    // Countdown & finish-wait state
    let countdownTimer = 3.0;
    let lastBeepSec = 4;
    let rocketEarlyHold = 0;
    let rocketWindowHold = 0;
    let elapsedMs = 0;
    let finalLapBannerTimer = 0;
    let lapBannerTimer = 0;
    let lapBannerText = '';
    let resultsTriggered = false;
    let resultsScheduled = false;
    let firstFinishElapsedSec: number | null = null;
    let lastHudPush = 0;
    let lastNetPush = 0;
    let disposed = false;
    let frameId = 0;
    const clock = new THREE.Clock();

    const dataSourceLabel =
      track.source.road === 'osrm' && track.source.mapObjects === 'overpass'
        ? '実在データ: OSRM + Overpass'
        : track.source.road === 'osrm'
          ? '実在道路: OSRM'
          : 'GEOプロシージャル都市';

    const localKart = karts.find((k) => k.isLocal) ?? karts[0];
    camera.position.set(
      localKart.x - Math.sin(localKart.heading) * 11.4,
      localKart.y + 5.4,
      localKart.z - Math.cos(localKart.heading) * 11.4
    );
    camera.lookAt(
      localKart.x + Math.sin(localKart.heading) * 7.2,
      localKart.y + 1.2,
      localKart.z + Math.cos(localKart.heading) * 7.2
    );

    const finalizeAndShowResults = () => {
      if (resultsTriggered) return;
      resultsTriggered = true;
      // Assign fair estimated times for any unfinished racers if post-finish cap elapsed
      for (const k of karts) {
        if (!k.finished && k.finishTimeMs === null) {
          const remainFrac = Math.max(0.02, roomSettings.laps - k.trackProgress);
          k.finishTimeMs = elapsedMs + remainFrac * 24000;
        }
      }
      updateRaceRankings(karts);
      const results: RaceResultEntry[] = [...karts]
        .sort((a, b) => a.rank - b.rank)
        .map((r) => ({
          id: r.id,
          name: r.name,
          color: r.color,
          rank: r.rank,
          finishTimeMs: r.finishTimeMs,
          coins: r.coins,
          isLocal: r.isLocal,
          isCpu: r.isCpu,
          chassisId: r.chassisId,
          tireId: r.tireId,
          gliderId: r.gliderId,
        }));
      onFinishRef.current(results, replayBuffer.exportRecording());
    };

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) frameId = window.setTimeout(poll, 6);
        else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    }

    const tick = () => {
      if (disposed) return;
      const rawDt = clock.getDelta();
      const dt = Math.min(rawDt, 0.05);
      const tNow = clock.elapsedTime;

      // Post-race Highlight Replay & Audio-Synced Video Export Mode
      if (replayDataRef.current && (replayActiveRef.current || replayExportTokenRef.current !== lastHandledExportToken)) {
        const rec = replayDataRef.current;
        if (replayExportTokenRef.current !== lastHandledExportToken && !exportInFlight) {
          lastHandledExportToken = replayExportTokenRef.current;
          exportInFlight = true;
          replayTimeSec = 0;
          try {
            soundEngine.unlock();
            soundEngine.setBgmMode('race');
            replayRecorder.start({
              canvas: renderer.domElement,
              audioStream: soundEngine.getAudioStream(),
              fps: 30,
              videoBitsPerSecond: 2_400_000,
              audioBitsPerSecond: 128_000,
            });
          } catch (err) {
            exportInFlight = false;
            onReplayExportErrorRef.current?.(
              err instanceof Error ? err.message : 'ハイライト動画の書き出しを開始できませんでした。'
            );
          }
        }

        const sample = sampleReplayFrame(rec, replayTimeSec);
        for (const sk of sample) {
          const targetKart = karts.find((x) => x.id === sk.id);
          if (targetKart) {
            targetKart.x = sk.x;
            targetKart.y = sk.y;
            targetKart.z = sk.z;
            targetKart.heading = sk.heading;
            targetKart.speed = sk.speed;
            targetKart.steerAngle = sk.steerAngle;
            targetKart.driftTier = sk.driftTier;
            targetKart.boostTimer = sk.boostActive ? 0.5 : 0;
            targetKart.starTimer = sk.starActive ? 0.5 : 0;
            targetKart.spinTimer = sk.spinActive ? 0.5 : 0;
            targetKart.slipstreamActive = sk.slipstreamActive;
            targetKart.rank = sk.rank;
          }
          const rig = kartRigs.get(sk.id);
          if (rig) {
            rig.root.position.set(sk.x, sk.y, sk.z);
            rig.root.rotation.y = sk.heading + (sk.spinActive ? tNow * 14 : 0);
            rig.exhaustFlames.forEach((f) => {
              f.visible = sk.boostActive || sk.starActive || sk.slipstreamActive;
            });
            rig.starHalo.visible = sk.starActive;
            rig.driftSparks.visible = sk.driftTier > 0;
          }
        }

        const focusKart = karts.find((k) => k.id === spectateIdRef.current) ?? localKart;
        const vp = getViewportSize();
        const mode = cameraModeRef.current;
        if (mode === 'front') {
          _camPos.set(
            focusKart.x + Math.sin(focusKart.heading) * (vp.isPortrait ? 11.5 : 9.4),
            focusKart.y + (vp.isPortrait ? 4.2 : 3.2),
            focusKart.z + Math.cos(focusKart.heading) * (vp.isPortrait ? 11.5 : 9.4)
          );
          _camTarget.set(focusKart.x, focusKart.y + 1.25, focusKart.z);
        } else if (mode === 'overhead') {
          _camPos.set(
            focusKart.x - Math.sin(focusKart.heading) * 14,
            focusKart.y + 32,
            focusKart.z - Math.cos(focusKart.heading) * 14
          );
          _camTarget.set(focusKart.x, focusKart.y + 0.8, focusKart.z);
        } else if (mode === 'dynamic') {
          const sw = focusKart.heading + Math.sin(replayTimeSec * 0.65) * 0.9;
          _camPos.set(focusKart.x - Math.sin(sw) * 14, focusKart.y + 6.4, focusKart.z - Math.cos(sw) * 14);
          _camTarget.set(focusKart.x, focusKart.y + 1.2, focusKart.z);
        } else {
          _camPos.set(
            focusKart.x - Math.sin(focusKart.heading) * 11.8,
            focusKart.y + 5.5,
            focusKart.z - Math.cos(focusKart.heading) * 11.8
          );
          _camTarget.set(
            focusKart.x + Math.sin(focusKart.heading) * 7,
            focusKart.y + 1.2,
            focusKart.z + Math.cos(focusKart.heading) * 7
          );
        }
        camera.position.lerp(_camPos, 1 - Math.exp(-9 * dt));
        camera.lookAt(_camTarget);
        camera.updateMatrixWorld();

        replayTimeSec += dt;
        const capDur = Math.max(0.5, Math.min(rec.durationSec, 24));
        if (replayTimeSec >= capDur) {
          if (exportInFlight) {
            exportInFlight = false;
            replayRecorder
              .stop()
              .then((clip) => onReplayExportDoneRef.current?.(clip))
              .catch((err) =>
                onReplayExportErrorRef.current?.(
                  err instanceof Error ? err.message : '動画の保存に失敗しました。'
                )
              );
            soundEngine.setBgmMode('results');
          }
          replayTimeSec = 0;
        }
        renderer.render(scene, camera);
        if (isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
        return;
      }

      if (!pausedRef.current) {
        const b = settingsRef.current.bindings;
        const touch = touchStateRef.current;
        const localInput: InputState = {
          forward:
            keys.has(b.accelerate) || keys.has('ArrowUp') || keys.has('KeyW') || touch.forward,
          backward: keys.has(b.brake) || keys.has('ArrowDown') || keys.has('KeyS'),
          left: keys.has(b.left) || keys.has('ArrowLeft') || keys.has('KeyA') || touch.left,
          right: keys.has(b.right) || keys.has('ArrowRight') || keys.has('KeyD') || touch.right,
          drift:
            keys.has(b.drift) || keys.has('ShiftLeft') || keys.has('ShiftRight') || touch.drift,
          itemJustPressed: itemEdge || touch.itemJustPressed,
        };
        itemEdge = false;
        touch.itemJustPressed = false;

        if (countdownTimer > -0.75) {
          countdownTimer -= dt;
        }

        if (countdownTimer > 0) {
          const secCeil = Math.ceil(countdownTimer);
          if (secCeil >= 1 && secCeil <= 3 && secCeil < lastBeepSec) {
            lastBeepSec = secCeil;
            soundEngine.playCountdownBeep(false);
          }
          if (localInput.forward) {
            if (countdownTimer > 1.35) {
              rocketEarlyHold += dt;
            } else {
              rocketWindowHold += dt;
              localKart.rocketCharge = Math.min(1, rocketWindowHold / 0.55);
            }
          } else {
            rocketEarlyHold = 0;
            rocketWindowHold = Math.max(0, rocketWindowHold - dt * 1.4);
            localKart.rocketCharge = Math.max(0, localKart.rocketCharge - dt * 1.2);
          }
          localKart.rocketState = rocketEarlyHold >= 0.9 ? 'stall' : 'none';
        } else {
          if (lastBeepSec !== 0) {
            lastBeepSec = 0;
            soundEngine.playCountdownBeep(true);
            const result = evaluateRocketStart(
              rocketEarlyHold >= 0.75,
              rocketWindowHold,
              localInput.forward
            );
            if (result === 'boost') {
              localKart.boostTimer = 1.55;
              localKart.boostStrength = 1.38;
              localKart.speed = Math.max(localKart.speed, 22);
              localKart.rocketTriggered = true;
              localKart.rocketState = 'boost';
              localKart.rocketFxTimer = 1.55;
              soundEngine.playRocketStart();
            } else if (result === 'stall') {
              localKart.slowTimer = 1.0;
              localKart.speed = 0;
              localKart.rocketTriggered = false;
              localKart.rocketState = 'stall';
              localKart.rocketFxTimer = 1.05;
              soundEngine.playStall();
            } else {
              localKart.rocketState = 'none';
              localKart.rocketFxTimer = 0;
            }
          }

          elapsedMs += dt * 1000;
          if (finalLapBannerTimer > 0) finalLapBannerTimer = Math.max(0, finalLapBannerTimer - dt);
          if (lapBannerTimer > 0) lapBannerTimer = Math.max(0, lapBannerTimer - dt);
          replayBuffer.record(elapsedMs / 1000, karts);

          const simCallbacks = {
            onDriftBoost: (k: KartState, tier: 1 | 2 | 3) => {
              if (k.isLocal) {
                soundEngine.playBoost(tier);
                const burstColor = tier === 3 ? 0xc084fc : tier === 2 ? 0xfb923c : 0x38bdf8;
                spawnSparkles(k.x, k.y, k.z, burstColor, 6 + tier * 2);
              }
            },
            onRampLaunch: (k: KartState) => {
              if (k.isLocal) {
                soundEngine.playClick();
                spawnBurstRing(k.x, k.y, k.z, 0x38bdf8, 3.6);
              }
            },
            onLandingBoost: (k: KartState) => {
              if (k.isLocal) {
                soundEngine.playBoost(2);
                spawnBurstRing(k.x, k.y, k.z, 0x38bdf8, 5.2);
                spawnSparkles(k.x, k.y, k.z, 0x7dd3fc, 10);
              }
            },
            onSpinHit: (k: KartState) => {
              if (k.isLocal) soundEngine.playHit();
            },
            onSlipstreamStart: (k: KartState) => {
              if (k.isLocal) soundEngine.playSlipstream();
            },
            onBlueShellLaunch: () => {
              soundEngine.playBlueShellLaunch();
            },
            onLapAdvance: (k: KartState, newLap: number) => {
              if (k.isLocal) {
                const isFinal = newLap === roomSettings.laps && roomSettings.laps > 1;
                soundEngine.playLapAdvance(isFinal);
                lapBannerTimer = 2.15;
                lapBannerText = isFinal ? 'FINAL LAP!' : `LAP ${newLap}`;
                if (isFinal) {
                  finalLapBannerTimer = 2.6;
                  soundEngine.setBgmMode('race_final');
                }
              }
            },
            onFinish: (k?: KartState) => {
              if (firstFinishElapsedSec === null) {
                firstFinishElapsedSec = elapsedMs / 1000;
              }
              if (k?.isLocal) {
                spawnConfetti(k.x, k.y, k.z);
              }
              updateRaceRankings(karts);
            },
            onSpawnHazard: (h: HazardEntity) => {
              hazards.push(h);
              spawnHazardMesh(h);
              onSendNetRef.current({ type: 'spawn_hazard', hazard: h });
            },
            onSpawnProjectile: (p: ProjectileEntity) => {
              projectiles.push(p);
              spawnProjectileMesh(p);
              if (p.type !== 'blue_shell') soundEngine.playShellLaunch();
              onSendNetRef.current({ type: 'spawn_projectile', projectile: p });
            },
          };

          for (const k of karts) {
            if (k.isLocal) {
              // Switch cleanly to Gemini-guided safe Autopilot once local player finishes!
              const input = k.finished
                ? computeAutopilotInput(k, track, karts, hazards)
                : localInput;
              stepKartPhysics(
                k,
                input,
                track,
                karts,
                roomSettings.laps,
                elapsedMs,
                dt,
                settingsRef.current.steerSensitivity,
                simCallbacks
              );
            } else if (k.isCpu) {
              const cpuIn = computeCpuInput(
                k,
                track,
                roomSettings.cpuDifficulty,
                karts,
                dt,
                hazards
              );
              stepKartPhysics(
                k,
                cpuIn,
                track,
                karts,
                roomSettings.laps,
                elapsedMs,
                dt,
                1.0,
                simCallbacks
              );
            }
          }

          resolveKartCollisions(karts, simCallbacks);
          stepItemBoxesAndCoins(
            karts,
            boxes,
            coins,
            roomSettings.itemsEnabled,
            dt,
            (boxId, k) => {
              if (k.isLocal) soundEngine.playItemRouletteTick();
              onSendNetRef.current({ type: 'item_box_taken', boxId });
            },
            (coinId, k) => {
              if (k.isLocal) {
                soundEngine.playCoin();
                spawnBurstRing(k.x, k.y, k.z, 0xfde047, 3.0);
                spawnSparkles(k.x, k.y, k.z, 0xfacc15, 7);
              }
              onSendNetRef.current({ type: 'coin_taken', coinId });
            }
          );
          stepHazardsAndProjectiles(
            karts,
            hazards,
            projectiles,
            track,
            dt,
            simCallbacks,
            (hid) => {
              const hm = hazardMeshes.get(hid);
              if (hm) {
                scene.remove(hm);
                hazardMeshes.delete(hid);
              }
              onSendNetRef.current({ type: 'hazard_removed', hazardId: hid });
            },
            (pid) => {
              const pm = projectileMeshes.get(pid);
              if (pm) {
                scene.remove(pm);
                projectileMeshes.delete(pid);
              }
              onSendNetRef.current({ type: 'projectile_removed', projectileId: pid });
            }
          );
          updateRaceRankings(karts);

          // Wait until ALL karts finish (or timeout expires after first finisher)
          if (karts.some((k) => k.finished) && firstFinishElapsedSec === null) {
            firstFinishElapsedSec = elapsedMs / 1000;
          }
          const allFinished = karts.every((k) => k.finished);
          const waitElapsed =
            firstFinishElapsedSec !== null ? elapsedMs / 1000 - firstFinishElapsedSec : 0;
          if (!resultsScheduled && (allFinished || waitElapsed >= POST_FINISH_WAIT_MAX_SEC)) {
            resultsScheduled = true;
            window.setTimeout(finalizeAndShowResults, 700);
          }

          if (localKart.starTimer > 0) {
            soundEngine.setBgmMode('star');
          } else {
            const isFinal = localKart.lap >= roomSettings.laps && roomSettings.laps > 1;
            soundEngine.setBgmMode(isFinal ? 'race_final' : 'race');
          }
        }

        soundEngine.updateEngine(
          Math.abs(localKart.speed) / 41,
          countdownTimer <= 0 && !pausedRef.current,
          localKart.drifting,
          localKart.driftTier
        );

        // Animate 3D kart rigs
        for (const k of karts) {
          const rig = kartRigs.get(k.id);
          if (!rig) continue;
          rig.root.position.set(k.x, k.y, k.z);
          rig.root.rotation.y = k.heading + (k.spinTimer > 0 ? k.spinTimer * 18 : 0);

          const rollTarget = k.steerAngle * Math.min(1, Math.abs(k.speed) / 22) * -0.18;
          rig.bodyGroup.rotation.z += (rollTarget - rig.bodyGroup.rotation.z) * Math.min(1, dt * 10);
          rig.bodyGroup.position.y =
            k.hopTimer > 0 ? Math.sin((k.hopTimer / 0.16) * Math.PI) * 0.42 : 0;

          rig.wheels.forEach((w) => {
            w.rotation.x += k.speed * dt * 2.2;
          });
          rig.frontPivots.forEach((fp) => {
            fp.rotation.y = k.steerAngle * 0.6;
          });

          const leanTarget = -k.steerAngle * Math.min(1, Math.abs(k.speed) / 18) * 0.28;
          rig.driverBody.rotation.z += (leanTarget - rig.driverBody.rotation.z) * Math.min(1, dt * 9);
          rig.driverHead.rotation.y = k.steerAngle * 0.55;

          const celebrating = !k.grounded || k.boostTimer > 0.2 || k.starTimer > 0;
          const armRaiseTarget = celebrating ? -1.15 : 0;
          rig.driverArmL.rotation.x += (armRaiseTarget - rig.driverArmL.rotation.x) * Math.min(1, dt * 10);
          rig.driverArmR.rotation.x += (armRaiseTarget - rig.driverArmR.rotation.x) * Math.min(1, dt * 10);
          rig.driverArms.rotation.z = celebrating
            ? Math.sin(tNow * 14) * 0.08
            : -k.steerAngle * 0.3;

          const waveSpeed = 8 + Math.min(26, Math.abs(k.speed) * 0.7);
          rig.scarf.rotation.x =
            0.22 + Math.sin(tNow * waveSpeed) * (0.08 + Math.min(0.18, Math.abs(k.speed) * 0.006));
          rig.scarf.rotation.y = -k.steerAngle * 0.45 + Math.cos(tNow * waveSpeed * 0.7) * 0.08;

          const braking =
            k.isLocal &&
            !k.finished &&
            (keys.has(b.brake) || keys.has('ArrowDown') || keys.has('KeyS'));
          rig.taillightMats.forEach((m) => {
            m.emissiveIntensity = braking ? 2.6 : 0.35;
          });

          const boostOn = k.boostTimer > 0 || k.starTimer > 0 || Boolean(k.slipstreamActive);
          rig.exhaustFlames.forEach((f) => {
            f.visible = boostOn;
            if (boostOn) f.scale.setScalar(0.95 + Math.sin(tNow * 32) * 0.25);
          });

          const showRocketBoost =
            k.rocketState === 'boost' || k.boostTimer > 0.2 || Boolean(k.slipstreamActive);
          rig.boostParticles.visible = showRocketBoost;
          if (showRocketBoost) {
            const pAttr = rig.boostParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
            const arr = pAttr.array as Float32Array;
            for (let i = 0; i < pAttr.count; i++) {
              arr[i * 3 + 2] -= dt * 14;
              if (arr[i * 3 + 2] < -5.2) {
                const side = i % 2 === 0 ? -0.34 : 0.34;
                arr[i * 3] = side + (Math.random() - 0.5) * 0.36;
                arr[i * 3 + 1] = 0.52 + Math.random() * 0.45;
                arr[i * 3 + 2] = -1.3;
              }
            }
            pAttr.needsUpdate = true;
          }

          const showStallSmoke = k.rocketState === 'stall';
          rig.stallSmoke.visible = showStallSmoke;
          if (showStallSmoke) {
            const sAttr = rig.stallSmoke.geometry.getAttribute('position') as THREE.BufferAttribute;
            const arr = sAttr.array as Float32Array;
            for (let i = 0; i < sAttr.count; i++) {
              arr[i * 3 + 1] += dt * 1.9;
              arr[i * 3 + 2] -= dt * 2.1;
              if (arr[i * 3 + 1] > 2.4) {
                arr[i * 3] = (Math.random() - 0.5) * 0.95;
                arr[i * 3 + 1] = 0.55;
                arr[i * 3 + 2] = -1.15 - Math.random() * 0.4;
              }
            }
            sAttr.needsUpdate = true;
          }

          rig.driftSparks.visible = k.drifting && k.driftTier > 0;
          if (rig.driftSparks.visible) {
            const c = k.driftTier === 3 ? 0xc084fc : k.driftTier === 2 ? 0xfb923c : 0x38bdf8;
            rig.sparkMats.forEach((m) => m.color.setHex(c));
          }

          rig.gliderGroup.visible = false;

          rig.starHalo.visible = k.starTimer > 0;
          if (k.starTimer > 0) {
            (rig.starHalo.material as THREE.MeshBasicMaterial).color.setHSL((tNow * 3) % 1, 1, 0.6);
            rig.starHalo.rotation.z = tNow * 6;
          }
        }

        for (const b of boxes) {
          const m = boxMeshes.get(b.id);
          if (!m) continue;
          m.visible = b.respawnTimer <= 0;
          if (m.visible) {
            m.position.y = b.y + Math.sin(tNow * 3 + b.x) * 0.24;
            const ud = m.userData as {
              outerBox?: THREE.Mesh;
              edgeCage?: THREE.LineSegments;
              qMark?: THREE.Group;
              particles?: THREE.Points;
            };
            if (ud.outerBox && ud.edgeCage) {
              ud.outerBox.rotation.y = tNow * 1.4;
              ud.outerBox.rotation.x = 0.35 + Math.sin(tNow * 1.1) * 0.2;
              ud.edgeCage.rotation.copy(ud.outerBox.rotation);
            } else {
              m.rotation.y = tNow * 1.8;
            }
            if (ud.qMark) ud.qMark.rotation.y = -tNow * 2.8;
            if (ud.particles) {
              ud.particles.rotation.y = tNow * 2.1;
              ud.particles.rotation.z = Math.sin(tNow * 1.7) * 0.25;
            }
          }
        }
        for (const c of coins) {
          const m = coinMeshes.get(c.id);
          if (!m) continue;
          m.visible = c.respawnTimer <= 0;
          if (m.visible) m.rotation.y = tNow * 3.2;
        }
        for (const p of projectiles) {
          const pm = projectileMeshes.get(p.id);
          if (pm) {
            pm.position.set(p.x, p.y + (p.type === 'blue_shell' ? Math.sin(tNow * 12) * 0.2 : 0), p.z);
            pm.rotation.y = p.rotationY + tNow * 10;
          }
        }

        // Update transient 3D FX (expanding rings, sparkles, confetti)
        for (let i = activeFx.length - 1; i >= 0; i--) {
          const fx = activeFx[i];
          fx.age += dt;
          if (fx.age >= fx.maxAge) {
            scene.remove(fx.mesh);
            fx.mat.dispose();
            activeFx.splice(i, 1);
            continue;
          }
          const t = fx.age / fx.maxAge;
          if (fx.kind === 'ring') {
            const rad = 0.4 + (fx.maxRadius ?? 4.0) * (1 - Math.pow(1 - t, 3));
            fx.mesh.scale.setScalar(rad);
            fx.mat.opacity = 0.85 * (1 - t);
          } else if (fx.kind === 'spark') {
            fx.vy -= 12 * dt;
            fx.mesh.position.x += fx.vx * dt;
            fx.mesh.position.y += fx.vy * dt;
            fx.mesh.position.z += fx.vz * dt;
            fx.mesh.rotation.x += fx.rotV * dt;
            fx.mesh.rotation.y += fx.rotV * 0.7 * dt;
            fx.mesh.scale.setScalar(Math.max(0.1, 1 - t * 0.9));
            fx.mat.opacity = 1 - t;
          } else {
            fx.vy -= 11 * dt;
            fx.mesh.position.x += (fx.vx + Math.sin(tNow * 6 + i) * 1.4) * dt;
            fx.mesh.position.y = Math.max(0.1, fx.mesh.position.y + fx.vy * dt);
            fx.mesh.position.z += fx.vz * dt;
            fx.mesh.rotation.x += fx.rotV * dt;
            fx.mesh.rotation.z += fx.rotV * 0.8 * dt;
            fx.mat.opacity = t > 0.7 ? (1 - t) / 0.3 : 1;
          }
        }

        // Camera Director: Portrait-adaptive FOV + smooth 48->54 degree boost widening!
        const vp = getViewportSize();
        const focusKart = karts.find((k) => k.id === spectateIdRef.current) ?? localKart;
        const mode = cameraModeRef.current;
        const spdRatio = Math.min(1, Math.max(0, focusKart.speed / 46));
        const isBoostFov =
          focusKart.boostTimer > 0 ||
          focusKart.starTimer > 0 ||
          Boolean(focusKart.slipstreamActive) ||
          (focusKart.rocketState === 'boost' && (focusKart.rocketFxTimer ?? 0) > 0);
        const portraitFovBonus = vp.isPortrait ? 12 : 0;
        const modeFov =
          mode === 'overhead'
            ? 50 + portraitFovBonus
            : 48 + portraitFovBonus + spdRatio * 1.4 + (isBoostFov ? 4.8 : 0);
        camera.fov += (modeFov - camera.fov) * Math.min(1, dt * 6);
        camera.updateProjectionMatrix();

        if (mode === 'overhead') {
          _camPos.set(
            focusKart.x - Math.sin(focusKart.heading) * (vp.isPortrait ? 16 : 12),
            focusKart.y + (vp.isPortrait ? 38 : 30),
            focusKart.z - Math.cos(focusKart.heading) * (vp.isPortrait ? 16 : 12)
          );
          _camTarget.set(
            focusKart.x + Math.sin(focusKart.heading) * 6,
            focusKart.y + 0.8,
            focusKart.z + Math.cos(focusKart.heading) * 6
          );
        } else if (mode === 'dynamic') {
          const sweepAngle = focusKart.heading + Math.sin(tNow * 0.55) * 0.95;
          const dist = vp.isPortrait ? 16.5 : 13.8;
          _camPos.set(
            focusKart.x - Math.sin(sweepAngle) * dist,
            focusKart.y + (vp.isPortrait ? 7.8 : 6.2) + Math.cos(tNow * 0.7) * 1.4,
            focusKart.z - Math.cos(sweepAngle) * dist
          );
          _camTarget.set(
            focusKart.x + Math.sin(focusKart.heading) * 4.5,
            focusKart.y + 1.3,
            focusKart.z + Math.cos(focusKart.heading) * 4.5
          );
        } else if (mode === 'front') {
          const dist = vp.isPortrait ? 11.4 : 9.2;
          const camH = vp.isPortrait ? 4.2 : 3.1;
          _camPos.set(
            focusKart.x + Math.sin(focusKart.heading) * dist,
            focusKart.y + camH,
            focusKart.z + Math.cos(focusKart.heading) * dist
          );
          _camTarget.set(
            focusKart.x,
            focusKart.y + 1.25,
            focusKart.z
          );
        } else {
          const camDist = vp.isPortrait ? 14.2 : 11.4;
          const camH = vp.isPortrait ? 6.8 : 5.4;
          _camPos.set(
            focusKart.x - Math.sin(focusKart.heading) * camDist,
            focusKart.y + camH,
            focusKart.z - Math.cos(focusKart.heading) * camDist
          );
          _camTarget.set(
            focusKart.x + Math.sin(focusKart.heading) * 7.2,
            focusKart.y + 1.2,
            focusKart.z + Math.cos(focusKart.heading) * 7.2
          );
        }
        camera.position.lerp(_camPos, 1 - Math.exp(-8.0 * dt));
        camera.lookAt(_camTarget);
        camera.updateMatrixWorld();

        // Update 3D white slipstream wind-streak lines ahead of focused kart
        slipGroup.visible = Boolean(focusKart.slipstreamActive);
        if (slipGroup.visible) {
          slipGroup.position.set(focusKart.x, focusKart.y, focusKart.z);
          slipGroup.rotation.y = focusKart.heading;
          for (const st of slipStreaks) {
            const prog = ((tNow * 5.2 + st.phase) % 1);
            st.mesh.position.set(st.baseX, st.baseY, 10.5 - prog * 12.0);
          }
        }

        // Network sync (~12Hz)
        if (performance.now() - lastNetPush > 80) {
          lastNetPush = performance.now();
          onSendNetRef.current({
            type: 'kart_sync',
            id: localKart.id,
            x: localKart.x,
            y: localKart.y,
            z: localKart.z,
            heading: localKart.heading,
            speed: localKart.speed,
            steerAngle: localKart.steerAngle,
            gliding: localKart.gliding,
            driftTier: localKart.driftTier,
            boostTimer: localKart.boostTimer,
            starTimer: localKart.starTimer,
            spinTimer: localKart.spinTimer,
            rocketState: localKart.rocketState,
            rocketFxTimer: localKart.rocketFxTimer,
            coins: localKart.coins,
            lap: localKart.lap,
            trackProgress: localKart.trackProgress,
            finished: localKart.finished,
            finishTimeMs: localKart.finishTimeMs,
          });
        }

        // Throttled HUD updates (~10Hz)
        if (performance.now() - lastHudPush > 95) {
          lastHudPush = performance.now();
          camera.getWorldDirection(_camFwd);
          const nameplates: NameplateProjection[] = karts
            .filter((k) => k.id !== focusKart.id)
            .map((k) => {
              const dx = k.x - camera.position.x;
              const dy = k.y + 1.95 - camera.position.y;
              const dz = k.z - camera.position.z;
              const inFront = dx * _camFwd.x + dy * _camFwd.y + dz * _camFwd.z > 1.5;
              _projVec.set(k.x, k.y + 1.95, k.z).project(camera);
              const visible = inFront && _projVec.z >= -1 && _projVec.z <= 1;
              return {
                id: k.id,
                name: k.name,
                color: k.color,
                screenX: (_projVec.x + 1) * 0.5 * vp.w,
                screenY: (-_projVec.y + 1) * 0.5 * vp.h,
                visible,
                distance: Math.hypot(k.x - focusKart.x, k.z - focusKart.z),
                rank: k.rank,
              };
            });

          const waitRemaining =
            firstFinishElapsedSec !== null
              ? Math.max(0, POST_FINISH_WAIT_MAX_SEC - (elapsedMs / 1000 - firstFinishElapsedSec))
              : undefined;

          onHudRef.current({
            countdown: countdownTimer > 0 ? Math.ceil(countdownTimer) : countdownTimer > -0.65 ? 0 : -1,
            rank: localKart.rank,
            totalRacers: karts.length,
            lap: Math.min(roomSettings.laps, localKart.lap),
            totalLaps: roomSettings.laps,
            finalLapBannerTimer,
            lapBannerTimer,
            lapBannerText,
            coins: localKart.coins,
            speedKmh: Math.max(0, Math.abs(localKart.speed) * 3.6),
            itemSlot1: localKart.itemSlot1,
            itemSlot2: localKart.itemSlot2,
            itemCharges: localKart.itemCharges,
            goldenMushroomTimer: localKart.goldenMushroomTimer ?? 0,
            rouletteActive: localKart.rouletteTimer > 0,
            rouletteDisplay: localKart.rouletteDisplay,
            boostActive: localKart.boostTimer > 0,
            starActive: localKart.starTimer > 0,
            spinActive: localKart.spinTimer > 0,
            slipstreamActive: Boolean(localKart.slipstreamActive),
            rocketState: localKart.rocketState,
            rocketFxTimer: localKart.rocketFxTimer,
            gliding: localKart.gliding,
            driftTier: localKart.driftTier,
            wrongWay: localKart.wrongWay,
            elapsedMs,
            localFinished: localKart.finished,
            finishedCount: karts.filter((k) => k.finished).length,
            waitingForFinishers: localKart.finished && karts.some((k) => !k.finished),
            postFinishRemainingSec: waitRemaining,
            autopilotActive: localKart.finished,
            autopilotLabel: localKart.aiStrategy?.tacticLabel ?? '譲り巡航',
            cameraMode: cameraModeRef.current,
            spectateTargetId: spectateIdRef.current,
            localFinishTimeMs: localKart.finishTimeMs,
            dataSourceLabel,
            minimapKarts: karts.map((k) => ({
              id: k.id,
              x: k.x,
              z: k.z,
              color: k.color,
              isLocal: k.isLocal,
            })),
            nameplates,
          });
        }
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    const onResize = () => {
      const vp = getViewportSize();
      camera.aspect = vp.aspect;
      camera.fov = vp.isPortrait ? 60 : 48;
      camera.updateProjectionMatrix();
      renderer.setSize(vp.w, vp.h);
    };
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    resizeObserver?.observe(container);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    window.visualViewport?.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      resizeObserver?.disconnect();
      recorder.dispose();
      replayRecorder.dispose();
      recorderHandleRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      soundEngine.updateEngine(0, false, false, 0);
      slipGeo.dispose();
      slipMat.dispose();
      for (const fx of activeFx) {
        scene.remove(fx.mesh);
      }
      fxRingGeo.dispose();
      fxSparkGeo.dispose();
      fxConfettiGeo.dispose();
      fxMaterials.forEach((m) => m.dispose());
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      window.visualViewport?.removeEventListener('resize', onResize);
      kartRigs.forEach((r) => r.dispose());
      world.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, [
    track,
    roomSettings.laps,
    roomSettings.timeOfDay,
    roomSettings.cpuDifficulty,
    roomSettings.itemsEnabled,
    localPlayerId,
    players,
    registerNetHandler,
    touchStateRef,
    recorderHandleRef,
  ]);

  return <div ref={mountRef} className="fixed inset-0 w-full h-full" data-testid="race-canvas" />;
}
