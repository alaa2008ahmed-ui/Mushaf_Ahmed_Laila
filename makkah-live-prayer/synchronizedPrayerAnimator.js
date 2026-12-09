import * as THREE from 'three';
import {
  computeUnifiedCrowdPrayerFrame,
  computeUnifiedHeroPrayerJoints,
  createEmptyCrowdPrayerFrame,
  createEmptyHeroPrayerJoints,
  createEmptySalahPose,
} from '../models3D/shared/crowdAndPrayer/unifiedPrayerSystem';
import {
  createArticulatedPrayerPool,
  createArticulatedPrayerUpperTransforms,
} from '../models3D/shared/crowdAndPrayer/articulatedPrayerInstancedPool';
import { resolveObstacles2D } from '../models3D/shared/crowdAndPrayer/unifiedCrowdAvoidance';
import { HaramCrowdFlowFieldSystem } from './crowdFlowFieldSystem.js';

const WAVE_BUCKET_COUNT = 6;
const BONES_PER_WAVE = 8; // 0: lowerStand, 1: lowerSit, 2: torso, 3: head, 4: upperArmL, 5: upperArmR, 6: forearmL, 7: forearmR
const TOTAL_BONE_UNIFORMS = WAVE_BUCKET_COUNT * BONES_PER_WAVE; // 48 vec4 pairs = 96 vec4 (< 128 WebGL min)
const MAX_NEAR_POOL_CAPACITY = 120;
const NEAR_CAP_BY_TIER = [120, 72, 40, 22];
const NEAR_RAD_BY_TIER = [24, 20, 16, 13];
const NEAR_REFRESH_INTERVAL = 0.22;
const NEAR_GRID_CELL = 10.0;
const SHADOW_HIDE_DIST_SQ = 58 * 58;

// GPU-instanced Object Pool capacity for active inflow/dispersal walking crowds
const MAX_WALKER_POOL = 1800;
const SLOT_WAIT = 0;
const SLOT_WALK_IN = 1;
const SLOT_SETTLED = 2;
const SLOT_WALK_OUT = 3;
const SLOT_EXITED = 4;

// >= 90 degrees (98.5 deg) wide authentic neck/head rotation right & left for Tasleem
const MAKKAH_TASLEEM_YAW_RAD = 1.72;

// Staggered wave delays (seconds): index 0 = Imam (0.00s), indices 1..5 = 0.05s .. 0.25s front-to-back ripple
const WAVE_DELAYS = new Float32Array([0.0, 0.05, 0.095, 0.145, 0.195, 0.25]);

// ── Hermite & Cubic Easing Helpers (Zero Allocation) ─────────────────────────
function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function cubicEaseInOut(a, b, x) {
  if (x <= a) return 0;
  if (x >= b) return 1;
  const t = (x - a) / (b - a);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function hermiteSmooth(a, b, x) {
  if (x <= a) return 0;
  if (x >= b) return 1;
  const t = (x - a) / (b - a);
  return t * t * (3 - 2 * t);
}

// ── Authentic Real-Time Prayer Timeline Builder ──────────────────────────────
const _timelineCache = new Map();

/**
 * @param {2|3|4} rakahs
 */
export function getAuthenticPrayerTimeline(rakahs) {
  const rCount = rakahs === 2 ? 2 : rakahs === 3 ? 3 : 4;
  const cached = _timelineCache.get(rCount);
  if (cached) return cached;

  /** @type {Array<{kind: string, start: number, end: number, rakah: number}>} */
  const segments = [];
  let t = 0;
  const push = (kind, dur, rakah) => {
    const seg = { kind, start: t, end: t + dur, rakah };
    segments.push(seg);
    t += dur;
    return seg;
  };

  for (let r = 1; r <= rCount; r++) {
    if (r === 1) {
      push('takbir_raise', 1.25, 1);
      push('takbir_fold', 1.35, 1);
    } else if (r === 3) {
      push('rise_from_sit_raf', 2.2, r);
      push('takbir_fold', 1.0, r);
    } else {
      push('rise_from_sujud', 2.2, r);
    }

    const qiyamDur = r === 1 ? 18.0 : r === 2 ? 16.0 : 12.0;
    push('qiyam', qiyamDur, r);

    push('ruku_descend', 1.5, r);
    push('ruku_hold', 7.0, r);

    push('itidal_rise', 1.2, r);
    push('itidal_hold', 4.5, r);

    push('sujud1_descend', 1.6, r);
    push('sujud1_hold', 8.0, r);

    push('jalsa_rise', 1.1, r);
    push('jalsa_hold', 4.5, r);

    push('sujud2_descend', 1.2, r);
    push('sujud2_hold', 8.0, r);

    if (r === 2 && rCount > 2) {
      push('tashahhud_mid_rise', 1.1, 2);
      push('tashahhud_mid_hold', 16.0, 2);
    } else if (r === rCount) {
      push('tashahhud_final_rise', 1.1, r);
      push('tashahhud_final_hold', 20.0, r);
      push('tasleem_right', 2.5, r);
      push('tasleem_center', 0.7, r);
      push('tasleem_left', 2.5, r);
      push('tasleem_settle', 0.8, r);
    }
  }

  const timeline = { rakahs: rCount, totalDurationSec: t, segments };
  _timelineCache.set(rCount, timeline);
  return timeline;
}

/**
 * @param {2|3|4} rakahs
 * @returns {number}
 */
export function getAuthenticPrayerDurationSec(rakahs) {
  return getAuthenticPrayerTimeline(rakahs).totalDurationSec;
}

/**
 * Evaluates a continuous, C2/cubic-smooth UnifiedSalahPose for real-time authentic congregation.
 *
 * @param {number} prayerElapsedSec Seconds since Iqamah
 * @param {2|3|4} rakahs
 * @param {import('../models3D/shared/crowdAndPrayer/unifiedPrayerSystem').UnifiedSalahPose} out
 * @param {number} oscTime
 * @param {'PREP_STAND'|'PRAYING'|'POST_PEACE'} [mode]
 */
export function evaluateAuthenticCongregationPose(
  prayerElapsedSec,
  rakahs,
  out = createEmptySalahPose(),
  oscTime = 0,
  mode = 'PRAYING'
) {
  out.takbirRaise = 0;
  out.qiyamFold = 0;
  out.itidalAmt = 0;
  out.rukuAmt = 0;
  out.kneelAmt = 0;
  out.sujoodAmt = 0;
  out.julusSitAmt = 0;
  out.tashahhudAmt = 0;
  out.indexFingerPoint = 0;
  out.indexFingerOsc = 0;
  out.tasleemYaw = 0;
  out.rakahIndex = 1;
  out.rukn = 'qiyam';

  if (mode === 'PREP_STAND') {
    out.rukn = 'qiyam';
    out.qiyamFold = 0.08;
    return out;
  }

  if (mode === 'POST_PEACE') {
    out.kneelAmt = 1;
    out.julusSitAmt = 1;
    out.rakahIndex = rakahs;
    out.rukn = 'stand_up';
    return out;
  }

  const timeline = getAuthenticPrayerTimeline(rakahs);
  const clampedT = Math.max(0, Math.min(timeline.totalDurationSec, prayerElapsedSec));
  const segs = timeline.segments;

  let activeSeg = segs[segs.length - 1];
  for (let i = 0; i < segs.length; i++) {
    if (clampedT <= segs[i].end) {
      activeSeg = segs[i];
      break;
    }
  }

  const u = clamp01(
    (clampedT - activeSeg.start) / Math.max(0.001, activeSeg.end - activeSeg.start)
  );
  const k = activeSeg.kind;
  out.rakahIndex = activeSeg.rakah;

  switch (k) {
    case 'takbir_raise': {
      out.takbirRaise = cubicEaseInOut(0, 1, u);
      out.rukn = 'takbir';
      break;
    }
    case 'takbir_fold': {
      const e = cubicEaseInOut(0, 1, u);
      out.takbirRaise = 1 - e;
      out.qiyamFold = e;
      out.rukn = activeSeg.rakah === 1 ? 'takbir' : 'qiyam';
      break;
    }
    case 'qiyam': {
      out.qiyamFold = 1;
      out.rukn = 'qiyam';
      break;
    }
    case 'ruku_descend': {
      const releaseFold = 1 - hermiteSmooth(0, 0.36, u);
      const bend = cubicEaseInOut(0.18, 1.0, u);
      out.qiyamFold = releaseFold;
      out.rukuAmt = bend;
      out.rukn = u < 0.35 ? 'raf_ruku' : 'ruku';
      break;
    }
    case 'ruku_hold': {
      out.rukuAmt = 1;
      out.rukn = 'ruku';
      break;
    }
    case 'itidal_rise': {
      const rise = cubicEaseInOut(0, 1, u);
      out.rukuAmt = 1 - rise;
      out.itidalAmt = rise;
      out.rukn = 'itidal';
      break;
    }
    case 'itidal_hold': {
      out.itidalAmt = 1;
      out.rukn = 'itidal';
      break;
    }
    case 'sujud1_descend': {
      const kneel = cubicEaseInOut(0, 0.62, u);
      const suj = cubicEaseInOut(0.32, 1.0, u);
      out.kneelAmt = kneel;
      out.sujoodAmt = suj;
      out.itidalAmt = 1 - kneel;
      out.rukn = u < 0.72 ? 'descent_sujood' : 'sujood_1';
      break;
    }
    case 'sujud1_hold': {
      out.kneelAmt = 1;
      out.sujoodAmt = 1;
      out.rukn = 'sujood_1';
      break;
    }
    case 'jalsa_rise': {
      out.kneelAmt = 1;
      out.sujoodAmt = 1 - cubicEaseInOut(0, 1, u);
      out.rukn = 'jalsa';
      break;
    }
    case 'jalsa_hold': {
      out.kneelAmt = 1;
      out.sujoodAmt = 0;
      out.rukn = 'jalsa';
      break;
    }
    case 'sujud2_descend': {
      out.kneelAmt = 1;
      out.sujoodAmt = cubicEaseInOut(0, 1, u);
      out.rukn = u < 0.55 ? 'descent_sujood' : 'sujood_2';
      break;
    }
    case 'sujud2_hold': {
      out.kneelAmt = 1;
      out.sujoodAmt = 1;
      out.rukn = 'sujood_2';
      break;
    }
    case 'rise_from_sujud': {
      const sujClear = 1 - hermiteSmooth(0, 0.38, u);
      const standUp = cubicEaseInOut(0.24, 0.88, u);
      out.sujoodAmt = sujClear;
      out.kneelAmt = 1 - standUp;
      out.qiyamFold = hermiteSmooth(0.68, 1.0, u);
      out.rukn = u < 0.72 ? 'rise_qiyam' : 'qiyam';
      break;
    }
    case 'rise_from_sit_raf': {
      const standUp = cubicEaseInOut(0, 0.72, u);
      out.kneelAmt = 1 - standUp;
      out.tashahhudAmt = 1 - hermiteSmooth(0, 0.35, u);
      out.takbirRaise = hermiteSmooth(0.60, 1.0, u);
      out.rukn = 'rise_qiyam';
      break;
    }
    case 'tashahhud_mid_rise':
    case 'tashahhud_final_rise': {
      out.kneelAmt = 1;
      out.sujoodAmt = 1 - cubicEaseInOut(0, 1, u);
      out.tashahhudAmt = hermiteSmooth(0.45, 1.0, u);
      out.indexFingerPoint = hermiteSmooth(0.65, 1.0, u);
      out.rukn = k === 'tashahhud_mid_rise' ? 'tashahhud_mid' : 'tashahhud_final';
      break;
    }
    case 'tashahhud_mid_hold':
    case 'tashahhud_final_hold': {
      out.kneelAmt = 1;
      out.tashahhudAmt = 1;
      out.indexFingerPoint = 1;
      out.rukn = k === 'tashahhud_mid_hold' ? 'tashahhud_mid' : 'tashahhud_final';
      break;
    }
    case 'tasleem_right': {
      out.kneelAmt = 1;
      out.tashahhudAmt = 1;
      out.indexFingerPoint = 1 - hermiteSmooth(0, 0.28, u);
      const turn = cubicEaseInOut(0.08, 0.72, u);
      out.tasleemYaw = -MAKKAH_TASLEEM_YAW_RAD * turn;
      out.rukn = 'tasleem_right';
      break;
    }
    case 'tasleem_center': {
      out.kneelAmt = 1;
      out.tashahhudAmt = 1;
      out.tasleemYaw = -MAKKAH_TASLEEM_YAW_RAD * (1 - cubicEaseInOut(0, 1, u));
      out.rukn = 'tasleem_right';
      break;
    }
    case 'tasleem_left': {
      out.kneelAmt = 1;
      out.tashahhudAmt = 1;
      const turn = cubicEaseInOut(0.08, 0.72, u);
      out.tasleemYaw = MAKKAH_TASLEEM_YAW_RAD * turn;
      out.rukn = 'tasleem_left';
      break;
    }
    case 'tasleem_settle': {
      out.kneelAmt = 1;
      const e = cubicEaseInOut(0, 1, u);
      out.tasleemYaw = MAKKAH_TASLEEM_YAW_RAD * (1 - e);
      out.tashahhudAmt = 1 - e;
      out.rukn = 'tasleem_left';
      break;
    }
    default:
      break;
  }

  out.julusSitAmt = clamp01(out.kneelAmt * (1 - out.sujoodAmt));

  if (out.indexFingerPoint > 0.01) {
    out.indexFingerOsc = Math.sin(oscTime * 2.8) * out.indexFingerPoint;
  }
  return out;
}

/**
 * Fast check whether the congregation is currently in a static posture hold
 * (no animated joint/finger movement so viewer idle throttling & pose caching can engage).
 */
export function isAuthenticPrayerStaticHold(phase, prayerElapsedSec, rakahs) {
  if (phase === 'POST_PRAYER_PEACE') return true;
  if (phase !== 'PRAYING') return false;
  const timeline = getAuthenticPrayerTimeline(rakahs);
  const tFront = Math.max(0, Math.min(timeline.totalDurationSec, prayerElapsedSec));
  const tBack = Math.max(0, Math.min(timeline.totalDurationSec, prayerElapsedSec - 0.26));
  const segs = timeline.segments;
  let kFront = segs[segs.length - 1].kind;
  let kBack = kFront;
  for (let i = 0; i < segs.length; i++) {
    if (tFront <= segs[i].end) {
      kFront = segs[i].kind;
      break;
    }
  }
  for (let i = 0; i < segs.length; i++) {
    if (tBack <= segs[i].end) {
      kBack = segs[i].kind;
      break;
    }
  }
  if (kFront !== kBack) return false;
  return (
    kFront === 'qiyam' ||
    kFront === 'ruku_hold' ||
    kFront === 'itidal_hold' ||
    kFront === 'sujud1_hold' ||
    kFront === 'jalsa_hold' ||
    kFront === 'sujud2_hold'
  );
}

// ── GPU Geometry Baking Helpers ──────────────────────────────────────────────

function mergeBoneParts(parts) {
  let totalVerts = 0;
  const prepared = [];

  for (let p = 0; p < parts.length; p++) {
    const part = parts[p];
    const src = part.geo.index ? part.geo.toNonIndexed() : part.geo;
    const pos = src.getAttribute('position');
    if (!pos) continue;
    if (!src.getAttribute('normal')) {
      src.computeVertexNormals();
    }
    const norm = src.getAttribute('normal');
    const uv = src.getAttribute('uv');
    const ox = part.offset ? part.offset[0] : 0;
    const oy = part.offset ? part.offset[1] : 0;
    const oz = part.offset ? part.offset[2] : 0;

    prepared.push({
      pos,
      norm,
      uv,
      count: pos.count,
      boneId: part.boneId,
      ox,
      oy,
      oz,
      ownsTemp: src !== part.geo,
      tempGeo: src,
    });
    totalVerts += pos.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const boneIds = new Float32Array(totalVerts);

  let cursor = 0;
  for (let p = 0; p < prepared.length; p++) {
    const item = prepared[p];
    const { pos, norm, uv, count, boneId, ox, oy, oz } = item;
    for (let i = 0; i < count; i++) {
      const idx = cursor + i;
      positions[idx * 3] = pos.getX(i) + ox;
      positions[idx * 3 + 1] = pos.getY(i) + oy;
      positions[idx * 3 + 2] = pos.getZ(i) + oz;

      normals[idx * 3] = norm.getX(i);
      normals[idx * 3 + 1] = norm.getY(i);
      normals[idx * 3 + 2] = norm.getZ(i);

      if (uv) {
        uvs[idx * 2] = uv.getX(i);
        uvs[idx * 2 + 1] = uv.getY(i);
      }
      boneIds[idx] = boneId;
    }
    cursor += count;
    if (item.ownsTemp) {
      item.tempGeo.dispose();
    }
  }

  const outGeo = new THREE.BufferGeometry();
  outGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  outGeo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  outGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  outGeo.setAttribute('aBoneId', new THREE.BufferAttribute(boneIds, 1));
  return outGeo;
}

/**
 * Shares base vertex buffers across spatial sectors with zero extra geometry memory.
 */
function createSectorSharedGeometry(baseGeo) {
  const g = new THREE.BufferGeometry();
  const attrs = baseGeo.attributes;
  for (const key in attrs) {
    g.setAttribute(key, attrs[key]);
  }
  if (baseGeo.index) {
    g.setIndex(baseGeo.index);
  }
  return g;
}

function upperBoundOrder(orderArr, maxOrder) {
  let lo = 0;
  let hi = orderArr.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (orderArr[mid] <= maxOrder) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function getMakkahSectorId(x, z, zone) {
  if (zone === 0) return x * x + z * z <= 28 * 28 ? 0 : 1;
  if (zone === 2) return 2;
  if (zone === 1) {
    if (z < -43) return x < -10 ? 3 : 4;
    if (z >= 40) return 5;
    return x < 0 ? 6 : 7;
  }
  if (z >= 80) return 8;
  if (z <= -95) return 9;
  return x < 0 ? 10 : 11;
}

function createGpuCrowdMaterial(baseMat, sharedUniforms) {
  const mat = baseMat.clone();
  const isShadow = Boolean(sharedUniforms.isShadow);
  mat.customProgramCacheKey = () => (isShadow ? 'makkah_cong_shadow_v3' : 'makkah_cong_lambert_v3');

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWaveShadow = sharedUniforms.uWaveShadow;
    shader.uniforms.uOrderMin = sharedUniforms.uOrderMin;
    shader.uniforms.uOrderMax = sharedUniforms.uOrderMax;

    if (isShadow) {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
attribute float aWaveBucket;
attribute float aOrderParam;
attribute float aNearHide;
uniform vec4 uWaveShadow[${WAVE_BUCKET_COUNT}];
uniform float uOrderMin;
uniform float uOrderMax;
`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
#ifdef USE_INSTANCING
  float mkVisS = step(0.5, 1.0 - aNearHide) * step(uOrderMin, aOrderParam) * step(aOrderParam, uOrderMax);
  if (mkVisS <= 0.001) {
    transformed = vec3(0.0);
  } else {
    int mkWaveS = clamp(int(aWaveBucket + 0.5), 0, ${WAVE_BUCKET_COUNT - 1});
    vec4 mkSh = uWaveShadow[mkWaveS];
    transformed.x *= mkSh.y;
    transformed.z *= mkSh.z;
    transformed.z += mkSh.x;
    transformed.y += 0.016;
  }
#endif
`
        );
      return;
    }

    shader.uniforms.uBonePosScale = sharedUniforms.uBonePosScale;
    shader.uniforms.uBoneQuat = sharedUniforms.uBoneQuat;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float aBoneId;
attribute float aWaveBucket;
attribute float aOrderParam;
attribute float aNearHide;
uniform vec4 uBonePosScale[${TOTAL_BONE_UNIFORMS}];
uniform vec4 uBoneQuat[${TOTAL_BONE_UNIFORMS}];
uniform float uOrderMin;
uniform float uOrderMax;

vec3 mkQuatRotate(vec4 q, vec3 v) {
  return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
}
`
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
#ifdef USE_INSTANCING
  int mkWaveN = clamp(int(aWaveBucket + 0.5), 0, ${WAVE_BUCKET_COUNT - 1});
  int mkBoneN = clamp(int(aBoneId + 0.5), 0, ${BONES_PER_WAVE - 1});
  vec4 mkQN = uBoneQuat[mkWaveN * ${BONES_PER_WAVE} + mkBoneN];
  objectNormal = mkQuatRotate(mkQN, objectNormal);
#endif
`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
#ifdef USE_INSTANCING
  float mkInEnter = clamp((uOrderMax - aOrderParam) * 18.0, 0.0, 1.0);
  float mkInExit = clamp((aOrderParam - uOrderMin) * 18.0, 0.0, 1.0);
  float mkVis = step(0.5, 1.0 - aNearHide) * mkInEnter * mkInExit;
  int mkWave = clamp(int(aWaveBucket + 0.5), 0, ${WAVE_BUCKET_COUNT - 1});
  int mkBone = clamp(int(aBoneId + 0.5), 0, ${BONES_PER_WAVE - 1});
  int mkIdx = mkWave * ${BONES_PER_WAVE} + mkBone;
  vec4 mkPS = uBonePosScale[mkIdx];
  vec4 mkQ = uBoneQuat[mkIdx];
  if (mkVis <= 0.001 || mkPS.w <= 0.0005) {
    transformed = vec3(0.0);
  } else {
    transformed.y *= mkPS.w;
    transformed = mkQuatRotate(mkQ, transformed) + mkPS.xyz;
    transformed *= mkVis;
  }
#endif
`
      );
  };

  return mat;
}

function createGpuWalkMaterial(baseMat, isShadow = false) {
  const mat = baseMat.clone();
  mat.customProgramCacheKey = () => (isShadow ? 'makkah_walk_shadow_v1' : 'makkah_walk_lambert_v1');

  mat.onBeforeCompile = (shader) => {
    if (isShadow) {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
attribute vec4 aWalkAnim;
`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
#ifdef USE_INSTANCING
  transformed.y += 0.016;
  transformed.x *= mix(1.0, 0.85, aWalkAnim.z);
  transformed.z *= mix(1.05, 0.88, aWalkAnim.z);
#endif
`
        );
      return;
    }

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float aBoneId;
attribute vec4 aWalkAnim;

vec3 mkRotX(vec3 v, float ang) {
  float c = cos(ang);
  float s = sin(ang);
  return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c);
}
`
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
#ifdef USE_INSTANCING
  int wBoneN = clamp(int(aBoneId + 0.5), 0, 5);
  float wAngN = 0.0;
  float wSwingN = sin(aWalkAnim.x) * aWalkAnim.y;
  if (wBoneN == 1) wAngN = wSwingN * 0.44;
  else if (wBoneN == 2) wAngN = -wSwingN * 0.44;
  else if (wBoneN == 3) wAngN = -wSwingN * 0.48;
  else if (wBoneN == 4) wAngN = wSwingN * 0.48;
  if (abs(wAngN) > 0.0001) {
    objectNormal = mkRotX(objectNormal, wAngN);
  }
#endif
`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
#ifdef USE_INSTANCING
  int wBone = clamp(int(aBoneId + 0.5), 0, 5);
  float wSwing = sin(aWalkAnim.x) * aWalkAnim.y;
  float standT = clamp(aWalkAnim.z, 0.0, 1.0);
  if (wBone == 1) {
    vec3 pv = vec3(0.195, 1.37, 0.0);
    transformed = mkRotX(transformed - pv, wSwing * 0.44) + pv;
  } else if (wBone == 2) {
    vec3 pv = vec3(-0.195, 1.37, 0.0);
    transformed = mkRotX(transformed - pv, -wSwing * 0.44) + pv;
  } else if (wBone == 3) {
    vec3 pv = vec3(0.086, 0.85, 0.0);
    transformed = mkRotX(transformed - pv, -wSwing * 0.48) + pv;
  } else if (wBone == 4) {
    vec3 pv = vec3(-0.086, 0.85, 0.0);
    transformed = mkRotX(transformed - pv, wSwing * 0.48) + pv;
  } else if (wBone == 5) {
    float hemT = clamp((0.78 - position.y) / 0.72, 0.0, 1.0);
    transformed.z += wSwing * 0.055 * hemT;
  }
  transformed.y += abs(sin(aWalkAnim.x)) * 0.028 * aWalkAnim.y;
  if (standT < 0.999) {
    float crouch = 1.0 - standT;
    transformed.y *= mix(1.0, 0.62, crouch);
    transformed.z -= crouch * 0.09 * clamp(1.0 - position.y * 0.65, 0.0, 1.0);
  }
#endif
`
      );
  };

  return mat;
}

