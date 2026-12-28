import { Text } from "@/components/core";
import { ExpressivePressable } from "@/components/ui";
import type { Homework } from "@/features/homeworks/types";
import { getShortDateParts } from "@/features/homeworks/utils/dates";
import { useTheme } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import { useResponsive } from "@/themes/responsive";
import { getTintAlpha, iconSize, motion, radius, spacing } from "@/themes/tokens";
import { LinearGradient } from "expo-linear-gradient";
import { Plus } from "lucide-react-native";
import { memo, useEffect, useRef, type ComponentRef } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import Animated, {
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withSpring,
} from "react-native-reanimated";

export const ALL_DATES_KEY = "__all__";

const BASE_HEIGHT = 60;
const LIFT_HEIGHT = 20;
const TOTAL_HEIGHT = BASE_HEIGHT + LIFT_HEIGHT;
const DATE_TILE_WIDTH = 64;
const ALL_TILE_WIDTH = 82;

interface DateTileProps {
    dayNum?: string;
    dayShort?: string;
    isAllTile?: boolean;
    allLabel?: string;
    hasPendingEvaluation?: boolean;
    allEvaluationsCompleted?: boolean;
    isActive?: boolean;
    allTasksCompleted?: boolean;
    onPress: () => void;
}

const DateTile = memo(function DateTile({
    dayNum,
    dayShort,
    isAllTile = false,
    allLabel = "À venir",
    hasPendingEvaluation = false,
    allEvaluationsCompleted = false,
    isActive = false,
    allTasksCompleted = false,
    onPress,
}: DateTileProps) {
    const { colors, isDark } = useTheme();
    const tint = getTintAlpha(isDark);
    const reducedMotion = useReducedMotion();
    const progress = useSharedValue(isActive ? 1 : 0);

    useEffect(() => {
        const target = isActive ? 1 : 0;
        progress.value = reducedMotion
            ? target
            : withSpring(target, motion.spring.spatial);
    }, [isActive, progress, reducedMotion]);

    const animatedStyle = useAnimatedStyle(() => ({
        height: BASE_HEIGHT + LIFT_HEIGHT * progress.value,
        transform: [{ translateY: LIFT_HEIGHT * (1 - progress.value) }],
    }));

    const textColor = allTasksCompleted
        ? colors.state.success
        : hasPendingEvaluation
          ? colors.state.warning
          : isActive
            ? colors.brand.primary
            : colors.text.primary;

    const subTextColor = allTasksCompleted
        ? colors.state.success
        : hasPendingEvaluation
          ? colors.state.warning
          : isActive
            ? colors.brand.primary
            : colors.text.secondary;

    const showEvalDot = allEvaluationsCompleted;
    const accentColor = hasPendingEvaluation
        ? colors.state.warning
        : colors.brand.primary;

    const tileBg = allTasksCompleted
        ? withAlpha(colors.state.success, isActive ? tint.medium : tint.soft)
        : isActive
          ? withAlpha(accentColor, tint.soft)
          : colors.surface.default;

    return (
        <View
            style={{
                width: isAllTile ? ALL_TILE_WIDTH : DATE_TILE_WIDTH,
                height: TOTAL_HEIGHT,
            }}
        >
            <Animated.View style={[styles.tileAnimated, animatedStyle]}>
                <ExpressivePressable
                    variant="card"
                    radiusMorph={false}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: isActive }}
                    accessibilityLabel={
                        isAllTile
                            ? allLabel
                            : `${dayNum} ${dayShort}${hasPendingEvaluation ? ", contrôle" : allEvaluationsCompleted ? ", contrôle terminé" : ""}${allTasksCompleted ? ", terminé" : ""}`
                    }
                    onPress={onPress}
                    style={[
                        styles.tilePressable,
                        {
                            backgroundColor: tileBg,
                            paddingBottom: showEvalDot ? spacing.xs : 0,
                        },
                    ]}
                >
                    {isAllTile ? (
                        <Text
                            preset="title.sm"
                            emphasized
                            color={
                                isActive
                                    ? colors.brand.primary
                                    : colors.text.primary
                            }
                            oneLine
                        >
                            {allLabel}
                        </Text>
                    ) : (
                        <>
                            <Text preset="title.lg" emphasized color={textColor}>
                                {dayNum}
                            </Text>
                            <Text
                                preset="label.md"
                                color={subTextColor}
                                style={styles.dayShort}
                            >
                                {dayShort}
                            </Text>
                            {showEvalDot && (
                                <View
                                    style={[
                                        styles.evalDot,
                                        { backgroundColor: colors.state.warning },
                                    ]}
                                />
                            )}
                        </>
                    )}
                </ExpressivePressable>
            </Animated.View>
        </View>
    );
});

export interface HomeworkDatesRowProps {
    dates?: string[];
    activeKey?: string;
    onSelectKey?: (key: string) => void;
    allLabel?: string;
    showCompletionState?: boolean;
    homeworksByDate?: Record<string, Homework[]>;
    onLoadMore?: () => void;
    isLoadingMore?: boolean;
}

