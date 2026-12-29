import { ExpressivePressable } from "@/components/ui";
import { useTheme } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import { getTintAlpha, motion, radius, spacing } from "@/themes/tokens";
import { useEffect } from "react";
import Animated, {
    Easing,
    interpolateColor,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withTiming,
} from "react-native-reanimated";

export default function Switch({ value, onValueChange, activeColor }) {
    const transitionProgress = useSharedValue(value ? 1 : 0);
    const { colors, isDark } = useTheme();
    const tint = getTintAlpha(isDark);
    const reducedMotion = useReducedMotion();

    useEffect(() => {
        const target = value ? 1 : 0;
        transitionProgress.value = reducedMotion
            ? target
            : withTiming(target, {
                  duration: motion.duration.normal,
                  easing: Easing.inOut(Easing.quad),
              });
    }, [value, reducedMotion, transitionProgress]);

    const trackColorInactive = withAlpha(colors.text.primary, tint.medium);
    const trackColorActive = activeColor ?? colors.brand.primary;

    const trackStyle = useAnimatedStyle(() => ({
        backgroundColor: interpolateColor(
            transitionProgress.value,
            [0, 1],
            [trackColorInactive, trackColorActive]
        ),
    }));

    const thumbStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: transitionProgress.value * 20 }],
    }));

    return (
        <ExpressivePressable
            variant="chip"
            haptic="selection"
            radiusMorph={false}
            hitSlop={spacing.sm}
            accessibilityRole="switch"
            accessibilityState={{ checked: value }}
            onPress={() => onValueChange(!value)}
            style={{ borderRadius: radius.pill }}
        >
            <Animated.View
                style={[
                    {
                        width: 48,
                        height: 28,
                        borderRadius: radius.pill,
                        padding: 3,
                        justifyContent: "center",
                    },
                    trackStyle,
                ]}
            >
                <Animated.View
                    style={[
                        {
                            width: 22,
                            height: 22,
                            borderRadius: radius.pill,
                            backgroundColor: colors.text.onBrand,
                        },
                        thumbStyle,
                    ]}
                />
            </Animated.View>
        </ExpressivePressable>
    );
}
