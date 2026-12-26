import { useTheme } from "@/hooks/useThemeStore";
import {
    FONT_FAMILIES,
    motion,
    radius,
    spacing,
    typography,
} from "@/themes/tokens";
import { useEffect } from "react";
import { Pressable, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
    SharedValue,
    interpolate,
    interpolateColor,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withSpring,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

const OPTIONS = [
    { value: "day", label: "Jour" },
    { value: "week", label: "Semaine" },
] as const;

const PADDING = spacing.xs;

type TimetableViewMode = "day" | "week";

interface ViewSelectorProps {
    value: TimetableViewMode;
    onChange: (next: TimetableViewMode) => void;
}

interface TabProps {
    label: string;
    index: number;
    progress: SharedValue<number>;
    activeColor: string;
    inactiveColor: string;
    selected: boolean;
    onPress: () => void;
}

const clamp = (v: number, min: number, max: number) => {
    "worklet";
    return Math.min(max, Math.max(min, v));
};

export default function ViewSelector({ value, onChange }: ViewSelectorProps) {
    const { colors } = useTheme();
    const reducedMotion = useReducedMotion();

    const initial = value === "day" ? 0 : 1;
    const progress = useSharedValue(initial);
    const committed = useSharedValue(initial);
    const startProgress = useSharedValue(initial);
    const tabWidth = useSharedValue(0);

    useEffect(() => {
        const next = value === "day" ? 0 : 1;
        if (committed.value !== next) {
            committed.value = next;
            progress.value = reducedMotion ? next : withSpring(next, motion.spring.spatial);
        }
    }, [value, committed, progress, reducedMotion]);

    const pan = Gesture.Pan()
        .activeOffsetX([-6, 6])
        .failOffsetY([-14, 14])
        .onBegin(() => {
            startProgress.value = progress.value;
        })
        .onUpdate((e) => {
            if (tabWidth.value <= 0) return;
            progress.value = clamp(
                startProgress.value + e.translationX / tabWidth.value,
                0,
                1
            );
        })
        .onFinalize((e) => {
            if (tabWidth.value <= 0) return;
            const velocity = e.velocityX / tabWidth.value;
            const projected = progress.value + velocity * 0.12;
            const target = projected > 0.5 ? 1 : 0;
            progress.value = reducedMotion
                ? target
                : withSpring(target, { ...motion.spring.spatial, velocity });
            if (committed.value !== target) {
                committed.value = target;
                scheduleOnRN(onChange, target === 0 ? "day" : "week");
            }
        });

    const pillStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: progress.value * tabWidth.value }],
    }));

    const handleSelect = (next: TimetableViewMode) => {
        if (next !== value) onChange(next);
    };

    return (
        <GestureDetector gesture={pan}>
            <View
                onLayout={(e) => {
                    tabWidth.value =
                        (e.nativeEvent.layout.width - PADDING * 2) / OPTIONS.length;
                }}
                style={{
                    flexDirection: "row",
                    backgroundColor: colors.surface.raised,
                    borderRadius: radius.card,
                    padding: PADDING,
                }}
            >
                <Animated.View
                    pointerEvents="none"
                    style={[
                        {
                            position: "absolute",
                            top: PADDING,
                            bottom: PADDING,
                            left: PADDING,
                            width: `${100 / OPTIONS.length}%`,
                            marginRight: PADDING * 2,
                            borderRadius: radius.input,
                            backgroundColor: colors.surface.default,
                        },
                        pillStyle,
                    ]}
                />

                {OPTIONS.map((option, index) => (
                    <Tab
                        key={option.value}
                        label={option.label}
                        index={index}
                        progress={progress}
                        activeColor={colors.brand.primary}
                        inactiveColor={colors.text.secondary}
                        selected={value === option.value}
                        onPress={() => handleSelect(option.value)}
                    />
                ))}
            </View>
        </GestureDetector>
    );
}

function Tab({
    label,
    index,
    progress,
    activeColor,
    inactiveColor,
    selected,
    onPress,
}: TabProps) {
    const pressed = useSharedValue(0);
    const reducedMotion = useReducedMotion();

    const containerStyle = useAnimatedStyle(() => {
        const focus = interpolate(
            progress.value,
            [index - 1, index, index + 1],
            [0, 1, 0],
            "clamp"
        );
        return {
            transform: [{ scale: (1 + focus * 0.04) * (1 - pressed.value * 0.05) }],
        };
    });

    const textStyle = useAnimatedStyle(() => {
        const focus = interpolate(
            progress.value,
            [index - 1, index, index + 1],
            [0, 1, 0],
            "clamp"
        );
        return {
            color: interpolateColor(focus, [0, 1], [inactiveColor, activeColor]),
            opacity: 0.75 + focus * 0.25,
        };
    });

    return (
        <Pressable
            onPress={onPress}
            onPressIn={() => {
                pressed.value = reducedMotion
                    ? 1
                    : withSpring(1, motion.spring.spatialFast);
            }}
            onPressOut={() => {
                pressed.value = reducedMotion
                    ? 0
                    : withSpring(0, motion.spring.spatialSettle);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={{ flex: 1 }}
        >
            <Animated.View
                style={[
                    { alignItems: "center", paddingVertical: spacing.xs },
                    containerStyle,
                ]}
            >
                <Animated.Text
                    style={[
                        {
                            fontFamily: FONT_FAMILIES.baloo.semibold,
                            fontSize: typography["title.md"].fontSize,
                            lineHeight: typography["title.md"].lineHeight,
                            includeFontPadding: false,
                        },
                        textStyle,
                    ]}
                >
                    {label}
                </Animated.Text>
            </Animated.View>
        </Pressable>
    );
}
