import { useTheme } from "@/hooks/useThemeStore";
import { motion, radius } from "@/themes/tokens";
import { useEffect, useRef } from "react";
import { View } from "react-native";
import Animated, {
    Easing,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withDelay,
    withTiming,
} from "react-native-reanimated";

const clamp01 = (n) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);

const progressToColor = (p) => {
    "worklet";
    const x = p * 2; // 0..2
    const r = x < 1 ? 255 : Math.round((2 - x) * 255);
    const g = x < 1 ? Math.round(x * 255) : 255;
    return ((r << 24) | (g << 16) | 0xff) >>> 0;
};

export const ProgressBar = ({
    progression,
    color = "auto",
    style,
    delay = 50,
    minWidth = 8,
}) => {
    const target = clamp01(progression);
    const isAuto = color === "auto";
    const trackWidth = useSharedValue(0);
    const progress = useSharedValue(0);
    const isFirstRun = useRef(true);
    const reducedMotion = useReducedMotion();
    const { colors } = useTheme();
    useEffect(() => {
        const d = isFirstRun.current ? delay : 0;
        isFirstRun.current = false;

        if (reducedMotion) {
            progress.value = target;
            return;
        }

        progress.value = withDelay(
            d,
            withTiming(target, {
                duration: 900,
                easing: Easing.bezier(...motion.effect.enter),
            })
        );
    }, [target, delay, reducedMotion, progress]);

    const fillStyle = useAnimatedStyle(() => {
        const w = trackWidth.value;
        const p = progress.value;
        const visible =
            w > 0 ? Math.min(w, Math.max(minWidth, p * w)) : minWidth;

        if (isAuto) {
            return {
                width: visible,
                backgroundColor: progressToColor(p),
            };
        }
        return {
            width: visible,
        };
    });

    return (
        <View
            onLayout={(e) => {
                trackWidth.value = e.nativeEvent.layout.width;
            }}
            style={[
                {
                    height: 20,
                    borderRadius: radius.pill,
                    overflow: "hidden",
                    backgroundColor: colors.surface.default,
                },
                style,
            ]}
        >
            <Animated.View
                style={[
                    {
                        width: minWidth,
                        height: "100%",
                        borderRadius: radius.pill,
                        ...(isAuto ? null : { backgroundColor: color }),
                    },
                    fillStyle,
                ]}
            />
        </View>
    );
};

