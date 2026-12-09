import * as THREE from 'three';
import { MAKKAH_SURROUNDING_LANDMARKS } from '../masjidHaram3DData';
import {
  createClassicArchedFacadeTexture,
  createLandmarkBillboardTexture,
  createModernCurtainWallTexture,
  createTowerFacadeTexture,
} from '../masjidHaram3DTextures';
import { buildMakkahClockTower } from './clockTowerBuilder';
import type { HaramSceneContext } from './materialsAndContext';

export interface LandmarkLabelSpriteEntry {
  id: string;
  sprite: THREE.Sprite;
  aspect: number;
  baseScale: number;
}

export interface MakkahLandmarksBuildResult {
  makkahLandmarksGroup: THREE.Group;
  landmarkLabelsGroup: THREE.Group;
  labelSprites: LandmarkLabelSpriteEntry[];
  dispose: () => void;
}

const VALLEY_GROUND_Y = -1.55;
const FOUND_BASE_Y = -1.65;

/**
 * Recursively disposes every geometry, material, and owned texture inside a Three.js group.
 */
export function disposeObjectGroup(group: THREE.Object3D): void {
  const seenGeos = new Set<THREE.BufferGeometry>();
  const seenMats = new Set<THREE.Material>();
  group.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry && !seenGeos.has(mesh.geometry)) {
      seenGeos.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    const rawMat = (child as THREE.Mesh | THREE.Sprite).material;
    if (rawMat) {
      const mats = Array.isArray(rawMat) ? rawMat : [rawMat];
      for (let i = 0; i < mats.length; i++) {
        const m = mats[i];
        if (m && !seenMats.has(m)) {
          seenMats.add(m);
          m.dispose();
        }
      }
    }
  });
  group.clear();
}

/**
 * Builds the dedicated `makkahLandmarksGroup` containing the 8 iconic real-world
 * Makkah landmark towers (2 per cardinal side) surrounding Masjid al-Haram,
 * perimeter avenue separation strips, and 8 floating Arabic billboard labels.
 */
