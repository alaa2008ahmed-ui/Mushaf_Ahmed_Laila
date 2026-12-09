import { generateNabawiCongregationGrid } from './nabawiCongregationGridGenerator.js';
import {
  DESPAWN_DURATION_SEC,
  MADINAH_PRAYER_DEFINITIONS,
  MadinahPrayerSchedule,
  POST_PRAYER_PEACE_SEC,
} from './madinahPrayerSchedule.js';
import {
  evaluateAuthenticNabawiCongregationPose,
  isAuthenticPrayerStaticHold,
  NabawiSynchronizedPrayerAnimator,
} from './nabawiSynchronizedPrayerAnimator.js';
import { createEmptySalahPose } from '../models3D/shared/crowdAndPrayer/unifiedPrayerSystem';

const _diagPose = createEmptySalahPose();

/**
 * MadinahLivePrayerManager:
 * Master controller coordinating real-time Madinah al-Munawwarah (Asia/Riyadh UTC+3)
 * 5 daily congregation windows, full-capacity Qiblah-facing (+Z) congregation grid,
 * 60 FPS dual-tier prayer animation, normal crowd suspension & restoration, and GPU disposal.
 */
export class MadinahLivePrayerManager {
  /**
   * @param {import('../models3D/masjidNabawi/scene/typesAndContext').NabawiSceneContext} ctx
   */
  constructor(ctx) {
    this.ctx = ctx;
    this.schedule = new MadinahPrayerSchedule();
    this.animator = new NabawiSynchronizedPrayerAnimator(ctx);

    this.layout = null;
    this._wasActive = false;
    this._lastEmitMs = 0;
    this._lastEmittedKey = '';
    this._lastUpdateTimeSec = null;
    this._prewarmTimerId = null;

    /** @type {Set<(snap: any) => void>} */
    this._listeners = new Set();

    // Runtime state exposed to Masjid an-Nabawi crowd update & HUD
    this.shouldPauseCrowd = false;
    this.hideConflictingSceneCrowd = false;

    this._lastSnapshot = this._buildSnapshot(
      this.schedule.evaluate(0),
      1,
      'qiyam'
    );
  }

  /**
   * Called once wall/pillar/umbrella colliders & crowdSystem are initialized (in initCrowdStage)
   * so background pre-generation captures every obstacle with zero first-activation hitch.
   */
  schedulePrewarm() {
    if (this.layout || this._prewarmTimerId !== null || typeof window === 'undefined') return;
    const runPrewarm = () => {
      this._prewarmTimerId = null;
      if (!this.layout) {
        try {
          this._ensureLayout();
        } catch {}
      }
    };
    const ric = window.requestIdleCallback;
    if (typeof ric === 'function') {
      this._prewarmTimerId = ric(runPrewarm, { timeout: 3000 });
    } else {
      this._prewarmTimerId = window.setTimeout(runPrewarm, 1200);
    }
  }

  _ensureLayout() {
    if (!this.layout) {
      this.layout = generateNabawiCongregationGrid(this.ctx);
    }
    return this.layout;
  }

  _buildSnapshot(sched, currentRakah, currentRukn) {
    const active = Boolean(sched.active);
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
      madinahClock: sched.madinahClock,
      phase: sched.phase,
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
    if (sched.active) {
      const layout = this._ensureLayout();
      if (this.animator.ensurePoolBuilt(layout)) {
        this._wasActive = true;
      }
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
    evaluateAuthenticNabawiCongregationPose(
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
    if (!sched.active || sched.phase === 'NORMAL') {
      this.shouldPauseCrowd = false;
      this.hideConflictingSceneCrowd = false;
      this.ctx.crowdSystem?.setCongregationOverride?.(false, false);
      return;
    }

    if (sched.phase === 'ADHAN_PREPARATION') {
      const t = sched.fillProgress;
      this.shouldPauseCrowd = t >= 0.40;
      this.hideConflictingSceneCrowd = t >= 0.32;
    } else if (sched.phase === 'PRAYING' || sched.phase === 'POST_PRAYER_PEACE') {
      this.shouldPauseCrowd = true;
      this.hideConflictingSceneCrowd = true;
    } else if (sched.phase === 'DESPAWNING') {
      const dp = sched.despawnProgress;
      this.shouldPauseCrowd = dp < 0.48;
      this.hideConflictingSceneCrowd = dp < 0.48;
    }

    this.ctx.crowdSystem?.setCongregationOverride?.(
      this.shouldPauseCrowd,
      this.hideConflictingSceneCrowd
    );
  }

  /**
   * Called every animation frame inside Al-Masjid an-Nabawi scene update loop.
   *
   * @param {number} elapsedSec
   * @param {import('three').Vector3 | undefined} cameraPos
   * @param {{qualityState?: any, frustum?: import('three').Frustum}} [options]
   */
  update(elapsedSec, cameraPos, options = {}) {
    const dtSec =
      this._lastUpdateTimeSec === null
        ? 0.016
        : Math.max(0, Math.min(0.1, elapsedSec - this._lastUpdateTimeSec));
    this._lastUpdateTimeSec = elapsedSec;

    const sched = this.schedule.evaluate(dtSec);
    const activeNow = Boolean(sched.active);

    if (activeNow) {
      if (!this._wasActive) {
        const layout = this._ensureLayout();
        if (this.animator.ensurePoolBuilt(layout)) {
          this._wasActive = true;
        }
      }

      this._syncCoordinationFlags(sched);

      if (this._wasActive) {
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
      }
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
    this.ctx.crowdSystem?.setCongregationOverride?.(false, false);
    this.animator.dispose();
    this.layout = null;
    this._wasActive = false;
  }
}

export { MADINAH_PRAYER_DEFINITIONS };
