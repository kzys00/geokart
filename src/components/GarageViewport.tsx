import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildKartMesh, type KartMeshRig } from '../game/models';
import { createGarageFloorTexture } from '../game/textures';
import type { ChassisId, GliderId, TireId } from '../game/types';

interface GarageViewportProps {
  chassisId: ChassisId;
  tireId: TireId;
  gliderId: GliderId;
  paintColor: string;
}

/**
 * MK8D-inspired spotlight rotating 3D garage turntable.
 * Supports mouse/touch drag rotation, part-snap bounce animation & spark burst!
 */
export function GarageViewport({ chassisId, tireId, gliderId, paintColor }: GarageViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const kartRigRef = useRef<KartMeshRig | null>(null);
  const bounceRef = useRef(0);
  const sparkTimerRef = useRef(0);
  const yawRef = useRef(0.55);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);
  const triggerRenderRef = useRef<(() => void) | null>(null);

  // Mount Three.js renderer once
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
    scene.background = new THREE.Color('#091124');
    scene.fog = new THREE.FogExp2('#091124', 0.04);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(42, Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight), 0.1, 100);
    camera.position.set(0, 2.35, 5.2);
    camera.lookAt(0, 0.9, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Studio 3-point spotlight rig
    const hemi = new THREE.HemisphereLight('#bae6fd', '#0f172a', 1.1);
    const key = new THREE.DirectionalLight('#fff5db', 2.8);
    key.position.set(4, 7, 5);
    const rim = new THREE.DirectionalLight('#38bdf8', 2.0);
    rim.position.set(-5, 4, -5);
    scene.add(hemi, key, rim);

    // Turntable podium
    const floorTex = createGarageFloorTexture();
    const turntable = new THREE.Mesh(
      new THREE.CylinderGeometry(2.55, 2.75, 0.24, 48),
      new THREE.MeshStandardMaterial({ map: floorTex, metalness: 0.45, roughness: 0.3 })
    );
    turntable.position.y = -0.12;
    scene.add(turntable);

    const rimLight = new THREE.Mesh(
      new THREE.TorusGeometry(2.6, 0.055, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    rimLight.rotation.x = Math.PI / 2;
    rimLight.position.y = 0.01;
    scene.add(rimLight);

    // Spark burst ring particles for part-swap feedback
    const sparkGroup = new THREE.Group();
    const sparks: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3 }> = [];
    const sparkGeo = new THREE.OctahedronGeometry(0.09, 0);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(sparkGeo, sparkMat);
      const ang = (i / 16) * Math.PI * 2;
      sparks.push({ mesh: m, vel: new THREE.Vector3(Math.cos(ang) * 2.4, 1.5 + (i % 3) * 0.6, Math.sin(ang) * 2.4) });
      sparkGroup.add(m);
    }
    sparkGroup.visible = false;
    scene.add(sparkGroup);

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
        if (st === gl.UNSIGNALED) frameId = window.setTimeout(poll, 6);
        else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 85);
        }
      };
      frameId = window.setTimeout(poll, 6);
    }

    const animate = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);

      if (!draggingRef.current && !isSoftwareGl) {
        yawRef.current += dt * 0.42;
      }

      if (bounceRef.current > 0) {
        bounceRef.current = Math.max(0, bounceRef.current - dt * 3.4);
      }

      const rig = kartRigRef.current;
      if (rig) {
        rig.root.rotation.y = yawRef.current;
        const b = Math.sin(bounceRef.current * Math.PI) * 0.28;
        rig.root.position.y = b;
        rig.bodyGroup.scale.set(1 + b * 0.25, 1 - b * 0.22, 1 + b * 0.25);
        rig.gliderGroup.visible = true;
        rig.gliderGroup.scale.setScalar(0.58);
        rig.gliderGroup.position.set(0, 2.05, -0.55);
        rig.driverHead.rotation.y = Math.sin(clock.elapsedTime * 1.6) * 0.2;
        rig.scarf.rotation.x = 0.22 + Math.sin(clock.elapsedTime * 5.0) * 0.08;
      }

      turntable.rotation.y = yawRef.current;

      if (sparkTimerRef.current > 0) {
        sparkTimerRef.current = Math.max(0, sparkTimerRef.current - dt);
        sparkGroup.visible = true;
        const prog = 1 - sparkTimerRef.current / 0.48;
        sparks.forEach((s) => {
          s.mesh.position.set(s.vel.x * prog, 0.8 + s.vel.y * prog - prog * prog * 1.4, s.vel.z * prog);
          s.mesh.scale.setScalar(Math.max(0.01, 1 - prog));
        });
      } else {
        sparkGroup.visible = false;
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(animate);
      else frameId = requestAnimationFrame(animate);
    };

    triggerRenderRef.current = () => {
      renderer.render(scene, camera);
    };

    animate();

    const ro = new ResizeObserver(() => {
      if (!container) return;
      camera.aspect = Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    });
    ro.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      kartRigRef.current?.dispose();
      floorTex.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, []);

  // Swap kart parts dynamically with bounce & spark burst
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (kartRigRef.current) {
      scene.remove(kartRigRef.current.root);
      kartRigRef.current.dispose();
    }
    const nextRig = buildKartMesh(chassisId, tireId, gliderId, paintColor);
    nextRig.root.rotation.y = yawRef.current;
    nextRig.gliderGroup.visible = true;
    nextRig.gliderGroup.scale.setScalar(0.58);
    nextRig.gliderGroup.position.set(0, 2.05, -0.55);
    scene.add(nextRig.root);
    kartRigRef.current = nextRig;
    bounceRef.current = 1.0;
    sparkTimerRef.current = 0.48;
    triggerRenderRef.current?.();
  }, [chassisId, tireId, gliderId, paintColor]);

  const onPointerDown = (e: React.PointerEvent) => {
    draggingRef.current = true;
    lastXRef.current = e.clientX;
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!draggingRef.current) return;
    const dx = e.clientX - lastXRef.current;
    lastXRef.current = e.clientX;
    yawRef.current += dx * 0.012;
  };
  const onPointerUp = () => {
    draggingRef.current = false;
  };

  return (
    <div
      ref={mountRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerLeave={onPointerUp}
      className="w-full h-full cursor-grab active:cursor-grabbing relative"
      data-testid="garage-canvas"
      aria-label="3Dマシンプレビュー（ドラッグで回転）"
    />
  );
}
