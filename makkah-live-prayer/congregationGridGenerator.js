import { HARAM_DIMENSIONS } from '../models3D/masjidHaram/masjidHaram3DData';
import {
  getKaabaSanctuaryBoundaryR,
  getMasaGroundHeightAt,
} from '../models3D/masjidHaram/scene/typesAndPaths';
import { resolveCulturalVisitorAttire } from '../models3D/shared/characters/unifiedCharacterAttire';

const TWO_PI = Math.PI * 2;

const SKIN_TONES = [0xf5d6ba, 0xe8bc96, 0xd49b72, 0xb87b52, 0x8c5636, 0x623a24, 0xf2c8a2, 0xc4875e];
const HAIR_TONES = [0x141416, 0x221b18, 0x332720, 0x453528, 0xd8dce0];
const TAQIYAH_TONES = [0xffffff, 0xf4efe4, 0xd8c8a8, 0x334155, 0x064e3b];
const SHEMAGH_TONES = [0xb91c1c, 0x991b1b, 0x7f1d1d, 0xdc2626];

const MALE_ARCHETYPES = ['man', 'man', 'man', 'youth_m', 'elderly_m'];
const FEMALE_ARCHETYPES = ['woman', 'woman', 'youth_f', 'elderly_f'];

/**
 * Strict gender-zone classifier for Masjid al-Haram Grand Congregation:
 *   - Zone 0 (Mataf) & Zone 2 (Mas'a) & South/East/West/Central wings: 100% Male.
 *   - Dedicated Women's Prayer Sections (North-West Expansion + North-West Outer Plazas): 100% Female.
 *   - Clean 2.4m physical separation buffer between Male and Female rows so zero mixing occurs.
 *
 * @param {number} x
 * @param {number} z
 * @param {number} zone
 * @returns {'male'|'female'|'buffer'}
 */
