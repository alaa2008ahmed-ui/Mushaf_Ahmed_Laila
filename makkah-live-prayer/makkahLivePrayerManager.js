import { generateCongregationGrid } from './congregationGridGenerator.js';
import {
  DESPAWN_DURATION_SEC,
  MAKKAH_PRAYER_DEFINITIONS,
  MakkahPrayerSchedule,
  POST_PRAYER_PEACE_SEC,
} from './makkahPrayerSchedule.js';
import {
  evaluateAuthenticCongregationPose,
  isAuthenticPrayerStaticHold,
  SynchronizedPrayerAnimator,
} from './synchronizedPrayerAnimator.js';
import { createEmptySalahPose } from '../models3D/shared/crowdAndPrayer/unifiedPrayerSystem';

const _diagPose = createEmptySalahPose();

/**
 * MakkahLivePrayerManager:
 * Master controller coordinating real-time Makkah (Asia/Riyadh UTC+3) schedule,
 * full-capacity congregation spatial grid, dual-tier prayer animation,
 * normal crowd/Tawaf/Sa'i suspension & restoration, and GPU pool disposal.
 */
export class MakkahLivePrayerManager {
  /**
   * @param {import('../models3D/masjidHaram/scene/materialsAndContext').HaramSceneContext} ctx
   */
  constructor(ctx) {
    this.ctx = ctx;
    this.schedule = new MakkahPrayerSchedule();
    this.animator = new SynchronizedPrayerAnimator(ctx);

    /** @type {import('./congregationGridGenerator').CongregationLayout | null} */
    this.layout = null;
    this._wasActive = false;
    this._lastEmitMs = 0;
    this._lastEmittedKey = '';
    this._suppressedByTour = false;
    this._lastUpdateTimeSec = null;
    this._prewarmTimerId = null;

    /** @type {Set<(snap: any) => void>} */
    this._listeners = new Set();

    // Runtime state exposed to Masjid al-Haram update loop & HUD
    this.shouldPauseCirculation = false;
    this.circulationSpeedScale = 1.0;
    this.hideConflictingSceneCrowd = false;

    this._lastSnapshot = this._buildSnapshot(
      this.schedule.evaluate(0),
      1,
      'qiyam'
    );

    // Pre-generate static congregation slot coordinates during idle time to eliminate startup hitch
    if (typeof window !== 'undefined') {
      const schedulePrewarm = () => {
        if (!this.layout) {
          try {
            this._ensureLayout();
          } catch {}
        }
      };
      const ric = window.requestIdleCallback;
      if (typeof ric === 'function') {
        this._prewarmTimerId = ric(schedulePrewarm, { timeout: 3000 });
      } else {
        this._prewarmTimerId = window.setTimeout(schedulePrewarm, 1400);
      }
    }
  }

  _ensureLayout() {
    if (!this.layout) {
      this.layout = generateCongregationGrid(this.ctx);
    }
    return this.layout;
  }

  /**
   * @param {ReturnType<MakkahPrayerSchedule['evaluate']>} sched
   * @param {number} currentRakah
   * @param {string} currentRukn
   */
  _buildSnapshot(sched, currentRakah, currentRukn) {
    const active = Boolean(sched.active && !this._suppressedByTour);
    const rakahs = sched.prayer ? sched.prayer.rakahs : 0;
    const isStaticHold = Boolean(
      active &&
        !(sched.isPreview && sched.previewPaused) &&
        isAuthenticPrayerStaticHold(sched.phase, sched.prayerElapsedSec, rakahs || 2)
    );
    return {
      active,
      isPreview: sched.isPreview,
      autoLiveEnabled: sched.autoLiveEnabled,
      makkahClock: sched.makkahClock,
      phase: this._suppressedByTour ? 'NORMAL' : sched.phase,
      prayer: sched.prayer,
      rakahs,
      currentRakah,
      currentRukn,
      isStaticHold,
      prayerElapsedSec: sched.prayerElapsedSec,
      prayerDurationSec: sched.prayerDurationSec,
      prepRemainingSec: sched.prepRemainingSec,
      adhanRemainingSec: sched.adhanRemainingSec || 0,
      isPreAdhan: Boolean(sched.isPreAdhan),
      fillProgress: sched.fillProgress,
      despawnProgress: sched.despawnProgress,
      nextPrayer: sched.nextPrayer,
      nextPrayerInSec: sched.nextPrayerInSec,
      previewTimeScale: sched.previewTimeScale,
      previewPaused: sched.previewPaused,
      totalWorshippers: this.layout ? this.layout.count : 0,
      zoneCounts: this.layout ? this.layout.zoneCounts : [0, 0, 0, 0],
      postPeaceDurationSec: POST_PRAYER_PEACE_SEC,
      despawnDurationSec: DESPAWN_DURATION_SEC,
    };
  }

