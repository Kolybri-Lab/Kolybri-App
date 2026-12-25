import { useTheme } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import { getTintAlpha, radius, spacing } from "@/themes/tokens";
import type { ReactNode } from "react";
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";

export type PillVariant = "neutral" | "tinted" | "outline" | "solid";
export type PillSize = "xs" | "sm" | "md";

export interface PillProps {
    children: ReactNode;
    variant?: PillVariant;
    /** Base color for tinted, outline, or solid variants. Defaults to brand.primary. */
    tone?: string;
    size?: PillSize;
    style?: StyleProp<ViewStyle>;
}

export function Pill({
    children,
    variant = "neutral",
    tone,
    size = "sm",
    style,
}: PillProps) {
    const { colors, isDark } = useTheme();
    const tint = getTintAlpha(isDark);
    const resolvedTone = tone ?? colors.brand.primary;

    const surfaceStyle: ViewStyle =
        variant === "tinted"
            ? { backgroundColor: withAlpha(resolvedTone, tint.soft) }
            : variant === "solid"
              ? { backgroundColor: resolvedTone }
              : variant === "outline"
                ? {
                      backgroundColor: colors.surface.default,
                      borderWidth: 1,
                      borderColor: tone
                          ? withAlpha(resolvedTone, tint.border)
                          : colors.border.subtle,
                  }
                : { backgroundColor: colors.surface.muted };

    return (
        <View style={[styles.base, styles[size], surfaceStyle, style]}>
            {children}
        </View>
    );
}

const styles = StyleSheet.create({
    base: {
        flexDirection: "row",
        alignItems: "center",
        borderRadius: radius.pill,
        flexShrink: 0,
    },
    xs: {
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.xxs,
        gap: spacing.xs,
    },
    sm: {
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.xs,
        gap: spacing.xs,
    },
    md: {
        paddingHorizontal: spacing.smMd,
        paddingVertical: spacing.xs,
        gap: spacing.xs,
    },
});
