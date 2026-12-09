import { Coordinates, CalculationMethod, PrayerTimes } from 'adhan';
import { getAuthenticPrayerDurationSec } from './synchronizedPrayerAnimator.js';

const MAKKAH_COORDS = new Coordinates(21.4225, 39.8262);
const MAKKAH_TIMEZONE = 'Asia/Riyadh';

export const PRE_ADHAN_ARRIVAL_SEC = 15 * 60; // Begin gradual gate inflow 15 minutes BEFORE Adhan
export const POST_PRAYER_PEACE_SEC = 18;
export const DESPAWN_DURATION_SEC = 15 * 60; // 15 minutes gradual post-Tasleem gate dispersal

const PREVIEW_PREP_DEFAULT_SEC = 28;
const PREVIEW_DESPAWN_SEC = 28;

/**
 * Exact Umm al-Qura / Masjid al-Haram daily prayer configurations.
 * Iqamah delays (in minutes after Adhan):
 *   Fajr: 20m | Dhuhr: 20m | Asr: 20m | Maghrib: 10m | Isha: 20m
 */
export const MAKKAH_PRAYER_DEFINITIONS = {
  fajr: {
    id: 'fajr',
    nameAr: 'صلاة الفجر',
    nameEn: 'Fajr Prayer',
    rakahs: 2,
    iqamahDelayMin: 20,
    lightingHint: 'night',
  },
  dhuhr: {
    id: 'dhuhr',
    nameAr: 'صلاة الظهر',
    nameEn: 'Dhuhr Prayer',
    rakahs: 4,
    iqamahDelayMin: 20,
    lightingHint: 'day',
  },
  asr: {
    id: 'asr',
    nameAr: 'صلاة العصر',
    nameEn: 'Asr Prayer',
    rakahs: 4,
    iqamahDelayMin: 20,
    lightingHint: 'day',
  },
  maghrib: {
    id: 'maghrib',
    nameAr: 'صلاة المغرب',
    nameEn: 'Maghrib Prayer',
    rakahs: 3,
    iqamahDelayMin: 10,
    lightingHint: 'sunset',
  },
  isha: {
    id: 'isha',
    nameAr: 'صلاة العشاء',
    nameEn: 'Isha Prayer',
    rakahs: 4,
    iqamahDelayMin: 20,
    lightingHint: 'night',
  },
};

const PRAYER_ORDER = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

const makkahPartsFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: MAKKAH_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

/**
 * Extracts exact calendar + wall-clock components in Asia/Riyadh (UTC+3).
 * @param {Date} now
 */
export function getMakkahTimeComponents(now = new Date()) {
  const parts = makkahPartsFmt.formatToParts(now);
  const map = {};
  for (let i = 0; i < parts.length; i++) {
    map[parts[i].type] = Number(parts[i].value);
  }
  const hour = map.hour === 24 ? 0 : map.hour;
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour,
    minute: map.minute,
    second: map.second,
    formattedClock: `${String(hour).padStart(2, '0')}:${String(map.minute).padStart(2, '0')}:${String(map.second).padStart(2, '0')}`,
  };
}

/**
 * Computes Umm al-Qura prayer windows in absolute UTC epoch ms for a Makkah calendar date.
 * Includes the 15-minute pre-Adhan arrival window (`inflowStartMs`) and 15-minute dispersal (`despawnEndMs`).
 * @param {number} year
 * @param {number} month 1..12
 * @param {number} day 1..31
 */
function buildMakkahDaySchedule(year, month, day) {
  const params = CalculationMethod.UmmAlQura();
  const solarDate = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const pt = new PrayerTimes(MAKKAH_COORDS, solarDate, params);

  return PRAYER_ORDER.map((id) => {
    const def = MAKKAH_PRAYER_DEFINITIONS[id];
    const adhanMs = pt[id].getTime();
    const inflowStartMs = adhanMs - PRE_ADHAN_ARRIVAL_SEC * 1000;
    const iqamahMs = adhanMs + def.iqamahDelayMin * 60 * 1000;
    const prayerDurSec = getAuthenticPrayerDurationSec(def.rakahs);
    const tasleemEndMs = iqamahMs + prayerDurSec * 1000;
    const postPeaceEndMs = tasleemEndMs + POST_PRAYER_PEACE_SEC * 1000;
    const despawnEndMs = postPeaceEndMs + DESPAWN_DURATION_SEC * 1000;

    return {
      ...def,
      inflowStartMs,
      adhanMs,
      iqamahMs,
      prayerDurSec,
      tasleemEndMs,
      postPeaceEndMs,
      despawnEndMs,
      adhanMakkahClock: getMakkahTimeComponents(new Date(adhanMs)).formattedClock,
      iqamahMakkahClock: getMakkahTimeComponents(new Date(iqamahMs)).formattedClock,
    };
  });
}