  getSnapshot() {
    return this._lastSnapshot;
  }

  /**
   * @param {(snap: any) => void} listener
   * @returns {() => void}
   */
  subscribe(listener) {
    this._listeners.add(listener);
    listener(this._lastSnapshot);
    return () => {
      this._listeners.delete(listener);
    };
  }

  _emitNow(force = false) {
    const snap = this._lastSnapshot;
    const stateKey = `${snap.active ? 1 : 0}|${snap.phase}|${snap.currentRakah}|${snap.currentRukn}|${snap.isPreview ? 1 : 0}|${snap.previewPaused ? 1 : 0}|${snap.autoLiveEnabled ? 1 : 0}`;
    const stateChanged = stateKey !== this._lastEmittedKey;
    const nowMs = performance.now();
    const minInterval = snap.active ? 900 : 1200;
    if (!force && !stateChanged && nowMs - this._lastEmitMs < minInterval) return;
    this._lastEmitMs = nowMs;
    this._lastEmittedKey = stateKey;
    this._listeners.forEach((fn) => {
      try {
        fn(snap);
      } catch {}
    });
  }

  // ── Public Control / Preview / Test Mode API ───────────────────────────────

  setAutoLiveEnabled(enabled) {
    this.schedule.setAutoLiveEnabled(enabled);
    this._refreshImmediate();
  }

  startPreviewPrayer(prayerId = 'maghrib', opts = {}) {
    this.schedule.startPreviewPrayer(prayerId, opts);
    this._refreshImmediate();
  }

  jumpPreviewToStage(stage) {
    this.schedule.jumpPreviewToStage(stage);
    this._refreshImmediate();
  }

  setPreviewTimeScale(scale) {
    this.schedule.setPreviewTimeScale(scale);
    this._refreshImmediate();
  }

  setPreviewPaused(paused) {
    this.schedule.setPreviewPaused(paused);
    this._refreshImmediate();
  }

  stopPreviewMode() {
    this.schedule.stopPreviewMode();
    this._refreshImmediate();
  }

  _refreshImmediate() {
    const sched = this.schedule.evaluate(0);
    if (sched.active && !this._suppressedByTour) {
      const layout = this._ensureLayout();
      this.animator.ensurePoolBuilt(layout);
      this._wasActive = true;
    } else if (this._wasActive) {
      this.animator.disposeActivePools();
      this._wasActive = false;
    }
    this._syncCoordinationFlags(sched);
    const { currentRakah, currentRukn } = this._evaluateHeadPoseMeta(sched);
    this._lastSnapshot = this._buildSnapshot(sched, currentRakah, currentRukn);
    this._emitNow(true);
  }

  _evaluateHeadPoseMeta(sched) {
    if (!sched.active || !sched.prayer) {
      return { currentRakah: 1, currentRukn: 'qiyam' };
    }
    const mode =
      sched.phase === 'ADHAN_PREPARATION'
        ? 'PREP_STAND'
        : sched.phase === 'POST_PRAYER_PEACE' || sched.phase === 'DESPAWNING'
          ? 'POST_PEACE'
          : 'PRAYING';
    evaluateAuthenticCongregationPose(
      sched.prayerElapsedSec,
      sched.prayer.rakahs,
      _diagPose,
      0,
      mode
    );
    return {
      currentRakah: _diagPose.rakahIndex,
      currentRukn: _diagPose.rukn,
    };
  }