function classifyHaramGenderZone(x, z, zone) {
  // Mataf (Zone 0) and Mas'a (Zone 2) are strictly male
  if (zone === 0 || zone === 2) return 'male';

  // Zone 1: Interior — North-West 3rd Expansion dedicated Women's Hall (x <= -24, z <= -94)
  if (zone === 1) {
    if (x <= -24.0 && z <= -94.0) return 'female';
    if (
      (x > -24.0 && x <= -21.4 && z <= -91.4) ||
      (x <= -21.4 && z > -94.0 && z <= -91.4)
    ) {
      return 'buffer';
    }
    return 'male';
  }

  // Zone 3: Outer Plazas — North-West Courtyard & North-West Plaza dedicated Women's Sector
  if (zone === 3) {
    const inNorthWestPlaza = x <= -24.0 && z <= -104.0;
    const inWestNorthPlaza = x <= -86.5 && z <= -52.0;
    if (inNorthWestPlaza || inWestNorthPlaza) return 'female';

    const inNorthBuffer = x > -24.0 && x <= -21.2 && z <= -104.0;
    const inWestBuffer = x <= -86.5 && z > -52.0 && z <= -49.2;
    if (inNorthBuffer || inWestBuffer) return 'buffer';
    return 'male';
  }

  return 'male';
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Deterministic fast hash for repeatable visual variety per grid slot.
 * @param {number} a
 * @param {number} b
 */
function hash2(a, b) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Checks whether (x, z) is clear of ALL Haram architectural colliders, pillars, walls,
 * barriers, fountains, Zamzam stations, minarets, Maqam Ibrahim, Minbar, Mihrab, umbrellas, and lamps.
 */
function createObstacleChecker(ctx) {
  const colliders = ctx.layout.colliders;
  const aabbs = colliders ? colliders.aabbs : [];
  const obbs = colliders ? colliders.obbs : [];
  const circles = colliders ? colliders.circles : [];
  const masaX = HARAM_DIMENSIONS.masaX;
  const maqamX = HARAM_DIMENSIONS.maqamX;
  const maqamZ = HARAM_DIMENSIONS.maqamZ;

  /**
   * @param {number} x
   * @param {number} z
   * @param {number} pad
   */
  return function isSpotBlocked(x, z, pad = 0.44) {
    // 1. Kaaba + Hijr Ismail Sanctuary exclusion
    const ang = Math.atan2(z, x);
    const sanR = getKaabaSanctuaryBoundaryR(ang) + 1.15;
    if (x * x + z * z < sanR * sanR) return true;

    // 2. Maqam Ibrahim clear radius
    const mdx = x - maqamX;
    const mdz = z - maqamZ;
    if (mdx * mdx + mdz * mdz < 2.05 * 2.05) return true;

    // 3. Imam Prayer Niche, Carpet & Minbar clearance at South Mataf Edge (z = 38.6..42.8)
    if (Math.abs(x) < 2.35 && z >= 38.1 && z <= 42.5) return true;
    if (x >= 2.0 && x <= 4.5 && z >= 39.8 && z <= 43.2) return true;

    // 4. Mas'a central column corridor barriers & Safa/Marwah rock mounts
    if (x >= masaX - 15.0 && x <= masaX + 15.0) {
      if (Math.abs(x - masaX) > 1.85 && Math.abs(x - masaX) < 3.45 && Math.abs(z) < 58.2) {
        return true;
      }
      if (Math.hypot(x - masaX, z - 71.8) < 5.05) return true;
      if (Math.hypot(x - masaX, z + 71.8) < 5.05) return true;
    }

    // 5. All registered static AABBs (walls, barriers, expansion piers, Barber shop, etc.)
    for (let i = 0; i < aabbs.length; i++) {
      const a = aabbs[i];
      if (x >= a.minX - pad && x <= a.maxX + pad && z >= a.minZ - pad && z <= a.maxZ + pad) {
        return true;
      }
    }

    // 6. All registered static OBBs (curbs, gate jambs, Zamzam colmans, wall bays)
    for (let i = 0; i < obbs.length; i++) {
      const o = obbs[i];
      const dx = x - o.cx;
      const dz = z - o.cz;
      const lx = dx * o.cosR - dz * o.sinR;
      const lz = dx * o.sinR + dz * o.cosR;
      if (Math.abs(lx) <= o.halfW + pad && Math.abs(lz) <= o.halfD + pad) {
        return true;
      }
    }

    // 7. All registered circles (pillars, minarets, umbrellas, lamps, Hatim posts)
    for (let i = 0; i < circles.length; i++) {
      const c = circles[i];
      const dx = x - c.x;
      const dz = z - c.z;
      const rr = c.r + pad;
      if (dx * dx + dz * dz <= rr * rr) return true;
    }

    return false;
  };
}

/**
 * Spatial occupancy grid ensuring zero worshipper-to-worshipper overlap across zone seams.
 */
class OccupancyGrid {
  constructor(cellSize = 0.56) {
    this.cellSize = cellSize;
    this.map = new Map();
  }

  _key(cx, cz) {
    return (cx + 2048) * 4096 + (cz + 2048);
  }

  canPlace(x, z, minSep = 0.56) {
    const cs = this.cellSize;
    const cx = Math.floor(x / cs);
    const cz = Math.floor(z / cs);
    const minSepSq = minSep * minSep;

    for (let ox = -1; ox <= 1; ox++) {
      for (let oz = -1; oz <= 1; oz++) {
        const bucket = this.map.get(this._key(cx + ox, cz + oz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i += 2) {
          const dx = x - bucket[i];
          const dz = z - bucket[i + 1];
          if (dx * dx + dz * dz < minSepSq) return false;
        }
      }
    }
    return true;
  }

  insert(x, z) {
    const cs = this.cellSize;
    const cx = Math.floor(x / cs);
    const cz = Math.floor(z / cs);
    const k = this._key(cx, cz);
    let bucket = this.map.get(k);
    if (!bucket) {
      bucket = [];
      this.map.set(k, bucket);
    }
    bucket.push(x, z);
  }
}

/**
 * Generates the complete Masjid al-Haram Grand Congregation layout covering:
 *   - Zone 0: Mataf (Concentric circular rows around Kaaba on all 4 sides, 1.2m x 0.65m)
 *   - Zone 1: Riwaqs, King Fahd West Wing, King Abdulaziz South Wing, North 3rd Expansion
 *   - Zone 2: Al-Mas'a (Safa & Marwah) parallel rows following exact ramp/rock slope
 *   - Zone 3: Outer Plazas (South, West, East, North marble plazas inside balustrades)
 *
 * All worshippers face LookAt Kaaba Center (0, 0), are strictly barefoot inside the Haram,
 * feature predominantly white Ihram in Mataf & Mas'a, diverse attire in Riwaqs & Plazas,
 * varied heights/builds, and staggered reaction delay (0.05s..0.25s front-to-back).
 *
 * @typedef {{
 *   count: number,
 *   zoneCounts: [number, number, number, number],
 *   x: Float32Array,
 *   y: Float32Array,
 *   z: Float32Array,
 *   yaw: Float32Array,
 *   zone: Uint8Array,
 *   orderParam: Float32Array,
 *   reactionDelay: Float32Array,
 *   heightScale: Float32Array,
 *   widthScale: Float32Array,
 *   isFemale: Uint8Array,
 *   isIhram: Uint8Array,
 *   outfitKind: Uint8Array,
 *   headgearKind: Uint8Array,
 *   facialHair: Uint8Array,
 *   hasNiqab: Uint8Array,
 *   shortSleeves: Uint8Array,
 *   skinHex: Uint32Array,
 *   upperHex: Uint32Array,
 *   lowerHex: Uint32Array,
 *   armHex: Uint32Array,
 *   headgearHex: Uint32Array,
 *   hairHex: Uint32Array,
 * }} CongregationLayout
 *
 * @param {import('../models3D/masjidHaram/scene/materialsAndContext').HaramSceneContext} ctx
 * @returns {CongregationLayout}
 */
export function generateCongregationGrid(ctx) {
  const isSpotBlocked = createObstacleChecker(ctx);
  const { getHaramGroundHeightAt, isInsideHaramInterior } = ctx.terrain;
  const masaX = HARAM_DIMENSIONS.masaX;
  const occ = new OccupancyGrid(0.54);

  /** @type {Array<{x:number,y:number,z:number,yaw:number,zone:number,dist:number,salt:number,isImam?:boolean,isFemaleSlot?:boolean}>} */
  const rawSlots = [];
  const zoneCounts = [0, 0, 0, 0];

  const tryAddSlot = (x, z, zone, salt, forceY = null, minSep = 0.56) => {
    const genderZone = classifyHaramGenderZone(x, z, zone);
    if (genderZone === 'buffer') return false;
    if (isSpotBlocked(x, z, 0.42)) return false;
    if (!occ.canPlace(x, z, minSep)) return false;

    const y = forceY !== null ? forceY : getHaramGroundHeightAt(x, z);
    // LookAt Kaaba Center (0, 0): local +Z rotates to (-x, -z)
    const yaw = Math.atan2(-x, -z);
    const dist = Math.hypot(x, z);

    occ.insert(x, z);
    rawSlots.push({
      x,
      y,
      z,
      yaw,
      zone,
      dist,
      salt,
      isFemaleSlot: genderZone === 'female',
    });
    zoneCounts[zone]++;
    return true;
  };

  // ── 0. DEDICATED IMAM (Leading Prayer in front of South Mihrab facing Kaaba) ─
  {
    const imamX = 0;
    const imamZ = 39.2;
    const imamY = getHaramGroundHeightAt(imamX, imamZ);
    occ.insert(imamX, imamZ);
    rawSlots.push({
      x: imamX,
      y: imamY,
      z: imamZ,
      yaw: Math.PI, // Facing -Z straight toward the Kaaba
      zone: 0,
      dist: 0, // Reaction delay = 0.00s
      salt: 777777,
      isImam: true,
    });
    zoneCounts[0]++;
  }

  // ── 1. ZONE 0: MATAF CONCENTRIC CIRCULAR ROWS (1.2m row x 0.65m person) ─────
  // Inner rings hug Kaaba + Hijr Ismail cleanly, then transition smoothly to pure circles around (0,0)
  {
    const ROW_SPACING = 1.20;
    const PERSON_SPACING_INNER = 0.65;
    const MAX_MATAF_R = 41.65;

    for (let ring = 0; ring < 34; ring++) {
      const d = 1.45 + ring * ROW_SPACING;
      const relax = smoothstep(0, 12.0, d);
      // Sample around theta cleanly
      const approxR = lerp(7.2, 6.2, relax) + d;
      if (approxR > MAX_MATAF_R + 1.5) break;

      const personStep = approxR > 29.0 ? 0.72 : PERSON_SPACING_INNER;
      const countEstimate = Math.max(24, Math.floor((TWO_PI * approxR) / personStep));
      const angOffset = (ring % 2) * (Math.PI / countEstimate);

      for (let k = 0; k < countEstimate; k++) {
        const theta = (k / countEstimate) * TWO_PI + angOffset;
        const sanR = getKaabaSanctuaryBoundaryR(theta);
        const r = lerp(sanR, 6.2, relax) + d;
        if (r > MAX_MATAF_R) continue;

        const x = Math.cos(theta) * r;
        const z = Math.sin(theta) * r;
        tryAddSlot(x, z, 0, ring * 997 + k * 31, null, 0.56);
      }
    }
  }

  // ── 2. ZONE 2: AL-MAS'A (SAFA & MARWAH CORRIDOR) PARALLEL ROWS ─────────────
  // Straight North-South rows facing Kaaba center (-X direction), slope-accurate Y
  {
    const ROW_X = 1.22;
    const COL_Z = 0.68;
    for (let x = 60.4; x <= 86.0; x += ROW_X) {
      const ix = Math.round(x * 10);
      for (let z = -79.5; z <= 83.5; z += COL_Z) {
        const iz = Math.round(z * 10);
        if (!isInsideHaramInterior(x, z)) continue;
        const gy = getMasaGroundHeightAt(x, z);
        tryAddSlot(x, z, 2, 200000 + ix * 131 + iz * 17, gy, 0.58);
      }
    }
  }

  // ── 3. ZONE 1: RIWAQS, KING FAHD WEST WING, KING ABDULAZIZ SOUTH WING, 3RD EXPANSION ─
  // Parallel straight rows divided cleanly by direction, all facing LookAt Kaaba Center!
  {
    const ROW_STEP = 1.25;
    const COL_STEP = 0.78;

    // 3A. North 3rd Expansion + North Riwaq (East-West horizontal rows, -Z <= -43.2)
    for (let z = -43.4; z >= -153.8; z -= ROW_STEP) {
      const iz = Math.round(-z * 10);
      for (let x = -90.5; x <= 57.5; x += COL_STEP) {
        const ix = Math.round(x * 10);
        const r = Math.hypot(x, z);
        if (r < 43.1) continue;
        // Keep clean diagonal seam outside North Expansion inner hall
        if (z > -60.0 && Math.abs(x) > -z) continue;
        if (!isInsideHaramInterior(x, z)) continue;
        tryAddSlot(x, z, 1, 310000 + iz * 193 + ix * 23, null, 0.62);
      }
    }

    // 3B. South Riwaq & King Abdulaziz South Wing (East-West horizontal rows, Z >= 43.2)
    for (let z = 43.4; z <= 83.2; z += ROW_STEP) {
      const iz = Math.round(z * 10);
      for (let x = -71.5; x <= 59.0; x += COL_STEP) {
        const ix = Math.round(x * 10);
        const r = Math.hypot(x, z);
        if (r < 43.1) continue;
        if (z < 58.0 && Math.abs(x) > z) continue;
        if (x >= 59.5) continue; // Mas'a territory
        if (!isInsideHaramInterior(x, z)) continue;
        tryAddSlot(x, z, 1, 320000 + iz * 179 + ix * 29, null, 0.62);
      }
    }

    // 3C. West Riwaq & King Fahd West Wing (North-South parallel rows, X <= -43.2)
    for (let x = -43.4; x >= -85.2; x -= ROW_STEP) {
      const ix = Math.round(-x * 10);
      for (let z = -58.5; z <= 67.0; z += COL_STEP) {
        const iz = Math.round(z * 10);
        const r = Math.hypot(x, z);
        if (r < 43.1) continue;
        if (x > -56.0 && Math.abs(z) > -x) continue;
        if (!isInsideHaramInterior(x, z)) continue;
        tryAddSlot(x, z, 1, 330000 + ix * 167 + iz * 31, null, 0.62);
      }
    }

    // 3D. East Riwaq (between Mataf edge r=43.2 and Mas'a x=59.5)
    for (let x = 43.4; x <= 58.8; x += ROW_STEP) {
      const ix = Math.round(x * 10);
      for (let z = -58.5; z <= 58.5; z += COL_STEP) {
        const iz = Math.round(z * 10);
        const r = Math.hypot(x, z);
        if (r < 43.1) continue;
        if (Math.abs(z) > x) continue;
        if (!isInsideHaramInterior(x, z)) continue;
        tryAddSlot(x, z, 1, 340000 + ix * 151 + iz * 37, null, 0.62);
      }
    }
  }

  // ── 4. ZONE 3: OUTER PLAZAS (SURROUNDING COURTYARDS ON MARBLE PLINTH) ─────────
  // Clean organized Qibla-facing rows filling South, West, East & North Plazas
  {
    const PLAZA_ROW = 1.65;
    const PLAZA_COL = 1.15;

    // 4A. South Outer Plaza (z = 85.0 .. 127.5, x = -110.5 .. 122.0)
    for (let z = 85.2; z <= 127.5; z += PLAZA_ROW) {
      const iz = Math.round(z * 10);
      for (let x = -110.5; x <= 122.0; x += PLAZA_COL) {
        const ix = Math.round(x * 10);
        if (isInsideHaramInterior(x, z)) continue;
        tryAddSlot(x, z, 3, 410000 + iz * 211 + ix * 41, 0.0, 0.85);
      }
    }

    // 4B. West Outer Plaza (x = -87.0 .. -111.0, z = -180.5 .. 84.5)
    for (let x = -87.0; x >= -111.0; x -= PLAZA_ROW) {
      const ix = Math.round(-x * 10);
      for (let z = -180.5; z <= 84.5; z += PLAZA_COL) {
        const iz = Math.round(z * 10);
        if (isInsideHaramInterior(x, z)) continue;
        tryAddSlot(x, z, 3, 420000 + ix * 197 + iz * 43, 0.0, 0.85);
      }
    }

    // 4C. East Outer Plaza (x = 88.5 .. 122.5, z = -180.5 .. 84.5)
    for (let x = 88.5; x <= 122.5; x += PLAZA_ROW) {
      const ix = Math.round(x * 10);
      for (let z = -180.5; z <= 84.5; z += PLAZA_COL) {
        const iz = Math.round(z * 10);
        if (isInsideHaramInterior(x, z)) continue;
        tryAddSlot(x, z, 3, 430000 + ix * 181 + iz * 47, 0.0, 0.85);
      }
    }

    // 4D. North Forecourt & Outer Plaza (z = -104 .. -181.5, x = -85.5 .. 86.5)
    for (let z = -104.0; z >= -181.5; z -= PLAZA_ROW) {
      const iz = Math.round(-z * 10);
      for (let x = -85.5; x <= 86.5; x += PLAZA_COL) {
        const ix = Math.round(x * 10);
        if (isInsideHaramInterior(x, z)) continue;
        tryAddSlot(x, z, 3, 440000 + iz * 173 + ix * 53, 0.0, 0.85);
      }
    }
  }

  // ── 5. PACK INTO CACHE-FRIENDLY TYPED ARRAYS & ASSIGN VISUAL DIVERSITY ─────
  const N = rawSlots.length;
  let maxDist = 1;
  for (let i = 0; i < N; i++) {
    if (rawSlots[i].dist > maxDist) maxDist = rawSlots[i].dist;
  }

  const xArr = new Float32Array(N);
  const yArr = new Float32Array(N);
  const zArr = new Float32Array(N);
  const yawArr = new Float32Array(N);
  const zoneArr = new Uint8Array(N);
  const orderParamArr = new Float32Array(N);
  const reactionDelayArr = new Float32Array(N);
  const heightScaleArr = new Float32Array(N);
  const widthScaleArr = new Float32Array(N);
  const isFemaleArr = new Uint8Array(N);
  const isIhramArr = new Uint8Array(N);
  const outfitKindArr = new Uint8Array(N); // 0 = trousers, 1 = ihram, 2 = thobe/abaya
  const headgearKindArr = new Uint8Array(N); // 0 = hair, 1 = taqiyah, 2 = shemagh, 3 = ghutra
  const facialHairArr = new Uint8Array(N); // 0 = none, 1 = full_beard, 2 = light_beard
  const hasNiqabArr = new Uint8Array(N);
  const shortSleevesArr = new Uint8Array(N);
  const skinHexArr = new Uint32Array(N);
  const upperHexArr = new Uint32Array(N);
  const lowerHexArr = new Uint32Array(N);
  const armHexArr = new Uint32Array(N);
  const headgearHexArr = new Uint32Array(N);
  const hairHexArr = new Uint32Array(N);

  for (let i = 0; i < N; i++) {
    const s = rawSlots[i];
    xArr[i] = s.x;
    yArr[i] = s.y;
    zArr[i] = s.z;
    yawArr[i] = s.yaw;
    zoneArr[i] = s.zone;

    const rNoise = hash2(s.salt, 11);
    const rHeight = hash2(s.salt, 23);
    const rWidth = hash2(s.salt, 37);

    // Normalized order [0..1] radiating outward from Kaaba (with small organic jitter)
    // Used for both progressive Adhan arrival (0->1) and outer-to-inner despawn (1->0)
    const normDist = clamp(s.dist / maxDist, 0, 1);
    orderParamArr[i] = s.isImam ? 0.0 : clamp(normDist * 0.9 + rNoise * 0.1, 0.005, 1.0);

    // Reaction delay: Imam = 0.00s, front Mataf rows = 0.05s -> outer plazas = 0.25s
    reactionDelayArr[i] = s.isImam
      ? 0.0
      : clamp(0.05 + normDist * 0.18 + (rNoise - 0.5) * 0.04, 0.05, 0.25);

    if (s.isImam) {
      // Dignified Imam wearing white/cream Saudi Thobe & Red Shemagh + Agal
      heightScaleArr[i] = 0.96;
      widthScaleArr[i] = 1.0;
      isFemaleArr[i] = 0;
      isIhramArr[i] = 0;
      outfitKindArr[i] = 2; // thobe
      headgearKindArr[i] = 2; // shemagh
      facialHairArr[i] = 1;
      hasNiqabArr[i] = 0;
      shortSleevesArr[i] = 0;
      skinHexArr[i] = 0xd49b72;
      upperHexArr[i] = 0xfaf7ef;
      lowerHexArr[i] = 0xfaf7ef;
      armHexArr[i] = 0xfaf7ef;
      headgearHexArr[i] = 0xb91c1c;
      hairHexArr[i] = 0x1a1512;
      continue;
    }

    const isFemale = Boolean(s.isFemaleSlot);
    const archPool = isFemale ? FEMALE_ARCHETYPES : MALE_ARCHETYPES;
    const arch = archPool[Math.floor(hash2(s.salt, 51) * archPool.length)];

    const isElderly = arch === 'elderly_m' || arch === 'elderly_f';
    const skinHex = SKIN_TONES[Math.floor(hash2(s.salt, 71) * SKIN_TONES.length)];
    const hairHex = isElderly
      ? 0xd8dce0
      : HAIR_TONES[Math.floor(hash2(s.salt, 83) * (HAIR_TONES.length - 1))];

    // Compute radial + zone Ihram ratio:
    //   - Mataf (zone 0) & Mas'a (zone 2): highest Ihram (74%..88%), lowest regular attire (12%..26%)
    //   - Mosque Interior & Riwaqs (zone 1): moderate regular attire increasing outward from Kaaba (28%..45% regular, 55%..72% Ihram)
    //   - Outer Plazas (zone 3): highest regular attire increasing outward (48%..64% regular, 36%..52% Ihram)
    //   - Global Mosque-wide aggregate remains clearly majority Ihram (~65% Ihram vs ~35% regular attire).
    let attireRate;
    if (s.zone === 0) {
      attireRate = lerp(0.88, 0.78, smoothstep(8.0, 42.0, s.dist));
    } else if (s.zone === 2) {
      attireRate = lerp(0.80, 0.74, smoothstep(60.0, 110.0, s.dist));
    } else if (s.zone === 1) {
      attireRate = lerp(0.72, 0.55, smoothstep(43.0, 155.0, s.dist));
    } else {
      attireRate = lerp(0.52, 0.36, smoothstep(86.0, 195.0, s.dist));
    }

    const seedVal = (Math.imul(s.salt | 0, 73856093) ^ Math.imul((i + 1) | 0, 19349663)) >>> 0;
    const attire = resolveCulturalVisitorAttire({
      seed: seedVal,
      zone: 'haram_plaza', // Always allow smooth radial ihramRate & full global regular-attire diversity
      isFemale,
      isChild: false,
      ihramRate: attireRate,
      isIndoorOrRitualNoShoes: true, // Strictly NO shoes inside Haram / congregation rows
    });

    // Varied natural heights (0.85..0.95) keeping Sujud zero-clipping inside 1.2m row pitch
    const baseH = isFemale ? 0.86 : arch === 'youth_m' ? 0.89 : 0.92;
    heightScaleArr[i] = clamp(baseH + (rHeight - 0.5) * 0.08, 0.83, 0.96);
    widthScaleArr[i] = clamp((isFemale ? 0.9 : 0.97) + (rWidth - 0.5) * 0.14, 0.86, 1.06);

    isFemaleArr[i] = isFemale ? 1 : 0;
    isIhramArr[i] = attire.isIhram ? 1 : 0;
    shortSleevesArr[i] = attire.shortSleeves ? 1 : 0;
    skinHexArr[i] = skinHex;
    hairHexArr[i] = hairHex;

    if (isFemale) {
      outfitKindArr[i] = 2; // robe / full flowing Abaya or Jilbab (never trousers)
      headgearKindArr[i] = 0;
      facialHairArr[i] = 0;

      // Authentic calm modest Abaya/Jilbab palette for all female worshippers in Masjid al-Haram:
      // Black majority (~48%), Dark Navy (~16%), Warm Brown (~13%), Slate Grey (~12%), Muted Olive (~11%).
      const fColRoll = hash2(s.salt, 91);
      const fSubIdx = Math.floor(hash2(s.salt, 97) * 3);
      let robeHex;
      let hijabHex;
      if (fColRoll < 0.48) {
        const blacks = [0x14151a, 0x181920, 0x1c1d24];
        robeHex = blacks[fSubIdx];
        hijabHex = [0x15161c, 0x1a1c24, 0x262933][Math.floor(hash2(s.salt, 103) * 3)];
      } else if (fColRoll < 0.64) {
        const navys = [0x1b283b, 0x223246, 0x1f2d3d];
        robeHex = navys[fSubIdx];
        hijabHex = [0x1a2433, 0x293748, 0x171a21][Math.floor(hash2(s.salt, 103) * 3)];
      } else if (fColRoll < 0.77) {
        const browns = [0x45332a, 0x523c31, 0x3b2c24];
        robeHex = browns[fSubIdx];
        hijabHex = [0x382a23, 0x5e4d42, 0x1c1b1a][Math.floor(hash2(s.salt, 103) * 3)];
      } else if (fColRoll < 0.89) {
        const greys = [0x3b424c, 0x4b5563, 0x333840];
        robeHex = greys[fSubIdx];
        hijabHex = [0x2c3138, 0x555e6b, 0x191b20][Math.floor(hash2(s.salt, 103) * 3)];
      } else {
        const olives = [0x2f4033, 0x3b4d3e, 0x364438];
        robeHex = olives[fSubIdx];
        hijabHex = [0x28362b, 0x49594b, 0x181b19][Math.floor(hash2(s.salt, 103) * 3)];
      }

      hasNiqabArr[i] = hash2(s.salt, 109) < 0.28 ? 1 : 0;
      upperHexArr[i] = robeHex;
      lowerHexArr[i] = robeHex;
      armHexArr[i] = robeHex;
      headgearHexArr[i] = hasNiqabArr[i] === 1 ? robeHex : hijabHex;
    } else {
      hasNiqabArr[i] = 0;
      facialHairArr[i] =
        attire.facialHair === 'full_beard' ? 1 : attire.facialHair === 'light_beard' ? 2 : 0;

      if (attire.isIhram) {
        outfitKindArr[i] = 1; // 2-piece white Ihram
        upperHexArr[i] = attire.garmentHex; // Bright Ihram Rida over left shoulder/chest
        lowerHexArr[i] = attire.garmentHex; // White Ihram Izar
        armHexArr[i] = skinHex; // Bare arms in Ihram!
        headgearKindArr[i] = 0; // Pilgrims in Ihram are bare-headed!
        headgearHexArr[i] = hairHex;
      } else if (
        attire.maleOutfit === 'shirt_trousers' ||
        attire.maleOutfit === 'tshirt_jeans' ||
        attire.maleOutfit === 'formal_suit' ||
        attire.maleOutfit === 'tracksuit' ||
        attire.maleOutfit === 'turkish_modern' ||
        attire.maleOutfit === 'batik'
      ) {
        outfitKindArr[i] = 0; // shirt / jacket & trousers
        upperHexArr[i] = attire.shirtOrJacketHex;
        lowerHexArr[i] = attire.pantsHex;
        armHexArr[i] = attire.shortSleeves ? skinHex : attire.shirtOrJacketHex;
        headgearKindArr[i] =
          attire.maleHeadgear === 'shemagh'
            ? 2
            : attire.maleHeadgear === 'ghutra'
              ? 3
              : attire.hasTaqiyah || attire.maleHeadgear === 'songkok'
                ? 1
                : 0;
      } else {
        outfitKindArr[i] = 2; // thobe / galabiya / kameez / traditional robe
        upperHexArr[i] = attire.garmentHex;
        lowerHexArr[i] = attire.hasSarongWrap
          ? attire.sarongHex
          : attire.maleOutfit === 'shalwar_kameez'
            ? attire.pantsHex
            : attire.garmentHex;
        armHexArr[i] = attire.shortSleeves ? skinHex : attire.garmentHex;
        headgearKindArr[i] =
          attire.maleHeadgear === 'shemagh'
            ? 2
            : attire.maleHeadgear === 'ghutra'
              ? 3
              : attire.hasTaqiyah || attire.maleHeadgear === 'songkok'
                ? 1
                : 0;
      }

      if (headgearKindArr[i] === 2) {
        headgearHexArr[i] = SHEMAGH_TONES[Math.floor(hash2(s.salt, 107) * SHEMAGH_TONES.length)];
      } else if (headgearKindArr[i] === 3) {
        headgearHexArr[i] = 0xfafaf8;
      } else if (headgearKindArr[i] === 1) {
        headgearHexArr[i] =
          attire.maleHeadgear === 'songkok'
            ? 0x1b1e26
            : attire.taqiyahHex ?? TAQIYAH_TONES[Math.floor(hash2(s.salt, 113) * TAQIYAH_TONES.length)];
      } else {
        headgearHexArr[i] = hairHex;
      }
    }
  }

  return {
    count: N,
    zoneCounts,
    x: xArr,
    y: yArr,
    z: zArr,
    yaw: yawArr,
    zone: zoneArr,
    orderParam: orderParamArr,
    reactionDelay: reactionDelayArr,
    heightScale: heightScaleArr,
    widthScale: widthScaleArr,
    isFemale: isFemaleArr,
    isIhram: isIhramArr,
    outfitKind: outfitKindArr,
    headgearKind: headgearKindArr,
    facialHair: facialHairArr,
    hasNiqab: hasNiqabArr,
    shortSleeves: shortSleevesArr,
    skinHex: skinHexArr,
    upperHex: upperHexArr,
    lowerHex: lowerHexArr,
    armHex: armHexArr,
    headgearHex: headgearHexArr,
    hairHex: hairHexArr,
  };
}
