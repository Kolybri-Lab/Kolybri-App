import { useTheme } from "@/hooks/useThemeStore";
import { useResponsive } from "@/themes/responsive";
import { radius } from "@/themes/tokens";
import type { ReactNode } from "react";
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";

export interface AppModalCardProps {
    children: ReactNode;
    style?: StyleProp<ViewStyle>;
}

/**
 * Shared centered modal surface (M3E XL 28dp radius, responsive maxWidth).
 */
export function AppModalCard({ children, style }: AppModalCardProps) {
    const { colors, isDark } = useTheme();
    const { modalMaxW } = useResponsive();

    return (
        <View
            style={[
                styles.card,
                {
                    maxWidth: modalMaxW,
                    backgroundColor: colors.surface.default,
                    borderColor: colors.border.subtle,
                    boxShadow: [
                        {
                            offsetX: 0,
                            offsetY: 8,
                            blurRadius: 24,
                            spreadDistance: 0,
                            color: `hsla(0, 0%, 0%, ${isDark ? 0.45 : 0.16})`,
                        },
                    ],
                },
                style,
            ]}
        >
            {children}
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        width: "100%",
        maxHeight: "88%",
        borderRadius: radius.modal,
        borderWidth: 1,
        overflow: "hidden",
    },
});