  _syncCoordinationFlags(sched) {
    if (this._suppressedByTour || !sched.active || sched.phase === 'NORMAL') {
      this.shouldPauseCirculation = false;
      this.circulationSpeedScale = 1.0;
      this.hideConflictingSceneCrowd = false;
      return;
    }

    if (sched.phase === 'ADHAN_PREPARATION') {
      const t = sched.fillProgress;
      // Normal Tawaf/Sa'i winds down gently across early pre-Adhan inflow before rows claim the floor
      this.circulationSpeedScale = Math.max(0, 1.0 - Math.min(1, t / 0.42));
      this.shouldPauseCirculation = t >= 0.42;
      this.hideConflictingSceneCrowd = t >= 0.34;
    } else if (sched.phase === 'PRAYING' || sched.phase === 'POST_PRAYER_PEACE') {
      this.circulationSpeedScale = 0.0;
      this.shouldPauseCirculation = true;
      this.hideConflictingSceneCrowd = true;
    } else if (sched.phase === 'DESPAWNING') {
      const dp = sched.despawnProgress;
      // Normal Tawaf/Sa'i & ambient circulation resume progressively over the second half of dispersal
      this.shouldPauseCirculation = dp < 0.48;
      this.hideConflictingSceneCrowd = dp < 0.48;
      this.circulationSpeedScale = dp >= 0.48 ? Math.min(1, (dp - 0.48) / 0.52) : 0.0;
    }
  }

  /**
   * Called every animation frame inside Masjid al-Haram's sceneUpdateLoop.
   *
   * @param {number} elapsedSec
   * @param {import('three').Vector3 | undefined} cameraPos
   * @param {{isTourActive?: boolean, qualityState?: any, frustum?: import('three').Frustum}} [options]
   */
  update(elapsedSec, cameraPos, options = {}) {
    const dtSec =
      this._lastUpdateTimeSec === null
        ? 0.016
        : Math.max(0, Math.min(0.1, elapsedSec - this._lastUpdateTimeSec));
    this._lastUpdateTimeSec = elapsedSec;

    this._suppressedByTour = Boolean(options.isTourActive);

    const sched = this.schedule.evaluate(dtSec);
    const activeNow = Boolean(sched.active && !this._suppressedByTour);

    if (activeNow) {
      if (!this._wasActive) {
        const layout = this._ensureLayout();
        this.animator.ensurePoolBuilt(layout);
        this._wasActive = true;
      }

      this._syncCoordinationFlags(sched);

      const simDtSec = sched.isPreview
        ? sched.previewPaused
          ? 0
          : dtSec * sched.previewTimeScale
        : dtSec;

      this.animator.update(
        {
          active: true,
          phase: sched.phase,
          rakahs: sched.prayer.rakahs,
          prayerElapsedSec: sched.prayerElapsedSec,
          fillProgress: sched.fillProgress,
          despawnProgress: sched.despawnProgress,
          elapsedSec,
          dtSec: simDtSec,
          isPreview: Boolean(sched.isPreview),
        },
        cameraPos,
        {
          qualityState: options.qualityState,
          frustum: options.frustum,
        }
      );
    } else {
      this._syncCoordinationFlags(sched);
      if (this._wasActive) {
        this.animator.disposeActivePools();
        this._wasActive = false;
      }
    }

    const { currentRakah, currentRukn } = this._evaluateHeadPoseMeta(sched);
    this._lastSnapshot = this._buildSnapshot(sched, currentRakah, currentRukn);
    this._emitNow(false);
  }

  dispose() {
    if (this._prewarmTimerId !== null && typeof window !== 'undefined') {
      if (typeof window.cancelIdleCallback === 'function') {
        try {
          window.cancelIdleCallback(this._prewarmTimerId);
        } catch {}
      }
      clearTimeout(this._prewarmTimerId);
      this._prewarmTimerId = null;
    }
    this._listeners.clear();
    this.animator.dispose();
    this.layout = null;
    this._wasActive = false;
  }
}

export { MAKKAH_PRAYER_DEFINITIONS };
