import { Selector, Text } from "@/components";
import { BoxMascot, ErrorMascot } from "@/components/svg";
import { DayViewProps, useTimetable } from "@/features/timetable";
import { flattenDays } from "@/features/timetable/utils/sort";
import { useCurrentTime } from "@/hooks/useCurrentTime";
import { useNetworkStore } from "@/hooks/useNetworkStore";
import { useTheme } from "@/hooks/useThemeStore";
import { useUserStore } from "@/hooks/useUserStore";
import dayjs from "dayjs";
import { Calendar1, CalendarRange, Undo2 } from "lucide-react-native";
import { memo, ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    RefreshControl,
    ScrollView,
    TouchableOpacity,
    View,
} from "react-native";
import Animated, {
    Easing,
    interpolate,
    useAnimatedStyle,
    useSharedValue,
    withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import DayPager from "./components/DayPager";
import DaySummary from "./components/DaySummary";

export default function TimetableContent() {
    const { colors } = useTheme();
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
                    gap: 12,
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
                    paddingHorizontal: 24,
                    gap: 14,
                }}
            >
                <ErrorMascot size={280} />
                <Text preset="heading.section" weight="bold" align="center">
                    Impossible de charger l'emploi du temps
                </Text>
                <Text preset="body.md" align="center" color={colors.text.secondary}>
                    {timetableState.errorKind === "corrupted"
                        ? "Les données reçues semblent corrompues."
                        : timetableState.error?.message ||
                          "Une erreur est survenue lors du chargement de l'emploi du temps."}
                </Text>
                <TouchableOpacity
                    onPress={() => refetch()}
                    style={{
                        backgroundColor: colors.brand.primary,
                        paddingHorizontal: 20,
                        paddingVertical: 10,
                        borderRadius: 12,
                    }}
                >
                    <Text preset="control.sm" color={colors.text.onBrand}>
                        Réessayer
                    </Text>
                </TouchableOpacity>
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
                        paddingHorizontal: 24,
                        gap: 12,
                    }}
                >
                    <BoxMascot size={280} />
                    <Text preset="heading.section" weight="bold" align="center">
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
        <SafeAreaView edges={["top"]} style={{ flex: 1, marginHorizontal: 22 }}>
            {/* <ViewSelector onChange={setView} value={view} /> */}
            <View
                style={{
                    marginTop: 24,
                    flexDirection: "row",
                    alignItems: "flex-end",
                    width: "100%",
                }}
            >
                <View
                    style={{
                        flex: 1,
                        flexDirection: "row",
                        alignItems: "flex-end",
                        gap: 8,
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

                    <TodayButton isToday={isToday} onPress={goToToday} />
                </View>

                <Pressable
                    disabled
                    style={{
                        padding: 8,
                        backgroundColor: colors.surface.default,
                        borderRadius: 24,
                        alignItems: "center",
                        justifyContent: "center",
                        opacity: 0.4,
                        marginLeft: 8,
                        flexShrink: 0,
                    }}
                >
                    {view === "day" ? (
                        <Calendar1 size={24} color={colors.text.secondary} />
                    ) : (
                        <CalendarRange size={24} color={colors.text.secondary} />
                    )}
                </Pressable>
            </View>

            <View style={{ flex: 1 }}>
                {isOfflineMode && !isWeekUnavailableOffline && (
                    <View
                        style={{
                            marginTop: 10,
                            alignSelf: "flex-start",
                            paddingHorizontal: 10,
                            paddingVertical: 4,
                            borderRadius: 999,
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
                            paddingHorizontal: 24,
                            gap: 14,
                        }}
                    >
                        <Text
                            preset="body.lg"
                            align="center"
                            color={colors.text.secondary}
                        >
                            Emploi du temps non disponible hors connexion pour cette semaine.
                        </Text>
                        {!isToday && (
                            <Pressable
                                onPress={goToToday}
                                style={{
                                    backgroundColor: colors.brand.primary,
                                    paddingHorizontal: 16,
                                    paddingVertical: 10,
                                    borderRadius: 12,
                                }}
                            >
                                <Text preset="control.sm" color={colors.text.onBrand}>
                                    Revenir à aujourd'hui
                                </Text>
                            </Pressable>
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
        </SafeAreaView>
    );
}

const BUTTON_SIZE = 40; // 24 (size) + 2 × 8 (padding)
const BUTTON_GAP = 8;
const ROLL_DISTANCE = BUTTON_SIZE + BUTTON_GAP; // 48 px
const ROLL_ROTATION = (ROLL_DISTANCE / (BUTTON_SIZE / 2)) * (180 / Math.PI); // ≈ 137.5°

const TodayButton = memo(
    ({ isToday, onPress }: { isToday: boolean; onPress: () => void }) => {
        const { colors } = useTheme();
        const progress = useSharedValue(isToday ? 1 : 0);

        useEffect(() => {
            progress.value = withTiming(isToday ? 1 : 0, {
                duration: 250,
                easing: Easing.linear,
            });
        }, [isToday, progress]);

        const animatedStyle = useAnimatedStyle(() => ({
            marginLeft: interpolate(progress.value, [0, 1], [0, -ROLL_DISTANCE]),
            opacity: interpolate(progress.value, [0, 1], [1, 0]),
            transform: [
                {
                    rotate: `${interpolate(
                        progress.value,
                        [0, 1],
                        [0, -ROLL_ROTATION]
                    )}deg`,
                },
            ],
        }));

        return (
            <Animated.View
                pointerEvents={isToday ? "none" : "auto"}
                style={[{ zIndex: -1, flexShrink: 0 }, animatedStyle]}
            >
                <Pressable
                    onPress={onPress}
                    style={({ pressed }) => ({
                        padding: 8,
                        backgroundColor: colors.surface.default,
                        borderRadius: 24,
                        alignItems: "center",
                        justifyContent: "center",
                        opacity: pressed ? 0.7 : 1,
                    })}
                >
                    <Undo2 size={24} color={colors.text.primary} />
                </Pressable>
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
        const handleIndexChange = useCallback(
            (i: number) => {
                const target = days[i];
                if (target) setSelectedDate(target.date);
            },
            [days, setSelectedDate]
        );

        return (
            <View style={{ marginVertical: 14, width: "100%", flex: 1 }}>
                <View style={{ marginVertical: 14 }}>
                    {day && <DaySummary day={day} />}
                </View>
                {dayIndex >= 0 && (
                    <View style={{ flex: 1, marginHorizontal: -22 }}>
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

