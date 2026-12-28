import * as THREE from 'three';
import { getChassis, getGlider, getTire } from './catalog';
import { getCoursePalette } from './cityPalettes';
import {
  minDistToTrackCenterline,
  RAMP_LENGTH,
  RAMP_SLOPE_DEG,
  RAMP_WIDTH_FACTOR,
} from './geoEngine';
import { getCourse } from './worlds';
import {
  createAsphaltTextures,
  createBoostPadTexture,
  createCarbonFiberTexture,
  createCheckerTexture,
  createContactShadowTexture,
  createCurbTexture,
  createCurveArrowTexture,
  createFacadeTexture,
  createGroundTexture,
  createItemBoxTexture,
  createLandmarkWindowTexture,
  createRedBrickTexture,
  createRoofTileTexture,
  createShellCarapaceTexture,
  createStartBannerTexture,
  createStoneWallTexture,
  createTireTreadBumpTexture,
} from './textures';
import type {
  BuiltTrackData,
  ChassisId,
  CityMeta,
  GliderId,
  LandmarkKind,
  TimeOfDay,
  TireId,
} from './types';

export interface KartMeshRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Mesh[];
  frontPivots: THREE.Group[];
  driverBody: THREE.Group;
  driverHead: THREE.Group;
  driverArms: THREE.Group;
  driverArmL: THREE.Group;
  driverArmR: THREE.Group;
  scarf: THREE.Mesh;
  exhaustFlames: THREE.Mesh[];
  boostParticles: THREE.Points;
  stallSmoke: THREE.Points;
  taillightMats: THREE.MeshStandardMaterial[];
  gliderGroup: THREE.Group;
  starHalo: THREE.Mesh;
  driftSparks: THREE.Group;
  bodyMaterials: THREE.MeshStandardMaterial[];
  sparkMats: THREE.MeshBasicMaterial[];
  dispose: () => void;
}

let _sharedCarbonTex: THREE.CanvasTexture | null = null;
let _sharedTreadTex: THREE.CanvasTexture | null = null;
let _sharedShadowTex: THREE.CanvasTexture | null = null;

function getSharedTextures() {
  if (!_sharedCarbonTex) _sharedCarbonTex = createCarbonFiberTexture(4);
  if (!_sharedTreadTex) _sharedTreadTex = createTireTreadBumpTexture();
  if (!_sharedShadowTex) _sharedShadowTex = createContactShadowTexture();
  return {
    carbon: _sharedCarbonTex,
    tread: _sharedTreadTex,
    shadow: _sharedShadowTex,
  };
}

/**
 * Friendly 2.5–3 Head-Tall Stylized Racer + High-Detail Precision Kart.
 * Built around local +Z forward so `heading` maps cleanly to `rotation.y`.
 */
export function buildKartMesh(
  chassisId: ChassisId,
  tireId: TireId,
  gliderId: GliderId,
  paintColor?: string
): KartMeshRig {
  const chassis = getChassis(chassisId);
  const tire = getTire(tireId);
  const glider = getGlider(gliderId);
  const shared = getSharedTextures();

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const primaryHex = paintColor ?? chassis.primaryColor;
  const paintMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(primaryHex),
    metalness: 0.22,
    roughness: 0.34,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(chassis.accentColor),
    metalness: 0.3,
    roughness: 0.35,
  });
  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: shared.carbon,
    metalness: 0.18,
    roughness: 0.58,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.85,
    roughness: 0.2,
  });
  const brakeDiscMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.78,
    roughness: 0.32,
  });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    metalness: 0.25,
    roughness: 0.4,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(tire.treadColor),
    bumpMap: shared.tread,
    bumpScale: 0.06,
    roughness: 0.86,
    metalness: 0.04,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(tire.rimColor),
    metalness: 0.72,
    roughness: 0.26,
  });
  const rimAccentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(tire.accentColor),
    emissive: new THREE.Color(tire.accentColor),
    emissiveIntensity: 0.25,
    roughness: 0.35,
  });
  const springMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.5,
    roughness: 0.3,
  });

  const bodyMaterials: THREE.MeshStandardMaterial[] = [paintMat, accentMat];

  // Ground contact shadow disc
  const shadowMesh = new THREE.Mesh(
    new THREE.CircleGeometry(1.75, 24),
    new THREE.MeshBasicMaterial({
      map: shared.shadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.5,
    })
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.03;
  root.add(shadowMesh);

  // Undertray chassis base (carbon fiber)
  const basePlate = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.14, 2.38), carbonMat);
  basePlate.position.set(0, 0.33, 0.05);
  basePlate.castShadow = true;
  bodyGroup.add(basePlate);

  // Tubular front bumper with side mounts
  const frontBumper = new THREE.Mesh(
    new THREE.TorusGeometry(0.62, 0.055, 8, 18, Math.PI),
    chromeMat
  );
  frontBumper.rotation.x = Math.PI / 2;
  frontBumper.position.set(0, 0.32, 1.08);
  bodyGroup.add(frontBumper);

  // Sculpted streamlined cowl silhouettes per chassis
  if (chassisId === 'hyper_f1') {
    const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.44, 1.44, 14), paintMat);
    nose.rotation.x = Math.PI / 2;
    nose.scale.set(1.22, 1, 0.58);
    nose.position.set(0, 0.5, 0.9);
    bodyGroup.add(nose);

    const frontWing = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.07, 0.42), accentMat);
    frontWing.position.set(0, 0.27, 1.54);
    bodyGroup.add(frontWing);

    const sidePodL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.32, 1.15), paintMat);
    sidePodL.position.set(-0.62, 0.52, -0.05);
    const sidePodR = sidePodL.clone();
    sidePodR.position.x = 0.62;
    bodyGroup.add(sidePodL, sidePodR);
  } else if (chassisId === 'aero_gt') {
    const cowl = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.38, 1.28), paintMat);
    cowl.position.set(0, 0.54, 0.58);
    bodyGroup.add(cowl);

    const noseSlope = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.24, 0.68), paintMat);
    noseSlope.rotation.x = 0.32;
    noseSlope.position.set(0, 0.45, 1.25);
    bodyGroup.add(noseSlope);

    const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.08, 0.32), carbonMat);
    splitter.position.set(0, 0.25, 1.5);
    bodyGroup.add(splitter);
  } else if (chassisId === 'off_quad') {
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.48, 1.48), paintMat);
    hood.position.set(0, 0.66, 0.32);
    bodyGroup.add(hood);

    const bullbar = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.06, 8, 16, Math.PI), chromeMat);
    bullbar.position.set(0, 0.52, 1.28);
    bodyGroup.add(bullbar);

    const fenderL = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.74), accentMat);
    fenderL.position.set(-0.74, 0.78, 0.55);
    const fenderR = fenderL.clone();
    fenderR.position.x = 0.74;
    bodyGroup.add(fenderL, fenderR);
  } else if (chassisId === 'street_b') {
    const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.48, 1.18, 8, 14), paintMat);
    hull.rotation.x = Math.PI / 2;
    hull.scale.set(1.25, 1, 0.62);
    hull.position.set(0, 0.52, 0.18);
    bodyGroup.add(hull);
  } else {
    // Classic Pipe Frame with rounded racing fairing
    const railL = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 2.2, 10), chromeMat);
    railL.rotation.x = Math.PI / 2;
    railL.position.set(-0.63, 0.38, 0.04);
    const railR = railL.clone();
    railR.position.x = 0.63;
    bodyGroup.add(railL, railR);

    const noseCowl = new THREE.Mesh(new THREE.SphereGeometry(0.58, 16, 12), paintMat);
    noseCowl.scale.set(1.08, 0.54, 1.5);
    noseCowl.position.set(0, 0.52, 0.68);
    bodyGroup.add(noseCowl);

    // Racing number stripe on hood
    const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.92), accentMat);
    hoodStripe.position.set(0, 0.8, 0.74);
    hoodStripe.rotation.x = 0.24;
    bodyGroup.add(hoodStripe);

    const sideFairingL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.98), paintMat);
    sideFairingL.position.set(-0.63, 0.48, 0.04);
    const sideFairingR = sideFairingL.clone();
    sideFairingR.position.x = 0.63;
    bodyGroup.add(sideFairingL, sideFairingR);
  }

  // Headlight pods with bezel rings
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 1.0,
  });
  for (const sx of [-0.38, 0.38]) {
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.125, 0.14, 12), chromeMat);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.set(sx, 0.56, 1.32);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), headlightMat);
    lens.scale.set(1.05, 0.9, 0.55);
    lens.position.set(sx, 0.56, 1.38);
    bodyGroup.add(bezel, lens);
  }

  // Steering column shaft connecting cowl bulkhead up to steering wheel
  const steeringShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.72, 8), chromeMat);
  steeringShaft.rotation.x = -0.68;
  steeringShaft.position.set(0, 0.76, 0.64);
  bodyGroup.add(steeringShaft);

  // Suspension coil springs & A-arms connecting chassis to wheel hubs
  const wheelCoords: Array<{ x: number; z: number; front: boolean; scale: number }> = [
    { x: -0.88, z: 0.9, front: true, scale: 0.92 },
    { x: 0.88, z: 0.9, front: true, scale: 0.92 },
    { x: -0.94, z: -0.8, front: false, scale: 1.08 },
    { x: 0.94, z: -0.8, front: false, scale: 1.08 },
  ];
  for (const wc of wheelCoords) {
    const sx = Math.sign(wc.x);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.12), carbonMat);
    arm.position.set(sx * 0.64, 0.34, wc.z);
    bodyGroup.add(arm);

    // Stacked coil spring rings
    for (let c = 0; c < 4; c++) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.017, 6, 12), springMat);
      coil.rotation.x = Math.PI / 2;
      coil.position.set(sx * 0.62, 0.38 + c * 0.065, wc.z);
      bodyGroup.add(coil);
    }
  }

  // Rear detailed engine block + twin vertical piston cylinders!
  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.42, 0.66), carbonMat);
  engine.position.set(0, 0.54, -0.78);
  bodyGroup.add(engine);

  for (const sx of [-0.2, 0.2]) {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.36, 10), brakeDiscMat);
    cyl.position.set(sx, 0.78, -0.74);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.07, 10), chromeMat);
    cap.position.set(sx, 0.97, -0.74);
    bodyGroup.add(cyl, cap);
  }

  // Glowing taillights (flare bright red during braking!)
  const taillightMats: THREE.MeshStandardMaterial[] = [];
  for (const sx of [-0.46, 0.46]) {
    const tlMat = new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      emissive: 0xef4444,
      emissiveIntensity: 0.35,
      roughness: 0.25,
    });
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.08), tlMat);
    tl.position.set(sx, 0.58, -1.16);
    bodyGroup.add(tl);
    taillightMats.push(tlMat);
  }

  // Dual angled chrome exhaust pipes + boost flame cones
  const exhaustFlames: THREE.Mesh[] = [];
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.92,
  });
  for (const sx of [-0.34, 0.34]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.125, 0.66, 12), chromeMat);
    pipe.rotation.x = Math.PI * 0.38;
    pipe.position.set(sx, 0.74, -1.18);
    bodyGroup.add(pipe);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.72, 10), flameMat.clone());
    flame.rotation.x = -Math.PI * 0.62;
    flame.position.set(sx, 0.87, -1.56);
    flame.visible = false;
    bodyGroup.add(flame);
    exhaustFlames.push(flame);
  }

  // Blue-to-orange rocket boost flame/speedline particle stream behind exhausts
  const boostCount = 44;
  const boostPos = new Float32Array(boostCount * 3);
  const boostCol = new Float32Array(boostCount * 3);
  for (let i = 0; i < boostCount; i++) {
    const side = i % 2 === 0 ? -0.34 : 0.34;
    const t = i / boostCount;
    boostPos[i * 3] = side + (Math.random() - 0.5) * 0.42;
    boostPos[i * 3 + 1] = 0.55 + Math.random() * 0.55;
    boostPos[i * 3 + 2] = -1.35 - t * 3.8;
    // Blue core -> cyan -> bright orange tail
    const r = t < 0.4 ? 0.22 + t * 1.4 : 1.0;
    const g = t < 0.4 ? 0.78 : Math.max(0.28, 0.92 - t * 0.65);
    const b = t < 0.45 ? 1.0 : Math.max(0.08, 1.0 - (t - 0.45) * 1.9);
    boostCol[i * 3] = r;
    boostCol[i * 3 + 1] = g;
    boostCol[i * 3 + 2] = b;
  }
  const boostGeo = new THREE.BufferGeometry();
  boostGeo.setAttribute('position', new THREE.BufferAttribute(boostPos, 3));
  boostGeo.setAttribute('color', new THREE.BufferAttribute(boostCol, 3));
  const boostParticles = new THREE.Points(
    boostGeo,
    new THREE.PointsMaterial({
      size: 0.42,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  boostParticles.visible = false;
  root.add(boostParticles);

  // Soft grey smoke puff particles for false start / engine stall
  const smokeCount = 26;
  const smokePos = new Float32Array(smokeCount * 3);
  for (let i = 0; i < smokeCount; i++) {
    const t = i / smokeCount;
    smokePos[i * 3] = (Math.random() - 0.5) * 1.1;
    smokePos[i * 3 + 1] = 0.55 + t * 1.25;
    smokePos[i * 3 + 2] = -1.2 - t * 2.2;
  }
  const smokeGeo = new THREE.BufferGeometry();
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
  const stallSmoke = new THREE.Points(
    smokeGeo,
    new THREE.PointsMaterial({
      color: 0x94a3b8,
      size: 0.68,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    })
  );
  stallSmoke.visible = false;
  root.add(stallSmoke);

  // Rear aero spoiler wing
  const wingW = chassisId === 'hyper_f1' ? 1.76 : 1.48;
  const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(wingW, 0.08, 0.34), accentMat);
  wingBlade.position.set(0, 1.08, -1.06);
  wingBlade.rotation.x = -0.18;
  bodyGroup.add(wingBlade);

  for (const sx of [-0.48, 0.48]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.46, 0.2), carbonMat);
    strut.position.set(sx, 0.85, -1.02);
    bodyGroup.add(strut);
  }

  // Bucket seat
  const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.62, 0.16), carbonMat);
  seatBack.position.set(0, 0.72, -0.46);
  seatBack.rotation.x = -0.2;
  bodyGroup.add(seatBack);

  // ── Friendly 2.5–3 Head-Tall Stylized Racer Character ──
  const driverBody = new THREE.Group();
  driverBody.position.set(0, 0.56, -0.14);
  bodyGroup.add(driverBody);

  const suitMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.48 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xffd5b0, roughness: 0.62 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.2 });
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const blushMat = new THREE.MeshBasicMaterial({ color: 0xfca5a5, transparent: true, opacity: 0.75 });
  const goggleGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    metalness: 0.4,
    roughness: 0.12,
    transparent: true,
    opacity: 0.78,
  });

  // Racing suit torso + collar + chest stripe
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.26, 8, 12), suitMat);
  torso.position.set(0, 0.26, 0);
  driverBody.add(torso);

  const chestStripe = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.36), paintMat);
  chestStripe.position.set(0, 0.28, 0.04);
  driverBody.add(chestStripe);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.055, 8, 16), accentMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.48, 0);
  driverBody.add(collar);

  // Flowing animated racing scarf trailing backward
  const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.68), accentMat);
  scarf.position.set(0, 0.48, -0.4);
  scarf.rotation.x = 0.22;
  driverBody.add(scarf);

  // Arms container + left/right independent animated arm groups
  const driverArms = new THREE.Group();
  driverArms.position.set(0, 0.38, 0.04);
  driverBody.add(driverArms);

  const makeArm = (side: -1 | 1) => {
    const ag = new THREE.Group();
    ag.position.set(side * 0.24, 0, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.064, 0.48, 8), paintMat);
    sleeve.rotation.x = Math.PI * 0.46;
    sleeve.position.set(side * -0.04, -0.04, 0.24);
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), suitMat);
    glove.position.set(side * -0.08, -0.08, 0.45);
    ag.add(sleeve, glove);
    return ag;
  };
  const driverArmL = makeArm(-1);
  const driverArmR = makeArm(1);
  driverArms.add(driverArmL, driverArmR);

  // Steering wheel
  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.036, 8, 16), carbonMat);
  steeringWheel.position.set(0, -0.02, 0.46);
  steeringWheel.rotation.x = -0.35;
  driverArms.add(steeringWheel);

  // Cute large 2.5–3 head-tall Head + Expressive Face + Cap Helmet + Goggles!
  const driverHead = new THREE.Group();
  driverHead.position.set(0, 0.78, 0.02);
  driverBody.add(driverHead);

  const face = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 16), skinMat);
  driverHead.add(face);

  // Big cute expressive eyes + white sparkle catchlights
  for (const sx of [-0.11, 0.11]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 10), eyeMat);
    eye.scale.set(0.95, 1.25, 0.6);
    eye.position.set(sx, 0.02, 0.285);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), whiteMat);
    glint.position.set(sx + 0.02, 0.055, 0.318);
    const cheek = new THREE.Mesh(new THREE.CircleGeometry(0.052, 10), blushMat);
    cheek.position.set(sx * 1.48, -0.075, 0.27);
    cheek.rotation.y = sx * 1.2;
    driverHead.add(eye, glint, cheek);
  }

  // Cheerful smile arc
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.014, 6, 12, Math.PI), eyeMat);
  smile.rotation.z = Math.PI;
  smile.position.set(0, -0.08, 0.295);
  driverHead.add(smile);

  // Colored racing helmet/cap dome covering back & top of head
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.345, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.6),
    paintMat
  );
  cap.rotation.x = -0.25;
  cap.position.set(0, 0.05, -0.02);
  driverHead.add(cap);

  // Cap visor brim
  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.22), accentMat);
  brim.position.set(0, 0.17, 0.29);
  brim.rotation.x = 0.12;
  driverHead.add(brim);

  // Oversized cute aviator racing goggles resting on helmet brow
  const goggleStrap = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.032, 8, 22), carbonMat);
  goggleStrap.rotation.x = Math.PI / 2 - 0.18;
  goggleStrap.position.set(0, 0.22, -0.01);
  driverHead.add(goggleStrap);

  for (const sx of [-0.14, 0.14]) {
    const frame = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.09, 14), chromeMat);
    frame.rotation.x = Math.PI / 2 - 0.22;
    frame.position.set(sx, 0.25, 0.28);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.098, 14), goggleGlassMat);
    glass.position.set(sx, 0.26, 0.326);
    glass.rotation.x = -0.22;
    driverHead.add(frame, glass);
  }

  // Four detailed wheels with brake discs, calipers & multi-spoke alloy rims!
  const wheels: THREE.Mesh[] = [];
  const frontPivots: THREE.Group[] = [];

  for (const wp of wheelCoords) {
    const r = tire.radius * wp.scale;
    const w = tire.width * wp.scale;
    const pivot = new THREE.Group();
    pivot.position.set(wp.x, r, wp.z);
    root.add(pivot);
    if (wp.front) frontPivots.push(pivot);

    // Grooved rubber tire
    const wMesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 20), tireMat);
    wMesh.rotation.z = Math.PI / 2;
    pivot.add(wMesh);

    // Visible brake disc + red caliper on inside hub face
    const sideSign = wp.x < 0 ? 1 : -1;
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.56, r * 0.56, 0.055, 16), brakeDiscMat);
    disc.rotation.z = Math.PI / 2;
    disc.position.x = sideSign * (w * 0.42);
    pivot.add(disc);

    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.09, r * 0.34, r * 0.24), caliperMat);
    caliper.position.set(sideSign * (w * 0.46), r * 0.26, 0);
    pivot.add(caliper);

    // Outer recessed rim barrel
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.56, r * 0.56, w + 0.02, 16), rimMat);
    rim.rotation.z = Math.PI / 2;
    pivot.add(rim);

    // 5 alloy wheel spokes on outer face
    const outX = wp.x < 0 ? -(w * 0.51) : w * 0.51;
    for (let s = 0; s < 5; s++) {
      const ang = (s / 5) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.035, r * 0.48, 0.055), chromeMat);
      spoke.position.set(outX, Math.cos(ang) * r * 0.24, Math.sin(ang) * r * 0.24);
      spoke.rotation.x = ang;
      pivot.add(spoke);
    }

    // Center hub nut + neon accent ring
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.55, 0.028, 8, 20), rimAccentMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.x = wp.x < 0 ? -w * 0.525 : w * 0.525;
    pivot.add(ring);

    wheels.push(wMesh);
  }

  // Parachute/glider removed: keep empty hidden group for rig compatibility
  void glider;
  void gliderId;
  const gliderGroup = new THREE.Group();
  gliderGroup.visible = false;
  root.add(gliderGroup);

  // Drift spark meshes behind rear tires
  const driftSparks = new THREE.Group();
  const sparkMats: THREE.MeshBasicMaterial[] = [];
  for (const sx of [-0.94, 0.94]) {
    const mat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.95 });
    const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), mat);
    spark.position.set(sx, 0.24, -1.08);
    driftSparks.add(spark);
    sparkMats.push(mat);
  }
  driftSparks.visible = false;
  root.add(driftSparks);

  // Star invincible rainbow halo
  const starHalo = new THREE.Mesh(
    new THREE.TorusGeometry(1.42, 0.08, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.85 })
  );
  starHalo.rotation.x = Math.PI / 2;
  starHalo.position.y = 0.65;
  starHalo.visible = false;
  root.add(starHalo);

  return {
    root,
    bodyGroup,
    wheels,
    frontPivots,
    driverBody,
    driverHead,
    driverArms,
    driverArmL,
    driverArmR,
    scarf,
    exhaustFlames,
    boostParticles,
    stallSmoke,
    taillightMats,
    gliderGroup,
    starHalo,
    driftSparks,
    bodyMaterials,
    sparkMats,
    dispose: () => {
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
          obj.geometry.dispose();
          const m = obj.material;
          if (Array.isArray(m)) m.forEach((x) => x.dispose());
          else m.dispose();
        }
      });
    },
  };
}

