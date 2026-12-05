import React from 'react';

export function getDarkerThemeColor(theme: any, variant?: string, isNight?: boolean): string {
    if (isNight) return '#fbbf24';

    const v = variant || theme?.homeThemeVariant || theme?.variant || (typeof theme === 'string' ? theme : null);
    if (v === 'sky') return '#0284c7';
    if (v === 'emerald') return '#047857';
    if (v === 'burgundy') return '#9f1239';
    if (v === 'gold') return '#78350f';

    if (theme?.isDark) return '#fbbf24';

    const primary = theme?.palette?.[0] || theme?.accent || theme?.primaryColor || '#d97706';

    if (primary && primary.startsWith('#')) {
        let hex = primary.replace('#', '');
        if (hex.length === 3) {
            hex = hex.split('').map((c: string) => c + c).join('');
        }
        if (hex.length === 6) {
            const r = parseInt(hex.substring(0, 2), 16);
            const g = parseInt(hex.substring(2, 4), 16);
            const b = parseInt(hex.substring(4, 6), 16);

            const darkR = Math.max(0, Math.floor(r * 0.62));
            const darkG = Math.max(0, Math.floor(g * 0.62));
            const darkB = Math.max(0, Math.floor(b * 0.62));

            return `#${darkR.toString(16).padStart(2, '0')}${darkG.toString(16).padStart(2, '0')}${darkB.toString(16).padStart(2, '0')}`;
        }
    }

    return primary || '#78350f';
}

export function getAlignedThemeColor(theme: any, variant?: string, isNight?: boolean): string {
    if (isNight) return '#10b981';
    const v = variant || theme?.homeThemeVariant || theme?.variant || (typeof theme === 'string' ? theme : null);
    if (v === 'emerald') return '#f59e0b';
    return '#10b981';
}

interface QiblaIconProps {
    className?: string;
    size?: number;
    color?: string;
    disableSensor?: boolean;
    style?: React.CSSProperties;
}

export const QiblaIcon: React.FC<QiblaIconProps> = ({
    className = 'w-12 h-12',
    size,
    style,
}) => {
    const iconStyle: React.CSSProperties = {
        width: size ? `${size}px` : undefined,
        height: size ? `${size}px` : undefined,
        ...style,
    };

    return (
        <img
            src="/assets/3d_icons/icon_qibla.png"
            alt=""
            aria-hidden="true"
            className={`${className} object-contain pointer-events-none select-none drop-shadow-[0_4px_8px_rgba(0,0,0,0.2)]`}
            style={iconStyle}
        />
    );
};

export default QiblaIcon;
