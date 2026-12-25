import { useTheme } from "@/hooks/useThemeStore";
import { radius } from "@/themes/tokens";
import type { ReactNode } from "react";
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";

export type TilePosition = "solo" | "top" | "middle" | "bottom";

export interface TileCardProps {
    children: ReactNode;
    position?: TilePosition;
    style?: StyleProp<ViewStyle>;
}

const positionRadii: Record<TilePosition, ViewStyle> = {
    solo: { borderRadius: radius.card },
    top: {
        borderTopLeftRadius: radius.card,
        borderTopRightRadius: radius.card,
        borderBottomLeftRadius: radius.tile,
        borderBottomRightRadius: radius.tile,
    },
    middle: { borderRadius: radius.tile },
    bottom: {
        borderTopLeftRadius: radius.tile,
        borderTopRightRadius: radius.tile,
        borderBottomLeftRadius: radius.card,
        borderBottomRightRadius: radius.card,
    },
};

/**
 * M3E grouped/detached card surface (outer 20dp / inner 4dp).
 */
export function TileCard({
    children,
    position = "solo",
    style,
}: TileCardProps) {
    const { colors } = useTheme();

    return (
        <View
            style={[
                styles.base,
                positionRadii[position],
                { backgroundColor: colors.surface.default },
                style,
            ]}
        >
            {children}
        </View>
    );
}

const styles = StyleSheet.create({
    base: {
        overflow: "hidden",
    },
});