/** Semi-transparent iridescent rainbow crystal Item Box with inner rotating 3D golden `?` & sparkle particles */
export function createItemBoxMesh(): THREE.Group {
  const group = new THREE.Group();
  const tex = createItemBoxTexture();

  // Outer translucent crystal cube
  const outerBox = new THREE.Mesh(
    new THREE.BoxGeometry(1.48, 1.48, 1.48),
    new THREE.MeshPhysicalMaterial({
      map: tex,
      transparent: true,
      opacity: 0.56,
      roughness: 0.12,
      metalness: 0.15,
      reflectivity: 0.9,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.25,
      depthWrite: false,
    })
  );
  outerBox.rotation.set(0.35, 0.78, 0.2);
  group.add(outerBox);

  // Subtle glowing prismatic wireframe bevel cage
  const edgeCage = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.52, 1.52, 1.52)),
    new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 })
  );
  edgeCage.rotation.copy(outerBox.rotation);
  group.add(edgeCage);

  // Inner 3D golden `?` mark built cleanly from extruded curve & dot!
  const qGroup = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.55,
    metalness: 0.72,
    roughness: 0.2,
  });
  const qCurve = new THREE.TorusGeometry(0.24, 0.085, 8, 16, Math.PI * 1.4);
  const qTop = new THREE.Mesh(qCurve, goldMat);
  qTop.position.set(0, 0.18, 0);
  qTop.rotation.z = -Math.PI * 0.15;
  const qStem = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.072, 0.28, 10), goldMat);
  qStem.position.set(0.02, -0.06, 0);
  const qDot = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 10), goldMat);
  qDot.position.set(0.02, -0.34, 0);
  qGroup.add(qTop, qStem, qDot);
  group.add(qGroup);

  // Orbiting light sparkle particles around the crystal
  const sparkCount = 12;
  const sparkPos = new Float32Array(sparkCount * 3);
  for (let i = 0; i < sparkCount; i++) {
    const a = (i / sparkCount) * Math.PI * 2;
    const rad = 1.05 + (i % 3) * 0.16;
    sparkPos[i * 3] = Math.cos(a) * rad;
    sparkPos[i * 3 + 1] = ((i % 5) - 2) * 0.34;
    sparkPos[i * 3 + 2] = Math.sin(a) * rad;
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const particles = new THREE.Points(
    sparkGeo,
    new THREE.PointsMaterial({
      color: 0xfff8c5,
      size: 0.22,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  group.add(particles);

  group.userData = { outerBox, edgeCage, qMark: qGroup, particles };
  return group;
}

/** Spinning golden coin pickup */
export function createCoinMesh(): THREE.Group {
  const group = new THREE.Group();
  const coin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 0.16, 18),
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.32,
      metalness: 0.68,
      roughness: 0.28,
    })
  );
  coin.rotation.x = Math.PI / 2;
  group.add(coin);
  return group;
}

/** Glossy red Dash Mushroom 3D model */
export function createMushroomMesh(): THREE.Group {
  const g = new THREE.Group();
  const capMat = new THREE.MeshStandardMaterial({
    color: 0xef233c,
    roughness: 0.2,
    metalness: 0.08,
  });
  const spotMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.55 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 });

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.45, 14), stemMat);
  stem.position.y = 0.22;
  g.add(stem);

  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.58, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
    capMat
  );
  cap.position.y = 0.42;
  cap.scale.set(1.06, 0.85, 1.06);
  g.add(cap);

  for (const [sx, sy, sz, sr] of [
    [0, 0.82, 0.26, 0.19],
    [-0.4, 0.6, 0.24, 0.15],
    [0.4, 0.6, 0.24, 0.15],
    [0, 0.72, -0.34, 0.18],
  ]) {
    const spot = new THREE.Mesh(new THREE.SphereGeometry(sr, 10, 8), spotMat);
    spot.position.set(sx, sy, sz);
    g.add(spot);
  }
  for (const ex of [-0.11, 0.11]) {
    const eye = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.11, 4, 6), eyeMat);
    eye.position.set(ex, 0.24, 0.31);
    g.add(eye);
  }
  return g;
}

/** Thick beveled golden Star 3D model */
export function createStarMesh(): THREE.Group {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.56 : 0.25;
    const a = (i * Math.PI) / 5 + Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const starGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  starGeo.center();
  const starMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.55,
    metalness: 0.72,
    roughness: 0.18,
  });
  g.add(new THREE.Mesh(starGeo, starMat));

  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 });
  for (const ex of [-0.11, 0.11]) {
    const eye = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.14, 4, 6), eyeMat);
    eye.position.set(ex, 0.02, 0.19);
    g.add(eye);
  }
  return g;
}

/** Sculpted curved 3D Banana peel hazard with flared petals, woody stem & cheeky eyes */
export function createBananaMesh(): THREE.Group {
  const g = new THREE.Group();
  const peelMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.34,
    metalness: 0.04,
  });
  const innerMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.6 });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x713f12, roughness: 0.88 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25 });

  // Central upright cone core
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.28, 0.78, 12), peelMat);
  core.position.y = 0.54;
  g.add(core);

  // 4 flared curved banana peel petals!
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.58, 0),
      new THREE.Vector3(Math.cos(ang) * 0.24, 0.42, Math.sin(ang) * 0.24),
      new THREE.Vector3(Math.cos(ang) * 0.48, 0.14, Math.sin(ang) * 0.48),
      new THREE.Vector3(Math.cos(ang) * 0.58, 0.09, Math.sin(ang) * 0.58),
    ]);
    const petal = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.115, 7, false), peelMat);
    petal.scale.set(1, 0.72, 1);
    g.add(petal);
  }

  // Pale underside base cushion
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.1, 12), innerMat);
  base.position.y = 0.06;
  g.add(base);

  // Woody top stem curving slightly
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.095, 0.26, 7), stemMat);
  stem.position.set(0.04, 1.0, 0);
  stem.rotation.z = -0.24;
  g.add(stem);

  // Cute tiny eyes on the front face
  for (const ex of [-0.07, 0.07]) {
    const eye = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.075, 4, 6), eyeMat);
    eye.position.set(ex, 0.65, 0.18);
    g.add(eye);
  }
  return g;
}