/**
 * Formats seconds/ms into MM:SS or HH:MM:SS cleanly.
 * @param {number} totalSec
 */
export function formatDurationClock(totalSec) {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const remS = s % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(remS).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(remS).padStart(2, '0')}`;
}

/**
 * Computes realistic accelerating crowd inflow fraction [0.01..1.0] across [-15m Adhan .. Iqamah]:
 * early steady flow prior to Adhan followed by denser waves between Adhan and Iqamah,
 * reaching 100% capacity strictly at Iqamah.
 */
function computeAcceleratingFillFraction(elapsedMs, totalMs) {
  const linear = Math.max(0, Math.min(1, elapsedMs / Math.max(1000, totalMs)));
  return Math.max(0.01, Math.min(1, Math.pow(linear, 1.32)));
}

/**
 * MakkahPrayerSchedule:
 * Tracks live Makkah (Asia/Riyadh UTC+3) 5 daily congregation windows plus full Preview / Test Mode.
 */
export class MakkahPrayerSchedule {
  constructor() {
    this.autoLiveEnabled = true;

    // Preview / Test Mode state
    this.previewActive = false;
    /** @type {'fajr'|'dhuhr'|'asr'|'maghrib'|'isha'} */
    this.previewPrayerId = 'maghrib';
    this.previewTimeScale = 1;
    /** Simulated timeline cursor relative to Iqamah = 0: negative = Prep/Inflow, >=0 = Praying/Peace/Despawn */
    this.previewRelSec = -PREVIEW_PREP_DEFAULT_SEC;
    this._previewPrepTotalSec = PREVIEW_PREP_DEFAULT_SEC;
    this.previewPaused = false;

    this._cachedDayKey = '';
    this._cachedWindows = [];
  }

  /**
   * Gets yesterday's + today's + tomorrow's Makkah windows so midnight Isha/Fajr crossings are exact.
   * @param {Date} now
   */
  _getAllSurroundingWindows(now) {
    const mk = getMakkahTimeComponents(now);
    const dayKey = `${mk.year}-${mk.month}-${mk.day}`;
    if (this._cachedDayKey !== dayKey) {
      const todayUtc = Date.UTC(mk.year, mk.month - 1, mk.day);
      const yDate = new Date(todayUtc - 86400000);
      const tDate = new Date(todayUtc + 86400000);
      this._cachedWindows = [
        ...buildMakkahDaySchedule(yDate.getUTCFullYear(), yDate.getUTCMonth() + 1, yDate.getUTCDate()),
        ...buildMakkahDaySchedule(mk.year, mk.month, mk.day),
        ...buildMakkahDaySchedule(tDate.getUTCFullYear(), tDate.getUTCMonth() + 1, tDate.getUTCDate()),
      ];
      this._cachedDayKey = dayKey;
    }
    return { mk, windows: this._cachedWindows };
  }

  setAutoLiveEnabled(enabled) {
    this.autoLiveEnabled = Boolean(enabled);
  }

  /**
   * Starts immediate Preview / Test Mode for any of the 5 Makkah prayers.
   * @param {'fajr'|'dhuhr'|'asr'|'maghrib'|'isha'} prayerId
   * @param {{
   *   startStage?: 'preparation' | 'praying' | 'tasleem' | 'post_peace' | 'despawning',
   *   prepRemainingSec?: number,
   *   timeScale?: number,
   * }} [opts]
   */
  startPreviewPrayer(prayerId = 'maghrib', opts = {}) {
    const def = MAKKAH_PRAYER_DEFINITIONS[prayerId] || MAKKAH_PRAYER_DEFINITIONS.maghrib;
    this.previewPrayerId = def.id;
    this.previewActive = true;
    this.previewPaused = false;
    if (opts.timeScale !== undefined) {
      this.previewTimeScale = Math.max(0.5, Math.min(20, opts.timeScale));
    }

    const prayDur = getAuthenticPrayerDurationSec(def.rakahs);
    const stage = opts.startStage || 'preparation';
    if (stage === 'preparation') {
      const rem = opts.prepRemainingSec !== undefined ? opts.prepRemainingSec : PREVIEW_PREP_DEFAULT_SEC;
      this.previewRelSec = -Math.max(4, rem);
      this._previewPrepTotalSec = Math.max(4, rem);
    } else if (stage === 'praying') {
      this.previewRelSec = 0;
      this._previewPrepTotalSec = PREVIEW_PREP_DEFAULT_SEC;
    } else if (stage === 'tasleem') {
      this.previewRelSec = Math.max(0, prayDur - 10);
      this._previewPrepTotalSec = PREVIEW_PREP_DEFAULT_SEC;
    } else if (stage === 'post_peace') {
      this.previewRelSec = prayDur;
      this._previewPrepTotalSec = PREVIEW_PREP_DEFAULT_SEC;
    } else if (stage === 'despawning') {
      this.previewRelSec = prayDur + POST_PRAYER_PEACE_SEC;
      this._previewPrepTotalSec = PREVIEW_PREP_DEFAULT_SEC;
    }
  }

  setPreviewTimeScale(scale) {
    this.previewTimeScale = Math.max(0.5, Math.min(20, Number(scale) || 1));
  }

  setPreviewPaused(paused) {
    this.previewPaused = Boolean(paused);
  }

  jumpPreviewToStage(stage) {
    if (!this.previewActive) {
      this.startPreviewPrayer(this.previewPrayerId, { startStage: stage });
      return;
    }
    const def = MAKKAH_PRAYER_DEFINITIONS[this.previewPrayerId];
    const prayDur = getAuthenticPrayerDurationSec(def.rakahs);
    if (stage === 'preparation') {
      this.previewRelSec = -PREVIEW_PREP_DEFAULT_SEC;
      this._previewPrepTotalSec = PREVIEW_PREP_DEFAULT_SEC;
    } else if (stage === 'praying') {
      this.previewRelSec = 0;
    } else if (stage === 'tasleem') {
      this.previewRelSec = Math.max(0, prayDur - 10);
    } else if (stage === 'post_peace') {
      this.previewRelSec = prayDur;
    } else if (stage === 'despawning') {
      this.previewRelSec = prayDur + POST_PRAYER_PEACE_SEC;
    }
  }

  stopPreviewMode() {
    this.previewActive = false;
    this.previewPaused = false;
    this.previewTimeScale = 1;
  }

  /**
   * Advances preview clock (if active) and computes current live/preview schedule snapshot.
   * @param {number} dtSec
   * @param {Date} [now]
   */
  evaluate(dtSec, now = new Date()) {
    const { mk, windows } = this._getAllSurroundingWindows(now);
    const nowMs = now.getTime();

    // Find next upcoming real Makkah prayer for HUD display even during Preview mode
    let nextReal = null;
    for (let i = 0; i < windows.length; i++) {
      if (windows[i].iqamahMs > nowMs) {
        nextReal = windows[i];
        break;
      }
    }

    if (this.previewActive) {
      const def = MAKKAH_PRAYER_DEFINITIONS[this.previewPrayerId];
      const prayDur = getAuthenticPrayerDurationSec(def.rakahs);
      const totalPostEnd = prayDur + POST_PRAYER_PEACE_SEC + PREVIEW_DESPAWN_SEC;

      if (!this.previewPaused) {
        this.previewRelSec += dtSec * this.previewTimeScale;
      }

      if (this.previewRelSec >= totalPostEnd) {
        this.stopPreviewMode();
        return {
          isPreview: false,
          autoLiveEnabled: this.autoLiveEnabled,
          makkahClock: mk.formattedClock,
          phase: 'NORMAL',
          active: false,
          prayer: null,
          prayerElapsedSec: 0,
          prayerDurationSec: 0,
          prepRemainingSec: 0,
          adhanRemainingSec: 0,
          isPreAdhan: false,
          fillProgress: 0,
          despawnProgress: 0,
          nextPrayer: nextReal,
          nextPrayerInSec: nextReal ? Math.max(0, (nextReal.adhanMs - nowMs) / 1000) : 0,
          previewTimeScale: this.previewTimeScale,
          previewPaused: false,
        };
      }

      let phase = 'PRAYING';
      let fillProgress = 1;
      let despawnProgress = 0;
      let prayerElapsedSec = 0;
      let prepRemainingSec = 0;
      let adhanRemainingSec = 0;
      let isPreAdhan = false;

      if (this.previewRelSec < 0) {
        phase = 'ADHAN_PREPARATION';
        const prepTotal = this._previewPrepTotalSec || PREVIEW_PREP_DEFAULT_SEC;
        const elapsedPrep = Math.max(0, prepTotal + this.previewRelSec);
        fillProgress = Math.max(0.01, Math.min(1, elapsedPrep / prepTotal));
        prepRemainingSec = Math.max(0, -this.previewRelSec);
        const adhanPoint = -prepTotal * 0.6;
        isPreAdhan = this.previewRelSec < adhanPoint;
        adhanRemainingSec = isPreAdhan ? Math.max(0, adhanPoint - this.previewRelSec) : 0;
        prayerElapsedSec = 0;
      } else if (this.previewRelSec < prayDur) {
        phase = 'PRAYING';
        prayerElapsedSec = this.previewRelSec;
      } else if (this.previewRelSec < prayDur + POST_PRAYER_PEACE_SEC) {
        phase = 'POST_PRAYER_PEACE';
        prayerElapsedSec = prayDur;
      } else {
        phase = 'DESPAWNING';
        prayerElapsedSec = prayDur;
        despawnProgress = Math.max(
          0,
          Math.min(1, (this.previewRelSec - (prayDur + POST_PRAYER_PEACE_SEC)) / PREVIEW_DESPAWN_SEC)
        );
      }

      return {
        isPreview: true,
        autoLiveEnabled: this.autoLiveEnabled,
        makkahClock: mk.formattedClock,
        phase,
        active: true,
        prayer: {
          ...def,
          prayerDurSec: prayDur,
          adhanMakkahClock: mk.formattedClock,
          iqamahMakkahClock: mk.formattedClock,
        },
        prayerElapsedSec,
        prayerDurationSec: prayDur,
        prepRemainingSec,
        adhanRemainingSec,
        isPreAdhan,
        fillProgress,
        despawnProgress,
        nextPrayer: nextReal,
        nextPrayerInSec: nextReal ? Math.max(0, (nextReal.adhanMs - nowMs) / 1000) : 0,
        previewTimeScale: this.previewTimeScale,
        previewPaused: this.previewPaused,
      };
    }

    // Live Real-Time Makkah Schedule (starts 15 minutes before Adhan, disperses over 15 minutes post-Tasleem)
    if (this.autoLiveEnabled) {
      for (let i = 0; i < windows.length; i++) {
        const w = windows[i];
        if (nowMs >= w.inflowStartMs && nowMs < w.despawnEndMs) {
          let phase = 'NORMAL';
          let fillProgress = 1;
          let despawnProgress = 0;
          let prayerElapsedSec = 0;
          let prepRemainingSec = 0;
          let adhanRemainingSec = 0;
          let isPreAdhan = false;

          if (nowMs < w.iqamahMs) {
            phase = 'ADHAN_PREPARATION';
            fillProgress = computeAcceleratingFillFraction(
              nowMs - w.inflowStartMs,
              w.iqamahMs - w.inflowStartMs
            );
            prepRemainingSec = Math.max(0, (w.iqamahMs - nowMs) / 1000);
            isPreAdhan = nowMs < w.adhanMs;
            adhanRemainingSec = isPreAdhan ? Math.max(0, (w.adhanMs - nowMs) / 1000) : 0;
          } else if (nowMs < w.tasleemEndMs) {
            phase = 'PRAYING';
            prayerElapsedSec = Math.max(0, (nowMs - w.iqamahMs) / 1000);
          } else if (nowMs < w.postPeaceEndMs) {
            phase = 'POST_PRAYER_PEACE';
            prayerElapsedSec = w.prayerDurSec;
          } else {
            phase = 'DESPAWNING';
            prayerElapsedSec = w.prayerDurSec;
            despawnProgress = Math.max(
              0,
              Math.min(1, (nowMs - w.postPeaceEndMs) / (DESPAWN_DURATION_SEC * 1000))
            );
          }

          return {
            isPreview: false,
            autoLiveEnabled: true,
            makkahClock: mk.formattedClock,
            phase,
            active: true,
            prayer: w,
            prayerElapsedSec,
            prayerDurationSec: w.prayerDurSec,
            prepRemainingSec,
            adhanRemainingSec,
            isPreAdhan,
            fillProgress,
            despawnProgress,
            nextPrayer: nextReal,
            nextPrayerInSec: nextReal ? Math.max(0, (nextReal.adhanMs - nowMs) / 1000) : 0,
            previewTimeScale: 1,
            previewPaused: false,
          };
        }
      }
    }

    return {
      isPreview: false,
      autoLiveEnabled: this.autoLiveEnabled,
      makkahClock: mk.formattedClock,
      phase: 'NORMAL',
      active: false,
      prayer: null,
      prayerElapsedSec: 0,
      prayerDurationSec: 0,
      prepRemainingSec: 0,
      adhanRemainingSec: 0,
      isPreAdhan: false,
      fillProgress: 0,
      despawnProgress: 0,
      nextPrayer: nextReal,
      nextPrayerInSec: nextReal ? Math.max(0, (nextReal.adhanMs - nowMs) / 1000) : 0,
      previewTimeScale: 1,
      previewPaused: false,
    };
  }
}
