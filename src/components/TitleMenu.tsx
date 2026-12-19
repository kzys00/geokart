import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Users, Play, LogIn, Volume2, VolumeX, Settings } from 'lucide-react';
import { buildKartMesh } from '../game/models';
import { createGlobeWireframeTexture } from '../game/textures';
import { normalizeRoomCode } from '../net/peerManager';
import type { ChassisId, GliderId, TireId } from '../game/types';

interface TitleMenuProps {
  playerName: string;
  onPlayerNameChange: (name: string) => void;
  chassisId: ChassisId;
  tireId: TireId;
  gliderId: GliderId;
  muted: boolean;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onPlaySolo: () => void;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  netError: string | null;
  connecting: boolean;
}

export function TitleMenu({
  playerName,
  onPlayerNameChange,
  chassisId,
  tireId,
  gliderId,
  muted,
  onToggleMute,
  onOpenSettings,
  onPlaySolo,
  onCreateRoom,
  onJoinRoom,
  netError,
  connecting,
}: TitleMenuProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [joinMode, setJoinMode] = useState(false);
  const [codeInput, setCodeInput] = useState('');

  // Live 3D Demo Background: Neon wireframe globe + racing kart cruising on loop track
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#060c1b');
    scene.fog = new THREE.FogExp2('#060c1b', 0.012);

    const camera = new THREE.PerspectiveCamera(50, container.clientWidth / container.clientHeight, 0.1, 300);
    camera.position.set(6.5, 4.2, 13.5);
    camera.lookAt(0, 1.5, -4);

    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight('#7dd3fc', '#0f172a', 1.1);
    const key = new THREE.DirectionalLight('#fff2cc', 2.4);
    key.position.set(12, 18, 12);
    const rim = new THREE.DirectionalLight('#00d8ff', 1.6);
    rim.position.set(-14, 6, -12);
    scene.add(hemi, key, rim);

    // Neon Wireframe Globe
    const globeTex = createGlobeWireframeTexture();
    const globe = new THREE.Mesh(
      new THREE.SphereGeometry(12.5, 32, 24),
      new THREE.MeshBasicMaterial({ map: globeTex, transparent: true, opacity: 0.72 })
    );
    globe.position.set(4.5, 4.0, -22);
    scene.add(globe);

    const globeRing = new THREE.Mesh(
      new THREE.TorusGeometry(15.2, 0.14, 8, 64),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.65 })
    );
    globeRing.rotation.x = Math.PI * 0.42;
    globeRing.rotation.y = 0.25;
    globeRing.position.copy(globe.position);
    scene.add(globeRing);

    // Sleek neon grid floor plane
    const grid = new THREE.GridHelper(140, 36, 0x00d8ff, 0x1e293b);
    grid.position.y = -0.02;
    scene.add(grid);

    // Hero racing kart cruising foreground
    const kartRig = buildKartMesh(chassisId, tireId, gliderId, '#ef4444');
    kartRig.root.position.set(2.4, 0, 2.2);
    kartRig.root.rotation.y = -0.45;
    kartRig.exhaustFlames.forEach((f) => {
      f.visible = true;
    });
    scene.add(kartRig.root);

    // Rival trailing kart
    const rivalRig = buildKartMesh('aero_gt', 'cyber_disc', 'cyber_delta', '#00b8ff');
    rivalRig.root.position.set(7.2, 0, -2.5);
    rivalRig.root.rotation.y = -0.45;
    rivalRig.exhaustFlames.forEach((f) => {
      f.visible = true;
    });
    scene.add(rivalRig.root);

    let disposed = false;
    let frameId = 0;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 85);
        }
      };
      frameId = window.setTimeout(poll, 6);
    }

    const animate = () => {
      if (disposed) return;
      const t = clock.getElapsedTime();

      globe.rotation.y = t * 0.14;
      globe.rotation.x = Math.sin(t * 0.15) * 0.08;
      globeRing.rotation.z = t * 0.18;

      grid.position.z = (t * 16) % 3.88;

      // Subtle cinematic camera pan + kart bob/wheel spin
      kartRig.wheels.forEach((w) => {
        w.rotation.x = t * 14;
      });
      rivalRig.wheels.forEach((w) => {
        w.rotation.x = t * 14;
      });
      kartRig.bodyGroup.position.y = Math.sin(t * 12) * 0.025;
      kartRig.exhaustFlames.forEach((f) => {
        f.scale.setScalar(0.85 + Math.sin(t * 30) * 0.2);
      });
      camera.position.x = 6.2 + Math.sin(t * 0.32) * 1.1;
      camera.position.y = 4.1 + Math.cos(t * 0.26) * 0.35;
      camera.lookAt(1.8, 1.5, -5.5);

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(animate);
      else frameId = requestAnimationFrame(animate);
    };

    animate();

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      kartRig.dispose();
      rivalRig.dispose();
      globeTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, [chassisId, tireId, gliderId]);

  const handleSubmitJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeRoomCode(codeInput);
    if (cleaned.length === 6) onJoinRoom(cleaned);
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-950">
      {/* Live 3D Background Canvas */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" data-testid="title-canvas" />

      {/* Measured contrast scrim */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(115deg, rgba(6,12,27,0.88) 0%, rgba(6,12,27,0.52) 48%, rgba(6,12,27,0.18) 100%)',
        }}
      />

      {/* Top-right compact audio & settings icons */}
      <div className="absolute top-5 right-6 z-20 flex items-center gap-2.5">
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'ミュート解除' : 'ミュート'}
          className="h-11 w-11 rounded-lg flex items-center justify-center border border-white/20 bg-slate-950/75 text-white hover:bg-sky-500/25 transition-colors cursor-pointer"
        >
          {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="設定"
          className="h-11 w-11 rounded-lg flex items-center justify-center border border-white/20 bg-slate-950/75 text-white hover:bg-sky-500/25 transition-colors cursor-pointer"
        >
          <Settings className="w-5 h-5" />
        </button>
      </div>

      {/* Main Title Overlay */}
      <div className="relative z-10 flex flex-col justify-between w-full h-full p-8 md:p-12 pointer-events-none">
        {/* Top / Center Logo Lockup */}
        <div className="flex flex-col items-start max-w-2xl mt-2 md:mt-6">
          {/* Custom inline SVG metallic checkered logo */}
          <svg
            viewBox="0 0 640 165"
            className="w-full max-w-[540px] h-auto drop-shadow-[0_10px_28px_rgba(0,0,0,0.85)]"
            aria-label="GEO KART WORLD"
          >
            <defs>
              <linearGradient id="metalText" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="45%" stopColor="#dbeafe" />
                <stop offset="100%" stopColor="#64748b" />
              </linearGradient>
              <linearGradient id="worldGoldCyan" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#00e5ff" />
                <stop offset="50%" stopColor="#fde047" />
                <stop offset="100%" stopColor="#f59e0b" />
              </linearGradient>
            </defs>
            {/* Checkered speed flag accent strip */}
            <g transform="translate(8, 12) skewX(-18)">
              <rect x="0" y="0" width="24" height="14" fill="#ffffff" />
              <rect x="24" y="0" width="24" height="14" fill="#0f172a" />
              <rect x="48" y="0" width="24" height="14" fill="#ffffff" />
              <rect x="72" y="0" width="24" height="14" fill="#0f172a" />
              <rect x="96" y="0" width="24" height="14" fill="#38bdf8" />
              <rect x="120" y="0" width="120" height="14" fill="#facc15" />
            </g>
            <text
              x="12"
              y="98"
              fontFamily="Impact, Arial Black, sans-serif"
              fontSize="88"
              fontStyle="italic"
              fontWeight="900"
              fill="url(#metalText)"
              stroke="#091124"
              strokeWidth="12"
              paintOrder="stroke"
            >
              GEO KART
            </text>
            {/* Glowing globe emblem beside WORLD */}
            <g transform="translate(36, 134)">
              <circle r="22" fill="#0369a1" stroke="#fde047" strokeWidth="4" />
              <ellipse rx="10" ry="22" fill="none" stroke="#7dd3fc" strokeWidth="2.5" />
              <line x1="-22" y1="0" x2="22" y2="0" stroke="#7dd3fc" strokeWidth="2.5" />
            </g>
            <text
              x="76"
              y="153"
              fontFamily="Impact, Arial Black, sans-serif"
              fontSize="58"
              fontStyle="italic"
              fontWeight="900"
              letterSpacing="6"
              fill="url(#worldGoldCyan)"
              stroke="#091124"
              strokeWidth="10"
              paintOrder="stroke"
            >
              WORLD
            </text>
          </svg>

          <p className="mt-2 text-sm md:text-base font-bold text-sky-200/90 tracking-wide">
            世界20都市・全60コースの実在道路を駆け抜ける3Dオンライン対戦レース
          </p>
        </div>

        {/* Bottom-left Action Panel (Player Name + 3 Chamfered Card Buttons) */}
        <div className="pointer-events-auto flex flex-col gap-4 max-w-md w-full mb-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="player-name-input" className="text-xs font-bold text-sky-200 tracking-wide">
              レーサー名
            </label>
            <input
              id="player-name-input"
              type="text"
              maxLength={14}
              value={playerName}
              onChange={(e) => onPlayerNameChange(e.target.value)}
              placeholder="名前を入力"
              className="w-full h-11 px-4 rounded-lg bg-slate-950/85 border border-sky-400/50 text-white font-bold text-base focus:outline-none focus:border-amber-400"
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            <button
              type="button"
              data-start="true"
              onClick={onPlaySolo}
              className="chamfer-btn h-14 px-6 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-lg flex items-center justify-between transition-transform hover:translate-x-1 cursor-pointer shadow-lg"
            >
              <span className="flex items-center gap-3">
                <Play className="w-6 h-6 fill-slate-950" />
                一人で遊ぶ
              </span>
              <span className="text-xs font-bold opacity-80">ワールド選択へ</span>
            </button>

            <button
              type="button"
              onClick={onCreateRoom}
              disabled={connecting}
              className="chamfer-btn h-13 px-6 bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 font-black text-base flex items-center justify-between transition-transform hover:translate-x-1 cursor-pointer shadow-lg"
            >
              <span className="flex items-center gap-3">
                <Users className="w-5 h-5" />
                ルームを作る
              </span>
              <span className="text-xs font-bold opacity-85">6桁コード発行</span>
            </button>

            <button
              type="button"
              onClick={() => setJoinMode((v) => !v)}
              disabled={connecting}
              className="chamfer-btn h-13 px-6 bg-slate-900/90 hover:bg-slate-800 border border-white/25 text-white font-black text-base flex items-center justify-between transition-transform hover:translate-x-1 cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <LogIn className="w-5 h-5 text-sky-400" />
                ルームに入る
              </span>
              <span className="text-xs font-bold text-slate-300">コード参加</span>
            </button>
          </div>

          {joinMode && (
            <form onSubmit={handleSubmitJoin} className="flex gap-2 mt-1">
              <input
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(normalizeRoomCode(e.target.value))}
                placeholder="6桁コード (例: K8M4X2)"
                aria-label="ルームコード"
                className="flex-1 h-11 px-3 rounded-lg bg-slate-950/90 border border-sky-400/60 text-amber-300 font-mono-num font-bold tracking-widest uppercase focus:outline-none"
              />
              <button
                type="submit"
                disabled={connecting || codeInput.length !== 6}
                className="h-11 px-5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-black cursor-pointer whitespace-nowrap"
              >
                {connecting ? '接続中...' : '参加'}
              </button>
            </form>
          )}

          {netError && (
            <p className="text-xs font-bold text-rose-400 bg-rose-950/75 border border-rose-500/40 rounded-md px-3 py-2">
              {netError}
            </p>
          )}
        </div>

        {/* Single flat bottom control hint */}
        <div className="absolute bottom-5 right-8 hidden md:block text-xs font-semibold text-slate-300/80 tracking-wide">
          WASD / 矢印 運転 · Shift ドリフト · Space アイテム · Esc ポーズ
        </div>
      </div>
    </div>
  );
}