/** High-precision hexagonal-paneled Green / Red / Spiked Blue Shell projectile */
export function createShellMesh(kind: 'green_shell' | 'red_shell' | 'blue_shell'): THREE.Group {
  const g = new THREE.Group();
  const carapaceTex = createShellCarapaceTexture(kind);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
    new THREE.MeshPhysicalMaterial({
      map: carapaceTex,
      roughness: kind === 'blue_shell' ? 0.14 : 0.18,
      metalness: kind === 'blue_shell' ? 0.25 : 0.12,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
      emissive: kind === 'blue_shell' ? 0x1d4ed8 : 0x000000,
      emissiveIntensity: kind === 'blue_shell' ? 0.35 : 0,
    })
  );
  dome.position.y = 0.24;
  dome.scale.set(1, 0.86, 1.05);
  g.add(dome);

  // Sculpted thick white rim flange
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.6, 0.115, 10, 24),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.38, metalness: 0.05 })
  );
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(1, 1.05, 0.9);
  rim.position.y = 0.24;
  g.add(rim);

  // Cream underbelly disk
  const belly = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.44, 0.18, 20),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.65 })
  );
  belly.position.y = 0.11;
  g.add(belly);

  // Iconic spiky crest + side fins for Blue Shell!
  if (kind === 'blue_shell') {
    const spikeMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.22,
      metalness: 0.15,
    });
    const spikeRing = [
      { x: 0, y: 0.84, z: 0, rx: 0, rz: 0, s: 1.15 },
      { x: 0.36, y: 0.68, z: 0.2, rx: 0.25, rz: -0.58, s: 0.85 },
      { x: -0.36, y: 0.68, z: 0.2, rx: 0.25, rz: 0.58, s: 0.85 },
      { x: 0.36, y: 0.68, z: -0.22, rx: -0.25, rz: -0.58, s: 0.85 },
      { x: -0.36, y: 0.68, z: -0.22, rx: -0.25, rz: 0.58, s: 0.85 },
      { x: 0, y: 0.65, z: 0.44, rx: 0.65, rz: 0, s: 0.8 },
      { x: 0, y: 0.65, z: -0.44, rx: -0.65, rz: 0, s: 0.8 },
    ];
    const coneGeo = new THREE.ConeGeometry(0.115, 0.34, 8);
    for (const sp of spikeRing) {
      const m = new THREE.Mesh(coneGeo, spikeMat);
      m.position.set(sp.x, sp.y, sp.z);
      m.rotation.set(sp.rx, 0, sp.rz);
      m.scale.setScalar(sp.s);
      g.add(m);
    }
    const wingGeo = new THREE.BoxGeometry(0.55, 0.08, 0.28);
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.45,
      roughness: 0.25,
    });
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(wingGeo, wingMat);
      wing.position.set(side * 0.78, 0.42, -0.05);
      wing.rotation.z = side * 0.28;
      g.add(wing);
    }
  }

  return g;
}

/**
 * ── Upgrade #2: Exact Wedge Jump Ramp Geometry ──
 * Local space:
 *   - Leading edge at z = -len/2 sits flush at Y = 0.0m (road surface!)
 *   - Slopes smoothly upward toward +Z (forward travel direction!) at 17° (between 15° and 20°)
 *   - Boost chevron texture mapped cleanly so arrows point uphill toward +Z!
 */
function createWedgeRampGroup(
  width: number,
  length: number,
  slopeDeg: number,
  rampTex: THREE.CanvasTexture
): THREE.Group {
  const g = new THREE.Group();
  const h = Math.tan((slopeDeg * Math.PI) / 180) * length;
  const hw = width * 0.5;
  const z0 = -length * 0.5; // entry lip (y = 0)
  const z1 = length * 0.5;  // crest lip (y = h)

  // Sloped top boost deck (separate UV-clean quad!)
  const deckGeo = new THREE.BufferGeometry();
  deckGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [
        -hw, 0.02, z0,
         hw, 0.02, z0,
        -hw, h,    z1,
         hw, h,    z1,
      ],
      3
    )
  );
  deckGeo.setAttribute(
    'uv',
    new THREE.Float32BufferAttribute(
      [
        0, 0,
        1, 0,
        0, 1,
        1, 1,
      ],
      2
    )
  );
  deckGeo.setIndex([0, 1, 2, 1, 3, 2]);
  deckGeo.computeVertexNormals();

  const deckMat = new THREE.MeshStandardMaterial({
    map: rampTex,
    emissiveMap: rampTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.35,
    roughness: 0.42,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  g.add(new THREE.Mesh(deckGeo, deckMat));

  // Solid tapered side skirts & back face down to y = 0
  const bodyGeo = new THREE.BufferGeometry();
  bodyGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [
        // Left triangle
        -hw, 0, z0,  -hw, 0, z1,  -hw, h, z1,
        // Right triangle
         hw, 0, z0,   hw, h, z1,   hw, 0, z1,
        // Back vertical wall
        -hw, 0, z1,   hw, 0, z1,  -hw, h, z1,   hw, h, z1,
      ],
      3
    )
  );
  bodyGeo.setIndex([0, 1, 2, 3, 4, 5, 6, 7, 8, 7, 9, 8]);
  bodyGeo.computeVertexNormals();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.85,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  g.add(new THREE.Mesh(bodyGeo, bodyMat));

  // Glowing side safety rails up the ramp angle
  const railLen = Math.hypot(length, h);
  const slopeRad = Math.atan2(h, length);
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.35,
    roughness: 0.35,
  });
  for (const sx of [-hw + 0.14, hw - 0.14]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, railLen), railMat);
    rail.position.set(sx, h * 0.5 + 0.08, 0);
    rail.rotation.x = -slopeRad;
    g.add(rail);
  }

  return g;
}

// ── Upgrade #5: High-Precision Landmark Architecture Models ──

/** Faithful Tokyo Station (Marunouchi Red-Brick Facade + Twin Octagonal Domes + Imperial Gable + Night Glow!) */
export function buildTokyoStationModel(
  timeOfDay: TimeOfDay = 'day',
  maxAniso = 4,
  texturesOut?: THREE.Texture[]
): THREE.Group {
  const g = new THREE.Group();
  const isNight = timeOfDay === 'night';
  const isSunset = timeOfDay === 'sunset';
  const brickTex = createRedBrickTexture(maxAniso);
  const stoneTex = createStoneWallTexture('#ece4d4', maxAniso);
  texturesOut?.push(brickTex, stoneTex);

  const brickMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: brickTex,
    roughness: 0.88,
    metalness: 0.03,
    emissive: new THREE.Color(isNight ? '#3d1712' : '#000000'),
    emissiveIntensity: isNight ? 0.42 : 0,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xf4efe4,
    map: stoneTex,
    roughness: 0.82,
    metalness: 0.02,
    emissive: new THREE.Color(isNight ? '#3b3224' : '#000000'),
    emissiveIntensity: isNight ? 0.25 : 0,
  });
  const slateMat = new THREE.MeshStandardMaterial({ color: 0x3b5266, roughness: 0.68, metalness: 0.16 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf0be3a,
    roughness: 0.35,
    metalness: 0.55,
    emissive: new THREE.Color(isNight ? '#92600e' : '#000000'),
    emissiveIntensity: isNight ? 0.45 : 0,
  });
  const winMat = new THREE.MeshStandardMaterial({
    color: isNight ? 0xfef08a : isSunset ? 0xfcd34d : 0x263849,
    emissive: new THREE.Color(isNight ? '#f59e0b' : isSunset ? '#d97706' : '#000000'),
    emissiveIntensity: isNight ? 0.9 : isSunset ? 0.38 : 0,
    roughness: 0.45,
  });
  const clockMat = new THREE.MeshStandardMaterial({
    color: 0xfefce8,
    emissive: new THREE.Color(isNight || isSunset ? '#fef08a' : '#ffffff'),
    emissiveIntensity: isNight ? 0.95 : isSunset ? 0.5 : 0.1,
    roughness: 0.4,
  });

  // Stone plinth foundation
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(108, 2.4, 23), stoneMat);
  plinth.position.y = 1.2;
  g.add(plinth);

  // Main long red-brick wings
  const mainWing = new THREE.Mesh(new THREE.BoxGeometry(92, 16, 17), brickMat);
  mainWing.position.y = 10;
  g.add(mainWing);

  // Tatsuno-style crisp horizontal white granite accent bands
  for (const bandY of [4.2, 9.8, 15.2, 18.0]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(93.8, 0.95, 17.9), stoneMat);
    band.position.y = bandY;
    g.add(band);
  }

  // Pitched slate roof across wings
  const roof = new THREE.Mesh(new THREE.BoxGeometry(62, 3.8, 15.2), slateMat);
  roof.position.y = 19.9;
  g.add(roof);

  // Row of classic arched windows along both faces
  for (let i = -8; i <= 8; i++) {
    if (Math.abs(i) < 2) continue;
    for (const fz of [8.7, -8.7]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(2.3, 4.1, 0.45), winMat);
      win.position.set(i * 4.8, 12.6, fz);
      const winLow = new THREE.Mesh(new THREE.BoxGeometry(2.3, 3.1, 0.45), winMat);
      winLow.position.set(i * 4.8, 6.8, fz);
      g.add(win, winLow);
    }
  }

  // Iconic North & South Octagonal Domed Towers!
  for (const sx of [-38, 38]) {
    const baseOct = new THREE.Mesh(new THREE.CylinderGeometry(11.8, 12.4, 18.6, 8), brickMat);
    baseOct.position.set(sx, 11.3, 0);
    g.add(baseOct);

    const cornice = new THREE.Mesh(new THREE.CylinderGeometry(12.8, 12.0, 2.0, 8), stoneMat);
    cornice.position.set(sx, 20.8, 0);
    g.add(cornice);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(11.3, 8, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
      slateMat
    );
    dome.position.set(sx, 21.6, 0);
    dome.scale.set(1, 0.94, 1);
    g.add(dome);

    // Glowing dormer windows around dome base
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2;
      const dormer = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.9, 1.5), stoneMat);
      dormer.position.set(sx + Math.cos(ang) * 9.8, 22.9, Math.sin(ang) * 9.8);
      dormer.lookAt(sx, 22.9, 0);
      const dGlow = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.5, 1.7), winMat);
      dGlow.position.copy(dormer.position);
      dGlow.rotation.copy(dormer.rotation);
      g.add(dormer, dGlow);
    }

    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.1, 4.4, 8), stoneMat);
    lantern.position.set(sx, 32.8, 0);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.35, 5.2, 8), goldMat);
    spire.position.set(sx, 37.2, 0);
    g.add(lantern, spire);
  }

  // Central Imperial Entrance block + triangular pediment gable
  const centerBlock = new THREE.Mesh(new THREE.BoxGeometry(20.5, 20.2, 20.8), brickMat);
  centerBlock.position.y = 11.5;
  g.add(centerBlock);

  const gable = new THREE.Mesh(new THREE.ConeGeometry(11.8, 7.4, 3), stoneMat);
  gable.rotation.y = Math.PI / 6;
  gable.scale.set(1.25, 1, 1.0);
  gable.position.set(0, 24.7, 0);
  g.add(gable);

  for (const fz of [10.6, -10.6]) {
    const portal = new THREE.Mesh(new THREE.BoxGeometry(6.8, 8.6, 0.5), winMat);
    portal.position.set(0, 5.9, fz);
    const clockRim = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.42, 16), goldMat);
    clockRim.rotation.x = Math.PI / 2;
    clockRim.position.set(0, 16.5, fz);
    const clock = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.5, 16), clockMat);
    clock.rotation.x = Math.PI / 2;
    clock.position.set(0, 16.5, fz);
    g.add(portal, clockRim, clock);
  }

  return g;
}

