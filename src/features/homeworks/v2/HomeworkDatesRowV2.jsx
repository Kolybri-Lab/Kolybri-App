import { Text } from "@/components/core";
import { ExpressivePressable } from "@/components/ui";
import { useTheme } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import { useResponsive } from "@/themes/responsive";
import { getTintAlpha, motion, radius, spacing } from "@/themes/tokens";
import { LinearGradient } from "expo-linear-gradient";
import { Plus } from "lucide-react-native";
import { memo, useCallback, useEffect, useRef } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import Animated, {
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withSpring,
} from "react-native-reanimated";
import { getShortDateParts } from "./homeworksV2";

export const ALL_DATES_KEY = "__all__";

const BASE_HEIGHT = 60;
const LIFT_HEIGHT = 20;
const TOTAL_HEIGHT = BASE_HEIGHT + LIFT_HEIGHT;

const DateTile = memo(function DateTile({
    dayNum,
    dayShort,
    isAllTile = false,
    allLabel = "À venir",
    allTone = null,
    cycleCount = 0,
    cycleIndex = 0,
    isEvaluation = false,
    isActive = false,
    allTasksCompleted = false,
    onPress,
}) {
    const { colors, isDark } = useTheme();
    const tint = getTintAlpha(isDark);
    const reducedMotion = useReducedMotion();
    const progress = useSharedValue(isActive ? 1 : 0);

    useEffect(() => {
        progress.value = reducedMotion
            ? isActive
                ? 1
                : 0
            : withSpring(isActive ? 1 : 0, motion.spring.spatial);
    }, [isActive, progress, reducedMotion]);

    const animatedStyle = useAnimatedStyle(() => ({
        height: BASE_HEIGHT + LIFT_HEIGHT * progress.value,
        transform: [{ translateY: LIFT_HEIGHT * (1 - progress.value) }],
    }));

    const textColor = allTasksCompleted
        ? colors.state.success
        : isEvaluation
          ? colors.state.warning
          : isActive
            ? colors.brand.primary
            : colors.text.primary;

    const subTextColor = allTasksCompleted
        ? colors.state.success
        : isEvaluation
          ? colors.state.warning
          : isActive
            ? colors.brand.primary
            : colors.text.secondary;

    const showEvalDot = allTasksCompleted && isEvaluation;
    const showCycleDots = isAllTile && isActive && cycleCount > 1;
    const accentColor = isAllTile
        ? (allTone ?? colors.brand.primary)
        : isEvaluation
          ? colors.state.warning
          : colors.brand.primary;

    const tileBg = allTasksCompleted
        ? withAlpha(colors.state.success, isActive ? tint.medium : tint.soft)
        : isActive
          ? withAlpha(accentColor, tint.soft)
          : colors.surface.default;

    return (
        <View style={{ width: isAllTile ? 82 : 64, height: TOTAL_HEIGHT }}>
            <Animated.View style={[{ width: "100%" }, animatedStyle]}>
                <ExpressivePressable
                    variant="card"
                    radiusMorph={false}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: isActive }}
                    accessibilityLabel={
                        isAllTile
                            ? allLabel
                            : `${dayNum} ${dayShort}${isEvaluation ? ", contrôle" : ""}${allTasksCompleted ? ", terminé" : ""}`
                    }
                    onPress={onPress}
                    style={{
                        flex: 1,
                        width: "100%",
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: tileBg,
                        borderRadius: radius.card,
                        paddingHorizontal: spacing.xs,
                        paddingBottom:
                            showEvalDot || showCycleDots ? spacing.xs : 0,
                    }}
                >
                    {isAllTile ? (
                        <>
                            <Text
                                preset="title.sm"
                                emphasized
                                color={
                                    isActive
                                        ? accentColor
                                        : colors.text.primary
                                }
                                oneLine
                            >
                                {allLabel}
                            </Text>
                            {showCycleDots && (
                                <View
                                    style={{
                                        position: "absolute",
                                        bottom: spacing.xs + 1,
                                        flexDirection: "row",
                                        alignItems: "center",
                                        gap: 3,
                                    }}
                                >
                                    {Array.from(
                                        { length: cycleCount },
                                        (_, i) => (
                                            <View
                                                key={i}
                                                style={{
                                                    width:
                                                        i === cycleIndex
                                                            ? 8
                                                            : 4,
                                                    height: 4,
                                                    borderRadius: radius.pill,
                                                    backgroundColor:
                                                        i === cycleIndex
                                                            ? accentColor
                                                            : withAlpha(
                                                                  accentColor,
                                                                  0.3
                                                              ),
                                                }}
                                            />
                                        )
                                    )}
                                </View>
                            )}
                        </>
                    ) : (
                        <>
                            <Text preset="title.lg" emphasized color={textColor}>
                                {dayNum}
                            </Text>
                            <Text
                                preset="label.md"
                                color={subTextColor}
                                style={{ marginTop: -2 }}
                            >
                                {dayShort}
                            </Text>
                            {showEvalDot && (
                                <View
                                    style={{
                                        position: "absolute",
                                        bottom: spacing.xs,
                                        width: 5,
                                        height: 5,
                                        borderRadius: radius.pill,
                                        backgroundColor: colors.state.warning,
                                    }}
                                />
                            )}
                        </>
                    )}
                </ExpressivePressable>
            </Animated.View>
        </View>
    );
});

