import type { Theme } from "@/types";

// Strict 4dp spatial grid (+ xxs: 2 optical micro-grid for tight title+meta pairs & pills).
export const spacing = {
    xxs: 2,
    xs: 4,
    sm: 8,
    smMd: 12,
    md: 16,
    mdLg: 20,
    lg: 24,
    xl: 32,
    xxl: 48,
    // Layout rhythm
    screenX: 20,
    tileGap: 4,
    cardGap: 8,
    sectionGap: 20,
    heroGap: 24,
} as const;

// Official Material 3 Expressive corner radius scale (4dp grid).
// `lg` stays at 24 to avoid changing existing unmigrated screens; new M3E modals use `modal: 28`.
export const radius = {
    tile: 4, // XS — inner/detached grouped tiles, micro tags
    sm: 8, // S — compact chips, concentric icon wraps, attachments
    input: 12, // M — inputs, buttons
    md: 16, // L — compact secondary containers
    card: 16, // L (M3E) — main cards, Hero cards, council bar (matches 16dp cardPadH)
    lg: 24, // legacy compatibility for unmigrated screens
    modal: 28, // XL (M3E official) — modals & sheets
    pill: 999, // full pill / circular buttons
} as const;

// Standardized icon sizes (4dp grid).
export const iconSize = {
    xs: 12,
    sm: 16,
    md: 20,
    lg: 24,
} as const;

// Accessibility touch target sizes (HIG 44pt / Material 48dp).
export const touchTarget = {
    min: 44,
    comfortable: 48,
} as const;

// Semantic surface tint / alpha tokens (replaces ad-hoc withAlpha magic numbers).
export const getTintAlpha = (isDark: boolean) => ({
    stateLayer: isDark ? 0.1 : 0.06, // M3E pressed state layer (onSurface / onPrimary)
    soft: isDark ? 0.18 : 0.12, // badges, pills, soft icon wraps
    medium: isDark ? 0.24 : 0.16, // active / emphasized tinted rows & cards
    border: isDark ? 0.4 : 0.28, // tinted borders, dashed CTAs
    track: 0.16, // range bar neutral track
    band: isDark ? 0.36 : 0.28, // range bar class spread band
});

// M3E pressed state layer tinted slightly with the app's seed hue (213°)
// so it stays distinct from `background.app` while feeling cooler than pure gray.
export const getStateLayerColor = (isDark: boolean): string =>
    isDark ? "hsla(213, 45%, 88%, 0.11)" : "hsla(213, 40%, 26%, 0.07)";

// Material 3 Expressive motion tokens: spatial springs (size/position) & effect curves (opacity/color).
export const motion = {
    duration: {
        fast: 120,
        normal: 220,
        slow: 320,
    },
    accordion: {
        expandMs: 320,
        collapseMs: 230,
        resizeMs: 220,
    },
    stagger: {
        offsetMs: 24,
        stepMs: 28,
        maxItems: 10,
        enterMs: 190,
        exitMs: 130,
    },
    spring: {
        spatialFast: { damping: 32, stiffness: 650 },
        spatial: { damping: 28, stiffness: 520 },
        spatialSettle: { damping: 30, stiffness: 480 },
    },
    effect: {
        enter: [0.2, 0, 0, 1] as const,
        exit: [0.4, 0, 1, 1] as const,
    },
} as const;

// Sur Android, `fontWeight` est ignoré (ou provoque un fallback système) avec une police
// personnalisée : chaque graisse correspond à un fichier .ttf distinct enregistré dans assets/fonts/fonts.ts.
export const FONT_FAMILIES = {
    baloo: {
        regular: "Regular",
        medium: "Medium",
        semibold: "SemiBold",
        bold: "Bold",
        extrabold: "ExtraBold",
    },
    petrona: {
        regular: "Petrona-Regular",
        medium: "Petrona-Medium",
        semibold: "Petrona-SemiBold",
        bold: "Petrona-Bold",
        extrabold: "Petrona-ExtraBold",
    },
    luciole: {
        regular: "Luciole-Regular",
        medium: "Luciole-Regular",
        semibold: "Luciole-Regular",
        bold: "Luciole-Regular",
        extrabold: "Luciole-Regular",
    },
} as const;

export type FontFamily = keyof typeof FONT_FAMILIES;
export type FontWeight = keyof typeof FONT_FAMILIES.baloo;
export type TextColorRole = keyof Theme["colors"]["text"];