/** Faithful Tokyo Imperial Palace (Moat + Textured Stone Ishigaki + Fujimi-yagura + Nijubashi Double Arch + Black Pines) */
export function buildImperialPalaceModel(
  timeOfDay: TimeOfDay = 'day',
  maxAniso = 4,
  texturesOut?: THREE.Texture[]
): THREE.Group {
  const g = new THREE.Group();
  const isNight = timeOfDay === 'night';
  const isSunset = timeOfDay === 'sunset';
  const stoneTex = createStoneWallTexture('#82888e', maxAniso);
  const roofTex = createRoofTileTexture('#2b3540', maxAniso);
  texturesOut?.push(stoneTex, roofTex);

  const moatMat = new THREE.MeshStandardMaterial({
    color: isNight ? 0x1e3a5f : 0x3b82a8,
    roughness: 0.24,
    metalness: 0.18,
  });
  const stoneWallMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: stoneTex,
    roughness: 0.92,
    metalness: 0.02,
  });
  const lawnMat = new THREE.MeshStandardMaterial({ color: 0x3b7d45, roughness: 0.95 });
  const plasterMat = new THREE.MeshStandardMaterial({
    color: 0xf6f3ec,
    roughness: 0.82,
    emissive: new THREE.Color(isNight ? '#443a2c' : '#000000'),
    emissiveIntensity: isNight ? 0.24 : 0,
  });
  const tileMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: roofTex,
    roughness: 0.72,
    metalness: 0.08,
  });
  const warmWinMat = new THREE.MeshStandardMaterial({
    color: isNight || isSunset ? 0xfef08a : 0x334155,
    emissive: new THREE.Color(isNight ? '#f59e0b' : isSunset ? '#d97706' : '#000000'),
    emissiveIntensity: isNight ? 0.85 : isSunset ? 0.3 : 0,
    roughness: 0.5,
  });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.92 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x245935, roughness: 0.9 });

  // Wide surrounding moat water basin
  const moat = new THREE.Mesh(new THREE.BoxGeometry(110, 0.8, 88), moatMat);
  moat.position.y = 0.2;
  g.add(moat);

  // Battered sloped Edo Castle stone wall (ishigaki)
  const ishigaki = new THREE.Mesh(new THREE.CylinderGeometry(42, 49, 9.6, 4), stoneWallMat);
  ishigaki.rotation.y = Math.PI / 4;
  ishigaki.scale.set(1.22, 1, 0.92);
  ishigaki.position.set(0, 4.9, 0);
  g.add(ishigaki);

  // Lush inner palace lawn terrace
  const lawn = new THREE.Mesh(new THREE.BoxGeometry(70, 0.8, 52), lawnMat);
  lawn.position.y = 9.8;
  g.add(lawn);

  // Iconic white-walled 3-story Fujimi-yagura Turret with lit night eaves
  const yaguraBase = new THREE.Mesh(new THREE.CylinderGeometry(9.6, 11.4, 6.2, 4), stoneWallMat);
  yaguraBase.rotation.y = Math.PI / 4;
  yaguraBase.position.set(-10, 12.6, -4);
  g.add(yaguraBase);

  const tiers = [
    { w: 12.2, h: 5.2, roofW: 12.2, y: 18.0 },
    { w: 9.4, h: 4.5, roofW: 9.6, y: 23.0 },
    { w: 6.6, h: 4.2, roofW: 7.8, y: 27.6 },
  ];
  for (const t of tiers) {
    const walls = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.w), plasterMat);
    walls.position.set(-10, t.y, -4);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(t.roofW, 3.1, 4), tileMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(-10, t.y + t.h * 0.5 + 1.0, -4);
    const winBand = new THREE.Mesh(new THREE.BoxGeometry(t.w + 0.25, 1.0, t.w * 0.45), warmWinMat);
    winBand.position.set(-10, t.y + 0.3, -4);
    g.add(walls, roof, winBand);
  }

  // Main Palace Gatehouse wing
  const gateWing = new THREE.Mesh(new THREE.BoxGeometry(28, 6.4, 8), plasterMat);
  gateWing.position.set(16, 13.0, 16);
  const gateRoof = new THREE.Mesh(new THREE.ConeGeometry(18.5, 3.8, 4), tileMat);
  gateRoof.rotation.y = Math.PI / 4;
  gateRoof.scale.set(1.3, 1, 0.55);
  gateRoof.position.set(16, 17.7, 16);
  g.add(gateWing, gateRoof);

  // Iconic Nijubashi Double-Arched Stone Bridge spanning the moat
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(26, 2.2, 8.5), stoneWallMat);
  bridgeDeck.position.set(14, 3.8, 34);
  const bridgeRailL = new THREE.Mesh(new THREE.BoxGeometry(26, 1.0, 0.6), plasterMat);
  bridgeRailL.position.set(14, 5.2, 30.1);
  const bridgeRailR = bridgeRailL.clone();
  bridgeRailR.position.z = 37.9;
  g.add(bridgeDeck, bridgeRailL, bridgeRailR);
  for (const ox of [8, 20]) {
    const archCut = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.72, 6, 14, Math.PI), plasterMat);
    archCut.position.set(ox, 1.0, 34);
    g.add(archCut);
  }

  // Lush Japanese Black Pine Trees across the palace walls
  const pinePositions = [
    [-26, 10, 14], [-18, 10, 18], [4, 10, -14], [18, 10, -10],
    [26, 10, -4], [-22, 10, -16], [2, 10, 16], [28, 10, 10],
  ];
  for (const [px, py, pz] of pinePositions) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 5.2, 6), trunkMat);
    trunk.position.set(px, py + 2.6, pz);
    const pad1 = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.4, 2.0, 7), pineMat);
    pad1.position.set(px, py + 5.2, pz);
    const pad2 = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.2, 1.8, 7), pineMat);
    pad2.position.set(px + 1.0, py + 6.8, pz - 0.5);
    g.add(trunk, pad1, pad2);
  }

  return g;
}

