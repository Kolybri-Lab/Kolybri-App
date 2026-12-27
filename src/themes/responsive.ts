import { useMemo } from "react";
import { useWindowDimensions } from "react-native";
import { create } from "zustand";
import { spacing } from "./tokens";

export const BASE_WIDTH = 360;
const MIN_SCALE = 0.9;
const MAX_SCALE = 1.08;
const TEXT_MAX_SCALE = 1.12;
const COMPACT_WIDTH_THRESHOLD = 345;
const LARGE_WIDTH_THRESHOLD = 412;
const TABLET_WIDTH_THRESHOLD = 600;
export const CONTENT_MAX_WIDTH = 680;

export type ResponsiveTier = "compact" | "standard" | "large" | "tablet";

export interface DevViewportPreset {
    id: string;
    label: string;
    width: number | null;
}

export const DEV_VIEWPORT_PRESETS: readonly DevViewportPreset[] = [
    { id: "auto", label: "Auto (réel)", width: null },
    { id: "compact", label: "Compact 320dp", width: 320 },
    { id: "standard", label: "Standard 360dp", width: 360 },
    { id: "iphone", label: "iPhone 390dp", width: 390 },
    { id: "large", label: "Large 412dp", width: 412 },
    { id: "tablet", label: "Tablette 768dp", width: 768 },
] as const;

interface DevViewportState {
    presetIndex: number;
    cycle: () => DevViewportPreset;
    getCurrent: () => DevViewportPreset;
}

export const useDevViewportStore = create<DevViewportState>((set, get) => ({
    presetIndex: 0,
    cycle: () => {
        const nextIndex = (get().presetIndex + 1) % DEV_VIEWPORT_PRESETS.length;
        set({ presetIndex: nextIndex });
        return DEV_VIEWPORT_PRESETS[nextIndex];
    },
    getCurrent: () => DEV_VIEWPORT_PRESETS[get().presetIndex],
}));

export function getWidthScale(width: number): number {
    return Math.min(MAX_SCALE, Math.max(MIN_SCALE, width / BASE_WIDTH));
}

/**
 * Text scaling factor across screen widths:
 * - Never shrinks below BASE_WIDTH (360dp) to preserve legibility on compact phones.
 * - Gently grows on wider phones/tablets (up to 1.12×) so typography keeps pace with larger cards/paddings.
 */
export function getTextWidthScale(width: number): number {
    if (width <= BASE_WIDTH) return 1;
    return Math.min(
        TEXT_MAX_SCALE,
        1 + ((width - BASE_WIDTH) / BASE_WIDTH) * 0.5
    );
}

export function useTextScale(): number {
    const window = useWindowDimensions();
    const devPresetIndex = useDevViewportStore((s) => s.presetIndex);
    const devWidth = __DEV__
        ? DEV_VIEWPORT_PRESETS[devPresetIndex]?.width ?? null
        : null;
    const width = devWidth ?? window.width;
    return useMemo(() => getTextWidthScale(width), [width]);
}

export function moderateScale(
    size: number,
    width: number,
    factor = 0.35
): number {
    const scaled = size * getWidthScale(width);
    return Math.round(size + (scaled - size) * factor);
}

export function useResponsive() {
    const window = useWindowDimensions();
    const devPresetIndex = useDevViewportStore((s) => s.presetIndex);
    const devWidth = __DEV__
        ? DEV_VIEWPORT_PRESETS[devPresetIndex]?.width ?? null
        : null;

    const width = devWidth ?? window.width;
    const height = window.height;
    const fontScale = window.fontScale;

    return useMemo(() => {
        const scale = getWidthScale(width);
        const isCompact = width < COMPACT_WIDTH_THRESHOLD;
        const isTablet = width >= TABLET_WIDTH_THRESHOLD;
        const isLarge = width >= LARGE_WIDTH_THRESHOLD && !isTablet;
        const tier: ResponsiveTier = isCompact
            ? "compact"
            : isTablet
              ? "tablet"
              : isLarge
                ? "large"
                : "standard";

        const screenX = isCompact
            ? spacing.md
            : isLarge || isTablet
              ? spacing.lg
              : spacing.screenX;
        const cardPadH = isCompact
            ? spacing.smMd
            : isTablet
              ? spacing.mdLg
              : spacing.md;
        const cardPadV = isLarge || isTablet ? spacing.md : spacing.smMd;
        const heroCardMinH = isCompact
            ? 52
            : isTablet
              ? 64
              : isLarge
                ? 60
                : 56;
        const avgChipMinW = isCompact
            ? 56
            : isTablet
              ? 72
              : isLarge
                ? 68
                : 64;
        const headerBtnSize = isLarge || isTablet ? 44 : 40;
        const columns = isTablet ? 8 : 4;
        const gutter = isCompact ? spacing.smMd : spacing.md;
        const contentMaxWidth = isTablet ? CONTENT_MAX_WIDTH : undefined;
        const modalMaxW = Math.min(
            Math.max(260, window.width - screenX * 2),
            isTablet ? 480 : isLarge ? 400 : 360
        );
        const ms = (size: number, factor = 0.35) =>
            moderateScale(size, width, factor);

        return {
            width,
            realWidth: window.width,
            isSimulatedWidth: devWidth !== null,
            height,
            fontScale,
            scale,
            tier,
            isCompact,
            isLarge,
            isTablet,
            screenX,
            cardPadH,
            cardPadV,
            heroCardMinH,
            avgChipMinW,
            headerBtnSize,
            columns,
            gutter,
            contentMaxWidth,
            modalMaxW,
            ms,
        };
    }, [width, window.width, height, fontScale, devWidth]);
}