export function resolveFontFamily(
    family: FontFamily = "baloo",
    weight: FontWeight = "medium"
): string {
    const weights = FONT_FAMILIES[family] ?? FONT_FAMILIES.baloo;
    return weights[weight] ?? weights.medium;
}

// Ombres : le noir est le même dans les deux thèmes, seule l'intensité change.
export const getShadow = (isDark: boolean) => ({
    color: "hsl(0, 0%, 0%)",
    opacity: isDark ? 0.3 : 0.14,
});

export type TypographyToken = {
    readonly fontSize: number;
    readonly lineHeight: number;
    readonly weight: FontWeight;
    readonly emphasizedWeight: FontWeight;
    readonly letterSpacing?: number;
    readonly defaultColor: TextColorRole;
    readonly maxFontScale?: number;
};

/**
 * Official Material 3 Expressive type scale (15 styles: 5 roles × 3 sizes).
 * Micro-calibrations for Baloo 2:
 * 1. Slightly tighter lineHeight (~1.25–1.35× vs Roboto's 1.5×) to match visual density.
 * 2. Softened tracking because Baloo 2 is a wider, rounded display typeface.
 * 3. `body.*` stays at `medium` (no forced tracking) so unmigrated screens stay visually identical.
 */
export const typography = {
    "display.lg": {
        fontSize: 57,
        lineHeight: 64,
        weight: "regular",
        emphasizedWeight: "bold",
        letterSpacing: -0.25,
        defaultColor: "primary",
        maxFontScale: 1.2,
    },
    "display.md": {
        fontSize: 45,
        lineHeight: 52,
        weight: "regular",
        emphasizedWeight: "bold",
        letterSpacing: 0,
        defaultColor: "primary",
        maxFontScale: 1.2,
    },
    "display.sm": {
        fontSize: 36,
        lineHeight: 44,
        weight: "regular",
        emphasizedWeight: "bold",
        letterSpacing: 0,
        defaultColor: "primary",
        maxFontScale: 1.2,
    },

    "headline.lg": {
        fontSize: 32,
        lineHeight: 40,
        weight: "regular",
        emphasizedWeight: "bold",
        letterSpacing: 0,
        defaultColor: "primary",
        maxFontScale: 1.2,
    },
    "headline.md": {
        fontSize: 28,
        lineHeight: 35,
        weight: "regular",
        emphasizedWeight: "bold",
        letterSpacing: 0,
        defaultColor: "primary",
        maxFontScale: 1.3,
    },
    "headline.sm": {
        fontSize: 24,
        lineHeight: 30,
        weight: "regular",
        emphasizedWeight: "bold",
        letterSpacing: 0,
        defaultColor: "primary",
        maxFontScale: 1.3,
    },

    "title.lg": {
        fontSize: 22,
        lineHeight: 28,
        weight: "regular",
        emphasizedWeight: "bold",
        letterSpacing: 0,
        defaultColor: "primary",
        maxFontScale: 1.3,
    },
    "title.md": {
        fontSize: 16,
        lineHeight: 21,
        weight: "medium",
        emphasizedWeight: "bold",
        letterSpacing: 0.1,
        defaultColor: "primary",
        maxFontScale: 1.3,
    },
    "title.sm": {
        fontSize: 14,
        lineHeight: 18,
        weight: "medium",
        emphasizedWeight: "bold",
        letterSpacing: 0.05,
        defaultColor: "primary",
        maxFontScale: 1.3,
    },

    "body.lg": {
        fontSize: 16,
        lineHeight: 22,
        weight: "medium",
        emphasizedWeight: "semibold",
        defaultColor: "primary",
    },
    "body.md": {
        fontSize: 14,
        lineHeight: 20,
        weight: "medium",
        emphasizedWeight: "semibold",
        defaultColor: "primary",
    },
    "body.sm": {
        fontSize: 12,
        lineHeight: 16,
        weight: "medium",
        emphasizedWeight: "semibold",
        defaultColor: "primary",
    },

    "label.lg": {
        fontSize: 14,
        lineHeight: 18,
        weight: "medium",
        emphasizedWeight: "bold",
        letterSpacing: 0.05,
        defaultColor: "primary",
        maxFontScale: 1.3,
    },
    "label.md": {
        fontSize: 12,
        lineHeight: 16,
        weight: "medium",
        emphasizedWeight: "bold",
        letterSpacing: 0.15,
        defaultColor: "primary",
        maxFontScale: 1.25,
    },
    "label.sm": {
        fontSize: 11,
        lineHeight: 14,
        weight: "medium",
        emphasizedWeight: "bold",
        letterSpacing: 0.2,
        defaultColor: "primary",
        maxFontScale: 1.25,
    },
} as const satisfies Record<string, TypographyToken>;

