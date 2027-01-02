import { Selector, Text } from "@/components";
import { BoxMascot, ErrorMascot } from "@/components/svg";
import { ContentFrame, ExpressivePressable } from "@/components/ui";
import { DayViewProps, useTimetable } from "@/features/timetable";
import { flattenDays } from "@/features/timetable/utils/sort";
import { useCurrentTime } from "@/hooks/useCurrentTime";
import { useNetworkStore } from "@/hooks/useNetworkStore";
import { useTheme } from "@/hooks/useThemeStore";
import { useUserStore } from "@/hooks/useUserStore";
import { useResponsive } from "@/themes/responsive";
import { iconSize, motion, radius, spacing, touchTarget } from "@/themes/tokens";
import dayjs from "dayjs";
import Calendar1 from "lucide-react-native/icons/calendar-1";
import CalendarRange from "lucide-react-native/icons/calendar-range";
import Undo2 from "lucide-react-native/icons/undo-2";
import { memo, ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    RefreshControl,
    ScrollView,
    View,
} from "react-native";
import Animated, {
    Easing,
    interpolate,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import DayPager from "./components/DayPager";
import DaySummary from "./components/DaySummary";

export default function TimetableContent() {
    const { colors } = useTheme();
    const { screenX, headerBtnSize, ms } = useResponsive();
    const stateIllustrationSize = ms(240);
    const token = useUserStore((state) => state.token);
    const [selectedDate, setSelectedDate] = useState(dayjs().format("YYYY-MM-DD"));
    const {
        data: weeks,
        state: timetableState,
        isLoading,
        isRefetching,
        refetch,
        extendForward,
        extendBackward,
    } = useTimetable(token, selectedDate);
    const isOfflineMode = useNetworkStore((state) => state.isOfflineMode);
    const { date: isoDate } = useCurrentTime();

    const days = useMemo(() => flattenDays(weeks), [weeks]);
    const [view, setView] = useState("day"); // "day" | "week"

    const isToday = selectedDate === (isoDate || dayjs().format("YYYY-MM-DD"));
    const selectedMonday = useMemo(
        () => dayjs(selectedDate).startOf("isoWeek").format("YYYY-MM-DD"),
        [selectedDate]
    );
    const hasSelectedWeek = useMemo(
        () => weeks.some((w) => w.from.date === selectedMonday),
        [weeks, selectedMonday]
    );

    const dayIndex = useMemo(() => {
        if (days.length === 0) return -1;
        const exact = days.findIndex((d) => d.date === selectedDate);
        if (exact !== -1) return exact;
        const next = days.findIndex((d) => d.date > selectedDate);
        return next !== -1 ? next : days.length - 1;
    }, [days, selectedDate]);

    const day = useMemo(() => days[dayIndex], [days, dayIndex]);
    const isWeekUnavailableOffline =
        isOfflineMode &&
        !isLoading &&
        timetableState.status !== "error" &&
        (!day || !hasSelectedWeek);

    const goToToday = useCallback(() => {
        setSelectedDate(isoDate || dayjs().format("YYYY-MM-DD"));
    }, [isoDate]);

    // Fullscreen loading placeholder (TODO: remplacer par animation dédiée)
    if (!isWeekUnavailableOffline && timetableState.status === "loading") {
        return (
            <SafeAreaView
                edges={["top"]}
                style={{
                    flex: 1,
                    alignItems: "center",
                    justifyContent: "center",
                    gap: spacing.smMd,
                }}
            >
                <ActivityIndicator size="large" color={colors.brand.primary} />
                <Text preset="body.md" color={colors.text.secondary}>
                    Chargement de l'emploi du temps...
                </Text>
            </SafeAreaView>
        );
    }

    // Fullscreen error placeholder (TODO: remplacer par animation dédiée)
    if (timetableState.status === "error") {
        return (
            <SafeAreaView
                edges={["top"]}
                style={{
                    flex: 1,
                    alignItems: "center",
                    justifyContent: "center",
                    paddingHorizontal: spacing.lg,
                    gap: spacing.smMd,
                }}
            >
                <ErrorMascot size={stateIllustrationSize} />
                <Text preset="title.lg" emphasized align="center">
                    Impossible de charger l'emploi du temps
                </Text>
                <Text preset="body.md" align="center" color={colors.text.secondary}>
                    {timetableState.errorKind === "corrupted"
                        ? "Les données reçues semblent corrompues."
                        : timetableState.error?.message ||
                          "Une erreur est survenue lors du chargement de l'emploi du temps."}
                </Text>
                <ExpressivePressable
                    variant="button"
                    rippleColor={colors.text.onBrand}
                    accessibilityRole="button"
                    onPress={() => refetch()}
                    style={{
                        backgroundColor: colors.brand.primary,
                        paddingHorizontal: spacing.mdLg,
                        paddingVertical: spacing.smMd,
                        minHeight: touchTarget.min,
                        borderRadius: radius.input,
                        alignItems: "center",
                        justifyContent: "center",
                    }}
                >
                    <Text preset="label.lg" emphasized color={colors.text.onBrand}>
                        Réessayer
                    </Text>
                </ExpressivePressable>
            </SafeAreaView>
        );
    }

    // Fullscreen empty placeholder si 0 cours sur les 3 semaines préchargées (TODO: animation)
    if (!isWeekUnavailableOffline && timetableState.status === "empty") {
        return (
            <SafeAreaView edges={["top"]} style={{ flex: 1 }}>
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    refreshControl={
                        <RefreshControl
                            refreshing={isRefetching}
                            onRefresh={refetch}
                        />
                    }
                    contentContainerStyle={{
                        flexGrow: 1,
                        alignItems: "center",
                        justifyContent: "center",
                        paddingHorizontal: spacing.lg,
                        gap: spacing.smMd,
                    }}
                >
                    <BoxMascot size={stateIllustrationSize} />
                    <Text preset="title.lg" emphasized align="center">
                        Aucun cours prévu
                    </Text>
                    <Text
                        preset="body.md"
                        align="center"
                        color={colors.text.secondary}
                    >
                        Aucun cours n'a été détecté sur les semaines préchargées.
                    </Text>
                </ScrollView>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView edges={["top"]} style={{ flex: 1 }}>
            <ContentFrame style={{ flex: 1, paddingHorizontal: screenX }}>
                <View
                    style={{
                        marginTop: spacing.md,
                        flexDirection: "row",
                        alignItems: "center",
                        width: "100%",
                    }}
                >
                    <View
                        style={{
                            flex: 1,
                            flexDirection: "row",
                            alignItems: "center",
                            gap: spacing.sm,
                            minWidth: 0,
                        }}
                    >
                        {day && (
                            <Selector
                                type="dateselector"
                                text={day.fullDate}
                                date={day.date}
                                onSelect={setSelectedDate}
                            />
                        )}

                        <TodayButton
                            isToday={isToday}
                            onPress={goToToday}
                            size={headerBtnSize}
                        />
                    </View>

                    <Pressable
                        disabled
                        accessibilityRole="button"
                        accessibilityState={{ disabled: true }}
                        accessibilityLabel="Changer de vue bientôt disponible"
                        style={{
                            width: headerBtnSize,
                            height: headerBtnSize,
                            backgroundColor: colors.surface.default,
                            borderRadius: radius.pill,
                            alignItems: "center",
                            justifyContent: "center",
                            opacity: 0.4,
                            marginLeft: spacing.sm,
                            flexShrink: 0,
                        }}
                    >
                        {view === "day" ? (
                            <Calendar1
                                size={iconSize.md}
                                color={colors.text.secondary}
                            />
                        ) : (
                            <CalendarRange
                                size={iconSize.md}
                                color={colors.text.secondary}
                            />
                        )}
                    </Pressable>
                </View>

                <View style={{ flex: 1 }}>
                    {isOfflineMode && !isWeekUnavailableOffline && (
                        <View
                            style={{
                                marginTop: spacing.sm,
                                alignSelf: "flex-start",
                                paddingHorizontal: spacing.smMd,
                                paddingVertical: spacing.xs,
                                borderRadius: radius.pill,
                                backgroundColor: colors.surface.default,
                            }}
                        >
                            <Text preset="body.sm" color={colors.text.secondary}>
                                Hors connexion (cache local)
                            </Text>
                        </View>
                    )}
                    {isWeekUnavailableOffline ? (
                        <View
                            style={{
                                flex: 1,
                                alignItems: "center",
                                justifyContent: "center",
                                paddingHorizontal: spacing.lg,
                                gap: spacing.smMd,
                            }}
                        >
                            <Text
                                preset="body.lg"
                                align="center"
                                color={colors.text.secondary}
                            >
                                Emploi du temps non disponible hors connexion pour
                                cette semaine.
                            </Text>
                            {!isToday && (
                                <ExpressivePressable
                                    variant="button"
                                    rippleColor={colors.text.onBrand}
                                    accessibilityRole="button"
                                    onPress={goToToday}
                                    style={{
                                        backgroundColor: colors.brand.primary,
                                        paddingHorizontal: spacing.md,
                                        paddingVertical: spacing.smMd,
                                        minHeight: touchTarget.min,
                                        borderRadius: radius.input,
                                        alignItems: "center",
                                        justifyContent: "center",
                                    }}
                                >
                                    <Text
                                        preset="label.lg"
                                        emphasized
                                        color={colors.text.onBrand}
                                    >
                                        Revenir à aujourd'hui
                                    </Text>
                                </ExpressivePressable>
                            )}
                        </View>
                    ) : (
                        <>
                            <Panel visible={view === "day"}>
                                <DayView
                                    dayIndex={dayIndex}
                                    days={days}
                                    setSelectedDate={setSelectedDate}
                                    day={day}
                                    extendForward={extendForward}
                                    extendBackward={extendBackward}
                                    isRefetching={isRefetching}
                                    onRefresh={refetch}
                                />
                            </Panel>

                            <Panel visible={view === "week"}>
                                <WeekView />
                            </Panel>
                        </>
                    )}
                </View>
            </ContentFrame>
        </SafeAreaView>
    );
}

const TodayButton = memo(
    ({
        isToday,
        onPress,
        size,
    }: {
        isToday: boolean;
        onPress: () => void;
        size: number;
    }) => {
        const { colors } = useTheme();
        const reducedMotion = useReducedMotion();
        const rollDistance = size + spacing.sm;
        const rollRotation = (rollDistance / (size / 2)) * (180 / Math.PI);
        const progress = useSharedValue(isToday ? 1 : 0);

        useEffect(() => {
            const target = isToday ? 1 : 0;
            progress.value = reducedMotion
                ? target
                : withTiming(target, {
                      duration: motion.duration.normal,
                      easing: Easing.linear,
                  });
        }, [isToday, progress, reducedMotion]);

        const animatedStyle = useAnimatedStyle(() => ({
            marginLeft: interpolate(progress.value, [0, 1], [0, -rollDistance]),
            opacity: interpolate(progress.value, [0, 1], [1, 0]),
            transform: [
                {
                    rotate: `${interpolate(
                        progress.value,
                        [0, 1],
                        [0, -rollRotation]
                    )}deg`,
                },
            ],
        }));

        return (
            <Animated.View
                pointerEvents={isToday ? "none" : "auto"}
                style={[{ zIndex: -1, flexShrink: 0 }, animatedStyle]}
            >
                <ExpressivePressable
                    variant="icon"
                    radiusMorph={[size / 2, radius.input]}
                    hitSlop={spacing.xs}
                    accessibilityRole="button"
                    accessibilityLabel="Revenir à aujourd'hui"
                    onPress={onPress}
                    style={{
                        width: size,
                        height: size,
                        backgroundColor: colors.surface.default,
                        borderRadius: radius.pill,
                        alignItems: "center",
                        justifyContent: "center",
                    }}
                >
                    <Undo2 size={iconSize.md} color={colors.text.primary} />
                </ExpressivePressable>
            </Animated.View>
        );
    }
);

const Panel = memo(
    ({ visible, children }: { visible: boolean; children: ReactNode }) => (
        <View
            pointerEvents={visible ? "auto" : "none"}
            style={{
                flex: 1,
                display: visible ? "flex" : "none",
            }}
        >
            {children}
        </View>
    )
);

const DayView = memo(
    ({
        days,
        dayIndex,
        setSelectedDate,
        day,
        extendForward,
        extendBackward,
        isRefetching,
        onRefresh,
    }: DayViewProps) => {
        const { screenX } = useResponsive();
        const handleIndexChange = useCallback(
            (i: number) => {
                const target = days[i];
                if (target) setSelectedDate(target.date);
            },
            [days, setSelectedDate]
        );

        return (
            <View style={{ marginTop: spacing.lg, width: "100%", flex: 1 }}>
                <View style={{ marginBottom: spacing.smMd }}>
                    {day && <DaySummary day={day} />}
                </View>
                {dayIndex >= 0 && (
                    <View style={{ flex: 1, marginHorizontal: -screenX }}>
                        <DayPager
                            days={days}
                            index={dayIndex}
                            onIndexChange={handleIndexChange}
                            onExtendForward={extendForward}
                            onExtendBackward={extendBackward}
                            isRefetching={isRefetching}
                            onRefresh={onRefresh}
                        />
                    </View>
                )}
            </View>
        );
    }
);

const WeekView = memo(({}) => {
    return (
        <View style={{ marginVertical: 14, width: "100%", flex: 1 }}>
            <Text>CACA</Text>
        </View>
    );
});