export default function HomeworkDatesRow({
    dates = [],
    activeKey = ALL_DATES_KEY,
    onSelectKey,
    allLabel = "À venir",
    showCompletionState = true,
    homeworksByDate = {},
    onLoadMore,
    isLoadingMore = false,
}: HomeworkDatesRowProps) {
    const { colors } = useTheme();
    const { screenX } = useResponsive();
    const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

    useEffect(() => {
        if (!scrollRef.current || activeKey === ALL_DATES_KEY) return;
        const idx = dates.indexOf(activeKey);
        if (idx < 0) return;
        const offset = Math.max(0, idx - 1) * (DATE_TILE_WIDTH + spacing.smMd);
        scrollRef.current.scrollTo({ x: offset, animated: true });
    }, [activeKey, dates]);

    return (
        <View style={styles.row}>
            <View
                style={[
                    styles.pinnedAll,
                    {
                        paddingLeft: screenX,
                        backgroundColor: colors.background.app,
                    },
                ]}
            >
                <DateTile
                    isAllTile
                    allLabel={allLabel}
                    isActive={activeKey === ALL_DATES_KEY}
                    onPress={() => onSelectKey?.(ALL_DATES_KEY)}
                />
            </View>

            <View style={styles.scrollWrap}>
                <ScrollView
                    ref={scrollRef}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={[
                        styles.scrollContent,
                        { paddingRight: screenX },
                    ]}
                >
                    {dates.map((date) => {
                        const { dayShort, dayNum } = getShortDateParts(date);
                        const list = Array.isArray(homeworksByDate[date])
                            ? homeworksByDate[date]
                            : [];
                        const evaluations = list.filter(
                            (hw) => hw.isEvaluation
                        );
                        const allTasksCompleted =
                            showCompletionState &&
                            list.length > 0 &&
                            list.every((hw) => hw.isDone === "done");
                        const allEvaluationsCompleted =
                            showCompletionState &&
                            evaluations.length > 0 &&
                            evaluations.every((hw) => hw.isDone === "done");
                        const hasPendingEvaluation =
                            evaluations.length > 0 && !allEvaluationsCompleted;

                        return (
                            <DateTile
                                key={date}
                                dayNum={dayNum}
                                dayShort={dayShort.toLowerCase()}
                                hasPendingEvaluation={hasPendingEvaluation}
                                allEvaluationsCompleted={allEvaluationsCompleted}
                                allTasksCompleted={allTasksCompleted}
                                isActive={activeKey === date}
                                onPress={() => onSelectKey?.(date)}
                            />
                        );
                    })}

                    {onLoadMore && (
                        <View style={styles.loadMoreWrap}>
                            <ExpressivePressable
                                variant="card"
                                radiusMorph={false}
                                disabled={isLoadingMore}
                                accessibilityRole="button"
                                accessibilityLabel="Charger 7 jours de plus"
                                onPress={onLoadMore}
                                style={[
                                    styles.loadMoreBtn,
                                    { backgroundColor: colors.surface.default },
                                ]}
                            >
                                {isLoadingMore ? (
                                    <ActivityIndicator
                                        size="small"
                                        color={colors.brand.primary}
                                    />
                                ) : (
                                    <>
                                        <Plus
                                            size={iconSize.sm}
                                            color={colors.brand.primary}
                                        />
                                        <Text
                                            preset="label.sm"
                                            color={colors.brand.primary}
                                        >
                                            7 j
                                        </Text>
                                    </>
                                )}
                            </ExpressivePressable>
                        </View>
                    )}
                </ScrollView>

                <LinearGradient
                    pointerEvents="none"
                    colors={[
                        colors.background.app,
                        withAlpha(colors.background.app, 0),
                    ]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.fadeGradient}
                />
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    row: {
        flexDirection: "row",
        alignItems: "flex-end",
    },
    pinnedAll: {
        paddingTop: spacing.md,
        paddingBottom: spacing.xxs,
        zIndex: 2,
    },
    scrollWrap: {
        flex: 1,
        position: "relative",
    },
    scrollContent: {
        paddingLeft: spacing.smMd,
        gap: spacing.smMd,
        paddingTop: spacing.md,
        paddingBottom: spacing.xxs,
        alignItems: "flex-end",
    },
    tileAnimated: {
        width: "100%",
    },
    tilePressable: {
        flex: 1,
        width: "100%",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: radius.card,
        paddingHorizontal: spacing.xs,
    },
    dayShort: {
        marginTop: -2,
    },
    evalDot: {
        position: "absolute",
        bottom: spacing.xs,
        width: 5,
        height: 5,
        borderRadius: radius.pill,
    },
    loadMoreWrap: {
        width: DATE_TILE_WIDTH,
        height: TOTAL_HEIGHT,
        justifyContent: "flex-end",
    },
    loadMoreBtn: {
        width: DATE_TILE_WIDTH,
        height: BASE_HEIGHT,
        borderRadius: radius.card,
        alignItems: "center",
        justifyContent: "center",
        gap: spacing.xxs,
    },
    fadeGradient: {
        position: "absolute",
        left: 0,
        top: 0,
        bottom: 0,
        width: spacing.smMd,
        zIndex: 1,
    },
});
