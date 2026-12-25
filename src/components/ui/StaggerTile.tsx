import { motion } from "@/themes/tokens";
import { memo, type ReactNode, useEffect } from "react";
import Animated, {
    Easing,
    Extrapolation,
    interpolate,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withDelay,
    withTiming,
} from "react-native-reanimated";

const ENTER_EASING = Easing.bezier(...motion.effect.enter);
const EXIT_EASING = Easing.bezier(...motion.effect.exit);

export interface StaggerTileProps {
    index: number;
    isVisible: boolean;
    initiallyVisible?: boolean;
    children: ReactNode;
}

/**
 * Fast UI-thread staggered entrance/exit wrapper for detached grouped tiles.
 * Respects the OS Reduced Motion accessibility setting.
 */
export const StaggerTile = memo(function StaggerTile({
    index,
    isVisible,
    initiallyVisible = false,
    children,
}: StaggerTileProps) {
    const reducedMotion = useReducedMotion();
    const progress = useSharedValue(initiallyVisible ? 1 : 0);

    useEffect(() => {
        if (reducedMotion) {
            progress.value = isVisible ? 1 : 0;
            return;
        }
        if (isVisible) {
            const delay =
                motion.stagger.offsetMs +
                Math.min(index, motion.stagger.maxItems) *
                    motion.stagger.stepMs;
            progress.value = withDelay(
                delay,
                withTiming(1, {
                    duration: motion.stagger.enterMs,
                    easing: ENTER_EASING,
                })
            );
        } else {
            progress.value = withTiming(0, {
                duration: motion.stagger.exitMs,
                easing: EXIT_EASING,
            });
        }
    }, [isVisible, index, progress, reducedMotion]);

    const animatedStyle = useAnimatedStyle(() => ({
        opacity: progress.value,
        transform: reducedMotion
            ? []
            : [
                  {
                      translateY: interpolate(
                          progress.value,
                          [0, 1],
                          [10, 0],
                          Extrapolation.CLAMP
                      ),
                  },
                  {
                      scale: interpolate(
                          progress.value,
                          [0, 1],
                          [0.975, 1],
                          Extrapolation.CLAMP
                      ),
                  },
              ],
    }));

    return <Animated.View style={animatedStyle}>{children}</Animated.View>;
});
