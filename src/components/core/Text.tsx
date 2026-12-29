import { useTheme } from "@/hooks/useThemeStore";
import { useTextScale } from "@/themes/responsive";
import {
    FontFamily,
    FontWeight,
    TypographyPreset,
    TypographyToken,
    legacyTypography,
    resolveFontFamily,
    typography,
} from "@/themes/tokens";
import { useMemo } from "react";
import {
    Text as RNText,
    StyleProp,
    StyleSheet,
    TextProps as RNTextProps,
    TextStyle,
} from "react-native";

const BALOO_MIN_LINE_HEIGHT_RATIO = 1.248;
const LUCIOLE_MIN_LINE_HEIGHT_RATIO = 1.35;
const UPPERCASE_TRACKING = 0.6;

function resolvePresetToken(preset: TypographyPreset): TypographyToken {
    if (preset in typography) {
        return typography[preset as keyof typeof typography];
    }
    if (preset in legacyTypography) {
        return legacyTypography[preset as keyof typeof legacyTypography];
    }
    return typography["body.md"];
}

export interface TextProps extends Omit<RNTextProps, "style"> {
    preset?: TypographyPreset;
    family?: FontFamily;
    weight?: FontWeight;
    /** Material 3 Expressive emphasized variant (shifts weight to emphasizedWeight). */
    emphasized?: boolean;
    /** Applies uppercase transform (adds +0.6 eyebrow tracking on small presets ≤ 12px). */
    uppercase?: boolean;
    size?: number;
    color?: string;
    align?: TextStyle["textAlign"];
    decoration?: TextStyle["textDecorationLine"];
    oneLine?: boolean;
    style?: StyleProp<TextStyle>;
}

export default function Text({
    preset = "body.md",
    family = "baloo",
    weight,
    emphasized = false,
    uppercase = false,
    size,
    color: colorProp,
    align,
    decoration,
    oneLine,
    style: styleProp,
    children,
    ...props
}: TextProps) {
    const { colors } = useTheme();
    const textScale = useTextScale();
    const presetDef = resolvePresetToken(preset);

    const computedStyle = useMemo<StyleProp<TextStyle>>(() => {
        const flattenedStyle = styleProp ? StyleSheet.flatten(styleProp) : undefined;
        const effectiveWeight =
            weight ?? (emphasized ? presetDef.emphasizedWeight : presetDef.weight);
        const resolvedFontFamily = resolveFontFamily(family, effectiveWeight);
        const defaultColor =
            colors.text[presetDef.defaultColor] ?? colors.text.primary;

        const hasExplicitSize =
            size !== undefined || flattenedStyle?.fontSize !== undefined;
        const scaledPresetSize = Math.round(presetDef.fontSize * textScale);
        const effectiveSize = hasExplicitSize
            ? (size ?? flattenedStyle?.fontSize ?? presetDef.fontSize)
            : scaledPresetSize;
        const baseRatio = presetDef.lineHeight / presetDef.fontSize;

        let computedLineHeight: number | undefined = presetDef.lineHeight;
        const hasExplicitLineHeight = flattenedStyle?.lineHeight !== undefined;
        if (!hasExplicitLineHeight) {
            if (family === "luciole") {
                computedLineHeight = Math.max(
                    Math.round(effectiveSize * baseRatio),
                    Math.ceil(effectiveSize * LUCIOLE_MIN_LINE_HEIGHT_RATIO)
                );
            } else if (effectiveSize !== presetDef.fontSize) {
                computedLineHeight = Math.max(
                    Math.round(effectiveSize * baseRatio),
                    Math.ceil(effectiveSize * BALOO_MIN_LINE_HEIGHT_RATIO)
                );
            }
        }

        const hasExplicitTracking = flattenedStyle?.letterSpacing !== undefined;
        const resolvedTracking =
            uppercase && presetDef.fontSize <= 12
                ? UPPERCASE_TRACKING
                : presetDef.letterSpacing;

        const baseStyle: TextStyle = {
            fontFamily: resolvedFontFamily,
            fontSize: scaledPresetSize,
            lineHeight: computedLineHeight,
            ...(resolvedTracking !== undefined && {
                letterSpacing: resolvedTracking,
            }),
            color: defaultColor,
            includeFontPadding: false,
            ...(uppercase && { textTransform: "uppercase" }),
        };

        const overrideStyle: TextStyle = {
            includeFontPadding: false,
            ...(!hasExplicitLineHeight && { lineHeight: computedLineHeight }),
            ...(!hasExplicitTracking &&
                resolvedTracking !== undefined && {
                    letterSpacing: resolvedTracking,
                }),
            ...(colorProp !== undefined && { color: colorProp }),
            ...(size !== undefined && { fontSize: size }),
            ...((weight !== undefined || emphasized || family !== "baloo") && {
                fontFamily: resolvedFontFamily,
            }),
            ...(align !== undefined && { textAlign: align }),
            ...(decoration !== undefined && { textDecorationLine: decoration }),
            ...(uppercase && { textTransform: "uppercase" }),
        };

        return styleProp
            ? [baseStyle, styleProp, overrideStyle]
            : [baseStyle, overrideStyle];
    }, [
        presetDef,
        textScale,
        family,
        weight,
        emphasized,
        uppercase,
        size,
        colorProp,
        align,
        decoration,
        styleProp,
        colors.text,
    ]);

    return (
        <RNText
            {...props}
            maxFontSizeMultiplier={
                props.maxFontSizeMultiplier ?? presetDef.maxFontScale
            }
            style={computedStyle}
            numberOfLines={oneLine ? 1 : props.numberOfLines}
            ellipsizeMode={oneLine ? "tail" : props.ellipsizeMode}
        >
            {children}
        </RNText>
    );
}
