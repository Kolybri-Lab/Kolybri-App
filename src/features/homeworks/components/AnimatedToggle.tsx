import { ExpressivePressable } from "@/components/ui";
import { useSettingsStore } from "@/hooks/useSettingsStore";
import { useTheme } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import { getTintAlpha, motion, spacing } from "@/themes/tokens";
import { useEffect, useRef } from "react";
import { type StyleProp, StyleSheet, type ViewStyle } from "react-native";
import Animated, {
    cancelAnimation,
    Easing,
    interpolate,
    interpolateColor,
    useAnimatedProps,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withDelay,
    withRepeat,
    withSequence,
    withSpring,
    withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";

const AnimatedPath = Animated.createAnimatedComponent(Path);

const ICON_VIEWBOX = 24;
const BORDER_WIDTH = 2;
const CHECK_LENGTH = 15;
const CROSS_LENGTH = 12;
const SPIN_DURATION_MS = 760;

type ToggleVisualState = "idle" | "loading" | "done" | "error";

export interface AnimatedToggleProps {
    isDone?: "done" | "todo" | boolean;
    loadingState?: "idle" | "loading" | "error";
    onToggle?: () => void;
    onPress?: () => void;
    size?: number;
    disabled?: boolean;
    style?: StyleProp<ViewStyle>;
}

function resolveVisualState(
    isCompleted: boolean,
    loadingState: "idle" | "loading" | "error"
): ToggleVisualState {
    if (loadingState === "loading") return "loading";
    if (loadingState === "error") return "error";
    return isCompleted ? "done" : "idle";
}

export default function AnimatedToggle({
    isDone = "todo",
    loadingState = "idle",
    onToggle,
    onPress,
    size = 40,
    disabled = false,
    style,
}: AnimatedToggleProps) {
    const { colors, isDark } = useTheme();
    const tint = getTintAlpha(isDark);
    const reducedMotion = useReducedMotion();
    const playAnimations = useSettingsStore(
        (state) => state.interactions.playAnimations
    );
    const instant = reducedMotion || !playAnimations;

    const isCompleted = isDone === "done" || isDone === true;
    const isLoading = loadingState === "loading";
    const visualState = resolveVisualState(isCompleted, loadingState);
    const prevStateRef = useRef<ToggleVisualState>(visualState);

    const boxSize = Math.round(size * 0.72);
    const squircleRadius = boxSize * 0.31;
    const circleRadius = boxSize / 2;
    const spinnerRadius = circleRadius - BORDER_WIDTH / 2;
    const spinnerCircumference = 2 * Math.PI * spinnerRadius;
    const spinnerDash = spinnerCircumference * 0.3;
    const spinnerGap = spinnerCircumference - spinnerDash;

    const fillProgress = useSharedValue(
        visualState === "done" || visualState === "error" ? 1 : 0
    );
    const errorTone = useSharedValue(visualState === "error" ? 1 : 0);
    const loadingProgress = useSharedValue(visualState === "loading" ? 1 : 0);
    const checkProgress = useSharedValue(visualState === "done" ? 1 : 0);
    const crossProgress = useSharedValue(visualState === "error" ? 1 : 0);
    const spinAngle = useSharedValue(0);
    const popScale = useSharedValue(1);
    const shakeX = useSharedValue(0);

    const idleFill = withAlpha(colors.text.primary, tint.medium);
    const transparent = "rgba(0, 0, 0, 0)";
    const loadingTrack = withAlpha(colors.text.secondary, isDark ? 0.28 : 0.2);

    useEffect(() => {
        const prevState = prevStateRef.current;
        prevStateRef.current = visualState;

        if (instant) {
            cancelAnimation(spinAngle);
            cancelAnimation(popScale);
            cancelAnimation(shakeX);
            fillProgress.value =
                visualState === "done" || visualState === "error" ? 1 : 0;
            if (visualState === "error") errorTone.value = 1;
            else if (visualState === "done") errorTone.value = 0;
            loadingProgress.value = visualState === "loading" ? 1 : 0;
            checkProgress.value = visualState === "done" ? 1 : 0;
            crossProgress.value = visualState === "error" ? 1 : 0;
            popScale.value = 1;
            shakeX.value = 0;
            return;
        }

        if (visualState === "loading") {
            fillProgress.value = withTiming(0, {
                duration: 190,
                easing: Easing.out(Easing.quad),
            });
            checkProgress.value = withTiming(0, { duration: 130 });
            crossProgress.value = withTiming(0, { duration: 130 });
            loadingProgress.value = withSpring(1, motion.spring.spatial);
            const start = spinAngle.value % 360;
            spinAngle.value = start;
            spinAngle.value = withRepeat(
                withTiming(start + 360, {
                    duration: SPIN_DURATION_MS,
                    easing: Easing.linear,
                }),
                -1,
                false
            );
            return;
        }

        // Morph back from circle to squircle and fade spinner out while still rotating.
        loadingProgress.value = withSpring(0, motion.spring.spatial, (finished) => {
            if (finished) cancelAnimation(spinAngle);
        });

        if (visualState === "done") {
            if (fillProgress.value < 0.05) {
                errorTone.value = 0;
            } else {
                errorTone.value = withTiming(0, { duration: 220 });
            }
            fillProgress.value = withTiming(1, {
                duration: 210,
                easing: Easing.out(Easing.quad),
            });
            crossProgress.value = withTiming(0, { duration: 120 });
            checkProgress.value = withDelay(
                45,
                withTiming(1, {
                    duration: 280,
                    easing: Easing.bezier(0.22, 1, 0.36, 1),
                })
            );
            if (prevState !== "done") {
                popScale.value = withSequence(
                    withTiming(1.08, {
                        duration: 120,
                        easing: Easing.out(Easing.quad),
                    }),
                    withSpring(1, motion.spring.spatial)
                );
            }
        } else if (visualState === "error") {
            if (fillProgress.value < 0.05) {
                errorTone.value = 1;
            } else {
                errorTone.value = withTiming(1, { duration: 220 });
            }
            fillProgress.value = withTiming(1, {
                duration: 210,
                easing: Easing.out(Easing.quad),
            });
            checkProgress.value = withTiming(0, { duration: 120 });
            crossProgress.value = withDelay(
                40,
                withTiming(1, {
                    duration: 240,
                    easing: Easing.bezier(0.22, 1, 0.36, 1),
                })
            );
            if (prevState !== "error") {
                shakeX.value = withSequence(
                    withTiming(-3, { duration: 55 }),
                    withTiming(3, { duration: 70 }),
                    withTiming(-2, { duration: 65 }),
                    withTiming(2, { duration: 60 }),
                    withTiming(0, { duration: 55 })
                );
            }
        } else {
            // Keep errorTone as-is while fading out to avoid a green/red flash.
            fillProgress.value = withTiming(0, {
                duration: 200,
                easing: Easing.out(Easing.quad),
            });
            checkProgress.value = withTiming(0, { duration: 150 });
            crossProgress.value = withTiming(0, { duration: 150 });
        }
    }, [
        visualState,
        instant,
        fillProgress,
        errorTone,
        loadingProgress,
        checkProgress,
        crossProgress,
        spinAngle,
        popScale,
        shakeX,
    ]);

    useEffect(() => {
        return () => {
            cancelAnimation(spinAngle);
        };
    }, [spinAngle]);

    const containerStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: shakeX.value }, { scale: popScale.value }],
    }));

    const boxStyle = useAnimatedStyle(() => {
        const clampedLoad = Math.min(1, Math.max(0, loadingProgress.value));
        const clampedFill = Math.min(1, Math.max(0, fillProgress.value));
        const borderRadius = interpolate(
            clampedLoad,
            [0, 1],
            [squircleRadius, circleRadius]
        );
        const activeColor = interpolateColor(
            errorTone.value,
            [0, 1],
            [colors.state.success, colors.state.warning]
        );
        const restColor = interpolateColor(
            clampedFill,
            [0, 1],
            [idleFill, activeColor]
        );
        const backgroundColor = interpolateColor(
            clampedLoad,
            [0, 1],
            [restColor, transparent]
        );
        return {
            borderRadius,
            backgroundColor,
        };
    });

    const spinnerOpacityStyle = useAnimatedStyle(() => ({
        opacity: Math.min(1, Math.max(0, loadingProgress.value)),
    }));

    const spinnerSpinStyle = useAnimatedStyle(() => ({
        transform: [{ rotate: `${spinAngle.value}deg` }],
    }));

    const checkProps = useAnimatedProps(() => ({
        strokeDashoffset: CHECK_LENGTH * (1 - checkProgress.value),
        opacity: checkProgress.value > 0.02 ? 1 : 0,
    }));

    const crossProps = useAnimatedProps(() => ({
        strokeDashoffset: CROSS_LENGTH * (1 - crossProgress.value),
        opacity: crossProgress.value > 0.02 ? 1 : 0,
    }));

    const handlePress = () => {
        if (disabled || isLoading) return;
        const callback = onToggle ?? onPress;
        callback?.();
    };

    return (
        <ExpressivePressable
            variant="icon"
            haptic="none"
            disableRipple
            radiusMorph={false}
            hitSlop={spacing.smMd}
            disabled={disabled || isLoading}
            accessibilityRole="checkbox"
            accessibilityState={{
                checked: isCompleted,
                busy: isLoading,
                disabled: disabled || isLoading,
            }}
            accessibilityLabel={
                isCompleted ? "Marquer comme à faire" : "Marquer comme fait"
            }
            onPress={handlePress}
            style={[{ width: size, height: size }, styles.center, style]}
        >
            <Animated.View
                style={[{ width: boxSize, height: boxSize }, containerStyle]}
            >
                <Animated.View
                    style={[
                        styles.shapeBox,
                        {
                            width: boxSize,
                            height: boxSize,
                            borderRadius: squircleRadius,
                            backgroundColor: idleFill,
                        },
                        boxStyle,
                    ]}
                />

                <Svg
                    pointerEvents="none"
                    width={boxSize}
                    height={boxSize}
                    viewBox={`0 0 ${ICON_VIEWBOX} ${ICON_VIEWBOX}`}
                    fill="none"
                    style={styles.iconSvg}
                >
                    <AnimatedPath
                        d="M7.2 12.4L10.4 15.6L16.8 8.8"
                        stroke={colors.text.onBrand}
                        strokeWidth={2.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeDasharray={[CHECK_LENGTH, CHECK_LENGTH]}
                        strokeDashoffset={CHECK_LENGTH}
                        animatedProps={checkProps}
                    />
                    <AnimatedPath
                        d="M8.2 8.2L15.8 15.8"
                        stroke={colors.text.onBrand}
                        strokeWidth={2.4}
                        strokeLinecap="round"
                        strokeDasharray={[CROSS_LENGTH, CROSS_LENGTH]}
                        strokeDashoffset={CROSS_LENGTH}
                        animatedProps={crossProps}
                    />
                    <AnimatedPath
                        d="M15.8 8.2L8.2 15.8"
                        stroke={colors.text.onBrand}
                        strokeWidth={2.4}
                        strokeLinecap="round"
                        strokeDasharray={[CROSS_LENGTH, CROSS_LENGTH]}
                        strokeDashoffset={CROSS_LENGTH}
                        animatedProps={crossProps}
                    />
                </Svg>

                <Animated.View
                    pointerEvents="none"
                    style={[styles.spinnerOverlay, spinnerOpacityStyle]}
                >
                    <Svg
                        width={boxSize}
                        height={boxSize}
                        viewBox={`0 0 ${boxSize} ${boxSize}`}
                        fill="none"
                    >
                        <Circle
                            cx={circleRadius}
                            cy={circleRadius}
                            r={spinnerRadius}
                            stroke={loadingTrack}
                            strokeWidth={BORDER_WIDTH}
                        />
                    </Svg>
                    <Animated.View
                        style={[styles.spinnerOverlay, spinnerSpinStyle]}
                    >
                        <Svg
                            width={boxSize}
                            height={boxSize}
                            viewBox={`0 0 ${boxSize} ${boxSize}`}
                            fill="none"
                        >
                            <Circle
                                cx={circleRadius}
                                cy={circleRadius}
                                r={spinnerRadius}
                                stroke={colors.brand.primary}
                                strokeWidth={BORDER_WIDTH + 0.2}
                                strokeLinecap="round"
                                strokeDasharray={[spinnerDash, spinnerGap]}
                            />
                        </Svg>
                    </Animated.View>
                </Animated.View>
            </Animated.View>
        </ExpressivePressable>
    );
}

const styles = StyleSheet.create({
    center: {
        justifyContent: "center",
        alignItems: "center",
    },
    shapeBox: {
        justifyContent: "center",
        alignItems: "center",
    },
    iconSvg: {
        ...StyleSheet.absoluteFill,
    },
    spinnerOverlay: {
        ...StyleSheet.absoluteFill,
        justifyContent: "center",
        alignItems: "center",
    },
});
