import { Text } from "@/components/core";
import { formatGrade } from "@/features/grades/format";
import { useSettingsStore } from "@/hooks/useSettingsStore";
import { useTheme } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import { memo, useEffect } from "react";
import { type LayoutChangeEvent, StyleSheet, View } from "react-native";
import Animated, {
    useAnimatedStyle,
    useSharedValue,
    withSpring,
} from "react-native-reanimated";

const DOT_SIZE = 12;
const SIM_RING_SIZE = 10;
const TICK_WIDTH = 2.5;
const TRACK_SPRING = { damping: 24, stiffness: 220, mass: 0.7 };

function clamp01(value: number): number {
    return Math.min(1, Math.max(0, value));
}

export interface RangeBarProps {
    min: number | null;
    classAvg: number | null;
    max: number | null;
    studentValue: number | null;
    simulatedValue?: number | null;
    scale: number;
    accentColor: string;
    showCaption?: boolean;
}

export const RangeBar = memo(function RangeBar({
    min,
    classAvg,
    max,
    studentValue,
    simulatedValue = null,
    scale,
    accentColor,
    showCaption = true,
}: RangeBarProps) {
    const { colors, isDark } = useTheme();
    const playAnimations = useSettingsStore(
        (s) => s.interactions.playAnimations
    );
    const safeScale = scale > 0 ? scale : 20;

    const trackWidth = useSharedValue(0);
    const studentPos = useSharedValue(0);
    const classPos = useSharedValue(0);
    const simPos = useSharedValue(0);

    const hasRange = min !== null && max !== null && max >= min;
    const minRatio = hasRange ? clamp01(min / safeScale) : 0;
    const maxRatio = hasRange ? clamp01(max / safeScale) : 0;
    const classRatio = classAvg !== null ? clamp01(classAvg / safeScale) : 0;
    const studentRatio =
        studentValue !== null ? clamp01(studentValue / safeScale) : 0;
    const simRatio =
        simulatedValue !== null ? clamp01(simulatedValue / safeScale) : 0;

    const updatePositions = (w: number, animate: boolean) => {
        if (w <= 0) return;
        const apply = (target: number) =>
            animate && playAnimations ? withSpring(target, TRACK_SPRING) : target;
        studentPos.value = apply(studentRatio * w);
        classPos.value = apply(classRatio * w);
        simPos.value = apply(simRatio * w);
    };

    const handleLayout = (event: LayoutChangeEvent) => {
        const w = event.nativeEvent.layout.width;
        trackWidth.value = w;
        updatePositions(w, false);
    };

    useEffect(() => {
        if (trackWidth.value > 0) {
            updatePositions(trackWidth.value, true);
        }
    }, [studentRatio, classRatio, simRatio, playAnimations]);

    const bandStyle = useAnimatedStyle(() => {
        const w = trackWidth.value;
        const left = minRatio * w;
        const rawWidth = Math.max(10, (maxRatio - minRatio) * w);
        return {
            left,
            width: Math.min(rawWidth, Math.max(0, w - left)),
        };
    });

    const classTickStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: classPos.value - TICK_WIDTH / 2 }],
    }));

    const studentDotStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: studentPos.value - DOT_SIZE / 2 }],
    }));

    const simRingStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: simPos.value - SIM_RING_SIZE / 2 }],
    }));

    const deltaConnectorStyle = useAnimatedStyle(() => {
        const start = Math.min(studentPos.value, simPos.value);
        const width = Math.abs(simPos.value - studentPos.value);
        return { left: start, width };
    });

    const hasSim = simulatedValue !== null;
    const simDeltaPositive =
        hasSim && studentValue !== null
            ? simulatedValue >= studentValue
            : true;
    const simColor = simDeltaPositive
        ? colors.state.success
        : colors.state.warning;

    return (
        <View>
            <View style={styles.rangeTrackWrap} onLayout={handleLayout}>
                <View
                    style={[
                        styles.rangeBaseTrack,
                        {
                            backgroundColor: isDark
                                ? colors.surface.muted
                                : withAlpha(colors.border.strong, 0.16),
                        },
                    ]}
                />

                {hasRange ? (
                    <Animated.View
                        style={[
                            styles.rangeSpreadBand,
                            {
                                backgroundColor: withAlpha(
                                    accentColor,
                                    isDark ? 0.3 : 0.22
                                ),
                            },
                            bandStyle,
                        ]}
                    />
                ) : null}

                {hasSim && studentValue !== null ? (
                    <Animated.View
                        style={[
                            styles.rangeSimConnector,
                            { backgroundColor: simColor },
                            deltaConnectorStyle,
                        ]}
                    />
                ) : null}

                {classAvg !== null ? (
                    <Animated.View
                        style={[
                            styles.rangeClassTick,
                            { backgroundColor: colors.text.secondary },
                            classTickStyle,
                        ]}
                    />
                ) : null}

                {hasSim ? (
                    <Animated.View
                        style={[
                            styles.rangeSimRing,
                            {
                                borderColor: simColor,
                                backgroundColor: colors.surface.default,
                            },
                            simRingStyle,
                        ]}
                    />
                ) : null}

                {studentValue !== null ? (
                    <Animated.View
                        style={[
                            styles.rangeStudentDot,
                            {
                                backgroundColor: accentColor,
                                borderColor: colors.surface.default,
                            },
                            studentDotStyle,
                        ]}
                    />
                ) : null}
            </View>

            {showCaption ? (
                <View style={styles.rangeCaptionRow}>
                    <View style={styles.rangeCaptionItem}>
                        <Text
                            preset="meta.sm"
                            size={11}
                            color={colors.text.secondary}
                            maxFontSizeMultiplier={1.15}
                        >
                            Min
                        </Text>
                        <Text
                            preset="metric.xs"
                            weight="bold"
                            maxFontSizeMultiplier={1.15}
                        >
                            {formatGrade(min)}
                        </Text>
                    </View>
                    <View
                        style={[
                            styles.rangeCaptionItem,
                            styles.rangeCaptionCenter,
                        ]}
                    >
                        <Text
                            preset="meta.sm"
                            size={11}
                            color={colors.text.secondary}
                            maxFontSizeMultiplier={1.15}
                        >
                            Classe
                        </Text>
                        <Text
                            preset="metric.xs"
                            weight="bold"
                            maxFontSizeMultiplier={1.15}
                        >
                            {formatGrade(classAvg)}
                        </Text>
                    </View>
                    <View
                        style={[
                            styles.rangeCaptionItem,
                            styles.rangeCaptionRight,
                        ]}
                    >
                        <Text
                            preset="meta.sm"
                            size={11}
                            color={colors.text.secondary}
                            maxFontSizeMultiplier={1.15}
                        >
                            Max
                        </Text>
                        <Text
                            preset="metric.xs"
                            weight="bold"
                            maxFontSizeMultiplier={1.15}
                        >
                            {formatGrade(max)}
                        </Text>
                    </View>
                </View>
            ) : null}

            {/* Compact visual legend matching active markers */}
            {showCaption && (hasRange || classAvg !== null || studentValue !== null || hasSim) ? (
                <View style={styles.rangeLegendRow}>
                    {hasRange ? (
                        <View style={styles.rangeLegendItem}>
                            <View
                                style={[
                                    styles.rangeLegendBand,
                                    {
                                        backgroundColor: withAlpha(
                                            accentColor,
                                            isDark ? 0.36 : 0.28
                                        ),
                                    },
                                ]}
                            />
                            <Text
                                preset="meta.sm"
                                size={10}
                                color={colors.text.secondary}
                                maxFontSizeMultiplier={1.15}
                            >
                                Plage classe
                            </Text>
                        </View>
                    ) : null}
                    {classAvg !== null ? (
                        <View style={styles.rangeLegendItem}>
                            <View
                                style={[
                                    styles.rangeLegendTick,
                                    { backgroundColor: colors.text.secondary },
                                ]}
                            />
                            <Text
                                preset="meta.sm"
                                size={10}
                                color={colors.text.secondary}
                                maxFontSizeMultiplier={1.15}
                            >
                                Moy. classe
                            </Text>
                        </View>
                    ) : null}
                    {studentValue !== null ? (
                        <View style={styles.rangeLegendItem}>
                            <View
                                style={[
                                    styles.rangeLegendDot,
                                    { backgroundColor: accentColor },
                                ]}
                            />
                            <Text
                                preset="meta.sm"
                                size={10}
                                color={colors.text.secondary}
                                maxFontSizeMultiplier={1.15}
                            >
                                Toi
                            </Text>
                        </View>
                    ) : null}
                    {hasSim ? (
                        <View style={styles.rangeLegendItem}>
                            <View
                                style={[
                                    styles.rangeLegendRing,
                                    {
                                        borderColor: simColor,
                                        backgroundColor: colors.surface.default,
                                    },
                                ]}
                            />
                            <Text
                                preset="meta.sm"
                                size={10}
                                color={colors.text.secondary}
                                maxFontSizeMultiplier={1.15}
                            >
                                Simulée
                            </Text>
                        </View>
                    ) : null}
                </View>
            ) : null}
        </View>
    );
});

