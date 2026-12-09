import React from 'react';
import { Clock, Users } from 'lucide-react';
import type { MadinahLivePrayerSnapshot } from './masjidNabawi3DScene';
import {
  HUD_BADGE_SOLID,
  HUD_CARD_SHELL,
  HUD_TOP_STYLE,
  HUD_TOP_WRAPPER,
} from '../shared/hud/unifiedHudTheme';

function formatCountdown(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function getRuknLabel(
  rukn: string,
  phase: MadinahLivePrayerSnapshot['phase'],
  isEn: boolean,
  isPreAdhan?: boolean
): string {
  if (phase === 'ADHAN_PREPARATION') {
    if (isPreAdhan) {
      return isEn
        ? 'Worshippers Entering via Nabawi Gates'
        : 'توافد المصلين عبر أبواب المسجد النبوي وساحاته';
    }
    return isEn ? 'Gathering & Straightening Rows' : 'توافد المصلين واستواء الصفوف';
  }
  if (phase === 'POST_PRAYER_PEACE') {
    return isEn ? 'Peace & Post-Prayer Tranquility' : 'طمأنينة وسكينة بعد السلام';
  }
  if (phase === 'DESPAWNING') {
    return isEn ? 'Gradual Dispersal & Normal Flow' : 'انصراف المصلين وعودة الحركة تدريجياً';
  }
  switch (rukn) {
    case 'takbir':
      return isEn ? 'Opening Takbir' : 'تكبيرة الإحرام / التكبير';
    case 'bend_ruku':
    case 'raf_ruku':
      return isEn ? 'Bowing into Ruku' : 'الانتقال إلى الركوع';
    case 'ruku':
      return isEn ? 'Ruku (Bowing)' : 'الركوع';
    case 'rise_itidal':
    case 'itidal':
      return isEn ? "I'tidal (Standing Upright)" : 'الاعتدال من الركوع';
    case 'descent_sujood':
      return isEn ? 'Descending to Sujud' : 'الهوي إلى السجود';
    case 'sujood_1':
      return isEn ? 'First Sujud (Prostration)' : 'السجدة الأولى';
    case 'jalsa':
      return isEn ? 'Sitting Between Sujud' : 'الجلوس بين السجدتين';
    case 'sujood_2':
      return isEn ? 'Second Sujud (Prostration)' : 'السجدة الثانية';
    case 'rise_qiyam':
      return isEn ? "Rising for Next Rak'ah" : 'النهوض للركعة التالية';
    case 'tashahhud_mid':
      return isEn ? 'Middle Tashahhud' : 'التشهد الأوسط';
    case 'tashahhud_final':
      return isEn ? 'Final Tashahhud' : 'التشهد الأخير';
    case 'tasleem_right':
      return isEn ? 'Tasleem (Right)' : 'التسليم جهة اليمين';
    case 'tasleem_left':
      return isEn ? 'Tasleem (Left)' : 'التسليم جهة اليسار';
    case 'prep_stand':
    case 'qiyam':
    default:
      return isEn ? 'Qiyam (Standing & Recitation)' : 'القيام وقراءة القرآن';
  }
}

export interface NabawiLivePrayerOverlayProps {
  isEn: boolean;
  surfaceHudBg: string;
  snapshot: MadinahLivePrayerSnapshot | null;
  hasTopLandmarkBanner: boolean;
  dockExpanded: boolean;
}

export const NabawiLivePrayerOverlay: React.FC<NabawiLivePrayerOverlayProps> = React.memo(
  ({
    isEn,
    surfaceHudBg,
    snapshot,
    hasTopLandmarkBanner,
    dockExpanded,
  }) => {
    if (!snapshot || !snapshot.autoLiveEnabled) return null;

    if (!snapshot.active) {
      if (!snapshot.autoLiveEnabled || hasTopLandmarkBanner) return null;
      const nextP = snapshot.nextPrayer;
      return (
        <div
          className="fixed sm:absolute z-15 pointer-events-none"
          style={{
            top: HUD_TOP_STYLE.top,
            insetInlineEnd: '12px',
          }}
        >
          <div
            className="pointer-events-auto rounded-xl border border-white/15 px-2.5 py-1.5 text-white shadow-lg flex items-center gap-2 text-[10.5px]"
            style={{ backgroundColor: surfaceHudBg }}
          >
            <Clock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="font-bold text-amber-200 whitespace-nowrap">
              {isEn ? 'Madinah Time' : 'توقيت المدينة'}
            </span>
            {nextP && (
              <span className="text-slate-200 font-semibold whitespace-nowrap">
                {isEn
                  ? `· ${nextP.nameEn.replace(' Prayer', '')} ${formatCountdown(snapshot.nextPrayerInSec)}`
                  : `· ${nextP.nameAr} بعد ${formatCountdown(snapshot.nextPrayerInSec)}`}
              </span>
            )}
          </div>
        </div>
      );
    }

    const prayerTitle = snapshot.prayer
      ? isEn
        ? snapshot.prayer.nameEn
        : snapshot.prayer.nameAr
      : isEn
        ? 'Congregation Prayer'
        : 'صلاة الجماعة';
    const ruknLabel = getRuknLabel(
      snapshot.currentRukn,
      snapshot.phase,
      isEn,
      snapshot.isPreAdhan
    );

    const isBottomPlacement = hasTopLandmarkBanner;

    return (
      <div
        className={HUD_TOP_WRAPPER}
        style={
          isBottomPlacement
            ? { bottom: dockExpanded ? '268px' : '18px' }
            : HUD_TOP_STYLE
        }
      >
        <div
          className={`${HUD_CARD_SHELL} max-w-2xl px-3 py-2 space-y-1.5`}
          style={{ backgroundColor: surfaceHudBg }}
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 min-w-0">
              <span className={`${HUD_BADGE_SOLID} text-[10.5px]`}>
                {isEn ? 'Madinah Live' : 'مباشر · المدينة'}
              </span>
              <span className="text-xs sm:text-sm font-extrabold text-amber-300 truncate">
                {prayerTitle}
              </span>
              {snapshot.phase === 'PRAYING' && snapshot.rakahs > 0 && (
                <span className="text-[11px] font-bold text-amber-200 whitespace-nowrap">
                  {isEn
                    ? `Rak'ah ${snapshot.currentRakah}/${snapshot.rakahs}`
                    : `الركعة ${snapshot.currentRakah} من ${snapshot.rakahs}`}
                </span>
              )}
              {snapshot.phase === 'ADHAN_PREPARATION' && (
                <span className="text-[11px] font-bold text-amber-200 whitespace-nowrap font-mono">
                  {snapshot.isPreAdhan && (snapshot.adhanRemainingSec ?? 0) > 1
                    ? isEn
                      ? `Adhan in ${formatCountdown(snapshot.adhanRemainingSec ?? 0)}`
                      : `الأذان خلال ${formatCountdown(snapshot.adhanRemainingSec ?? 0)}`
                    : isEn
                      ? `Iqamah in ${formatCountdown(snapshot.prepRemainingSec)}`
                      : `الإقامة خلال ${formatCountdown(snapshot.prepRemainingSec)}`}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 text-[10.5px] text-slate-200 shrink-0">
              <span className="flex items-center gap-1 font-bold">
                <Users className="w-3 h-3 text-amber-300" />
                {snapshot.totalWorshippers.toLocaleString()}
              </span>
              <span className="font-mono text-amber-200">{snapshot.madinahClock}</span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-slate-100 truncate">{ruknLabel}</span>
            {snapshot.phase === 'ADHAN_PREPARATION' && (
              <span className="font-mono text-[10.5px] text-amber-200 shrink-0">
                {Math.round(snapshot.fillProgress * 100)}%
              </span>
            )}
          </div>

        </div>
      </div>
    );
  }
);