/** Build course/city-specific iconic landmark in the track center/backdrop */
export function buildCityLandmark(
  city: CityMeta,
  centerX: number,
  centerZ: number,
  baseY: number,
  overrideKind?: LandmarkKind,
  overrideAccent?: string,
  timeOfDay: TimeOfDay = 'day',
  maxAniso = 4,
  texturesOut?: THREE.Texture[]
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(centerX, baseY, centerZ);
  const isNight = timeOfDay === 'night';
  const isSunset = timeOfDay === 'sunset';

  const metalRed = new THREE.MeshStandardMaterial({
    color: 0xe63946,
    roughness: 0.58,
    metalness: 0.18,
    emissive: new THREE.Color(isNight ? '#8f1d27' : '#000000'),
    emissiveIntensity: isNight ? 0.45 : 0,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf0b429,
    roughness: 0.36,
    metalness: 0.52,
    emissive: new THREE.Color(isNight ? '#92600e' : '#000000'),
    emissiveIntensity: isNight ? 0.42 : 0,
  });
  const stoneTex = createStoneWallTexture('#dcd2be', maxAniso);
  texturesOut?.push(stoneTex);
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xeee6d5,
    map: stoneTex,
    roughness: 0.86,
    metalness: 0.02,
  });
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.72,
    metalness: 0.05,
    emissive: new THREE.Color(isNight ? '#334155' : '#000000'),
    emissiveIntensity: isNight ? 0.25 : 0,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.38,
    metalness: 0.25,
    emissive: new THREE.Color(isNight ? '#0284c7' : isSunset ? '#38bdf8' : '#000000'),
    emissiveIntensity: isNight ? 0.35 : isSunset ? 0.12 : 0,
  });
  const rokushoTex = createRoofTileTexture('#2f8f7b', maxAniso);
  texturesOut?.push(rokushoTex);
  const roofGreenMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: rokushoTex,
    roughness: 0.65,
    metalness: 0.14,
  });
  const terracottaMat = new THREE.MeshStandardMaterial({ color: 0xc25b38, roughness: 0.85, metalness: 0.05 });
  const glowAmberMat = new THREE.MeshStandardMaterial({
    color: isNight || isSunset ? 0xfef08a : 0xe2e8f0,
    emissive: new THREE.Color(isNight ? '#f59e0b' : isSunset ? '#fbbf24' : '#000000'),
    emissiveIntensity: isNight ? 0.92 : isSunset ? 0.42 : 0,
    roughness: 0.35,
  });
  const kind = overrideKind ?? city.landmarkKind;
  const accentHex = overrideAccent ?? city.accentColor;

  switch (kind) {
    case 'tokyo_tower': {
      // Detailed red & white truss-style Tokyo Tower with cross-bracing rings, glowing decks & beacon spire
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(28, 3.2, 28), whiteMat);
      plinth.position.y = 1.6;
      g.add(plinth);
      for (const [lx, lz] of [[-12, -12], [12, -12], [12, 12], [-12, 12]]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 3.4, 48, 4), metalRed);
        leg.position.set(lx * 0.56, 23, lz * 0.56);
        leg.rotation.z = lx > 0 ? 0.19 : -0.19;
        leg.rotation.x = lz > 0 ? -0.19 : 0.19;
        g.add(leg);
      }
      // Horizontal white/red truss bracing rings
      for (const [by, bs] of [[14, 19.5], [26, 15.8], [37, 13.0]]) {
        const ring = new THREE.Mesh(new THREE.BoxGeometry(bs, 1.4, bs), by === 26 ? whiteMat : metalRed);
        ring.position.y = by;
        g.add(ring);
      }
      const deck1 = new THREE.Mesh(new THREE.BoxGeometry(17, 5.8, 17), whiteMat);
      deck1.position.y = 44;
      const deck1Glow = new THREE.Mesh(new THREE.BoxGeometry(17.4, 2.2, 17.4), glowAmberMat);
      deck1Glow.position.y = 44.3;
      const upper1 = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 5.8, 18, 4), metalRed);
      upper1.position.y = 55;
      const upperWhite = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.4, 10, 4), whiteMat);
      upperWhite.position.y = 68;
      const upper2 = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.6, 8, 4), metalRed);
      upper2.position.y = 76;
      const deck2 = new THREE.Mesh(new THREE.BoxGeometry(8.6, 4.0, 8.6), whiteMat);
      deck2.position.y = 82;
      const deck2Glow = new THREE.Mesh(new THREE.BoxGeometry(8.9, 1.5, 8.9), glowAmberMat);
      deck2Glow.position.y = 82.2;
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.9, 30, 8), whiteMat);
      spire.position.y = 98;
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(1.4, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xff4757 })
      );
      beacon.position.y = 113;
      g.add(deck1, deck1Glow, upper1, upperWhite, upper2, deck2, deck2Glow, spire, beacon);
      break;
    }
    case 'torii_pagoda': {
      // Kyoto: Grand vermilion Torii gate + 5-story Pagoda with upturned kawara eaves & sorin spire + arched bridge
      const kawaraTex = createRoofTileTexture('#2e3844', maxAniso);
      texturesOut?.push(kawaraTex);
      const kawaraMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: kawaraTex,
        roughness: 0.72,
      });
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a28, roughness: 0.88 });

      // Grand Torii Gate with curved kasagi top bar & stone pillar bases
      for (const sx of [-13, 13]) {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.0, 3.2, 10), stoneMat);
        base.position.set(sx, 1.6, 0);
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.1, 26, 12), metalRed);
        pillar.position.set(sx, 14, 0);
        g.add(base, pillar);
      }
      const topBeam = new THREE.Mesh(new THREE.BoxGeometry(38, 3.0, 4.2), metalRed);
      topBeam.position.y = 27.5;
      const capBeam = new THREE.Mesh(new THREE.BoxGeometry(40, 1.4, 4.8), kawaraMat);
      capBeam.position.y = 29.4;
      const subBeam = new THREE.Mesh(new THREE.BoxGeometry(30, 2.2, 2.8), metalRed);
      subBeam.position.y = 21.2;
      const tablet = new THREE.Mesh(new THREE.BoxGeometry(3.8, 5.2, 1.2), woodMat);
      tablet.position.y = 24.4;
      g.add(topBeam, capBeam, subBeam, tablet);

      // 5-Story Pagoda (core wooden tiers + narrowing kawara roofs + golden sorin spire)
      const pagoda = new THREE.Group();
      pagoda.position.set(30, 0, -18);
      const pBase = new THREE.Mesh(new THREE.BoxGeometry(24, 3.2, 24), stoneMat);
      pBase.position.y = 1.6;
      pagoda.add(pBase);
      for (let i = 0; i < 5; i++) {
        const coreW = 14 - i * 1.9;
        const roofW = 17.5 - i * 2.1;
        const yBase = 6.5 + i * 10.6;
        const core = new THREE.Mesh(new THREE.BoxGeometry(coreW, 6.2, coreW), i === 0 ? metalRed : woodMat);
        core.position.y = yBase;
        const band = new THREE.Mesh(new THREE.BoxGeometry(coreW + 0.3, 1.0, coreW + 0.3), glowAmberMat);
        band.position.y = yBase;
        const roof = new THREE.Mesh(new THREE.ConeGeometry(roofW, 5.2, 4), kawaraMat);
        roof.rotation.y = Math.PI / 4;
        roof.position.y = yBase + 4.8;
        pagoda.add(core, band, roof);
      }
      const sorin = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.15, 16, 8), goldMat);
      sorin.position.y = 66;
      pagoda.add(sorin);
      g.add(pagoda);

      // Small vermilion arched bridge & low machiya silhouette
      const brArch = new THREE.Mesh(new THREE.TorusGeometry(9, 1.1, 6, 16, Math.PI), metalRed);
      brArch.position.set(-28, 0.4, 8);
      const machiya = new THREE.Mesh(new THREE.BoxGeometry(16, 7.5, 9), woodMat);
      machiya.position.set(-28, 3.75, -14);
      const machiyaRoof = new THREE.Mesh(new THREE.ConeGeometry(12.5, 4.2, 4), kawaraMat);
      machiyaRoof.rotation.y = Math.PI / 4;
      machiyaRoof.scale.set(1.2, 1, 0.72);
      machiyaRoof.position.set(-28, 9.2, -14);
      g.add(brArch, machiya, machiyaRoof);
      break;
    }
    case 'taipei_101': {
      for (let i = 0; i < 8; i++) {
        const s = 18 - i * 1.1;
        const tier = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.65, s * 0.55, 11, 8), glassMat);
        tier.position.y = 14 + i * 11.2;
        g.add(tier);
      }
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 2.2, 24, 8), whiteMat);
      spire.position.y = 112;
      g.add(spire);
      break;
    }
    case 'burj_spire': {
      for (let i = 0; i < 6; i++) {
        const h = 115 - i * 18;
        const r = 4.5 + i * 3.5;
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.45, r, h, 6), glassMat);
        shaft.position.set(Math.cos(i * 2.1) * 4, h * 0.5, Math.sin(i * 2.1) * 4);
        g.add(shaft);
      }
      break;
    }
    case 'marina_ship': {
      for (const sx of [-18, 0, 18]) {
        const tower = new THREE.Mesh(new THREE.BoxGeometry(10, 62, 16), glassMat);
        tower.position.set(sx, 31, 0);
        g.add(tower);
      }
      const skypark = new THREE.Mesh(new THREE.CapsuleGeometry(7, 56, 8, 14), whiteMat);
      skypark.rotation.z = Math.PI / 2;
      skypark.position.y = 65;
      g.add(skypark);
      break;
    }
    case 'eiffel_arc': {
      // Upgraded Eiffel Tower (4 tapered curved legs + lower portal arch + lattice bands + sparkling decks)
      const ironMat = new THREE.MeshStandardMaterial({
        color: isNight ? 0xc09b63 : 0x8b6f4e,
        roughness: 0.68,
        metalness: 0.28,
        emissive: new THREE.Color(isNight ? '#8c6220' : '#000000'),
        emissiveIntensity: isNight ? 0.52 : 0,
      });
      const basePlaza = new THREE.Mesh(new THREE.BoxGeometry(34, 1.8, 34), stoneMat);
      basePlaza.position.y = 0.9;
      g.add(basePlaza);
      for (const [lx, lz] of [[-12, -12], [12, -12], [12, 12], [-12, 12]]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 4.2, 40, 4), ironMat);
        leg.position.set(lx * 0.62, 19, lz * 0.62);
        leg.rotation.z = lx > 0 ? 0.23 : -0.23;
        leg.rotation.x = lz > 0 ? -0.23 : 0.23;
        g.add(leg);
      }
      // Signature lower curved portal arches between legs
      for (const rotY of [0, Math.PI / 2]) {
        const portal = new THREE.Mesh(new THREE.TorusGeometry(9.2, 1.15, 6, 16, Math.PI), ironMat);
        portal.position.y = 8;
        portal.rotation.y = rotY;
        portal.position.z = rotY === 0 ? 9.5 : 0;
        portal.position.x = rotY === 0 ? 0 : 9.5;
        const pMirror = portal.clone();
        if (rotY === 0) pMirror.position.z = -9.5;
        else pMirror.position.x = -9.5;
        g.add(portal, pMirror);
      }
      const eDeck1 = new THREE.Mesh(new THREE.BoxGeometry(23, 3.8, 23), ironMat);
      eDeck1.position.y = 36;
      const eDeck1Glow = new THREE.Mesh(new THREE.BoxGeometry(23.5, 1.4, 23.5), glowAmberMat);
      eDeck1Glow.position.y = 36.2;
      const midShaft = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 9.0, 35, 4), ironMat);
      midShaft.position.y = 54;
      const midBand = new THREE.Mesh(new THREE.BoxGeometry(13.5, 1.5, 13.5), ironMat);
      midBand.position.y = 52;
      const eDeck2 = new THREE.Mesh(new THREE.BoxGeometry(11.5, 3.0, 11.5), ironMat);
      eDeck2.position.y = 71;
      const eDeck2Glow = new THREE.Mesh(new THREE.BoxGeometry(11.9, 1.2, 11.9), glowAmberMat);
      eDeck2Glow.position.y = 71.2;
      const eSpire = new THREE.Mesh(new THREE.ConeGeometry(4.2, 34, 4), ironMat);
      eSpire.position.y = 89;
      const eLight = new THREE.Mesh(new THREE.SphereGeometry(1.5, 8, 8), glowAmberMat);
      eLight.position.y = 107;
      g.add(eDeck1, eDeck1Glow, midShaft, midBand, eDeck2, eDeck2Glow, eSpire, eLight);

      // Arc de Triomphe with true carved open central archway + curved inner vault + relief crown
      const arcGroup = new THREE.Group();
      arcGroup.position.set(50, 0, 10);
      const pL = new THREE.Mesh(new THREE.BoxGeometry(10.5, 24, 15), stoneMat);
      pL.position.set(-10.5, 12, 0);
      const pR = pL.clone();
      pR.position.x = 10.5;
      const innerVault = new THREE.Mesh(new THREE.TorusGeometry(6.2, 1.8, 8, 18, Math.PI), stoneMat);
      innerVault.position.set(0, 15.8, 0);
      innerVault.scale.set(1, 1.1, 3.6);
      const attic = new THREE.Mesh(new THREE.BoxGeometry(33, 9.5, 15.4), stoneMat);
      attic.position.y = 28.5;
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(35.2, 2.0, 16.8), stoneMat);
      cornice.position.y = 33.6;
      const frieze = new THREE.Mesh(new THREE.BoxGeometry(34.0, 1.8, 16.0), goldMat);
      frieze.position.y = 25.0;
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.9, 2.4, 8),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
      );
      flame.position.y = 1.4;
      arcGroup.add(pL, pR, innerVault, attic, cornice, frieze, flame);
      g.add(arcGroup);
      break;
    }
    case 'big_ben': {
      const westBase = new THREE.Mesh(new THREE.BoxGeometry(38, 14, 16), stoneMat);
      westBase.position.set(-16, 7, 0);
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(13, 62, 13), stoneMat);
      shaft.position.y = 31;
      const belfry = new THREE.Mesh(new THREE.BoxGeometry(15, 11, 15), stoneMat);
      belfry.position.y = 58;
      const clockFace = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 15.6, 20), glowAmberMat);
      clockFace.rotation.x = Math.PI / 2;
      clockFace.position.y = 58;
      const clockSide = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 15.6, 20), glowAmberMat);
      clockSide.rotation.z = Math.PI / 2;
      clockSide.position.y = 58;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(11, 24, 4), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 }));
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 76;
      const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 1.0, 9, 6), goldMat);
      finial.position.y = 91;
      g.add(westBase, shaft, belfry, clockFace, clockSide, roof, finial);
      break;
    }
    case 'empire_grid': {
      // Upgraded Art Deco stepped Empire State Building with lit window canvas texture
      const nyWinTex = createLandmarkWindowTexture('#cfd6df', timeOfDay, '#fef08a');
      texturesOut?.push(nyWinTex);
      const empireMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: nyWinTex,
        emissiveMap: isNight || isSunset ? nyWinTex : undefined,
        emissive: new THREE.Color(isNight || isSunset ? '#ffffff' : '#000000'),
        emissiveIntensity: isNight ? 0.65 : isSunset ? 0.25 : 0,
        roughness: 0.68,
        metalness: 0.14,
      });
      const tier1 = new THREE.Mesh(new THREE.BoxGeometry(38, 22, 26), empireMat);
      tier1.position.y = 11;
      const tier2 = new THREE.Mesh(new THREE.BoxGeometry(28, 34, 20), empireMat);
      tier2.position.y = 38;
      const tier3 = new THREE.Mesh(new THREE.BoxGeometry(19, 32, 14), empireMat);
      tier3.position.y = 71;
      const tier4 = new THREE.Mesh(new THREE.BoxGeometry(12.5, 14, 10.5), empireMat);
      tier4.position.y = 94;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 4.4, 18, 12), whiteMat);
      mast.position.y = 110;
      const mastGlow = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.6, 4.2, 12), glowAmberMat);
      mastGlow.position.y = 104;
      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.85, 18, 8), whiteMat);
      antenna.position.y = 128;
      g.add(tier1, tier2, tier3, tier4, mast, mastGlow, antenna);

      // Statue of Liberty standing proudly beside the skyline!
      const liberty = new THREE.Group();
      liberty.position.set(-40, 0, 14);
      const copperMat = new THREE.MeshStandardMaterial({ color: 0x6ee7b7, roughness: 0.58, metalness: 0.2 });
      const pedBase = new THREE.Mesh(new THREE.BoxGeometry(16, 10, 16), stoneMat);
      pedBase.position.y = 5;
      const pedTop = new THREE.Mesh(new THREE.BoxGeometry(11, 14, 11), stoneMat);
      pedTop.position.y = 17;
      const robe = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 4.6, 22, 10), copperMat);
      robe.position.y = 35;
      const head = new THREE.Mesh(new THREE.SphereGeometry(2.1, 12, 12), copperMat);
      head.position.y = 48;
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 2.2, 1.2, 7), copperMat);
      crown.position.y = 49.6;
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.0, 12, 8), copperMat);
      arm.position.set(3.2, 48, 0);
      arm.rotation.z = -0.32;
      const torchCup = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.6, 8), goldMat);
      torchCup.position.set(5.2, 54, 0);
      const torchFlame = new THREE.Mesh(
        new THREE.SphereGeometry(1.3, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0xfde047 })
      );
      torchFlame.position.set(5.2, 56, 0);
      liberty.add(pedBase, pedTop, robe, head, crown, arm, torchCup, torchFlame);
      g.add(liberty);
      break;
    }
    case 'colosseum': {
      // Multi-tier Roman Colosseum amphitheatre with arched outer colonnade & inner arena bowl
      const travMat = new THREE.MeshStandardMaterial({ color: 0xdec7a4, side: THREE.DoubleSide, roughness: 0.86 });
      const archDarkMat = new THREE.MeshStandardMaterial({ color: 0x4b3d2c, roughness: 0.94 });
      const arenaMat = new THREE.MeshStandardMaterial({ color: 0xc9ab7c, roughness: 0.92 });
      const floor = new THREE.Mesh(new THREE.CylinderGeometry(35, 35, 1.2, 28), arenaMat);
      floor.position.y = 0.6;
      const outerLow = new THREE.Mesh(new THREE.CylinderGeometry(38, 39, 14, 28, 1, true), travMat);
      outerLow.position.y = 7;
      const outerTop = new THREE.Mesh(new THREE.CylinderGeometry(37, 38, 12, 28, 1, true), travMat);
      outerTop.position.y = 19;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(37.5, 1.6, 8, 28), travMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 25;
      g.add(floor, outerLow, outerTop, rim);
      // 18 rhythmic arch recesses around outer facade
      for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * Math.PI * 2;
        const arch = new THREE.Mesh(new THREE.BoxGeometry(3.2, 6.2, 1.2), archDarkMat);
        arch.position.set(Math.sin(ang) * 38.2, 9.5, Math.cos(ang) * 38.2);
        arch.rotation.y = ang;
        const arch2 = arch.clone();
        arch2.position.y = 18.5;
        g.add(arch, arch2);
      }
      break;
    }
    case 'sagrada_spires': {
      // Iconic Sagrada Familia nave + 4 ornate tapered sandstone spires + golden finials + rose window
      const warmStone = new THREE.MeshStandardMaterial({ color: 0xe2c7a2, roughness: 0.85 });
      const nave = new THREE.Mesh(new THREE.BoxGeometry(46, 24, 26), warmStone);
      nave.position.y = 12;
      const facade = new THREE.Mesh(new THREE.BoxGeometry(36, 30, 8), warmStone);
      facade.position.set(0, 15, 12);
      const rose = new THREE.Mesh(
        new THREE.CircleGeometry(4.6, 16),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      rose.position.set(0, 18, 16.2);
      const centerSpire = new THREE.Mesh(new THREE.ConeGeometry(6.8, 66, 8), warmStone);
      centerSpire.position.set(0, 52, -2);
      const centerCross = new THREE.Mesh(new THREE.BoxGeometry(4.2, 4.2, 1.4), goldMat);
      centerCross.position.set(0, 87, -2);
      g.add(nave, facade, rose, centerSpire, centerCross);
      for (let i = 0; i < 4; i++) {
        const h = 54 + (i === 1 || i === 2 ? 16 : 0);
        const sp = new THREE.Mesh(new THREE.ConeGeometry(4.2, h, 8), warmStone);
        sp.position.set((i - 1.5) * 10.5, 18 + h * 0.5, 12);
        const fin = new THREE.Mesh(new THREE.SphereGeometry(1.4, 8, 6), goldMat);
        fin.position.set((i - 1.5) * 10.5, 18 + h + 0.6, 12);
        g.add(sp, fin);
      }
      break;
    }
    case 'brandenburg': {
      // Neoclassical Brandenburg Gate: plinth, 6 fluted columns, entablature & golden Quadriga
      const base = new THREE.Mesh(new THREE.BoxGeometry(50, 2.4, 18), stoneMat);
      base.position.y = 1.2;
      g.add(base);
      for (let i = 0; i < 6; i++) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.2, 24, 12), stoneMat);
        col.position.set((i - 2.5) * 7.6, 13.5, 0);
        g.add(col);
      }
      const entablature = new THREE.Mesh(new THREE.BoxGeometry(48, 6.2, 15.5), stoneMat);
      entablature.position.y = 28;
      const attic = new THREE.Mesh(new THREE.BoxGeometry(30, 4.5, 12), stoneMat);
      attic.position.y = 33.2;
      const copperGreen = new THREE.MeshStandardMaterial({ color: 0x3f8f7b, metalness: 0.45, roughness: 0.4 });
      const chariot = new THREE.Mesh(new THREE.BoxGeometry(10, 4.5, 5), copperGreen);
      chariot.position.y = 37.5;
      const victoria = new THREE.Mesh(new THREE.ConeGeometry(2.6, 9, 8), copperGreen);
      victoria.position.y = 43.2;
      g.add(entablature, attic, chariot, victoria);
      break;
    }
    case 'golden_gate': {
      // Signature International Orange twin Art Deco towers, roadway & graceful catenary cables
      const ggOrange = new THREE.MeshStandardMaterial({ color: 0xc0362c, roughness: 0.62, metalness: 0.18 });
      for (const sx of [-32, 32]) {
        const tower = new THREE.Mesh(new THREE.BoxGeometry(5.2, 74, 9.5), ggOrange);
        tower.position.set(sx, 37, 0);
        for (const cy of [34, 48, 62]) {
          const cross = new THREE.Mesh(new THREE.BoxGeometry(5.8, 3.8, 12), ggOrange);
          cross.position.set(sx, cy, 0);
          g.add(cross);
        }
        g.add(tower);
      }
      const deck = new THREE.Mesh(new THREE.BoxGeometry(114, 3.2, 10), ggOrange);
      deck.position.y = 22;
      g.add(deck);
      const cableCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-57, 24, 0),
        new THREE.Vector3(-32, 72, 0),
        new THREE.Vector3(0, 32, 0),
        new THREE.Vector3(32, 72, 0),
        new THREE.Vector3(57, 24, 0),
      ]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 36, 0.85, 6, false), ggOrange));
      break;
    }
    case 'opera_house': {
      // Sydney Opera House billowing white shell sails over a wide sandstone harbour podium
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(70, 5.5, 34), stoneMat);
      plinth.position.y = 2.75;
      g.add(plinth);
      const sailDefs: Array<[number, number, number, number, number]> = [
        [-20, 12, 2, 13, 28],
        [-8, 17, 4, 16, 38],
        [6, 15, -2, 14, 34],
        [19, 11, -3, 12, 25],
      ];
      for (const [sx, sy, sz, rad, h] of sailDefs) {
        const sail = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 4), whiteMat);
        sail.scale.set(0.75, 1.0, 1.25);
        sail.position.set(sx, sy + 2.5, sz);
        sail.rotation.z = -0.34;
        g.add(sail);
      }
      break;
    }
    case 'namsan_tower': {
      // N Seoul Tower atop a green pine hill
      const hillMat = new THREE.MeshStandardMaterial({ color: 0x4d7c4f, roughness: 0.92 });
      const hill = new THREE.Mesh(new THREE.ConeGeometry(34, 24, 10), hillMat);
      hill.position.y = 12;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 4.2, 58, 12), whiteMat);
      shaft.position.y = 48;
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 7.6, 7.2, 14), new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.45 }));
      pod.position.y = 66;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 9.5, 2.2, 14), metalRed);
      band.position.y = 68;
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.4, 28, 8), whiteMat);
      spire.position.y = 84;
      g.add(hill, shaft, pod, band, spire);
      break;
    }
    case 'windmill_gable': {
      // Traditional Dutch Windmill + colorful Amsterdam canal gable houses
      const brickMat = new THREE.MeshStandardMaterial({ color: 0x9c4a32, roughness: 0.88 });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 10.5, 34, 8), brickMat);
      body.position.y = 17;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(6.8, 8.5, 8), stoneMat);
      cap.position.y = 38;
      const bladeGroup = new THREE.Group();
      bladeGroup.position.set(0, 32, 7.2);
      for (let i = 0; i < 4; i++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(2.8, 22, 0.5), whiteMat);
        blade.rotation.z = (i * Math.PI) / 2 + 0.4;
        blade.position.set(Math.sin((i * Math.PI) / 2 + 0.4) * 11, Math.cos((i * Math.PI) / 2 + 0.4) * 11, 0);
        bladeGroup.add(blade);
      }
      const gableColors = [0xd97706, 0x1e40af, 0xb91c1c];
      gableColors.forEach((col, i) => {
        const hMesh = new THREE.Mesh(
          new THREE.BoxGeometry(10, 18 + (i % 2) * 5, 10),
          new THREE.MeshStandardMaterial({ color: col, roughness: 0.85 })
        );
        hMesh.position.set(-22 + i * 22, 9 + (i % 2) * 2.5, -18);
        g.add(hMesh);
      });
      g.add(body, cap, bladeGroup);
      break;
    }
    case 'vancouver_sails': {
      // Canada Place iconic white fabric sails along the waterfront pier
      const pier = new THREE.Mesh(new THREE.BoxGeometry(72, 6, 22), stoneMat);
      pier.position.y = 3;
      g.add(pier);
      for (let i = 0; i < 5; i++) {
        const sail = new THREE.Mesh(new THREE.ConeGeometry(8.5, 24, 3), whiteMat);
        sail.position.set((i - 2) * 12.5, 17, 0);
        sail.rotation.y = Math.PI / 6;
        g.add(sail);
      }
      break;
    }
    case 'miami_tower': {
      // Pastel Art Deco tiered Miami Freedom/Bayfront tower
      const pastelCyan = new THREE.MeshStandardMaterial({ color: 0x5eead4, roughness: 0.52 });
      const pastelCoral = new THREE.MeshStandardMaterial({ color: 0xfda4af, roughness: 0.52 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(30, 26, 18), whiteMat);
      base.position.y = 13;
      const mid = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 10.5, 42, 6), pastelCyan);
      mid.position.y = 46;
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 8.2, 18, 6), pastelCoral);
      crown.position.y = 74;
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.5, 18, 6), whiteMat);
      spire.position.y = 90;
      g.add(base, mid, crown, spire);
      break;
    }
    case 'pyramids': {
      const sandMat = new THREE.MeshStandardMaterial({ color: 0xd4a96a, roughness: 0.9 });
      const capMat = new THREE.MeshStandardMaterial({ color: 0xf4e8c8, roughness: 0.85 });
      const defs = [
        [0, 0, 42, 56],
        [-48, -20, 30, 40],
        [44, -18, 22, 30],
      ];
      for (const [px, pz, r, h] of defs) {
        const pyr = new THREE.Mesh(new THREE.ConeGeometry(r, h, 4), sandMat);
        pyr.position.set(px, h * 0.5, pz);
        pyr.rotation.y = Math.PI / 4;
        const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.16, h * 0.16, 4), capMat);
        cap.position.set(px, h * 0.92, pz);
        cap.rotation.y = Math.PI / 4;
        g.add(pyr, cap);
      }
      break;
    }
    case 'alpine_peaks': {
      const rockMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.92 });
      const peak = new THREE.Mesh(new THREE.ConeGeometry(44, 78, 7), rockMat);
      peak.position.y = 39;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(19, 32, 7), whiteMat);
      cap.position.y = 63;
      const subPeak = new THREE.Mesh(new THREE.ConeGeometry(30, 52, 7), rockMat);
      subPeak.position.set(-34, 26, -12);
      const subCap = new THREE.Mesh(new THREE.ConeGeometry(13, 21, 7), whiteMat);
      subCap.position.set(-34, 42, -12);
      g.add(peak, cap, subPeak, subCap);
      break;
    }
    case 'christ_ridge': {
      // Corcovado green peak topped with iconic outstretched Christ the Redeemer statue silhouette
      const rockMat = new THREE.MeshStandardMaterial({ color: 0x4b7454, roughness: 0.92 });
      const peak = new THREE.Mesh(new THREE.ConeGeometry(40, 58, 8), rockMat);
      peak.position.y = 29;
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(8, 8, 8), stoneMat);
      plinth.position.y = 58;
      const torso = new THREE.Mesh(new THREE.BoxGeometry(4.4, 19, 3.6), whiteMat);
      torso.position.y = 70;
      const arms = new THREE.Mesh(new THREE.BoxGeometry(24, 3.2, 2.8), whiteMat);
      arms.position.y = 76;
      const head = new THREE.Mesh(new THREE.SphereGeometry(2.2, 8, 6), whiteMat);
      head.position.y = 81;
      g.add(peak, plinth, torso, arms, head);
      break;
    }
    case 'osaka_castle': {
      // Upgraded Osaka Castle keep: moat + battered ishigaki stone + 5-tier plaster/rokusho keep + twin golden shachihoko
      const moat = new THREE.Mesh(
        new THREE.BoxGeometry(82, 0.9, 82),
        new THREE.MeshStandardMaterial({ color: isNight ? 0x1e3a5f : 0x3b82a8, roughness: 0.25, metalness: 0.14 })
      );
      moat.position.y = 0.2;
      const moatWall = new THREE.Mesh(new THREE.CylinderGeometry(28, 35, 14, 4), stoneMat);
      moatWall.rotation.y = Math.PI / 4;
      moatWall.position.y = 7.2;
      g.add(moat, moatWall);
      for (let i = 0; i < 5; i++) {
        const w = 23 - i * 3.4;
        const body = new THREE.Mesh(new THREE.BoxGeometry(w, 7.6, w), whiteMat);
        body.position.y = 17.5 + i * 8.2;
        const goldBand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.9, w + 0.35), i === 4 ? goldMat : glowAmberMat);
        goldBand.position.y = 17.8 + i * 8.2;
        const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.92, 4.8, 4), roofGreenMat);
        roof.rotation.y = Math.PI / 4;
        roof.position.y = 22.4 + i * 8.2;
        g.add(body, goldBand, roof);
      }
      for (const sx of [-2.4, 2.4]) {
        const shachi = new THREE.Mesh(new THREE.ConeGeometry(1.1, 3.6, 6), goldMat);
        shachi.position.set(sx, 59.5, 0);
        g.add(shachi);
      }
      // Small vermilion arched moat bridge
      const oBridge = new THREE.Mesh(new THREE.TorusGeometry(9.5, 1.15, 6, 16, Math.PI), metalRed);
      oBridge.position.set(0, 0.6, 36);
      g.add(oBridge);
      break;
    }
    case 'harbour_bridge': {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(42, 2.8, 8, 28, Math.PI), glassMat);
      arch.position.y = 16;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(92, 3.4, 12), stoneMat);
      deck.position.y = 18;
      for (const sx of [-42, 42]) {
        const pylon = new THREE.Mesh(new THREE.BoxGeometry(8, 38, 14), stoneMat);
        pylon.position.set(sx, 19, 0);
        g.add(pylon);
      }
      g.add(arch, deck);
      break;
    }
    case 'ferris_wheel': {
      const wheelMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(accentHex),
        emissive: new THREE.Color(accentHex),
        emissiveIntensity: 0.25,
        roughness: 0.4,
      });
      const rim = new THREE.Mesh(new THREE.TorusGeometry(28, 1.8, 8, 32), wheelMat);
      rim.position.y = 36;
      const inner = new THREE.Mesh(new THREE.TorusGeometry(16, 0.9, 6, 20), whiteMat);
      inner.position.y = 36;
      for (const sx of [-10, 10]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.2, 42, 6), whiteMat);
        leg.position.set(sx, 19, 0);
        leg.rotation.z = sx > 0 ? 0.24 : -0.24;
        g.add(leg);
      }
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const pod = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.2, 3.8), whiteMat);
        pod.position.set(Math.cos(a) * 28, 36 + Math.sin(a) * 28, 0);
        g.add(pod);
      }
      g.add(rim, inner);
      break;
    }
    case 'mosque_dome': {
      const base = new THREE.Mesh(new THREE.BoxGeometry(46, 16, 36), whiteMat);
      base.position.y = 8;
      const mainDome = new THREE.Mesh(new THREE.SphereGeometry(16, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), whiteMat);
      mainDome.position.y = 16;
      const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.9, 10, 6), goldMat);
      finial.position.y = 36;
      g.add(base, mainDome, finial);
      for (const [mx, mz] of [[-26, -18], [26, -18], [-26, 18], [26, 18]]) {
        const minaret = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.4, 54, 10), whiteMat);
        minaret.position.set(mx, 27, mz);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(2.2, 10, 10), goldMat);
        cap.position.set(mx, 58, mz);
        g.add(minaret, cap);
      }
      break;
    }
    case 'temple_spire': {
      const terrace = new THREE.Mesh(new THREE.BoxGeometry(42, 12, 42), stoneMat);
      terrace.position.y = 6;
      const mid = new THREE.Mesh(new THREE.BoxGeometry(26, 12, 26), whiteMat);
      mid.position.y = 18;
      const prang = new THREE.Mesh(new THREE.ConeGeometry(10, 48, 8), goldMat);
      prang.position.y = 46;
      for (const [cx, cz] of [[-18, -18], [18, -18], [-18, 18], [18, 18]]) {
        const sub = new THREE.Mesh(new THREE.ConeGeometry(4.2, 24, 8), stoneMat);
        sub.position.set(cx, 24, cz);
        g.add(sub);
      }
      g.add(terrace, mid, prang);
      break;
    }
    case 'riviera_promenade': {
      const hall = new THREE.Mesh(new THREE.BoxGeometry(44, 16, 20), whiteMat);
      hall.position.y = 8;
      const dome = new THREE.Mesh(new THREE.SphereGeometry(11, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), terracottaMat);
      dome.position.y = 16;
      for (const sx of [-18, 18]) {
        const wingDome = new THREE.Mesh(new THREE.SphereGeometry(6.5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), roofGreenMat);
        wingDome.position.set(sx, 16, 0);
        g.add(wingDome);
      }
      g.add(hall, dome);
      break;
    }
    case 'castle_keep': {
      const hill = new THREE.Mesh(new THREE.ConeGeometry(38, 22, 10), new THREE.MeshStandardMaterial({ color: 0x4b6b52, roughness: 0.92 }));
      hill.position.y = 11;
      const keep = new THREE.Mesh(new THREE.BoxGeometry(28, 28, 22), stoneMat);
      keep.position.y = 32;
      for (const [tx, tz] of [[-14, -10], [14, -10], [-14, 10], [14, 10]]) {
        const turret = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.6, 36, 10), stoneMat);
        turret.position.set(tx, 34, tz);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(5.0, 12, 10), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 }));
        cap.position.set(tx, 58, tz);
        g.add(turret, cap);
      }
      g.add(hill, keep);
      break;
    }
    case 'venice_bridge': {
      const base = new THREE.Mesh(new THREE.BoxGeometry(64, 5, 18), stoneMat);
      base.position.y = 2.5;
      const arch = new THREE.Mesh(new THREE.TorusGeometry(22, 3.8, 8, 24, Math.PI), stoneMat);
      arch.position.y = 4;
      const gallery = new THREE.Mesh(new THREE.BoxGeometry(26, 10, 14), whiteMat);
      gallery.position.y = 24;
      const bell = new THREE.Mesh(new THREE.BoxGeometry(9, 52, 9), terracottaMat);
      bell.position.set(34, 26, -12);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(6.5, 18, 4), goldMat);
      spire.rotation.y = Math.PI / 4;
      spire.position.set(34, 61, -12);
      g.add(base, arch, gallery, bell, spire);
      break;
    }
    case 'cathedral_dome': {
      const nave = new THREE.Mesh(new THREE.BoxGeometry(46, 22, 30), whiteMat);
      nave.position.y = 11;
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(14, 15, 18, 8), whiteMat);
      drum.position.y = 28;
      const dome = new THREE.Mesh(new THREE.SphereGeometry(14.5, 8, 10, 0, Math.PI * 2, 0, Math.PI / 2), terracottaMat);
      dome.position.y = 37;
      const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.6, 12, 8), whiteMat);
      lantern.position.y = 55;
      g.add(nave, drum, dome, lantern);
      break;
    }
    case 'cn_tower': {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 6.2, 78, 10), whiteMat);
      shaft.position.y = 39;
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(10.5, 8.2, 8.5, 16), glassMat);
      pod.position.y = 66;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(9.6, 0.85, 6, 18), new THREE.MeshBasicMaterial({ color: new THREE.Color(accentHex) }));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 66;
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.8, 34, 8), whiteMat);
      spire.position.y = 92;
      g.add(shaft, pod, ring, spire);
      break;
    }
    case 'aztec_pyramid': {
      const tiers = 5;
      for (let i = 0; i < tiers; i++) {
        const w = 54 - i * 8.5;
        const step = new THREE.Mesh(new THREE.BoxGeometry(w, 9, w), stoneMat);
        step.position.y = 4.5 + i * 9;
        g.add(step);
      }
      const temple = new THREE.Mesh(new THREE.BoxGeometry(12, 10, 12), terracottaMat);
      temple.position.y = 50;
      const stair = new THREE.Mesh(new THREE.BoxGeometry(10, 48, 8), stoneMat);
      stair.position.set(0, 22, 22);
      stair.rotation.x = -0.56;
      g.add(temple, stair);
      break;
    }
    case 'table_mountain': {
      const cliffMat = new THREE.MeshStandardMaterial({ color: 0x7a6f62, roughness: 0.94 });
      const topMat = new THREE.MeshStandardMaterial({ color: 0x5c7f57, roughness: 0.92 });
      const plateau = new THREE.Mesh(new THREE.CylinderGeometry(42, 54, 48, 12), cliffMat);
      plateau.scale.set(1.55, 1, 0.72);
      plateau.position.y = 24;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(41, 42, 4, 12), topMat);
      cap.scale.set(1.55, 1, 0.72);
      cap.position.y = 49;
      g.add(plateau, cap);
      break;
    }
    default: {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 11, 78, 8), glassMat);
      tower.position.y = 39;
      const pod = new THREE.Mesh(
        new THREE.SphereGeometry(9, 14, 10),
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(accentHex),
          emissive: new THREE.Color(accentHex),
          emissiveIntensity: 0.22,
          roughness: 0.45,
        })
      );
      pod.scale.set(1.2, 0.55, 1.2);
      pod.position.y = 62;
      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 1.2, 28, 6), whiteMat);
      antenna.position.y = 92;
      g.add(tower, pod, antenna);
      break;
    }
  }

  return g;
}