export function buildMakkahLandmarksGroup(ctx: HaramSceneContext): MakkahLandmarksBuildResult {
  const {
    maxAniso,
    mats: {
      whiteMarbleMat,
      stoneMat,
      goldMat,
      emissiveGoldMat,
    },
    objs: { clockHandPivots },
  } = ctx;

  // Dedicated disposable registry for all resources created exclusively for makkahLandmarksGroup
  const ownedDisposables: Array<{ dispose: () => void }> = [];
  const own = <T extends { dispose: () => void }>(res: T): T => {
    ownedDisposables.push(res);
    return res;
  };

  // Clear any legacy clock hand pivot references before attaching the new Royal Clock Tower
  clockHandPivots.length = 0;

  const makkahLandmarksGroup = new THREE.Group();
  makkahLandmarksGroup.name = 'makkahLandmarksGroup';

  // =========================================================================
  // AUTHENTIC REAL-WORLD MAKKAH ARCHITECTURAL MATERIALS & PROCEDURAL TEXTURES
  // =========================================================================
  const asphaltMat = own(
    new THREE.MeshLambertMaterial({
      color: 0x3b3a38,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const roadLineMat = own(
    new THREE.MeshBasicMaterial({
      color: 0xd9d2c3,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const sidewalkMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xd8cfc0,
      roughness: 0.72,
      metalness: 0.04,
    })
  );

  // Dark granite base dado shared across tower plinths
  const baseGraniteMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x4b443d,
      roughness: 0.36,
      metalness: 0.16,
    })
  );
  // Warm limestone corner pilasters (Abraj Al-Bait & Royal Clock Tower)
  const abrajLimestoneMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xf0e6d2,
      roughness: 0.54,
      metalness: 0.06,
    })
  );
  const abrajPodiumTex = own(
    createClassicArchedFacadeTexture('#ece0c8', '#333b3f', '#d4a843', '#dfd0b4', 4, 2, maxAniso)
  );
  const abrajPodiumMat = own(
    new THREE.MeshStandardMaterial({
      map: abrajPodiumTex,
      roughness: 0.52,
      metalness: 0.12,
    })
  );
  // Zamzam Tower (Abraj Al-Bait) stone-beige facade & warm bronze-slate mansard pyramid roof
  const zamzamTex = own(createTowerFacadeTexture('#e8dac0', '#39454b', '#cfa23a', maxAniso));
  const zamzamFacadeMat = own(
    new THREE.MeshStandardMaterial({
      map: zamzamTex,
      roughness: 0.48,
      metalness: 0.18,
    })
  );
  const zamzamRoofMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x7d7463,
      roughness: 0.38,
      metalness: 0.32,
    })
  );
  // Reflective tinted bronze-slate glass for lower arched podium bays
  const podiumGlassMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x24323a,
      roughness: 0.14,
      metalness: 0.52,
      emissive: new THREE.Color(0x162026),
      emissiveIntensity: 0.18,
    })
  );

  // Dar Al Tawhid Intercontinental (classical light-beige marble + repeating arches + sage-green/gray sloped roofs)
  const tawhidFacadeTex = own(
    createClassicArchedFacadeTexture('#f4ebd8', '#2a3c46', '#cbb070', '#e3d5b8', 5, 2, maxAniso)
  );
  const tawhidFacadeMat = own(
    new THREE.MeshStandardMaterial({
      map: tawhidFacadeTex,
      roughness: 0.46,
      metalness: 0.1,
    })
  );
  const tawhidMarbleMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xf5ede0,
      roughness: 0.34,
      metalness: 0.06,
    })
  );
  const tawhidRoofMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x4f665e, // Signature muted sage-green / slate-gray roof
      roughness: 0.42,
      metalness: 0.24,
    })
  );
  const tawhidRoofTrimMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x62736d,
      roughness: 0.36,
      metalness: 0.28,
    })
  );

  // Jabal Omar Towers (contemporary sandy limestone + warm gray fins + dark reflective smoked glass)
  const jabalOmarTex = own(
    createModernCurtainWallTexture('#e8decb', '#8d8880', '#212d34', '#d6cbb7', 2, 5, maxAniso)
  );
  const jabalOmarMat = own(
    new THREE.MeshStandardMaterial({
      map: jabalOmarTex,
      roughness: 0.34,
      metalness: 0.28,
    })
  );
  const jabalSandstoneMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xe6dbc6,
      roughness: 0.58,
      metalness: 0.05,
    })
  );
  const jabalWarmGrayMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x87827a,
      roughness: 0.46,
      metalness: 0.18,
    })
  );
  const darkCurtainGlassMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x1d2930,
      roughness: 0.12,
      metalness: 0.62,
      emissive: new THREE.Color(0x131d24),
      emissiveIntensity: 0.16,
    })
  );

  // Al-Safwah Towers (warm beige sandstone Islamic facade + caramel pilasters + arched glass)
  const safwahTex = own(
    createClassicArchedFacadeTexture('#ebd9ba', '#3e352c', '#cfa13c', '#d8c098', 2, 5, maxAniso)
  );
  const safwahFacadeMat = own(
    new THREE.MeshStandardMaterial({
      map: safwahTex,
      roughness: 0.48,
      metalness: 0.14,
    })
  );
  const safwahStoneMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xe7d3b2,
      roughness: 0.56,
      metalness: 0.06,
    })
  );
  const safwahCaramelMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xcfb48b,
      roughness: 0.52,
      metalness: 0.08,
    })
  );

  // Makkah Hotel & Towers (stepped light-beige marble + refined light-gray granite + ribbon windows)
  const makkahHotelTex = own(
    createModernCurtainWallTexture('#e5dbc9', '#a5a19a', '#2c363c', '#cbc4b8', 2, 4, maxAniso)
  );
  const makkahHotelMat = own(
    new THREE.MeshStandardMaterial({
      map: makkahHotelTex,
      roughness: 0.4,
      metalness: 0.22,
    })
  );
  const makkahLightGrayGraniteMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xb8b3aa,
      roughness: 0.36,
      metalness: 0.14,
    })
  );
  const makkahBeigeGraniteMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xe6dccb,
      roughness: 0.42,
      metalness: 0.1,
    })
  );

  // Al-Shamiyah Towers (authentic Makkan warm sandstone & light ivory marble, calm medium height)
  const shamiyahTex = own(createTowerFacadeTexture('#ebe0cb', '#45484a', '#cab288', maxAniso));
  const shamiyahFacadeMat = own(
    new THREE.MeshStandardMaterial({
      map: shamiyahTex,
      roughness: 0.52,
      metalness: 0.12,
    })
  );
  const shamiyahStoneMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xeee4d2,
      roughness: 0.58,
      metalness: 0.05,
    })
  );

  // North Plaza Hotels (serene pale stone & light marble)
  const northHotelsTex = own(
    createModernCurtainWallTexture('#eee7da', '#b9b2a4', '#465056', '#ded6c7', 3, 3, maxAniso)
  );
  const northHotelsFacadeMat = own(
    new THREE.MeshStandardMaterial({
      map: northHotelsTex,
      roughness: 0.48,
      metalness: 0.14,
    })
  );
  const northHotelsStoneMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xe8e0d2,
      roughness: 0.56,
      metalness: 0.05,
    })
  );

  // Helper to place grounded boxes cleanly
  const addBox = (
    parent: THREE.Group,
    w: number,
    h: number,
    d: number,
    x: number,
    bottomY: number,
    z: number,
    mat: THREE.Material
  ): THREE.Mesh => {
    const m = new THREE.Mesh(own(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, bottomY + h * 0.5, z);
    parent.add(m);
    return m;
  };

  // =========================================================================
  // 0. SURROUNDING PERIMETER AVENUES (CLEAN STREET SEPARATION OUTSIDE PLAZA)
  //    Haram lower plinth skirt spans X=[-117..129], Z=[-188..134]
  // =========================================================================
  const roadsGroup = new THREE.Group();
  roadsGroup.name = 'perimeterAvenues';
  const roadY = VALLEY_GROUND_Y + 0.09; // -1.46, clearly above valley floor (-1.55)
  const addRoadStrip = (w: number, d: number, cx: number, cz: number, horiz: boolean) => {
    const road = new THREE.Mesh(own(new THREE.PlaneGeometry(w, d)), asphaltMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(cx, roadY, cz);
    road.userData.ignoreCameraOcclusion = true;
    roadsGroup.add(road);

    // Subtle dashed lane divider line
    const dashCount = Math.max(4, Math.floor((horiz ? w : d) / 18));
    const span = (horiz ? w : d) - 16;
    const dashGeo = own(new THREE.PlaneGeometry(horiz ? 8.5 : 0.65, horiz ? 0.65 : 8.5));
    const dashInst = new THREE.InstancedMesh(dashGeo, roadLineMat, dashCount);
    const dm = new THREE.Matrix4();
    const rq = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    const sc = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < dashCount; i++) {
      const off = -span * 0.5 + (span * i) / Math.max(1, dashCount - 1);
      dm.compose(
        new THREE.Vector3(horiz ? cx + off : cx, roadY + 0.03, horiz ? cz : cz + off),
        rq,
        sc
      );
      dashInst.setMatrixAt(i, dm);
    }
    dashInst.instanceMatrix.needsUpdate = true;
    dashInst.computeBoundingSphere();
    dashInst.userData.ignoreCameraOcclusion = true;
    roadsGroup.add(dashInst);
  };
  // South Blvd (King Abdulaziz / Ajyad St: z = 136..158)
  addRoadStrip(280, 22, 6, 147, true);
  // West Blvd (Ibrahim Al-Khalil / Umrah St: x = -140..-119)
  addRoadStrip(21, 344, -129.5, -24, false);
  // East Blvd (Al-Mas'a / Al-Qushashiyah St: x = 131..151)
  addRoadStrip(20, 344, 141, -24, false);
  // North Blvd (Northern Expansion Ring Rd: z = -218..-192)
  addRoadStrip(280, 26, 6, -205, true);
  makkahLandmarksGroup.add(roadsGroup);

  // =========================================================================
  // SIDE 1 — SOUTH (+Z, facing King Abdulaziz Gate & South Plaza)
  // =========================================================================

  const cornerSigns: Array<[number, number]> = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];

  // --- 1. برج الساعة الملكي — وقف الملك عبدالعزيز (Makkah Royal Clock Tower — x=-10, z=186, peak=260) ---
  const builtClockTower = buildMakkahClockTower({
    own,
    maxAniso,
    centerX: -10,
    centerZ: 186,
    foundBaseY: FOUND_BASE_Y,
    clockHandPivots,
    sidewalkMat,
    baseGraniteMat,
    initialPreset: ctx.lighting.currentPreset ?? 'day',
  });
  ctx.objs.applyClockTowerLighting = builtClockTower.applyLighting;
  makkahLandmarksGroup.add(builtClockTower.group);

  // --- 2. برج زمزم — أبراج البيت (Zamzam Tower — x=-120, z=184, peak=148) ---
  const zamzamGroup = new THREE.Group();
  zamzamGroup.name = 'zamzam-tower';
  const zmX = -120;
  const zmZ = 184;
  const zmPodH = 28;

  // Grounded terrace, granite dado & Abraj Al-Bait colonnaded podium
  addBox(zamzamGroup, 44, 1.8, 46, zmX, FOUND_BASE_Y, zmZ, sidewalkMat);
  addBox(zamzamGroup, 40.6, 4.6, 42.6, zmX, FOUND_BASE_Y + 0.4, zmZ, baseGraniteMat);
  addBox(zamzamGroup, 40, zmPodH - 3.0, 42, zmX, 3.0, zmZ, abrajPodiumMat);
  addBox(zamzamGroup, 41.2, 1.0, 43.2, zmX, 15.0, zmZ, abrajLimestoneMat);
  addBox(zamzamGroup, 41.8, 1.4, 43.8, zmX, zmPodH, zmZ, whiteMarbleMat);
  addBox(zamzamGroup, 42.2, 0.65, 44.2, zmX, zmPodH - 1.8, zmZ, goldMat);

  // North Haram-facing arched podium colonnade (z = zmZ - 21)
  for (let i = -2; i <= 2; i++) {
    const px = zmX + i * 8.4;
    addBox(zamzamGroup, 1.6, zmPodH, 1.2, px, 0, zmZ - 21.1, abrajLimestoneMat);
    if (i < 2) {
      addBox(zamzamGroup, 5.8, 10.2, 0.42, px + 4.2, 4.5, zmZ - 21.0, podiumGlassMat);
      addBox(zamzamGroup, 5.8, 8.8, 0.42, px + 4.2, 17.2, zmZ - 21.0, podiumGlassMat);
      addBox(zamzamGroup, 6.4, 0.9, 0.8, px + 4.2, 26.2, zmZ - 21.1, goldMat);
    }
  }

  // Helper for Abraj Al-Bait stepped pyramidal-crowned tower blocks
  const buildAbrajPyramidTower = (
    parent: THREE.Group,
    tx: number,
    tz: number,
    w: number,
    d: number,
    baseY: number,
    shaftH: number,
    pyrH: number
  ) => {
    const h1 = shaftH * 0.56;
    const h2 = shaftH * 0.27;
    const h3 = shaftH * 0.17;
    addBox(parent, w, h1, d, tx, baseY, tz, zamzamFacadeMat);
    const pw = Math.max(2.0, w * 0.16);
    const pd = Math.max(2.0, d * 0.16);
    cornerSigns.forEach(([sx, sz]) => {
      addBox(
        parent,
        pw,
        h1 + 0.5,
        pd,
        tx + sx * (w * 0.5 - pw * 0.4),
        baseY,
        tz + sz * (d * 0.5 - pd * 0.4),
        abrajLimestoneMat
      );
    });
    addBox(parent, w + 1.0, 1.1, d + 1.0, tx, baseY + h1, tz, whiteMarbleMat);
    addBox(parent, w + 1.25, 0.45, d + 1.25, tx, baseY + h1 + 1.1, tz, goldMat);

    const w2 = w * 0.84;
    const d2 = d * 0.84;
    addBox(parent, w2, h2, d2, tx, baseY + h1 + 1.1, tz, zamzamFacadeMat);
    cornerSigns.forEach(([sx, sz]) => {
      addBox(
        parent,
        pw * 0.8,
        h2 + 0.3,
        pd * 0.8,
        tx + sx * (w2 * 0.5 - pw * 0.32),
        baseY + h1 + 1.1,
        tz + sz * (d2 * 0.5 - pd * 0.32),
        abrajLimestoneMat
      );
    });
    addBox(parent, w2 + 0.9, 0.95, d2 + 0.9, tx, baseY + h1 + h2 + 1.1, tz, whiteMarbleMat);

    const w3 = w * 0.68;
    const d3 = d * 0.68;
    const y3 = baseY + h1 + h2 + 2.0;
    addBox(parent, w3, h3, d3, tx, y3, tz, zamzamFacadeMat);
    addBox(parent, w3 + 1.0, 1.0, d3 + 1.0, tx, y3 + h3, tz, whiteMarbleMat);
    addBox(parent, w3 + 1.2, 0.45, d3 + 1.2, tx, y3 + h3 + 1.0, tz, goldMat);

    // Two-tier stepped pyramidal roof (signature Zamzam / Abraj Al-Bait crown)
    const roofBaseY = y3 + h3 + 1.45;
    const lowerPyrH = pyrH * 0.42;
    const lowerPyr = new THREE.Mesh(
      own(new THREE.CylinderGeometry(w3 * 0.38, w3 * 0.68, lowerPyrH, 4)),
      zamzamRoofMat
    );
    lowerPyr.rotation.y = Math.PI / 4;
    lowerPyr.position.set(tx, roofBaseY + lowerPyrH * 0.5, tz);
    parent.add(lowerPyr);

    addBox(parent, w3 * 0.56, 0.6, d3 * 0.56, tx, roofBaseY + lowerPyrH, tz, goldMat);

    const upperPyrH = pyrH * 0.38;
    const upperPyr = new THREE.Mesh(
      own(new THREE.ConeGeometry(w3 * 0.39, upperPyrH, 4)),
      zamzamRoofMat
    );
    upperPyr.rotation.y = Math.PI / 4;
    upperPyr.position.set(tx, roofBaseY + lowerPyrH + 0.6 + upperPyrH * 0.5, tz);
    parent.add(upperPyr);

    const finialH = pyrH * 0.26;
    const finial = new THREE.Mesh(
      own(new THREE.CylinderGeometry(0.18, 0.42, finialH, 8)),
      goldMat
    );
    finial.position.set(tx, roofBaseY + lowerPyrH + upperPyrH + 0.6 + finialH * 0.5, tz);
    const orb = new THREE.Mesh(own(new THREE.SphereGeometry(0.65, 10, 8)), emissiveGoldMat);
    orb.position.set(tx, roofBaseY + lowerPyrH + upperPyrH + 0.6 + finialH + 0.3, tz);
    parent.add(finial, orb);
  };

  // Main central Zamzam tower (peaks at Y ≈ 148m)
  buildAbrajPyramidTower(zamzamGroup, zmX, zmZ - 2, 22, 22, zmPodH + 1.4, 96, 20.5);
  // Twin lower flanking Zamzam shoulder wings (signature layered Abraj massing)
  buildAbrajPyramidTower(zamzamGroup, zmX - 11.5, zmZ + 8, 13.5, 14, zmPodH + 1.4, 68, 12.5);
  buildAbrajPyramidTower(zamzamGroup, zmX + 11.5, zmZ + 8, 13.5, 14, zmPodH + 1.4, 72, 13.5);
  makkahLandmarksGroup.add(zamzamGroup);

  // =========================================================================
  // SIDE 2 — WEST (-X, facing Bab King Fahd & Bab Al-Umrah across West Plaza)
  // =========================================================================

  // --- 3. فندق دار التوحيد (Dar Al Tawhid Intercontinental — x=-160, z=44, peak=66) ---
  const tawhidGroup = new THREE.Group();
  tawhidGroup.name = 'dar-al-tawhid';
  const twX = -160;
  const twZ = 44;

  // Grounded wide classical terrace & plinth
  addBox(tawhidGroup, 40, 1.8, 72, twX, FOUND_BASE_Y, twZ, sidewalkMat);
  addBox(tawhidGroup, 36.4, 3.8, 68.4, twX, FOUND_BASE_Y + 0.4, twZ, baseGraniteMat);

  // Rusticated grand ground-floor arcade base (y = 2.5 .. 13.5m)
  addBox(tawhidGroup, 36, 11.0, 68, twX, 2.5, twZ, tawhidMarbleMat);
  addBox(tawhidGroup, 37.2, 1.2, 69.2, twX, 13.5, twZ, whiteMarbleMat);
  addBox(tawhidGroup, 37.6, 0.45, 69.6, twX, 14.7, twZ, goldMat);

  // Main wide horizontal classical-Islamic hotel body (y = 15 .. 46m)
  addBox(tawhidGroup, 33.6, 31.0, 65.6, twX, 15.0, twZ, tawhidFacadeMat);
  addBox(tawhidGroup, 35.0, 1.1, 67.0, twX, 30.0, twZ, tawhidMarbleMat);
  addBox(tawhidGroup, 35.6, 1.5, 67.6, twX, 46.0, twZ, whiteMarbleMat);
  addBox(tawhidGroup, 36.0, 0.55, 68.0, twX, 47.5, twZ, goldMat);
  // Classical marble rooftop balustrade parapet
  addBox(tawhidGroup, 34.4, 2.0, 66.4, twX, 48.0, twZ, tawhidMarbleMat);

  // Repeating rhythmic arched colonnade along the entire 68m East (+X) Haram-facing facade
  const twPilGeo = own(new THREE.BoxGeometry(1.1, 44.0, 1.25));
  const twArchWinGeo = own(new THREE.BoxGeometry(0.42, 7.6, 3.6));
  const twArchCapGeo = own(new THREE.CylinderGeometry(1.8, 1.8, 0.42, 12, 1, false, 0, Math.PI));
  twArchCapGeo.rotateZ(Math.PI / 2);
  twArchCapGeo.rotateY(Math.PI / 2);
  const bayCountTw = 12;
  const bayPitchTw = 63.0 / bayCountTw;
  for (let i = 0; i <= bayCountTw; i++) {
    const bz = twZ - 31.5 + i * bayPitchTw;
    const pil = new THREE.Mesh(twPilGeo, tawhidMarbleMat);
    pil.position.set(twX + 17.1, 24.5, bz);
    tawhidGroup.add(pil);
    if (i < bayCountTw) {
      const midZ = bz + bayPitchTw * 0.5;
      const gLow = new THREE.Mesh(twArchWinGeo, podiumGlassMat);
      gLow.position.set(twX + 17.95, 7.2, midZ);
      const aTop = new THREE.Mesh(twArchCapGeo, podiumGlassMat);
      aTop.position.set(twX + 17.95, 11.0, midZ);
      tawhidGroup.add(gLow, aTop);
    }
  }

  // Sloped muted sage-green / slate-gray mansard main roof (signature Dar Al Tawhid color!)
  const mainMansard = new THREE.Mesh(
    own(new THREE.CylinderGeometry(11.5, 16.2, 6.6, 4)),
    tawhidRoofMat
  );
  mainMansard.rotation.y = Math.PI / 4;
  mainMansard.scale.set(1.38, 1, 2.75);
  mainMansard.position.set(twX, 53.0, twZ);
  tawhidGroup.add(mainMansard);
  addBox(tawhidGroup, 20.4, 0.45, 42.5, twX, 56.3, twZ, tawhidRoofTrimMat);

  // Projecting Central Ceremonial Pavilion & Triple-Arch Entrance Portico
  addBox(tawhidGroup, 3.8, 49.0, 19.0, twX + 17.4, 2.5, twZ, tawhidMarbleMat);
  addBox(tawhidGroup, 4.4, 1.0, 20.2, twX + 17.4, 51.5, twZ, goldMat);
  [-5.2, 0, 5.2].forEach((oz) => {
    addBox(tawhidGroup, 0.6, 10.5, 3.8, twX + 19.2, 2.8, twZ + oz, podiumGlassMat);
    addBox(tawhidGroup, 0.7, 26.0, 3.6, twX + 19.1, 17.5, twZ + oz, podiumGlassMat);
  });
  // Central elevated pavilion attic + sloped green-gray roof + small ribbed cupola (peak Y = 66m)
  addBox(tawhidGroup, 22, 6.5, 21, twX, 50.0, twZ, tawhidMarbleMat);
  const centerRoof = new THREE.Mesh(
    own(new THREE.CylinderGeometry(6.8, 14.5, 4.8, 4)),
    tawhidRoofMat
  );
  centerRoof.rotation.y = Math.PI / 4;
  centerRoof.position.set(twX, 58.9, twZ);
  const centerDome = new THREE.Mesh(
    own(new THREE.SphereGeometry(4.4, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56)),
    tawhidRoofMat
  );
  centerDome.position.set(twX, 61.1, twZ);
  const centerFinial = new THREE.Mesh(own(new THREE.CylinderGeometry(0.14, 0.3, 2.6, 8)), goldMat);
  centerFinial.position.set(twX, 65.1, twZ);
  tawhidGroup.add(centerRoof, centerDome, centerFinial);

  // Twin Symmetrical Corner Pavilion Wings with sloped sage-gray pyramidal roofs
  [-26.5, 26.5].forEach((oz) => {
    addBox(tawhidGroup, 35.4, 5.2, 13.8, twX, 47.6, twZ + oz, tawhidMarbleMat);
    const wingRoof = new THREE.Mesh(
      own(new THREE.ConeGeometry(9.6, 6.2, 4)),
      tawhidRoofMat
    );
    wingRoof.rotation.y = Math.PI / 4;
    wingRoof.scale.set(2.4, 1, 0.96);
    wingRoof.position.set(twX, 55.9, twZ + oz);
    tawhidGroup.add(wingRoof);
    addBox(tawhidGroup, 26.0, 0.4, 0.6, twX, 58.8, twZ + oz, goldMat);
  });
  makkahLandmarksGroup.add(tawhidGroup);

  // --- 4. أبراج جبل عمر (Jabal Omar Towers — x=-172, z=-54, peak=122) ---
  const jabalGroup = new THREE.Group();
  jabalGroup.name = 'jabal-omar';
  const joX = -172;
  const joZ = -54;
  const joPodH = 18;

  // Stepped contemporary retail podium resting on Jabal Omar ridge line
  addBox(jabalGroup, 58, 1.8, 96, joX, FOUND_BASE_Y, joZ, sidewalkMat);
  addBox(jabalGroup, 54.4, 4.0, 92.4, joX, FOUND_BASE_Y + 0.4, joZ, baseGraniteMat);
  addBox(jabalGroup, 54, joPodH - 2.6, 92, joX, 2.6, joZ, jabalSandstoneMat);
  // Shaded horizontal dark glass storefront strip facing East (+X) West Plaza
  addBox(jabalGroup, 0.8, 8.8, 86, joX + 26.8, 4.6, joZ, darkCurtainGlassMat);
  for (let i = -6; i <= 6; i++) {
    addBox(jabalGroup, 1.4, joPodH, 1.4, joX + 27.1, 0, joZ + i * 7.2, jabalWarmGrayMat);
  }
  addBox(jabalGroup, 55.6, 1.2, 93.6, joX, joPodH, joZ, jabalWarmGrayMat);
  addBox(jabalGroup, 52.0, 2.4, 89.0, joX, joPodH + 1.2, joZ, jabalSandstoneMat);

  // Contemporary Jabal Omar Tower Helper (sandy limestone + warm gray vertical blades + dark smoked glass)
  const buildJabalOmarTower = (
    tx: number,
    tz: number,
    w: number,
    d: number,
    baseY: number,
    h: number
  ) => {
    const hLow = h * 0.64;
    const hUp = h * 0.36;
    // Lower sleek shaft
    addBox(jabalGroup, w, hLow, d, tx, baseY, tz, jabalOmarMat);
    // Recessed central smoked-glass curtain spine facing Haram (+X & -X)
    addBox(jabalGroup, w + 0.35, hLow * 0.94, d * 0.38, tx, baseY + 2, tz, darkCurtainGlassMat);
    // Warm architectural gray vertical edge blades
    [-1, 1].forEach((sz) => {
      addBox(jabalGroup, w + 0.9, hLow + 1.5, 1.9, tx, baseY, tz + sz * (d * 0.46), jabalWarmGrayMat);
    });
    // Sky-terrace setback slab
    addBox(jabalGroup, w + 1.4, 1.3, d + 1.4, tx, baseY + hLow, tz, jabalSandstoneMat);
    addBox(jabalGroup, w + 1.6, 0.38, d + 1.6, tx, baseY + hLow + 1.3, tz, jabalWarmGrayMat);

    // Upper setback modern tower volume
    const wu = w * 0.84;
    const du = d * 0.86;
    const yu = baseY + hLow + 1.4;
    addBox(jabalGroup, wu, hUp, du, tx, yu, tz, jabalOmarMat);
    addBox(jabalGroup, wu + 0.35, hUp * 0.92, du * 0.36, tx, yu + 1.5, tz, darkCurtainGlassMat);
    // Clean modern flat crown with stone frame & recessed dark mechanical screen
    addBox(jabalGroup, wu * 0.82, 4.6, du * 0.82, tx, yu + hUp, tz, jabalWarmGrayMat);
    addBox(jabalGroup, wu + 0.9, 1.4, du + 0.9, tx, yu + hUp, tz, jabalSandstoneMat);
    addBox(jabalGroup, wu * 0.94, 0.85, du * 0.94, tx, yu + hUp + 4.4, tz, jabalSandstoneMat);
    addBox(jabalGroup, wu * 0.96, 0.32, du * 0.96, tx, yu + hUp + 5.25, tz, goldMat);
  };

  // 4 Harmonious Staggered Jabal Omar Towers (peak at Y ≈ 122m)
  buildJabalOmarTower(joX + 8, joZ + 29, 20, 22, joPodH + 3.6, 72);   // peak ~99
  buildJabalOmarTower(joX - 10, joZ + 12, 22, 24, joPodH + 3.6, 92);  // peak ~122
  buildJabalOmarTower(joX + 8, joZ - 14, 20, 22, joPodH + 3.6, 84);   // peak ~114
  buildJabalOmarTower(joX - 9, joZ - 31, 21, 21, joPodH + 3.6, 68);   // peak ~95
  makkahLandmarksGroup.add(jabalGroup);

  // =========================================================================
  // SIDE 3 — EAST (+X, facing Al-Mas'a, Bab Al-Safa & Bab Al-Marwah)
  // =========================================================================

  // --- 5. أبراج الصفوة (Al-Safwah Towers — x=174, z=54, peak=114) ---
  const safwahGroup = new THREE.Group();
  safwahGroup.name = 'al-safwah';
  const sfX = 174;
  const sfZ = 54;
  const sfPodH = 20;

  // Grounded terrace & 3-level Islamic commercial podium facing Safa Plaza (-X)
  addBox(safwahGroup, 46, 1.8, 74, sfX, FOUND_BASE_Y, sfZ, sidewalkMat);
  addBox(safwahGroup, 42.4, 4.0, 70.4, sfX, FOUND_BASE_Y + 0.4, sfZ, baseGraniteMat);
  addBox(safwahGroup, 42, sfPodH - 2.6, 70, sfX, 2.6, sfZ, safwahStoneMat);
  addBox(safwahGroup, 43.2, 1.1, 71.2, sfX, 11.2, sfZ, whiteMarbleMat);
  addBox(safwahGroup, 43.6, 1.4, 71.6, sfX, sfPodH, sfZ, whiteMarbleMat);
  addBox(safwahGroup, 44.0, 0.58, 72.0, sfX, sfPodH - 1.5, sfZ, goldMat);

  // Repeating Islamic arched colonnade facing West (-X, Safa Plaza)
  for (let i = -5; i <= 5; i++) {
    const bz = sfZ + i * 6.4;
    addBox(safwahGroup, 1.2, sfPodH, 1.35, sfX - 21.1, 0, bz, safwahCaramelMat);
    if (i < 5) {
      addBox(safwahGroup, 0.45, 7.2, 4.4, sfX - 20.95, 3.2, bz + 3.2, podiumGlassMat);
      addBox(safwahGroup, 0.45, 6.2, 4.4, sfX - 20.95, 12.6, bz + 3.2, podiumGlassMat);
      addBox(safwahGroup, 0.75, 0.65, 4.8, sfX - 21.1, 18.8, bz + 3.2, goldMat);
    }
  }

  // Helper for Al-Safwah warm-beige Islamic sandstone towers with arched upper loggias & gold crowns
  const buildSafwahTower = (
    tx: number,
    tz: number,
    w: number,
    d: number,
    baseY: number,
    h: number
  ) => {
    const h1 = h * 0.62;
    const h2 = h * 0.38;
    addBox(safwahGroup, w, h1, d, tx, baseY, tz, safwahFacadeMat);
    cornerSigns.forEach(([sx, sz]) => {
      addBox(
        safwahGroup,
        2.6,
        h1 + 0.5,
        2.6,
        tx + sx * (w * 0.5 - 1.0),
        baseY,
        tz + sz * (d * 0.5 - 1.0),
        safwahCaramelMat
      );
    });
    // Mid-height white marble & gold Islamic cornice band
    addBox(safwahGroup, w + 1.0, 1.1, d + 1.0, tx, baseY + h1, tz, whiteMarbleMat);
    addBox(safwahGroup, w + 1.3, 0.48, d + 1.3, tx, baseY + h1 + 1.1, tz, goldMat);

    // Upper setback shaft with mashrabiya top balcony frieze
    const w2 = w * 0.85;
    const d2 = d * 0.85;
    const y2 = baseY + h1 + 1.4;
    addBox(safwahGroup, w2, h2, d2, tx, y2, tz, safwahFacadeMat);
    addBox(safwahGroup, w2 + 0.5, 2.8, d2 + 0.5, tx, y2 + h2 - 3.6, tz, safwahCaramelMat);
    addBox(safwahGroup, w2 + 1.1, 1.2, d2 + 1.1, tx, y2 + h2, tz, whiteMarbleMat);
    addBox(safwahGroup, w2 + 1.35, 0.52, d2 + 1.35, tx, y2 + h2 + 1.2, tz, goldMat);

    // Stepped Islamic ornamental dome crown on octagonal drum
    const crownY = y2 + h2 + 1.7;
    addBox(safwahGroup, w2 * 0.72, 3.2, d2 * 0.72, tx, crownY, tz, safwahStoneMat);
    const domeR = Math.min(w2, d2) * 0.3;
    const dome = new THREE.Mesh(
      own(new THREE.SphereGeometry(domeR, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56)),
      safwahCaramelMat
    );
    dome.position.set(tx, crownY + 3.2, tz);
    const fin = new THREE.Mesh(own(new THREE.CylinderGeometry(0.14, 0.32, 3.2, 8)), goldMat);
    fin.position.set(tx, crownY + 3.2 + domeR + 1.4, tz);
    safwahGroup.add(dome, fin);
  };

  // 3 Coordinated Royal Al-Safwah Towers (peak at Y ≈ 114m)
  buildSafwahTower(sfX - 2, sfZ + 22, 20, 19, sfPodH + 1.4, 70);  // south wing ~101
  buildSafwahTower(sfX + 1, sfZ, 22, 20, sfPodH + 1.4, 80);       // center tower ~114
  buildSafwahTower(sfX - 2, sfZ - 22, 20, 19, sfPodH + 1.4, 73);  // north wing ~104
  makkahLandmarksGroup.add(safwahGroup);

  // --- 6. أبراج وفندق مكة (Makkah Hotel & Towers — x=176, z=-42, peak=98) ---
  const makkahHotelGroup = new THREE.Group();
  makkahHotelGroup.name = 'makkah-hotel';
  const mhX = 176;
  const mhZ = -42;
  const mhPodH = 18;

  // Grounded granite-and-marble tiered podium facing Mas'a Plaza (-X)
  addBox(makkahHotelGroup, 48, 1.8, 80, mhX, FOUND_BASE_Y, mhZ, sidewalkMat);
  addBox(makkahHotelGroup, 44.4, 4.2, 76.4, mhX, FOUND_BASE_Y + 0.4, mhZ, baseGraniteMat);
  addBox(makkahHotelGroup, 44, mhPodH - 2.8, 76, mhX, 2.8, mhZ, makkahBeigeGraniteMat);
  // Horizontal light-gray granite bands + recessed dark ribbon glazing
  addBox(makkahHotelGroup, 44.8, 2.4, 76.8, mhX, 8.6, mhZ, makkahLightGrayGraniteMat);
  addBox(makkahHotelGroup, 0.7, 5.2, 70, mhX - 21.85, 3.6, mhZ, podiumGlassMat);
  addBox(makkahHotelGroup, 0.7, 4.8, 70, mhX - 21.85, 11.4, mhZ, podiumGlassMat);
  addBox(makkahHotelGroup, 45.4, 1.4, 77.4, mhX, mhPodH, mhZ, makkahLightGrayGraniteMat);
  // Wide projecting entrance canopy on West (-X) facade
  addBox(makkahHotelGroup, 4.5, 1.1, 22, mhX - 23.6, 7.6, mhZ, makkahLightGrayGraniteMat);
  addBox(makkahHotelGroup, 4.8, 0.35, 22.4, mhX - 23.6, 8.7, mhZ, goldMat);

  // Helper for Makkah Hotel stepped beige-marble & light-gray granite blocks
  const buildMakkahHotelBlock = (
    tx: number,
    tz: number,
    w: number,
    d: number,
    baseY: number,
    h: number
  ) => {
    const t1 = h * 0.45;
    const t2 = h * 0.32;
    const t3 = h * 0.23;

    // Tier 1: broad base shaft with light-gray granite side shoulders
    addBox(makkahHotelGroup, w, t1, d, tx, baseY, tz, makkahHotelMat);
    addBox(makkahHotelGroup, 3.2, t1 + 0.6, d + 0.7, tx - w * 0.45, baseY, tz, makkahLightGrayGraniteMat);
    addBox(makkahHotelGroup, 3.2, t1 + 0.6, d + 0.7, tx + w * 0.45, baseY, tz, makkahLightGrayGraniteMat);
    addBox(makkahHotelGroup, w + 1.1, 1.1, d + 1.1, tx, baseY + t1, tz, makkahBeigeGraniteMat);

    // Tier 2: stepped geometric setback block
    const w2 = w * 0.82;
    const d2 = d * 0.84;
    const y2 = baseY + t1 + 1.1;
    addBox(makkahHotelGroup, w2, t2, d2, tx, y2, tz, makkahHotelMat);
    addBox(makkahHotelGroup, w2 + 0.9, 1.0, d2 + 0.9, tx, y2 + t2, tz, makkahLightGrayGraniteMat);

    // Tier 3: crown attic volume with alternating beige marble & gray granite parapet
    const w3 = w * 0.64;
    const d3 = d * 0.66;
    const y3 = y2 + t2 + 1.0;
    addBox(makkahHotelGroup, w3, t3, d3, tx, y3, tz, makkahHotelMat);
    addBox(makkahHotelGroup, w3 + 0.8, 1.8, d3 + 0.8, tx, y3 + t3, tz, makkahBeigeGraniteMat);
    addBox(makkahHotelGroup, w3 * 0.74, 2.8, d3 * 0.74, tx, y3 + t3 + 1.8, tz, makkahLightGrayGraniteMat);
    addBox(makkahHotelGroup, w3 * 0.78, 0.38, d3 * 0.78, tx, y3 + t3 + 4.6, tz, goldMat);
  };

  // 3 Interlinked Stepped Granite & Marble Towers (peak Y ≈ 98m)
  buildMakkahHotelBlock(mhX + 1, mhZ + 24, 22, 21, mhPodH + 1.4, 60);  // south block ~86
  buildMakkahHotelBlock(mhX - 2, mhZ, 24, 23, mhPodH + 1.4, 72);       // central hero block ~98
  buildMakkahHotelBlock(mhX + 1, mhZ - 24, 22, 21, mhPodH + 1.4, 63);  // north block ~89
  makkahLandmarksGroup.add(makkahHotelGroup);

  // =========================================================================
  // SIDE 4 — NORTH (-Z, far northern plaza behind King Abdullah Expansion)
  //   Kept at calm medium height so Haram minarets remain completely unobstructed!
  //   Wide 50m open central corridor along x = [-25..+25] facing Gate 100.
  // =========================================================================

  // --- 7. أبراج الشامية (Al-Shamiyah Towers — x=-62, z=-248, peak=66) ---
  const shamiyahGroup = new THREE.Group();
  shamiyahGroup.name = 'shamiyah-towers';
  const shX = -62;
  const shZ = -248;
  const shPodH = 12;

  addBox(shamiyahGroup, 78, 1.8, 44, shX, FOUND_BASE_Y, shZ, sidewalkMat);
  addBox(shamiyahGroup, 74.4, 3.2, 40.4, shX, FOUND_BASE_Y + 0.4, shZ, baseGraniteMat);
  addBox(shamiyahGroup, 74, shPodH - 1.8, 40, shX, 1.8, shZ, shamiyahStoneMat);
  addBox(shamiyahGroup, 75.4, 1.1, 41.4, shX, shPodH, shZ, whiteMarbleMat);
  // Subtle South (+Z) colonnade facing King Abdullah Expansion
  for (let i = -5; i <= 5; i++) {
    const px = shX + i * 6.8;
    addBox(shamiyahGroup, 1.2, shPodH, 1.1, px, 0, shZ + 20.1, shamiyahStoneMat);
    if (i < 5) {
      addBox(shamiyahGroup, 4.6, 6.2, 0.4, px + 3.4, 2.8, shZ + 19.95, podiumGlassMat);
    }
  }

  // 3 Calm Medium-Height Makkan Sandstone & Light Marble Towers (peak Y = 66m)
  [
    { ox: -23, oz: 1, w: 20, d: 24, h: 42 },  // peak ~58
    { ox: 0, oz: -2, w: 22, d: 26, h: 49 },   // peak ~66
    { ox: 23, oz: 1, w: 20, d: 24, h: 44 },   // peak ~60
  ].forEach(({ ox, oz, w, d, h }) => {
    const tx = shX + ox;
    const tz = shZ + oz;
    const by = shPodH + 1.1;
    const h1 = h * 0.68;
    const h2 = h * 0.32;
    addBox(shamiyahGroup, w, h1, d, tx, by, tz, shamiyahFacadeMat);
    cornerSigns.forEach(([sx, sz]) => {
      addBox(
        shamiyahGroup,
        2.0,
        h1 + 0.3,
        2.0,
        tx + sx * (w * 0.5 - 0.8),
        by,
        tz + sz * (d * 0.5 - 0.8),
        shamiyahStoneMat
      );
    });
    addBox(shamiyahGroup, w + 0.9, 0.9, d + 0.9, tx, by + h1, tz, whiteMarbleMat);
    addBox(shamiyahGroup, w * 0.86, h2, d * 0.86, tx, by + h1 + 0.9, tz, shamiyahFacadeMat);
    // Clean Makkan stepped marble parapet crown
    addBox(shamiyahGroup, w * 0.92, 1.6, d * 0.92, tx, by + h + 0.9, tz, whiteMarbleMat);
    addBox(shamiyahGroup, w * 0.94, 0.35, d * 0.94, tx, by + h + 2.5, tz, stoneMat);
    addBox(shamiyahGroup, w * 0.62, 1.4, d * 0.62, tx, by + h + 2.5, tz, shamiyahStoneMat);
  });
  makkahLandmarksGroup.add(shamiyahGroup);

  // --- 8. فنادق الساحة الشمالية (North Plaza Hotels — x=62, z=-248, peak=60) ---
  const northHotelsGroup = new THREE.Group();
  northHotelsGroup.name = 'north-plaza-hotels';
  const nhX = 62;
  const nhZ = -248;
  const nhPodH = 11;

  addBox(northHotelsGroup, 78, 1.8, 44, nhX, FOUND_BASE_Y, nhZ, sidewalkMat);
  addBox(northHotelsGroup, 74.4, 3.0, 40.4, nhX, FOUND_BASE_Y + 0.4, nhZ, baseGraniteMat);
  addBox(northHotelsGroup, 74, nhPodH - 1.6, 40, nhX, 1.6, nhZ, northHotelsStoneMat);
  addBox(northHotelsGroup, 75.4, 1.0, 41.4, nhX, nhPodH, nhZ, whiteMarbleMat);
  // Calm South (+Z) colonnade facing the wide northern plaza
  for (let i = -5; i <= 5; i++) {
    const px = nhX + i * 6.8;
    addBox(northHotelsGroup, 1.15, nhPodH, 1.05, px, 0, nhZ + 20.1, northHotelsStoneMat);
    if (i < 5) {
      addBox(northHotelsGroup, 4.8, 5.8, 0.4, px + 3.4, 2.6, nhZ + 19.95, podiumGlassMat);
    }
  }

  // 3 Serene Pale-Stone & Marble Hotel Wings (peak Y = 60m)
  [
    { ox: -23, oz: 1, w: 20, d: 23, h: 38 },  // peak ~53
    { ox: 0, oz: -2, w: 23, d: 25, h: 44 },   // peak ~60
    { ox: 23, oz: 1, w: 20, d: 23, h: 40 },   // peak ~55
  ].forEach(({ ox, oz, w, d, h }) => {
    const tx = nhX + ox;
    const tz = nhZ + oz;
    const by = nhPodH + 1.0;
    const h1 = h * 0.72;
    const h2 = h * 0.28;
    addBox(northHotelsGroup, w, h1, d, tx, by, tz, northHotelsFacadeMat);
    addBox(northHotelsGroup, w + 0.85, 0.9, d + 0.85, tx, by + h1, tz, northHotelsStoneMat);
    addBox(northHotelsGroup, w * 0.88, h2, d * 0.88, tx, by + h1 + 0.9, tz, northHotelsFacadeMat);
    // Quiet stepped marble parapet roof
    addBox(northHotelsGroup, w * 0.93, 1.4, d * 0.93, tx, by + h + 0.9, tz, whiteMarbleMat);
    addBox(northHotelsGroup, w * 0.68, 1.6, d * 0.68, tx, by + h + 2.3, tz, northHotelsStoneMat);
  });
  makkahLandmarksGroup.add(northHotelsGroup);

  // =========================================================================
  // 9. FLOATING BILLBOARD LABELS ABOVE ALL 8 TOWERS (THREE.Sprite)
  //    Matching Kaaba & Maqam Ibrahim badge styling: semi-transparent dark emerald,
  //    rounded corners, thin golden border, crisp bold white Arabic text.
  // =========================================================================
  const landmarkLabelsGroup = new THREE.Group();
  landmarkLabelsGroup.name = 'makkahLandmarkLabelsGroup';
  const labelSprites: LandmarkLabelSpriteEntry[] = [];

  for (let i = 0; i < MAKKAH_SURROUNDING_LANDMARKS.length; i++) {
    const spec = MAKKAH_SURROUNDING_LANDMARKS[i];
    const { texture, aspect } = createLandmarkBillboardTexture(spec.nameAr, maxAniso);
    own(texture);
    const spriteMat = own(
      new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        fog: false,
      })
    );
    const sprite = new THREE.Sprite(spriteMat);
    sprite.name = `label-${spec.id}`;
    sprite.position.set(spec.centerX, spec.labelY, spec.centerZ);
    const baseScale = spec.id === 'clock-tower' ? 14.5 : 12.2;
    sprite.scale.set(baseScale * aspect, baseScale, 1);
    sprite.center.set(0.5, 0.0);
    sprite.renderOrder = 12;
    sprite.userData.ignoreCameraOcclusion = true;
    landmarkLabelsGroup.add(sprite);
    labelSprites.push({ id: spec.id, sprite, aspect, baseScale });
  }

  makkahLandmarksGroup.add(landmarkLabelsGroup);

  const dispose = () => {
    for (let i = 0; i < ownedDisposables.length; i++) {
      try {
        ownedDisposables[i].dispose();
      } catch {}
    }
    ownedDisposables.length = 0;
    labelSprites.length = 0;
    clockHandPivots.length = 0;
    ctx.objs.applyClockTowerLighting = undefined;
    makkahLandmarksGroup.clear();
  };

  return {
    makkahLandmarksGroup,
    landmarkLabelsGroup,
    labelSprites,
    dispose,
  };
}