export default function HomeworkDatesRowV2({
    dates = [],
    activeKey = ALL_DATES_KEY,
    onSelectKey,
    allLabel = "À venir",
    allTone = null,
    cycleCount = 0,
    cycleIndex = 0,
    onAllPress,
    showAllTile = true,
    showCompletionState = true,
    homeworksByDate = {},
    onLoadMore,
    isLoadingMore = false,
}) {
    const { colors } = useTheme();
    const { screenX } = useResponsive();
    const scrollRef = useRef(null);

    const handleScroll = useCallback(
        (event) => {
            if (!onLoadMore || isLoadingMore) return;
            const { layoutMeasurement, contentOffset, contentSize } =
                event.nativeEvent;
            if (contentOffset.x <= 0) return;
            const distanceFromEnd =
                contentSize.width - (layoutMeasurement.width + contentOffset.x);
            if (distanceFromEnd < 180) {
                onLoadMore(true);
            }
        },
        [onLoadMore, isLoadingMore]
    );

    useEffect(() => {
        if (!scrollRef.current || activeKey === ALL_DATES_KEY) return;
        const idx = dates.indexOf(activeKey);
        if (idx < 0) return;
        const offset = Math.max(0, idx - 1) * (64 + spacing.smMd);
        scrollRef.current.scrollTo({ x: offset, animated: true });
    }, [activeKey, dates]);

    if (!showAllTile) {
        return (
            <ScrollView
                ref={scrollRef}
                horizontal
                showsHorizontalScrollIndicator={false}
                onScroll={handleScroll}
                scrollEventThrottle={100}
                contentContainerStyle={{
                    paddingHorizontal: screenX,
                    gap: spacing.smMd,
                    paddingTop: spacing.md,
                    paddingBottom: spacing.xxs,
                    alignItems: "flex-end",
                }}
            >
                {dates.map((date) => {
                    const { dayShort, dayNum } = getShortDateParts(date);
                    const list = Array.isArray(homeworksByDate[date])
                        ? homeworksByDate[date]
                        : [];
                    const isEvaluation = list.some((hw) => hw.isEvaluation);
                    const allTasksCompleted =
                        showCompletionState &&
                        list.length > 0 &&
                        list.every((hw) => hw.isDone === "done");

                    return (
                        <DateTile
                            key={date}
                            dayNum={dayNum}
                            dayShort={dayShort.toLowerCase()}
                            isEvaluation={isEvaluation}
                            allTasksCompleted={allTasksCompleted}
                            isActive={activeKey === date}
                            onPress={() => onSelectKey?.(date)}
                        />
                    );
                })}

                {onLoadMore && (
                    <View
                        style={{
                            width: 64,
                            height: TOTAL_HEIGHT,
                            justifyContent: "flex-end",
                        }}
                    >
                        <ExpressivePressable
                            variant="card"
                            radiusMorph={false}
                            disabled={isLoadingMore}
                            accessibilityRole="button"
                            accessibilityLabel="Charger 7 jours de plus"
                            onPress={() => onLoadMore(false)}
                            style={{
                                width: 64,
                                height: BASE_HEIGHT,
                                borderRadius: radius.card,
                                backgroundColor: colors.surface.default,
                                alignItems: "center",
                                justifyContent: "center",
                                gap: spacing.xxs,
                            }}
                        >
                            {isLoadingMore ? (
                                <ActivityIndicator
                                    size="small"
                                    color={colors.brand.primary}
                                />
                            ) : (
                                <>
                                    <Plus
                                        size={18}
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
        );
    }

    return (
        <View
            style={{
                flexDirection: "row",
                alignItems: "flex-end",
            }}
        >
            <View
                style={{
                    paddingLeft: screenX,
                    paddingTop: spacing.md,
                    paddingBottom: spacing.xxs,
                    backgroundColor: colors.background.app,
                    zIndex: 2,
                }}
            >
                <DateTile
                    isAllTile
                    allLabel={allLabel}
                    allTone={allTone}
                    cycleCount={cycleCount}
                    cycleIndex={cycleIndex}
                    isActive={activeKey === ALL_DATES_KEY}
                    onPress={() => {
                        if (activeKey === ALL_DATES_KEY && onAllPress) {
                            onAllPress();
                        } else {
                            onSelectKey?.(ALL_DATES_KEY);
                        }
                    }}
                />
            </View>

            <View style={{ flex: 1, position: "relative" }}>
                <ScrollView
                    ref={scrollRef}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    onScroll={handleScroll}
                    scrollEventThrottle={100}
                    contentContainerStyle={{
                        paddingLeft: spacing.smMd,
                        paddingRight: screenX,
                        gap: spacing.smMd,
                        paddingTop: spacing.md,
                        paddingBottom: spacing.xxs,
                        alignItems: "flex-end",
                    }}
                >
                    {dates.map((date) => {
                        const { dayShort, dayNum } = getShortDateParts(date);
                        const list = Array.isArray(homeworksByDate[date])
                            ? homeworksByDate[date]
                            : [];
                        const isEvaluation = list.some((hw) => hw.isEvaluation);
                        const allTasksCompleted =
                            showCompletionState &&
                            list.length > 0 &&
                            list.every((hw) => hw.isDone === "done");

                        return (
                            <DateTile
                                key={date}
                                dayNum={dayNum}
                                dayShort={dayShort.toLowerCase()}
                                isEvaluation={isEvaluation}
                                allTasksCompleted={allTasksCompleted}
                                isActive={activeKey === date}
                                onPress={() => onSelectKey?.(date)}
                            />
                        );
                    })}

                    {onLoadMore && (
                        <View
                            style={{
                                width: 64,
                                height: TOTAL_HEIGHT,
                                justifyContent: "flex-end",
                            }}
                        >
                            <ExpressivePressable
                                variant="card"
                                radiusMorph={false}
                                disabled={isLoadingMore}
                                accessibilityRole="button"
                                accessibilityLabel="Charger 7 jours de plus"
                                onPress={() => onLoadMore(false)}
                                style={{
                                    width: 64,
                                    height: BASE_HEIGHT,
                                    borderRadius: radius.card,
                                    backgroundColor: colors.surface.default,
                                    alignItems: "center",
                                    justifyContent: "center",
                                    gap: spacing.xxs,
                                }}
                            >
                                {isLoadingMore ? (
                                    <ActivityIndicator
                                        size="small"
                                        color={colors.brand.primary}
                                    />
                                ) : (
                                    <>
                                        <Plus
                                            size={18}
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
                    style={{
                        position: "absolute",
                        left: 0,
                        top: 0,
                        bottom: 0,
                        width: spacing.smMd,
                        zIndex: 1,
                    }}
                />
            </View>
        </View>
    );
}
