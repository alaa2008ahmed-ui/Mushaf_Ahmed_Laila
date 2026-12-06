import * as THREE from 'three';
import { isInsideNabawiFootprint, NABAWI_DIMENSIONS } from '../../data/worshipAndHistory/masjidNabawi3DData';
import {
  acquireSharedCharacterAssets,
  evaluateSalahCycle,
  type CrowdCharacterGeometries,
  type FemaleOutfitStyle,
  type FootwearStyle,
  type LowDetailCrowdCharacterGeometries,
  type MaleFacialHairStyle,
  type MaleHeadgearStyle,
  type MaleOutfitStyle,
  type SharedCharacterAssetsHandle,
} from './haramCharacters3D';
import {
  type CarpetWorshipperSeed,
  type CrowdArchetype,
  type CrowdArena,
  mergePartGeometries,
  sampleWaypointLoop,
  type WalkingCrowdSeed,
} from './haramScene/typesAndPaths';

export interface NabawiWallAabb {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface NabawiCircleCol {
  x: number;
  z: number;
  r: number;
}

export interface NabawiCrowdInitOptions {
  root: THREE.Group;
  maxAniso: number;
  wallAabbs: ReadonlyArray<NabawiWallAabb>;
  circleCols: ReadonlyArray<NabawiCircleCol>;
  umbrellaCoords: ReadonlyArray<readonly [number, number]>;
  fountainCoords: ReadonlyArray<readonly [number, number]>;
  extZamzamSpots: ReadonlyArray<{ x: number; z: number; rotY: number }>;
  interiorColCoords: ReadonlyArray<readonly [number, number]>;
  courtyardCenters: ReadonlyArray<readonly [number, number]>;
}

export interface NabawiCrowdSystemHandles {
  update: (
    elapsed: number,
    delta: number,
    cameraPos?: THREE.Vector3,
    camera?: THREE.Camera
  ) => void;
  dispose: () => void;
}

interface NabawiSeatSeed extends CarpetWorshipperSeed {
  footwear: FootwearStyle;
  shoeHex: number;
}

const ACTIVE_CULL_HORIZ_SQ = 60.0 * 60.0;
const ACTIVE_CULL_3D_SQ = 76.0 * 76.0;
const INT_ACTIVE_CULL_HORIZ_SQ = 92.0 * 92.0;
const INT_ACTIVE_CULL_3D_SQ = 108.0 * 108.0;
const LOD_MID_DIST_SQ = 24.0 * 24.0;
const FACE_DETAIL_DIST_SQ = 15.0 * 15.0;
const CROWD_GRID_CELL = 1.6;
const MIN_STATIC_SEPARATION = 0.94;

const SKIN_TONES = [
  0xf5d6bc,
  0xecc3a3,
  0xdba87e,
  0xc88e60,
  0xae7248,
  0x935b38,
  0x764528,
  0x5c341d,
];

// Diverse realistic Madinah female abaya colors (classic black, midnight navy, olive, burgundy, charcoal, taupe, plum, slate)
const FEMALE_ABAYA_TONES = [
  0x14151a,
  0x1a2234,
  0x262932,
  0x3b1d28,
  0x22332a,
  0x362820,
  0x312236,
  0x17181f,
  0x2b3644,
  0x1b1c22,
];

const FEMALE_SHAYLA_TONES = [
  0x181920,
  0x283246,
  0x3f232e,
  0x283a30,
  0x46382e,
  0x382840,
  0x20222c,
  0x4e433d,
];

const MALE_THOBE_TONES = [
  0xffffff,
  0xfaf6ed,
  0xf2ebd9,
  0xe6dcc8,
  0xd4c4a8,
  0x475569,
  0x1e293b,
];

const MALE_SHIRT_TONES = [
  0xf8fafc,
  0xdbeafe,
  0xe2e8f0,
  0xfef3c7,
  0xd1fae5,
  0x475569,
];

const MALE_TSHIRT_TONES = [
  0x1e3a5f,
  0x3f4f44,
  0x4b5563,
  0x7c2d12,
  0x0f766e,
  0xe2e8f0,
  0xd6d3d1,
];

const MALE_TROUSER_TONES = [0x1e293b, 0x334155, 0x27272a, 0x57534e, 0x44403c];
const MALE_JEANS_TONES = [0x1d4ed8, 0x1e3a5f, 0x25406b, 0x18181b];
const MALE_SUIT_TONES = [0x1e293b, 0x27272a, 0x1e3a5f, 0x334155, 0x3b2f2f];
const MALE_TRACKSUIT_TONES = [0x334155, 0x1e293b, 0x475569, 0x262626, 0x2f3e35];
const OUTDOOR_SNEAKER_TONES = [0xf1f5f9, 0x334155, 0x1e293b, 0x64748b];
const OUTDOOR_DRESS_SHOE_TONES = [0x18181b, 0x3f2718, 0x1e293b];
const TAQIYAH_TONES = [0xf8fafc, 0xefe8d8, 0xdbe1e8, 0xe5dec9];
const SHEMAGH_TONES = [0xf8fafc, 0xfaf8f5, 0xd68989, 0xc97373];
const HAIR_TONES = [0x1b1512, 0x2b2019, 0x3a2b20, 0x241a14];
const ELDERLY_MALE_HAIR_TONES = [0xdbe1e8, 0xe5e7eb, 0xcbd5e1];
const MUSHAF_COVER_TONES = [0x064e3b, 0x7c2d12, 0x1e3a8a, 0x065f46];

const ARCHETYPE_MIX: CrowdArchetype[] = [
  'man',
  'woman',
  'youth_m',
  'woman',
  'elderly_m',
  'youth_f',
  'man',
  'elderly_f',
  'man',
  'woman',
];

const MALE_STYLES_ALL: CrowdArchetype[] = ['man', 'youth_m', 'elderly_m', 'man'];

const FEMALE_REGULAR_STYLES: ReadonlyArray<FemaleOutfitStyle> = ['abaya_hijab', 'abaya_niqab'];
const FEMALE_IHRAM_STYLES: ReadonlyArray<FemaleOutfitStyle> = ['female_ihram', 'female_ihram_niqab'];

function computeWaypointDistances(waypoints: Array<[number, number, number]>): {
  dists: number[];
  total: number;
} {
  const dists = [0];
  let total = 0;
  for (let i = 1; i < waypoints.length; i++) {
    const segLen = Math.hypot(
      waypoints[i][0] - waypoints[i - 1][0],
      waypoints[i][2] - waypoints[i - 1][2]
    );
    total += Math.max(0.1, segLen);
    dists.push(total);
  }
  const closeLen = Math.hypot(
    waypoints[0][0] - waypoints[waypoints.length - 1][0],
    waypoints[0][2] - waypoints[waypoints.length - 1][2]
  );
  total += Math.max(0.1, closeLen);
  dists.push(total);
  return { dists, total };
}

function makeWalkSeed(
  arena: CrowdArena,
  archetype: CrowdArchetype,
  phase: number,
  speed: number,
  idxSalt: number,
  baseX = 0,
  baseY = 0,
  baseZ = 0,
  baseYaw = 0,
  waypoints?: Array<[number, number, number]>,
  laneSpread = 0
): WalkingCrowdSeed {
  const isFemale =
    archetype === 'woman' ||
    archetype === 'youth_f' ||
    archetype === 'child_f' ||
    archetype === 'elderly_f';
  const isElderly = archetype === 'elderly_m' || archetype === 'elderly_f';
  const isChild = archetype === 'child_m' || archetype === 'child_f';

  let heightScale = 1.0;
  let widthScale = 1.0;
  if (archetype === 'woman') {
    heightScale = 0.93 + (idxSalt % 3) * 0.015;
    widthScale = 0.94;
  } else if (archetype === 'youth_m') {
    heightScale = 0.89 + (idxSalt % 3) * 0.015;
    widthScale = 0.88;
  } else if (archetype === 'youth_f') {
    heightScale = 0.85 + (idxSalt % 3) * 0.015;
    widthScale = 0.86;
  } else if (isChild) {
    heightScale = 0.64 + (idxSalt % 2) * 0.04;
    widthScale = 0.68;
  } else if (isElderly) {
    heightScale = isFemale ? 0.89 : 0.94;
    widthScale = isFemale ? 0.95 : 0.98;
  } else {
    heightScale = 0.98 + (idxSalt % 4) * 0.02;
    widthScale = 0.98 + (idxSalt % 3) * 0.02;
  }

  // Strict 10% Ihram / 90% diverse regular Madinah attire
  const isIhram = idxSalt % 10 === 0;
  const skinHex = SKIN_TONES[idxSalt % SKIN_TONES.length];

  let femaleStyle: FemaleOutfitStyle = 'abaya_hijab';
  if (isFemale) {
    if (isIhram) {
      femaleStyle = FEMALE_IHRAM_STYLES[idxSalt % FEMALE_IHRAM_STYLES.length];
    } else {
      femaleStyle = isChild
        ? 'abaya_hijab'
        : FEMALE_REGULAR_STYLES[(idxSalt >> 1) % FEMALE_REGULAR_STYLES.length];
    }
  }

  let maleOutfit: MaleOutfitStyle = 'thobe';
  let maleHeadgear: MaleHeadgearStyle = 'none';
  let outdoorFootwear: FootwearStyle = 'sandal';
  let shortSleeves = false;
  let garmentHex = 0xfdfcf9;
  let pantsHex = 0x1e293b;
  let shirtOrJacketHex = 0xf8fafc;
  let shoeHex = 0x5c3a21;

  const isWhiteFemaleStyle =
    femaleStyle === 'female_ihram' || femaleStyle === 'female_ihram_niqab';

  if (isFemale) {
    garmentHex = isWhiteFemaleStyle
      ? 0xfbfbfa
      : FEMALE_ABAYA_TONES[idxSalt % FEMALE_ABAYA_TONES.length];
    pantsHex = garmentHex;
    outdoorFootwear = 'female_flat';
    shoeHex = 0x18181d;
  } else if (isIhram) {
    maleOutfit = 'ihram';
    maleHeadgear = 'none';
    outdoorFootwear = 'sandal';
    garmentHex = 0xfdfcf9;
    shirtOrJacketHex = 0xfdfcf9;
    shoeHex = 0x5c3a21;
  } else if (isChild) {
    const cRoll = idxSalt % 3;
    if (cRoll === 0) {
      maleOutfit = 'thobe';
      garmentHex = MALE_THOBE_TONES[idxSalt % 3];
      shirtOrJacketHex = garmentHex;
      outdoorFootwear = 'sandal';
      shoeHex = 0x5c3a21;
    } else if (cRoll === 1) {
      maleOutfit = 'tshirt_jeans';
      shortSleeves = true;
      shirtOrJacketHex = MALE_TSHIRT_TONES[idxSalt % MALE_TSHIRT_TONES.length];
      pantsHex = MALE_JEANS_TONES[idxSalt % MALE_JEANS_TONES.length];
      garmentHex = shirtOrJacketHex;
      outdoorFootwear = 'sneaker';
      shoeHex = OUTDOOR_SNEAKER_TONES[idxSalt % OUTDOOR_SNEAKER_TONES.length];
    } else {
      maleOutfit = 'tracksuit';
      shirtOrJacketHex = MALE_TRACKSUIT_TONES[idxSalt % MALE_TRACKSUIT_TONES.length];
      pantsHex = shirtOrJacketHex;
      garmentHex = shirtOrJacketHex;
      outdoorFootwear = 'sneaker';
      shoeHex = OUTDOOR_SNEAKER_TONES[idxSalt % OUTDOOR_SNEAKER_TONES.length];
    }
  } else {
    const mRoll = (idxSalt * 7 + 3) % 12;
    if (mRoll < 5) {
      maleOutfit = 'thobe';
      garmentHex = MALE_THOBE_TONES[idxSalt % MALE_THOBE_TONES.length];
      shirtOrJacketHex = garmentHex;
      const hgRoll = idxSalt % 5;
      maleHeadgear = hgRoll < 2 ? 'shemagh' : hgRoll < 4 ? 'taqiyah' : 'none';
      outdoorFootwear = 'sandal';
      shoeHex = 0x5c3a21;
    } else if (mRoll < 8) {
      maleOutfit = 'shirt_trousers';
      shortSleeves = idxSalt % 3 === 0;
      shirtOrJacketHex = MALE_SHIRT_TONES[idxSalt % MALE_SHIRT_TONES.length];
      pantsHex = MALE_TROUSER_TONES[idxSalt % MALE_TROUSER_TONES.length];
      garmentHex = shirtOrJacketHex;
      maleHeadgear = idxSalt % 6 === 0 ? 'taqiyah' : 'none';
      outdoorFootwear = 'dress_shoe';
      shoeHex = OUTDOOR_DRESS_SHOE_TONES[idxSalt % OUTDOOR_DRESS_SHOE_TONES.length];
    } else if (mRoll < 10) {
      maleOutfit = 'tshirt_jeans';
      shortSleeves = true;
      shirtOrJacketHex = MALE_TSHIRT_TONES[idxSalt % MALE_TSHIRT_TONES.length];
      pantsHex = MALE_JEANS_TONES[idxSalt % MALE_JEANS_TONES.length];
      garmentHex = shirtOrJacketHex;
      maleHeadgear = 'none';
      outdoorFootwear = 'sneaker';
      shoeHex = OUTDOOR_SNEAKER_TONES[idxSalt % OUTDOOR_SNEAKER_TONES.length];
    } else if (mRoll === 10) {
      maleOutfit = 'formal_suit';
      const suitHex = MALE_SUIT_TONES[idxSalt % MALE_SUIT_TONES.length];
      shirtOrJacketHex = suitHex;
      pantsHex = suitHex;
      garmentHex = suitHex;
      maleHeadgear = 'none';
      outdoorFootwear = 'dress_shoe';
      shoeHex = OUTDOOR_DRESS_SHOE_TONES[idxSalt % OUTDOOR_DRESS_SHOE_TONES.length];
    } else {
      maleOutfit = 'tracksuit';
      const trackHex = MALE_TRACKSUIT_TONES[idxSalt % MALE_TRACKSUIT_TONES.length];
      shirtOrJacketHex = trackHex;
      pantsHex = trackHex;
      garmentHex = trackHex;
      maleHeadgear = idxSalt % 4 === 0 ? 'taqiyah' : 'none';
      outdoorFootwear = 'sneaker';
      shoeHex = OUTDOOR_SNEAKER_TONES[idxSalt % OUTDOOR_SNEAKER_TONES.length];
    }
  }

  const hijabOrHairHex = isFemale
    ? isWhiteFemaleStyle
      ? 0xf8fafc
      : femaleStyle === 'abaya_niqab'
        ? garmentHex
        : FEMALE_SHAYLA_TONES[idxSalt % FEMALE_SHAYLA_TONES.length]
    : isElderly
      ? ELDERLY_MALE_HAIR_TONES[idxSalt % ELDERLY_MALE_HAIR_TONES.length]
      : HAIR_TONES[idxSalt % HAIR_TONES.length];

  const hasTaqiyah = maleHeadgear === 'taqiyah';
  const taqiyahHex = TAQIYAH_TONES[idxSalt % TAQIYAH_TONES.length];
  const shemaghHex = SHEMAGH_TONES[idxSalt % SHEMAGH_TONES.length];

  let facialHair: MaleFacialHairStyle = 'none';
  if (!isFemale && !isChild) {
    if (isElderly) {
      const er = idxSalt % 5;
      facialHair = er < 3 ? 'full_beard' : er === 3 ? 'light_beard' : 'mustache';
    } else if (archetype === 'youth_m') {
      const yr = idxSalt % 6;
      facialHair = yr < 2 ? 'light_beard' : yr === 2 ? 'mustache' : yr === 3 ? 'full_beard' : 'none';
    } else {
      const mr = idxSalt % 7;
      facialHair = mr < 3 ? 'full_beard' : mr < 5 ? 'light_beard' : mr === 5 ? 'mustache' : 'none';
    }
  }

  let waypointDists: number[] | undefined;
  let totalPathDist = 0;
  if (waypoints && waypoints.length >= 2) {
    const res = computeWaypointDistances(waypoints);
    waypointDists = res.dists;
    totalPathDist = res.total;
  }

  return {
    arena,
    archetype,
    isFemale,
    isElderly,
    isChild,
    isIhram,
    hasTaqiyah,
    maleOutfit,
    maleHeadgear,
    femaleStyle,
    facialHair,
    outdoorFootwear,
    shortSleeves,
    parentSeedIndex: -1,
    childRadialOffset: 0,
    lap: 0,
    phase,
    speed,
    heightScale,
    widthScale,
    strideOffset: idxSalt * 1.13,
    skinHex,
    garmentHex,
    pantsHex,
    shirtOrJacketHex,
    shoeHex,
    hijabOrHairHex,
    taqiyahHex,
    shemaghHex,
    baseX,
    baseY,
    baseZ,
    baseYaw,
    laneSpread,
    waypoints,
    waypointDists,
    totalPathDist,
  };
}

function makeSeatSeed(
  kind: 'pray' | 'quran' | 'sit' | 'sleep',
  x: number,
  y: number,
  z: number,
  yaw: number,
  salt: number,
  archetypeOverride?: CrowdArchetype
): NabawiSeatSeed {
  const arch = archetypeOverride ?? ARCHETYPE_MIX[salt % ARCHETYPE_MIX.length];
  const base = makeWalkSeed('plaza_walk', arch, ((salt * 37) % 100) / 100, 0, salt, x, y, z, yaw);
  return {
    kind,
    x,
    y,
    z,
    yaw,
    phase: ((salt * 19) % 100) / 100,
    coverHex: MUSHAF_COVER_TONES[salt % MUSHAF_COVER_TONES.length],
    hasRehal: kind === 'quran' && salt % 3 === 0,
    sitVariant: salt % 3,
    sleepSide: salt % 2 === 0 ? 1 : -1,
    isFemale: base.isFemale,
    isElderly: base.isElderly,
    isChild: base.isChild,
    isIhram: base.isIhram,
    hasTaqiyah: base.hasTaqiyah,
    maleOutfit: base.maleOutfit,
    maleHeadgear: base.maleHeadgear,
    femaleStyle: base.femaleStyle,
    facialHair: base.facialHair,
    shortSleeves: base.shortSleeves,
    heightScale: base.heightScale,
    widthScale: base.widthScale,
    skinHex: base.skinHex,
    garmentHex: base.garmentHex,
    pantsHex: base.pantsHex,
    shirtOrJacketHex: base.shirtOrJacketHex,
    hijabOrHairHex: base.hijabOrHairHex,
    taqiyahHex: base.taqiyahHex,
    shemaghHex: base.shemaghHex,
    footwear: base.outdoorFootwear,
    shoeHex: base.shoeHex,
  };
}

interface CrowdSharedMaterials {
  skinBaseMat: THREE.MeshLambertMaterial;
  clothBaseMat: THREE.MeshLambertMaterial;
  ihramBaseMat: THREE.MeshLambertMaterial;
  hairBaseMat: THREE.MeshLambertMaterial;
  faceFeatureMat: THREE.MeshLambertMaterial;
  faceScleraMat: THREE.MeshLambertMaterial;
  faceGlintMat: THREE.MeshBasicMaterial;
  faceLipMat: THREE.MeshLambertMaterial;
  sandalMat: THREE.MeshLambertMaterial;
  shoeBaseMat: THREE.MeshLambertMaterial;
  caneMat: THREE.MeshLambertMaterial;
  agalMat: THREE.MeshLambertMaterial;
  cupMat: THREE.MeshLambertMaterial;
  mushafPagesMat: THREE.MeshStandardMaterial;
  contactShadowMat: THREE.MeshBasicMaterial;
  caneGeo: THREE.BufferGeometry;
  cupGeo: THREE.BufferGeometry;
  mushafCoverGeo: THREE.BufferGeometry;
  mushafPagesGeo: THREE.BufferGeometry;
  rehalGeo: THREE.BufferGeometry;
}

interface ZoneWalkerPool {
  update: (
    simTime: number,
    isMoving: boolean,
    frameCount: number,
    camX: number,
    camY: number,
    camZ: number,
    frustum: THREE.Frustum | null,
    getGroundY: (x: number, z: number) => number,
    resolveObstacles: (pos: THREE.Vector3, r: number) => void
  ) => void;
}

interface ZoneSeatedPool {
  seeds: ReadonlyArray<NabawiSeatSeed>;
  update: (
    simTime: number,
    frameCount: number,
    camX: number,
    camY: number,
    camZ: number,
    frustum: THREE.Frustum | null
  ) => void;
}

const _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
const _zeroEl = _zeroMat.elements;
const _tmpColor = new THREE.Color();
const _frustumSphere = new THREE.Sphere(new THREE.Vector3(), 2.4);
const _crowdPos = new THREE.Vector3();
const _crowdNext = new THREE.Vector3();
const _sepPos = new THREE.Vector3();
const _salahPose = evaluateSalahCycle(0);

function findLastActiveIndexPlus1(flags: Uint8Array, targetVal: number, activeCount: number): number {
  if (activeCount <= 0) return 0;
  for (let i = flags.length - 1; i >= 0; i--) {
    if (flags[i] === targetVal) return i + 1;
  }
  return 0;
}

function writeFastMatrix(
  inst: THREE.InstancedMesh,
  idx: number,
  px: number,
  py: number,
  pz: number,
  rx: number,
  ryOffset: number,
  rz: number,
  scaleX: number,
  scaleY: number,
  scaleZ: number,
  baseYaw: number,
  baseCosY: number,
  baseSinY: number
) {
  const te = inst.instanceMatrix.array as Float32Array;
  const o = idx * 16;
  const c = ryOffset === 0 ? baseCosY : Math.cos(baseYaw + ryOffset);
  const d = ryOffset === 0 ? baseSinY : Math.sin(baseYaw + ryOffset);

  if (rx === 0 && rz === 0) {
    te[o] = c * scaleX;
    te[o + 1] = 0;
    te[o + 2] = -d * scaleX;
    te[o + 3] = 0;

    te[o + 4] = 0;
    te[o + 5] = scaleY;
    te[o + 6] = 0;
    te[o + 7] = 0;

    te[o + 8] = d * scaleZ;
    te[o + 9] = 0;
    te[o + 10] = c * scaleZ;
    te[o + 11] = 0;
  } else {
    const a = rx === 0 ? 1 : Math.cos(rx);
    const b = rx === 0 ? 0 : Math.sin(rx);
    const e = rz === 0 ? 1 : Math.cos(rz);
    const f = rz === 0 ? 0 : Math.sin(rz);
    const ce = c * e;
    const cf = c * f;
    const de = d * e;
    const df = d * f;

    te[o] = (ce + df * b) * scaleX;
    te[o + 1] = a * f * scaleX;
    te[o + 2] = (cf * b - de) * scaleX;
    te[o + 3] = 0;

    te[o + 4] = (de * b - cf) * scaleY;
    te[o + 5] = a * e * scaleY;
    te[o + 6] = (df + ce * b) * scaleY;
    te[o + 7] = 0;

    te[o + 8] = a * d * scaleZ;
    te[o + 9] = -b * scaleZ;
    te[o + 10] = a * c * scaleZ;
    te[o + 11] = 0;
  }

  te[o + 12] = px;
  te[o + 13] = py;
  te[o + 14] = pz;
  te[o + 15] = 1;
}

function clearInstListAt(list: THREE.InstancedMesh[], idx: number) {
  const base = idx * 16;
  for (let k = 0; k < list.length; k++) {
    (list[k].instanceMatrix.array as Float32Array).set(_zeroEl, base);
  }
}

function initZoneWalkerPool(
  seeds: WalkingCrowdSeed[],
  staticObstaclesRef: ReadonlyArray<NabawiSeatSeed>,
  zoneGroup: THREE.Group,
  isInteriorZone: boolean,
  geos: CrowdCharacterGeometries,
  lowGeos: LowDetailCrowdCharacterGeometries,
  mats: CrowdSharedMaterials,
  track: <T extends { dispose: () => void }>(item: T) => T
): ZoneWalkerPool {
  const total = seeds.length;
  const count = Math.max(1, total);

  const headInst = track(new THREE.InstancedMesh(geos.cHeadGeo, mats.skinBaseMat, count));
  const faceScleraInst = track(new THREE.InstancedMesh(geos.cFaceScleraGeo, mats.faceScleraMat, count));
  const faceInst = track(new THREE.InstancedMesh(geos.cFaceDetailGeo, mats.faceFeatureMat, count));
  const faceGlintInst = track(new THREE.InstancedMesh(geos.cFaceGlintGeo, mats.faceGlintMat, count));
  const faceLipsInst = track(new THREE.InstancedMesh(geos.cFaceLipsGeo, mats.faceLipMat, count));
  const beardInst = track(new THREE.InstancedMesh(geos.cMaleBeardGeo, mats.hairBaseMat, count));
  const lightBeardInst = track(new THREE.InstancedMesh(geos.cLightBeardGeo, mats.hairBaseMat, count));
  const mustacheInst = track(new THREE.InstancedMesh(geos.cMustacheGeo, mats.hairBaseMat, count));
  const torsoInst = track(new THREE.InstancedMesh(geos.cTorsoGeo, mats.clothBaseMat, count));
  const shirtTorsoInst = track(new THREE.InstancedMesh(geos.cShirtTorsoGeo, mats.clothBaseMat, count));
  const suitJacketInst = track(new THREE.InstancedMesh(geos.cSuitJacketGeo, mats.clothBaseMat, count));
  const izarInst = track(new THREE.InstancedMesh(geos.cIzarGeo, mats.ihramBaseMat, count));
  const thobeInst = track(new THREE.InstancedMesh(geos.cThobeGeo, mats.clothBaseMat, count));
  const trouserPelvisInst = track(new THREE.InstancedMesh(geos.cTrouserPelvisGeo, mats.clothBaseMat, count));
  const trouserLegLInst = track(new THREE.InstancedMesh(geos.cTrouserTubeGeo, mats.clothBaseMat, count));
  const trouserLegRInst = track(new THREE.InstancedMesh(geos.cTrouserTubeGeo, mats.clothBaseMat, count));
  const abayaInst = track(new THREE.InstancedMesh(geos.cAbayaGeo, mats.clothBaseMat, count));
  const hijabInst = track(new THREE.InstancedMesh(geos.cHijabGeo, mats.clothBaseMat, count));
  const khimarInst = track(new THREE.InstancedMesh(geos.cKhimarGeo, mats.clothBaseMat, count));
  const niqabInst = track(new THREE.InstancedMesh(geos.cNiqabGeo, mats.clothBaseMat, count));
  const hairInst = track(new THREE.InstancedMesh(geos.cHairCapGeo, mats.hairBaseMat, count));
  const shortHairInst = track(new THREE.InstancedMesh(geos.cShortHairGeo, mats.hairBaseMat, count));
  const taqiyahInst = track(new THREE.InstancedMesh(geos.cTaqiyahGeo, mats.clothBaseMat, count));
  const shemaghInst = track(new THREE.InstancedMesh(geos.cShemaghGeo, mats.clothBaseMat, count));
  const agalInst = track(new THREE.InstancedMesh(geos.cAgalGeo, mats.agalMat, count));
  const armLInst = track(new THREE.InstancedMesh(geos.cArmGeo, mats.clothBaseMat, count));
  const armRInst = track(new THREE.InstancedMesh(geos.cArmGeo, mats.clothBaseMat, count));
  const shortSleeveLInst = track(new THREE.InstancedMesh(geos.cUpperSleeveGeo, mats.clothBaseMat, count));
  const shortSleeveRInst = track(new THREE.InstancedMesh(geos.cUpperSleeveGeo, mats.clothBaseMat, count));
  const handLInst = track(new THREE.InstancedMesh(geos.cHandGeo, mats.skinBaseMat, count));
  const handRInst = track(new THREE.InstancedMesh(geos.cHandRGeo, mats.skinBaseMat, count));
  const legLInst = track(new THREE.InstancedMesh(geos.cLegBareGeo, mats.skinBaseMat, count));
  const legRInst = track(new THREE.InstancedMesh(geos.cLegBareGeo, mats.skinBaseMat, count));
  const caneInst = track(new THREE.InstancedMesh(mats.caneGeo, mats.caneMat, count));

  const sandalLInst = isInteriorZone ? null : track(new THREE.InstancedMesh(geos.cSandalGeo, mats.sandalMat, count));
  const sandalRInst = isInteriorZone ? null : track(new THREE.InstancedMesh(geos.cSandalGeo, mats.sandalMat, count));
  const sneakerLInst = isInteriorZone ? null : track(new THREE.InstancedMesh(geos.cSneakerGeo, mats.shoeBaseMat, count));
  const sneakerRInst = isInteriorZone ? null : track(new THREE.InstancedMesh(geos.cSneakerGeo, mats.shoeBaseMat, count));
  const dressShoeLInst = isInteriorZone ? null : track(new THREE.InstancedMesh(geos.cDressShoeGeo, mats.shoeBaseMat, count));
  const dressShoeRInst = isInteriorZone ? null : track(new THREE.InstancedMesh(geos.cDressShoeGeo, mats.shoeBaseMat, count));
  const femaleFlatLInst = isInteriorZone ? null : track(new THREE.InstancedMesh(geos.cFemaleFlatGeo, mats.shoeBaseMat, count));
  const femaleFlatRInst = isInteriorZone ? null : track(new THREE.InstancedMesh(geos.cFemaleFlatGeo, mats.shoeBaseMat, count));
  const cupInst = isInteriorZone ? null : track(new THREE.InstancedMesh(mats.cupGeo, mats.cupMat, count));

  const headLowInst = track(new THREE.InstancedMesh(lowGeos.cHeadGeoLow, mats.skinBaseMat, count));
  const torsoLowInst = track(new THREE.InstancedMesh(lowGeos.cTorsoGeoLow, mats.clothBaseMat, count));
  const izarLowInst = track(new THREE.InstancedMesh(lowGeos.cIzarGeoLow, mats.ihramBaseMat, count));
  const thobeLowInst = track(new THREE.InstancedMesh(lowGeos.cThobeGeoLow, mats.clothBaseMat, count));
  const trouserPelvisLowInst = track(new THREE.InstancedMesh(lowGeos.cTrouserPelvisGeoLow, mats.clothBaseMat, count));
  const abayaLowInst = track(new THREE.InstancedMesh(lowGeos.cAbayaGeoLow, mats.clothBaseMat, count));
  const hijabLowInst = track(new THREE.InstancedMesh(lowGeos.cHijabGeoLow, mats.clothBaseMat, count));
  const khimarLowInst = track(new THREE.InstancedMesh(lowGeos.cKhimarGeoLow, mats.clothBaseMat, count));
  const armLLowInst = track(new THREE.InstancedMesh(lowGeos.cArmGeoLow, mats.clothBaseMat, count));
  const armRLowInst = track(new THREE.InstancedMesh(lowGeos.cArmGeoLow, mats.clothBaseMat, count));
  const handLLowInst = track(new THREE.InstancedMesh(lowGeos.cHandGeoLow, mats.skinBaseMat, count));
  const handRLowInst = track(new THREE.InstancedMesh(lowGeos.cHandGeoLow, mats.skinBaseMat, count));
  const legLLowInst = track(new THREE.InstancedMesh(lowGeos.cLegBareGeoLow, mats.skinBaseMat, count));
  const legRLowInst = track(new THREE.InstancedMesh(lowGeos.cLegBareGeoLow, mats.skinBaseMat, count));

  const shadowInst = isInteriorZone
    ? null
    : track(new THREE.InstancedMesh(geos.cShadowGeo, mats.contactShadowMat, count));
  if (shadowInst) {
    shadowInst.frustumCulled = false;
    shadowInst.castShadow = false;
    shadowInst.receiveShadow = false;
    shadowInst.renderOrder = 1;
    shadowInst.count = 0;
    for (let i = 0; i < count; i++) shadowInst.setMatrixAt(i, _zeroMat);
    shadowInst.instanceMatrix.needsUpdate = true;
    zoneGroup.add(shadowInst);
  }

  const highList: THREE.InstancedMesh[] = [
    headInst,
    faceScleraInst,
    faceInst,
    faceGlintInst,
    faceLipsInst,
    beardInst,
    lightBeardInst,
    mustacheInst,
    torsoInst,
    shirtTorsoInst,
    suitJacketInst,
    izarInst,
    thobeInst,
    trouserPelvisInst,
    trouserLegLInst,
    trouserLegRInst,
    abayaInst,
    hijabInst,
    khimarInst,
    niqabInst,
    hairInst,
    shortHairInst,
    taqiyahInst,
    shemaghInst,
    agalInst,
    armLInst,
    armRInst,
    shortSleeveLInst,
    shortSleeveRInst,
    handLInst,
    handRInst,
    legLInst,
    legRInst,
    caneInst,
  ];
  if (sandalLInst && sandalRInst) highList.push(sandalLInst, sandalRInst);
  if (sneakerLInst && sneakerRInst) highList.push(sneakerLInst, sneakerRInst);
  if (dressShoeLInst && dressShoeRInst) highList.push(dressShoeLInst, dressShoeRInst);
  if (femaleFlatLInst && femaleFlatRInst) highList.push(femaleFlatLInst, femaleFlatRInst);
  if (cupInst) highList.push(cupInst);

  const lowList: THREE.InstancedMesh[] = [
    headLowInst,
    torsoLowInst,
    izarLowInst,
    thobeLowInst,
    trouserPelvisLowInst,
    abayaLowInst,
    hijabLowInst,
    khimarLowInst,
    armLLowInst,
    armRLowInst,
    handLLowInst,
    handRLowInst,
    legLLowInst,
    legRLowInst,
  ];

  highList.forEach((im) => {
    im.frustumCulled = false;
    im.count = 0;
    for (let i = 0; i < count; i++) im.setMatrixAt(i, _zeroMat);
    im.instanceMatrix.needsUpdate = true;
    zoneGroup.add(im);
  });
  lowList.forEach((im) => {
    im.frustumCulled = false;
    im.count = 0;
    for (let i = 0; i < count; i++) im.setMatrixAt(i, _zeroMat);
    im.instanceMatrix.needsUpdate = true;
    zoneGroup.add(im);
  });

  for (let i = 0; i < total; i++) {
    const s = seeds[i];
    _tmpColor.setHex(s.skinHex);
    headInst.setColorAt(i, _tmpColor);
    headLowInst.setColorAt(i, _tmpColor);
    handLInst.setColorAt(i, _tmpColor);
    handRInst.setColorAt(i, _tmpColor);
    legLInst.setColorAt(i, _tmpColor);
    legRInst.setColorAt(i, _tmpColor);
    handLLowInst.setColorAt(i, _tmpColor);
    handRLowInst.setColorAt(i, _tmpColor);

    const usesPantsLow = !s.isFemale && !s.isIhram && s.maleOutfit !== 'thobe';
    const lowLegHex = s.isFemale
      ? (isInteriorZone ? s.skinHex : s.shoeHex)
      : usesPantsLow
        ? s.pantsHex
        : s.skinHex;
    _tmpColor.setHex(lowLegHex);
    legLLowInst.setColorAt(i, _tmpColor);
    legRLowInst.setColorAt(i, _tmpColor);

    const torsoHex = s.isFemale
      ? s.garmentHex
      : s.isIhram
        ? 0xfdfcf9
        : s.maleOutfit === 'formal_suit'
          ? 0xf8fafc
          : s.shirtOrJacketHex;
    _tmpColor.setHex(torsoHex);
    torsoInst.setColorAt(i, _tmpColor);
    torsoLowInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(s.shirtOrJacketHex);
    shirtTorsoInst.setColorAt(i, _tmpColor);
    suitJacketInst.setColorAt(i, _tmpColor);
    shortSleeveLInst.setColorAt(i, _tmpColor);
    shortSleeveRInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(s.pantsHex);
    trouserPelvisInst.setColorAt(i, _tmpColor);
    trouserPelvisLowInst.setColorAt(i, _tmpColor);
    trouserLegLInst.setColorAt(i, _tmpColor);
    trouserLegRInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(s.garmentHex);
    izarInst.setColorAt(i, _tmpColor);
    thobeInst.setColorAt(i, _tmpColor);
    abayaInst.setColorAt(i, _tmpColor);
    izarLowInst.setColorAt(i, _tmpColor);
    thobeLowInst.setColorAt(i, _tmpColor);
    abayaLowInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(s.hijabOrHairHex);
    hijabInst.setColorAt(i, _tmpColor);
    khimarInst.setColorAt(i, _tmpColor);
    hijabLowInst.setColorAt(i, _tmpColor);
    khimarLowInst.setColorAt(i, _tmpColor);
    _tmpColor.setHex(
      s.femaleStyle === 'female_ihram' || s.femaleStyle === 'female_ihram_niqab'
        ? 0xf8fafc
        : s.femaleStyle === 'abaya_niqab'
          ? s.garmentHex
          : s.hijabOrHairHex
    );
    niqabInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(s.hijabOrHairHex);
    hairInst.setColorAt(i, _tmpColor);
    shortHairInst.setColorAt(i, _tmpColor);
    beardInst.setColorAt(i, _tmpColor);
    lightBeardInst.setColorAt(i, _tmpColor);
    mustacheInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(s.taqiyahHex);
    taqiyahInst.setColorAt(i, _tmpColor);
    _tmpColor.setHex(s.shemaghHex);
    shemaghInst.setColorAt(i, _tmpColor);

    if (sneakerLInst && sneakerRInst && dressShoeLInst && dressShoeRInst && femaleFlatLInst && femaleFlatRInst) {
      _tmpColor.setHex(s.shoeHex);
      sneakerLInst.setColorAt(i, _tmpColor);
      sneakerRInst.setColorAt(i, _tmpColor);
      dressShoeLInst.setColorAt(i, _tmpColor);
      dressShoeRInst.setColorAt(i, _tmpColor);
      femaleFlatLInst.setColorAt(i, _tmpColor);
      femaleFlatRInst.setColorAt(i, _tmpColor);
    }

    // Outside Masjid Nabawi: Ihram men cover both shoulders (Rida), unlike Tawaf Idtiba
    const armHex = s.isFemale
      ? s.garmentHex
      : s.isIhram
        ? 0xfdfcf9
        : s.shortSleeves
          ? s.skinHex
          : s.shirtOrJacketHex;
    const lowArmHex = s.isFemale
      ? s.garmentHex
      : s.isIhram
        ? 0xfdfcf9
        : s.shirtOrJacketHex;
    _tmpColor.setHex(armHex);
    armLInst.setColorAt(i, _tmpColor);
    armRInst.setColorAt(i, _tmpColor);
    _tmpColor.setHex(lowArmHex);
    armLLowInst.setColorAt(i, _tmpColor);
    armRLowInst.setColorAt(i, _tmpColor);
  }

  for (const im of [...highList, ...lowList]) {
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }

  const lodState = new Uint8Array(count).fill(2);
  const activeBucket = new Uint8Array(count);
  const shadowActive = new Uint8Array(count);
  const faceActive = new Uint8Array(count);
  const cupActive = new Uint8Array(count);
  const caneActive = new Uint8Array(count);

  let highCount = 0;
  let lowCount = 0;
  let shadowCount = 0;
  let faceCount = 0;
  let cupCount = 0;
  let caneCount = 0;
  let highDirty = false;
  let faceDirty = false;
  let lowDirty = false;
  let shadowDirty = false;

  const totalAgents = total + staticObstaclesRef.length;
  const agentX = new Float32Array(Math.max(1, totalAgents));
  const agentZ = new Float32Array(Math.max(1, totalAgents));
  const agentR = new Float32Array(Math.max(1, totalAgents));
  const walkerMovable = new Uint8Array(count);
  const walkerOffX = new Float32Array(count);
  const walkerOffZ = new Float32Array(count);
  const walkerNomX = new Float32Array(count);
  const walkerNomY = new Float32Array(count);
  const walkerNomZ = new Float32Array(count);
  const walkerNomYaw = new Float32Array(count);
  const walkerSwing = new Float32Array(count);
  const walkerBob = new Float32Array(count);
  const walkerHeadRy = new Float32Array(count);
  const gridHead = new Int32Array(2048);
  const gridNext = new Int32Array(Math.max(1, totalAgents));

  for (let sIdx = 0; sIdx < staticObstaclesRef.length; sIdx++) {
    const sw = staticObstaclesRef[sIdx];
    agentX[total + sIdx] = sw.x;
    agentZ[total + sIdx] = sw.z;
    agentR[total + sIdx] = sw.kind === 'sleep' ? 0.85 : 0.48;
  }

  const pose = {
    hasCustomPose: false,
    leanX: 0,
    headRx: 0,
    headRy: 0,
    armLRx: 0,
    armLRy: 0,
    armLRz: 0.07,
    armRRx: 0,
    armRRy: 0,
    armRRz: -0.07,
    showCup: false,
  };

  let _pIdx = 0;
  let _pWx = 0;
  let _pWy = 0;
  let _pWz = 0;
  let _pYaw = 0;
  let _pCosY = 1;
  let _pSinY = 0;
  let _pScW = 1;
  let _pScH = 1;
  let _pBob = 0;

  const place = (
    inst: THREE.InstancedMesh,
    lx: number,
    ly: number,
    lz: number,
    rx: number,
    ryOffset: number,
    rz: number,
    sx: number,
    sy: number,
    sz: number
  ) => {
    if (sx <= 0.001 || sy <= 0.001 || sz <= 0.001) {
      (inst.instanceMatrix.array as Float32Array).set(_zeroEl, _pIdx * 16);
      return;
    }
    writeFastMatrix(
      inst,
      _pIdx,
      _pWx + (lx * _pCosY + lz * _pSinY) * _pScW,
      _pWy + ly * _pScH + _pBob * _pScH,
      _pWz + (-lx * _pSinY + lz * _pCosY) * _pScW,
      rx,
      ryOffset,
      rz,
      sx * _pScW,
      sy * _pScH,
      sz * _pScW,
      _pYaw,
      _pCosY,
      _pSinY
    );
  };

  const writeWalker = (
    idx: number,
    seed: WalkingCrowdSeed,
    wx: number,
    wy: number,
    wz: number,
    yaw: number,
    swing: number,
    bob: number,
    extraHeadRy: number,
    lodMode: 0 | 1 | 2,
    showFaceDetails: boolean
  ) => {
    const prevLod = lodState[idx];
    const prevBucket = activeBucket[idx];
    if (lodMode === 2) {
      if (prevBucket === 1) {
        clearInstListAt(highList, idx);
        highCount--;
        highDirty = true;
        if (faceActive[idx]) {
          faceActive[idx] = 0;
          faceCount--;
          faceDirty = true;
        }
        if (cupActive[idx]) {
          cupActive[idx] = 0;
          cupCount--;
        }
        if (caneActive[idx]) {
          caneActive[idx] = 0;
          caneCount--;
        }
      } else if (prevBucket === 2) {
        clearInstListAt(lowList, idx);
        lowCount--;
        lowDirty = true;
      }
      if (shadowInst && shadowActive[idx]) {
        (shadowInst.instanceMatrix.array as Float32Array).set(_zeroEl, idx * 16);
        shadowActive[idx] = 0;
        shadowCount--;
        shadowDirty = true;
      }
      activeBucket[idx] = 0;
      lodState[idx] = 2;
      return;
    }

    if (lodMode === 1) {
      if (prevBucket === 1) {
        clearInstListAt(highList, idx);
        highCount--;
        highDirty = true;
        if (faceActive[idx]) {
          faceActive[idx] = 0;
          faceCount--;
          faceDirty = true;
        }
        if (cupActive[idx]) {
          cupActive[idx] = 0;
          cupCount--;
        }
        if (caneActive[idx]) {
          caneActive[idx] = 0;
          caneCount--;
        }
      }
      if (prevBucket !== 2) {
        lowCount++;
        activeBucket[idx] = 2;
      }
      lodState[idx] = 1;
      lowDirty = true;
    } else {
      if (prevBucket === 2) {
        clearInstListAt(lowList, idx);
        lowCount--;
        lowDirty = true;
      }
      if (prevBucket !== 1) {
        highCount++;
        activeBucket[idx] = 1;
      }
      lodState[idx] = 0;
      highDirty = true;
    }

    const scH = seed.heightScale;
    const scW = seed.widthScale;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const leanX = pose.hasCustomPose ? pose.leanX : seed.isElderly ? 0.14 : 0.02;
    const leanZ = leanX * 0.35;

    _pIdx = idx;
    _pWx = wx;
    _pWy = wy;
    _pWz = wz;
    _pYaw = yaw;
    _pCosY = cosY;
    _pSinY = sinY;
    _pScW = scW;
    _pScH = scH;
    _pBob = bob;

    if (shadowInst) {
      writeFastMatrix(shadowInst, idx, wx, wy + 0.015, wz, 0, 0, 0, 0.74 * scW, 1, 0.78 * scW, yaw, cosY, sinY);
      if (!shadowActive[idx]) {
        shadowActive[idx] = 1;
        shadowCount++;
      }
      shadowDirty = true;
    }

    const legSwing = seed.isFemale ? swing * 0.14 : swing;
    const armSwing = seed.isFemale ? swing * 0.35 : swing * 0.72;
    const headZ = leanZ * 1.45 + (seed.isFemale ? 0.01 : 0);
    const hRx = pose.hasCustomPose ? pose.headRx + leanX * 0.3 : leanX * 0.4;
    const hRy = pose.hasCustomPose ? pose.headRy : extraHeadRy;
    const hs = seed.isChild ? 1.18 : 1;
    const usesTrousers =
      !seed.isFemale &&
      !seed.isIhram &&
      (seed.maleOutfit === 'shirt_trousers' ||
        seed.maleOutfit === 'tshirt_jeans' ||
        seed.maleOutfit === 'formal_suit' ||
        seed.maleOutfit === 'tracksuit');

    if (lodMode === 1) {
      place(headLowInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
      if (seed.isFemale) {
        torsoLowInst.setMatrixAt(idx, _zeroMat);
        izarLowInst.setMatrixAt(idx, _zeroMat);
        thobeLowInst.setMatrixAt(idx, _zeroMat);
        trouserPelvisLowInst.setMatrixAt(idx, _zeroMat);
        place(abayaLowInst, 0, 0, 0, 0, 0, 0, 1, 1, 1);
        place(hijabLowInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
        place(khimarLowInst, 0, 1.345, leanZ * 1.15, leanX * 0.45, 0, 0, 1, 1, 1);
      } else {
        place(torsoLowInst, 0, 1.16, leanZ, leanX, 0, 0, 1, 1, 1);
        abayaLowInst.setMatrixAt(idx, _zeroMat);
        hijabLowInst.setMatrixAt(idx, _zeroMat);
        khimarLowInst.setMatrixAt(idx, _zeroMat);
        if (seed.isIhram) {
          place(izarLowInst, 0, 0, 0, 0, 0, 0, 1, 1, 1);
          thobeLowInst.setMatrixAt(idx, _zeroMat);
          trouserPelvisLowInst.setMatrixAt(idx, _zeroMat);
        } else if (usesTrousers) {
          izarLowInst.setMatrixAt(idx, _zeroMat);
          thobeLowInst.setMatrixAt(idx, _zeroMat);
          place(trouserPelvisLowInst, 0, 0, 0, 0, 0, 0, 1, 1, 1);
        } else {
          izarLowInst.setMatrixAt(idx, _zeroMat);
          place(thobeLowInst, 0, 0, 0, 0, 0, 0, 1, 1, 1);
          trouserPelvisLowInst.setMatrixAt(idx, _zeroMat);
        }
      }
      const wArmX = seed.isFemale ? 0.164 : 0.192;
      const wArmY = seed.isFemale ? 1.348 : 1.375;
      if (pose.hasCustomPose) {
        place(armLLowInst, wArmX, wArmY, leanZ, pose.armLRx, pose.armLRy, pose.armLRz, 1, 1, 1);
        place(armRLowInst, -wArmX, wArmY, leanZ, pose.armRRx, pose.armRRy, pose.armRRz, 1, 1, 1);
        place(handLLowInst, wArmX, wArmY, leanZ, pose.armLRx, pose.armLRy, pose.armLRz, 1, 1, 1);
        place(handRLowInst, -wArmX, wArmY, leanZ, pose.armRRx, pose.armRRy, pose.armRRz, 1, 1, 1);
      } else {
        const rightPitch = seed.isElderly ? -0.35 + armSwing * 0.3 : armSwing + leanX * 0.4;
        place(armLLowInst, wArmX, wArmY, leanZ, -armSwing + leanX * 0.4, 0, 0.06, 1, 1, 1);
        place(handLLowInst, wArmX, wArmY, leanZ, -armSwing + leanX * 0.4, 0, 0.06, 1, 1, 1);
        place(armRLowInst, -wArmX, wArmY, leanZ, rightPitch, 0, -0.06, 1, 1, 1);
        place(handRLowInst, -wArmX, wArmY, leanZ, rightPitch, 0, -0.06, 1, 1, 1);
      }
      const legX = seed.isFemale ? 0.072 : 0.092;
      const legS = seed.isFemale ? 0.74 : 1;
      place(legLLowInst, legX, 0.80, 0, legSwing, 0, 0, legS, 1.0, legS);
      place(legRLowInst, -legX, 0.80, 0, -legSwing, 0, 0, legS, 1.0, legS);
      return;
    }

    place(headInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
    if (showFaceDetails) {
      place(faceScleraInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
      place(faceInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
      place(faceGlintInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
      place(faceLipsInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
      if (!faceActive[idx]) {
        faceActive[idx] = 1;
        faceCount++;
      }
      faceDirty = true;
    } else if (faceActive[idx] || prevLod !== 0) {
      faceScleraInst.setMatrixAt(idx, _zeroMat);
      faceInst.setMatrixAt(idx, _zeroMat);
      faceGlintInst.setMatrixAt(idx, _zeroMat);
      faceLipsInst.setMatrixAt(idx, _zeroMat);
      if (faceActive[idx]) {
        faceActive[idx] = 0;
        faceCount--;
      }
      faceDirty = true;
    }

    const usesShirtTorso = !seed.isFemale && seed.maleOutfit === 'shirt_trousers';
    const usesSuitJacket = !seed.isFemale && seed.maleOutfit === 'formal_suit';

    if (seed.isFemale) {
      place(torsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(shirtTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(suitJacketInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    } else if (usesShirtTorso) {
      place(torsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(shirtTorsoInst, 0, 1.16, leanZ, leanX, 0, 0, 1, 1, 1);
      place(suitJacketInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    } else if (usesSuitJacket) {
      place(torsoInst, 0, 1.16, leanZ, leanX, 0, 0, 1, 1, 1);
      place(shirtTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(suitJacketInst, 0, 1.16, leanZ, leanX, 0, 0, 1, 1, 1);
    } else {
      place(torsoInst, 0, 1.16, leanZ, leanX, 0, 0, 1, 1, 1);
      place(shirtTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(suitJacketInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    }

    if (seed.isFemale) {
      place(izarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(thobeInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(trouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      if (!isInteriorZone) {
        place(trouserLegLInst, 0.072, 0.80, 0, legSwing, 0, 0, 0.74, 1.0, 0.74);
        place(trouserLegRInst, -0.072, 0.80, 0, -legSwing, 0, 0, 0.74, 1.0, 0.74);
      } else {
        place(trouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(trouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      }
      place(hairInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(shortHairInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(taqiyahInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(shemaghInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(agalInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(beardInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(lightBeardInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(mustacheInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(abayaInst, 0, 0, 0, 0, 0, 0, 1, 1, 1);
      place(hijabInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
      place(khimarInst, 0, 1.345, leanZ * 1.15, leanX * 0.45, 0, 0, 1, 1, 1);
      const showNiqab =
        (seed.femaleStyle === 'abaya_niqab' || seed.femaleStyle === 'female_ihram_niqab') &&
        !seed.isChild
          ? hs
          : 0;
      place(niqabInst, 0, 1.56, headZ, hRx, hRy, 0, showNiqab, showNiqab, showNiqab);
    } else {
      place(abayaInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(hijabInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(khimarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(niqabInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);

      if (seed.isIhram) {
        place(izarInst, 0, 0, 0, 0, 0, 0, 1, 1, 1);
        place(thobeInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(trouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(trouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(trouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      } else if (usesTrousers) {
        place(izarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(thobeInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(trouserPelvisInst, 0, 0, 0, 0, 0, 0, 1, 1, 1);
        place(trouserLegLInst, 0.092, 0.80, 0, legSwing, 0, 0, 1, 1, 1);
        place(trouserLegRInst, -0.092, 0.80, 0, -legSwing, 0, 0, 1, 1, 1);
      } else {
        place(izarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(thobeInst, 0, 0, 0, 0, 0, 0, 1, 1, 1);
        place(trouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(trouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(trouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      }

      if (seed.maleHeadgear === 'shemagh') {
        place(hairInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(shortHairInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(taqiyahInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(shemaghInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
        place(agalInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
      } else {
        place(shemaghInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(agalInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        if (!seed.isIhram || seed.archetype === 'youth_m' || seed.isChild) {
          place(hairInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          place(shortHairInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
        } else {
          place(hairInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
          place(shortHairInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        }
        place(
          taqiyahInst,
          0,
          1.565,
          headZ,
          hRx,
          hRy,
          0,
          seed.hasTaqiyah ? hs : 0,
          seed.hasTaqiyah ? hs : 0,
          seed.hasTaqiyah ? hs : 0
        );
      }

      const fhFull = seed.facialHair === 'full_beard' ? hs : 0;
      const fhLight = seed.facialHair === 'light_beard' ? hs : 0;
      const fhStache = seed.facialHair === 'mustache' ? hs : 0;
      place(beardInst, 0, 1.56, headZ, hRx, hRy, 0, fhFull, fhFull, fhFull);
      place(lightBeardInst, 0, 1.56, headZ, hRx, hRy, 0, fhLight, fhLight, fhLight);
      place(mustacheInst, 0, 1.56, headZ, hRx, hRy, 0, fhStache, fhStache, fhStache);
    }

    const ss = !seed.isFemale && seed.shortSleeves ? 1 : 0;
    const wArmX = seed.isFemale ? 0.164 : 0.192;
    const wArmY = seed.isFemale ? 1.348 : 1.375;

    if (pose.hasCustomPose) {
      place(armLInst, wArmX, wArmY, leanZ, pose.armLRx, pose.armLRy, pose.armLRz, 1, 1, 1);
      place(armRInst, -wArmX, wArmY, leanZ, pose.armRRx, pose.armRRy, pose.armRRz, 1, 1, 1);
      place(shortSleeveLInst, wArmX, wArmY, leanZ, pose.armLRx, pose.armLRy, pose.armLRz, ss, ss, ss);
      place(shortSleeveRInst, -wArmX, wArmY, leanZ, pose.armRRx, pose.armRRy, pose.armRRz, ss, ss, ss);
      place(handLInst, wArmX, wArmY, leanZ, pose.armLRx, pose.armLRy, pose.armLRz, 1, 1, 1);
      place(handRInst, -wArmX, wArmY, leanZ, pose.armRRx, pose.armRRy, pose.armRRz, 1, 1, 1);
      place(caneInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      if (caneActive[idx]) {
        caneActive[idx] = 0;
        caneCount--;
      }
      if (cupInst) {
        if (pose.showCup) {
          const rx = pose.armRRx;
          const ry = pose.armRRy;
          const yHandArm = -0.45 * Math.cos(rx) - 0.055 * Math.sin(rx);
          const zHandArm = -0.45 * Math.sin(rx) + 0.055 * Math.cos(rx);
          const lxCup = -wArmX + zHandArm * Math.sin(ry);
          const lyCup = wArmY + yHandArm + 0.02;
          const lzCup = leanZ + zHandArm * Math.cos(ry);
          place(cupInst, lxCup, lyCup, lzCup, 0.08, 0, 0, 1, 1, 1);
          if (!cupActive[idx]) {
            cupActive[idx] = 1;
            cupCount++;
          }
        } else {
          place(cupInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          if (cupActive[idx]) {
            cupActive[idx] = 0;
            cupCount--;
          }
        }
      }
    } else {
      place(armLInst, wArmX, wArmY, leanZ, -armSwing + leanX * 0.4, 0, 0.06, 1, 1, 1);
      place(shortSleeveLInst, wArmX, wArmY, leanZ, -armSwing + leanX * 0.4, 0, 0.06, ss, ss, ss);
      place(handLInst, wArmX, wArmY, leanZ, -armSwing + leanX * 0.4, 0, 0.06, 1, 1, 1);
      if (seed.isElderly) {
        place(armRInst, -wArmX, wArmY, leanZ, -0.35 + armSwing * 0.3, 0, -0.06, 1, 1, 1);
        place(shortSleeveRInst, -wArmX, wArmY, leanZ, -0.35 + armSwing * 0.3, 0, -0.06, ss, ss, ss);
        place(handRInst, -wArmX, wArmY, leanZ, -0.35 + armSwing * 0.3, 0, -0.06, 1, 1, 1);
        place(caneInst, -0.23, 0.43, 0.19 + armSwing * 0.08, 0.08, 0, 0, 1, 1, 1);
        if (!caneActive[idx]) {
          caneActive[idx] = 1;
          caneCount++;
        }
      } else {
        place(armRInst, -wArmX, wArmY, leanZ, armSwing + leanX * 0.4, 0, -0.06, 1, 1, 1);
        place(shortSleeveRInst, -wArmX, wArmY, leanZ, armSwing + leanX * 0.4, 0, -0.06, ss, ss, ss);
        place(handRInst, -wArmX, wArmY, leanZ, armSwing + leanX * 0.4, 0, -0.06, 1, 1, 1);
        place(caneInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        if (caneActive[idx]) {
          caneActive[idx] = 0;
          caneCount--;
        }
      }
      if (cupInst) {
        place(cupInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        if (cupActive[idx]) {
          cupActive[idx] = 0;
          cupCount--;
        }
      }
    }

    // Strict Footwear Rule:
    // Interior = 100% Barefoot; Exterior = 100% Wearing Shoes or Sandals
    if (isInteriorZone) {
      if (seed.isFemale) {
        place(legLInst, 0.072, 0.80, 0, legSwing, 0, 0, 0.74, 1.0, 0.74);
        place(legRInst, -0.072, 0.80, 0, -legSwing, 0, 0, 0.74, 1.0, 0.74);
      } else if (usesTrousers) {
        // Show bare feet peeking out of trouser legs inside mosque
        place(legLInst, 0.092, 0.80, 0, legSwing, 0, 0, 0.92, 1.0, 0.92);
        place(legRInst, -0.092, 0.80, 0, -legSwing, 0, 0, 0.92, 1.0, 0.92);
      } else {
        place(legLInst, 0.092, 0.80, 0, legSwing, 0, 0, 1, 1.0, 1);
        place(legRInst, -0.092, 0.80, 0, -legSwing, 0, 0, 1, 1.0, 1);
      }
    } else {
      if (seed.isFemale || usesTrousers) {
        place(legLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(legRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      } else {
        place(legLInst, 0.092, 0.80, 0, legSwing, 0, 0, 1, 1.0, 1);
        place(legRInst, -0.092, 0.80, 0, -legSwing, 0, 0, 1, 1.0, 1);
      }
      const sandalS = seed.outdoorFootwear === 'sandal' ? 1 : 0;
      const sneakerS = seed.outdoorFootwear === 'sneaker' ? 1 : 0;
      const dressS = seed.outdoorFootwear === 'dress_shoe' ? 1 : 0;
      const flatS = seed.outdoorFootwear === 'female_flat' ? 0.92 : 0;
      if (sandalLInst && sandalRInst) {
        place(sandalLInst, 0.092, 0.80, 0, legSwing, 0, 0, sandalS, sandalS, sandalS);
        place(sandalRInst, -0.092, 0.80, 0, -legSwing, 0, 0, sandalS, sandalS, sandalS);
      }
      if (sneakerLInst && sneakerRInst) {
        place(sneakerLInst, 0.092, 0.80, 0, legSwing, 0, 0, sneakerS, sneakerS, sneakerS);
        place(sneakerRInst, -0.092, 0.80, 0, -legSwing, 0, 0, sneakerS, sneakerS, sneakerS);
      }
      if (dressShoeLInst && dressShoeRInst) {
        place(dressShoeLInst, 0.092, 0.80, 0, legSwing, 0, 0, dressS, dressS, dressS);
        place(dressShoeRInst, -0.092, 0.80, 0, -legSwing, 0, 0, dressS, dressS, dressS);
      }
      if (femaleFlatLInst && femaleFlatRInst) {
        place(femaleFlatLInst, 0.072, 0.80, 0, legSwing, 0, 0, flatS, flatS, flatS);
        place(femaleFlatRInst, -0.072, 0.80, 0, -legSwing, 0, 0, flatS, flatS, flatS);
      }
    }
  };

  const flush = () => {
    const highEnd = highDirty ? findLastActiveIndexPlus1(activeBucket, 1, highCount) : -1;
    const faceEnd = faceDirty ? findLastActiveIndexPlus1(faceActive, 1, faceCount) : -1;
    const cupEnd = highDirty ? findLastActiveIndexPlus1(cupActive, 1, cupCount) : -1;
    const caneEnd = highDirty ? findLastActiveIndexPlus1(caneActive, 1, caneCount) : -1;
    const lowEnd = lowDirty ? findLastActiveIndexPlus1(activeBucket, 2, lowCount) : -1;
    const shadowEnd = shadowDirty ? findLastActiveIndexPlus1(shadowActive, 1, shadowCount) : -1;

    if (highDirty || faceDirty) {
      const hasHigh = highCount > 0;
      const hasFace = faceCount > 0;
      const hasCup = cupCount > 0;
      const hasCane = caneCount > 0;
      for (let k = 0; k < highList.length; k++) {
        const im = highList[k];
        if (
          im === faceScleraInst ||
          im === faceInst ||
          im === faceGlintInst ||
          im === faceLipsInst
        ) {
          if (faceDirty) {
            im.visible = hasFace;
            im.count = Math.max(0, faceEnd);
            im.instanceMatrix.needsUpdate = true;
          }
        } else if (cupInst && im === cupInst) {
          if (highDirty) {
            im.visible = hasCup;
            im.count = Math.max(0, cupEnd);
            im.instanceMatrix.needsUpdate = true;
          }
        } else if (im === caneInst) {
          if (highDirty) {
            im.visible = hasCane;
            im.count = Math.max(0, caneEnd);
            im.instanceMatrix.needsUpdate = true;
          }
        } else if (highDirty) {
          im.visible = hasHigh;
          im.count = Math.max(0, highEnd);
          im.instanceMatrix.needsUpdate = true;
        }
      }
    }
    if (lowDirty) {
      const hasLow = lowCount > 0;
      for (let k = 0; k < lowList.length; k++) {
        const im = lowList[k];
        im.visible = hasLow;
        im.count = Math.max(0, lowEnd);
        im.instanceMatrix.needsUpdate = true;
      }
    }
    if (shadowInst && shadowDirty) {
      shadowInst.visible = shadowCount > 0;
      shadowInst.count = Math.max(0, shadowEnd);
      shadowInst.instanceMatrix.needsUpdate = true;
    }

    highDirty = false;
    faceDirty = false;
    lowDirty = false;
    shadowDirty = false;
  };

  const update = (
    simTime: number,
    isMoving: boolean,
    frameCount: number,
    camX: number,
    camY: number,
    camZ: number,
    frustum: THREE.Frustum | null,
    getGroundY: (x: number, z: number) => number,
    resolveObstacles: (pos: THREE.Vector3, r: number) => void
  ) => {
    if (total === 0) return;

    for (let i = 0; i < total; i++) {
      const seed = seeds[i];
      if (seed.arena === 'zamzam_drinker') {
        walkerMovable[i] = 0;
        const px = seed.baseX;
        const pz = seed.baseZ;
        const py = seed.baseY;
        let lod: 0 | 1 | 2 = 0;
        let showFace = false;
        const dx = px - camX;
        const dy = py - camY;
        const dz = pz - camZ;
        const horizSq = dx * dx + dz * dz;
        const dist3Sq = horizSq + dy * dy;
        if (horizSq > ACTIVE_CULL_HORIZ_SQ || dist3Sq > ACTIVE_CULL_3D_SQ) {
          lod = 2;
        } else if (frustum) {
          _frustumSphere.center.set(px, py + 0.9, pz);
          if (!frustum.intersectsSphere(_frustumSphere)) lod = 2;
        }
        if (lod !== 2) {
          if (dist3Sq >= LOD_MID_DIST_SQ) {
            lod = 1;
          } else {
            showFace = dist3Sq < FACE_DETAIL_DIST_SQ;
          }
        }
        agentX[i] = px;
        agentZ[i] = pz;
        agentR[i] = 0.45;

        if (lod === 2) {
          if (lodState[i] !== 2) writeWalker(i, seed, px, py, pz, seed.baseYaw, 0, 0, 0, 2, false);
          continue;
        }
        if (lod === 0 || lodState[i] !== lod || (lod === 1 && (i + frameCount) % 2 === 0)) {
          const cycle = (simTime * 0.24 + seed.phase) % 1;
          pose.hasCustomPose = true;
          pose.showCup = true;
          if (cycle < 0.28) {
            const u = Math.sin((cycle / 0.28) * Math.PI);
            pose.leanX = 0.04 + u * 0.14;
            pose.headRx = 0.18 * u;
            pose.headRy = 0;
            pose.armRRx = -0.78 - u * 0.34;
            pose.armRRy = 0.06;
            pose.armRRz = -0.06;
            pose.armLRx = -0.22;
            pose.armLRy = 0;
            pose.armLRz = 0.08;
          } else if (cycle < 0.64) {
            const u = Math.sin(((cycle - 0.28) / 0.36) * Math.PI);
            pose.leanX = -0.04 * u;
            pose.headRx = -0.24 * u;
            pose.headRy = 0;
            pose.armRRx = -0.82 - u * 1.06;
            pose.armRRy = 0.28 * u;
            pose.armRRz = 0.06 * u;
            pose.armLRx = -0.35 - u * 0.25;
            pose.armLRy = -0.1;
            pose.armLRz = 0.10;
          } else {
            pose.leanX = 0.02;
            pose.headRx = 0;
            pose.headRy = Math.sin(simTime * 1.2 + seed.strideOffset) * 0.12;
            pose.armRRx = -0.68;
            pose.armRRy = 0.05;
            pose.armRRz = -0.07;
            pose.armLRx = -0.18;
            pose.armLRy = 0;
            pose.armLRz = 0.08;
          }
          const footShift = isMoving ? Math.sin(simTime * 2.1 + seed.strideOffset) * 0.06 : 0;
          const bob = isMoving ? Math.abs(Math.cos(simTime * 2.1 + seed.strideOffset)) * 0.015 : 0;
          writeWalker(i, seed, px, py, pz, seed.baseYaw, footShift, bob, 0, lod, showFace);
        }
        continue;
      }

      if (seed.waypoints && seed.waypointDists && seed.totalPathDist) {
        const u = (simTime * seed.speed + seed.phase) % 1;
        sampleWaypointLoop(seed.waypoints, seed.waypointDists, seed.totalPathDist, u, _crowdPos);
        sampleWaypointLoop(seed.waypoints, seed.waypointDists, seed.totalPathDist, (u + 0.014) % 1, _crowdNext);
        const dirDx = _crowdNext.x - _crowdPos.x;
        const dirDz = _crowdNext.z - _crowdPos.z;
        const dirLen = Math.hypot(dirDx, dirDz) || 1;
        if (seed.laneSpread !== 0) {
          const rightX = -dirDz / dirLen;
          const rightZ = dirDx / dirLen;
          _crowdPos.x += rightX * seed.laneSpread;
          _crowdPos.z += rightZ * seed.laneSpread;
          _crowdNext.x += rightX * seed.laneSpread;
          _crowdNext.z += rightZ * seed.laneSpread;
        }
        resolveObstacles(_crowdPos, 0.54);
        const yaw = Math.atan2(_crowdNext.x - _crowdPos.x, _crowdNext.z - _crowdPos.z);

        // Reverent gaze turn toward Sacred Chamber when walking past Al-Muwajahah al-Sharifah
        let gazeHeadRy = 0;
        if (
          isInteriorZone &&
          _crowdPos.x >= 26.5 &&
          _crowdPos.x <= 45.5 &&
          _crowdPos.z >= 52.2 &&
          _crowdPos.z <= 57.6
        ) {
          const toHujrahYaw = Math.atan2(36.0 - _crowdPos.x, 51.6 - _crowdPos.z);
          let rel = toHujrahYaw - yaw;
          while (rel > Math.PI) rel -= Math.PI * 2;
          while (rel < -Math.PI) rel += Math.PI * 2;
          gazeHeadRy = THREE.MathUtils.clamp(rel * 0.42, -0.52, 0.52);
        }

        const freq = seed.isElderly ? 4.2 : 5.2;
        const swingAmp = seed.isElderly ? 0.22 : 0.31;
        walkerMovable[i] = 1;
        walkerNomX[i] = _crowdPos.x;
        walkerNomY[i] = getGroundY(_crowdPos.x, _crowdPos.z);
        walkerNomZ[i] = _crowdPos.z;
        walkerNomYaw[i] = yaw;
        walkerSwing[i] = isMoving ? Math.sin(simTime * freq + seed.strideOffset) * swingAmp : 0;
        walkerBob[i] = isMoving ? Math.abs(Math.cos(simTime * freq + seed.strideOffset)) * 0.04 : 0;
        walkerHeadRy[i] = gazeHeadRy;

        agentX[i] = walkerNomX[i] + walkerOffX[i] * 0.85;
        agentZ[i] = walkerNomZ[i] + walkerOffZ[i] * 0.85;
        agentR[i] = seed.isChild ? 0.35 : 0.48;
      }
    }

    // Spatial-hash anti-overlap separation among movable walkers + static people in active zone
    gridHead.fill(-1);
    for (let k = 0; k < totalAgents; k++) {
      const cx = Math.floor(agentX[k] / CROWD_GRID_CELL);
      const cz = Math.floor(agentZ[k] / CROWD_GRID_CELL);
      const bucket = ((cx * 73856093) ^ (cz * 19349663)) & 2047;
      gridNext[k] = gridHead[bucket];
      gridHead[bucket] = k;
    }

    for (let i = 0; i < total; i++) {
      if (walkerMovable[i] === 0) continue;
      let x = agentX[i];
      let z = agentZ[i];
      const dxC = x - camX;
      const dzC = z - camZ;
      if (dxC * dxC + dzC * dzC <= ACTIVE_CULL_HORIZ_SQ + 225) {
        const ri = agentR[i];
        const cx = Math.floor(x / CROWD_GRID_CELL);
        const cz = Math.floor(z / CROWD_GRID_CELL);
        for (let ox = -1; ox <= 1; ox++) {
          for (let oz = -1; oz <= 1; oz++) {
            const bucket = (((cx + ox) * 73856093) ^ ((cz + oz) * 19349663)) & 2047;
            let j = gridHead[bucket];
            while (j >= 0) {
              if (j !== i) {
                const dx = x - agentX[j];
                const dz = z - agentZ[j];
                const minSep = ri + agentR[j] + 0.08;
                if (Math.abs(dx) < minSep && Math.abs(dz) < minSep) {
                  const dSq = dx * dx + dz * dz;
                  if (dSq < minSep * minSep) {
                    const dist = Math.sqrt(dSq);
                    let ux = 1;
                    let uz = 0;
                    if (dist > 1e-4) {
                      ux = dx / dist;
                      uz = dz / dist;
                    } else {
                      const angFallback = (i * 1.618) % (Math.PI * 2);
                      ux = Math.cos(angFallback);
                      uz = Math.sin(angFallback);
                    }
                    const otherMovable = j < total && walkerMovable[j] === 1;
                    const push = (minSep - dist) * (otherMovable ? 0.5 : 0.9);
                    x += ux * push;
                    z += uz * push;
                  }
                }
              }
              j = gridNext[j];
            }
          }
        }
        _sepPos.set(x, 0, z);
        resolveObstacles(_sepPos, 0.54);
        x = _sepPos.x;
        z = _sepPos.z;
      }

      walkerOffX[i] = THREE.MathUtils.clamp(x - walkerNomX[i], -2.2, 2.2);
      walkerOffZ[i] = THREE.MathUtils.clamp(z - walkerNomZ[i], -2.2, 2.2);
      const py = getGroundY(x, z);

      let lod: 0 | 1 | 2 = 0;
      let showFace = false;
      const dx = x - camX;
      const dy = py - camY;
      const dz = z - camZ;
      const horizSq = dx * dx + dz * dz;
      const dist3Sq = horizSq + dy * dy;
      const cullHorizSq = isInteriorZone ? INT_ACTIVE_CULL_HORIZ_SQ : ACTIVE_CULL_HORIZ_SQ;
      const cull3dSq = isInteriorZone ? INT_ACTIVE_CULL_3D_SQ : ACTIVE_CULL_3D_SQ;
      if (horizSq > cullHorizSq || dist3Sq > cull3dSq) {
        lod = 2;
      } else if (frustum) {
        _frustumSphere.center.set(x, py + 0.9, z);
        if (!frustum.intersectsSphere(_frustumSphere)) lod = 2;
      }
      if (lod !== 2) {
        if (dist3Sq >= LOD_MID_DIST_SQ) {
          lod = 1;
        } else {
          showFace = dist3Sq < FACE_DETAIL_DIST_SQ;
        }
      }

      if (lod === 2) {
        if (lodState[i] !== 2) {
          pose.hasCustomPose = false;
          pose.showCup = false;
          writeWalker(i, seeds[i], x, py, z, walkerNomYaw[i], 0, 0, 0, 2, false);
        }
        continue;
      }

      if (lod === 0 || lodState[i] !== lod || (lod === 1 && (i + frameCount) % 2 === 0)) {
        pose.hasCustomPose = false;
        pose.showCup = false;
        writeWalker(
          i,
          seeds[i],
          x,
          py,
          z,
          walkerNomYaw[i],
          walkerSwing[i],
          walkerBob[i],
          walkerHeadRy[i],
          lod,
          showFace
        );
      }
    }

    flush();
  };

  return { update };
}

function initZoneSeatedPool(
  seeds: NabawiSeatSeed[],
  zoneGroup: THREE.Group,
  isInteriorZone: boolean,
  geos: CrowdCharacterGeometries,
  lowGeos: LowDetailCrowdCharacterGeometries,
  mats: CrowdSharedMaterials,
  track: <T extends { dispose: () => void }>(item: T) => T
): ZoneSeatedPool {
  const total = seeds.length;
  const count = Math.max(1, total);

  const headInst = track(new THREE.InstancedMesh(geos.cHeadGeo, mats.skinBaseMat, count));
  const faceScleraInst = track(new THREE.InstancedMesh(geos.cFaceScleraGeo, mats.faceScleraMat, count));
  const faceInst = track(new THREE.InstancedMesh(geos.cFaceDetailGeo, mats.faceFeatureMat, count));
  const faceGlintInst = track(new THREE.InstancedMesh(geos.cFaceGlintGeo, mats.faceGlintMat, count));
  const faceLipsInst = track(new THREE.InstancedMesh(geos.cFaceLipsGeo, mats.faceLipMat, count));
  const beardInst = track(new THREE.InstancedMesh(geos.cMaleBeardGeo, mats.hairBaseMat, count));
  const lightBeardInst = track(new THREE.InstancedMesh(geos.cLightBeardGeo, mats.hairBaseMat, count));
  const mustacheInst = track(new THREE.InstancedMesh(geos.cMustacheGeo, mats.hairBaseMat, count));
  const torsoInst = track(new THREE.InstancedMesh(geos.cTorsoGeo, mats.clothBaseMat, count));
  const shirtTorsoInst = track(new THREE.InstancedMesh(geos.cShirtTorsoGeo, mats.clothBaseMat, count));
  const suitJacketInst = track(new THREE.InstancedMesh(geos.cSuitJacketGeo, mats.clothBaseMat, count));
  const izarInst = track(new THREE.InstancedMesh(geos.cIzarGeo, mats.ihramBaseMat, count));
  const thobeInst = track(new THREE.InstancedMesh(geos.cThobeGeo, mats.clothBaseMat, count));
  const thobeLowerInst = track(new THREE.InstancedMesh(geos.cThobeLowerGeo, mats.clothBaseMat, count));
  const trouserPelvisInst = track(new THREE.InstancedMesh(geos.cTrouserPelvisGeo, mats.clothBaseMat, count));
  const trouserLegLInst = track(new THREE.InstancedMesh(geos.cTrouserTubeGeo, mats.clothBaseMat, count));
  const trouserLegRInst = track(new THREE.InstancedMesh(geos.cTrouserTubeGeo, mats.clothBaseMat, count));
  const abayaInst = track(new THREE.InstancedMesh(geos.cAbayaGeo, mats.clothBaseMat, count));
  const abayaLowerInst = track(new THREE.InstancedMesh(geos.cAbayaLowerGeo, mats.clothBaseMat, count));
  const lowerInst = track(new THREE.InstancedMesh(geos.cSeatedLowerGeo, mats.clothBaseMat, count));
  const hijabInst = track(new THREE.InstancedMesh(geos.cHijabGeo, mats.clothBaseMat, count));
  const khimarInst = track(new THREE.InstancedMesh(geos.cKhimarGeo, mats.clothBaseMat, count));
  const niqabInst = track(new THREE.InstancedMesh(geos.cNiqabGeo, mats.clothBaseMat, count));
  const hairInst = track(new THREE.InstancedMesh(geos.cHairCapGeo, mats.hairBaseMat, count));
  const taqiyahInst = track(new THREE.InstancedMesh(geos.cTaqiyahGeo, mats.clothBaseMat, count));
  const shemaghInst = track(new THREE.InstancedMesh(geos.cShemaghGeo, mats.clothBaseMat, count));
  const agalInst = track(new THREE.InstancedMesh(geos.cAgalGeo, mats.agalMat, count));
  const armLInst = track(new THREE.InstancedMesh(geos.cArmGeo, mats.clothBaseMat, count));
  const armRInst = track(new THREE.InstancedMesh(geos.cArmGeo, mats.clothBaseMat, count));
  const shortSleeveLInst = track(new THREE.InstancedMesh(geos.cUpperSleeveGeo, mats.clothBaseMat, count));
  const shortSleeveRInst = track(new THREE.InstancedMesh(geos.cUpperSleeveGeo, mats.clothBaseMat, count));
  const handLInst = track(new THREE.InstancedMesh(geos.cHandGeo, mats.skinBaseMat, count));
  const handRInst = track(new THREE.InstancedMesh(geos.cHandRGeo, mats.skinBaseMat, count));
  const legLInst = track(new THREE.InstancedMesh(geos.cLegBareGeo, mats.skinBaseMat, count));
  const legRInst = track(new THREE.InstancedMesh(geos.cLegBareGeo, mats.skinBaseMat, count));

  // Interior gets Mushaf + Rehal meshes; Exterior gets seated Shoes/Sandals beside seated ankles (100% Shod!)
  const mushafCoverInst = isInteriorZone ? track(new THREE.InstancedMesh(mats.mushafCoverGeo, mats.clothBaseMat, count)) : null;
  const mushafPagesInst = isInteriorZone ? track(new THREE.InstancedMesh(mats.mushafPagesGeo, mats.mushafPagesMat, count)) : null;
  const rehalInst = isInteriorZone ? track(new THREE.InstancedMesh(mats.rehalGeo, mats.caneMat, count)) : null;

  const seatSandalLInst = isInteriorZone ? null : track(new THREE.InstancedMesh(geos.cSandalGeo, mats.sandalMat, count));
  const seatSandalRInst = isInteriorZone ? null : track(new THREE.InstancedMesh(geos.cSandalGeo, mats.sandalMat, count));
  const seatSneakerLInst = isInteriorZone ? null : track(new THREE.InstancedMesh(geos.cSneakerGeo, mats.shoeBaseMat, count));
  const seatSneakerRInst = isInteriorZone ? null : track(new THREE.InstancedMesh(geos.cSneakerGeo, mats.shoeBaseMat, count));
  const seatDressShoeLInst = isInteriorZone ? null : track(new THREE.InstancedMesh(geos.cDressShoeGeo, mats.shoeBaseMat, count));
  const seatDressShoeRInst = isInteriorZone ? null : track(new THREE.InstancedMesh(geos.cDressShoeGeo, mats.shoeBaseMat, count));
  const seatFlatLInst = isInteriorZone ? null : track(new THREE.InstancedMesh(geos.cFemaleFlatGeo, mats.shoeBaseMat, count));
  const seatFlatRInst = isInteriorZone ? null : track(new THREE.InstancedMesh(geos.cFemaleFlatGeo, mats.shoeBaseMat, count));

  const headLowInst = track(new THREE.InstancedMesh(lowGeos.cHeadGeoLow, mats.skinBaseMat, count));
  const torsoLowInst = track(new THREE.InstancedMesh(lowGeos.cTorsoGeoLow, mats.clothBaseMat, count));
  const izarLowInst = track(new THREE.InstancedMesh(lowGeos.cIzarGeoLow, mats.ihramBaseMat, count));
  const thobeLowInst = track(new THREE.InstancedMesh(lowGeos.cThobeGeoLow, mats.clothBaseMat, count));
  const thobeLowerLowInst = track(new THREE.InstancedMesh(lowGeos.cThobeLowerGeoLow, mats.clothBaseMat, count));
  const trouserPelvisLowInst = track(new THREE.InstancedMesh(lowGeos.cTrouserPelvisGeoLow, mats.clothBaseMat, count));
  const abayaLowInst = track(new THREE.InstancedMesh(lowGeos.cAbayaGeoLow, mats.clothBaseMat, count));
  const abayaLowerLowInst = track(new THREE.InstancedMesh(lowGeos.cAbayaLowerGeoLow, mats.clothBaseMat, count));
  const lowerLowInst = track(new THREE.InstancedMesh(lowGeos.cSeatedLowerGeoLow, mats.clothBaseMat, count));
  const hijabLowInst = track(new THREE.InstancedMesh(lowGeos.cHijabGeoLow, mats.clothBaseMat, count));
  const khimarLowInst = track(new THREE.InstancedMesh(lowGeos.cKhimarGeoLow, mats.clothBaseMat, count));
  const armLLowInst = track(new THREE.InstancedMesh(lowGeos.cArmGeoLow, mats.clothBaseMat, count));
  const armRLowInst = track(new THREE.InstancedMesh(lowGeos.cArmGeoLow, mats.clothBaseMat, count));
  const handLLowInst = track(new THREE.InstancedMesh(lowGeos.cHandGeoLow, mats.skinBaseMat, count));
  const handRLowInst = track(new THREE.InstancedMesh(lowGeos.cHandGeoLow, mats.skinBaseMat, count));
  const legLLowInst = track(new THREE.InstancedMesh(lowGeos.cLegBareGeoLow, mats.skinBaseMat, count));
  const legRLowInst = track(new THREE.InstancedMesh(lowGeos.cLegBareGeoLow, mats.skinBaseMat, count));

  const shadowInst = isInteriorZone
    ? null
    : track(new THREE.InstancedMesh(geos.cShadowGeo, mats.contactShadowMat, count));
  if (shadowInst) {
    shadowInst.frustumCulled = false;
    shadowInst.castShadow = false;
    shadowInst.receiveShadow = false;
    shadowInst.renderOrder = 1;
    shadowInst.count = 0;
    for (let i = 0; i < count; i++) shadowInst.setMatrixAt(i, _zeroMat);
    shadowInst.instanceMatrix.needsUpdate = true;
    zoneGroup.add(shadowInst);
  }

  const highList: THREE.InstancedMesh[] = [
    headInst,
    faceScleraInst,
    faceInst,
    faceGlintInst,
    faceLipsInst,
    beardInst,
    lightBeardInst,
    mustacheInst,
    torsoInst,
    shirtTorsoInst,
    suitJacketInst,
    izarInst,
    thobeInst,
    thobeLowerInst,
    trouserPelvisInst,
    trouserLegLInst,
    trouserLegRInst,
    abayaInst,
    abayaLowerInst,
    lowerInst,
    hijabInst,
    khimarInst,
    niqabInst,
    hairInst,
    taqiyahInst,
    shemaghInst,
    agalInst,
    armLInst,
    armRInst,
    shortSleeveLInst,
    shortSleeveRInst,
    handLInst,
    handRInst,
    legLInst,
    legRInst,
  ];
  if (mushafCoverInst && mushafPagesInst && rehalInst) {
    highList.push(mushafCoverInst, mushafPagesInst, rehalInst);
  }
  if (seatSandalLInst && seatSandalRInst) highList.push(seatSandalLInst, seatSandalRInst);
  if (seatSneakerLInst && seatSneakerRInst) highList.push(seatSneakerLInst, seatSneakerRInst);
  if (seatDressShoeLInst && seatDressShoeRInst) highList.push(seatDressShoeLInst, seatDressShoeRInst);
  if (seatFlatLInst && seatFlatRInst) highList.push(seatFlatLInst, seatFlatRInst);

  const lowList: THREE.InstancedMesh[] = [
    headLowInst,
    torsoLowInst,
    izarLowInst,
    thobeLowInst,
    thobeLowerLowInst,
    trouserPelvisLowInst,
    abayaLowInst,
    abayaLowerLowInst,
    lowerLowInst,
    hijabLowInst,
    khimarLowInst,
    armLLowInst,
    armRLowInst,
    handLLowInst,
    handRLowInst,
    legLLowInst,
    legRLowInst,
  ];

  highList.forEach((im) => {
    im.frustumCulled = false;
    im.count = 0;
    for (let i = 0; i < count; i++) im.setMatrixAt(i, _zeroMat);
    im.instanceMatrix.needsUpdate = true;
    zoneGroup.add(im);
  });
  lowList.forEach((im) => {
    im.frustumCulled = false;
    im.count = 0;
    for (let i = 0; i < count; i++) im.setMatrixAt(i, _zeroMat);
    im.instanceMatrix.needsUpdate = true;
    zoneGroup.add(im);
  });

  for (let i = 0; i < total; i++) {
    const s = seeds[i];
    _tmpColor.setHex(s.skinHex);
    headInst.setColorAt(i, _tmpColor);
    headLowInst.setColorAt(i, _tmpColor);
    handLInst.setColorAt(i, _tmpColor);
    handRInst.setColorAt(i, _tmpColor);
    legLInst.setColorAt(i, _tmpColor);
    legRInst.setColorAt(i, _tmpColor);
    handLLowInst.setColorAt(i, _tmpColor);
    handRLowInst.setColorAt(i, _tmpColor);

    const usesPants = !s.isFemale && !s.isIhram && s.maleOutfit !== 'thobe';
    _tmpColor.setHex(usesPants ? s.pantsHex : s.skinHex);
    legLLowInst.setColorAt(i, _tmpColor);
    legRLowInst.setColorAt(i, _tmpColor);

    const armHex = s.isFemale
      ? s.garmentHex
      : s.isIhram
        ? 0xfdfcf9
        : s.shortSleeves
          ? s.skinHex
          : s.shirtOrJacketHex;
    _tmpColor.setHex(armHex);
    armLInst.setColorAt(i, _tmpColor);
    armRInst.setColorAt(i, _tmpColor);
    armLLowInst.setColorAt(i, _tmpColor);
    armRLowInst.setColorAt(i, _tmpColor);

    const torsoHex = s.isFemale
      ? s.garmentHex
      : s.isIhram
        ? 0xfdfcf9
        : s.maleOutfit === 'formal_suit'
          ? 0xf8fafc
          : s.shirtOrJacketHex;
    _tmpColor.setHex(torsoHex);
    torsoInst.setColorAt(i, _tmpColor);
    torsoLowInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(s.shirtOrJacketHex);
    shirtTorsoInst.setColorAt(i, _tmpColor);
    suitJacketInst.setColorAt(i, _tmpColor);
    shortSleeveLInst.setColorAt(i, _tmpColor);
    shortSleeveRInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(s.pantsHex);
    trouserPelvisInst.setColorAt(i, _tmpColor);
    trouserLegLInst.setColorAt(i, _tmpColor);
    trouserLegRInst.setColorAt(i, _tmpColor);
    trouserPelvisLowInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(s.garmentHex);
    izarInst.setColorAt(i, _tmpColor);
    thobeInst.setColorAt(i, _tmpColor);
    thobeLowerInst.setColorAt(i, _tmpColor);
    abayaInst.setColorAt(i, _tmpColor);
    abayaLowerInst.setColorAt(i, _tmpColor);
    izarLowInst.setColorAt(i, _tmpColor);
    thobeLowInst.setColorAt(i, _tmpColor);
    thobeLowerLowInst.setColorAt(i, _tmpColor);
    abayaLowInst.setColorAt(i, _tmpColor);
    abayaLowerLowInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(usesPants ? s.pantsHex : s.garmentHex);
    lowerInst.setColorAt(i, _tmpColor);
    lowerLowInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(s.hijabOrHairHex);
    hijabInst.setColorAt(i, _tmpColor);
    khimarInst.setColorAt(i, _tmpColor);
    hijabLowInst.setColorAt(i, _tmpColor);
    khimarLowInst.setColorAt(i, _tmpColor);
    _tmpColor.setHex(
      s.femaleStyle === 'female_ihram' || s.femaleStyle === 'female_ihram_niqab'
        ? 0xf8fafc
        : s.femaleStyle === 'abaya_niqab'
          ? s.garmentHex
          : s.hijabOrHairHex
    );
    niqabInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(s.hijabOrHairHex);
    hairInst.setColorAt(i, _tmpColor);
    beardInst.setColorAt(i, _tmpColor);
    lightBeardInst.setColorAt(i, _tmpColor);
    mustacheInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(s.taqiyahHex);
    taqiyahInst.setColorAt(i, _tmpColor);
    _tmpColor.setHex(s.shemaghHex);
    shemaghInst.setColorAt(i, _tmpColor);

    if (mushafCoverInst) {
      _tmpColor.setHex(s.coverHex);
      mushafCoverInst.setColorAt(i, _tmpColor);
    }
    if (seatSneakerLInst && seatSneakerRInst && seatDressShoeLInst && seatDressShoeRInst && seatFlatLInst && seatFlatRInst) {
      _tmpColor.setHex(s.shoeHex);
      seatSneakerLInst.setColorAt(i, _tmpColor);
      seatSneakerRInst.setColorAt(i, _tmpColor);
      seatDressShoeLInst.setColorAt(i, _tmpColor);
      seatDressShoeRInst.setColorAt(i, _tmpColor);
      seatFlatLInst.setColorAt(i, _tmpColor);
      seatFlatRInst.setColorAt(i, _tmpColor);
    }
  }
  for (const im of [...highList, ...lowList]) {
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }

  const lodState = new Uint8Array(count).fill(2);
  const activeBucket = new Uint8Array(count);
  const shadowActive = new Uint8Array(count);
  const faceActive = new Uint8Array(count);
  const mushafActive = new Uint8Array(count);
  const rehalActive = new Uint8Array(count);

  let highCount = 0;
  let lowCount = 0;
  let shadowCount = 0;
  let faceCount = 0;
  let mushafCount = 0;
  let rehalCount = 0;
  let highDirty = false;
  let faceDirty = false;
  let lowDirty = false;
  let shadowDirty = false;

  let _pIdx = 0;
  let _pWx = 0;
  let _pWy = 0;
  let _pWz = 0;
  let _pYaw = 0;
  let _pCosY = 1;
  let _pSinY = 0;
  let _pScW = 1;
  let _pScH = 1;

  const placeSeat = (
    inst: THREE.InstancedMesh,
    lx: number,
    ly: number,
    lz: number,
    rx: number,
    ryOffset: number,
    rz: number,
    sx: number,
    sy: number,
    sz: number
  ) => {
    if (sx <= 0.001 || sy <= 0.001 || sz <= 0.001) {
      (inst.instanceMatrix.array as Float32Array).set(_zeroEl, _pIdx * 16);
      return;
    }
    writeFastMatrix(
      inst,
      _pIdx,
      _pWx + (lx * _pCosY + lz * _pSinY) * _pScW,
      _pWy + ly * _pScH,
      _pWz + (-lx * _pSinY + lz * _pCosY) * _pScW,
      rx,
      ryOffset,
      rz,
      sx * _pScW,
      sy * _pScH,
      sz * _pScW,
      _pYaw,
      _pCosY,
      _pSinY
    );
  };

  const setSparse = (idx: number, mushafOn: boolean, rehalOn: boolean) => {
    if (!mushafCoverInst) return;
    const prevM = mushafActive[idx];
    const nextM = mushafOn ? 1 : 0;
    if (prevM !== nextM) {
      mushafActive[idx] = nextM;
      mushafCount += nextM - prevM;
    }
    const prevR = rehalActive[idx];
    const nextR = rehalOn ? 1 : 0;
    if (prevR !== nextR) {
      rehalActive[idx] = nextR;
      rehalCount += nextR - prevR;
    }
  };

  const writeSeated = (
    idx: number,
    s: NabawiSeatSeed,
    simTime: number,
    lodMode: 0 | 1 | 2,
    showFaceDetails: boolean
  ) => {
    const prevLod = lodState[idx];
    const prevBucket = activeBucket[idx];
    if (lodMode === 2) {
      if (prevBucket === 1) {
        clearInstListAt(highList, idx);
        highCount--;
        highDirty = true;
        if (faceActive[idx]) {
          faceActive[idx] = 0;
          faceCount--;
          faceDirty = true;
        }
        setSparse(idx, false, false);
      } else if (prevBucket === 2) {
        clearInstListAt(lowList, idx);
        lowCount--;
        lowDirty = true;
      }
      if (shadowInst && shadowActive[idx]) {
        (shadowInst.instanceMatrix.array as Float32Array).set(_zeroEl, idx * 16);
        shadowActive[idx] = 0;
        shadowCount--;
        shadowDirty = true;
      }
      activeBucket[idx] = 0;
      lodState[idx] = 2;
      return;
    }

    const isLow = lodMode === 1;
    if (isLow) {
      if (prevBucket === 1) {
        clearInstListAt(highList, idx);
        highCount--;
        highDirty = true;
        if (faceActive[idx]) {
          faceActive[idx] = 0;
          faceCount--;
          faceDirty = true;
        }
        setSparse(idx, false, false);
      }
      if (prevBucket !== 2) {
        lowCount++;
        activeBucket[idx] = 2;
      }
      lodState[idx] = 1;
      lowDirty = true;
    } else {
      if (prevBucket === 2) {
        clearInstListAt(lowList, idx);
        lowCount--;
        lowDirty = true;
      }
      if (prevBucket !== 1) {
        highCount++;
        activeBucket[idx] = 1;
      }
      lodState[idx] = 0;
      highDirty = true;
      setSparse(idx, s.kind === 'quran', s.kind === 'quran' && Boolean(s.hasRehal));
    }

    const activeHeadInst = isLow ? headLowInst : headInst;
    const activeTorsoInst = isLow ? torsoLowInst : torsoInst;
    const activeIzarInst = isLow ? izarLowInst : izarInst;
    const activeThobeInst = isLow ? thobeLowInst : thobeInst;
    const activeThobeLowerInst = isLow ? thobeLowerLowInst : thobeLowerInst;
    const activeTrouserPelvisInst = isLow ? trouserPelvisLowInst : trouserPelvisInst;
    const activeAbayaInst = isLow ? abayaLowInst : abayaInst;
    const activeAbayaLowerInst = isLow ? abayaLowerLowInst : abayaLowerInst;
    const activeLowerInst = isLow ? lowerLowInst : lowerInst;
    const activeHijabInst = isLow ? hijabLowInst : hijabInst;
    const activeKhimarInst = isLow ? khimarLowInst : khimarInst;
    const activeArmLInst = isLow ? armLLowInst : armLInst;
    const activeArmRInst = isLow ? armRLowInst : armRInst;
    const activeHandLInst = isLow ? handLLowInst : handLInst;
    const activeHandRInst = isLow ? handRLowInst : handRInst;
    const activeLegLInst = isLow ? legLLowInst : legLInst;
    const activeLegRInst = isLow ? legRLowInst : legRInst;

    _pIdx = idx;
    _pWx = s.x;
    _pWy = s.y;
    _pWz = s.z;
    _pYaw = s.yaw;
    _pCosY = Math.cos(s.yaw);
    _pSinY = Math.sin(s.yaw);
    _pScH = s.heightScale;
    _pScW = s.widthScale;

    const usesShemagh = !s.isFemale && s.maleHeadgear === 'shemagh';
    const showHair = !s.isFemale && !usesShemagh ? 1 : 0;
    const showTaqiyah = !s.isFemale && s.hasTaqiyah ? 1 : 0;
    const showShemagh = usesShemagh ? 1 : 0;
    const showFullBeard = !s.isFemale && s.facialHair === 'full_beard' ? 1 : 0;
    const showLightBeard = !s.isFemale && s.facialHair === 'light_beard' ? 1 : 0;
    const showMustache = !s.isFemale && s.facialHair === 'mustache' ? 1 : 0;
    const showHijab = s.isFemale ? 1 : 0;
    const showNiqab =
      s.isFemale && (s.femaleStyle === 'abaya_niqab' || s.femaleStyle === 'female_ihram_niqab')
        ? 1
        : 0;
    const sArmX = s.isFemale ? 0.164 : 0.192;
    const sArmSitX = s.isFemale ? 0.164 : 0.190;
    const usesShirtTorso = !s.isFemale && s.maleOutfit === 'shirt_trousers';
    const usesSuitJacket = !s.isFemale && s.maleOutfit === 'formal_suit';
    const usesTrousers =
      !s.isFemale &&
      !s.isIhram &&
      (s.maleOutfit === 'shirt_trousers' ||
        s.maleOutfit === 'tshirt_jeans' ||
        s.maleOutfit === 'formal_suit' ||
        s.maleOutfit === 'tracksuit');
    const ss = !s.isFemale && s.shortSleeves ? 1 : 0;

    if (shadowInst) {
      if (!shadowActive[idx]) {
        shadowActive[idx] = 1;
        shadowCount++;
      }
      shadowDirty = true;
    }

    const placeTorso = (ly: number, lz: number, rx: number, rz: number, hideFemaleTorso = false) => {
      if (isLow) {
        if (s.isFemale && hideFemaleTorso) {
          activeTorsoInst.setMatrixAt(idx, _zeroMat);
        } else {
          placeSeat(activeTorsoInst, 0, ly, lz, rx, 0, rz, 1, 1, 1);
        }
        return;
      }
      if (s.isFemale && hideFemaleTorso) {
        placeSeat(torsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(shirtTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(suitJacketInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      } else if (usesShirtTorso) {
        placeSeat(torsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(shirtTorsoInst, 0, ly, lz, rx, 0, rz, 1, 1, 1);
        placeSeat(suitJacketInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      } else if (usesSuitJacket) {
        placeSeat(torsoInst, 0, ly, lz, rx, 0, rz, 1, 1, 1);
        placeSeat(shirtTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(suitJacketInst, 0, ly, lz, rx, 0, rz, 1, 1, 1);
      } else {
        placeSeat(torsoInst, 0, ly, lz, rx, 0, rz, 1, 1, 1);
        placeSeat(shirtTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(suitJacketInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      }
    };

    const placeHeadBlock = (hy: number, hz: number, hrx: number, hry: number, hrz: number) => {
      placeSeat(activeHeadInst, 0, hy, hz, hrx, hry, hrz, 1, 1, 1);
      placeSeat(activeHijabInst, 0, hy, hz, hrx, hry, hrz, showHijab, showHijab, showHijab);
      if (isLow) return;
      if (showFaceDetails) {
        placeSeat(faceScleraInst, 0, hy, hz, hrx, hry, hrz, 1, 1, 1);
        placeSeat(faceInst, 0, hy, hz, hrx, hry, hrz, 1, 1, 1);
        placeSeat(faceGlintInst, 0, hy, hz, hrx, hry, hrz, 1, 1, 1);
        placeSeat(faceLipsInst, 0, hy, hz, hrx, hry, hrz, 1, 1, 1);
        if (!faceActive[idx]) {
          faceActive[idx] = 1;
          faceCount++;
        }
        faceDirty = true;
      } else if (faceActive[idx] || prevLod !== 0) {
        faceScleraInst.setMatrixAt(idx, _zeroMat);
        faceInst.setMatrixAt(idx, _zeroMat);
        faceGlintInst.setMatrixAt(idx, _zeroMat);
        faceLipsInst.setMatrixAt(idx, _zeroMat);
        if (faceActive[idx]) {
          faceActive[idx] = 0;
          faceCount--;
        }
        faceDirty = true;
      }
      placeSeat(hairInst, 0, hy, hz, hrx, hry, hrz, showHair, showHair, showHair);
      placeSeat(taqiyahInst, 0, hy + 0.004, hz, hrx, hry, hrz, showTaqiyah, showTaqiyah, showTaqiyah);
      placeSeat(shemaghInst, 0, hy, hz, hrx, hry, hrz, showShemagh, showShemagh, showShemagh);
      placeSeat(agalInst, 0, hy, hz, hrx, hry, hrz, showShemagh, showShemagh, showShemagh);
      placeSeat(beardInst, 0, hy, hz, hrx, hry, hrz, showFullBeard, showFullBeard, showFullBeard);
      placeSeat(lightBeardInst, 0, hy, hz, hrx, hry, hrz, showLightBeard, showLightBeard, showLightBeard);
      placeSeat(mustacheInst, 0, hy, hz, hrx, hry, hrz, showMustache, showMustache, showMustache);
      placeSeat(niqabInst, 0, hy, hz, hrx, hry, hrz, showNiqab, showNiqab, showNiqab);
    };

    const placeExteriorSeatedShoes = (on: boolean) => {
      if (isInteriorZone || isLow) return;
      const sandS = on && s.footwear === 'sandal' ? 0.94 : 0;
      const sneakS = on && s.footwear === 'sneaker' ? 0.94 : 0;
      const dressS = on && s.footwear === 'dress_shoe' ? 0.94 : 0;
      const flatS = on && s.footwear === 'female_flat' ? 0.88 : 0;
      if (seatSandalLInst && seatSandalRInst) {
        placeSeat(seatSandalLInst, 0.22, 0.805, 0.22, 0, -0.35, 0, sandS, sandS, sandS);
        placeSeat(seatSandalRInst, -0.22, 0.805, 0.22, 0, 0.35, 0, sandS, sandS, sandS);
      }
      if (seatSneakerLInst && seatSneakerRInst) {
        placeSeat(seatSneakerLInst, 0.22, 0.805, 0.22, 0, -0.35, 0, sneakS, sneakS, sneakS);
        placeSeat(seatSneakerRInst, -0.22, 0.805, 0.22, 0, 0.35, 0, sneakS, sneakS, sneakS);
      }
      if (seatDressShoeLInst && seatDressShoeRInst) {
        placeSeat(seatDressShoeLInst, 0.22, 0.805, 0.22, 0, -0.35, 0, dressS, dressS, dressS);
        placeSeat(seatDressShoeRInst, -0.22, 0.805, 0.22, 0, 0.35, 0, dressS, dressS, dressS);
      }
      if (seatFlatLInst && seatFlatRInst) {
        placeSeat(seatFlatLInst, 0.19, 0.805, 0.20, 0, -0.35, 0, flatS, flatS, flatS);
        placeSeat(seatFlatRInst, -0.19, 0.805, 0.20, 0, 0.35, 0, flatS, flatS, flatS);
      }
    };

    if (s.kind === 'sleep') {
      if (shadowInst) {
        writeFastMatrix(
          shadowInst,
          idx,
          _pWx - 0.28 * _pSinY * _pScW,
          _pWy + 0.015,
          _pWz - 0.28 * _pCosY * _pScW,
          0,
          0,
          0,
          0.84 * _pScW,
          1,
          1.58 * _pScW,
          _pYaw,
          _pCosY,
          _pSinY
        );
      }
      if (!isLow && mushafCoverInst && mushafPagesInst && rehalInst) {
        placeSeat(mushafCoverInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(mushafPagesInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(rehalInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      }
      placeExteriorSeatedShoes(false);
      placeSeat(activeLowerInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(activeAbayaLowerInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(activeThobeLowerInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);

      const sleepBreath = Math.sin(simTime * 1.1 + s.phase * 12) * 0.008;
      const flatRx = -Math.PI / 2;

      if (s.isFemale) {
        placeSeat(activeIzarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(activeThobeInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(activeTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        if (!isLow) {
          placeSeat(trouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          placeSeat(trouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        }
        placeSeat(activeAbayaInst, 0, 0.135, 0.72, flatRx, 0, 0, 1, 1, 1);
      } else if (s.isIhram) {
        placeSeat(activeAbayaInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(activeIzarInst, 0, 0.135, 0.72, flatRx, 0, 0, 1, 1, 1);
        placeSeat(activeThobeInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(activeTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        if (!isLow) {
          placeSeat(trouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          placeSeat(trouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        }
      } else if (usesTrousers) {
        placeSeat(activeAbayaInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(activeIzarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(activeThobeInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(activeTrouserPelvisInst, 0, 0.135, 0.72, flatRx, 0, 0, 1, 1, 1);
        if (!isLow) {
          placeSeat(trouserLegLInst, 0.095, 0.11, -0.08, flatRx + 0.04, 0, 0.06, 1, 0.98, 1);
          placeSeat(trouserLegRInst, -0.095, 0.11, -0.08, flatRx + 0.04, 0, -0.06, 1, 0.98, 1);
        }
      } else {
        placeSeat(activeAbayaInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(activeIzarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(activeThobeInst, 0, 0.135, 0.72, flatRx, 0, 0, 1, 1, 1);
        placeSeat(activeTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        if (!isLow) {
          placeSeat(trouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          placeSeat(trouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        }
      }

      placeTorso(0.145 + sleepBreath, -0.44, flatRx, 0, true);
      placeSeat(activeLegLInst, 0.095, 0.11, -0.08, flatRx + 0.04, 0, 0.06, 1, 0.98, 1);
      placeSeat(activeLegRInst, -0.095, 0.11, -0.08, flatRx + 0.04, 0, -0.06, 1, 0.98, 1);

      const headRoll = s.sleepSide * 0.28;
      placeHeadBlock(0.125, -0.84, flatRx + 0.08, 0, headRoll);
      placeSeat(activeKhimarInst, 0, 0.14, -0.60, flatRx, 0, 0, showHijab, showHijab, showHijab);

      placeSeat(activeArmRInst, -sArmX, 0.13, -0.64, flatRx - 2.32, 0, -0.26, 1, 1, 1);
      if (!isLow) placeSeat(shortSleeveRInst, -sArmX, 0.13, -0.64, flatRx - 2.32, 0, -0.26, ss, ss, ss);
      placeSeat(activeHandRInst, -sArmX, 0.13, -0.64, flatRx - 2.32, 0, -0.26, 1, 1, 1);
      placeSeat(activeArmLInst, sArmX, 0.14 + sleepBreath, -0.64, flatRx - 0.26, 0, 0.24, 1, 1, 1);
      if (!isLow) placeSeat(shortSleeveLInst, sArmX, 0.14 + sleepBreath, -0.64, flatRx - 0.26, 0, 0.24, ss, ss, ss);
      placeSeat(activeHandLInst, sArmX, 0.14 + sleepBreath, -0.64, flatRx - 0.26, 0, 0.24, 1, 1, 1);
      return;
    }

    if (s.kind === 'sit') {
      if (shadowInst) {
        writeFastMatrix(
          shadowInst,
          idx,
          _pWx + 0.03 * _pSinY * _pScW,
          _pWy + 0.015,
          _pWz + 0.03 * _pCosY * _pScW,
          0,
          0,
          0,
          0.86 * _pScW,
          1,
          0.88 * _pScW,
          _pYaw,
          _pCosY,
          _pSinY
        );
      }
      if (!isLow) {
        if (mushafCoverInst && mushafPagesInst && rehalInst) {
          placeSeat(mushafCoverInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          placeSeat(mushafPagesInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          placeSeat(rehalInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        }
        placeSeat(trouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(trouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      }
      placeExteriorSeatedShoes(true);
      placeSeat(activeLowerInst, 0, 0, 0, 0, 0, 0, 1, 1, 1);
      placeSeat(activeIzarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(activeThobeInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(activeThobeLowerInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(activeTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(activeAbayaInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(activeAbayaLowerInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(activeLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(activeLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);

      const t = simTime * 1.15 + s.phase * Math.PI * 2;
      const swayRx = (s.sitVariant === 1 ? -0.02 : 0.05) + Math.sin(t) * 0.028;
      const swayRz = Math.sin(t * 0.55) * 0.022;
      const torsoY = 0.52;
      const torsoZ = Math.sin(swayRx) * 0.10;
      placeTorso(torsoY, torsoZ, swayRx, swayRz);

      const headY = 0.90;
      const headZ = torsoZ + 0.03 + (s.isFemale ? 0.008 : 0);
      const headRx = s.sitVariant === 1 ? -0.10 + Math.sin(t) * 0.03 : 0.09 + Math.sin(t * 0.8) * 0.04;
      const headRy = Math.sin(t * 0.42) * 0.16;
      placeHeadBlock(headY, headZ, headRx, headRy, swayRz * 0.5);
      placeSeat(activeKhimarInst, 0, torsoY + 0.175, torsoZ + 0.015, swayRx * 0.6, 0, swayRz * 0.4, showHijab, showHijab, showHijab);

      if (s.sitVariant === 1) {
        const duaWave = Math.sin(t * 1.4) * 0.06;
        placeSeat(activeArmLInst, sArmSitX, torsoY + 0.19, torsoZ + 0.03, -1.06 + duaWave, -0.22, 0.12, 1, 1, 1);
        if (!isLow) placeSeat(shortSleeveLInst, sArmSitX, torsoY + 0.19, torsoZ + 0.03, -1.06 + duaWave, -0.22, 0.12, ss, ss, ss);
        placeSeat(activeHandLInst, sArmSitX, torsoY + 0.19, torsoZ + 0.03, -1.06 + duaWave, -0.22, 0.12, 1, 1, 1);
        placeSeat(activeArmRInst, -sArmSitX, torsoY + 0.19, torsoZ + 0.03, -1.06 + duaWave, 0.22, -0.12, 1, 1, 1);
        if (!isLow) placeSeat(shortSleeveRInst, -sArmSitX, torsoY + 0.19, torsoZ + 0.03, -1.06 + duaWave, 0.22, -0.12, ss, ss, ss);
        placeSeat(activeHandRInst, -sArmSitX, torsoY + 0.19, torsoZ + 0.03, -1.06 + duaWave, 0.22, -0.12, 1, 1, 1);
      } else if (s.sitVariant === 2) {
        const tasbeeh = Math.sin(t * 2.4) * 0.09;
        placeSeat(activeArmLInst, sArmSitX, torsoY + 0.19, torsoZ + 0.02, -0.64, -0.24, 0.08, 1, 1, 1);
        if (!isLow) placeSeat(shortSleeveLInst, sArmSitX, torsoY + 0.19, torsoZ + 0.02, -0.64, -0.24, 0.08, ss, ss, ss);
        placeSeat(activeHandLInst, sArmSitX, torsoY + 0.19, torsoZ + 0.02, -0.64, -0.24, 0.08, 1, 1, 1);
        placeSeat(activeArmRInst, -sArmSitX, torsoY + 0.19, torsoZ + 0.02, -0.80 + tasbeeh, 0.26, -0.10, 1, 1, 1);
        if (!isLow) placeSeat(shortSleeveRInst, -sArmSitX, torsoY + 0.19, torsoZ + 0.02, -0.80 + tasbeeh, 0.26, -0.10, ss, ss, ss);
        placeSeat(activeHandRInst, -sArmSitX, torsoY + 0.19, torsoZ + 0.02, -0.80 + tasbeeh, 0.26, -0.10, 1, 1, 1);
      } else {
        placeSeat(activeArmLInst, sArmSitX, torsoY + 0.19, torsoZ + 0.02, -0.62, -0.28, 0.08, 1, 1, 1);
        if (!isLow) placeSeat(shortSleeveLInst, sArmSitX, torsoY + 0.19, torsoZ + 0.02, -0.62, -0.28, 0.08, ss, ss, ss);
        placeSeat(activeHandLInst, sArmSitX, torsoY + 0.19, torsoZ + 0.02, -0.62, -0.28, 0.08, 1, 1, 1);
        placeSeat(activeArmRInst, -sArmSitX, torsoY + 0.19, torsoZ + 0.02, -0.62, 0.28, -0.08, 1, 1, 1);
        if (!isLow) placeSeat(shortSleeveRInst, -sArmSitX, torsoY + 0.19, torsoZ + 0.02, -0.62, 0.28, -0.08, ss, ss, ss);
        placeSeat(activeHandRInst, -sArmSitX, torsoY + 0.19, torsoZ + 0.02, -0.62, 0.28, -0.08, 1, 1, 1);
      }
      return;
    }

    if (s.kind === 'quran') {
      if (shadowInst) {
        const shLz = s.hasRehal ? 0.12 : 0.06;
        const shSz = s.hasRehal ? 1.04 : 0.92;
        writeFastMatrix(
          shadowInst,
          idx,
          _pWx + shLz * _pSinY * _pScW,
          _pWy + 0.015,
          _pWz + shLz * _pCosY * _pScW,
          0,
          0,
          0,
          0.86 * _pScW,
          1,
          shSz * _pScW,
          _pYaw,
          _pCosY,
          _pSinY
        );
      }
      placeExteriorSeatedShoes(false);
      const t = simTime * 1.45 + s.phase * Math.PI * 2;
      const swayRx = 0.14 + Math.sin(t) * 0.045;
      const swayRz = Math.sin(t * 0.65) * 0.03;
      const headRx = 0.38 + Math.sin(t * 1.15) * 0.06;
      const headRy = Math.sin(t * 0.55) * 0.11;
      const pageTurnPulse = Math.pow(Math.max(0, Math.sin(simTime * 0.38 + s.phase * 9)), 12);

      placeSeat(activeLowerInst, 0, 0, 0, 0, 0, 0, 1, 1, 1);
      placeSeat(activeIzarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(activeThobeInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(activeThobeLowerInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(activeTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      if (!isLow) {
        placeSeat(trouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(trouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      }
      placeSeat(activeAbayaInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(activeAbayaLowerInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(activeLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(activeLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);

      const torsoY = 0.52;
      const torsoZ = Math.sin(swayRx) * 0.12;
      placeTorso(torsoY, torsoZ, swayRx, swayRz);

      const headY = 0.90;
      const headZ = torsoZ + 0.09 + (s.isFemale ? 0.008 : 0);
      placeHeadBlock(headY, headZ, headRx, headRy, swayRz * 0.5);
      placeSeat(activeKhimarInst, 0, torsoY + 0.175, torsoZ + 0.035, swayRx * 0.6, 0, swayRz * 0.4, showHijab, showHijab, showHijab);

      const armPitch = s.hasRehal ? -0.82 : -1.04;
      placeSeat(activeArmLInst, sArmSitX, torsoY + 0.19, torsoZ + 0.03, armPitch, -0.26, 0.10, 1, 1, 1);
      if (!isLow) placeSeat(shortSleeveLInst, sArmSitX, torsoY + 0.19, torsoZ + 0.03, armPitch, -0.26, 0.10, ss, ss, ss);
      placeSeat(activeHandLInst, sArmSitX, torsoY + 0.19, torsoZ + 0.03, armPitch, -0.26, 0.10, 1, 1, 1);
      placeSeat(activeArmRInst, -sArmSitX, torsoY + 0.19, torsoZ + 0.03, armPitch - pageTurnPulse * 0.32, 0.26 + pageTurnPulse * 0.25, -0.10, 1, 1, 1);
      if (!isLow) placeSeat(shortSleeveRInst, -sArmSitX, torsoY + 0.19, torsoZ + 0.03, armPitch - pageTurnPulse * 0.32, 0.26 + pageTurnPulse * 0.25, -0.10, ss, ss, ss);
      placeSeat(activeHandRInst, -sArmSitX, torsoY + 0.19, torsoZ + 0.03, armPitch - pageTurnPulse * 0.32, 0.26 + pageTurnPulse * 0.25, -0.10, 1, 1, 1);

      if (!isLow && mushafCoverInst && mushafPagesInst && rehalInst) {
        const mushafY = s.hasRehal ? 0.22 : 0.52 + Math.sin(t) * 0.015;
        const mushafZ = s.hasRehal ? 0.42 : 0.36;
        const mushafRx = s.hasRehal ? 0.42 : 0.56;
        placeSeat(mushafCoverInst, 0, mushafY, mushafZ, mushafRx, 0, 0, 1, 1, 1);
        placeSeat(mushafPagesInst, 0, mushafY, mushafZ, mushafRx, 0, 0, 1, 1, 1);
        placeSeat(rehalInst, 0, 0, mushafZ, 0, 0, 0, s.hasRehal ? 1 : 0, s.hasRehal ? 1 : 0, s.hasRehal ? 1 : 0);
      }
      return;
    }

    // s.kind === 'pray' (Qiblah Salah Cycle: Qiyam -> Ruku -> Sujood -> Jalsa -> Tasleem)
    if (!isLow && mushafCoverInst && mushafPagesInst && rehalInst) {
      placeSeat(mushafCoverInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(mushafPagesInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(rehalInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    }
    placeExteriorSeatedShoes(false);

    const cyc = ((simTime + s.phase * 26) % 26) / 26;
    const breathe = Math.sin(simTime * 2.2 + s.phase * 10) * 0.015;
    const {
      takbirRaise,
      qiyamFold,
      rukuAmt,
      kneelAmt,
      sujoodAmt,
      tasleemYaw,
    } = evaluateSalahCycle(cyc, _salahPose);

    if (kneelAmt < 0.45) {
      if (shadowInst) {
        const shLz = 0.16 * rukuAmt;
        const shSz = 0.80 + 0.34 * rukuAmt;
        writeFastMatrix(
          shadowInst,
          idx,
          _pWx + shLz * _pSinY * _pScW,
          _pWy + 0.015,
          _pWz + shLz * _pCosY * _pScW,
          0,
          0,
          0,
          0.76 * _pScW,
          1,
          shSz * _pScW,
          _pYaw,
          _pCosY,
          _pSinY
        );
      }
      placeSeat(activeLowerInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(activeAbayaInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(activeThobeInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      const hipBackZ = -0.10 * rukuAmt;
      const legRx = -0.14 * rukuAmt;
      const hipPivotY = 0.85;
      const hipTargetY = 0.85 - 0.025 * rukuAmt;
      const hipGarmentY = hipTargetY - hipPivotY * Math.cos(legRx);
      const hipGarmentZ = hipBackZ - hipPivotY * Math.sin(legRx);

      if (s.isFemale) {
        placeSeat(activeLegLInst, 0.072, 0.80, hipBackZ, legRx, 0, 0, 0.74, 1.0, 0.74);
        placeSeat(activeLegRInst, -0.072, 0.80, hipBackZ, legRx, 0, 0, 0.74, 1.0, 0.74);
        placeSeat(activeIzarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(activeThobeLowerInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(activeTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        if (!isLow) {
          placeSeat(trouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          placeSeat(trouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        }
        placeSeat(activeAbayaLowerInst, 0, hipGarmentY, hipGarmentZ, legRx, 0, 0, 1, 1, 1);
      } else {
        placeSeat(activeAbayaLowerInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        if (s.isIhram) {
          placeSeat(activeLegLInst, 0.092, 0.80, hipBackZ, legRx, 0, 0, 1, 1.0, 1);
          placeSeat(activeLegRInst, -0.092, 0.80, hipBackZ, legRx, 0, 0, 1, 1.0, 1);
          placeSeat(activeIzarInst, 0, hipGarmentY, hipGarmentZ, legRx, 0, 0, 1, 1, 1);
          placeSeat(activeThobeLowerInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          placeSeat(activeTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          if (!isLow) {
            placeSeat(trouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
            placeSeat(trouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          }
        } else if (usesTrousers) {
          if (isLow) {
            placeSeat(activeLegLInst, 0.092, 0.80, hipBackZ, legRx, 0, 0, 1, 1.0, 1);
            placeSeat(activeLegRInst, -0.092, 0.80, hipBackZ, legRx, 0, 0, 1, 1.0, 1);
          } else {
            placeSeat(legLInst, 0.092, 0.80, hipBackZ, legRx, 0, 0, 0.92, 1.0, 0.92);
            placeSeat(legRInst, -0.092, 0.80, hipBackZ, legRx, 0, 0, 0.92, 1.0, 0.92);
            placeSeat(trouserLegLInst, 0.092, 0.80, hipBackZ, legRx, 0, 0, 1, 1.0, 1);
            placeSeat(trouserLegRInst, -0.092, 0.80, hipBackZ, legRx, 0, 0, 1, 1.0, 1);
          }
          placeSeat(activeIzarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          placeSeat(activeThobeLowerInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          placeSeat(activeTrouserPelvisInst, 0, hipGarmentY, hipGarmentZ, legRx, 0, 0, 1, 1, 1);
        } else {
          placeSeat(activeLegLInst, 0.092, 0.80, hipBackZ, legRx, 0, 0, 1, 1.0, 1);
          placeSeat(activeLegRInst, -0.092, 0.80, hipBackZ, legRx, 0, 0, 1, 1.0, 1);
          placeSeat(activeIzarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          placeSeat(activeThobeLowerInst, 0, hipGarmentY, hipGarmentZ, legRx, 0, 0, 1, 1, 1);
          placeSeat(activeTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          if (!isLow) {
            placeSeat(trouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
            placeSeat(trouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          }
        }
      }

      const bend = rukuAmt * 1.38 + 0.03 * qiyamFold + breathe * 0.6;
      const waistY = 0.91 - 0.07 * rukuAmt;
      const waistZ = hipBackZ - 0.015 * rukuAmt;
      const torsoDist = 0.23 - 0.01 * rukuAmt;
      const torsoY = waistY + torsoDist * Math.cos(bend);
      const torsoZ = waistZ + torsoDist * Math.sin(bend);
      placeTorso(torsoY, torsoZ, bend, 0, false);

      const headRx = bend * 0.82 + 0.09 * qiyamFold;
      const headY = waistY + 0.48 * Math.cos(bend) + 0.165 * Math.cos(headRx);
      const headZ = waistZ + 0.48 * Math.sin(bend) + 0.165 * Math.sin(headRx) + (s.isFemale ? 0.008 : 0);
      placeHeadBlock(headY, headZ, headRx, 0, 0);
      const khimarY = waistY + 0.415 * Math.cos(bend);
      const khimarZ = waistZ + 0.415 * Math.sin(bend);
      placeSeat(activeKhimarInst, 0, khimarY, khimarZ, bend * 0.85, 0, 0, showHijab, showHijab, showHijab);

      const shY = waistY + 0.425 * Math.cos(bend);
      const shZ = waistZ + 0.425 * Math.sin(bend);
      const armSy = THREE.MathUtils.lerp(1.0, 0.72, qiyamFold);
      const armRx = -2.20 * takbirRaise - 0.62 * qiyamFold + 0.66 * rukuAmt;
      const neutralWeight = Math.max(0, 1 - takbirRaise - qiyamFold - rukuAmt);
      const armRzL = 0.06 * neutralWeight + 0.16 * takbirRaise - 0.60 * qiyamFold - 0.18 * rukuAmt;
      const armRzR = -0.06 * neutralWeight - 0.16 * takbirRaise + 0.60 * qiyamFold + 0.18 * rukuAmt;
      placeSeat(activeArmLInst, sArmX, shY, shZ, armRx, 0, armRzL, 1, armSy, 1);
      if (!isLow) placeSeat(shortSleeveLInst, sArmX, shY, shZ, armRx, 0, armRzL, ss, ss * armSy, ss);
      placeSeat(activeHandLInst, sArmX, shY, shZ, armRx, 0, armRzL, 1, armSy, 1);
      placeSeat(activeArmRInst, -sArmX, shY, shZ, armRx - 0.04 * qiyamFold, 0, armRzR, 1, armSy, 1);
      if (!isLow) placeSeat(shortSleeveRInst, -sArmX, shY, shZ, armRx - 0.04 * qiyamFold, 0, armRzR, ss, ss * armSy, ss);
      placeSeat(activeHandRInst, -sArmX, shY, shZ, armRx - 0.04 * qiyamFold, 0, armRzR, 1, armSy, 1);
    } else {
      if (shadowInst) {
        const shLz = THREE.MathUtils.lerp(0.02, 0.14, sujoodAmt);
        const shSz = THREE.MathUtils.lerp(0.88, 1.26, sujoodAmt);
        writeFastMatrix(
          shadowInst,
          idx,
          _pWx + shLz * _pSinY * _pScW,
          _pWy + 0.015,
          _pWz + shLz * _pCosY * _pScW,
          0,
          0,
          0,
          0.84 * _pScW,
          1,
          shSz * _pScW,
          _pYaw,
          _pCosY,
          _pSinY
        );
      }
      placeSeat(activeIzarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(activeThobeInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(activeThobeLowerInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(activeTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      if (!isLow) {
        placeSeat(trouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeSeat(trouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      }
      placeSeat(activeAbayaInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(activeAbayaLowerInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(activeLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(activeLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);

      const hipY = THREE.MathUtils.lerp(0.28, 0.21, sujoodAmt);
      const hipZ = THREE.MathUtils.lerp(0, -0.20, sujoodAmt);
      placeSeat(activeLowerInst, 0, 0, hipZ, 0, 0, 0, 1, 1, 1);

      const bend = THREE.MathUtils.lerp(0.05 + breathe, 1.78 + breathe * 0.2, sujoodAmt);
      const torsoDist = THREE.MathUtils.lerp(0.24, 0.20, sujoodAmt);
      const torsoY = hipY + torsoDist * Math.cos(bend);
      const torsoZ = hipZ + torsoDist * Math.sin(bend);
      placeTorso(torsoY, torsoZ, bend, 0);

      const headRx = THREE.MathUtils.lerp(0.12, 1.48, sujoodAmt);
      const neckDist = THREE.MathUtils.lerp(0.475, 0.45, sujoodAmt);
      const headY = hipY + neckDist * Math.cos(bend) + 0.165 * Math.cos(headRx);
      const headZ = hipZ + neckDist * Math.sin(bend) + 0.165 * Math.sin(headRx) + (s.isFemale ? 0.008 : 0);
      placeHeadBlock(headY, headZ, headRx, tasleemYaw, 0);
      const khimarY = hipY + 0.40 * Math.cos(bend);
      const khimarZ = hipZ + 0.40 * Math.sin(bend);
      placeSeat(activeKhimarInst, 0, khimarY, khimarZ, bend * 0.85, tasleemYaw * 0.4, 0, showHijab, showHijab, showHijab);

      const shDist = THREE.MathUtils.lerp(0.42, 0.40, sujoodAmt);
      const shY = hipY + shDist * Math.cos(bend);
      const shZ = hipZ + shDist * Math.sin(bend);
      const armSy = THREE.MathUtils.lerp(1.0, 0.60, sujoodAmt);
      const armRx = THREE.MathUtils.lerp(-0.62, -0.12, sujoodAmt);
      const armRyL = -1.14 * sujoodAmt;
      const armRyR = 1.14 * sujoodAmt;
      const armRzL = 1.20 * sujoodAmt;
      const armRzR = -1.20 * sujoodAmt;
      placeSeat(activeArmLInst, sArmSitX, shY, shZ, armRx, armRyL, armRzL, 1, armSy, 1);
      if (!isLow) placeSeat(shortSleeveLInst, sArmSitX, shY, shZ, armRx, armRyL, armRzL, ss, ss * armSy, ss);
      placeSeat(activeHandLInst, sArmSitX, shY, shZ, armRx, armRyL, armRzL, 1, armSy, 1);
      placeSeat(activeArmRInst, -sArmSitX, shY, shZ, armRx, armRyR, armRzR, 1, armSy, 1);
      if (!isLow) placeSeat(shortSleeveRInst, -sArmSitX, shY, shZ, armRx, armRyR, armRzR, ss, ss * armSy, ss);
      placeSeat(activeHandRInst, -sArmSitX, shY, shZ, armRx, armRyR, armRzR, 1, armSy, 1);
    }
  };

  const flush = () => {
    const highEnd = highDirty ? findLastActiveIndexPlus1(activeBucket, 1, highCount) : -1;
    const faceEnd = faceDirty ? findLastActiveIndexPlus1(faceActive, 1, faceCount) : -1;
    const mushafEnd = highDirty ? findLastActiveIndexPlus1(mushafActive, 1, mushafCount) : -1;
    const rehalEnd = highDirty ? findLastActiveIndexPlus1(rehalActive, 1, rehalCount) : -1;
    const lowEnd = lowDirty ? findLastActiveIndexPlus1(activeBucket, 2, lowCount) : -1;
    const shadowEnd = shadowDirty ? findLastActiveIndexPlus1(shadowActive, 1, shadowCount) : -1;

    if (highDirty || faceDirty) {
      const hasHigh = highCount > 0;
      const hasFace = faceCount > 0;
      const hasMushaf = mushafCount > 0;
      const hasRehal = rehalCount > 0;
      for (let k = 0; k < highList.length; k++) {
        const im = highList[k];
        if (
          im === faceScleraInst ||
          im === faceInst ||
          im === faceGlintInst ||
          im === faceLipsInst
        ) {
          if (faceDirty) {
            im.visible = hasFace;
            im.count = Math.max(0, faceEnd);
            im.instanceMatrix.needsUpdate = true;
          }
        } else if (mushafCoverInst && mushafPagesInst && (im === mushafCoverInst || im === mushafPagesInst)) {
          if (highDirty) {
            im.visible = hasMushaf;
            im.count = Math.max(0, mushafEnd);
            im.instanceMatrix.needsUpdate = true;
          }
        } else if (rehalInst && im === rehalInst) {
          if (highDirty) {
            im.visible = hasRehal;
            im.count = Math.max(0, rehalEnd);
            im.instanceMatrix.needsUpdate = true;
          }
        } else if (highDirty) {
          im.visible = hasHigh;
          im.count = Math.max(0, highEnd);
          im.instanceMatrix.needsUpdate = true;
        }
      }
    }
    if (lowDirty) {
      const hasLow = lowCount > 0;
      for (let k = 0; k < lowList.length; k++) {
        const im = lowList[k];
        im.visible = hasLow;
        im.count = Math.max(0, lowEnd);
        im.instanceMatrix.needsUpdate = true;
      }
    }
    if (shadowInst && shadowDirty) {
      shadowInst.visible = shadowCount > 0;
      shadowInst.count = Math.max(0, shadowEnd);
      shadowInst.instanceMatrix.needsUpdate = true;
    }
    highDirty = false;
    faceDirty = false;
    lowDirty = false;
    shadowDirty = false;
  };

  const update = (
    simTime: number,
    frameCount: number,
    camX: number,
    camY: number,
    camZ: number,
    frustum: THREE.Frustum | null
  ) => {
    if (total === 0) return;

    for (let i = 0; i < total; i++) {
      const s = seeds[i];
      let lod: 0 | 1 | 2 = 0;
      let showFace = false;
      const dx = s.x - camX;
      const dy = s.y - camY;
      const dz = s.z - camZ;
      const horizSq = dx * dx + dz * dz;
      const dist3Sq = horizSq + dy * dy;

      const cullHorizSq = isInteriorZone ? INT_ACTIVE_CULL_HORIZ_SQ : ACTIVE_CULL_HORIZ_SQ;
      const cull3dSq = isInteriorZone ? INT_ACTIVE_CULL_3D_SQ : ACTIVE_CULL_3D_SQ;
      if (horizSq > cullHorizSq || dist3Sq > cull3dSq) {
        lod = 2;
      } else if (frustum) {
        _frustumSphere.center.set(s.x, s.y + 0.75, s.z);
        if (!frustum.intersectsSphere(_frustumSphere)) lod = 2;
      }

      if (lod !== 2) {
        if (dist3Sq >= LOD_MID_DIST_SQ) {
          lod = 1;
        } else {
          showFace = dist3Sq < FACE_DETAIL_DIST_SQ;
        }
      }

      if (lod === 2) {
        if (lodState[i] !== 2) writeSeated(i, s, simTime, 2, false);
        continue;
      }
      if (lod === 0 || lodState[i] !== lod || (lod === 1 && (i + frameCount) % 3 === 0)) {
        writeSeated(i, s, simTime, lod, showFace);
      }
    }

    flush();
  };

  return { seeds, update };
}

interface PrayerSlotCycleCandidate {
  walkInPts: Array<[number, number, number]>;
  walkOutPts: Array<[number, number, number]>;
  salt: number;
  arch: CrowdArchetype;
  rakahs: 2 | 4;
  prayDur: number;
  walkSpeed: number;
}

interface RawdahPrayerSlotSpec {
  x: number;
  y: number;
  z: number;
  slotOffset: number;
  swapGap: number;
  buildCycle: (cycleIdx: number) => PrayerSlotCycleCandidate;
}

interface RawdahAgentEntry {
  seed: NabawiSeatSeed;
  slotX: number;
  slotY: number;
  slotZ: number;
  walkInPts: Array<[number, number, number]>;
  walkInDists: number[];
  walkInTotal: number;
  walkInDur: number;
  walkOutPts: Array<[number, number, number]>;
  walkOutDists: number[];
  walkOutTotal: number;
  walkOutDur: number;
  rakahs: 2 | 4;
  prayDur: number;
  turnInDur: number;
  postPause: number;
  stayEnd: number;
  activeTotalDur: number;
  anchorShift: number;
  slotPeriod: number;
  entryYaw: number;
  exitYaw: number;
  boundCx: number;
  boundCz: number;
  boundR: number;
}

interface ZoneRawdahPool {
  update: (
    simTime: number,
    frameCount: number,
    camX: number,
    camY: number,
    camZ: number,
    frustum: THREE.Frustum | null,
    getGroundY: (x: number, z: number) => number,
    resolveObstacles: (pos: THREE.Vector3, r: number) => void
  ) => void;
}

function computeOpenPathDistances(pts: Array<[number, number, number]>): {
  dists: number[];
  total: number;
} {
  const dists = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const segLen = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]);
    total += Math.max(0.05, segLen);
    dists.push(total);
  }
  return { dists, total: Math.max(0.05, total) };
}

function sampleOpenPath(
  pts: Array<[number, number, number]>,
  dists: number[],
  total: number,
  u: number,
  out: THREE.Vector3
) {
  if (u <= 0) {
    out.set(pts[0][0], pts[0][1], pts[0][2]);
    return;
  }
  if (u >= 1) {
    const last = pts[pts.length - 1];
    out.set(last[0], last[1], last[2]);
    return;
  }
  const target = u * total;
  for (let i = 1; i < dists.length; i++) {
    if (target <= dists[i] || i === dists.length - 1) {
      const segStart = dists[i - 1];
      const segLen = Math.max(1e-4, dists[i] - segStart);
      const t = THREE.MathUtils.clamp((target - segStart) / segLen, 0, 1);
      const a = pts[i - 1];
      const b = pts[i];
      out.set(
        THREE.MathUtils.lerp(a[0], b[0], t),
        THREE.MathUtils.lerp(a[1], b[1], t),
        THREE.MathUtils.lerp(a[2], b[2], t)
      );
      return;
    }
  }
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * THREE.MathUtils.clamp(t, 0, 1);
}

/**
 * Evaluates either a 2-Rak'ah or 4-Rak'ah Salah cycle cleanly over p in [0, 1],
 * ending with Tashahhud, Tasleem (right then left), and returning smoothly upright.
 */
function evaluateNabawiSalahCycle(
  rawPhase: number,
  rakahs: 2 | 4,
  out: typeof _salahPose
) {
  const p = THREE.MathUtils.clamp(rawPhase, 0, 1);
  if (rakahs === 2) {
    return evaluateSalahCycle(p, out);
  }
  if (p < 0.25) {
    return evaluateSalahCycle((p / 0.25) * 0.512, out);
  }
  if (p < 0.47) {
    const u = (p - 0.25) / 0.22;
    return evaluateSalahCycle(0.513 + u * (0.916 - 0.513), out);
  }
  if (p < 0.50) {
    out.takbirRaise = 0;
    out.qiyamFold = 0;
    out.rukuAmt = 0;
    out.kneelAmt = 1;
    out.sujoodAmt = 0;
    out.julusSitAmt = 1;
    out.tasleemYaw = 0;
    return out;
  }
  if (p < 0.52) {
    const k = 1 - THREE.MathUtils.smoothstep(p, 0.50, 0.52);
    out.takbirRaise = 0;
    out.qiyamFold = 0;
    out.rukuAmt = 0;
    out.kneelAmt = k;
    out.sujoodAmt = 0;
    out.julusSitAmt = k;
    out.tasleemYaw = 0;
    return out;
  }
  if (p < 0.75) {
    const u = (p - 0.52) / 0.23;
    return evaluateSalahCycle(0.060 + u * (0.512 - 0.060), out);
  }
  const u = (p - 0.75) / 0.25;
  return evaluateSalahCycle(0.513 + u * (1.0 - 0.513), out);
}

function initRawdahRotatorPool(
  slots: RawdahPrayerSlotSpec[],
  zoneGroup: THREE.Group,
  geos: CrowdCharacterGeometries,
  lowGeos: LowDetailCrowdCharacterGeometries,
  mats: CrowdSharedMaterials,
  track: <T extends { dispose: () => void }>(item: T) => T
): ZoneRawdahPool {
  const entries: RawdahAgentEntry[] = [];
  const turnInDur = 1.1;
  const standUpDur = 1.6;
  const turnOutDur = 1.15;
  const postPause = standUpDur + turnOutDur;

  interface BuiltSlotCycle {
    seed: NabawiSeatSeed;
    walkInPts: Array<[number, number, number]>;
    walkInDists: number[];
    walkInTotal: number;
    walkInDur: number;
    walkOutPts: Array<[number, number, number]>;
    walkOutDists: number[];
    walkOutTotal: number;
    walkOutDur: number;
    rakahs: 2 | 4;
    prayDur: number;
    stayEnd: number;
    activeTotalDur: number;
    entryYaw: number;
    exitYaw: number;
    boundCx: number;
    boundCz: number;
    boundR: number;
  }

  for (let sIdx = 0; sIdx < slots.length; sIdx++) {
    const sl = slots[sIdx];
    const swapGap = sl.swapGap;
    const built: BuiltSlotCycle[] = [];
    let slotPeriod = 0;
    let maxActive = 0;

    const addBuiltCycle = (cIdx: number) => {
      const cand = sl.buildCycle(cIdx);
      const inInfo = computeOpenPathDistances(cand.walkInPts);
      const outInfo = computeOpenPathDistances(cand.walkOutPts);
      const spd = Math.max(0.95, cand.walkSpeed);
      const walkInDur = Math.max(4.5, inInfo.total / spd);
      const walkOutDur = Math.max(4.5, outInfo.total / (spd * 1.03));
      const stayEnd = turnInDur + cand.prayDur + postPause;
      const activeTotalDur = walkInDur + stayEnd + walkOutDur;

      const lastInPrev = cand.walkInPts[cand.walkInPts.length - 2];
      const lastInEnd = cand.walkInPts[cand.walkInPts.length - 1];
      const entryYaw = Math.atan2(lastInEnd[0] - lastInPrev[0], lastInEnd[2] - lastInPrev[2]);
      const firstOutNext = cand.walkOutPts[1];
      const exitYaw = Math.atan2(firstOutNext[0] - sl.x, firstOutNext[2] - sl.z);

      let minX = sl.x;
      let maxX = sl.x;
      let minZ = sl.z;
      let maxZ = sl.z;
      for (let p = 0; p < cand.walkInPts.length; p++) {
        const pt = cand.walkInPts[p];
        if (pt[0] < minX) minX = pt[0];
        if (pt[0] > maxX) maxX = pt[0];
        if (pt[2] < minZ) minZ = pt[2];
        if (pt[2] > maxZ) maxZ = pt[2];
      }
      for (let p = 0; p < cand.walkOutPts.length; p++) {
        const pt = cand.walkOutPts[p];
        if (pt[0] < minX) minX = pt[0];
        if (pt[0] > maxX) maxX = pt[0];
        if (pt[2] < minZ) minZ = pt[2];
        if (pt[2] > maxZ) maxZ = pt[2];
      }
      const boundCx = (minX + maxX) * 0.5;
      const boundCz = (minZ + maxZ) * 0.5;
      const boundR = Math.hypot((maxX - minX) * 0.5, (maxZ - minZ) * 0.5) + 2.5;

      built.push({
        seed: makeSeatSeed('pray', sl.x, sl.y, sl.z, 0, cand.salt, cand.arch),
        walkInPts: cand.walkInPts,
        walkInDists: inInfo.dists,
        walkInTotal: inInfo.total,
        walkInDur,
        walkOutPts: cand.walkOutPts,
        walkOutDists: outInfo.dists,
        walkOutTotal: outInfo.total,
        walkOutDur,
        rakahs: cand.rakahs,
        prayDur: cand.prayDur,
        stayEnd,
        activeTotalDur,
        entryYaw,
        exitYaw,
        boundCx,
        boundCz,
        boundR,
      });

      slotPeriod += stayEnd + swapGap;
      if (activeTotalDur > maxActive) maxActive = activeTotalDur;
    };

    addBuiltCycle(0);
    addBuiltCycle(1);
    while (slotPeriod < maxActive + 5.0 && built.length < 24) {
      addBuiltCycle(built.length);
    }

    let cumOffset = 0;
    for (let k = 0; k < built.length; k++) {
      const b = built[k];
      entries.push({
        seed: b.seed,
        slotX: sl.x,
        slotY: sl.y,
        slotZ: sl.z,
        walkInPts: b.walkInPts,
        walkInDists: b.walkInDists,
        walkInTotal: b.walkInTotal,
        walkInDur: b.walkInDur,
        walkOutPts: b.walkOutPts,
        walkOutDists: b.walkOutDists,
        walkOutTotal: b.walkOutTotal,
        walkOutDur: b.walkOutDur,
        rakahs: b.rakahs,
        prayDur: b.prayDur,
        turnInDur,
        postPause,
        stayEnd: b.stayEnd,
        activeTotalDur: b.activeTotalDur,
        anchorShift: sl.slotOffset - cumOffset,
        slotPeriod,
        entryYaw: b.entryYaw,
        exitYaw: b.exitYaw,
        boundCx: b.boundCx,
        boundCz: b.boundCz,
        boundR: b.boundR,
      });
      cumOffset += b.stayEnd + swapGap;
    }
  }

  const total = entries.length;
  const count = Math.max(1, total);

  const headInst = track(new THREE.InstancedMesh(geos.cHeadGeo, mats.skinBaseMat, count));
  const faceScleraInst = track(new THREE.InstancedMesh(geos.cFaceScleraGeo, mats.faceScleraMat, count));
  const faceInst = track(new THREE.InstancedMesh(geos.cFaceDetailGeo, mats.faceFeatureMat, count));
  const faceGlintInst = track(new THREE.InstancedMesh(geos.cFaceGlintGeo, mats.faceGlintMat, count));
  const faceLipsInst = track(new THREE.InstancedMesh(geos.cFaceLipsGeo, mats.faceLipMat, count));
  const beardInst = track(new THREE.InstancedMesh(geos.cMaleBeardGeo, mats.hairBaseMat, count));
  const lightBeardInst = track(new THREE.InstancedMesh(geos.cLightBeardGeo, mats.hairBaseMat, count));
  const mustacheInst = track(new THREE.InstancedMesh(geos.cMustacheGeo, mats.hairBaseMat, count));
  const torsoInst = track(new THREE.InstancedMesh(geos.cTorsoGeo, mats.clothBaseMat, count));
  const shirtTorsoInst = track(new THREE.InstancedMesh(geos.cShirtTorsoGeo, mats.clothBaseMat, count));
  const suitJacketInst = track(new THREE.InstancedMesh(geos.cSuitJacketGeo, mats.clothBaseMat, count));
  const izarInst = track(new THREE.InstancedMesh(geos.cIzarGeo, mats.ihramBaseMat, count));
  const thobeInst = track(new THREE.InstancedMesh(geos.cThobeGeo, mats.clothBaseMat, count));
  const thobeLowerInst = track(new THREE.InstancedMesh(geos.cThobeLowerGeo, mats.clothBaseMat, count));
  const trouserPelvisInst = track(new THREE.InstancedMesh(geos.cTrouserPelvisGeo, mats.clothBaseMat, count));
  const trouserLegLInst = track(new THREE.InstancedMesh(geos.cTrouserTubeGeo, mats.clothBaseMat, count));
  const trouserLegRInst = track(new THREE.InstancedMesh(geos.cTrouserTubeGeo, mats.clothBaseMat, count));
  const abayaInst = track(new THREE.InstancedMesh(geos.cAbayaGeo, mats.clothBaseMat, count));
  const abayaLowerInst = track(new THREE.InstancedMesh(geos.cAbayaLowerGeo, mats.clothBaseMat, count));
  const lowerInst = track(new THREE.InstancedMesh(geos.cSeatedLowerGeo, mats.clothBaseMat, count));
  const hijabInst = track(new THREE.InstancedMesh(geos.cHijabGeo, mats.clothBaseMat, count));
  const khimarInst = track(new THREE.InstancedMesh(geos.cKhimarGeo, mats.clothBaseMat, count));
  const niqabInst = track(new THREE.InstancedMesh(geos.cNiqabGeo, mats.clothBaseMat, count));
  const hairInst = track(new THREE.InstancedMesh(geos.cHairCapGeo, mats.hairBaseMat, count));
  const shortHairInst = track(new THREE.InstancedMesh(geos.cShortHairGeo, mats.hairBaseMat, count));
  const taqiyahInst = track(new THREE.InstancedMesh(geos.cTaqiyahGeo, mats.clothBaseMat, count));
  const shemaghInst = track(new THREE.InstancedMesh(geos.cShemaghGeo, mats.clothBaseMat, count));
  const agalInst = track(new THREE.InstancedMesh(geos.cAgalGeo, mats.agalMat, count));
  const armLInst = track(new THREE.InstancedMesh(geos.cArmGeo, mats.clothBaseMat, count));
  const armRInst = track(new THREE.InstancedMesh(geos.cArmGeo, mats.clothBaseMat, count));
  const shortSleeveLInst = track(new THREE.InstancedMesh(geos.cUpperSleeveGeo, mats.clothBaseMat, count));
  const shortSleeveRInst = track(new THREE.InstancedMesh(geos.cUpperSleeveGeo, mats.clothBaseMat, count));
  const handLInst = track(new THREE.InstancedMesh(geos.cHandGeo, mats.skinBaseMat, count));
  const handRInst = track(new THREE.InstancedMesh(geos.cHandRGeo, mats.skinBaseMat, count));
  const legLInst = track(new THREE.InstancedMesh(geos.cLegBareGeo, mats.skinBaseMat, count));
  const legRInst = track(new THREE.InstancedMesh(geos.cLegBareGeo, mats.skinBaseMat, count));
  const caneInst = track(new THREE.InstancedMesh(mats.caneGeo, mats.caneMat, count));

  const headLowInst = track(new THREE.InstancedMesh(lowGeos.cHeadGeoLow, mats.skinBaseMat, count));
  const torsoLowInst = track(new THREE.InstancedMesh(lowGeos.cTorsoGeoLow, mats.clothBaseMat, count));
  const izarLowInst = track(new THREE.InstancedMesh(lowGeos.cIzarGeoLow, mats.ihramBaseMat, count));
  const thobeLowInst = track(new THREE.InstancedMesh(lowGeos.cThobeGeoLow, mats.clothBaseMat, count));
  const thobeLowerLowInst = track(new THREE.InstancedMesh(lowGeos.cThobeLowerGeoLow, mats.clothBaseMat, count));
  const trouserPelvisLowInst = track(new THREE.InstancedMesh(lowGeos.cTrouserPelvisGeoLow, mats.clothBaseMat, count));
  const abayaLowInst = track(new THREE.InstancedMesh(lowGeos.cAbayaGeoLow, mats.clothBaseMat, count));
  const abayaLowerLowInst = track(new THREE.InstancedMesh(lowGeos.cAbayaLowerGeoLow, mats.clothBaseMat, count));
  const lowerLowInst = track(new THREE.InstancedMesh(lowGeos.cSeatedLowerGeoLow, mats.clothBaseMat, count));
  const hijabLowInst = track(new THREE.InstancedMesh(lowGeos.cHijabGeoLow, mats.clothBaseMat, count));
  const khimarLowInst = track(new THREE.InstancedMesh(lowGeos.cKhimarGeoLow, mats.clothBaseMat, count));
  const armLLowInst = track(new THREE.InstancedMesh(lowGeos.cArmGeoLow, mats.clothBaseMat, count));
  const armRLowInst = track(new THREE.InstancedMesh(lowGeos.cArmGeoLow, mats.clothBaseMat, count));
  const handLLowInst = track(new THREE.InstancedMesh(lowGeos.cHandGeoLow, mats.skinBaseMat, count));
  const handRLowInst = track(new THREE.InstancedMesh(lowGeos.cHandGeoLow, mats.skinBaseMat, count));
  const legLLowInst = track(new THREE.InstancedMesh(lowGeos.cLegBareGeoLow, mats.skinBaseMat, count));
  const legRLowInst = track(new THREE.InstancedMesh(lowGeos.cLegBareGeoLow, mats.skinBaseMat, count));

  const highList: THREE.InstancedMesh[] = [
    headInst,
    faceScleraInst,
    faceInst,
    faceGlintInst,
    faceLipsInst,
    beardInst,
    lightBeardInst,
    mustacheInst,
    torsoInst,
    shirtTorsoInst,
    suitJacketInst,
    izarInst,
    thobeInst,
    thobeLowerInst,
    trouserPelvisInst,
    trouserLegLInst,
    trouserLegRInst,
    abayaInst,
    abayaLowerInst,
    lowerInst,
    hijabInst,
    khimarInst,
    niqabInst,
    hairInst,
    shortHairInst,
    taqiyahInst,
    shemaghInst,
    agalInst,
    armLInst,
    armRInst,
    shortSleeveLInst,
    shortSleeveRInst,
    handLInst,
    handRInst,
    legLInst,
    legRInst,
    caneInst,
  ];
  const lowList: THREE.InstancedMesh[] = [
    headLowInst,
    torsoLowInst,
    izarLowInst,
    thobeLowInst,
    thobeLowerLowInst,
    trouserPelvisLowInst,
    abayaLowInst,
    abayaLowerLowInst,
    lowerLowInst,
    hijabLowInst,
    khimarLowInst,
    armLLowInst,
    armRLowInst,
    handLLowInst,
    handRLowInst,
    legLLowInst,
    legRLowInst,
  ];

  highList.forEach((im) => {
    im.frustumCulled = false;
    im.count = 0;
    for (let i = 0; i < count; i++) im.setMatrixAt(i, _zeroMat);
    im.instanceMatrix.needsUpdate = true;
    zoneGroup.add(im);
  });
  lowList.forEach((im) => {
    im.frustumCulled = false;
    im.count = 0;
    for (let i = 0; i < count; i++) im.setMatrixAt(i, _zeroMat);
    im.instanceMatrix.needsUpdate = true;
    zoneGroup.add(im);
  });

  for (let i = 0; i < total; i++) {
    const s = entries[i].seed;
    _tmpColor.setHex(s.skinHex);
    headInst.setColorAt(i, _tmpColor);
    headLowInst.setColorAt(i, _tmpColor);
    handLInst.setColorAt(i, _tmpColor);
    handRInst.setColorAt(i, _tmpColor);
    legLInst.setColorAt(i, _tmpColor);
    legRInst.setColorAt(i, _tmpColor);
    handLLowInst.setColorAt(i, _tmpColor);
    handRLowInst.setColorAt(i, _tmpColor);

    const usesPants = !s.isFemale && !s.isIhram && s.maleOutfit !== 'thobe';
    _tmpColor.setHex(usesPants ? s.pantsHex : s.skinHex);
    legLLowInst.setColorAt(i, _tmpColor);
    legRLowInst.setColorAt(i, _tmpColor);

    const armHex = s.isFemale
      ? s.garmentHex
      : s.isIhram
        ? 0xfdfcf9
        : s.shortSleeves
          ? s.skinHex
          : s.shirtOrJacketHex;
    const lowArmHex = s.isFemale ? s.garmentHex : s.isIhram ? 0xfdfcf9 : s.shirtOrJacketHex;
    _tmpColor.setHex(armHex);
    armLInst.setColorAt(i, _tmpColor);
    armRInst.setColorAt(i, _tmpColor);
    _tmpColor.setHex(lowArmHex);
    armLLowInst.setColorAt(i, _tmpColor);
    armRLowInst.setColorAt(i, _tmpColor);

    const torsoHex = s.isFemale
      ? s.garmentHex
      : s.isIhram
        ? 0xfdfcf9
        : s.maleOutfit === 'formal_suit'
          ? 0xf8fafc
          : s.shirtOrJacketHex;
    _tmpColor.setHex(torsoHex);
    torsoInst.setColorAt(i, _tmpColor);
    torsoLowInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(s.shirtOrJacketHex);
    shirtTorsoInst.setColorAt(i, _tmpColor);
    suitJacketInst.setColorAt(i, _tmpColor);
    shortSleeveLInst.setColorAt(i, _tmpColor);
    shortSleeveRInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(s.pantsHex);
    trouserPelvisInst.setColorAt(i, _tmpColor);
    trouserLegLInst.setColorAt(i, _tmpColor);
    trouserLegRInst.setColorAt(i, _tmpColor);
    trouserPelvisLowInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(s.garmentHex);
    izarInst.setColorAt(i, _tmpColor);
    thobeInst.setColorAt(i, _tmpColor);
    thobeLowerInst.setColorAt(i, _tmpColor);
    abayaInst.setColorAt(i, _tmpColor);
    abayaLowerInst.setColorAt(i, _tmpColor);
    izarLowInst.setColorAt(i, _tmpColor);
    thobeLowInst.setColorAt(i, _tmpColor);
    thobeLowerLowInst.setColorAt(i, _tmpColor);
    abayaLowInst.setColorAt(i, _tmpColor);
    abayaLowerLowInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(usesPants ? s.pantsHex : s.garmentHex);
    lowerInst.setColorAt(i, _tmpColor);
    lowerLowInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(s.hijabOrHairHex);
    hijabInst.setColorAt(i, _tmpColor);
    khimarInst.setColorAt(i, _tmpColor);
    hijabLowInst.setColorAt(i, _tmpColor);
    khimarLowInst.setColorAt(i, _tmpColor);
    hairInst.setColorAt(i, _tmpColor);
    shortHairInst.setColorAt(i, _tmpColor);
    beardInst.setColorAt(i, _tmpColor);
    lightBeardInst.setColorAt(i, _tmpColor);
    mustacheInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(
      s.femaleStyle === 'female_ihram' || s.femaleStyle === 'female_ihram_niqab'
        ? 0xf8fafc
        : s.femaleStyle === 'abaya_niqab'
          ? s.garmentHex
          : s.hijabOrHairHex
    );
    niqabInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(s.taqiyahHex);
    taqiyahInst.setColorAt(i, _tmpColor);
    _tmpColor.setHex(s.shemaghHex);
    shemaghInst.setColorAt(i, _tmpColor);
  }
  for (const im of [...highList, ...lowList]) {
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }

  const lodState = new Uint8Array(count).fill(2);
  const activeBucket = new Uint8Array(count);
  const faceActive = new Uint8Array(count);
  const caneActive = new Uint8Array(count);

  let highCount = 0;
  let lowCount = 0;
  let faceCount = 0;
  let caneCount = 0;
  let highDirty = false;
  let faceDirty = false;
  let lowDirty = false;

  let _pIdx = 0;
  let _pWx = 0;
  let _pWy = 0;
  let _pWz = 0;
  let _pYaw = 0;
  let _pCosY = 1;
  let _pSinY = 0;
  let _pScW = 1;
  let _pScH = 1;

  const placeR = (
    inst: THREE.InstancedMesh,
    lx: number,
    ly: number,
    lz: number,
    rx: number,
    ryOffset: number,
    rz: number,
    sx: number,
    sy: number,
    sz: number
  ) => {
    if (sx <= 0.001 || sy <= 0.001 || sz <= 0.001) {
      (inst.instanceMatrix.array as Float32Array).set(_zeroEl, _pIdx * 16);
      return;
    }
    writeFastMatrix(
      inst,
      _pIdx,
      _pWx + (lx * _pCosY + lz * _pSinY) * _pScW,
      _pWy + ly * _pScH,
      _pWz + (-lx * _pSinY + lz * _pCosY) * _pScW,
      rx,
      ryOffset,
      rz,
      sx * _pScW,
      sy * _pScH,
      sz * _pScW,
      _pYaw,
      _pCosY,
      _pSinY
    );
  };

  const hideAt = (idx: number) => {
    const prevBucket = activeBucket[idx];
    if (prevBucket === 1) {
      clearInstListAt(highList, idx);
      highCount--;
      highDirty = true;
      if (faceActive[idx]) {
        faceActive[idx] = 0;
        faceCount--;
        faceDirty = true;
      }
      if (caneActive[idx]) {
        caneActive[idx] = 0;
        caneCount--;
      }
    } else if (prevBucket === 2) {
      clearInstListAt(lowList, idx);
      lowCount--;
      lowDirty = true;
    }
    activeBucket[idx] = 0;
    lodState[idx] = 2;
  };

  const writeAgent = (
    idx: number,
    e: RawdahAgentEntry,
    wx: number,
    wy: number,
    wz: number,
    yaw: number,
    isWalkingMode: boolean,
    walkSwing: number,
    walkBob: number,
    prayProgress: number,
    kneelOverride: number,
    breathe: number,
    lodMode: 0 | 1 | 2,
    showFaceDetails: boolean
  ) => {
    if (lodMode === 2) {
      if (lodState[idx] !== 2) hideAt(idx);
      return;
    }

    const s = e.seed;
    const prevLod = lodState[idx];
    const prevBucket = activeBucket[idx];
    const isLow = lodMode === 1;

    if (isLow) {
      if (prevBucket === 1) {
        clearInstListAt(highList, idx);
        highCount--;
        highDirty = true;
        if (faceActive[idx]) {
          faceActive[idx] = 0;
          faceCount--;
          faceDirty = true;
        }
        if (caneActive[idx]) {
          caneActive[idx] = 0;
          caneCount--;
        }
      }
      if (prevBucket !== 2) {
        lowCount++;
        activeBucket[idx] = 2;
      }
      lodState[idx] = 1;
      lowDirty = true;
    } else {
      if (prevBucket === 2) {
        clearInstListAt(lowList, idx);
        lowCount--;
        lowDirty = true;
      }
      if (prevBucket !== 1) {
        highCount++;
        activeBucket[idx] = 1;
      }
      lodState[idx] = 0;
      highDirty = true;
    }

    const activeHeadInst = isLow ? headLowInst : headInst;
    const activeTorsoInst = isLow ? torsoLowInst : torsoInst;
    const activeIzarInst = isLow ? izarLowInst : izarInst;
    const activeThobeInst = isLow ? thobeLowInst : thobeInst;
    const activeThobeLowerInst = isLow ? thobeLowerLowInst : thobeLowerInst;
    const activeTrouserPelvisInst = isLow ? trouserPelvisLowInst : trouserPelvisInst;
    const activeAbayaInst = isLow ? abayaLowInst : abayaInst;
    const activeAbayaLowerInst = isLow ? abayaLowerLowInst : abayaLowerInst;
    const activeLowerInst = isLow ? lowerLowInst : lowerInst;
    const activeHijabInst = isLow ? hijabLowInst : hijabInst;
    const activeKhimarInst = isLow ? khimarLowInst : khimarInst;
    const activeArmLInst = isLow ? armLLowInst : armLInst;
    const activeArmRInst = isLow ? armRLowInst : armRInst;
    const activeHandLInst = isLow ? handLLowInst : handLInst;
    const activeHandRInst = isLow ? handRLowInst : handRInst;
    const activeLegLInst = isLow ? legLLowInst : legLInst;
    const activeLegRInst = isLow ? legRLowInst : legRInst;

    _pIdx = idx;
    _pWx = wx;
    _pWy = wy + walkBob * s.heightScale;
    _pWz = wz;
    _pYaw = yaw;
    _pCosY = Math.cos(yaw);
    _pSinY = Math.sin(yaw);
    _pScH = s.heightScale;
    _pScW = s.widthScale;

    const usesShemagh = !s.isFemale && s.maleHeadgear === 'shemagh';
    const showTaqiyah = !s.isFemale && s.hasTaqiyah ? 1 : 0;
    const showFullBeard = !s.isFemale && s.facialHair === 'full_beard' ? 1 : 0;
    const showLightBeard = !s.isFemale && s.facialHair === 'light_beard' ? 1 : 0;
    const showMustache = !s.isFemale && s.facialHair === 'mustache' ? 1 : 0;
    const showHijab = s.isFemale ? 1 : 0;
    const showNiqab =
      s.isFemale &&
      (s.femaleStyle === 'abaya_niqab' || s.femaleStyle === 'female_ihram_niqab') &&
      !s.isChild
        ? 1
        : 0;
    const sArmX = s.isFemale ? 0.164 : 0.192;
    const sArmSitX = s.isFemale ? 0.164 : 0.190;
    const usesShirtTorso = !s.isFemale && s.maleOutfit === 'shirt_trousers';
    const usesSuitJacket = !s.isFemale && s.maleOutfit === 'formal_suit';
    const usesTrousers =
      !s.isFemale &&
      !s.isIhram &&
      (s.maleOutfit === 'shirt_trousers' ||
        s.maleOutfit === 'tshirt_jeans' ||
        s.maleOutfit === 'formal_suit' ||
        s.maleOutfit === 'tracksuit');
    const ss = !s.isFemale && s.shortSleeves ? 1 : 0;

    const placeTorso = (ly: number, lz: number, rx: number, hideFemaleTorso = false) => {
      if (isLow) {
        if (s.isFemale && hideFemaleTorso) {
          placeR(activeTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        } else {
          placeR(activeTorsoInst, 0, ly, lz, rx, 0, 0, 1, 1, 1);
        }
        return;
      }
      if (s.isFemale && hideFemaleTorso) {
        placeR(torsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeR(shirtTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeR(suitJacketInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      } else if (usesShirtTorso) {
        placeR(torsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeR(shirtTorsoInst, 0, ly, lz, rx, 0, 0, 1, 1, 1);
        placeR(suitJacketInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      } else if (usesSuitJacket) {
        placeR(torsoInst, 0, ly, lz, rx, 0, 0, 1, 1, 1);
        placeR(shirtTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeR(suitJacketInst, 0, ly, lz, rx, 0, 0, 1, 1, 1);
      } else {
        placeR(torsoInst, 0, ly, lz, rx, 0, 0, 1, 1, 1);
        placeR(shirtTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeR(suitJacketInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      }
    };

    const placeHeadBlock = (hy: number, hz: number, hrx: number, hry: number) => {
      placeR(activeHeadInst, 0, hy, hz, hrx, hry, 0, 1, 1, 1);
      placeR(activeHijabInst, 0, hy, hz, hrx, hry, 0, showHijab, showHijab, showHijab);
      if (isLow) return;
      if (showFaceDetails) {
        placeR(faceScleraInst, 0, hy, hz, hrx, hry, 0, 1, 1, 1);
        placeR(faceInst, 0, hy, hz, hrx, hry, 0, 1, 1, 1);
        placeR(faceGlintInst, 0, hy, hz, hrx, hry, 0, 1, 1, 1);
        placeR(faceLipsInst, 0, hy, hz, hrx, hry, 0, 1, 1, 1);
        if (!faceActive[idx]) {
          faceActive[idx] = 1;
          faceCount++;
        }
        faceDirty = true;
      } else if (faceActive[idx] || prevLod !== 0) {
        faceScleraInst.setMatrixAt(idx, _zeroMat);
        faceInst.setMatrixAt(idx, _zeroMat);
        faceGlintInst.setMatrixAt(idx, _zeroMat);
        faceLipsInst.setMatrixAt(idx, _zeroMat);
        if (faceActive[idx]) {
          faceActive[idx] = 0;
          faceCount--;
        }
        faceDirty = true;
      }
      placeR(niqabInst, 0, hy, hz, hrx, hry, 0, showNiqab, showNiqab, showNiqab);
      if (s.isFemale) {
        placeR(hairInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeR(shortHairInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeR(taqiyahInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeR(shemaghInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeR(agalInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeR(beardInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeR(lightBeardInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeR(mustacheInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        return;
      }
      if (usesShemagh) {
        placeR(hairInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeR(shortHairInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeR(taqiyahInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeR(shemaghInst, 0, hy, hz, hrx, hry, 0, 1, 1, 1);
        placeR(agalInst, 0, hy, hz, hrx, hry, 0, 1, 1, 1);
      } else {
        placeR(shemaghInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeR(agalInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        if (!s.isIhram) {
          placeR(hairInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          placeR(shortHairInst, 0, hy, hz, hrx, hry, 0, 1, 1, 1);
        } else {
          placeR(hairInst, 0, hy, hz, hrx, hry, 0, 1, 1, 1);
          placeR(shortHairInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        }
        placeR(taqiyahInst, 0, hy + 0.004, hz, hrx, hry, 0, showTaqiyah, showTaqiyah, showTaqiyah);
      }
      placeR(beardInst, 0, hy, hz, hrx, hry, 0, showFullBeard, showFullBeard, showFullBeard);
      placeR(lightBeardInst, 0, hy, hz, hrx, hry, 0, showLightBeard, showLightBeard, showLightBeard);
      placeR(mustacheInst, 0, hy, hz, hrx, hry, 0, showMustache, showMustache, showMustache);
    };

    if (isWalkingMode) {
      placeR(activeLowerInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeR(activeThobeLowerInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeR(activeAbayaLowerInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);

      const leanX = s.isElderly ? 0.14 : 0.02;
      const leanZ = leanX * 0.35;
      const legSwing = s.isFemale ? walkSwing * 0.14 : walkSwing;
      const armSwing = s.isFemale ? walkSwing * 0.35 : walkSwing * 0.72;

      placeTorso(1.16, leanZ, leanX, true);
      placeHeadBlock(1.56, leanZ * 1.45 + (s.isFemale ? 0.01 : 0), leanX * 0.4, 0);

      if (s.isFemale) {
        placeR(activeAbayaInst, 0, 0, 0, 0, 0, 0, 1, 1, 1);
        placeR(activeKhimarInst, 0, 1.345, leanZ * 1.15, leanX * 0.45, 0, 0, 1, 1, 1);
        placeR(activeIzarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeR(activeThobeInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeR(activeTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        if (!isLow) {
          placeR(trouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          placeR(trouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        }
        placeR(activeLegLInst, 0.072, 0.80, 0, legSwing, 0, 0, 0.74, 1.0, 0.74);
        placeR(activeLegRInst, -0.072, 0.80, 0, -legSwing, 0, 0, 0.74, 1.0, 0.74);
      } else if (s.isIhram) {
        placeR(activeAbayaInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeR(activeKhimarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeR(activeIzarInst, 0, 0, 0, 0, 0, 0, 1, 1, 1);
        placeR(activeThobeInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeR(activeTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        if (!isLow) {
          placeR(trouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          placeR(trouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        }
        placeR(activeLegLInst, 0.092, 0.80, 0, legSwing, 0, 0, 1, 1, 1);
        placeR(activeLegRInst, -0.092, 0.80, 0, -legSwing, 0, 0, 1, 1, 1);
      } else if (usesTrousers) {
        placeR(activeAbayaInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeR(activeKhimarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeR(activeIzarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeR(activeThobeInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeR(activeTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 1, 1, 1);
        if (isLow) {
          placeR(activeLegLInst, 0.092, 0.80, 0, legSwing, 0, 0, 1, 1, 1);
          placeR(activeLegRInst, -0.092, 0.80, 0, -legSwing, 0, 0, 1, 1, 1);
        } else {
          placeR(legLInst, 0.092, 0.80, 0, legSwing, 0, 0, 0.92, 1, 0.92);
          placeR(legRInst, -0.092, 0.80, 0, -legSwing, 0, 0, 0.92, 1, 0.92);
          placeR(trouserLegLInst, 0.092, 0.80, 0, legSwing, 0, 0, 1, 1, 1);
          placeR(trouserLegRInst, -0.092, 0.80, 0, -legSwing, 0, 0, 1, 1, 1);
        }
      } else {
        placeR(activeAbayaInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeR(activeKhimarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeR(activeIzarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeR(activeThobeInst, 0, 0, 0, 0, 0, 0, 1, 1, 1);
        placeR(activeTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        if (!isLow) {
          placeR(trouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          placeR(trouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        }
        placeR(activeLegLInst, 0.092, 0.80, 0, legSwing, 0, 0, 1, 1, 1);
        placeR(activeLegRInst, -0.092, 0.80, 0, -legSwing, 0, 0, 1, 1, 1);
      }

      const wArmY = s.isFemale ? 1.348 : 1.375;
      placeR(activeArmLInst, sArmX, wArmY, leanZ, -armSwing + leanX * 0.4, 0, 0.06, 1, 1, 1);
      placeR(activeHandLInst, sArmX, wArmY, leanZ, -armSwing + leanX * 0.4, 0, 0.06, 1, 1, 1);
      if (!isLow) placeR(shortSleeveLInst, sArmX, wArmY, leanZ, -armSwing + leanX * 0.4, 0, 0.06, ss, ss, ss);

      const rightPitch = s.isElderly ? -0.35 + armSwing * 0.3 : armSwing + leanX * 0.4;
      placeR(activeArmRInst, -sArmX, wArmY, leanZ, rightPitch, 0, -0.06, 1, 1, 1);
      placeR(activeHandRInst, -sArmX, wArmY, leanZ, rightPitch, 0, -0.06, 1, 1, 1);
      if (!isLow) {
        placeR(shortSleeveRInst, -sArmX, wArmY, leanZ, rightPitch, 0, -0.06, ss, ss, ss);
        if (s.isElderly) {
          placeR(caneInst, -0.23, 0.43, 0.19 + armSwing * 0.08, 0.08, 0, 0, 1, 1, 1);
          if (!caneActive[idx]) {
            caneActive[idx] = 1;
            caneCount++;
          }
        } else {
          placeR(caneInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          if (caneActive[idx]) {
            caneActive[idx] = 0;
            caneCount--;
          }
        }
      }
      return;
    }

    // Praying mode (2 or 4 Rak'ahs in Al-Rawdah & All Interior Prayer Halls)
    if (!isLow) {
      placeR(caneInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      if (caneActive[idx]) {
        caneActive[idx] = 0;
        caneCount--;
      }
    }
    const evalPose = evaluateNabawiSalahCycle(prayProgress, e.rakahs, _salahPose);
    const takbirRaise = kneelOverride >= 0 ? 0 : evalPose.takbirRaise;
    const qiyamFold = kneelOverride >= 0 ? 0 : evalPose.qiyamFold;
    const rukuAmt = kneelOverride >= 0 ? 0 : evalPose.rukuAmt;
    const kneelAmt = kneelOverride >= 0 ? kneelOverride : evalPose.kneelAmt;
    const sujoodAmt = kneelOverride >= 0 ? 0 : evalPose.sujoodAmt;
    const tasleemYaw = kneelOverride >= 0 ? 0 : evalPose.tasleemYaw;

    // Smooth continuous transition between kneeling/sitting and upright standing (zero frame snap)
    if (kneelAmt < 0.52) {
      const standBlend = kneelAmt > 0.005 ? kneelAmt / 0.52 : 0;
      placeR(activeLowerInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeR(activeAbayaInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeR(activeThobeInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      const hipBackZ = -0.10 * rukuAmt - 0.14 * standBlend;
      const legRx = -0.14 * rukuAmt - 0.58 * standBlend;
      const hipPivotY = 0.85;
      const hipTargetY = 0.85 - 0.025 * rukuAmt - 0.28 * standBlend;
      const hipGarmentY = hipTargetY - hipPivotY * Math.cos(legRx);
      const hipGarmentZ = hipBackZ - hipPivotY * Math.sin(legRx);

      if (s.isFemale) {
        placeR(activeLegLInst, 0.072, hipTargetY - 0.05, hipBackZ, legRx, 0, 0, 0.74, 1.0 - 0.22 * standBlend, 0.74);
        placeR(activeLegRInst, -0.072, hipTargetY - 0.05, hipBackZ, legRx, 0, 0, 0.74, 1.0 - 0.22 * standBlend, 0.74);
        placeR(activeIzarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeR(activeThobeLowerInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeR(activeTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        if (!isLow) {
          placeR(trouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          placeR(trouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        }
        placeR(activeAbayaLowerInst, 0, hipGarmentY, hipGarmentZ, legRx, 0, 0, 1, 1 - 0.16 * standBlend, 1);
      } else {
        placeR(activeAbayaLowerInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        if (s.isIhram) {
          placeR(activeLegLInst, 0.092, hipTargetY - 0.05, hipBackZ, legRx, 0, 0, 1, 1 - 0.22 * standBlend, 1);
          placeR(activeLegRInst, -0.092, hipTargetY - 0.05, hipBackZ, legRx, 0, 0, 1, 1 - 0.22 * standBlend, 1);
          placeR(activeIzarInst, 0, hipGarmentY, hipGarmentZ, legRx, 0, 0, 1, 1 - 0.16 * standBlend, 1);
          placeR(activeThobeLowerInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          placeR(activeTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          if (!isLow) {
            placeR(trouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
            placeR(trouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          }
        } else if (usesTrousers) {
          if (isLow) {
            placeR(activeLegLInst, 0.092, hipTargetY - 0.05, hipBackZ, legRx, 0, 0, 1, 1 - 0.22 * standBlend, 1);
            placeR(activeLegRInst, -0.092, hipTargetY - 0.05, hipBackZ, legRx, 0, 0, 1, 1 - 0.22 * standBlend, 1);
          } else {
            placeR(legLInst, 0.092, hipTargetY - 0.05, hipBackZ, legRx, 0, 0, 0.92, 1 - 0.22 * standBlend, 0.92);
            placeR(legRInst, -0.092, hipTargetY - 0.05, hipBackZ, legRx, 0, 0, 0.92, 1 - 0.22 * standBlend, 0.92);
            placeR(trouserLegLInst, 0.092, hipTargetY - 0.05, hipBackZ, legRx, 0, 0, 1, 1 - 0.22 * standBlend, 1);
            placeR(trouserLegRInst, -0.092, hipTargetY - 0.05, hipBackZ, legRx, 0, 0, 1, 1 - 0.22 * standBlend, 1);
          }
          placeR(activeIzarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          placeR(activeThobeLowerInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          placeR(activeTrouserPelvisInst, 0, hipGarmentY, hipGarmentZ, legRx, 0, 0, 1, 1 - 0.16 * standBlend, 1);
        } else {
          placeR(activeLegLInst, 0.092, hipTargetY - 0.05, hipBackZ, legRx, 0, 0, 1, 1 - 0.22 * standBlend, 1);
          placeR(activeLegRInst, -0.092, hipTargetY - 0.05, hipBackZ, legRx, 0, 0, 1, 1 - 0.22 * standBlend, 1);
          placeR(activeIzarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          placeR(activeThobeLowerInst, 0, hipGarmentY, hipGarmentZ, legRx, 0, 0, 1, 1 - 0.16 * standBlend, 1);
          placeR(activeTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          if (!isLow) {
            placeR(trouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
            placeR(trouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          }
        }
      }

      const bend = rukuAmt * 1.38 + 0.03 * qiyamFold + 0.36 * standBlend + breathe * 0.6;
      const waistY = 0.91 - 0.07 * rukuAmt - 0.30 * standBlend;
      const waistZ = hipBackZ - 0.015 * rukuAmt;
      const torsoDist = 0.23 - 0.01 * rukuAmt;
      const torsoY = waistY + torsoDist * Math.cos(bend);
      const torsoZ = waistZ + torsoDist * Math.sin(bend);
      placeTorso(torsoY, torsoZ, bend, false);

      const headRx = bend * 0.82 + 0.09 * qiyamFold;
      const headY = waistY + 0.48 * Math.cos(bend) + 0.165 * Math.cos(headRx);
      const headZ = waistZ + 0.48 * Math.sin(bend) + 0.165 * Math.sin(headRx) + (s.isFemale ? 0.008 : 0);
      placeHeadBlock(headY, headZ, headRx, 0);
      const khimarY = waistY + 0.415 * Math.cos(bend);
      const khimarZ = waistZ + 0.415 * Math.sin(bend);
      placeR(activeKhimarInst, 0, khimarY, khimarZ, bend * 0.85, 0, 0, showHijab, showHijab, showHijab);

      const shY = waistY + 0.425 * Math.cos(bend);
      const shZ = waistZ + 0.425 * Math.sin(bend);
      const armSy = THREE.MathUtils.lerp(1.0, 0.72, qiyamFold);
      const armRx = -2.20 * takbirRaise - 0.62 * qiyamFold + 0.66 * rukuAmt - 0.38 * standBlend;
      const neutralWeight = Math.max(0, 1 - takbirRaise - qiyamFold - rukuAmt);
      const armRzL = 0.06 * neutralWeight + 0.16 * takbirRaise - 0.60 * qiyamFold - 0.18 * rukuAmt + 0.08 * standBlend;
      const armRzR = -0.06 * neutralWeight - 0.16 * takbirRaise + 0.60 * qiyamFold + 0.18 * rukuAmt - 0.08 * standBlend;
      placeR(activeArmLInst, sArmX, shY, shZ, armRx, 0, armRzL, 1, armSy, 1);
      if (!isLow) placeR(shortSleeveLInst, sArmX, shY, shZ, armRx, 0, armRzL, ss, ss * armSy, ss);
      placeR(activeHandLInst, sArmX, shY, shZ, armRx, 0, armRzL, 1, armSy, 1);
      placeR(activeArmRInst, -sArmX, shY, shZ, armRx - 0.04 * qiyamFold, 0, armRzR, 1, armSy, 1);
      if (!isLow) placeR(shortSleeveRInst, -sArmX, shY, shZ, armRx - 0.04 * qiyamFold, 0, armRzR, ss, ss * armSy, ss);
      placeR(activeHandRInst, -sArmX, shY, shZ, armRx - 0.04 * qiyamFold, 0, armRzR, 1, armSy, 1);
    } else {
      const liftT = sujoodAmt <= 0.02 ? THREE.MathUtils.clamp((1 - kneelAmt) / 0.48, 0, 1) : 0;
      placeR(activeIzarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeR(activeThobeInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeR(activeThobeLowerInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeR(activeTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      if (!isLow) {
        placeR(trouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        placeR(trouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      }
      placeR(activeAbayaInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeR(activeAbayaLowerInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeR(activeLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeR(activeLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);

      const hipY = THREE.MathUtils.lerp(0.28 + liftT * 0.28, 0.21, sujoodAmt);
      const hipZ = THREE.MathUtils.lerp(-0.08 * liftT, -0.20, sujoodAmt);
      placeR(activeLowerInst, 0, 0, hipZ, 0, 0, 0, 1, 1 + liftT * 0.35, 1);

      const bend = THREE.MathUtils.lerp(0.05 + liftT * 0.32 + breathe, 1.78 + breathe * 0.2, sujoodAmt);
      const torsoDist = THREE.MathUtils.lerp(0.24, 0.20, sujoodAmt);
      const torsoY = hipY + torsoDist * Math.cos(bend);
      const torsoZ = hipZ + torsoDist * Math.sin(bend);
      placeTorso(torsoY, torsoZ, bend, false);

      const headRx = THREE.MathUtils.lerp(0.12 + liftT * 0.16, 1.48, sujoodAmt);
      const neckDist = THREE.MathUtils.lerp(0.475, 0.45, sujoodAmt);
      const headY = hipY + neckDist * Math.cos(bend) + 0.165 * Math.cos(headRx);
      const headZ = hipZ + neckDist * Math.sin(bend) + 0.165 * Math.sin(headRx) + (s.isFemale ? 0.008 : 0);
      placeHeadBlock(headY, headZ, headRx, tasleemYaw);
      const khimarY = hipY + 0.40 * Math.cos(bend);
      const khimarZ = hipZ + 0.40 * Math.sin(bend);
      placeR(activeKhimarInst, 0, khimarY, khimarZ, bend * 0.85, 0, 0, showHijab, showHijab, showHijab);

      const shDist = THREE.MathUtils.lerp(0.42, 0.40, sujoodAmt);
      const shY = hipY + shDist * Math.cos(bend);
      const shZ = hipZ + shDist * Math.sin(bend);
      const armSy = THREE.MathUtils.lerp(1.0, 0.60, sujoodAmt);
      const armRx = THREE.MathUtils.lerp(-0.62 + liftT * 0.24, -0.12, sujoodAmt);
      const armRyL = -1.14 * sujoodAmt;
      const armRyR = 1.14 * sujoodAmt;
      const armRzL = THREE.MathUtils.lerp(0.08 * liftT, 1.20, sujoodAmt);
      const armRzR = THREE.MathUtils.lerp(-0.08 * liftT, -1.20, sujoodAmt);
      placeR(activeArmLInst, sArmSitX, shY, shZ, armRx, armRyL, armRzL, 1, armSy, 1);
      if (!isLow) placeR(shortSleeveLInst, sArmSitX, shY, shZ, armRx, armRyL, armRzL, ss, ss * armSy, ss);
      placeR(activeHandLInst, sArmSitX, shY, shZ, armRx, armRyL, armRzL, 1, armSy, 1);
      placeR(activeArmRInst, -sArmSitX, shY, shZ, armRx, armRyR, armRzR, 1, armSy, 1);
      if (!isLow) placeR(shortSleeveRInst, -sArmSitX, shY, shZ, armRx, armRyR, armRzR, ss, ss * armSy, ss);
      placeR(activeHandRInst, -sArmSitX, shY, shZ, armRx, armRyR, armRzR, 1, armSy, 1);
    }
  };

  const flush = () => {
    const highEnd = highDirty ? findLastActiveIndexPlus1(activeBucket, 1, highCount) : -1;
    const faceEnd = faceDirty ? findLastActiveIndexPlus1(faceActive, 1, faceCount) : -1;
    const caneEnd = highDirty ? findLastActiveIndexPlus1(caneActive, 1, caneCount) : -1;
    const lowEnd = lowDirty ? findLastActiveIndexPlus1(activeBucket, 2, lowCount) : -1;

    if (highDirty || faceDirty) {
      const hasHigh = highCount > 0;
      const hasFace = faceCount > 0;
      const hasCane = caneCount > 0;
      for (let k = 0; k < highList.length; k++) {
        const im = highList[k];
        if (
          im === faceScleraInst ||
          im === faceInst ||
          im === faceGlintInst ||
          im === faceLipsInst
        ) {
          if (faceDirty) {
            im.visible = hasFace;
            im.count = Math.max(0, faceEnd);
            im.instanceMatrix.needsUpdate = true;
          }
        } else if (im === caneInst) {
          if (highDirty) {
            im.visible = hasCane;
            im.count = Math.max(0, caneEnd);
            im.instanceMatrix.needsUpdate = true;
          }
        } else if (highDirty) {
          im.visible = hasHigh;
          im.count = Math.max(0, highEnd);
          im.instanceMatrix.needsUpdate = true;
        }
      }
    }
    if (lowDirty) {
      const hasLow = lowCount > 0;
      for (let k = 0; k < lowList.length; k++) {
        const im = lowList[k];
        im.visible = hasLow;
        im.count = Math.max(0, lowEnd);
        im.instanceMatrix.needsUpdate = true;
      }
    }

    highDirty = false;
    faceDirty = false;
    lowDirty = false;
  };

  const update = (
    simTime: number,
    frameCount: number,
    camX: number,
    camY: number,
    camZ: number,
    frustum: THREE.Frustum | null,
    getGroundY: (x: number, z: number) => number,
    resolveObstacles: (pos: THREE.Vector3, r: number) => void
  ) => {
    if (total === 0) return;

    for (let i = 0; i < total; i++) {
      const e = entries[i];
      const modT = (((simTime + e.anchorShift + e.walkInDur) % e.slotPeriod) + e.slotPeriod) % e.slotPeriod;

      if (modT > e.activeTotalDur) {
        if (lodState[i] !== 2) hideAt(i);
        continue;
      }

      const bdx = e.boundCx - camX;
      const bdz = e.boundCz - camZ;
      const maxReach = e.boundR + 95.0;
      if (bdx * bdx + bdz * bdz > maxReach * maxReach) {
        if (lodState[i] !== 2) hideAt(i);
        continue;
      }

      let px = e.slotX;
      let pz = e.slotZ;
      let py = e.slotY;
      let yaw = 0;
      let isWalkingMode = false;
      let walkSwing = 0;
      let walkBob = 0;
      let prayProgress = 0;
      let kneelOverride = -1;

      const prayStart = e.walkInDur + e.turnInDur;
      const prayEnd = prayStart + e.prayDur;
      const standEnd = prayEnd + standUpDur;
      const leaveStart = e.walkInDur + e.stayEnd;

      if (modT < e.walkInDur) {
        isWalkingMode = true;
        const u = modT / e.walkInDur;
        sampleOpenPath(e.walkInPts, e.walkInDists, e.walkInTotal, u, _crowdPos);
        sampleOpenPath(e.walkInPts, e.walkInDists, e.walkInTotal, Math.min(1, u + 0.02), _crowdNext);
        resolveObstacles(_crowdPos, 0.44);
        px = _crowdPos.x;
        pz = _crowdPos.z;
        py = getGroundY(px, pz);
        const dxW = _crowdNext.x - _crowdPos.x;
        const dzW = _crowdNext.z - _crowdPos.z;
        yaw = dxW * dxW + dzW * dzW > 1e-5 ? Math.atan2(dxW, dzW) : e.entryYaw;
        const ramp = Math.min(1, u * 8, (1 - u) * 8);
        const freq = e.seed.isElderly ? 4.2 : 5.1;
        const amp = (e.seed.isElderly ? 0.21 : 0.29) * ramp;
        walkSwing = Math.sin(simTime * freq + e.seed.strideOffset) * amp;
        walkBob = Math.abs(Math.cos(simTime * freq + e.seed.strideOffset)) * 0.036 * ramp;
      } else if (modT < prayStart) {
        const turnU = (modT - e.walkInDur) / e.turnInDur;
        yaw = lerpAngle(e.entryYaw, 0, THREE.MathUtils.smoothstep(turnU, 0, 1));
        prayProgress = 0;
      } else if (modT < prayEnd) {
        yaw = 0;
        const rawP = (modT - prayStart) / e.prayDur;
        // Stop cleanly right after Tasleem Left finishes while still seated in Tashahhud
        prayProgress = rawP * (e.rakahs === 4 ? 0.9835 : 0.968);
      } else if (modT < standEnd) {
        // Smooth unhurried stand-up from Tashahhud after Tasleem
        yaw = 0;
        const standU = (modT - prayEnd) / standUpDur;
        kneelOverride = 1 - THREE.MathUtils.smoothstep(standU, 0.04, 0.96);
        prayProgress = 1;
      } else if (modT < leaveStart) {
        // Upright turn toward clear aisle before walking out on foot
        const turnU = (modT - standEnd) / turnOutDur;
        yaw = lerpAngle(0, e.exitYaw, THREE.MathUtils.smoothstep(turnU, 0.06, 0.94));
        kneelOverride = 0;
        prayProgress = 1;
      } else {
        isWalkingMode = true;
        const u = (modT - leaveStart) / e.walkOutDur;
        sampleOpenPath(e.walkOutPts, e.walkOutDists, e.walkOutTotal, u, _crowdPos);
        sampleOpenPath(e.walkOutPts, e.walkOutDists, e.walkOutTotal, Math.min(1, u + 0.02), _crowdNext);
        resolveObstacles(_crowdPos, 0.44);
        px = _crowdPos.x;
        pz = _crowdPos.z;
        py = getGroundY(px, pz);
        const dxW = _crowdNext.x - _crowdPos.x;
        const dzW = _crowdNext.z - _crowdPos.z;
        yaw = dxW * dxW + dzW * dzW > 1e-5 ? Math.atan2(dxW, dzW) : e.exitYaw;
        const ramp = Math.min(1, u * 8, (1 - u) * 8);
        const freq = e.seed.isElderly ? 4.2 : 5.1;
        const amp = (e.seed.isElderly ? 0.21 : 0.29) * ramp;
        walkSwing = Math.sin(simTime * freq + e.seed.strideOffset) * amp;
        walkBob = Math.abs(Math.cos(simTime * freq + e.seed.strideOffset)) * 0.036 * ramp;
      }

      let lod: 0 | 1 | 2 = 0;
      let showFace = false;
      const dx = px - camX;
      const dy = py - camY;
      const dz = pz - camZ;
      const horizSq = dx * dx + dz * dz;
      const dist3Sq = horizSq + dy * dy;

      if (horizSq > INT_ACTIVE_CULL_HORIZ_SQ || dist3Sq > INT_ACTIVE_CULL_3D_SQ) {
        lod = 2;
      } else if (frustum) {
        _frustumSphere.center.set(px, py + 0.85, pz);
        if (!frustum.intersectsSphere(_frustumSphere)) lod = 2;
      }

      if (lod !== 2) {
        if (dist3Sq >= LOD_MID_DIST_SQ) {
          lod = 1;
        } else {
          showFace = dist3Sq < FACE_DETAIL_DIST_SQ;
        }
      }

      if (lod === 2) {
        if (lodState[i] !== 2) hideAt(i);
        continue;
      }
      if (lod === 0 || lodState[i] !== lod || (lod === 1 && (i + frameCount) % 2 === 0)) {
        const breathe = Math.sin(simTime * 2.2 + e.seed.phase * 10) * 0.015;
        writeAgent(
          i,
          e,
          px,
          py,
          pz,
          yaw,
          isWalkingMode,
          walkSwing,
          walkBob,
          prayProgress,
          kneelOverride,
          breathe,
          lod,
          showFace
        );
      }
    }

    flush();
  };

  return { update };
}

export function createNabawiCrowdSystem(opts: NabawiCrowdInitOptions): NabawiCrowdSystemHandles {
  const {
    root,
    maxAniso,
    wallAabbs,
    circleCols,
    umbrellaCoords,
    fountainCoords,
    extZamzamSpots,
    interiorColCoords,
    courtyardCenters,
  } = opts;

  const D = NABAWI_DIMENSIONS;
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const sharedAssets: SharedCharacterAssetsHandle = acquireSharedCharacterAssets(maxAniso);
  const { charTextures, crowdGeos, crowdLowGeos } = sharedAssets;

  const mats: CrowdSharedMaterials = {
    skinBaseMat: track(new THREE.MeshLambertMaterial({ color: 0xffffff, map: charTextures.skinColorMap })),
    clothBaseMat: track(
      new THREE.MeshLambertMaterial({
        color: 0xffffff,
        map: charTextures.abayaColorMap,
        bumpMap: charTextures.abayaBumpMap,
        bumpScale: 0.017,
      })
    ),
    ihramBaseMat: track(
      new THREE.MeshLambertMaterial({
        color: 0xffffff,
        map: charTextures.ihramColorMap,
        bumpMap: charTextures.ihramBumpMap,
        bumpScale: 0.018,
      })
    ),
    hairBaseMat: track(
      new THREE.MeshLambertMaterial({
        color: 0xffffff,
        bumpMap: charTextures.hairBumpMap,
        bumpScale: 0.01,
      })
    ),
    faceFeatureMat: track(new THREE.MeshLambertMaterial({ color: 0x1a120f })),
    faceScleraMat: track(new THREE.MeshLambertMaterial({ color: 0xfafaf8 })),
    faceGlintMat: track(new THREE.MeshBasicMaterial({ color: 0xffffff })),
    faceLipMat: track(new THREE.MeshLambertMaterial({ color: 0xb26c60 })),
    sandalMat: track(new THREE.MeshLambertMaterial({ color: 0x5c3a21 })),
    shoeBaseMat: track(new THREE.MeshLambertMaterial({ color: 0xffffff })),
    caneMat: track(new THREE.MeshLambertMaterial({ color: 0x6b4423 })),
    agalMat: track(new THREE.MeshLambertMaterial({ color: 0x111116 })),
    cupMat: track(new THREE.MeshLambertMaterial({ color: 0xf8fafc })),
    mushafPagesMat: track(new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.78, metalness: 0.02 })),
    contactShadowMat: track(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        map: charTextures.contactShadowMap,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      })
    ),
    caneGeo: track(new THREE.CylinderGeometry(0.016, 0.013, 0.86, 6)),
    cupGeo: track(new THREE.CylinderGeometry(0.038, 0.025, 0.095, 8)),
    mushafCoverGeo: track(
      mergePartGeometries([
        (() => {
          const g = new THREE.BoxGeometry(0.15, 0.014, 0.21);
          g.rotateZ(-0.36);
          g.translate(-0.07, 0.02, 0);
          return g;
        })(),
        (() => {
          const g = new THREE.BoxGeometry(0.15, 0.014, 0.21);
          g.rotateZ(0.36);
          g.translate(0.07, 0.02, 0);
          return g;
        })(),
      ])
    ),
    mushafPagesGeo: track(
      mergePartGeometries([
        (() => {
          const g = new THREE.BoxGeometry(0.138, 0.02, 0.195);
          g.rotateZ(-0.34);
          g.translate(-0.066, 0.032, 0);
          return g;
        })(),
        (() => {
          const g = new THREE.BoxGeometry(0.138, 0.02, 0.195);
          g.rotateZ(0.34);
          g.translate(0.066, 0.032, 0);
          return g;
        })(),
      ])
    ),
    rehalGeo: track(
      mergePartGeometries([
        (() => {
          const g = new THREE.BoxGeometry(0.28, 0.018, 0.26);
          g.rotateX(0.68);
          g.translate(0, 0.11, 0);
          return g;
        })(),
        (() => {
          const g = new THREE.BoxGeometry(0.28, 0.018, 0.26);
          g.rotateX(-0.68);
          g.translate(0, 0.11, 0);
          return g;
        })(),
      ])
    ),
  };

  const crowdRoot = new THREE.Group();
  crowdRoot.name = 'nabawiCrowdRoot';
  root.add(crowdRoot);

  const exteriorGroup = new THREE.Group();
  exteriorGroup.name = 'nabawiExteriorCrowd';
  crowdRoot.add(exteriorGroup);

  const interiorGroup = new THREE.Group();
  interiorGroup.name = 'nabawiInteriorCrowd';
  interiorGroup.visible = false;
  crowdRoot.add(interiorGroup);

  // Fast spatial helpers
  const isInCourtyard = (x: number, z: number, margin = 0): boolean => {
    for (let i = 0; i < courtyardCenters.length; i++) {
      const [cx, cz] = courtyardCenters[i];
      if (Math.abs(x - cx) < 15 - margin && Math.abs(z - cz) < 15 - margin) return true;
    }
    return false;
  };

  const isInRawdah = (x: number, z: number): boolean =>
    x >= D.rawdahMinX && x <= D.rawdahMaxX && z >= D.rawdahMinZ && z <= D.rawdahMaxZ;

  const isOnInteriorMarbleAisle = (x: number, z: number): boolean =>
    (Math.abs(x) < 2.6 && (z < -35 || z > -5)) ||
    (Math.abs(z - 46) < 2.3 && x >= -65 && x <= 9) ||
    Math.abs(z - 12.5) < 2.1;

  const getGroundY = (x: number, z: number): number => {
    if (isInsideNabawiFootprint(x, z, 0)) {
      if (isInRawdah(x, z)) return D.floorY + 0.056;
      if (isInCourtyard(x, z, 0) || isOnInteriorMarbleAisle(x, z)) return D.floorY + 0.050;
      return D.floorY + 0.026;
    }
    const onPlaza =
      Math.abs(x) <= D.plazaHalfW &&
      z >= -D.plazaHalfD + D.plazaCenterZ &&
      z <= D.plazaHalfD + D.plazaCenterZ;
    if (onPlaza) return 0.09;
    return -0.015;
  };

  const isObstacleFree = (x: number, z: number, clearance = 0.72): boolean => {
    for (let i = 0; i < wallAabbs.length; i++) {
      const b = wallAabbs[i];
      if (
        x >= b.minX - clearance &&
        x <= b.maxX + clearance &&
        z >= b.minZ - clearance &&
        z <= b.maxZ + clearance
      ) {
        return false;
      }
    }
    for (let i = 0; i < circleCols.length; i++) {
      const c = circleCols[i];
      const minD = c.r + clearance;
      const dx = x - c.x;
      const dz = z - c.z;
      if (Math.abs(dx) < minD && Math.abs(dz) < minD && dx * dx + dz * dz < minD * minD) {
        return false;
      }
    }
    return true;
  };

  const resolveObstacles = (pos: THREE.Vector3, radius: number) => {
    let rx = pos.x;
    let rz = pos.z;
    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < wallAabbs.length; i++) {
        const b = wallAabbs[i];
        if (
          rx + radius <= b.minX ||
          rx - radius >= b.maxX ||
          rz + radius <= b.minZ ||
          rz - radius >= b.maxZ
        ) {
          continue;
        }
        const cx = THREE.MathUtils.clamp(rx, b.minX, b.maxX);
        const cz = THREE.MathUtils.clamp(rz, b.minZ, b.maxZ);
        const dx = rx - cx;
        const dz = rz - cz;
        const dSq = dx * dx + dz * dz;
        if (dSq > 1e-6) {
          const d = Math.sqrt(dSq);
          if (d < radius) {
            const push = (radius - d) / d;
            rx += dx * push;
            rz += dz * push;
          }
        } else {
          const pL = rx - b.minX;
          const pR = b.maxX - rx;
          const pT = rz - b.minZ;
          const pB = b.maxZ - rz;
          const m = Math.min(pL, pR, pT, pB);
          if (m === pL) rx = b.minX - radius;
          else if (m === pR) rx = b.maxX + radius;
          else if (m === pT) rz = b.minZ - radius;
          else rz = b.maxZ + radius;
        }
      }
      for (let i = 0; i < circleCols.length; i++) {
        const c = circleCols[i];
        const minD = c.r + radius;
        const dx = rx - c.x;
        const dz = rz - c.z;
        if (Math.abs(dx) >= minD || Math.abs(dz) >= minD) continue;
        const dSq = dx * dx + dz * dz;
        if (dSq < minD * minD) {
          const d = Math.sqrt(dSq);
          if (d > 1e-4) {
            const s = minD / d;
            rx = c.x + dx * s;
            rz = c.z + dz * s;
          } else {
            rz = c.z + minD;
          }
        }
      }
    }
    pos.x = rx;
    pos.z = rz;
  };

  // Spatial Safe Spawn Grids guaranteeing >= 0.94m inter-character separation
  const createSafeStaticPlacer = (list: NabawiSeatSeed[]) => {
    const occupied: Array<{ x: number; z: number; r: number }> = [];
    return (
      kind: 'pray' | 'quran' | 'sit' | 'sleep',
      x: number,
      z: number,
      yaw: number,
      salt: number,
      clearance = 0.72,
      minSpacing = MIN_STATIC_SEPARATION,
      archOverride?: CrowdArchetype
    ): boolean => {
      if (!isObstacleFree(x, z, clearance)) return false;
      for (let i = 0; i < occupied.length; i++) {
        const o = occupied[i];
        const req = Math.max(minSpacing, o.r);
        if (Math.abs(x - o.x) < req && Math.abs(z - o.z) < req) {
          const dx = x - o.x;
          const dz = z - o.z;
          if (dx * dx + dz * dz < req * req) return false;
        }
      }
      const gy = getGroundY(x, z);
      list.push(makeSeatSeed(kind, x, gy, z, yaw, salt, archOverride));
      occupied.push({ x, z, r: kind === 'sleep' ? 1.35 : minSpacing });
      return true;
    };
  };

  // =========================================================================
  // 1. EXTERIOR POPULATION (Plazas, Shaded Umbrellas, Fountains & Coolers)
  // =========================================================================
  const extWalkSeeds: WalkingCrowdSeed[] = [];
  const extSeatSeeds: NabawiSeatSeed[] = [];
  const placeExtStatic = createSafeStaticPlacer(extSeatSeeds);
  let extSalt = 100;

  // 1A. Exterior Walkers along open plaza avenues (100% clear of umbrella poles, kiosks, fountains & coolers)
  const extWalkLoops: Array<{ pts: Array<[number, number, number]>; count: number; speed: number; spread: number }> = [
    // Grand North King Fahd Promenade (x = +-6, leading toward Bab King Fahd)
    {
      pts: [
        [-6.5, 0.09, -138],
        [-6.5, 0.09, -104],
        [-6.5, 0.09, -70],
        [6.5, 0.09, -70],
        [6.5, 0.09, -104],
        [6.5, 0.09, -138],
      ],
      count: 24,
      speed: 0.0085,
      spread: 2.2,
    },
    // North outer shaded corridor (z = -119, between umbrella rows -112 & -126)
    {
      pts: [
        [-134, 0.09, -119],
        [-70, 0.09, -119],
        [0, 0.09, -119],
        [70, 0.09, -119],
        [134, 0.09, -119],
        [134, 0.09, -91],
        [70, 0.09, -91],
        [-70, 0.09, -91],
        [-134, 0.09, -91],
      ],
      count: 34,
      speed: 0.0046,
      spread: 2.0,
    },
    // West Plaza & Bab al-Salam / Bab al-Rahmah Approach
    {
      pts: [
        [-148, 0.09, 46],
        [-118, 0.09, 46],
        [-76, 0.09, 46],
        [-76, 0.09, 13.5],
        [-118, 0.09, 13.5],
        [-148, 0.09, 13.5],
      ],
      count: 24,
      speed: 0.0072,
      spread: 2.0,
    },
    // West north-south shaded promenade (x = -119, between umbrella cols -112 & -126)
    {
      pts: [
        [-119, 0.09, -105],
        [-119, 0.09, -42],
        [-119, 0.09, 28],
        [-119, 0.09, 92],
        [-133, 0.09, 92],
        [-133, 0.09, 28],
        [-133, 0.09, -42],
        [-133, 0.09, -105],
      ],
      count: 24,
      speed: 0.0044,
      spread: 1.8,
    },
    // East Plaza & Bab Jibril / Bab al-Baqi' Corridors
    {
      pts: [
        [76, 0.09, 46],
        [118, 0.09, 46],
        [152, 0.09, 46],
        [152, 0.09, -18],
        [118, 0.09, -18],
        [96, 0.09, -18],
        [96, 0.09, 24],
        [76, 0.09, 28],
      ],
      count: 22,
      speed: 0.0068,
      spread: 2.0,
    },
    // South shaded outer promenade (z = 105 & 119)
    {
      pts: [
        [-126, 0.09, 105],
        [-60, 0.09, 105],
        [0, 0.09, 105],
        [60, 0.09, 105],
        [126, 0.09, 105],
        [126, 0.09, 74],
        [0, 0.09, 74],
        [-126, 0.09, 74],
      ],
      count: 22,
      speed: 0.0045,
      spread: 1.8,
    },
    // Baqi' Western Paved Avenue (visitors facing/approaching Bab al-Baqi' & Baqi' gate)
    {
      pts: [
        [176, -0.015, 22],
        [176, -0.015, 52],
        [176, -0.015, 86],
        [182, -0.015, 86],
        [182, -0.015, 52],
        [182, -0.015, 22],
      ],
      count: 14,
      speed: 0.0078,
      spread: 1.2,
    },
  ];

  extWalkLoops.forEach((loop, loopIdx) => {
    for (let k = 0; k < loop.count; k++) {
      const arch = ARCHETYPE_MIX[(extSalt + k) % ARCHETYPE_MIX.length];
      const phase = (k / loop.count + loopIdx * 0.13) % 1;
      const spreadMax = loop.spread;
      const laneSpread = (((k * 7) % 11) / 10 - 0.5) * 2 * spreadMax;
      extWalkSeeds.push(
        makeWalkSeed(
          'plaza_walk',
          arch,
          phase,
          loop.speed * (0.9 + (k % 4) * 0.05),
          extSalt++,
          0,
          0.09,
          0,
          0,
          loop.pts,
          laneSpread
        )
      );
    }
  });

  // 1B. Drinkers at Exterior Drinking Fountains (سبل مياه الشرب) & Zamzam Cooler Stations
  const fountainStep = Math.max(1, Math.floor(fountainCoords.length / 20));
  for (let fi = 0; fi < fountainCoords.length; fi += fountainStep) {
    const [fx, fz] = fountainCoords[fi];
    const ang = ((fi * 1.9) % (Math.PI * 2));
    const dx = fx + Math.sin(ang) * 1.48;
    const dz = fz + Math.cos(ang) * 1.48;
    if (isObstacleFree(dx, dz, 0.45)) {
      const yawToFountain = Math.atan2(fx - dx, fz - dz);
      const arch = ARCHETYPE_MIX[extSalt % ARCHETYPE_MIX.length];
      extWalkSeeds.push(
        makeWalkSeed('zamzam_drinker', arch, ((fi * 23) % 100) / 100, 0, extSalt++, dx, 0.09, dz, yawToFountain)
      );
    }
  }
  const coolerStep = Math.max(1, Math.floor(extZamzamSpots.length / 22));
  for (let ci = 0; ci < extZamzamSpots.length; ci += coolerStep) {
    const sp = extZamzamSpots[ci];
    const frontX = sp.x + Math.sin(sp.rotY) * 1.55;
    const frontZ = sp.z + Math.cos(sp.rotY) * 1.55;
    if (isObstacleFree(frontX, frontZ, 0.45)) {
      const yawToCooler = Math.atan2(sp.x - frontX, sp.z - frontZ);
      const arch = ARCHETYPE_MIX[extSalt % ARCHETYPE_MIX.length];
      extWalkSeeds.push(
        makeWalkSeed('zamzam_drinker', arch, ((ci * 31) % 100) / 100, 0, extSalt++, frontX, 0.09, frontZ, yawToCooler)
      );
    }
  }

  // 1C. Families & Small Groups Sitting Calmly Under Umbrella Shade (Facing Inward Toward Each Other)
  const isFamilySeatClear = (sx: number, sz: number): boolean => {
    if (isInsideNabawiFootprint(sx, sz, 3.0)) return false;
    if (!isObstacleFree(sx, sz, 0.80)) return false;
    for (let i = 0; i < extZamzamSpots.length; i++) {
      const dx = sx - extZamzamSpots[i].x;
      const dz = sz - extZamzamSpots[i].z;
      if (dx * dx + dz * dz < 2.95 * 2.95) return false;
    }
    for (let i = 0; i < fountainCoords.length; i++) {
      const dx = sx - fountainCoords[i][0];
      const dz = sz - fountainCoords[i][1];
      if (dx * dx + dz * dz < 2.75 * 2.75) return false;
    }
    for (let i = 0; i < umbrellaCoords.length; i++) {
      const dx = sx - umbrellaCoords[i][0];
      const dz = sz - umbrellaCoords[i][1];
      if (dx * dx + dz * dz < 1.75 * 1.75) return false;
    }
    return true;
  };

  const groupOffsets: ReadonlyArray<ReadonlyArray<[number, number]>> = [
    [
      [3.15, 2.95],
      [4.55, 3.15],
      [3.75, 4.30],
    ],
    [
      [-3.15, 2.95],
      [-4.55, 3.15],
      [-3.75, 4.30],
    ],
    [
      [3.20, -3.15],
      [4.55, -3.55],
    ],
    [
      [-3.20, -3.15],
      [-4.55, -3.55],
    ],
  ];
  const umbSelectStep = Math.max(1, Math.floor(umbrellaCoords.length / 56));
  for (let ui = 0; ui < umbrellaCoords.length; ui += umbSelectStep) {
    const [ux, uz] = umbrellaCoords[ui];
    for (let attempt = 0; attempt < groupOffsets.length; attempt++) {
      const cluster = groupOffsets[(ui + attempt) % groupOffsets.length];
      let allClear = true;
      let sumX = 0;
      let sumZ = 0;
      for (let m = 0; m < cluster.length; m++) {
        const sx = ux + cluster[m][0];
        const sz = uz + cluster[m][1];
        if (!isFamilySeatClear(sx, sz)) {
          allClear = false;
          break;
        }
        sumX += sx;
        sumZ += sz;
      }
      if (!allClear) continue;

      const centroidX = sumX / cluster.length;
      const centroidZ = sumZ / cluster.length;
      for (let m = 0; m < cluster.length; m++) {
        const sx = ux + cluster[m][0];
        const sz = uz + cluster[m][1];
        const yawTowardGroup =
          Math.atan2(centroidX - sx, centroidZ - sz) + ((m % 2 === 0 ? 1 : -1) * 0.04);
        const arch: CrowdArchetype =
          m === 2
            ? ui % 2 === 0
              ? 'child_m'
              : 'child_f'
            : m === 1
              ? 'woman'
              : ARCHETYPE_MIX[extSalt % ARCHETYPE_MIX.length];
        placeExtStatic('sit', sx, sz, yawTowardGroup, extSalt++, 0.65, 0.96, arch);
      }
      break;
    }
  }

  // =========================================================================
  // 2. INTERIOR POPULATION (Muwajahah, Rawdah, Prayer Rows, Columns, Rear Sleepers)
  // =========================================================================
  const intWalkSeeds: WalkingCrowdSeed[] = [];
  const intSeatSeeds: NabawiSeatSeed[] = [];
  const placeIntStatic = createSafeStaticPlacer(intSeatSeeds);
  let intSalt = 5000;

  // 2A. Al-Muwajahah al-Sharifah Walkers (West -> East calmly passing Sacred Chamber south wall z=52.1)
  // Two lanes flanking pillar [35, 55] at z=53.35 and z=56.65 so nobody clips the pillar
  const muwajahahLoopNorth: Array<[number, number, number]> = [
    [-54, 0.32, 46.0],
    [-12, 0.32, 46.0],
    [8, 0.32, 53.35],
    [28, 0.33, 53.35],
    [35, 0.305, 53.25],
    [45, 0.305, 53.35],
    [59, 0.305, 51.0],
    [59, 0.305, 26.5],
    [16, 0.305, 26.5],
    [-22, 0.305, 26.5],
    [-54, 0.305, 28.5],
  ];
  const muwajahahLoopSouth: Array<[number, number, number]> = [
    [-54, 0.32, 48.0],
    [-8, 0.32, 48.0],
    [10, 0.33, 56.65],
    [35, 0.305, 56.65],
    [47, 0.305, 56.65],
    [58, 0.305, 54.0],
    [58, 0.305, 30.0],
    [-48, 0.305, 30.0],
    [-54, 0.305, 42.0],
  ];
  for (let k = 0; k < 22; k++) {
    intWalkSeeds.push(
      makeWalkSeed(
        'plaza_walk',
        MALE_STYLES_ALL[k % MALE_STYLES_ALL.length],
        k / 22,
        0.0029 + (k % 3) * 0.0002,
        intSalt++,
        0,
        0.31,
        0,
        0,
        muwajahahLoopNorth,
        ((k % 3) - 1) * 0.35
      )
    );
  }
  for (let k = 0; k < 20; k++) {
    intWalkSeeds.push(
      makeWalkSeed(
        'plaza_walk',
        ARCHETYPE_MIX[(k + 1) % ARCHETYPE_MIX.length],
        (k + 0.5) / 20,
        0.0031 + (k % 3) * 0.0002,
        intSalt++,
        0,
        0.31,
        0,
        0,
        muwajahahLoopSouth,
        ((k % 3) - 1) * 0.35
      )
    );
  }

  // 2B. Interior Aisle & Courtyard Walkers (Bab King Fahd North, Central Corridor, West/East Courtyards)
  const intCorridorLoops: Array<{ pts: Array<[number, number, number]>; count: number; speed: number; spread: number }> = [
    // North King Fahd corridor -> central courtyard loop
    {
      pts: [
        [-1.8, 0.32, -62],
        [-1.8, 0.32, -34],
        [-16, 0.32, -25],
        [-16, 0.32, 12.5],
        [16, 0.32, 12.5],
        [16, 0.32, -25],
        [1.8, 0.32, -34],
        [1.8, 0.32, -62],
      ],
      count: 20,
      speed: 0.0048,
      spread: 0.9,
    },
    // Central Transversal Corridor (West Gate Bab al-Rahmah <-> East Gate Bab Jibril)
    {
      pts: [
        [-80, 0.32, 11.4],
        [-35, 0.32, 11.4],
        [0, 0.32, 11.4],
        [35, 0.32, 11.4],
        [80, 0.32, 11.4],
        [80, 0.32, 13.6],
        [35, 0.32, 13.6],
        [0, 0.32, 13.6],
        [-35, 0.32, 13.6],
        [-80, 0.32, 13.6],
      ],
      count: 22,
      speed: 0.0036,
      spread: 0.65,
    },
    // West courtyard perimeter
    {
      pts: [
        [-64, 0.32, -24],
        [-36, 0.32, -24],
        [-36, 0.32, 4],
        [-64, 0.32, 4],
      ],
      count: 10,
      speed: 0.0068,
      spread: 0.9,
    },
    // East courtyard perimeter
    {
      pts: [
        [36, 0.32, -24],
        [64, 0.32, -24],
        [64, 0.32, 4],
        [36, 0.32, 4],
      ],
      count: 10,
      speed: 0.0068,
      spread: 0.9,
    },
  ];
  intCorridorLoops.forEach((loop, loopIdx) => {
    for (let k = 0; k < loop.count; k++) {
      const arch = ARCHETYPE_MIX[(intSalt + k) % ARCHETYPE_MIX.length];
      intWalkSeeds.push(
        makeWalkSeed(
          'plaza_walk',
          arch,
          (k / loop.count + loopIdx * 0.17) % 1,
          loop.speed * (0.9 + (k % 3) * 0.07),
          intSalt++,
          0,
          0.31,
          0,
          0,
          loop.pts,
          ((k % 3) - 1) * loop.spread * 0.5
        )
      );
    }
  });

  // 2C. Al-Rawdah al-Sharifah & 2D. All Interior Prayer Hall Worshippers
  // Worshippers pray 2 or 4 Rak'ahs, stand up smoothly after Tasleem, turn toward clear aisles,
  // walk continuously on foot across the mosque & outside real gates, while replacements arrive smoothly on foot.
  const rawdahSlots: RawdahPrayerSlotSpec[] = [];
  const hallPrayerSlots: RawdahPrayerSlotSpec[] = [];
  const rawdahSlotObstacles: NabawiSeatSeed[] = [];

  const compressWaypoints = (raw: Array<[number, number, number]>): Array<[number, number, number]> => {
    const out: Array<[number, number, number]> = [];
    for (let i = 0; i < raw.length; i++) {
      const pt = raw[i];
      if (out.length === 0) {
        out.push(pt);
        continue;
      }
      const prev = out[out.length - 1];
      if (Math.hypot(pt[0] - prev[0], pt[2] - prev[2]) > 0.35) {
        out.push(pt);
      }
    }
    if (out.length === 1) {
      out.push([out[0][0], out[0][1], out[0][2] - 0.6]);
    }
    return out;
  };

  const buildRawdahCorridorPath = (
    rx: number,
    gy: number,
    rz: number,
    routeKind: number,
    isWalkIn: boolean,
    laneShift: number
  ): Array<[number, number, number]> => {
    const laneSign = isWalkIn ? 1 : -1;
    const corridorShift = laneSign * 0.65 + laneShift * 0.25;
    // Pick clear inter-row aisle between prayer rows AND clear of Ustuwanat Aishah (19,46) & Tawbah (24.8,46)
    const rawAisleZ =
      Math.abs(rz - 46.85) < 0.55 ? 47.77 : rz - 0.90;
    const isDirectNorthRow =
      rz <= 38.0 && (rx < 19.6 || rx > 24.4);
    const eastDikkahEscape = rx >= 24.2 && rz <= 42.6;

    const innerToEdge: Array<[number, number, number]> = [];
    let edgeX = 9.4;
    let edgeZ = rawAisleZ;
    if (isDirectNorthRow || eastDikkahEscape) {
      const exitX = eastDikkahEscape ? 26.25 : rx;
      innerToEdge.push([rx, gy, rz]);
      if (Math.abs(exitX - rx) > 0.25) {
        innerToEdge.push([exitX, gy, rz]);
      }
      edgeX = exitX;
      edgeZ = 33.8 + laneSign * 0.35;
      innerToEdge.push([edgeX, gy, edgeZ]);
    } else {
      edgeX = isWalkIn ? 8.85 : 9.65;
      edgeZ = rawAisleZ + laneSign * 0.14;
      innerToEdge.push([rx, gy, rz]);
      innerToEdge.push([rx, gy, edgeZ]);
      innerToEdge.push([edgeX, gy, edgeZ]);
    }

    const outerPts: Array<[number, number, number]> = [];
    const r = ((routeKind % 5) + 5) % 5;
    if (r === 0) {
      // Bab al-Salam (#1 West gate corridor, continuing out onto shaded western plaza)
      const corZ = 47.0 + corridorShift;
      if (edgeZ < 36) {
        outerPts.push([9.2 + laneSign * 0.35, 0.33, edgeZ]);
        outerPts.push([9.2 + laneSign * 0.35, 0.33, corZ]);
      } else {
        outerPts.push([edgeX, 0.33, corZ]);
      }
      outerPts.push([-24.0, 0.326, corZ]);
      outerPts.push([-56.0, 0.326, corZ]);
      outerPts.push([-72.0, 0.09, 47.0 + laneSign * 0.45]);
      outerPts.push([-98.0, 0.09, 47.0 + laneSign * 1.2]);
    } else if (r === 1) {
      // Bab Abu Bakr (#2 West gate corridor, continuing far onto western plaza)
      const corZ = 30.3 + corridorShift * 0.7;
      outerPts.push([edgeX, 0.33, corZ]);
      outerPts.push([-24.0, 0.326, corZ]);
      outerPts.push([-56.0, 0.326, corZ]);
      outerPts.push([-72.0, 0.09, 32.5 + laneSign * 0.4]);
      outerPts.push([-98.0, 0.09, 32.5 + laneSign * 1.2]);
    } else if (r === 2) {
      // Bab Jibril (#40 East gate corridor, continuing out & behind outer wall onto eastern plaza)
      const corZ = 30.3 + corridorShift * 0.7;
      if (edgeX < 20) {
        outerPts.push([edgeX, 0.33, 33.8 + laneSign * 0.35]);
        outerPts.push([26.25, 0.33, corZ]);
      } else {
        outerPts.push([26.25, 0.33, corZ]);
      }
      outerPts.push([54.0, 0.326, corZ]);
      outerPts.push([72.0, 0.09, 32.0 + laneSign * 0.4]);
      outerPts.push([84.0, 0.09, 20.0 + laneSign * 0.8]);
      outerPts.push([98.0, 0.09, 20.0 + laneSign * 0.8]);
    } else if (r === 3) {
      // Central N-S marble corridor through interior halls all the way out Bab King Fahd
      const spineX = laneSign * 1.45 + laneShift * 0.25;
      const corZ = 30.3 + corridorShift * 0.7;
      outerPts.push([edgeX, 0.33, corZ]);
      outerPts.push([spineX, 0.35, corZ]);
      outerPts.push([spineX, 0.35, 12.5]);
      outerPts.push([spineX, 0.35, -24.0]);
      outerPts.push([spineX, 0.35, -56.0]);
      outerPts.push([spineX * 0.6, 0.09, -72.0]);
      outerPts.push([spineX * 0.6, 0.09, -96.0]);
    } else {
      // Walk to central transversal corridor and across the western mosque wing out Bab al-Rahmah
      const spineX = -1.6 + laneSign * 0.4 + laneShift * 0.2;
      const corZ = 30.3 + corridorShift * 0.7;
      outerPts.push([edgeX, 0.33, corZ]);
      outerPts.push([spineX, 0.33, corZ]);
      outerPts.push([spineX, 0.33, 12.5 + corridorShift * 0.6]);
      outerPts.push([-48.0, 0.33, 12.5 + corridorShift * 0.6]);
      outerPts.push([-92.0, 0.09, 13.5 + laneSign * 0.5]);
      outerPts.push([-108.0, 0.09, 13.5 + laneSign * 0.5]);
    }

    const combinedOut = [...innerToEdge, ...outerPts];
    if (isWalkIn) {
      return compressWaypoints(combinedOut.reverse());
    }
    return compressWaypoints(combinedOut);
  };

  for (let rz = 37.6; rz <= 50.6; rz += 1.85) {
    for (let rx = 12.2; rx <= 26.8; rx += 1.35) {
      if (!isObstacleFree(rx, rz, 0.74)) continue;
      const slotIdx = rawdahSlots.length;
      const gy = getGroundY(rx, rz);
      const baseSalt = intSalt;
      intSalt += 8;
      const slotArchSample = MALE_STYLES_ALL[(baseSalt + slotIdx) % MALE_STYLES_ALL.length];
      rawdahSlots.push({
        x: rx,
        y: gy,
        z: rz,
        slotOffset: slotIdx * 13.7 + rx * 2.3 + rz * 1.9,
        swapGap: 5.2 + (slotIdx % 3) * 0.6,
        buildCycle: (cycleIdx: number) => {
          const cycleSalt = baseSalt + cycleIdx * 17;
          const arch = MALE_STYLES_ALL[(cycleSalt + slotIdx) % MALE_STYLES_ALL.length];
          const rakahs: 2 | 4 = (slotIdx + cycleIdx) % 2 === 0 ? 2 : 4;
          const prayDur =
            rakahs === 2
              ? 23.0 + ((slotIdx + cycleIdx) % 5) * 1.2
              : 41.0 + ((slotIdx + cycleIdx) % 5) * 1.4;
          const routeIn = (slotIdx + cycleIdx * 3) % 5;
          const routeOut = (slotIdx + cycleIdx * 3 + 1) % 5;
          const laneShift = ((cycleSalt % 5) - 2) * 0.3;
          return {
            walkInPts: buildRawdahCorridorPath(rx, gy, rz, routeIn, true, laneShift),
            walkOutPts: buildRawdahCorridorPath(rx, gy, rz, routeOut, false, laneShift),
            salt: cycleSalt,
            arch,
            rakahs,
            prayDur,
            walkSpeed: 1.12 + (cycleSalt % 4) * 0.04,
          };
        },
      });
      rawdahSlotObstacles.push(makeSeatSeed('pray', rx, gy, rz, 0, baseSalt, slotArchSample));
    }
  }

  // 2D. Organized Qiblah Prayer Rows Across All Interior Halls (facing South +Z, yaw = 0)
  // All 'pray' spots use the full corridor-walking prayer rotator system; 'quran'/'sit' use static seated pool.
  const pickHallRowClearZ = (targetZ: number): number => {
    if (targetZ <= -43) return -46.8;
    if (targetZ >= 42 && targetZ <= 50) return 46.8;
    if (targetZ >= 25 && targetZ <= 36) return 30.2;
    if (targetZ >= 7 && targetZ <= 19) return 12.5;
    if (targetZ >= -6 && targetZ <= 4) return -2.0;
    if (targetZ >= -22 && targetZ <= -13) return -16.8;
    if (targetZ >= -38 && targetZ <= -29) return -34.4;
    return 12.5;
  };

  const buildHallSlotCorridorPath = (
    px: number,
    gy: number,
    pz: number,
    routeKind: number,
    isWalkIn: boolean,
    laneShift: number
  ): Array<[number, number, number]> => {
    const laneSign = isWalkIn ? 1 : -1;
    const aisleZ = pz - 1.55 + laneSign * 0.14;
    const lOff = laneSign * 0.55 + laneShift * 0.25;

    // Pick closest clear N-S marble spine avoiding columns & seated mats
    let spineX: number;
    if (px < -68 && pz < 26) spineX = -81.5;
    else if (px < -40) spineX = -59.1;
    else if (px < 0) spineX = -1.6;
    else if (px > 68 && pz < 26) spineX = 81.5;
    else if (px > 40) spineX = 58.5;
    else spineX = 1.6;
    spineX += laneSign * 0.4 + laneShift * 0.2;

    const pts: Array<[number, number, number]> = [
      [px, gy, pz],
      [px, gy, aisleZ],
      [spineX, 0.326, aisleZ],
    ];

    const r = ((routeKind % 4) + 4) % 4;
    if (pz >= 20) {
      // Southern Historic Wings (West/East of Rawdah & Hujrah)
      if (px < 10.5) {
        if (r === 0) {
          pts.push([spineX, 0.326, 46.8 + lOff]);
          pts.push([-72.0, 0.09, 47.0 + laneSign * 0.4]);
          pts.push([-98.0, 0.09, 47.0 + laneSign * 1.0]);
        } else if (r === 1) {
          pts.push([spineX, 0.326, 30.2 + lOff]);
          pts.push([-72.0, 0.09, 32.5 + laneSign * 0.4]);
          pts.push([-98.0, 0.09, 32.5 + laneSign * 1.0]);
        } else if (r === 2) {
          pts.push([spineX, 0.326, 12.5 + lOff]);
          pts.push([-92.0, 0.09, 13.5 + laneSign * 0.4]);
          pts.push([-108.0, 0.09, 13.5 + laneSign * 0.8]);
        } else {
          const cX = laneSign * 1.5 + laneShift * 0.2;
          pts.push([spineX, 0.326, 30.2 + lOff]);
          pts.push([cX, 0.35, 30.2 + lOff]);
          pts.push([cX, 0.35, 12.5]);
          pts.push([cX, 0.35, -36.0]);
          pts.push([cX * 0.6, 0.09, -72.0]);
          pts.push([cX * 0.6, 0.09, -96.0]);
        }
      } else if (px >= 45.0) {
        if (r === 0) {
          pts.push([spineX, 0.326, 51.4 + lOff * 0.6]);
          pts.push([72.0, 0.09, 51.4 + laneSign * 0.4]);
          pts.push([98.0, 0.09, 51.4 + laneSign * 0.8]);
        } else if (r === 1) {
          pts.push([spineX, 0.326, 30.2 + lOff]);
          pts.push([72.0, 0.09, 32.0 + laneSign * 0.4]);
          pts.push([98.0, 0.09, 32.0 + laneSign * 0.8]);
        } else if (r === 2) {
          pts.push([spineX, 0.326, 12.5 + lOff]);
          pts.push([92.0, 0.09, 13.5 + laneSign * 0.4]);
          pts.push([108.0, 0.09, 13.5 + laneSign * 0.8]);
        } else {
          pts.push([spineX, 0.326, 12.5 + lOff]);
          pts.push([-92.0, 0.09, 13.5 + laneSign * 0.4]);
          pts.push([-108.0, 0.09, 13.5 + laneSign * 0.8]);
        }
      } else {
        if (r === 0) {
          pts.push([spineX, 0.326, 30.2 + lOff]);
          pts.push([72.0, 0.09, 32.0 + laneSign * 0.4]);
          pts.push([98.0, 0.09, 32.0 + laneSign * 0.8]);
        } else if (r === 1) {
          pts.push([spineX, 0.326, 30.2 + lOff]);
          pts.push([-72.0, 0.09, 32.5 + laneSign * 0.4]);
          pts.push([-98.0, 0.09, 32.5 + laneSign * 0.8]);
        } else if (r === 2) {
          const cX = laneSign * 1.5 + laneShift * 0.2;
          pts.push([cX, 0.35, aisleZ]);
          pts.push([cX, 0.35, -45.0]);
          pts.push([cX * 0.6, 0.09, -72.0]);
          pts.push([cX * 0.6, 0.09, -96.0]);
        } else {
          pts.push([spineX, 0.326, 12.5 + lOff]);
          pts.push([-92.0, 0.09, 13.5 + laneSign * 0.4]);
          pts.push([-108.0, 0.09, 13.5 + laneSign * 0.8]);
        }
      }
    } else if (px < 0) {
      if (r === 0) {
        const gZ = pz > 4 ? 13.5 : pz > -10 ? -2.0 : pz > -26 ? -18.0 : -34.0;
        const cZ = pickHallRowClearZ(gZ) + lOff * 0.6;
        pts.push([spineX, 0.326, cZ]);
        pts.push([-92.0, 0.09, gZ + laneSign * 0.4]);
        pts.push([-108.0, 0.09, gZ + laneSign * 0.8]);
      } else if (r === 1) {
        const northGateX = px < -48 ? -58.0 : -39.0;
        pts.push([spineX, 0.326, -46.8 + lOff]);
        pts.push([northGateX, 0.326, -46.8 + lOff]);
        pts.push([northGateX + laneSign * 0.4, 0.09, -62.0]);
        pts.push([northGateX + laneSign * 0.6, 0.09, -90.0]);
      } else if (r === 2) {
        pts.push([spineX, 0.326, 12.5 + lOff]);
        pts.push([-92.0, 0.09, 13.5 + laneSign * 0.4]);
        pts.push([-108.0, 0.09, 13.5 + laneSign * 0.8]);
      } else {
        if (pz < -24) {
          const cX = laneSign * 1.5 + laneShift * 0.2;
          pts.push([spineX, 0.326, -46.8 + lOff]);
          pts.push([cX, 0.35, -46.8 + lOff]);
          pts.push([cX * 0.6, 0.09, -72.0]);
          pts.push([cX * 0.6, 0.09, -96.0]);
        } else {
          pts.push([spineX, 0.326, 12.5 + lOff]);
          pts.push([92.0, 0.09, 13.5 + laneSign * 0.4]);
          pts.push([108.0, 0.09, 13.5 + laneSign * 0.8]);
        }
      }
    } else {
      if (r === 0) {
        const gZ = pz > 4 ? 13.5 : pz > -10 ? -2.0 : pz > -26 ? -18.0 : -34.0;
        const cZ = pickHallRowClearZ(gZ) + lOff * 0.6;
        pts.push([spineX, 0.326, cZ]);
        pts.push([92.0, 0.09, gZ + laneSign * 0.4]);
        pts.push([108.0, 0.09, gZ + laneSign * 0.8]);
      } else if (r === 1) {
        const northGateX = px > 48 ? 58.0 : 39.0;
        pts.push([spineX, 0.326, -46.8 + lOff]);
        pts.push([northGateX, 0.326, -46.8 + lOff]);
        pts.push([northGateX + laneSign * 0.4, 0.09, -62.0]);
        pts.push([northGateX + laneSign * 0.6, 0.09, -90.0]);
      } else if (r === 2) {
        pts.push([spineX, 0.326, 12.5 + lOff]);
        pts.push([92.0, 0.09, 13.5 + laneSign * 0.4]);
        pts.push([108.0, 0.09, 13.5 + laneSign * 0.8]);
      } else {
        if (pz < -24) {
          const cX = laneSign * 1.5 + laneShift * 0.2;
          pts.push([spineX, 0.326, -46.8 + lOff]);
          pts.push([cX, 0.35, -46.8 + lOff]);
          pts.push([cX * 0.6, 0.09, -72.0]);
          pts.push([cX * 0.6, 0.09, -96.0]);
        } else {
          pts.push([spineX, 0.326, 12.5 + lOff]);
          pts.push([-92.0, 0.09, 13.5 + laneSign * 0.4]);
          pts.push([-108.0, 0.09, 13.5 + laneSign * 0.8]);
        }
      }
    }

    if (isWalkIn) {
      return compressWaypoints(pts.reverse());
    }
    return compressWaypoints(pts);
  };

  for (let pz = -40; pz <= 56; pz += 3.6) {
    if (Math.abs(pz - 12.5) < 3.4) continue;
    if (pz >= 43.2 && pz <= 49.0) continue; // Bab al-Salam West marble corridor
    if (pz >= 51.6 && pz <= 58.6) continue; // Al-Muwajahah south corridor

    for (let px = -78; px <= 78; px += 4.2) {
      if (!isInsideNabawiFootprint(px, pz, -2.5)) continue;
      if (isInCourtyard(px, pz, -1.0)) continue;
      if (Math.abs(px) < 4.4) continue; // Central N-S marble corridor
      if (px >= 10.5 && px <= 28.5 && pz >= 35.0) continue; // Rawdah handled above
      if (px >= 27.0 && px <= 45.0 && pz >= 35.0 && pz <= 53.0) continue; // Hujrah

      const roll = (Math.abs(Math.round(px * 3 + pz * 5)) + intSalt) % 10;
      const kind = roll < 7 ? 'pray' : roll < 9 ? 'quran' : 'sit';
      if (kind === 'pray') {
        if (!isObstacleFree(px, pz, 0.75)) continue;
        const gy = getGroundY(px, pz);
        const hIdx = hallPrayerSlots.length;
        const baseSalt = intSalt;
        intSalt += 6;
        const baseArch = ARCHETYPE_MIX[baseSalt % ARCHETYPE_MIX.length];
        hallPrayerSlots.push({
          x: px,
          y: gy,
          z: pz,
          slotOffset: hIdx * 11.3 + px * 1.7 + pz * 2.1,
          swapGap: 4.8 + (hIdx % 3) * 0.55,
          buildCycle: (cycleIdx: number) => {
            const cycleSalt = baseSalt + cycleIdx * 19;
            const arch = ARCHETYPE_MIX[cycleSalt % ARCHETYPE_MIX.length];
            const rakahs: 2 | 4 = (hIdx + cycleIdx) % 2 === 0 ? 2 : 4;
            const prayDur =
              rakahs === 2
                ? 24.0 + ((hIdx + cycleIdx) % 5) * 1.4
                : 43.0 + ((hIdx + cycleIdx) % 5) * 1.6;
            const routeIn = (hIdx + cycleIdx) % 4;
            const routeOut = (hIdx + cycleIdx + 1) % 4;
            const laneShift = ((cycleSalt % 5) - 2) * 0.28;
            return {
              walkInPts: buildHallSlotCorridorPath(px, gy, pz, routeIn, true, laneShift),
              walkOutPts: buildHallSlotCorridorPath(px, gy, pz, routeOut, false, laneShift),
              salt: cycleSalt,
              arch,
              rakahs,
              prayDur,
              walkSpeed: 1.1 + (cycleSalt % 5) * 0.04,
            };
          },
        });
        rawdahSlotObstacles.push(makeSeatSeed('pray', px, gy, pz, 0, baseSalt, baseArch));
      } else {
        placeIntStatic(kind, px, pz, 0, intSalt++, 0.75, 1.05);
      }
    }
  }

  // 2E. Worshippers Leaning Near Columns & Reading Mushaf / Making Dua (kept off marble walking aisles)
  const colSampleStep = Math.max(1, Math.floor(interiorColCoords.length / 44));
  for (let ci = 0; ci < interiorColCoords.length; ci += colSampleStep) {
    const [cx, cz] = interiorColCoords[ci];
    if (isInCourtyard(cx, cz, -1.2)) continue;
    if (cz < -48) continue;
    const angList = [Math.PI * 0.18, -Math.PI * 0.22, Math.PI * 0.82];
    const ang = angList[ci % angList.length];
    const sx = cx + Math.sin(ang) * 1.72;
    const sz = cz + Math.cos(ang) * 1.72;
    if (!isInsideNabawiFootprint(sx, sz, -2.0)) continue;
    if (isOnInteriorMarbleAisle(sx, sz)) continue;
    if (Math.abs(sz - 46.0) < 3.1 && sx >= -65 && sx <= 10.5) continue;
    if (Math.abs(sz - 12.5) < 2.8) continue;
    if (Math.abs(sx) < 3.4) continue;
    const kind = ci % 3 === 0 ? 'sit' : 'quran';
    placeIntStatic(kind, sx, sz, ang, intSalt++, 0.58, 0.96);
  }

  // 2F. Quiet Resting / Light Sleeping Strictly Along Far Rear Edges (North Wing & Far Outer Flanks, NEVER Rawdah/Walkways)
  const rearSleepSpots: Array<[number, number, number]> = [
    [-24, -60.5, Math.PI * 0.5],
    [-19, -60.5, Math.PI * 0.5],
    [-14, -60.5, Math.PI * 0.5],
    [14, -60.5, -Math.PI * 0.5],
    [19, -60.5, -Math.PI * 0.5],
    [24, -60.5, -Math.PI * 0.5],
    [-68, -50.5, 0],
    [-62, -50.5, 0],
    [62, -50.5, 0],
    [68, -50.5, 0],
    [-80.5, -32, Math.PI * 0.5],
    [-80.5, -22, Math.PI * 0.5],
    [-80.5, -12, Math.PI * 0.5],
    [80.5, -32, -Math.PI * 0.5],
    [80.5, -22, -Math.PI * 0.5],
    [80.5, -12, -Math.PI * 0.5],
    [-80.5, 2, Math.PI * 0.5],
    [80.5, 2, -Math.PI * 0.5],
  ];
  for (const [sx, sz, syaw] of rearSleepSpots) {
    if (isInsideNabawiFootprint(sx, sz, -1.8)) {
      placeIntStatic('sleep', sx, sz, syaw, intSalt++, 0.72, 1.35, 'man');
    }
  }

  // Initialize InstancedMesh pools per Zone
  const extSeatedPool = initZoneSeatedPool(extSeatSeeds, exteriorGroup, false, crowdGeos, crowdLowGeos, mats, track);
  const extWalkerPool = initZoneWalkerPool(extWalkSeeds, extSeatedPool.seeds, exteriorGroup, false, crowdGeos, crowdLowGeos, mats, track);

  const intSeatedPool = initZoneSeatedPool(intSeatSeeds, interiorGroup, true, crowdGeos, crowdLowGeos, mats, track);
  const rawdahPool = initRawdahRotatorPool(rawdahSlots, interiorGroup, crowdGeos, crowdLowGeos, mats, track);
  const hallPrayerPool = initRawdahRotatorPool(hallPrayerSlots, interiorGroup, crowdGeos, crowdLowGeos, mats, track);
  const intWalkerObstacles = [...intSeatedPool.seeds, ...rawdahSlotObstacles];
  const intWalkerPool = initZoneWalkerPool(intWalkSeeds, intWalkerObstacles, interiorGroup, true, crowdGeos, crowdLowGeos, mats, track);

  const _projScreenMat = new THREE.Matrix4();
  const _frustum = new THREE.Frustum();
  let simTime = 0;
  let frameCount = 0;

  const update = (
    _elapsed: number,
    delta: number,
    cameraPos?: THREE.Vector3,
    camera?: THREE.Camera
  ) => {
    frameCount++;
    const stepDt = THREE.MathUtils.clamp(delta || 0.016, 0, 0.08);
    simTime += stepDt;

    const hasCam = cameraPos !== undefined;
    const camX = hasCam ? cameraPos.x : 0;
    const camY = hasCam ? cameraPos.y : 25;
    const camZ = hasCam ? cameraPos.z : -100;

    // Zone Switching: Inside Al-Masjid an-Nabawi -> show ONLY interior crowd; Outside -> show ONLY exterior crowd
    const camInside =
      hasCam &&
      isInsideNabawiFootprint(camX, camZ, 1.6) &&
      camY < 14.5;

    exteriorGroup.visible = !camInside;
    interiorGroup.visible = camInside;

    let activeFrustum: THREE.Frustum | null = null;
    if (camera) {
      camera.updateMatrixWorld();
      camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
      _projScreenMat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      _frustum.setFromProjectionMatrix(_projScreenMat);
      activeFrustum = _frustum;
    }

    if (camInside) {
      intSeatedPool.update(simTime, frameCount, camX, camY, camZ, activeFrustum);
      rawdahPool.update(
        simTime,
        frameCount,
        camX,
        camY,
        camZ,
        activeFrustum,
        getGroundY,
        resolveObstacles
      );
      hallPrayerPool.update(
        simTime,
        frameCount,
        camX,
        camY,
        camZ,
        activeFrustum,
        getGroundY,
        resolveObstacles
      );
      intWalkerPool.update(
        simTime,
        true,
        frameCount,
        camX,
        camY,
        camZ,
        activeFrustum,
        getGroundY,
        resolveObstacles
      );
    } else {
      extSeatedPool.update(simTime, frameCount, camX, camY, camZ, activeFrustum);
      extWalkerPool.update(
        simTime,
        true,
        frameCount,
        camX,
        camY,
        camZ,
        activeFrustum,
        getGroundY,
        resolveObstacles
      );
    }
  };

  const dispose = () => {
    for (let i = 0; i < disposables.length; i++) {
      try {
        disposables[i].dispose();
      } catch {
        // ignore
      }
    }
    sharedAssets.release();
  };

  return { update, dispose };
}