const styles = StyleSheet.create({
    rangeTrackWrap: {
        height: 22,
        justifyContent: "center",
        position: "relative",
    },
    rangeBaseTrack: {
        height: 6,
        borderRadius: 999,
        width: "100%",
    },
    rangeSpreadBand: {
        position: "absolute",
        height: 6,
        borderRadius: 999,
    },
    rangeSimConnector: {
        position: "absolute",
        height: 2,
        borderRadius: 1,
    },
    rangeClassTick: {
        position: "absolute",
        width: TICK_WIDTH,
        height: 12,
        borderRadius: 2,
        left: 0,
    },
    rangeStudentDot: {
        position: "absolute",
        width: DOT_SIZE,
        height: DOT_SIZE,
        borderRadius: DOT_SIZE / 2,
        borderWidth: 2,
        left: 0,
    },
    rangeSimRing: {
        position: "absolute",
        width: SIM_RING_SIZE,
        height: SIM_RING_SIZE,
        borderRadius: SIM_RING_SIZE / 2,
        borderWidth: 2,
        left: 0,
    },
    rangeCaptionRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        marginTop: 6,
    },
    rangeCaptionItem: { gap: 1 },
    rangeCaptionCenter: { alignItems: "center" },
    rangeCaptionRight: { alignItems: "flex-end" },
    rangeLegendRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 10,
        marginTop: 8,
    },
    rangeLegendItem: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
    },
    rangeLegendBand: {
        width: 12,
        height: 5,
        borderRadius: 999,
    },
    rangeLegendTick: {
        width: 2.5,
        height: 9,
        borderRadius: 2,
    },
    rangeLegendDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    rangeLegendRing: {
        width: 8,
        height: 8,
        borderRadius: 4,
        borderWidth: 1.5,
    },
});