export type M3TypographyPreset = keyof typeof typography;

// @deprecated Exact original definitions kept verbatim so unmigrated screens
// (Timetable, Homeworks, Home, Messaging, Settings) do not change by a single pixel.
// Remove once all screens are migrated to the 15 official M3E presets.
export const legacyTypography = {
    "heading.hero": {
        fontSize: 32,
        lineHeight: 40,
        weight: "bold",
        emphasizedWeight: "bold",
        defaultColor: "primary",
    },
    "heading.page": {
        fontSize: 24,
        lineHeight: 30,
        weight: "bold",
        emphasizedWeight: "bold",
        defaultColor: "primary",
    },
    "heading.section": {
        fontSize: 20,
        lineHeight: 26,
        weight: "semibold",
        emphasizedWeight: "bold",
        defaultColor: "primary",
    },

    "cardTitle.lg": {
        fontSize: 18,
        lineHeight: 24,
        weight: "bold",
        emphasizedWeight: "bold",
        defaultColor: "primary",
    },
    "cardTitle.md": {
        fontSize: 16,
        lineHeight: 22,
        weight: "semibold",
        emphasizedWeight: "bold",
        defaultColor: "primary",
    },
    "cardTitle.sm": {
        fontSize: 14,
        lineHeight: 18,
        weight: "bold",
        emphasizedWeight: "bold",
        defaultColor: "primary",
    },

    "metric.xl": {
        fontSize: 32,
        lineHeight: 40,
        weight: "bold",
        emphasizedWeight: "bold",
        defaultColor: "primary",
    },
    "metric.lg": {
        fontSize: 26,
        lineHeight: 33,
        weight: "bold",
        emphasizedWeight: "bold",
        defaultColor: "primary",
    },
    "metric.md": {
        fontSize: 22,
        lineHeight: 28,
        weight: "bold",
        emphasizedWeight: "bold",
        defaultColor: "primary",
    },
    "metric.sm": {
        fontSize: 16,
        lineHeight: 22,
        weight: "semibold",
        emphasizedWeight: "bold",
        defaultColor: "primary",
    },
    "metric.xs": {
        fontSize: 14,
        lineHeight: 18,
        weight: "medium",
        emphasizedWeight: "bold",
        defaultColor: "primary",
    },

    "control.lg": {
        fontSize: 20,
        lineHeight: 26,
        weight: "semibold",
        emphasizedWeight: "bold",
        defaultColor: "primary",
    },
    "control.md": {
        fontSize: 16,
        lineHeight: 22,
        weight: "semibold",
        emphasizedWeight: "bold",
        defaultColor: "primary",
    },
    "control.sm": {
        fontSize: 14,
        lineHeight: 18,
        weight: "semibold",
        emphasizedWeight: "bold",
        defaultColor: "primary",
    },
    "control.xs": {
        fontSize: 12,
        lineHeight: 16,
        weight: "medium",
        emphasizedWeight: "semibold",
        defaultColor: "primary",
    },

    "badge.md": {
        fontSize: 14,
        lineHeight: 18,
        weight: "semibold",
        emphasizedWeight: "bold",
        defaultColor: "primary",
    },
    "badge.sm": {
        fontSize: 12,
        lineHeight: 16,
        weight: "semibold",
        emphasizedWeight: "bold",
        defaultColor: "primary",
    },

    "meta.md": {
        fontSize: 14,
        lineHeight: 18,
        weight: "medium",
        emphasizedWeight: "semibold",
        defaultColor: "primary",
    },
    "meta.sm": {
        fontSize: 12,
        lineHeight: 16,
        weight: "medium",
        emphasizedWeight: "semibold",
        defaultColor: "primary",
    },
    "meta.xs": {
        fontSize: 11,
        lineHeight: 14,
        weight: "medium",
        emphasizedWeight: "semibold",
        defaultColor: "primary",
    },

    // Previously fell back to body.md
    label2: {
        fontSize: 14,
        lineHeight: 20,
        weight: "medium",
        emphasizedWeight: "semibold",
        defaultColor: "primary",
    },
    caption: {
        fontSize: 14,
        lineHeight: 20,
        weight: "medium",
        emphasizedWeight: "semibold",
        defaultColor: "primary",
    },
} as const satisfies Record<string, TypographyToken>;

export type LegacyTypographyPreset = keyof typeof legacyTypography;
export type TypographyPreset = M3TypographyPreset | LegacyTypographyPreset;

