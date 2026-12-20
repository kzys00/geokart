import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from '../game/audio';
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
import { getCityPalette } from '../game/cityPalettes';
import { getCity } from '../game/worlds';
import type {
  BuiltTrackData,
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

interface RaceViewportProps {
  track: BuiltTrackData;
  players: PlayerLobbyInfo[];
  localPlayerId: string;
  roomSettings: RoomSettings;
  gameSettings: GameSettings;
  paused: boolean;
  touchStateRef: React.MutableRefObject<{
    left: boolean;
    right: boolean;
    forward: boolean;
    drift: boolean;
    itemJustPressed: boolean;
  }>;
  onHudUpdate: (hud: RaceHudState) => void;
  onRaceFinish: (results: RaceResultEntry[]) => void;
  onSendNet: (msg: NetMessage) => void;
  registerNetHandler: (fn: (msg: NetMessage) => void) => void;
}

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
  touchStateRef,
  onHudUpdate,
  onRaceFinish,
  onSendNet,
  registerNetHandler,
}: RaceViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const settingsRef = useRef(gameSettings);
  settingsRef.current = gameSettings;
  const onHudRef = useRef(onHudUpdate);
  onHudRef.current = onHudUpdate;
  const onFinishRef = useRef(onRaceFinish);
  onFinishRef.current = onRaceFinish;
  const onSendNetRef = useRef(onSendNet);
  onSendNetRef.current = onSendNet;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const city = getCity(track.cityId);
    soundEngine.setRegion(city.region);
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

    const cityPalette = getCityPalette(city.id);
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

    // Upgrade #3: Natural telephoto-style FOV (48° baseline, <= 52° max on boost!)
    const camera = new THREE.PerspectiveCamera(
      48,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.5,
      1400
    );

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = tod === 'night' ? 1.15 : 0.92;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    if ('environmentIntensity' in scene) {
      (scene as THREE.Scene & { environmentIntensity: number }).environmentIntensity = tod === 'night' ? 0.45 : 0.35;
    }
    pmrem.dispose();

    // Balanced cozy miniature lighting rig (rich shadows, zero blown-out highlights)
    const hemi = new THREE.HemisphereLight(
      tod === 'night' ? '#7dd3fc' : tod === 'sunset' ? '#fde68a' : '#dbeafe',
      tod === 'night' ? '#1e293b' : '#4b5c66',
      tod === 'night' ? 0.85 : 0.9
    );
    const key = new THREE.DirectionalLight(
      tod === 'night' ? '#93c5fd' : tod === 'sunset' ? '#fdba74' : '#fff7e6',
      tod === 'night' ? 1.0 : 1.38
    );
    key.position.set(110, tod === 'sunset' ? 85 : 180, 95);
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

    // Build Track 3D World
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

    // Item box 3D meshes
    const boxMeshes = new Map<string, THREE.Group>();
    for (const b of boxes) {
      const m = createItemBoxMesh();
      m.position.set(b.x, b.y, b.z);
      scene.add(m);
      boxMeshes.set(b.id, m);
    }

    // Coin 3D meshes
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
      if (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'Space') {
        e.preventDefault();
      }
      if (!keys.has(e.code) && (e.code === settingsRef.current.bindings.item || e.code === 'Space' || e.code === 'KeyE')) {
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

    // Countdown & loop state
    let countdownTimer = 3.0;
    let lastBeepSec = 4;
    let rocketEarlyHold = 0;
    let rocketWindowHold = 0;
    let elapsedMs = 0;
    let finalLapBannerTimer = 0;
    let finishedSent = false;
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

    // Initialize camera higher & slightly further back behind local kart for crystal-clear view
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

      if (!pausedRef.current) {
        // Countdown phase
        const b = settingsRef.current.bindings;
        const touch = touchStateRef.current;
        const localInput: InputState = {
          forward: keys.has(b.accelerate) || keys.has('ArrowUp') || keys.has('KeyW') || touch.forward,
          backward: keys.has(b.brake) || keys.has('ArrowDown') || keys.has('KeyS'),
          left: keys.has(b.left) || keys.has('ArrowLeft') || keys.has('KeyA') || touch.left,
          right: keys.has(b.right) || keys.has('ArrowRight') || keys.has('KeyD') || touch.right,
          drift: keys.has(b.drift) || keys.has('ShiftLeft') || keys.has('ShiftRight') || touch.drift,
          itemJustPressed: itemEdge || touch.itemJustPressed,
        };
        itemEdge = false;
        touch.itemJustPressed = false;

        if (countdownTimer > -0.75) {
          countdownTimer -= dt;
        }

        if (countdownTimer > 0) {
          // Active countdown 3 -> 2 -> 1 (cars held on grid, rocket start timing tracked)
          const secCeil = Math.ceil(countdownTimer);
          if (secCeil >= 1 && secCeil <= 3 && secCeil < lastBeepSec) {
            lastBeepSec = secCeil;
            soundEngine.playCountdownBeep(false);
          }
          if (localInput.forward) {
            if (countdownTimer > 1.35) {
              // Holding too early (from "3" onward) builds false-start risk
              rocketEarlyHold += dt;
            } else {
              // Sweet-spot window: shortly before "1" up to "GO!"
              rocketWindowHold += dt;
              localKart.rocketCharge = Math.min(1, rocketWindowHold / 0.55);
            }
          } else {
            // Releasing throttle resets early false-start mistake & decays window charge
            rocketEarlyHold = 0;
            rocketWindowHold = Math.max(0, rocketWindowHold - dt * 1.4);
            localKart.rocketCharge = Math.max(0, localKart.rocketCharge - dt * 1.2);
          }
          // Subtle rev puff if holding throttle during countdown
          localKart.rocketState = rocketEarlyHold >= 0.9 ? 'stall' : 'none';
        } else {
          // Instant start on the very frame GO! triggers (zero post-0 freeze!)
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

          const simCallbacks = {
            onDriftBoost: (k: KartState, tier: 1 | 2 | 3) => {
              if (k.isLocal) soundEngine.playBoost(tier);
            },
            onRampLaunch: (k: KartState) => {
              if (k.isLocal) soundEngine.playClick();
            },
            onLandingBoost: (k: KartState) => {
              if (k.isLocal) soundEngine.playBoost(2);
            },
            onSpinHit: (k: KartState) => {
              if (k.isLocal) soundEngine.playHit();
            },
            onLapAdvance: (k: KartState, newLap: number) => {
              if (k.isLocal && newLap === roomSettings.laps && roomSettings.laps > 1) {
                finalLapBannerTimer = 2.6;
                soundEngine.setBgmMode('race_final');
              }
            },
            onFinish: (k: KartState) => {
              if (k.isLocal && !finishedSent) {
                finishedSent = true;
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
                window.setTimeout(() => onFinishRef.current(results), 900);
              }
            },
            onSpawnHazard: (h: HazardEntity) => {
              hazards.push(h);
              spawnHazardMesh(h);
              onSendNetRef.current({ type: 'spawn_hazard', hazard: h });
            },
            onSpawnProjectile: (p: ProjectileEntity) => {
              projectiles.push(p);
              spawnProjectileMesh(p);
              soundEngine.playShellLaunch();
              onSendNetRef.current({ type: 'spawn_projectile', projectile: p });
            },
          };

          for (const k of karts) {
            if (k.isLocal) {
              stepKartPhysics(
                k,
                localInput,
                track,
                karts,
                roomSettings.laps,
                elapsedMs,
                dt,
                settingsRef.current.steerSensitivity,
                simCallbacks
              );
            } else if (k.isCpu) {
              const cpuIn = computeCpuInput(k, track, roomSettings.cpuDifficulty, karts, dt);
              stepKartPhysics(k, cpuIn, track, karts, roomSettings.laps, elapsedMs, dt, 1.0, simCallbacks);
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
              if (k.isLocal) soundEngine.playCoin();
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

          // BGM star override
          if (localKart.starTimer > 0) {
            soundEngine.setBgmMode('star');
          } else {
            const isFinal = localKart.lap >= roomSettings.laps && roomSettings.laps > 1;
            soundEngine.setBgmMode(isFinal ? 'race_final' : 'race');
          }
        }

        // Engine audio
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

          // Body roll & hop squash
          const rollTarget = k.steerAngle * Math.min(1, Math.abs(k.speed) / 22) * -0.18;
          rig.bodyGroup.rotation.z += (rollTarget - rig.bodyGroup.rotation.z) * Math.min(1, dt * 10);
          rig.bodyGroup.position.y = k.hopTimer > 0 ? Math.sin((k.hopTimer / 0.16) * Math.PI) * 0.42 : 0;

          // Wheel spin & front steering
          rig.wheels.forEach((w) => {
            w.rotation.x += k.speed * dt * 2.2;
          });
          rig.frontPivots.forEach((fp) => {
            fp.rotation.y = k.steerAngle * 0.6;
          });

          // Driver leans naturally into corners & raises arms happily on jump/boost!
          const leanTarget = -k.steerAngle * Math.min(1, Math.abs(k.speed) / 18) * 0.28;
          rig.driverBody.rotation.z += (leanTarget - rig.driverBody.rotation.z) * Math.min(1, dt * 9);
          rig.driverHead.rotation.y = k.steerAngle * 0.55;

          const celebrating = !k.grounded || k.gliding || k.boostTimer > 0.2 || k.starTimer > 0;
          const armRaiseTarget = celebrating ? -1.15 : 0;
          rig.driverArmL.rotation.x += (armRaiseTarget - rig.driverArmL.rotation.x) * Math.min(1, dt * 10);
          rig.driverArmR.rotation.x += (armRaiseTarget - rig.driverArmR.rotation.x) * Math.min(1, dt * 10);
          rig.driverArms.rotation.z = celebrating ? Math.sin(tNow * 14) * 0.08 : -k.steerAngle * 0.3;

          // Flowing scarf waves with kart speed
          const waveSpeed = 8 + Math.min(26, Math.abs(k.speed) * 0.7);
          rig.scarf.rotation.x = 0.22 + Math.sin(tNow * waveSpeed) * (0.08 + Math.min(0.18, Math.abs(k.speed) * 0.006));
          rig.scarf.rotation.y = -k.steerAngle * 0.45 + Math.cos(tNow * waveSpeed * 0.7) * 0.08;

          // Braking taillights flare bright red!
          const braking = k.isLocal && (keys.has(b.brake) || keys.has('ArrowDown') || keys.has('KeyS'));
          rig.taillightMats.forEach((m) => {
            m.emissiveIntensity = braking ? 2.6 : 0.35;
          });

          // Dual exhaust flames
          const boostOn = k.boostTimer > 0 || k.starTimer > 0;
          rig.exhaustFlames.forEach((f) => {
            f.visible = boostOn;
            if (boostOn) f.scale.setScalar(0.95 + Math.sin(tNow * 32) * 0.25);
          });

          // Blue-to-orange rocket start flame/speedline particle stream
          const showRocketBoost = k.rocketState === 'boost' || k.boostTimer > 0.2;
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

          // Grey smoke puffs on false start / engine stall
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

          // Drift sparks color: Blue -> Orange -> Purple!
          rig.driftSparks.visible = k.drifting && k.driftTier > 0;
          if (rig.driftSparks.visible) {
            const c = k.driftTier === 3 ? 0xc084fc : k.driftTier === 2 ? 0xfb923c : 0x38bdf8;
            rig.sparkMats.forEach((m) => m.color.setHex(c));
          }

          // Parachute/glider removed
          rig.gliderGroup.visible = false;

          // Star rainbow halo
          rig.starHalo.visible = k.starTimer > 0;
          if (k.starTimer > 0) {
            (rig.starHalo.material as THREE.MeshBasicMaterial).color.setHSL((tNow * 3) % 1, 1, 0.6);
            rig.starHalo.rotation.z = tNow * 6;
          }
        }

        // Animate crystal item boxes (counter-rotating inner 3D golden ? + twinkling sparkles!)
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
            if (ud.qMark) {
              ud.qMark.rotation.y = -tNow * 2.8;
            }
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
          if (m.visible) {
            m.rotation.y = tNow * 3.2;
          }
        }
        for (const p of projectiles) {
          const pm = projectileMeshes.get(p.id);
          if (pm) {
            pm.position.set(p.x, p.y, p.z);
            pm.rotation.y = p.rotationY + tNow * 10;
          }
        }

        // Natural Telephoto Chase Camera (FOV 46°–52° strictly!) + Elevated Stable Angle
        const spdRatio = Math.min(1, Math.max(0, localKart.speed / 46));
        const targetFov = 46 + spdRatio * 3.5 + (localKart.boostTimer > 0 || localKart.starTimer > 0 ? 2.5 : 0);
        camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 5);
        camera.updateProjectionMatrix();

        const camDist = 11.4;
        const camH = 5.4;
        _camPos.set(
          localKart.x - Math.sin(localKart.heading) * camDist,
          localKart.y + camH,
          localKart.z - Math.cos(localKart.heading) * camDist
        );
        _camTarget.set(
          localKart.x + Math.sin(localKart.heading) * 7.2,
          localKart.y + 1.2,
          localKart.z + Math.cos(localKart.heading) * 7.2
        );
        camera.position.lerp(_camPos, 1 - Math.exp(-8.0 * dt));
        camera.lookAt(_camTarget);
        camera.updateMatrixWorld();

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
            .filter((k) => !k.isLocal)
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
                screenX: ((_projVec.x + 1) * 0.5) * container.clientWidth,
                screenY: ((-_projVec.y + 1) * 0.5) * container.clientHeight,
                visible,
                distance: Math.hypot(k.x - localKart.x, k.z - localKart.z),
                rank: k.rank,
              };
            });

          onHudRef.current({
            countdown: countdownTimer > 0 ? Math.ceil(countdownTimer) : countdownTimer > -0.65 ? 0 : -1,
            rank: localKart.rank,
            totalRacers: karts.length,
            lap: Math.min(roomSettings.laps, localKart.lap),
            totalLaps: roomSettings.laps,
            finalLapBannerTimer,
            coins: localKart.coins,
            speedKmh: Math.max(0, Math.abs(localKart.speed) * 3.6),
            itemSlot1: localKart.itemSlot1,
            itemSlot2: localKart.itemSlot2,
            itemCharges: localKart.itemCharges,
            rouletteActive: localKart.rouletteTimer > 0,
            rouletteDisplay: localKart.rouletteDisplay,
            boostActive: localKart.boostTimer > 0,
            starActive: localKart.starTimer > 0,
            spinActive: localKart.spinTimer > 0,
            rocketState: localKart.rocketState,
            gliding: localKart.gliding,
            driftTier: localKart.driftTier,
            wrongWay: localKart.wrongWay,
            elapsedMs,
            localFinished: localKart.finished,
            finishedCount: karts.filter((k) => k.finished).length,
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
      if (!container) return;
      camera.aspect = Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      soundEngine.updateEngine(0, false, false, 0);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('resize', onResize);
      kartRigs.forEach((r) => r.dispose());
      world.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, [track, roomSettings.laps, roomSettings.timeOfDay, roomSettings.cpuDifficulty, roomSettings.itemsEnabled, localPlayerId, players, registerNetHandler, touchStateRef]);

  return <div ref={mountRef} className="fixed inset-0 w-full h-full" data-testid="race-canvas" />;
}