function lerpAngle(a, b, t) {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

// ── Reusable Math Scratch (Zero Per-Frame GC) ────────────────────────────────
const _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
const _tmpMat = new THREE.Matrix4();
const _tmpPos = new THREE.Vector3();
const _tmpScale = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const _tmpColor = new THREE.Color();
const _tmpSphere = new THREE.Sphere(new THREE.Vector3(), 2.6);

const _flowOut = { x: 0, z: 0, bottleneck: 0 };
const _sepOut = { x: 0, z: 0, nearCount: 0 };
const _spawnOut = { x: 0, z: 0 };
const _obsOut = { x: 0, z: 0 };

const _qTorsoT1 = new THREE.Quaternion();
const _qShLocalT1 = new THREE.Quaternion();
const _qUpperWorldT1 = new THREE.Quaternion();
const _qElbLocalT1 = new THREE.Quaternion();
const _qForearmWorldT1 = new THREE.Quaternion();
const _vElbowOffsetT1 = new THREE.Vector3();
const _vShPosT1 = new THREE.Vector3();
const _vElbPosT1 = new THREE.Vector3();

const _tier1Pose = createEmptySalahPose();
const _tier1Frame = createEmptyCrowdPrayerFrame();
const _tier0Pose = createEmptySalahPose();
const _tier0PoseTail = createEmptySalahPose();
const _tier0Joints = createEmptyHeroPrayerJoints();
const _tier0MaleOpts = { isFemale: false };
const _tier0FemaleOpts = { isFemale: true };
const _tier0Upper = createArticulatedPrayerUpperTransforms();

function writeTier1ArticulatedArmBones(pose, frame, bonePS, boneQ, base) {
  const kneel = pose.kneelAmt < 0 ? 0 : pose.kneelAmt > 1 ? 1 : pose.kneelAmt;
  const standEnv = 1 - kneel;
  const suj = (pose.sujoodAmt < 0 ? 0 : pose.sujoodAmt > 1 ? 1 : pose.sujoodAmt) * kneel;
  const sit = kneel * (1 - suj);

  const ruku = (pose.rukuAmt < 0 ? 0 : pose.rukuAmt > 1 ? 1 : pose.rukuAmt) * standEnv;
  const uprightEnv = standEnv * (1 - ruku);
  const tak = (pose.takbirRaise < 0 ? 0 : pose.takbirRaise > 1 ? 1 : pose.takbirRaise) * uprightEnv;
  const qiy =
    (pose.qiyamFold < 0 ? 0 : pose.qiyamFold > 1 ? 1 : pose.qiyamFold) *
    uprightEnv *
    (1 - tak * 0.85);
  const neut = Math.max(0, uprightEnv - tak - qiy);
  const tash = pose.tashahhudAmt * sit;

  const sxL =
    -0.06 * neut - 0.64 * tak - 0.18 * qiy - 0.78 * ruku - 0.34 * sit - 1.36 * suj;
  const syL =
    0.0 * neut + 0.16 * tak - 1.03 * qiy - 0.65 * ruku + 0.07 * sit - 0.15 * suj;
  const szL =
    0.09 * neut + 0.44 * tak + 0.34 * qiy - 0.04 * ruku - 0.15 * sit + 1.48 * suj;

  const exL =
    -0.18 * neut - 2.14 * tak - 1.79 * qiy - 0.14 * ruku - 0.08 * sit - 2.05 * suj;
  const eyL =
    0.0 * neut - 0.14 * tak - 0.14 * qiy + 0.1 * ruku - 0.02 * sit + 0.05 * suj;
  const ezL =
    0.0 * neut - 0.26 * tak - 0.14 * qiy - 0.2 * ruku - 0.02 * sit + 0.08 * suj;

  const sxR =
    -0.06 * neut -
    0.64 * tak -
    0.25 * qiy -
    0.78 * ruku +
    lerp(-0.34, -0.41, tash) * sit -
    1.36 * suj;
  const syR =
    0.0 * neut -
    0.16 * tak +
    1.13 * qiy +
    0.65 * ruku +
    lerp(-0.07, 0.26, tash) * sit +
    0.15 * suj;
  const szR =
    -0.09 * neut -
    0.44 * tak -
    0.35 * qiy +
    0.04 * ruku +
    lerp(0.15, 0.14, tash) * sit -
    1.48 * suj;

  const exR =
    -0.18 * neut - 2.14 * tak - 1.66 * qiy - 0.14 * ruku - 0.08 * sit - 2.05 * suj;
  const eyR =
    0.0 * neut + 0.14 * tak + 0.13 * qiy - 0.1 * ruku + lerp(0.02, -0.02, tash) * sit - 0.05 * suj;
  const ezR =
    0.0 * neut + 0.26 * tak + 0.01 * qiy + 0.2 * ruku + lerp(0.02, 0.04, tash) * sit - 0.08 * suj;

  _tmpEuler.set(frame.torsoRx, 0, 0, 'XYZ');
  _qTorsoT1.setFromEuler(_tmpEuler);

  _vShPosT1.set(0.195, frame.armLY, frame.armLZ + 0.008 * qiy);
  _tmpEuler.set(sxL, syL, szL, 'XYZ');
  _qShLocalT1.setFromEuler(_tmpEuler);
  _qUpperWorldT1.multiplyQuaternions(_qTorsoT1, _qShLocalT1);

  _vElbowOffsetT1.set(0, -0.26, 0).applyQuaternion(_qUpperWorldT1);
  _vElbPosT1.addVectors(_vShPosT1, _vElbowOffsetT1);
  _tmpEuler.set(exL, eyL, ezL, 'XYZ');
  _qElbLocalT1.setFromEuler(_tmpEuler);
  _qForearmWorldT1.multiplyQuaternions(_qUpperWorldT1, _qElbLocalT1);

  bonePS[base + 4].set(_vShPosT1.x, _vShPosT1.y, _vShPosT1.z, 1);
  boneQ[base + 4].set(_qUpperWorldT1.x, _qUpperWorldT1.y, _qUpperWorldT1.z, _qUpperWorldT1.w);
  bonePS[base + 6].set(_vElbPosT1.x, _vElbPosT1.y, _vElbPosT1.z, 1);
  boneQ[base + 6].set(
    _qForearmWorldT1.x,
    _qForearmWorldT1.y,
    _qForearmWorldT1.z,
    _qForearmWorldT1.w
  );

  _vShPosT1.set(-0.195, frame.armRY, frame.armRZ);
  _tmpEuler.set(sxR, syR, szR, 'XYZ');
  _qShLocalT1.setFromEuler(_tmpEuler);
  _qUpperWorldT1.multiplyQuaternions(_qTorsoT1, _qShLocalT1);

  _vElbowOffsetT1.set(0, -0.26, 0).applyQuaternion(_qUpperWorldT1);
  _vElbPosT1.addVectors(_vShPosT1, _vElbowOffsetT1);
  _tmpEuler.set(exR, eyR, ezR, 'XYZ');
  _qElbLocalT1.setFromEuler(_tmpEuler);
  _qForearmWorldT1.multiplyQuaternions(_qUpperWorldT1, _qElbLocalT1);

  bonePS[base + 5].set(_vShPosT1.x, _vShPosT1.y, _vShPosT1.z, 1);
  boneQ[base + 5].set(_qUpperWorldT1.x, _qUpperWorldT1.y, _qUpperWorldT1.z, _qUpperWorldT1.w);
  bonePS[base + 7].set(_vElbPosT1.x, _vElbPosT1.y, _vElbPosT1.z, 1);
  boneQ[base + 7].set(
    _qForearmWorldT1.x,
    _qForearmWorldT1.y,
    _qForearmWorldT1.z,
    _qForearmWorldT1.w
  );
}

function applyMakkahTakbirJoints(pose, j) {
  const kneel = pose.kneelAmt < 0 ? 0 : pose.kneelAmt > 1 ? 1 : pose.kneelAmt;
  const ruku = pose.rukuAmt < 0 ? 0 : pose.rukuAmt > 1 ? 1 : pose.rukuAmt;
  const takbir =
    (pose.takbirRaise < 0 ? 0 : pose.takbirRaise > 1 ? 1 : pose.takbirRaise) *
    (1 - kneel) *
    (1 - ruku);
  if (takbir <= 0.001) return;

  j.armL_sx += (-0.58 - -1.02) * takbir;
  j.armL_sy += (0.16 - 0.38) * takbir;
  j.armL_sz += (0.44 - 0.49) * takbir;
  j.armL_ex += (-2.04 - -2.44) * takbir;
  j.armL_ey += (-0.12 - -0.26) * takbir;
  j.armL_ez += (-0.26 - -0.34) * takbir;
  j.wristL_rx += (0.431 - 0.38) * takbir;
  j.wristL_ry += (-0.939 - -0.61) * takbir;
  j.wristL_rz += (1.221 - 0.32) * takbir;

  j.armR_sx += (-0.58 - -1.02) * takbir;
  j.armR_sy += (-0.16 - -0.38) * takbir;
  j.armR_sz += (-0.44 - -0.49) * takbir;
  j.armR_ex += (-2.04 - -2.44) * takbir;
  j.armR_ey += (0.12 - 0.26) * takbir;
  j.armR_ez += (0.26 - 0.34) * takbir;
  j.wristR_rx += (0.431 - 0.38) * takbir;
  j.wristR_ry += (0.939 - 0.61) * takbir;
  j.wristR_rz += (-1.221 - -0.32) * takbir;
}

/**
 * SynchronizedPrayerAnimator:
 * Optimized dual-tier GPU+CPU congregational animator:
 *   - Tier 1: Spatial sectors with frustum culling, shared vertex buffers, progressive
 *             mesh.count reveal/despawn, and distant contact-shadow culling (zero visible loss).
 *   - Tier 0: Spatial-grid lookup prioritizing closest in-frustum worshippers, scaled
 *             gracefully to AdaptiveQualityState, with static-hold pose caching.
 */
export class SynchronizedPrayerAnimator {
  constructor(ctx) {
    this.ctx = ctx;
    this.group = new THREE.Group();
    this.group.name = 'makkahLiveCongregationGroup';
    this.group.visible = false;
    ctx.root.add(this.group);

    this.layout = null;
    this.built = false;

    this._localDisposables = [];
    this._sectors = [];
    this._slotSectorIdx = null;
    this._slotFullLocal = null;
    this._slotMaleSkinLocal = null;
    this._slotSubKind = null; // 0=none,1=ihram,2=thobe,3=trouser,4=female
    this._slotSubLocal = null;
    this._slotHgKind = null; // 0=none,1=taqiyah,2=shemagh
    this._slotHgLocal = null;

    // Spatial hash grid for O(1) near lookup
    this._cellHead = null;
    this._cellNext = null;
    this._gridMinX = 0;
    this._gridMinZ = 0;
    this._gridCols = 0;
    this._gridRows = 0;

    // Near pool state
    this._nearFlags = null;
    this._activeNearSlots = new Int32Array(MAX_NEAR_POOL_CAPACITY);
    this._candSlots = new Int32Array(MAX_NEAR_POOL_CAPACITY);
    this._candDistSq = new Float32Array(MAX_NEAR_POOL_CAPACITY);
    this._activeNearCount = 0;
    this._lastNearRefreshTime = -99;
    this._lastCamX = 99999;
    this._lastCamZ = 99999;
    this._lastFwdX = 0;
    this._lastFwdZ = 0;
    this._lastNearOrderMax = -1;
    this._lastNearCap = -1;

    // Dynamic gate inflow / dispersal crowd simulation state
    this._flowSys = null;
    this._orderSortedSlots = null;
    this._slotState = null; // SLOT_WAIT..SLOT_EXITED
    this._slotDynamicHidden = null;
    this._initializedPhase = 'NONE';
    this._prevFillProgress = -1;
    this._prevDespawnProgress = -1;
    this._needNearRefresh = false;
    this._wColorsDirty = false;
    this._inflowCursor = 0;
    this._departCursor = 0;
    this._simFrameCount = 0;
    this._maxSpawnedOrder = 0.0;

    // Object-pooled GPU walking crowd buffers
    this._walkerGroup = null;
    this._walkAnimData = null;
    this._walkAnimAttr = null;
    this._wInsts = null;
    this._wActive = null;
    this._wMode = null;
    this._wSlot = null;
    this._wX = null;
    this._wY = null;
    this._wZ = null;
    this._wVx = null;
    this._wVz = null;
    this._wYaw = null;
    this._wPhase = null;
    this._wSpeed = null;
    this._wStandT = null;
    this._wTurnT = null;
    this._wTimer = null;
    this._wFieldId = null;
    this._wFreeStack = null;
    this._wFreeTop = 0;
    this._activeWalkerCount = 0;
    this._highWaterWalkerIdx = -1;

    // Pose & static-hold caching state
    this._tier0NeedRewrite = true;
    this._lastTier0Signature = '';
    this._lastTier1UpdateSignature = '';
    this._lastTier1BreathSec = -99;
    this._tier0VisibleUpperMask = new Uint8Array(18);

    const bonePosScale = [];
    const boneQuat = [];
    for (let i = 0; i < TOTAL_BONE_UNIFORMS; i++) {
      bonePosScale.push(new THREE.Vector4(0, 0, 0, 1));
      boneQuat.push(new THREE.Vector4(0, 0, 0, 1));
    }
    const waveShadow = [];
    for (let i = 0; i < WAVE_BUCKET_COUNT; i++) {
      waveShadow.push(new THREE.Vector4(0, 0.78, 0.82, 0));
    }

    this._uniforms = {
      uBonePosScale: { value: bonePosScale },
      uBoneQuat: { value: boneQuat },
      uWaveShadow: { value: waveShadow },
      uOrderMin: { value: 0.0 },
      uOrderMax: { value: 1.0 },
    };

    this._tier0ArtPool = null;
    this._tier0UpperInsts = null;
  }

  ensurePoolBuilt(layout) {
    if (this.built && this.layout === layout) return;
    this.disposeActivePools();

    this.layout = layout;
    const N = layout.count;
    if (N <= 0) return;
    if (!this.ctx.crowd) return;

    this._nearFlags = new Uint8Array(N);
    this._slotState = new Uint8Array(N);
    this._slotDynamicHidden = new Uint8Array(N);
    this._initializedPhase = 'NONE';
    this._prevFillProgress = -1;
    this._prevDespawnProgress = -1;
    this._needNearRefresh = false;
    this._wColorsDirty = false;
    this._inflowCursor = 0;
    this._departCursor = N - 1;
    this._maxSpawnedOrder = 0.0;
    this._activeNearCount = 0;
    this._lastNearRefreshTime = -99;
    this._tier0NeedRewrite = true;
    this._lastTier0Signature = '';
    this._lastTier1UpdateSignature = '';

    // Precompute sorted permutation ascending by orderParam for O(1) amortized inflow & dispersal cursors
    const orderSorted = new Int32Array(N);
    for (let i = 0; i < N; i++) orderSorted[i] = i;
    orderSorted.sort((a, b) => layout.orderParam[a] - layout.orderParam[b]);
    this._orderSortedSlots = orderSorted;

    // Precompute 2D Haram Vector Flow-Fields + Doorway Bottleneck Mask once lazily
    if (!this._flowSys) {
      this._flowSys = new HaramCrowdFlowFieldSystem(this.ctx);
    }

    const {
      geos,
      lowGeos,
      skinBaseMat,
      clothBaseMat,
      hairBaseMat,
      faceFeatureMat,
      faceScleraMat,
      faceGlintMat,
      faceLipMat,
      crowdAgalMat,
      shemaghCheckMat,
    } = this.ctx.crowd;

    const contactShadowMat = this.ctx.mats.contactShadowMat;

    const trackLocal = (item) => {
      this._localDisposables.push(item);
      return item;
    };

    // ── 1. Build Spatial Hash Grid over all slots (10m x 10m cells) ──────────
    let gMinX = Infinity;
    let gMaxX = -Infinity;
    let gMinZ = Infinity;
    let gMaxZ = -Infinity;
    for (let i = 0; i < N; i++) {
      const lx = layout.x[i];
      const lz = layout.z[i];
      if (lx < gMinX) gMinX = lx;
      if (lx > gMaxX) gMaxX = lx;
      if (lz < gMinZ) gMinZ = lz;
      if (lz > gMaxZ) gMaxZ = lz;
    }
    this._gridMinX = gMinX - 1.0;
    this._gridMinZ = gMinZ - 1.0;
    this._gridCols = Math.max(1, Math.ceil((gMaxX - gMinX + 2.0) / NEAR_GRID_CELL));
    this._gridRows = Math.max(1, Math.ceil((gMaxZ - gMinZ + 2.0) / NEAR_GRID_CELL));
    this._cellHead = new Int32Array(this._gridCols * this._gridRows).fill(-1);
    this._cellNext = new Int32Array(N).fill(-1);
    for (let i = 0; i < N; i++) {
      const cx = Math.min(this._gridCols - 1, Math.max(0, Math.floor((layout.x[i] - this._gridMinX) / NEAR_GRID_CELL)));
      const cz = Math.min(this._gridRows - 1, Math.max(0, Math.floor((layout.z[i] - this._gridMinZ) / NEAR_GRID_CELL)));
      const cellIdx = cz * this._gridCols + cx;
      this._cellNext[i] = this._cellHead[cellIdx];
      this._cellHead[cellIdx] = i;
    }

    // ── 2. Build Base Non-Indexed Multi-Bone Geometries ONCE (shared across sectors) ─
    const shiftLower = (srcGeo) => {
      const g = srcGeo.clone();
      g.translate(0, -0.85, 0);
      return g;
    };

    const gThobeLowerTmp = shiftLower(lowGeos.cThobeLowerGeoLow);
    const gIzarLowerTmp = shiftLower(lowGeos.cIzarGeoLow);
    // Fuller modest ankle-length Abaya lower drape for females (never narrow leg-hugging cut)
    const gAbayaLowerTmp = shiftLower(lowGeos.cAbayaLowerGeoLow);
    gAbayaLowerTmp.scale(1.06, 1.02, 0.94);
    const gTrouserLowerTmp = shiftLower(lowGeos.cTrouserPelvisGeoLow);
    const femaleFootNubTmp = new THREE.BoxGeometry(0.056, 0.036, 0.12);

    const upperArmLowGeo = trackLocal(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, -0.262),
          new THREE.Vector2(0.042, -0.256),
          new THREE.Vector2(0.047, -0.14),
          new THREE.Vector2(0.052, -0.02),
          new THREE.Vector2(0.0, 0.032),
        ],
        6
      )
    );
    const forearmLowGeo = trackLocal(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, -0.242),
          new THREE.Vector2(0.034, -0.236),
          new THREE.Vector2(0.041, -0.11),
          new THREE.Vector2(0.045, -0.01),
          new THREE.Vector2(0.036, 0.025),
          new THREE.Vector2(0.0, 0.035),
        ],
        6
      )
    );

    const baseSkinGeo = trackLocal(
      mergeBoneParts([
        { geo: lowGeos.cHeadGeoLow, boneId: 3 },
        { geo: lowGeos.cLegBareGeoLow, boneId: 0, offset: [0.086, 0, 0] },
        { geo: lowGeos.cLegBareGeoLow, boneId: 0, offset: [-0.086, 0, 0] },
        { geo: lowGeos.cHandGeoLow, boneId: 6, offset: [0, 0.215, -0.041] },
        { geo: lowGeos.cHandGeoLow, boneId: 7, offset: [0, 0.215, -0.041] },
      ])
    );
    // Dedicated female Tier-1 skin geo: NO bare/trouser leg calves sticking out below Abaya!
    const baseFemaleSkinGeo = trackLocal(
      mergeBoneParts([
        { geo: lowGeos.cHeadGeoLow, boneId: 3 },
        { geo: femaleFootNubTmp, boneId: 0, offset: [0.068, -0.822, 0.022] },
        { geo: femaleFootNubTmp, boneId: 0, offset: [-0.068, -0.822, 0.022] },
        { geo: lowGeos.cHandGeoLow, boneId: 6, offset: [0, 0.215, -0.041] },
        { geo: lowGeos.cHandGeoLow, boneId: 7, offset: [0, 0.215, -0.041] },
      ])
    );
    const baseTorsoGeo = trackLocal(mergeBoneParts([{ geo: lowGeos.cTorsoGeoLow, boneId: 2 }]));
    const baseArmsGeo = trackLocal(
      mergeBoneParts([
        { geo: upperArmLowGeo, boneId: 4 },
        { geo: upperArmLowGeo, boneId: 5 },
        { geo: forearmLowGeo, boneId: 6 },
        { geo: forearmLowGeo, boneId: 7 },
      ])
    );
    const baseIhramGeo = trackLocal(
      mergeBoneParts([
        { geo: gIzarLowerTmp, boneId: 0 },
        { geo: lowGeos.cSeatedLowerGeoLow, boneId: 1 },
      ])
    );
    const baseThobeGeo = trackLocal(
      mergeBoneParts([
        { geo: gThobeLowerTmp, boneId: 0 },
        { geo: lowGeos.cSeatedLowerGeoLow, boneId: 1 },
      ])
    );
    const baseTrouserGeo = trackLocal(
      mergeBoneParts([
        { geo: gTrouserLowerTmp, boneId: 0 },
        { geo: lowGeos.cSeatedLowerGeoLow, boneId: 1 },
      ])
    );
    const baseAbayaGeo = trackLocal(
      mergeBoneParts([
        { geo: gAbayaLowerTmp, boneId: 0 },
        { geo: lowGeos.cSeatedLowerGeoLow, boneId: 1 },
      ])
    );
    const baseHijabGeo = trackLocal(
      mergeBoneParts([
        { geo: lowGeos.cHijabGeoLow, boneId: 3 },
        { geo: lowGeos.cKhimarGeoLow, boneId: 2, offset: [0, 0.16, 0] },
      ])
    );
    const baseTaqiyahGeo = trackLocal(mergeBoneParts([{ geo: geos.cTaqiyahGeo, boneId: 3 }]));
    const baseShemaghGeo = trackLocal(mergeBoneParts([{ geo: geos.cShemaghGeo, boneId: 3 }]));
    const baseShadowGeo = trackLocal(geos.cShadowGeo.clone());

    gThobeLowerTmp.dispose();
    gIzarLowerTmp.dispose();
    gAbayaLowerTmp.dispose();
    gTrouserLowerTmp.dispose();

    const matSkin = trackLocal(createGpuCrowdMaterial(skinBaseMat, this._uniforms));
    const matCloth = trackLocal(createGpuCrowdMaterial(clothBaseMat, this._uniforms));
    const matShadow = trackLocal(
      createGpuCrowdMaterial(contactShadowMat, { ...this._uniforms, isShadow: true })
    );

    // ── 3. Partition into Spatial Sectors & Sort Each by orderParam ──────────
    const SECTOR_COUNT = 12;
    /** @type {number[][]} */
    const sectorBuckets = Array.from({ length: SECTOR_COUNT }, () => []);
    for (let i = 0; i < N; i++) {
      const sid = getMakkahSectorId(layout.x[i], layout.z[i], layout.zone[i]);
      sectorBuckets[sid].push(i);
    }

    this._slotSectorIdx = new Int16Array(N).fill(-1);
    this._slotFullLocal = new Int32Array(N).fill(-1);
    this._slotMaleSkinLocal = new Int32Array(N).fill(-1);
    this._slotSubKind = new Uint8Array(N);
    this._slotSubLocal = new Int32Array(N).fill(-1);
    this._slotHgKind = new Uint8Array(N);
    this._slotHgLocal = new Int32Array(N).fill(-1);

    for (let sid = 0; sid < SECTOR_COUNT; sid++) {
      const bucket = sectorBuckets[sid];
      if (bucket.length === 0) continue;

      // Sort by orderParam ascending so binary search + mesh.count culls unrevealed rows cleanly
      bucket.sort((a, b) => layout.orderParam[a] - layout.orderParam[b]);

      const secIdx = this._sectors.length;
      const sectorGroup = new THREE.Group();
      sectorGroup.name = `makkahPrayerSector_${sid}`;
      this.group.add(sectorGroup);

      const box = new THREE.Box3();
      const sCount = bucket.length;

      const maleSlots = [];
      const ihramSlots = [];
      const thobeSlots = [];
      const trouserSlots = [];
      const femaleSlots = [];
      const taqiyahSlots = [];
      const shemaghSlots = [];

      for (let k = 0; k < sCount; k++) {
        const s = bucket[k];
        this._slotSectorIdx[s] = secIdx;
        this._slotFullLocal[s] = k;

        _tmpPos.set(layout.x[s], layout.y[s], layout.z[s]);
        box.expandByPoint(_tmpPos);

        if (layout.isFemale[s] === 1) {
          this._slotSubKind[s] = 4;
          this._slotSubLocal[s] = femaleSlots.length;
          femaleSlots.push(s);
        } else {
          this._slotMaleSkinLocal[s] = maleSlots.length;
          maleSlots.push(s);

          const ok = layout.outfitKind[s];
          if (ok === 1) {
            this._slotSubKind[s] = 1;
            this._slotSubLocal[s] = ihramSlots.length;
            ihramSlots.push(s);
          } else if (ok === 0) {
            this._slotSubKind[s] = 3;
            this._slotSubLocal[s] = trouserSlots.length;
            trouserSlots.push(s);
          } else {
            this._slotSubKind[s] = 2;
            this._slotSubLocal[s] = thobeSlots.length;
            thobeSlots.push(s);
          }

          const hg = layout.headgearKind[s];
          if (hg === 1 || hg === 0) {
            this._slotHgKind[s] = 1;
            this._slotHgLocal[s] = taqiyahSlots.length;
            taqiyahSlots.push(s);
          } else if (hg === 2 || hg === 3) {
            this._slotHgKind[s] = 2;
            this._slotHgLocal[s] = shemaghSlots.length;
            shemaghSlots.push(s);
          }
        }
      }

      // Generous padding so standing/sujud worshippers at screen edges never get clipped
      box.min.x -= 2.4;
      box.min.y -= 0.5;
      box.min.z -= 2.4;
      box.max.x += 2.4;
      box.max.y += 2.6;
      box.max.z += 2.4;

      const sectorBundles = [];
      const buildSectorMesh = (baseGeo, mat, slotIndices, colorPicker) => {
        const count = slotIndices.length;
        if (count <= 0) return null;

        const geo = trackLocal(createSectorSharedGeometry(baseGeo));
        const mesh = trackLocal(new THREE.InstancedMesh(geo, mat, count));
        mesh.frustumCulled = false;
        mesh.castShadow = false;
        mesh.receiveShadow = false;

        const waveArr = new Float32Array(count);
        const orderArr = new Float32Array(count);
        const nearHideArr = new Float32Array(count);

        for (let k = 0; k < count; k++) {
          const s = slotIndices[k];
          _tmpPos.set(layout.x[s], layout.y[s], layout.z[s]);
          _tmpEuler.set(0, layout.yaw[s], 0, 'XYZ');
          _tmpQuat.setFromEuler(_tmpEuler);
          const scW = layout.widthScale[s];
          const scH = layout.heightScale[s];
          _tmpScale.set(scW, scH, scW);
          _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
          mesh.setMatrixAt(k, _tmpMat);

          if (colorPicker) {
            _tmpColor.setHex(colorPicker(s));
            mesh.setColorAt(k, _tmpColor);
          }

          const d = layout.reactionDelay[s];
          let wBucket = 0;
          if (d > 0.01) {
            wBucket = 1 + Math.min(4, Math.max(0, Math.round(((d - 0.05) / 0.2) * 4)));
          }
          waveArr[k] = wBucket;
          orderArr[k] = layout.orderParam[s];
          nearHideArr[k] = 0;
        }

        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

        geo.setAttribute('aWaveBucket', new THREE.InstancedBufferAttribute(waveArr, 1));
        geo.setAttribute('aOrderParam', new THREE.InstancedBufferAttribute(orderArr, 1));
        const nearAttr = new THREE.InstancedBufferAttribute(nearHideArr, 1);
        nearAttr.setUsage(THREE.DynamicDrawUsage);
        geo.setAttribute('aNearHide', nearAttr);

        sectorGroup.add(mesh);
        const bundle = {
          mesh,
          nearAttr,
          orderArr,
          maxCount: count,
          dirtyMin: count,
          dirtyMax: -1,
        };
        sectorBundles.push(bundle);
        return bundle;
      };

      const mSkin = buildSectorMesh(baseSkinGeo, matSkin, maleSlots, (s) => layout.skinHex[s]);
      const mSkinFemale = buildSectorMesh(
        baseFemaleSkinGeo,
        matSkin,
        femaleSlots,
        (s) => layout.skinHex[s]
      );
      const mTorso = buildSectorMesh(baseTorsoGeo, matCloth, bucket, (s) => layout.upperHex[s]);
      const mArms = buildSectorMesh(baseArmsGeo, matCloth, bucket, (s) => layout.armHex[s]);
      const mShadow = buildSectorMesh(baseShadowGeo, matShadow, bucket, null);
      const mIhram = buildSectorMesh(baseIhramGeo, matCloth, ihramSlots, (s) => layout.lowerHex[s]);
      const mThobe = buildSectorMesh(baseThobeGeo, matCloth, thobeSlots, (s) => layout.lowerHex[s]);
      const mTrouser = buildSectorMesh(baseTrouserGeo, matCloth, trouserSlots, (s) => layout.lowerHex[s]);
      const mAbaya = buildSectorMesh(baseAbayaGeo, matCloth, femaleSlots, (s) => layout.lowerHex[s]);
      const mHijab = buildSectorMesh(baseHijabGeo, matCloth, femaleSlots, (s) => layout.headgearHex[s]);
      const mTaqiyah = buildSectorMesh(
        baseTaqiyahGeo,
        matCloth,
        taqiyahSlots,
        (s) => (layout.headgearKind[s] === 1 ? layout.headgearHex[s] : layout.hairHex[s])
      );
      const mShemagh = buildSectorMesh(baseShemaghGeo, matCloth, shemaghSlots, (s) => layout.headgearHex[s]);

      this._sectors.push({
        group: sectorGroup,
        box,
        minOrder: layout.orderParam[bucket[0]],
        maxOrder: layout.orderParam[bucket[sCount - 1]],
        bundles: sectorBundles,
        mSkin,
        mSkinFemale,
        mTorso,
        mArms,
        mShadow,
        mIhram,
        mThobe,
        mTrouser,
        mAbaya,
        mHijab,
        mTaqiyah,
        mShemagh,
        lastOrderLimit: -1,
      });
    }

    // ── 4. Build Tier 0 Articulated Near Pool ────────────────────────────────
    this._tier0ArtPool = createArticulatedPrayerPool(
      geos,
      clothBaseMat,
      skinBaseMat,
      MAX_NEAR_POOL_CAPACITY,
      trackLocal,
      false
    );
    this.group.add(this._tier0ArtPool.group);

    const makeNearUpper = (geo, mat) => {
      const inst = trackLocal(new THREE.InstancedMesh(geo, mat, MAX_NEAR_POOL_CAPACITY));
      inst.frustumCulled = false;
      inst.castShadow = false;
      inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      for (let i = 0; i < MAX_NEAR_POOL_CAPACITY; i++) {
        inst.setMatrixAt(i, _zeroMat);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.count = 0;
      inst.visible = false;
      this.group.add(inst);
      return inst;
    };

    this._tier0UpperInsts = {
      torso: makeNearUpper(geos.cTorsoGeo, clothBaseMat),
      shirtTorso: makeNearUpper(geos.cShirtTorsoGeo, clothBaseMat),
      head: makeNearUpper(geos.cHeadGeo, skinBaseMat),
      faceSclera: makeNearUpper(geos.cFaceScleraGeo, faceScleraMat),
      faceDetail: makeNearUpper(geos.cFaceDetailGeo, faceFeatureMat),
      faceGlint: makeNearUpper(geos.cFaceGlintGeo, faceGlintMat),
      faceLips: makeNearUpper(geos.cFaceLipsGeo, faceLipMat),
      beard: makeNearUpper(geos.cMaleBeardGeo, hairBaseMat),
      lightBeard: makeNearUpper(geos.cLightBeardGeo, hairBaseMat),
      hair: makeNearUpper(geos.cHairCapGeo, hairBaseMat),
      taqiyah: makeNearUpper(geos.cTaqiyahGeo, clothBaseMat),
      shemagh: makeNearUpper(geos.cShemaghGeo, shemaghCheckMat || clothBaseMat),
      ghutra: makeNearUpper(geos.cShemaghGeo, clothBaseMat),
      agal: makeNearUpper(geos.cAgalGeo, crowdAgalMat),
      hijab: makeNearUpper(geos.cHijabGeo, clothBaseMat),
      khimar: makeNearUpper(geos.cKhimarGeo, clothBaseMat),
      niqab: makeNearUpper(geos.cNiqabGeo, clothBaseMat),
      shadow: makeNearUpper(geos.cShadowGeo, contactShadowMat),
    };

    // ── 5. Build GPU-Instanced Pooled Walking Crowd (Inflow & Dispersal) ──────
    this._walkerGroup = new THREE.Group();
    this._walkerGroup.name = 'makkahLiveWalkerPool';
    this._walkerGroup.visible = false;
    this.group.add(this._walkerGroup);

    this._walkAnimData = new Float32Array(MAX_WALKER_POOL * 4);
    this._walkAnimAttr = new THREE.InstancedBufferAttribute(this._walkAnimData, 4);
    this._walkAnimAttr.setUsage(THREE.DynamicDrawUsage);

    const walkSkinGeoMale = trackLocal(
      mergeBoneParts([
        { geo: lowGeos.cHeadGeoLow, boneId: 0, offset: [0, 1.59, 0.014] },
        { geo: lowGeos.cHandGeoLow, boneId: 1, offset: [0.195, 1.37, 0] },
        { geo: lowGeos.cHandGeoLow, boneId: 2, offset: [-0.195, 1.37, 0] },
        { geo: lowGeos.cLegBareGeoLow, boneId: 3, offset: [0.086, 0.85, 0] },
        { geo: lowGeos.cLegBareGeoLow, boneId: 4, offset: [-0.086, 0.85, 0] },
      ])
    );
    const walkSkinGeoFemale = trackLocal(
      mergeBoneParts([
        { geo: lowGeos.cHeadGeoLow, boneId: 0, offset: [0, 1.59, 0.014] },
        { geo: lowGeos.cHandGeoLow, boneId: 1, offset: [0.195, 1.37, 0] },
        { geo: lowGeos.cHandGeoLow, boneId: 2, offset: [-0.195, 1.37, 0] },
        { geo: femaleFootNubTmp, boneId: 3, offset: [0.068, 0.024, 0.025] },
        { geo: femaleFootNubTmp, boneId: 4, offset: [-0.068, 0.024, 0.025] },
      ])
    );
    femaleFootNubTmp.dispose();

    const walkTorsoGeo = trackLocal(
      mergeBoneParts([{ geo: lowGeos.cTorsoGeoLow, boneId: 0, offset: [0, 1.175, 0] }])
    );
    const walkArmsGeo = trackLocal(
      mergeBoneParts([
        { geo: upperArmLowGeo, boneId: 1, offset: [0.195, 1.37, 0] },
        { geo: upperArmLowGeo, boneId: 2, offset: [-0.195, 1.37, 0] },
        { geo: forearmLowGeo, boneId: 1, offset: [0.195, 1.11, 0] },
        { geo: forearmLowGeo, boneId: 2, offset: [-0.195, 1.11, 0] },
      ])
    );
    const walkThobeGeo = trackLocal(mergeBoneParts([{ geo: lowGeos.cThobeGeoLow, boneId: 5 }]));
    const walkIzarGeo = trackLocal(mergeBoneParts([{ geo: lowGeos.cIzarGeoLow, boneId: 5 }]));
    const legTrouTmp = lowGeos.cLegBareGeoLow.clone();
    legTrouTmp.scale(1.12, 0.96, 1.12);
    const walkTrouserGeo = trackLocal(
      mergeBoneParts([
        { geo: lowGeos.cTrouserPelvisGeoLow, boneId: 0 },
        { geo: legTrouTmp, boneId: 3, offset: [0.086, 0.85, 0] },
        { geo: legTrouTmp, boneId: 4, offset: [-0.086, 0.85, 0] },
      ])
    );
    legTrouTmp.dispose();

    // Full loose flowing Abaya gown (`geos.cAbayaGeo`) matching normal Masjid al-Haram women 100%
    const walkAbayaGeo = trackLocal(mergeBoneParts([{ geo: geos.cAbayaGeo, boneId: 5 }]));
    const walkHijabGeo = trackLocal(
      mergeBoneParts([
        { geo: lowGeos.cHijabGeoLow, boneId: 0, offset: [0, 1.56, 0.014] },
        { geo: lowGeos.cKhimarGeoLow, boneId: 0, offset: [0, 1.345, 0] },
      ])
    );
    const walkNiqabGeo = trackLocal(
      mergeBoneParts([{ geo: geos.cNiqabGeo, boneId: 0, offset: [0, 1.56, 0.014] }])
    );
    const walkTaqiyahGeo = trackLocal(
      mergeBoneParts([{ geo: geos.cTaqiyahGeo, boneId: 0, offset: [0, 1.59, 0.014] }])
    );
    const walkShemaghGeo = trackLocal(
      mergeBoneParts([{ geo: geos.cShemaghGeo, boneId: 0, offset: [0, 1.59, 0.014] }])
    );
    const walkShadowGeo = trackLocal(geos.cShadowGeo.clone());

    const walkMatSkin = trackLocal(createGpuWalkMaterial(skinBaseMat, false));
    const walkMatCloth = trackLocal(createGpuWalkMaterial(clothBaseMat, false));
    const walkMatShadow = trackLocal(createGpuWalkMaterial(contactShadowMat, true));

    const makeWalkInst = (baseGeo, mat, withColors = true) => {
      baseGeo.setAttribute('aWalkAnim', this._walkAnimAttr);
      const inst = trackLocal(new THREE.InstancedMesh(baseGeo, mat, MAX_WALKER_POOL));
      inst.frustumCulled = false;
      inst.castShadow = false;
      inst.receiveShadow = false;
      inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      for (let i = 0; i < MAX_WALKER_POOL; i++) {
        inst.setMatrixAt(i, _zeroMat);
        if (withColors) {
          _tmpColor.setHex(0xffffff);
          inst.setColorAt(i, _tmpColor);
        }
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.count = 0;
      this._walkerGroup.add(inst);
      return inst;
    };

    this._wInsts = {
      skinMale: makeWalkInst(walkSkinGeoMale, walkMatSkin, true),
      skinFemale: makeWalkInst(walkSkinGeoFemale, walkMatSkin, true),
      torso: makeWalkInst(walkTorsoGeo, walkMatCloth, true),
      arms: makeWalkInst(walkArmsGeo, walkMatCloth, true),
      thobe: makeWalkInst(walkThobeGeo, walkMatCloth, true),
      izar: makeWalkInst(walkIzarGeo, walkMatCloth, true),
      trouser: makeWalkInst(walkTrouserGeo, walkMatCloth, true),
      abaya: makeWalkInst(walkAbayaGeo, walkMatCloth, true),
      hijab: makeWalkInst(walkHijabGeo, walkMatCloth, true),
      niqab: makeWalkInst(walkNiqabGeo, walkMatCloth, true),
      taqiyah: makeWalkInst(walkTaqiyahGeo, walkMatCloth, true),
      shemagh: makeWalkInst(walkShemaghGeo, walkMatCloth, true),
      shadow: makeWalkInst(walkShadowGeo, walkMatShadow, false),
    };

    this._wActive = new Uint8Array(MAX_WALKER_POOL);
    this._wMode = new Uint8Array(MAX_WALKER_POOL);
    this._wSlot = new Int32Array(MAX_WALKER_POOL).fill(-1);
    this._wX = new Float32Array(MAX_WALKER_POOL);
    this._wY = new Float32Array(MAX_WALKER_POOL);
    this._wZ = new Float32Array(MAX_WALKER_POOL);
    this._wVx = new Float32Array(MAX_WALKER_POOL);
    this._wVz = new Float32Array(MAX_WALKER_POOL);
    this._wYaw = new Float32Array(MAX_WALKER_POOL);
    this._wPhase = new Float32Array(MAX_WALKER_POOL);
    this._wSpeed = new Float32Array(MAX_WALKER_POOL);
    this._wStandT = new Float32Array(MAX_WALKER_POOL);
    this._wTurnT = new Float32Array(MAX_WALKER_POOL);
    this._wTimer = new Float32Array(MAX_WALKER_POOL);
    this._wFieldId = new Int8Array(MAX_WALKER_POOL);
    this._wFreeStack = new Int32Array(MAX_WALKER_POOL);
    for (let i = 0; i < MAX_WALKER_POOL; i++) {
      this._wFreeStack[i] = MAX_WALKER_POOL - 1 - i;
    }
    this._wFreeTop = MAX_WALKER_POOL;
    this._activeWalkerCount = 0;
    this._highWaterWalkerIdx = -1;

    this.built = true;
  }

  _markBundleNearDirty(bundle, k, hideVal) {
    if (!bundle) return;
    if (bundle.nearAttr.getX(k) === hideVal) return;
    bundle.nearAttr.setX(k, hideVal);
    if (k < bundle.dirtyMin) bundle.dirtyMin = k;
    if (k > bundle.dirtyMax) bundle.dirtyMax = k;
  }

  _syncSlotTier1Visibility(s) {
    const hideVal =
      this._nearFlags[s] === 1 || this._slotDynamicHidden[s] === 1 ? 1 : 0;
    const secIdx = this._slotSectorIdx[s];
    if (secIdx < 0) return;
    const sec = this._sectors[secIdx];
    const kFull = this._slotFullLocal[s];

    this._markBundleNearDirty(sec.mTorso, kFull, hideVal);
    this._markBundleNearDirty(sec.mArms, kFull, hideVal);
    this._markBundleNearDirty(sec.mShadow, kFull, hideVal);

    const kSub = this._slotSubLocal[s];
    if (this.layout.isFemale[s] === 1) {
      this._markBundleNearDirty(sec.mSkinFemale, kSub, hideVal);
      this._markBundleNearDirty(sec.mAbaya, kSub, hideVal);
      this._markBundleNearDirty(sec.mHijab, kSub, hideVal);
    } else {
      const kMaleSkin = this._slotMaleSkinLocal[s];
      this._markBundleNearDirty(sec.mSkin, kMaleSkin, hideVal);
      if (kSub >= 0) {
        const sk = this._slotSubKind[s];
        if (sk === 1) this._markBundleNearDirty(sec.mIhram, kSub, hideVal);
        else if (sk === 2) this._markBundleNearDirty(sec.mThobe, kSub, hideVal);
        else if (sk === 3) this._markBundleNearDirty(sec.mTrouser, kSub, hideVal);
      }
      const kHg = this._slotHgLocal[s];
      if (kHg >= 0) {
        const hk = this._slotHgKind[s];
        if (hk === 1) this._markBundleNearDirty(sec.mTaqiyah, kHg, hideVal);
        else if (hk === 2) this._markBundleNearDirty(sec.mShemagh, kHg, hideVal);
      }
    }
  }

  _flushNearAttrDirtyRanges() {
    for (let i = 0; i < this._sectors.length; i++) {
      const bundles = this._sectors[i].bundles;
      for (let b = 0; b < bundles.length; b++) {
        const bundle = bundles[b];
        if (bundle.dirtyMax >= bundle.dirtyMin) {
          const attr = bundle.nearAttr;
          if (typeof attr.clearUpdateRanges === 'function') {
            attr.clearUpdateRanges();
            attr.addUpdateRange(bundle.dirtyMin, bundle.dirtyMax - bundle.dirtyMin + 1);
          }
          attr.needsUpdate = true;
          bundle.dirtyMin = bundle.maxCount;
          bundle.dirtyMax = -1;
        }
      }
    }
  }

  _refreshNearSlots(cameraPos, orderMin, orderMax, elapsed, frustum, qualityState) {
    const layout = this.layout;
    if (!layout || !this._nearFlags || !this._cellHead) return;

    const tierIdx = qualityState && typeof qualityState.tier === 'number'
      ? Math.max(0, Math.min(3, qualityState.tier))
      : 1;
    const maxCap = NEAR_CAP_BY_TIER[tierIdx];
    const nearRadius = NEAR_RAD_BY_TIER[tierIdx];
    const nearRadiusSq = nearRadius * nearRadius;

    const camX = cameraPos ? cameraPos.x : 0;
    const camY = cameraPos ? cameraPos.y : 40;
    const camZ = cameraPos ? cameraPos.z : 60;

    // Track camera yaw turning via frustum near plane normal so turning fast updates Tier 0 immediately
    let turnedFast = false;
    if (frustum && frustum.planes && frustum.planes[5]) {
      const n = frustum.planes[5].normal;
      const dot = n.x * this._lastFwdX + n.z * this._lastFwdZ;
      if (dot < 0.94) {
        turnedFast = true;
        this._lastFwdX = n.x;
        this._lastFwdZ = n.z;
      }
    }

    const wantNear = camY < 42 && maxCap > 0;
    const movedDistSq = (camX - this._lastCamX) ** 2 + (camZ - this._lastCamZ) ** 2;
    const orderShifted = Math.abs(orderMax - this._lastNearOrderMax) > 0.015;
    const capChanged = maxCap !== this._lastNearCap;

    if (
      !this._needNearRefresh &&
      !turnedFast &&
      !orderShifted &&
      !capChanged &&
      elapsed - this._lastNearRefreshTime < NEAR_REFRESH_INTERVAL &&
      movedDistSq < 2.25
    ) {
      return;
    }
    this._needNearRefresh = false;
    this._lastNearRefreshTime = elapsed;
    this._lastCamX = camX;
    this._lastCamZ = camZ;
    this._lastNearOrderMax = orderMax;
    this._lastNearCap = maxCap;

    let candCount = 0;
    const candSlots = this._candSlots;
    const candDistSq = this._candDistSq;

    if (wantNear) {
      const sx = layout.x;
      const sy = layout.y;
      const sz = layout.z;
      const ord = layout.orderParam;

      const minCx = Math.max(0, Math.floor((camX - nearRadius - this._gridMinX) / NEAR_GRID_CELL));
      const maxCx = Math.min(this._gridCols - 1, Math.floor((camX + nearRadius - this._gridMinX) / NEAR_GRID_CELL));
      const minCz = Math.max(0, Math.floor((camZ - nearRadius - this._gridMinZ) / NEAR_GRID_CELL));
      const maxCz = Math.min(this._gridRows - 1, Math.floor((camZ + nearRadius - this._gridMinZ) / NEAR_GRID_CELL));

      for (let cz = minCz; cz <= maxCz; cz++) {
        const rowOff = cz * this._gridCols;
        for (let cx = minCx; cx <= maxCx; cx++) {
          let s = this._cellHead[rowOff + cx];
          while (s >= 0) {
            const o = ord[s];
            if (o >= orderMin && o <= orderMax && this._slotState[s] === SLOT_SETTLED) {
              const px = sx[s];
              const py = sy[s];
              const pz = sz[s];
              const dx = px - camX;
              const dy = py - camY;
              const dz = pz - camZ;
              const dSq = dx * dx + dy * dy + dz * dz;
              if (dSq <= nearRadiusSq) {
                let inView = true;
                if (frustum && dSq > 25) {
                  _tmpSphere.center.set(px, py + 0.9, pz);
                  _tmpSphere.radius = 2.6;
                  inView = frustum.intersectsSphere(_tmpSphere);
                }
                if (inView) {
                  // Insert into closest-first bounded list
                  if (candCount < maxCap) {
                    let pos = candCount;
                    while (pos > 0 && candDistSq[pos - 1] > dSq) {
                      candDistSq[pos] = candDistSq[pos - 1];
                      candSlots[pos] = candSlots[pos - 1];
                      pos--;
                    }
                    candDistSq[pos] = dSq;
                    candSlots[pos] = s;
                    candCount++;
                  } else if (dSq < candDistSq[maxCap - 1]) {
                    let pos = maxCap - 1;
                    while (pos > 0 && candDistSq[pos - 1] > dSq) {
                      candDistSq[pos] = candDistSq[pos - 1];
                      candSlots[pos] = candSlots[pos - 1];
                      pos--;
                    }
                    candDistSq[pos] = dSq;
                    candSlots[pos] = s;
                  }
                }
              }
            }
            s = this._cellNext[s];
          }
        }
      }
    }

    // Check if the exact ordered slot list is unchanged -> skip GPU uploads completely!
    let listChanged = candCount !== this._activeNearCount;
    if (!listChanged) {
      for (let i = 0; i < candCount; i++) {
        if (this._activeNearSlots[i] !== candSlots[i]) {
          listChanged = true;
          break;
        }
      }
    }
    if (!listChanged) return;

    for (let i = 0; i < this._activeNearCount; i++) {
      const prevSlot = this._activeNearSlots[i];
      this._nearFlags[prevSlot] = 0;
      this._syncSlotTier1Visibility(prevSlot);
      if (i >= candCount) {
        this._tier0ArtPool.hideAt(i);
      }
    }

    for (let i = 0; i < candCount; i++) {
      const s = candSlots[i];
      this._activeNearSlots[i] = s;
      this._nearFlags[s] = 1;
      this._syncSlotTier1Visibility(s);
      this._configureTier0Slot(i, s);
    }
    this._activeNearCount = candCount;
    this._tier0NeedRewrite = true;

    if (candCount > 0) {
      this._tier0ArtPool.commitColors();
      this._commitTier0UpperColors();
    }
    this._flushNearAttrDirtyRanges();
  }

  _configureTier0Slot(pIdx, s) {
    const layout = this.layout;
    const isFemale = layout.isFemale[s] === 1;
    const ok = layout.outfitKind[s];
    const garmentKind = ok === 0 ? 'trousers' : ok === 1 ? 'ihram' : 'robe';
    const isShortSleeve = layout.shortSleeves[s] === 1;

    this._tier0ArtPool.configureAgent(pIdx, {
      skinColor: layout.skinHex[s],
      upperArmColor: layout.armHex[s],
      forearmColor: layout.armHex[s],
      shortSleeveColor: layout.upperHex[s],
      lowerGarmentColor: layout.lowerHex[s],
      footColor: layout.skinHex[s],
      hasShortSleeve: isShortSleeve,
      isFemale,
      garmentKind,
    });

    const u = this._tier0UpperInsts;
    const setC = (inst, hex) => {
      _tmpColor.setHex(hex);
      inst.setColorAt(pIdx, _tmpColor);
    };

    setC(u.torso, layout.upperHex[s]);
    setC(u.shirtTorso, layout.upperHex[s]);
    setC(u.head, layout.skinHex[s]);
    setC(u.hair, layout.hairHex[s]);
    setC(u.beard, layout.hairHex[s]);
    setC(u.lightBeard, layout.hairHex[s]);
    setC(u.taqiyah, layout.headgearHex[s]);
    setC(u.shemagh, layout.headgearHex[s]);
    setC(u.ghutra, 0xfafaf8);
    setC(u.hijab, layout.headgearHex[s]);
    setC(u.khimar, layout.lowerHex[s]);
    setC(u.niqab, layout.lowerHex[s]);
  }

  _commitTier0UpperColors() {
    const u = this._tier0UpperInsts;
    const list = [
      u.torso,
      u.shirtTorso,
      u.head,
      u.hair,
      u.beard,
      u.lightBeard,
      u.taqiyah,
      u.shemagh,
      u.ghutra,
      u.hijab,
      u.khimar,
      u.niqab,
    ];
    for (let i = 0; i < list.length; i++) {
      if (list[i].instanceColor) list[i].instanceColor.needsUpdate = true;
    }
  }

  _releaseAllWalkers() {
    if (!this._wActive) return;
    for (let w = 0; w < MAX_WALKER_POOL; w++) {
      if (this._wActive[w] === 1) {
        this._wActive[w] = 0;
        this._wFreeStack[this._wFreeTop++] = w;
        this._clearWalkerSlotMatrix(w);
      }
    }
    this._activeWalkerCount = 0;
    this._highWaterWalkerIdx = -1;
    if (this._walkerGroup) {
      this._walkerGroup.visible = false;
    }
  }

  _clearWalkerSlotMatrix(w) {
    const insts = this._wInsts;
    if (!insts) return;
    insts.skinMale.setMatrixAt(w, _zeroMat);
    insts.skinFemale.setMatrixAt(w, _zeroMat);
    insts.torso.setMatrixAt(w, _zeroMat);
    insts.arms.setMatrixAt(w, _zeroMat);
    insts.thobe.setMatrixAt(w, _zeroMat);
    insts.izar.setMatrixAt(w, _zeroMat);
    insts.trouser.setMatrixAt(w, _zeroMat);
    insts.abaya.setMatrixAt(w, _zeroMat);
    insts.hijab.setMatrixAt(w, _zeroMat);
    insts.niqab.setMatrixAt(w, _zeroMat);
    insts.taqiyah.setMatrixAt(w, _zeroMat);
    insts.shemagh.setMatrixAt(w, _zeroMat);
    insts.shadow.setMatrixAt(w, _zeroMat);
  }

  _releaseWalkerSlot(w) {
    if (this._wActive[w] === 0) return;
    this._wActive[w] = 0;
    this._wSlot[w] = -1;
    this._wFreeStack[this._wFreeTop++] = w;
    this._activeWalkerCount--;
    this._clearWalkerSlotMatrix(w);
  }

  _configureWalkerSlotColors(w, s) {
    const layout = this.layout;
    const insts = this._wInsts;
    const isFemale = layout.isFemale[s] === 1;

    _tmpColor.setHex(layout.skinHex[s]);
    if (isFemale) {
      insts.skinFemale.setColorAt(w, _tmpColor);
    } else {
      insts.skinMale.setColorAt(w, _tmpColor);
    }

    _tmpColor.setHex(layout.upperHex[s]);
    insts.torso.setColorAt(w, _tmpColor);

    _tmpColor.setHex(layout.armHex[s]);
    insts.arms.setColorAt(w, _tmpColor);

    _tmpColor.setHex(layout.lowerHex[s]);
    if (isFemale) {
      insts.abaya.setColorAt(w, _tmpColor);
      _tmpColor.setHex(layout.headgearHex[s]);
      insts.hijab.setColorAt(w, _tmpColor);
      _tmpColor.setHex(layout.lowerHex[s]);
      insts.niqab.setColorAt(w, _tmpColor);
    } else {
      const ok = layout.outfitKind[s];
      if (ok === 1) insts.izar.setColorAt(w, _tmpColor);
      else if (ok === 0) insts.trouser.setColorAt(w, _tmpColor);
      else insts.thobe.setColorAt(w, _tmpColor);

      const hg = layout.headgearKind[s];
      _tmpColor.setHex(hg === 1 ? layout.headgearHex[s] : hg === 0 ? layout.hairHex[s] : layout.headgearHex[s]);
      if (hg === 1 || hg === 0) insts.taqiyah.setColorAt(w, _tmpColor);
      else insts.shemagh.setColorAt(w, _tmpColor);
    }
    this._wColorsDirty = true;
  }

  _acquireWalkerForSlot(s, mode, startX, startZ, startYaw, standT) {
    if (this._wFreeTop <= 0) return -1;
    const w = this._wFreeStack[--this._wFreeTop];
    const layout = this.layout;
    const isFemale = layout.isFemale[s] === 1;

    this._wActive[w] = 1;
    this._wMode[w] = mode;
    this._wSlot[w] = s;
    this._wX[w] = startX;
    this._wY[w] = this.ctx.terrain.getHaramGroundHeightAt(startX, startZ);
    this._wZ[w] = startZ;
    this._wVx[w] = Math.sin(startYaw);
    this._wVz[w] = Math.cos(startYaw);
    this._wYaw[w] = startYaw;
    this._wPhase[w] = ((s * 1.61803) % 1) * Math.PI * 2;
    this._wSpeed[w] = 1.44 + ((s * 97) % 100) * 0.0044;
    this._wStandT[w] = standT;
    this._wTurnT[w] = 0;
    this._wTimer[w] = 0;
    this._wFieldId[w] =
      mode === 1
        ? this._flowSys.getInflowFieldForSlot(layout.x[s], layout.z[s], layout.zone[s], isFemale)
        : isFemale
          ? -2
          : -1;

    this._configureWalkerSlotColors(w, s);
    this._activeWalkerCount++;
    if (w > this._highWaterWalkerIdx) this._highWaterWalkerIdx = w;
    return w;
  }

  _syncPhaseTransitions(phase, fillProgress, despawnProgress) {
    const layout = this.layout;
    const N = layout.count;
    const sorted = this._orderSortedSlots;
    const prevPhase = this._initializedPhase;
    const seekedBackward =
      (phase === 'ADHAN_PREPARATION' &&
        this._prevFillProgress >= 0 &&
        fillProgress < this._prevFillProgress - 0.05) ||
      (phase === 'DESPAWNING' &&
        this._prevDespawnProgress >= 0 &&
        despawnProgress < this._prevDespawnProgress - 0.05);

    this._prevFillProgress = fillProgress;
    this._prevDespawnProgress = despawnProgress;

    if (prevPhase === phase && !seekedBackward) return;
    this._initializedPhase = phase;
    this._needNearRefresh = true;

    if (phase === 'ADHAN_PREPARATION') {
      this._releaseAllWalkers();
      const targetOrder = clamp01(fillProgress / 0.90);
      // Mid-window entry support: if user enters well after inflow began, settle early front rows
      // immediately and spawn active approaching crowd along gate corridors!
      const isMidWindow = fillProgress > 0.06;
      const settledOrder = isMidWindow ? Math.max(0.0, targetOrder - 0.10) : 0.0;

      this._inflowCursor = 0;
      this._maxSpawnedOrder = Math.max(0.01, targetOrder);

      for (let i = 0; i < N; i++) {
        const s = sorted[i];
        const ord = layout.orderParam[s];
        const tx = layout.x[s];
        const tz = layout.z[s];
        const isFemale = layout.isFemale[s] === 1;

        if (ord <= settledOrder) {
          this._slotState[s] = SLOT_SETTLED;
          this._slotDynamicHidden[s] = 0;
          this._inflowCursor = i + 1;
        } else if (isMidWindow && ord <= targetOrder && this._wFreeTop > 0) {
          // Spawn mid-corridor proportional to progress toward target
          this._flowSys.pickSpawnPointForSlot(s, tx, tz, layout.zone[s], isFemale, _spawnOut);
          const frac = Math.max(0.15, Math.min(0.85, (targetOrder - ord) / 0.10));
          let mx = lerp(_spawnOut.x, tx, frac);
          let mz = lerp(_spawnOut.z, tz, frac);
          if (this.ctx.layout.colliders) {
            resolveObstacles2D(mx, mz, 0.36, this.ctx.layout.colliders, _obsOut, 2);
            mx = _obsOut.x;
            mz = _obsOut.z;
          }
          const yaw = Math.atan2(tx - mx, tz - mz);
          this._slotState[s] = SLOT_WALK_IN;
          this._slotDynamicHidden[s] = 1;
          this._acquireWalkerForSlot(s, 1, mx, mz, yaw, 1.0);
          this._inflowCursor = i + 1;
        } else {
          this._slotState[s] = SLOT_WAIT;
          this._slotDynamicHidden[s] = 1;
        }
        this._syncSlotTier1Visibility(s);
      }
      this._flushNearAttrDirtyRanges();
    } else if (phase === 'PRAYING' || phase === 'POST_PRAYER_PEACE') {
      this._releaseAllWalkers();
      this._maxSpawnedOrder = 1.0;
      for (let s = 0; s < N; s++) {
        this._slotState[s] = SLOT_SETTLED;
        this._slotDynamicHidden[s] = 0;
        this._syncSlotTier1Visibility(s);
      }
      this._flushNearAttrDirtyRanges();
      this._tier0NeedRewrite = true;
    } else if (phase === 'DESPAWNING') {
      this._releaseAllWalkers();
      this._maxSpawnedOrder = 1.0;
      const isMidDispersal = despawnProgress > 0.05;
      const exitedCutoff = isMidDispersal ? Math.max(0, despawnProgress - 0.12) : -1;
      const walkingCutoff = isMidDispersal ? despawnProgress : 0;

      this._departCursor = N - 1;
      for (let i = N - 1; i >= 0; i--) {
        const s = sorted[i];
        const departRank = 1.0 - layout.orderParam[s];
        if (departRank <= exitedCutoff) {
          this._slotState[s] = SLOT_EXITED;
          this._slotDynamicHidden[s] = 1;
          this._departCursor = i - 1;
        } else if (isMidDispersal && departRank <= walkingCutoff && this._wFreeTop > 0) {
          const isFemale = layout.isFemale[s] === 1;
          const field = isFemale ? this._flowSys.exitFemaleField : this._flowSys.exitMaleField;
          this._flowSys.sampleFlow(field, layout.x[s], layout.z[s], _flowOut);
          const yaw = _flowOut.x !== 0 || _flowOut.z !== 0
            ? Math.atan2(_flowOut.x, _flowOut.z)
            : layout.yaw[s] + Math.PI;
          this._slotState[s] = SLOT_WALK_OUT;
          this._slotDynamicHidden[s] = 1;
          this._acquireWalkerForSlot(s, 2, layout.x[s], layout.z[s], yaw, 1.0);
          this._departCursor = i - 1;
        } else {
          this._slotState[s] = SLOT_SETTLED;
          this._slotDynamicHidden[s] = 0;
        }
        this._syncSlotTier1Visibility(s);
      }
      this._flushNearAttrDirtyRanges();
      this._tier0NeedRewrite = true;
    }
  }

  _updateInflowSpawning(fillProgress) {
    const layout = this.layout;
    const N = layout.count;
    const sorted = this._orderSortedSlots;
    const targetOrder = clamp01(fillProgress / 0.90);
    if (targetOrder > this._maxSpawnedOrder) {
      this._maxSpawnedOrder = targetOrder;
    }

    // Spawn incoming waves proportionally outside Masjid al-Haram gates within pool budget
    let spawnedThisFrame = 0;
    const maxSpawnBurst = fillProgress > 0.85 ? 90 : 38;
    while (
      this._inflowCursor < N &&
      this._wFreeTop > 0 &&
      spawnedThisFrame < maxSpawnBurst
    ) {
      const s = sorted[this._inflowCursor];
      if (layout.orderParam[s] > targetOrder) break;

      if (this._slotState[s] === SLOT_WAIT) {
        const isFemale = layout.isFemale[s] === 1;
        this._flowSys.pickSpawnPointForSlot(
          s,
          layout.x[s],
          layout.z[s],
          layout.zone[s],
          isFemale,
          _spawnOut
        );
        const yaw = Math.atan2(layout.x[s] - _spawnOut.x, layout.z[s] - _spawnOut.z);
        this._slotState[s] = SLOT_WALK_IN;
        this._slotDynamicHidden[s] = 1;
        this._syncSlotTier1Visibility(s);
        this._acquireWalkerForSlot(s, 1, _spawnOut.x, _spawnOut.z, yaw, 1.0);
        spawnedThisFrame++;
      }
      this._inflowCursor++;
    }

    // Final safety convergence right before Iqamah so 100% of rows stand aligned in Qiblah
    if (fillProgress >= 0.985) {
      while (this._inflowCursor < N) {
        const s = sorted[this._inflowCursor++];
        if (this._slotState[s] !== SLOT_SETTLED) {
          this._slotState[s] = SLOT_SETTLED;
          this._slotDynamicHidden[s] = 0;
          this._syncSlotTier1Visibility(s);
        }
      }
      for (let w = 0; w <= this._highWaterWalkerIdx; w++) {
        if (this._wActive[w] === 1 && this._wMode[w] === 1) {
          const s = this._wSlot[w];
          if (s >= 0 && this._slotState[s] !== SLOT_SETTLED) {
            this._slotState[s] = SLOT_SETTLED;
            this._slotDynamicHidden[s] = 0;
            this._syncSlotTier1Visibility(s);
          }
          this._releaseWalkerSlot(w);
        }
      }
      this._needNearRefresh = true;
    }
  }

  _updateDispersalSpawning(despawnProgress) {
    const layout = this.layout;
    const sorted = this._orderSortedSlots;
    const departTarget = clamp01(despawnProgress / 0.86);

    let spawnedThisFrame = 0;
    const maxDepartBurst = despawnProgress > 0.78 ? 85 : 34;

    while (
      this._departCursor >= 0 &&
      this._wFreeTop > 0 &&
      spawnedThisFrame < maxDepartBurst
    ) {
      const s = sorted[this._departCursor];
      const departRank = 1.0 - layout.orderParam[s];
      if (departRank > departTarget) break;

      if (this._slotState[s] === SLOT_SETTLED) {
        this._slotState[s] = SLOT_WALK_OUT;
        this._slotDynamicHidden[s] = 1;
        this._syncSlotTier1Visibility(s);
        if (this._nearFlags && this._nearFlags[s] === 1) {
          this._needNearRefresh = true;
        }
        this._acquireWalkerForSlot(
          s,
          2,
          layout.x[s],
          layout.z[s],
          layout.yaw[s],
          0.0 // Rise from post-prayer sitting over ~0.85s
        );
        spawnedThisFrame++;
      }
      this._departCursor--;
    }

    if (despawnProgress >= 0.99) {
      while (this._departCursor >= 0) {
        const s = sorted[this._departCursor--];
        if (this._slotState[s] !== SLOT_EXITED) {
          this._slotState[s] = SLOT_EXITED;
          this._slotDynamicHidden[s] = 1;
          this._syncSlotTier1Visibility(s);
          if (this._nearFlags && this._nearFlags[s] === 1) {
            this._needNearRefresh = true;
          }
        }
      }
    }
  }

  _stepActiveWalkers(dtSec, cameraPos) {
    if (!this._walkerGroup || this._activeWalkerCount <= 0) {
      if (this._walkerGroup) this._walkerGroup.visible = false;
      return;
    }

    const layout = this.layout;
    const flowSys = this._flowSys;
    const colliders = this.ctx.layout.colliders;
    const insts = this._wInsts;
    const hw = this._highWaterWalkerIdx;

    // 1. Rebuild flat Spatial Hash Grid over active walkers (zero GC)
    flowSys.rebuildWalkerSpatialGrid(hw + 1, this._wActive, this._wX, this._wZ);

    const frameParity = this._simFrameCount & 1;
    const camX = cameraPos ? cameraPos.x : 0;
    const camZ = cameraPos ? cameraPos.z : 60;
    let newHighWater = -1;
    let dirtyTier1 = false;

    const animData = this._walkAnimData;

    for (let w = 0; w <= hw; w++) {
      if (this._wActive[w] === 0) continue;
      const s = this._wSlot[w];
      if (s < 0) {
        this._releaseWalkerSlot(w);
        continue;
      }

      const mode = this._wMode[w];
      const isFemale = layout.isFemale[s] === 1;
      let wx = this._wX[w];
      let wz = this._wZ[w];
      const baseSpeed = this._wSpeed[w];
      this._wTimer[w] += dtSec;

      if (mode === 1) {
        // ── INFLOW: Gates/Plazas -> Flow-Field -> Slot (x[s], z[s]) -> Rotate to Kaaba ──
        const tx = layout.x[s];
        const tz = layout.z[s];
        const dx = tx - wx;
        const dz = tz - wz;
        const dist = Math.hypot(dx, dz);

        if (this._wTurnT[w] > 0) {
          this._wTurnT[w] += dtSec * 2.3;
          this._wYaw[w] = lerpAngle(this._wYaw[w], layout.yaw[s], Math.min(1, dtSec * 10.5));
          const strideStop = Math.max(0, 1 - this._wTurnT[w]);
          const aOff = w * 4;
          animData[aOff] = this._wPhase[w];
          animData[aOff + 1] = strideStop * 0.4;
          animData[aOff + 2] = 1.0;

          if (this._wTurnT[w] >= 1.0) {
            this._slotState[s] = SLOT_SETTLED;
            this._slotDynamicHidden[s] = 0;
            this._syncSlotTier1Visibility(s);
            this._releaseWalkerSlot(w);
            dirtyTier1 = true;
            continue;
          }
        } else if (dist <= 0.34 || this._wTimer[w] > 165.0) {
          this._wX[w] = tx;
          this._wZ[w] = tz;
          this._wY[w] = layout.y[s];
          this._wTurnT[w] = 0.01;
          const aOff = w * 4;
          animData[aOff] = this._wPhase[w];
          animData[aOff + 1] = 0.25;
          animData[aOff + 2] = 1.0;
        } else {
          const dCamSq = (wx - camX) ** 2 + (wz - camZ) ** 2;
          const doSteer = dCamSq < 72 * 72 || (w & 1) === frameParity;
          let dirX = this._wVx[w];
          let dirZ = this._wVz[w];
          let speedScale = 1.0;

          if (doSteer) {
            const directX = dx / dist;
            const directZ = dz / dist;
            const fId = this._wFieldId[w];
            if (fId >= 0) {
              flowSys.sampleFlow(flowSys.inflowFields[fId], wx, wz, _flowOut);
              const directBlend = dist < 11.5 ? clamp01((11.5 - dist) / 8.5) : 0.0;
              dirX = lerp(_flowOut.x, directX, directBlend);
              dirZ = lerp(_flowOut.z, directZ, directBlend);
            } else {
              _flowOut.bottleneck = 0;
              dirX = directX;
              dirZ = directZ;
            }

            flowSys.computeNeighborSeparation(w, wx, wz, this._wActive, this._wX, this._wZ, _sepOut);
            const sepWeight = dist < 2.8 ? 0.28 : 0.92;
            dirX += _sepOut.x * sepWeight;
            dirZ += _sepOut.z * sepWeight;

            const dl = Math.hypot(dirX, dirZ);
            if (dl > 1e-4) {
              dirX /= dl;
              dirZ /= dl;
            } else {
              dirX = directX;
              dirZ = directZ;
            }
            this._wVx[w] = dirX;
            this._wVz[w] = dirZ;

            speedScale =
              1.0 -
              Math.min(
                0.55,
                _flowOut.bottleneck * 0.32 + Math.max(0, _sepOut.nearCount - 2) * 0.07
              );
          }

          const stepSpeed = baseSpeed * speedScale;
          let nx = wx + dirX * stepSpeed * dtSec;
          let nz = wz + dirZ * stepSpeed * dtSec;
          if (colliders && dist > 1.8 && nx * nx + nz * nz < 116 * 116) {
            resolveObstacles2D(nx, nz, 0.34, colliders, _obsOut, 2);
            nx = _obsOut.x;
            nz = _obsOut.z;
          }

          this._wX[w] = nx;
          this._wZ[w] = nz;
          this._wY[w] = this.ctx.terrain.getHaramGroundHeightAt(nx, nz);
          const targetYaw = Math.atan2(dirX, dirZ);
          this._wYaw[w] = lerpAngle(this._wYaw[w], targetYaw, Math.min(1, dtSec * 8.0));
          this._wPhase[w] += stepSpeed * dtSec * 4.2;

          const aOff = w * 4;
          animData[aOff] = this._wPhase[w];
          animData[aOff + 1] = clamp01(stepSpeed / 1.45);
          animData[aOff + 2] = 1.0;
        }
      } else {
        // ── OUTFLOW: Rise smoothly -> Dispersal Flow-Field -> Nearest Gate Bottleneck -> Exit ──
        if (this._wStandT[w] < 1.0) {
          this._wStandT[w] = Math.min(1.0, this._wStandT[w] + dtSec / 0.85);
          const aOff = w * 4;
          animData[aOff] = this._wPhase[w];
          animData[aOff + 1] = 0.0;
          animData[aOff + 2] = this._wStandT[w];
        } else {
          const dCamSq = (wx - camX) ** 2 + (wz - camZ) ** 2;
          const doSteer = dCamSq < 72 * 72 || (w & 1) === frameParity;
          let dirX = this._wVx[w];
          let dirZ = this._wVz[w];
          let speedScale = 1.0;

          if (doSteer) {
            const exitField = isFemale ? flowSys.exitFemaleField : flowSys.exitMaleField;
            flowSys.sampleFlow(exitField, wx, wz, _flowOut);
            dirX = _flowOut.x;
            dirZ = _flowOut.z;

            if (dirX === 0 && dirZ === 0) {
              const r = Math.hypot(wx, wz) || 1;
              dirX = wx / r;
              dirZ = wz / r;
            }

            flowSys.computeNeighborSeparation(w, wx, wz, this._wActive, this._wX, this._wZ, _sepOut);
            dirX += _sepOut.x * 0.96;
            dirZ += _sepOut.z * 0.96;

            const dl = Math.hypot(dirX, dirZ);
            if (dl > 1e-4) {
              dirX /= dl;
              dirZ /= dl;
            }
            this._wVx[w] = dirX;
            this._wVz[w] = dirZ;

            speedScale =
              1.0 -
              Math.min(
                0.58,
                _flowOut.bottleneck * 0.36 + Math.max(0, _sepOut.nearCount - 2) * 0.08
              );
          }

          const stepSpeed = baseSpeed * speedScale;
          let nx = wx + dirX * stepSpeed * dtSec;
          let nz = wz + dirZ * stepSpeed * dtSec;
          if (colliders) {
            resolveObstacles2D(nx, nz, 0.34, colliders, _obsOut, 2);
            nx = _obsOut.x;
            nz = _obsOut.z;
          }

          this._wX[w] = nx;
          this._wZ[w] = nz;
          this._wY[w] = this.ctx.terrain.getHaramGroundHeightAt(nx, nz);
          const targetYaw = Math.atan2(dirX, dirZ);
          this._wYaw[w] = lerpAngle(this._wYaw[w], targetYaw, Math.min(1, dtSec * 8.0));
          this._wPhase[w] += stepSpeed * dtSec * 4.2;

          const aOff = w * 4;
          animData[aOff] = this._wPhase[w];
          animData[aOff + 1] = clamp01(stepSpeed / 1.45);
          animData[aOff + 2] = 1.0;

          if (
            flowSys.hasClearedOuterExit(nx, nz, layout.zone[s], isFemale) ||
            this._wTimer[w] > 140.0
          ) {
            this._slotState[s] = SLOT_EXITED;
            this._slotDynamicHidden[s] = 1;
            this._syncSlotTier1Visibility(s);
            this._releaseWalkerSlot(w);
            dirtyTier1 = true;
            continue;
          }
        }
      }

      if (w > newHighWater) newHighWater = w;

      // Write active walker root matrix strictly to matching attire meshes
      _tmpPos.set(this._wX[w], this._wY[w], this._wZ[w]);
      _tmpEuler.set(0, this._wYaw[w], 0, 'XYZ');
      _tmpQuat.setFromEuler(_tmpEuler);
      _tmpScale.set(layout.widthScale[s], layout.heightScale[s], layout.widthScale[s]);
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);

      insts.arms.setMatrixAt(w, _tmpMat);
      insts.shadow.setMatrixAt(w, _tmpMat);

      if (isFemale) {
        insts.skinFemale.setMatrixAt(w, _tmpMat);
        insts.skinMale.setMatrixAt(w, _zeroMat);
        insts.torso.setMatrixAt(w, _zeroMat);
        insts.thobe.setMatrixAt(w, _zeroMat);
        insts.izar.setMatrixAt(w, _zeroMat);
        insts.trouser.setMatrixAt(w, _zeroMat);
        insts.abaya.setMatrixAt(w, _tmpMat);
        insts.hijab.setMatrixAt(w, _tmpMat);
        insts.niqab.setMatrixAt(w, layout.hasNiqab[s] === 1 ? _tmpMat : _zeroMat);
        insts.taqiyah.setMatrixAt(w, _zeroMat);
        insts.shemagh.setMatrixAt(w, _zeroMat);
      } else {
        const ok = layout.outfitKind[s];
        const hg = layout.headgearKind[s];
        insts.skinMale.setMatrixAt(w, _tmpMat);
        insts.skinFemale.setMatrixAt(w, _zeroMat);
        insts.torso.setMatrixAt(w, _tmpMat);
        insts.abaya.setMatrixAt(w, _zeroMat);
        insts.hijab.setMatrixAt(w, _zeroMat);
        insts.niqab.setMatrixAt(w, _zeroMat);
        insts.izar.setMatrixAt(w, ok === 1 ? _tmpMat : _zeroMat);
        insts.trouser.setMatrixAt(w, ok === 0 ? _tmpMat : _zeroMat);
        insts.thobe.setMatrixAt(w, ok !== 1 && ok !== 0 ? _tmpMat : _zeroMat);
        insts.taqiyah.setMatrixAt(w, hg === 1 || hg === 0 ? _tmpMat : _zeroMat);
        insts.shemagh.setMatrixAt(w, hg === 2 || hg === 3 ? _tmpMat : _zeroMat);
      }
    }

    if (dirtyTier1) {
      this._flushNearAttrDirtyRanges();
      this._needNearRefresh = true;
    }

    this._highWaterWalkerIdx = newHighWater;
    const activeDrawCount = newHighWater + 1;
    if (activeDrawCount <= 0) {
      this._walkerGroup.visible = false;
      return;
    }

    this._walkerGroup.visible = true;
    const allWalkInsts = [
      insts.skinMale,
      insts.skinFemale,
      insts.torso,
      insts.arms,
      insts.thobe,
      insts.izar,
      insts.trouser,
      insts.abaya,
      insts.hijab,
      insts.niqab,
      insts.taqiyah,
      insts.shemagh,
      insts.shadow,
    ];
    const colorsDirty = this._wColorsDirty;
    this._wColorsDirty = false;
    for (let k = 0; k < allWalkInsts.length; k++) {
      const m = allWalkInsts[k];
      m.count = activeDrawCount;
      m.instanceMatrix.needsUpdate = true;
      if (colorsDirty && m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    this._walkAnimAttr.needsUpdate = true;
  }

  /**
   * Main per-frame update called by MakkahLivePrayerManager.
   *
   * @param {{
   *   active: boolean,
   *   phase: 'NORMAL'|'ADHAN_PREPARATION'|'PRAYING'|'POST_PRAYER_PEACE'|'DESPAWNING',
   *   rakahs: 2|3|4,
   *   prayerElapsedSec: number,
   *   fillProgress: number,
   *   despawnProgress: number,
   *   elapsedSec: number,
   *   dtSec?: number,
   *   isPreview?: boolean,
   * }} state
   * @param {THREE.Vector3|undefined} cameraPos
   * @param {{ qualityState?: any, frustum?: THREE.Frustum }} [renderOpts]
   */
  update(state, cameraPos, renderOpts = {}) {
    if (!state.active || state.phase === 'NORMAL') {
      if (this.group.visible) {
        this.group.visible = false;
      }
      return;
    }

    if (!this.built || !this.layout) {
      return;
    }

    this.group.visible = true;
    this._simFrameCount++;
    const dtSec = state.dtSec !== undefined ? Math.max(0, Math.min(0.25, state.dtSec)) : 0.016;
    const frustum = renderOpts.frustum;
    const qualityState = renderOpts.qualityState;

    // 0. Sync Phase State Machine + Dynamic Gate Crowd Inflow / Dispersal
    this._syncPhaseTransitions(state.phase, state.fillProgress, state.despawnProgress);

    let animMode = 'PRAYING';
    if (state.phase === 'ADHAN_PREPARATION') {
      animMode = 'PREP_STAND';
      this._updateInflowSpawning(state.fillProgress);
      this._stepActiveWalkers(dtSec, cameraPos);
    } else if (state.phase === 'POST_PRAYER_PEACE') {
      animMode = 'POST_PEACE';
      if (this._walkerGroup) this._walkerGroup.visible = false;
    } else if (state.phase === 'DESPAWNING') {
      animMode = 'POST_PEACE';
      this._updateDispersalSpawning(state.despawnProgress);
      this._stepActiveWalkers(dtSec, cameraPos);
    } else if (this._walkerGroup) {
      this._walkerGroup.visible = false;
    }

    this._uniforms.uOrderMin.value = 0.0;
    this._uniforms.uOrderMax.value = 1.0;

    // 1. Update Tier 1 Wave-Bucket Skeletal Uniforms (skip redundant work on static holds)
    const isStaticHold = isAuthenticPrayerStaticHold(state.phase, state.prayerElapsedSec, state.rakahs);
    const t1HoldSig = isStaticHold ? `${animMode}|${state.rakahs}|hold` : '';
    const needTier1Uniforms =
      !isStaticHold ||
      t1HoldSig !== this._lastTier1UpdateSignature ||
      Math.abs(state.elapsedSec - this._lastTier1BreathSec) >= 0.08;

    if (needTier1Uniforms) {
      this._lastTier1UpdateSignature = t1HoldSig;
      this._lastTier1BreathSec = state.elapsedSec;
      const bonePS = this._uniforms.uBonePosScale.value;
      const boneQ = this._uniforms.uBoneQuat.value;
      const shArr = this._uniforms.uWaveShadow.value;

      for (let w = 0; w < WAVE_BUCKET_COUNT; w++) {
        const delayedT = Math.max(0, state.prayerElapsedSec - WAVE_DELAYS[w]);
        const breathe = Math.sin(state.elapsedSec * 2.0 + w * 0.7) * 0.012;
        evaluateAuthenticCongregationPose(delayedT, state.rakahs, _tier1Pose, state.elapsedSec, animMode);
        computeUnifiedCrowdPrayerFrame(
          _tier1Pose,
          { shoulderX: 0.19, seatedArmX: 0.19, isFemale: false, breathe, smoothTransition: true },
          _tier1Frame
        );

        const base = w * BONES_PER_WAVE;

        if (_tier1Frame.isKneeling) {
          bonePS[base + 0].set(0, 0, 0, 0);
          boneQ[base + 0].set(0, 0, 0, 1);

          bonePS[base + 1].set(0, 0, _tier1Frame.hipZ, _tier1Frame.lowerScaleY);
          boneQ[base + 1].set(0, 0, 0, 1);
        } else {
          bonePS[base + 0].set(0, _tier1Frame.hipTargetY, _tier1Frame.hipBackZ, _tier1Frame.legScaleY);
          _tmpEuler.set(_tier1Frame.legRx, 0, 0, 'XYZ');
          _tmpQuat.setFromEuler(_tmpEuler);
          boneQ[base + 0].set(_tmpQuat.x, _tmpQuat.y, _tmpQuat.z, _tmpQuat.w);

          bonePS[base + 1].set(0, 0, 0, 0);
          boneQ[base + 1].set(0, 0, 0, 1);
        }

        bonePS[base + 2].set(0, _tier1Frame.torsoY, _tier1Frame.torsoZ, 1);
        _tmpEuler.set(_tier1Frame.torsoRx, 0, 0, 'XYZ');
        _tmpQuat.setFromEuler(_tmpEuler);
        boneQ[base + 2].set(_tmpQuat.x, _tmpQuat.y, _tmpQuat.z, _tmpQuat.w);

        bonePS[base + 3].set(0, _tier1Frame.headY, _tier1Frame.headZ, 1);
        _tmpEuler.set(_tier1Frame.headRx, _tier1Frame.headRy, 0, 'XYZ');
        _tmpQuat.setFromEuler(_tmpEuler);
        boneQ[base + 3].set(_tmpQuat.x, _tmpQuat.y, _tmpQuat.z, _tmpQuat.w);

        writeTier1ArticulatedArmBones(_tier1Pose, _tier1Frame, bonePS, boneQ, base);
        shArr[w].set(_tier1Frame.shadowZ, _tier1Frame.shadowScaleX, _tier1Frame.shadowScaleZ, 0);
      }
    }

    // 2. Per-sector Frustum Culling, Progressive mesh.count Cutoff, and Distant Shadow Culling
    const orderRevealCutoff = state.phase === 'ADHAN_PREPARATION'
      ? Math.min(1.0, this._maxSpawnedOrder + 0.02)
      : 1.0;

    for (let i = 0; i < this._sectors.length; i++) {
      const sec = this._sectors[i];
      if (orderRevealCutoff < sec.minOrder) {
        sec.group.visible = false;
        continue;
      }
      if (frustum && !frustum.intersectsBox(sec.box)) {
        sec.group.visible = false;
        continue;
      }
      sec.group.visible = true;

      if (sec.mShadow && cameraPos) {
        const dSqBox = sec.box.distanceToPoint(cameraPos) ** 2;
        sec.mShadow.mesh.visible = dSqBox <= SHADOW_HIDE_DIST_SQ;
      }

      if (Math.abs(orderRevealCutoff - sec.lastOrderLimit) > 0.002) {
        sec.lastOrderLimit = orderRevealCutoff;
        const fullReveal = orderRevealCutoff >= sec.maxOrder;
        for (let b = 0; b < sec.bundles.length; b++) {
          const bundle = sec.bundles[b];
          bundle.mesh.count = fullReveal
            ? bundle.maxCount
            : upperBoundOrder(bundle.orderArr, orderRevealCutoff);
        }
      }
    }

    // 3. Refresh & Update Near Tier 0 Articulated Pool (only settled rows)
    this._refreshNearSlots(cameraPos, 0.0, orderRevealCutoff, state.elapsedSec, frustum, qualityState);
    this._updateTier0Pool(state.prayerElapsedSec, state.rakahs, state.elapsedSec, animMode, cameraPos);
  }

  _updateTier0Pool(prayerElapsedSec, rakahs, elapsedSec, animMode, cameraPos) {
    const count = this._activeNearCount;
    const u = this._tier0UpperInsts;
    const layout = this.layout;
    if (!u || !layout) return;

    const all = [
      u.torso,
      u.shirtTorso,
      u.head,
      u.faceSclera,
      u.faceDetail,
      u.faceGlint,
      u.faceLips,
      u.beard,
      u.lightBeard,
      u.hair,
      u.taqiyah,
      u.shemagh,
      u.ghutra,
      u.agal,
      u.hijab,
      u.khimar,
      u.niqab,
      u.shadow,
    ];

    if (count === 0) {
      this._tier0ArtPool.flush();
      for (let i = 0; i < all.length; i++) {
        all[i].visible = false;
        all[i].count = 0;
      }
      this._tier0NeedRewrite = false;
      return;
    }

    // Pose caching: during static holds (without Sababah finger motion) & unchanged near slots,
    // all Tier 0 matrices remain identical — skip CPU kinematics & matrix uploads!
    evaluateAuthenticCongregationPose(prayerElapsedSec, rakahs, _tier0Pose, elapsedSec, animMode);
    evaluateAuthenticCongregationPose(
      Math.max(0, prayerElapsedSec - 0.25),
      rakahs,
      _tier0PoseTail,
      elapsedSec,
      animMode
    );
    const samePoseAcrossWaves =
      _tier0Pose.rukn === _tier0PoseTail.rukn &&
      Math.abs(_tier0Pose.takbirRaise - _tier0PoseTail.takbirRaise) < 0.0005 &&
      Math.abs(_tier0Pose.qiyamFold - _tier0PoseTail.qiyamFold) < 0.0005 &&
      Math.abs(_tier0Pose.rukuAmt - _tier0PoseTail.rukuAmt) < 0.0005 &&
      Math.abs(_tier0Pose.kneelAmt - _tier0PoseTail.kneelAmt) < 0.0005 &&
      Math.abs(_tier0Pose.sujoodAmt - _tier0PoseTail.sujoodAmt) < 0.0005 &&
      Math.abs(_tier0Pose.tasleemYaw - _tier0PoseTail.tasleemYaw) < 0.0005;

    const isStaticHoldPose =
      samePoseAcrossWaves &&
      _tier0Pose.indexFingerPoint <= 0.01 &&
      (animMode === 'PREP_STAND' ||
        animMode === 'POST_PEACE' ||
        _tier0Pose.rukn === 'qiyam' ||
        _tier0Pose.rukn === 'ruku' ||
        _tier0Pose.rukn === 'itidal' ||
        _tier0Pose.rukn === 'sujood_1' ||
        _tier0Pose.rukn === 'jalsa' ||
        _tier0Pose.rukn === 'sujood_2');

    const staticSig = isStaticHoldPose
      ? `${animMode}|${rakahs}|${_tier0Pose.rukn}|${_tier0Pose.qiyamFold.toFixed(2)}`
      : '';
    if (!this._tier0NeedRewrite && isStaticHoldPose && staticSig === this._lastTier0Signature) {
      return;
    }
    this._tier0NeedRewrite = false;
    this._lastTier0Signature = staticSig;

    const camX = cameraPos ? cameraPos.x : 0;
    const camZ = cameraPos ? cameraPos.z : 60;
    const visMask = this._tier0VisibleUpperMask;
    visMask.fill(0);
    visMask[2] = 1; // head always present when count > 0
    visMask[17] = 1; // shadow always present when count > 0

    for (let p = 0; p < count; p++) {
      const s = this._activeNearSlots[p];
      const wx = layout.x[s];
      const wy = layout.y[s];
      const wz = layout.z[s];
      const yaw = layout.yaw[s];
      const scW = layout.widthScale[s];
      const scH = layout.heightScale[s];
      const isFemale = layout.isFemale[s] === 1;
      const delay = layout.reactionDelay[s];

      const delayedT = Math.max(0, prayerElapsedSec - delay);
      evaluateAuthenticCongregationPose(
        delayedT,
        rakahs,
        _tier0Pose,
        elapsedSec + (s % 13) * 0.23,
        animMode
      );

      if (_tier0Pose.takbirRaise > 0.001) {
        computeUnifiedHeroPrayerJoints(
          _tier0Pose,
          isFemale ? _tier0FemaleOpts : _tier0MaleOpts,
          _tier0Joints
        );
        applyMakkahTakbirJoints(_tier0Pose, _tier0Joints);
        this._tier0ArtPool.writeJointPose(
          p,
          wx,
          wy,
          wz,
          yaw,
          scW,
          scH,
          _tier0Joints,
          _tier0Upper
        );
        const kneel = _tier0Pose.kneelAmt;
        const localShZ =
          0.16 * _tier0Pose.rukuAmt +
          0.18 * _tier0Pose.sujoodAmt -
          0.04 * _tier0Pose.julusSitAmt;
        _tier0Upper.shadowX = wx + localShZ * Math.sin(yaw) * scW;
        _tier0Upper.shadowZ = wz + localShZ * Math.cos(yaw) * scW;
        _tier0Upper.shadowScaleX = (0.78 + 0.08 * kneel) * scW;
        _tier0Upper.shadowScaleZ =
          (0.82 +
            0.36 * _tier0Pose.rukuAmt +
            0.46 * _tier0Pose.sujoodAmt +
            0.1 * _tier0Pose.julusSitAmt) *
          scW;
      } else {
        this._tier0ArtPool.writePrayerPose(
          p,
          wx,
          wy,
          wz,
          yaw,
          scW,
          scH,
          _tier0Pose,
          _tier0Upper,
          'salah'
        );
      }

      const tMat = _tier0Upper.torsoMatrix;
      const hMat = _tier0Upper.headMatrix;

      const usesShirt = !isFemale && layout.outfitKind[s] === 0;
      u.torso.setMatrixAt(p, usesShirt ? _zeroMat : tMat);
      u.shirtTorso.setMatrixAt(p, usesShirt ? tMat : _zeroMat);
      if (usesShirt) visMask[1] = 1;
      else visMask[0] = 1;

      u.head.setMatrixAt(p, hMat);

      const dSqCam = (wx - camX) ** 2 + (wz - camZ) ** 2;
      const showFace = dSqCam < 16 * 16;
      u.faceSclera.setMatrixAt(p, showFace ? hMat : _zeroMat);
      u.faceDetail.setMatrixAt(p, showFace ? hMat : _zeroMat);
      u.faceGlint.setMatrixAt(p, showFace ? hMat : _zeroMat);
      u.faceLips.setMatrixAt(p, showFace ? hMat : _zeroMat);
      if (showFace) {
        visMask[3] = 1;
        visMask[4] = 1;
        visMask[5] = 1;
        visMask[6] = 1;
      }

      const hg = layout.headgearKind[s];
      const fh = layout.facialHair[s];
      const showBeard = !isFemale && fh === 1;
      const showLBeard = !isFemale && fh === 2;
      const showHair = !isFemale && (hg === 0 || hg === 1);
      const showTaq = !isFemale && hg === 1;
      const showShem = !isFemale && hg === 2;
      const showGhut = !isFemale && hg === 3;
      const showAgal = !isFemale && (hg === 2 || hg === 3);

      u.beard.setMatrixAt(p, showBeard ? hMat : _zeroMat);
      u.lightBeard.setMatrixAt(p, showLBeard ? hMat : _zeroMat);
      u.hair.setMatrixAt(p, showHair ? hMat : _zeroMat);
      u.taqiyah.setMatrixAt(p, showTaq ? hMat : _zeroMat);
      u.shemagh.setMatrixAt(p, showShem ? hMat : _zeroMat);
      u.ghutra.setMatrixAt(p, showGhut ? hMat : _zeroMat);
      u.agal.setMatrixAt(p, showAgal ? hMat : _zeroMat);
      if (showBeard) visMask[7] = 1;
      if (showLBeard) visMask[8] = 1;
      if (showHair) visMask[9] = 1;
      if (showTaq) visMask[10] = 1;
      if (showShem) visMask[11] = 1;
      if (showGhut) visMask[12] = 1;
      if (showAgal) visMask[13] = 1;

      const showNiqab = isFemale && layout.hasNiqab[s] === 1;
      u.hijab.setMatrixAt(p, isFemale ? hMat : _zeroMat);
      u.khimar.setMatrixAt(p, isFemale ? _tier0Upper.khimarMatrix : _zeroMat);
      u.niqab.setMatrixAt(p, showNiqab ? hMat : _zeroMat);
      if (isFemale) {
        visMask[14] = 1;
        visMask[15] = 1;
      }
      if (showNiqab) visMask[16] = 1;

      _tmpPos.set(_tier0Upper.shadowX, wy + 0.015, _tier0Upper.shadowZ);
      _tmpEuler.set(0, yaw, 0, 'XYZ');
      _tmpQuat.setFromEuler(_tmpEuler);
      _tmpScale.set(_tier0Upper.shadowScaleX, 1, _tier0Upper.shadowScaleZ);
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
      u.shadow.setMatrixAt(p, _tmpMat);
    }

    this._tier0ArtPool.flush();

    for (let i = 0; i < all.length; i++) {
      const hasAny = visMask[i] === 1;
      all[i].visible = hasAny;
      all[i].count = hasAny ? count : 0;
      if (hasAny) {
        all[i].instanceMatrix.needsUpdate = true;
      }
    }
  }

  disposeActivePools() {
    this.group.visible = false;
    for (let i = 0; i < this._sectors.length; i++) {
      this.group.remove(this._sectors[i].group);
    }
    if (this._tier0ArtPool) {
      this.group.remove(this._tier0ArtPool.group);
      this._tier0ArtPool = null;
    }
    if (this._tier0UpperInsts) {
      Object.values(this._tier0UpperInsts).forEach((inst) => this.group.remove(inst));
      this._tier0UpperInsts = null;
    }
    if (this._walkerGroup) {
      this.group.remove(this._walkerGroup);
      this._walkerGroup = null;
    }
    for (let i = 0; i < this._localDisposables.length; i++) {
      try {
        this._localDisposables[i].dispose();
      } catch {}
    }
    this._localDisposables = [];
    this._sectors = [];
    this._slotSectorIdx = null;
    this._slotFullLocal = null;
    this._slotMaleSkinLocal = null;
    this._slotSubKind = null;
    this._slotSubLocal = null;
    this._slotHgKind = null;
    this._slotHgLocal = null;
    this._orderSortedSlots = null;
    this._slotState = null;
    this._slotDynamicHidden = null;
    this._initializedPhase = 'NONE';
    this._prevFillProgress = -1;
    this._prevDespawnProgress = -1;
    this._needNearRefresh = false;
    this._wColorsDirty = false;
    this._walkAnimData = null;
    this._walkAnimAttr = null;
    this._wInsts = null;
    this._wActive = null;
    this._wMode = null;
    this._wSlot = null;
    this._wX = null;
    this._wY = null;
    this._wZ = null;
    this._wVx = null;
    this._wVz = null;
    this._wYaw = null;
    this._wPhase = null;
    this._wSpeed = null;
    this._wStandT = null;
    this._wTurnT = null;
    this._wTimer = null;
    this._wFieldId = null;
    this._wFreeStack = null;
    this._wFreeTop = 0;
    this._activeWalkerCount = 0;
    this._highWaterWalkerIdx = -1;
    this._cellHead = null;
    this._cellNext = null;
    this._nearFlags = null;
    this._activeNearCount = 0;
    this._tier0NeedRewrite = true;
    this._lastTier0Signature = '';
    this._lastTier1UpdateSignature = '';
    this.built = false;
  }

  dispose() {
    this.disposeActivePools();
    this._flowSys = null;
    this.layout = null;
    if (this.group.parent) {
      this.group.parent.remove(this.group);
    }
  }
}
