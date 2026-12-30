import { useTheme } from "@/hooks/useThemeStore";
import { radius } from "@/themes/tokens";
import { useEffect } from "react";
import { type DimensionValue, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
    Easing,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withRepeat,
    withTiming,
} from "react-native-reanimated";

export interface SkeletonProps {
    width?: DimensionValue;
    height: number;
    borderRadius?: number;
    style?: StyleProp<ViewStyle>;
}

/**
 * Subtle loading placeholder respecting OS Reduced Motion setting.
 */
export function Skeleton({
    width = "100%",
    height,
    borderRadius = radius.card,
    style,
}: SkeletonProps) {
    const { colors } = useTheme();
    const reducedMotion = useReducedMotion();
    const opacity = useSharedValue(0.65);

    useEffect(() => {
        if (reducedMotion) {
            opacity.value = 0.65;
            return;
        }
        opacity.value = withRepeat(
            withTiming(0.95, {
                duration: 800,
                easing: Easing.inOut(Easing.ease),
            }),
            -1,
            true
        );
    }, [opacity, reducedMotion]);

    const animStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

    return (
        <Animated.View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[
                {
                    width,
                    height,
                    borderRadius,
                    backgroundColor: colors.surface.muted,
                },
                animStyle,
                style,
            ]}
        />
    );
}
