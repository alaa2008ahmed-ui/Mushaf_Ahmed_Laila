import React, { useEffect, useMemo, useRef, useState } from 'react';

const toRad = (deg: number) => (deg * Math.PI) / 180;
const toDeg = (rad: number) => (rad * 180) / Math.PI;

const computeQiblaBearing = (latitude: number, longitude: number): number => {
    const kaabaLat = 21.4225;
    const kaabaLng = 39.8262;
    const userLatRad = toRad(latitude);
    const kaabaLatRad = toRad(kaabaLat);
    const lngDiffRad = toRad(kaabaLng - longitude);
    const y = Math.sin(lngDiffRad) * Math.cos(kaabaLatRad);
    const x =
        Math.cos(userLatRad) * Math.sin(kaabaLatRad) -
        Math.sin(userLatRad) * Math.cos(kaabaLatRad) * Math.cos(lngDiffRad);
    return (toDeg(Math.atan2(y, x)) + 360) % 360;
};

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
    liveCompass?: boolean;
    lat?: number;
    lng?: number;
    alignedColor?: string;
    style?: React.CSSProperties;
}

export const QiblaIcon: React.FC<QiblaIconProps> = ({
    className = 'w-12 h-12',
    size,
    disableSensor = false,
    liveCompass = false,
    lat,
    lng,
    alignedColor = '#10b981',
    style,
}) => {
    const rotatingRef = useRef<HTMLDivElement>(null);
    const hasAbsoluteRef = useRef(false);
    const unwrappedHeadingRef = useRef<number | null>(null);
    const alignedStateRef = useRef(false);
    const [isAligned, setIsAligned] = useState(false);

    const qiblaBearing = useMemo(() => {
        if (typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng)) {
            return computeQiblaBearing(lat, lng);
        }
        return null;
    }, [lat, lng]);

    useEffect(() => {
        if (!liveCompass || disableSensor || typeof window === 'undefined') {
            if (rotatingRef.current) {
                rotatingRef.current.style.transform = '';
            }
            if (alignedStateRef.current) {
                alignedStateRef.current = false;
                setIsAligned(false);
            }
            return;
        }

        hasAbsoluteRef.current = false;
        unwrappedHeadingRef.current = null;

        const applyHeading = (rawAngle: number) => {
            let screenAngle = 0;
            if (window.screen?.orientation?.angle !== undefined) {
                screenAngle = Number(window.screen.orientation.angle) || 0;
            } else if ((window as any).orientation !== undefined) {
                screenAngle = Number((window as any).orientation) || 0;
            }

            const normalized = ((rawAngle + screenAngle) % 360 + 360) % 360;

            if (unwrappedHeadingRef.current === null) {
                unwrappedHeadingRef.current = normalized;
            } else {
                const currentMod = ((unwrappedHeadingRef.current % 360) + 360) % 360;
                const delta = ((normalized - currentMod + 540) % 360) - 180;
                // Gentle low-pass smoothing to eliminate jitter while staying responsive
                unwrappedHeadingRef.current += delta * 0.35;
            }

            const targetBearing = qiblaBearing ?? 0;
            const rotationDeg = targetBearing - unwrappedHeadingRef.current;

            if (rotatingRef.current) {
                rotatingRef.current.style.transform = `rotate(${rotationDeg.toFixed(1)}deg)`;
            }

            if (qiblaBearing !== null) {
                const smoothedHeading = ((unwrappedHeadingRef.current % 360) + 360) % 360;
                const diff = Math.abs(((smoothedHeading - qiblaBearing + 540) % 360) - 180);
                // Hysteresis (±6° enter, ±8° exit) prevents rapid color flicker at the boundary
                const nextAligned = alignedStateRef.current ? diff <= 8 : diff <= 6;
                if (nextAligned !== alignedStateRef.current) {
                    alignedStateRef.current = nextAligned;
                    setIsAligned(nextAligned);
                }
            }
        };

        const handleAbsolute = (event: DeviceOrientationEvent) => {
            if (event.alpha === null || Number.isNaN(event.alpha)) return;
            hasAbsoluteRef.current = true;
            applyHeading((360 - event.alpha) % 360);
        };

        const handleOrientation = (event: DeviceOrientationEvent) => {
            const webkitHeading = (event as any).webkitCompassHeading;
            if (typeof webkitHeading === 'number' && !Number.isNaN(webkitHeading)) {
                hasAbsoluteRef.current = true;
                applyHeading(webkitHeading);
                return;
            }
            if (hasAbsoluteRef.current && event.absolute !== true) return;
            if (event.alpha === null || Number.isNaN(event.alpha)) return;
            if (event.absolute === true) {
                hasAbsoluteRef.current = true;
            }
            applyHeading((360 - event.alpha) % 360);
        };

        const hasAbsEvent = 'ondeviceorientationabsolute' in window;
        if (hasAbsEvent) {
            (window as any).addEventListener('deviceorientationabsolute', handleAbsolute, true);
        }
        window.addEventListener('deviceorientation', handleOrientation, true);

        return () => {
            if (hasAbsEvent) {
                (window as any).removeEventListener('deviceorientationabsolute', handleAbsolute, true);
            }
            window.removeEventListener('deviceorientation', handleOrientation, true);
        };
    }, [liveCompass, disableSensor, qiblaBearing]);

    const iconStyle: React.CSSProperties = {
        width: size ? `${size}px` : undefined,
        height: size ? `${size}px` : undefined,
        ...style,
    };

    if (!liveCompass) {
        return (
            <img
                src="/assets/3d_icons/icon_qibla.png"
                alt=""
                aria-hidden="true"
                className={`${className} object-contain pointer-events-none select-none drop-shadow-[0_4px_8px_rgba(0,0,0,0.2)]`}
                style={iconStyle}
            />
        );
    }

    const isGoldAligned = alignedColor.toLowerCase() === '#f59e0b';

    return (
        <div
            className={`${className} relative flex items-center justify-center rounded-full pointer-events-none select-none transition-all duration-300`}
            style={{
                ...iconStyle,
                background: isAligned
                    ? isGoldAligned
                        ? 'radial-gradient(circle, rgba(245,158,11,0.34) 0%, rgba(245,158,11,0.12) 60%, transparent 100%)'
                        : 'radial-gradient(circle, rgba(16,185,129,0.34) 0%, rgba(16,185,129,0.12) 60%, transparent 100%)'
                    : 'transparent',
                boxShadow: isAligned ? `0 0 0 2px ${alignedColor}, 0 0 14px ${alignedColor}88` : undefined,
            }}
        >
            <div
                ref={rotatingRef}
                className="w-full h-full flex items-center justify-center will-change-transform"
            >
                <img
                    src="/assets/3d_icons/icon_qibla.png"
                    alt=""
                    aria-hidden="true"
                    className="w-full h-full object-contain pointer-events-none select-none transition-[filter] duration-300"
                    style={{
                        filter: isAligned
                            ? isGoldAligned
                                ? `drop-shadow(0 0 6px ${alignedColor}) drop-shadow(0 2px 6px rgba(0,0,0,0.28)) sepia(0.55) saturate(2.1) hue-rotate(-10deg) brightness(1.12)`
                                : `drop-shadow(0 0 7px ${alignedColor}) drop-shadow(0 2px 6px rgba(0,0,0,0.26)) sepia(0.45) saturate(2.4) hue-rotate(95deg) brightness(1.1)`
                            : 'drop-shadow(0 4px 8px rgba(0,0,0,0.2))',
                    }}
                />
            </div>
        </div>
    );
};

export default QiblaIcon;