/**
 * Build the complete 3D Geo Track World with clean semi-flat shading,
 * quaternion-aligned wedge jump ramps, real Overpass landmark footprints,
 * and precision architectural landmarks.
 */
export function buildTrackWorldMesh(
  track: BuiltTrackData,
  city: CityMeta,
  timeOfDay: TimeOfDay,
  maxAniso = 8
): { group: THREE.Group; dispose: () => void } {
  const group = new THREE.Group();
  const textures: THREE.Texture[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = (g: THREE.BufferGeometry) => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const n = track.points.length;
  const hw = track.roadHalfWidth;
  const course = getCourse(track.courseId);
  const pal = getCoursePalette(track.courseId);

  // Ground plane extended far beyond track to horizon fog (cozy semi-flat matte finish)
  const groundTex = createGroundTexture(pal.groundColor);
  textures.push(groundTex);
  const ground = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(2400, 2400)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: timeOfDay === 'night' ? 0x5c6878 : 0xb2bcb4,
        map: groundTex,
        roughness: 0.96,
        metalness: 0.0,
      })
    )
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.35;
  ground.receiveShadow = true;
  group.add(ground);

  // Build road ribbon geometry + red/white curb strips + road skirts
  const roadPos: number[] = [];
  const roadUV: number[] = [];
  const roadIdx: number[] = [];
  const curbPosL: number[] = [];
  const curbPosR: number[] = [];
  const curbUV: number[] = [];
  const curbIdx: number[] = [];
  const skirtPos: number[] = [];
  const skirtIdx: number[] = [];

  let accumDist = 0;
  for (let i = 0; i <= n; i++) {
    const idx = i % n;
    const p = track.points[idx];
    const norm = track.normals[idx];

    if (i > 0) {
      const prev = track.points[(i - 1) % n];
      accumDist += Math.hypot(p.x - prev.x, p.z - prev.z);
    }

    const vCoord = accumDist / 16.0;
    const lx = p.x - norm.x * hw;
    const lz = p.z - norm.z * hw;
    const rx = p.x + norm.x * hw;
    const rz = p.z + norm.z * hw;

    roadPos.push(lx, p.y, lz, rx, p.y, rz);
    roadUV.push(0, vCoord, 1, vCoord);

    const clx = p.x - norm.x * (hw + 0.85);
    const clz = p.z - norm.z * (hw + 0.85);
    curbPosL.push(clx, p.y + 0.14, clz, lx, p.y + 0.04, lz);

    const crx = p.x + norm.x * (hw + 0.85);
    const crz = p.z + norm.z * (hw + 0.85);
    curbPosR.push(rx, p.y + 0.04, rz, crx, p.y + 0.14, crz);
    curbUV.push(0, accumDist / 3.8, 1, accumDist / 3.8);

    skirtPos.push(clx, p.y + 0.12, clz, clx, -0.5, clz, crx, p.y + 0.12, crz, crx, -0.5, crz);

    if (i < n) {
      const b = i * 2;
      roadIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      curbIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      const sb = i * 4;
      skirtIdx.push(sb, sb + 4, sb + 1, sb + 1, sb + 4, sb + 5);
      skirtIdx.push(sb + 2, sb + 3, sb + 6, sb + 3, sb + 7, sb + 6);
    }
  }

  const asphalt = createAsphaltTextures(maxAniso);
  textures.push(asphalt.map, asphalt.bumpMap, asphalt.roughnessMap);

  const roadGeo = trackGeo(new THREE.BufferGeometry());
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPos, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUV, 2));
  roadGeo.setIndex(roadIdx);
  roadGeo.computeVertexNormals();

  const roadMesh = new THREE.Mesh(
    roadGeo,
    trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(pal.roadTint),
        map: asphalt.map,
        bumpMap: asphalt.bumpMap,
        bumpScale: 0.015, // ultra-clean flat readability
        roughnessMap: asphalt.roughnessMap,
        roughness: 0.94,
        metalness: 0.02,
        side: THREE.DoubleSide,
      })
    )
  );
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  const curbTex = createCurbTexture(maxAniso, pal.curbPrimary, pal.curbSecondary);
  textures.push(curbTex);
  const curbMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: curbTex, roughness: 0.88, side: THREE.DoubleSide })
  );

  for (const posArr of [curbPosL, curbPosR]) {
    const cg = trackGeo(new THREE.BufferGeometry());
    cg.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
    cg.setAttribute('uv', new THREE.Float32BufferAttribute(curbUV, 2));
    cg.setIndex(curbIdx);
    cg.computeVertexNormals();
    const cm = new THREE.Mesh(cg, curbMat);
    cm.receiveShadow = true;
    group.add(cm);
  }

  const skirtGeo = trackGeo(new THREE.BufferGeometry());
  skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtPos, 3));
  skirtGeo.setIndex(skirtIdx);
  skirtGeo.computeVertexNormals();
  group.add(
    new THREE.Mesh(
      skirtGeo,
      trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.94, side: THREE.DoubleSide }))
    )
  );

  // Guardrail posts & horizontal rail bars placed cleanly OUTSIDE the curb outer edge (hw + 0.85)
  const postGeom = trackGeo(new THREE.BoxGeometry(0.18, 0.92, 0.18));
  const postMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.25, roughness: 0.65 }));
  const postStride = 3;
  const totalPosts = Math.ceil(n / postStride) * 2;
  const postInst = new THREE.InstancedMesh(postGeom, postMat, totalPosts);
  const dummy = new THREE.Object3D();
  let pCursor = 0;
  const railOffset = hw + 1.12;
  for (let i = 0; i < n; i += postStride) {
    const p = track.points[i];
    const norm = track.normals[i];
    const tan = track.tangents[i];
    const yaw = Math.atan2(tan.x, tan.z);
    for (const side of [-1, 1]) {
      if (pCursor >= totalPosts) break;
      dummy.position.set(p.x + norm.x * side * railOffset, p.y + 0.46, p.z + norm.z * side * railOffset);
      dummy.rotation.set(0, yaw, 0);
      dummy.updateMatrix();
      postInst.setMatrixAt(pCursor++, dummy.matrix);
    }
  }
  postInst.count = pCursor;
  postInst.instanceMatrix.needsUpdate = true;
  postInst.computeBoundingSphere();
  group.add(postInst);

  const railMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(timeOfDay === 'night' ? pal.accentColor : '#e2e8f0'),
      emissive: new THREE.Color(timeOfDay === 'night' ? pal.accentColor : '#000000'),
      emissiveIntensity: timeOfDay === 'night' ? 0.5 : 0,
      metalness: 0.15,
      roughness: 0.65,
    })
  );
  const trackCurve = new THREE.CatmullRomCurve3(
    track.points.map((p) => new THREE.Vector3(p.x, p.y, p.z)),
    true,
    'centripetal',
    0.25
  );

  for (const side of [-1, 1]) {
    // Zero-overshoot exact piecewise linear guardrail locked cleanly outside every curb vertex
    const railPts = track.points.map(
      (p, i) =>
        new THREE.Vector3(
          p.x + track.normals[i].x * side * (railOffset + 0.02),
          p.y + 0.7,
          p.z + track.normals[i].z * side * (railOffset + 0.02)
        )
    );
    const railPath = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 0; i < railPts.length; i++) {
      railPath.add(new THREE.LineCurve3(railPts[i], railPts[(i + 1) % railPts.length]));
    }
    group.add(new THREE.Mesh(trackGeo(new THREE.TubeGeometry(railPath, n * 2, 0.11, 5, true)), railMat));
  }

  // Curve warning arrow signs before sharp turns
  const arrowTexL = createCurveArrowTexture('left', pal.accentColor);
  const arrowTexR = createCurveArrowTexture('right', pal.accentColor);
  textures.push(arrowTexL, arrowTexR);
  const signGeo = trackGeo(new THREE.PlaneGeometry(3.4, 1.7));
  const matL = trackMat(new THREE.MeshBasicMaterial({ map: arrowTexL, side: THREE.DoubleSide }));
  const matR = trackMat(new THREE.MeshBasicMaterial({ map: arrowTexR, side: THREE.DoubleSide }));
  for (let i = 4; i < n; i += 6) {
    const k = track.curvatures[i];
    if (Math.abs(k) > 0.018) {
      const outside = k > 0 ? -1 : 1;
      const p = track.points[i];
      const norm = track.normals[i];
      const sign = new THREE.Mesh(signGeo, k > 0 ? matR : matL);
      sign.position.set(p.x + norm.x * outside * (hw + 2.2), p.y + 2.1, p.z + norm.z * outside * (hw + 2.2));
      sign.lookAt(p.x - track.tangents[i].x * 8, p.y + 2.1, p.z - track.tangents[i].z * 8);
      group.add(sign);
    }
  }

  // Start / Finish Checkered Strip & Arch Gantry
  const p0 = track.points[0];
  const t0 = track.tangents[0];
  const yaw0 = Math.atan2(t0.x, t0.z);

  const checkerTex = createCheckerTexture(12, 2, maxAniso);
  textures.push(checkerTex);
  const startStrip = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(hw * 2, 2.8)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: checkerTex,
        roughness: 0.85,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      })
    )
  );
  startStrip.rotation.order = 'YXZ';
  startStrip.rotation.y = yaw0;
  startStrip.rotation.x = -Math.PI / 2;
  startStrip.position.set(p0.x, p0.y + 0.05, p0.z);
  group.add(startStrip);

  const arch = new THREE.Group();
  arch.position.set(p0.x, p0.y, p0.z);
  arch.rotation.y = yaw0;
  const pillarMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.35, roughness: 0.55 }));
  const pillarTrimMat = trackMat(new THREE.MeshStandardMaterial({
    color: new THREE.Color(pal.accentColor),
    emissive: new THREE.Color(pal.accentColor),
    emissiveIntensity: timeOfDay === 'night' ? 0.65 : 0.2,
    roughness: 0.35,
  }));
  for (const sx of [-(hw + 1.45), hw + 1.45]) {
    const pil = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 7.6, 0.95)), pillarMat);
    pil.position.set(sx, 3.8, 0);
    const trim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 6.8, 1.02)), pillarTrimMat);
    trim.position.set(sx, 3.4, 0);
    arch.add(pil, trim);
  }
  const bannerTex = createStartBannerTexture(course.cityNameEn, pal.accentColor);
  textures.push(bannerTex);
  const banner = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry((hw + 1.9) * 2, 2.2, 0.7)),
    trackMat(new THREE.MeshStandardMaterial({ map: bannerTex, emissiveMap: bannerTex, emissive: 0xffffff, emissiveIntensity: timeOfDay === 'night' ? 0.5 : 0.16 }))
  );
  banner.position.set(0, 6.8, 0);
  arch.add(banner);
  group.add(arch);

  // ── Upgrade #2: Strictly Tangent-Aligned Wedge Jump Ramps (17° upward slope!) ──
  const rampTex = createBoostPadTexture();
  textures.push(rampTex);
  for (const rIdx of track.rampIndices) {
    const t = rIdx / n;
    const pos = trackCurve.getPointAt(t);
    const tan = trackCurve.getTangentAt(t);
    const flatTan = new THREE.Vector3(tan.x, 0, tan.z).normalize();

    const rampGroup = createWedgeRampGroup(hw * RAMP_WIDTH_FACTOR, RAMP_LENGTH, RAMP_SLOPE_DEG, rampTex);
    rampGroup.position.set(pos.x, pos.y + 0.02, pos.z);
    // Align local +Z strictly along forward road tangent via lookAt quaternion!
    rampGroup.lookAt(pos.x + flatTan.x * 10, pos.y + 0.02, pos.z + flatTan.z * 10);
    group.add(rampGroup);
  }

  // Water Areas (clean calm surface tuned to city palette)
  const waterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(pal.waterColor),
      roughness: 0.32,
      metalness: 0.06,
      side: THREE.DoubleSide,
    })
  );
  for (const wa of track.waterAreas) {
    if (wa.polygon.length < 2) continue;
    if (wa.isLine) {
      const wPts = wa.polygon.map((p) => new THREE.Vector3(p.x, -0.18, p.z));
      const wCurve = new THREE.CatmullRomCurve3(wPts, false);
      const ribbon = new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(wCurve, 40, (wa.width ?? 22) * 0.5, 4, false)),
        waterMat
      );
      ribbon.scale.set(1, 0.04, 1);
      group.add(ribbon);
    } else {
      const shape = new THREE.Shape();
      wa.polygon.forEach((p, idx) => {
        if (idx === 0) shape.moveTo(p.x, -p.z);
        else shape.lineTo(p.x, -p.z);
      });
      shape.closePath();
      const wg = trackGeo(new THREE.ShapeGeometry(shape));
      wg.rotateX(-Math.PI / 2);
      const wm = new THREE.Mesh(wg, waterMat);
      wm.position.y = -0.16;
      group.add(wm);
    }
  }

  // Crossing Roads
  const crossMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.94, side: THREE.DoubleSide }));
  for (const cr of track.crossRoads) {
    if (cr.points.length < 2) continue;
    const cPts = cr.points.map((p) => new THREE.Vector3(p.x, -0.22, p.z));
    const cCurve = new THREE.CatmullRomCurve3(cPts, false);
    const tube = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(cCurve, 12, cr.width * 0.45, 4, false)), crossMat);
    tube.scale.set(1, 0.05, 1);
    group.add(tube);
  }

  // Park Areas (soft toy-like meadow hue per city)
  const parkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: new THREE.Color(pal.parkColor), roughness: 0.95, side: THREE.DoubleSide })
  );
  for (const pk of track.parks) {
    if (pk.polygon.length < 3) continue;
    const shape = new THREE.Shape();
    pk.polygon.forEach((p, idx) => {
      if (idx === 0) shape.moveTo(p.x, -p.z);
      else shape.lineTo(p.x, -p.z);
    });
    shape.closePath();
    const pg = trackGeo(new THREE.ShapeGeometry(shape));
    pg.rotateX(-Math.PI / 2);
    const pm = new THREE.Mesh(pg, parkMat);
    pm.position.y = -0.24;
    group.add(pm);
  }

  // Render Overpass real landmark footprints as clean architectural courtyards
  if (track.landmarks && track.landmarks.length > 0) {
    const plazaMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.9, side: THREE.DoubleSide }));
    for (const lm of track.landmarks) {
      if (lm.polygon.length < 3) continue;
      const shape = new THREE.Shape();
      lm.polygon.forEach((p, idx) => {
        if (idx === 0) shape.moveTo(p.x, -p.z);
        else shape.lineTo(p.x, -p.z);
      });
      shape.closePath();
      const lg = trackGeo(new THREE.ShapeGeometry(shape));
      lg.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(lg, lm.kind === 'castle' ? parkMat : plazaMat);
      mesh.position.y = -0.2;
      group.add(mesh);
    }
  }

  // Extruded Buildings — cozy toy-like semi-flat palette with city-specific roofs & walls
  const facadeCache = new Map<string, THREE.MeshStandardMaterial>();
  const roofMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(timeOfDay === 'night' ? pal.roofNightColor : pal.roofColor),
      roughness: 0.94,
    })
  );
  const heliMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.7 }));
  const beaconMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
  const neonMat = trackMat(new THREE.MeshBasicMaterial({ color: new THREE.Color(pal.accentColor) }));

  const getFacadeMat = (kind: 'skyscraper' | 'commercial' | 'residential', tint: number) => {
    const key = `${kind}_${tint % 4}`;
    const hit = facadeCache.get(key);
    if (hit) return hit;
    const tex = createFacadeTexture(course.archStyle, kind, timeOfDay, tint, pal.accentColor, pal);
    textures.push(tex);
    const matParams: THREE.MeshStandardMaterialParameters = {
      color: timeOfDay === 'night' ? 0xd8dee6 : 0xcbd5e1,
      map: tex,
      metalness: 0.03,
      roughness: 0.94,
    };
    if (timeOfDay === 'night') {
      matParams.emissiveMap = tex;
      matParams.emissive = new THREE.Color(0xe2e8f0);
      matParams.emissiveIntensity = 0.26;
    }
    const m = trackMat(new THREE.MeshStandardMaterial(matParams));
    facadeCache.set(key, m);
    return m;
  };

  for (const b of track.buildings) {
    if (b.polygon.length < 3) continue;
    const shape = new THREE.Shape();
    b.polygon.forEach((p, idx) => {
      if (idx === 0) shape.moveTo(p.x, -p.z);
      else shape.lineTo(p.x, -p.z);
    });
    shape.closePath();

    const eg = trackGeo(new THREE.ExtrudeGeometry(shape, { depth: b.height, bevelEnabled: false }));
    eg.rotateX(-Math.PI / 2);

    const mesh = new THREE.Mesh(eg, [roofMat, getFacadeMat(b.kind, b.tintIndex)]);
    mesh.position.y = b.baseY;
    group.add(mesh);

    let cx = 0;
    let cz = 0;
    for (const p of b.polygon) {
      cx += p.x;
      cz += p.z;
    }
    cx /= b.polygon.length;
    cz /= b.polygon.length;

    if (b.kind === 'skyscraper' && b.hasHelipad) {
      const pad = new THREE.Mesh(trackGeo(new THREE.RingGeometry(2.6, 3.2, 14)), heliMat);
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(cx, b.baseY + b.height + 0.12, cz);
      const beacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.45, 6, 6)), beaconMat);
      beacon.position.set(cx, b.baseY + b.height + 0.9, cz);
      group.add(pad, beacon);
    } else if (b.kind === 'commercial' && b.hasNeonSign && timeOfDay === 'night') {
      const sign = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.2, 1.0, 0.4)), neonMat);
      sign.position.set(cx, b.baseY + 5.8, cz);
      group.add(sign);
    }
  }

  // Cozy rounded stylized trees with dual-tone palette — strictly cleared against ENTIRE track spline!
  const treeCount = Math.floor(n / 6) * 2;
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.46, 3.6, 8));
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: new THREE.Color(pal.treeTrunkColor), roughness: 0.94 }));
  const canopyGeo = trackGeo(
    course.treeStyle === 'conifer'
      ? new THREE.ConeGeometry(2.15, 5.8, 8)
      : new THREE.SphereGeometry(1.85, 10, 8)
  );
  const canopyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 }));
  const canopyColA = new THREE.Color(pal.treeCanopyColors[0]);
  const canopyColB = new THREE.Color(pal.treeCanopyColors[1]);

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount * 3);
  let tCursor = 0;
  let cCursor = 0;
  const treeMinClearance = hw + 7.2; // Safe clearance from ALL segments (prevents hairpin clipping!)
  for (let i = 4; i < n; i += 6) {
    if (Math.min(i, n - i) < 12) continue;
    const p = track.points[i];
    const norm = track.normals[i];
    for (const side of [-1, 1]) {
      if (tCursor >= treeCount) break;
      const dist = hw + 7.8 + (i % 3) * 1.4;
      const tx = p.x + norm.x * side * dist;
      const tz = p.z + norm.z * side * dist;
      // Strict check against EVERY track segment before placing tree
      if (minDistToTrackCenterline(tx, tz, track.points) < treeMinClearance) continue;

      const scale = 0.88 + ((i * 13) % 24) / 100;
      const baseGroundY = -0.35;
      dummy.position.set(tx, baseGroundY + 1.65 * scale, tz);
      dummy.rotation.set(0, i * 0.7, 0);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(tCursor, dummy.matrix);

      const useAlt = (tCursor + i) % 3 === 0;
      const baseH = baseGroundY + (course.treeStyle === 'conifer' ? 4.3 : 3.9) * scale;
      const offsets = course.treeStyle === 'conifer'
        ? [[0, 0, 0, 1.05], [0, 1.7, 0, 0.76], [0, 3.0, 0, 0.52]]
        : [[0, 0.25, 0, 1.06], [1.1, -0.25, 0.5, 0.76], [-1.0, -0.15, -0.6, 0.8]];
      for (const [ox, oy, oz, sc] of offsets) {
        dummy.position.set(tx + ox * scale, baseH + oy * scale, tz + oz * scale);
        dummy.scale.set(scale * sc, scale * sc, scale * sc);
        dummy.updateMatrix();
        canopies.setMatrixAt(cCursor, dummy.matrix);
        canopies.setColorAt(cCursor, useAlt ? canopyColA : canopyColB);
        cCursor++;
      }
      tCursor++;
    }
  }
  trunks.count = tCursor;
  canopies.count = cCursor;
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  canopies.computeBoundingSphere();
  group.add(trunks, canopies);

  // City-specific cozy streetlights along road shoulders (strictly cleared outside guardrails!)
  const lampStride = 9;
  const maxLamps = Math.ceil(n / lampStride) * 2;
  const lampPoleGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.2, 5.8, 7));
  const lampPoleMat = trackMat(
    new THREE.MeshStandardMaterial({ color: new THREE.Color(pal.streetlightColor), roughness: 0.65, metalness: 0.25 })
  );
  const lampArmGeo = trackGeo(
    pal.streetlightStyle === 'sleek_arch'
      ? new THREE.BoxGeometry(0.16, 0.16, 1.65)
      : new THREE.BoxGeometry(0.18, 0.18, 1.15)
  );
  const lampHeadGeo = trackGeo(
    pal.streetlightStyle === 'classic_globe'
      ? new THREE.SphereGeometry(0.42, 10, 8)
      : pal.streetlightStyle === 'lantern'
        ? new THREE.CylinderGeometry(0.26, 0.34, 0.62, 6)
        : new THREE.BoxGeometry(0.46, 0.2, 0.86)
  );
  const lampHeadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(pal.lampGlowColor),
      emissive: new THREE.Color(pal.lampGlowColor),
      emissiveIntensity: timeOfDay === 'night' ? 1.5 : timeOfDay === 'sunset' ? 0.85 : 0.25,
      roughness: 0.3,
    })
  );

  const lampPoles = new THREE.InstancedMesh(lampPoleGeo, lampPoleMat, maxLamps);
  const lampArms = new THREE.InstancedMesh(lampArmGeo, lampPoleMat, maxLamps);
  const lampHeads = new THREE.InstancedMesh(lampHeadGeo, lampHeadMat, maxLamps);
  let lCursor = 0;
  const lampMinClearance = hw + 2.4;

  for (let i = 5; i < n; i += lampStride) {
    if (Math.min(i, n - i) < 8) continue;
    const p = track.points[i];
    const norm = track.normals[i];
    for (const side of [-1, 1]) {
      if (lCursor >= maxLamps) break;
      const dist = hw + 2.9;
      const lx = p.x + norm.x * side * dist;
      const lz = p.z + norm.z * side * dist;
      if (minDistToTrackCenterline(lx, lz, track.points) < lampMinClearance) continue;

      const inwardYaw = Math.atan2(-norm.x * side, -norm.z * side);
      dummy.position.set(lx, p.y + 2.9, lz);
      dummy.rotation.set(0, inwardYaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      lampPoles.setMatrixAt(lCursor, dummy.matrix);

      const armOff = pal.streetlightStyle === 'classic_globe' || pal.streetlightStyle === 'lantern' ? 0.0 : 0.55;
      dummy.position.set(lx - norm.x * side * armOff, p.y + 5.7, lz - norm.z * side * armOff);
      dummy.rotation.set(0, inwardYaw, 0);
      dummy.updateMatrix();
      lampArms.setMatrixAt(lCursor, dummy.matrix);

      const headOff = pal.streetlightStyle === 'classic_globe' || pal.streetlightStyle === 'lantern' ? 0.0 : 0.95;
      const headY = pal.streetlightStyle === 'classic_globe' || pal.streetlightStyle === 'lantern' ? p.y + 6.05 : p.y + 5.55;
      dummy.position.set(lx - norm.x * side * headOff, headY, lz - norm.z * side * headOff);
      dummy.rotation.set(0, inwardYaw, 0);
      dummy.updateMatrix();
      lampHeads.setMatrixAt(lCursor, dummy.matrix);

      lCursor++;
    }
  }
  lampPoles.count = lCursor;
  lampArms.count = pal.streetlightStyle === 'classic_globe' || pal.streetlightStyle === 'lantern' ? 0 : lCursor;
  lampHeads.count = lCursor;
  lampPoles.instanceMatrix.needsUpdate = true;
  lampArms.instanceMatrix.needsUpdate = true;
  lampHeads.instanceMatrix.needsUpdate = true;
  lampPoles.computeBoundingSphere();
  lampArms.computeBoundingSphere();
  lampHeads.computeBoundingSphere();
  group.add(lampPoles, lampArms, lampHeads);

  // Place iconic precision landmarks using landmarkAnchors (Tokyo Station + Imperial Palace + Tokyo Tower, etc.)
  const anchors = track.landmarkAnchors ?? [];
  if (anchors.length > 0) {
    for (const anc of anchors) {
      let lm: THREE.Group;
      if (anc.kind === 'tokyo_station') {
        lm = buildTokyoStationModel(timeOfDay, maxAniso, textures);
        lm.position.set(anc.x, anc.y, anc.z);
        lm.rotation.y = anc.rotationY;
        lm.scale.setScalar(anc.scale);
      } else if (anc.kind === 'imperial_palace') {
        lm = buildImperialPalaceModel(timeOfDay, maxAniso, textures);
        lm.position.set(anc.x, anc.y, anc.z);
        lm.rotation.y = anc.rotationY;
        lm.scale.setScalar(anc.scale);
      } else {
        lm = buildCityLandmark(city, anc.x, anc.z, anc.y, course.landmarkKind, pal.accentColor, timeOfDay, maxAniso, textures);
        lm.rotation.y = anc.rotationY;
        lm.scale.setScalar(anc.scale);
      }
      group.add(lm);
    }
  } else {
    const cx = (track.bounds.minX + track.bounds.maxX) * 0.5;
    const cz = (track.bounds.minZ + track.bounds.maxZ) * 0.5;
    group.add(buildCityLandmark(city, cx, cz, -0.35, course.landmarkKind, pal.accentColor, timeOfDay, maxAniso, textures));
  }

  return {
    group,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
