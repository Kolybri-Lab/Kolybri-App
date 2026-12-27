import { Selector, Text } from "@/components";
import { KolybriFreeLottie } from "@/components/lottie";
import { ProgressBar } from "@/components/progression/ProgressBar";
import { ErrorMascot } from "@/components/svg";
import {
    ContentFrame,
    ExpressivePressable,
    Skeleton,
} from "@/components/ui";
import { useHomeworks } from "@/features/homeworks";
import { serializeHomework } from "@/features/homeworks/utils/homeworks";
import DocumentModalV2 from "@/features/homeworks/v2/DocumentModalV2";
import HomeworkCardV2 from "@/features/homeworks/v2/HomeworkCardV2";
import HomeworkDatesRowV2, {
    ALL_DATES_KEY,
} from "@/features/homeworks/v2/HomeworkDatesRowV2";
import HomeworkModalV2 from "@/features/homeworks/v2/HomeworkModalV2";
import { usePastHomeworksV2 } from "@/features/homeworks/v2/homeworksV2";
import SessionCardV2 from "@/features/homeworks/v2/SessionCardV2";
import { useCustomDataStore } from "@/hooks/useCustomDataStore";
import { useTheme } from "@/hooks/useThemeStore";
import { useUserStore } from "@/hooks/useUserStore";
import { routesNames } from "@/router/config/routesNames";
import { withAlpha } from "@/themes/color";
import { useResponsive } from "@/themes/responsive";
import {
    getTintAlpha,
    iconSize,
    radius,
    spacing,
    touchTarget,
} from "@/themes/tokens";
import { formatFrenchDate } from "@/utils/date";
import { useNavigation } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import dayjs from "dayjs";
import { Plus } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import HomeworkDetailsV2 from "./HomeworkDetailsV2";

const NativeStack = createNativeStackNavigator();

const MAX_PAST_DAYS_BACK = 120;
const PREFETCH_THRESHOLD_DAYS = 7;

const MODE_OPTIONS = [
    { id: "upcoming", name: "Devoirs" },
    { id: "past", name: "Passés" },
    { id: "sessions", name: "Séances" },
];

const FILTER_OPTIONS = [
    { id: "all", label: "Tous" },
    { id: "todo", label: "À faire" },
    { id: "eval", label: "Contrôles" },
];

function applyFilter(list, filter) {
    if (filter === "todo") return list.filter((hw) => hw.isDone === "todo");
    if (filter === "eval") return list.filter((hw) => hw.isEvaluation);
    return list;
}

function DayProgressRow({ completed, total, label }) {
    const { colors, components } = useTheme();
    const progression = total > 0 ? completed / total : 0;
    return (
        <View
            style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingHorizontal: spacing.sm,
                gap: spacing.sm,
            }}
        >
            <Text
                preset="title.sm"
                emphasized
                uppercase
                oneLine
                style={{ flex: 1 }}
            >
                {label}
            </Text>
            <View
                style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: spacing.sm,
                }}
            >
                <Text preset="label.sm" color={colors.text.secondary}>
                    {completed}/{total}
                </Text>
                <ProgressBar
                    progression={progression}
                    color={
                        progression === 1
                            ? colors.state.success
                            : components.progressBar.progress
                    }
                    style={{
                        backgroundColor: components.progressBar.track,
                        width: 64,
                        height: 8,
                    }}
                />
            </View>
        </View>
    );
}

function HomeworksSkeleton({ screenX }) {
    return (
        <ContentFrame
            style={{
                paddingHorizontal: screenX,
                gap: spacing.cardGap,
                paddingTop: spacing.sm,
            }}
        >
            <View style={{ flexDirection: "row", gap: spacing.cardGap }}>
                <Skeleton width={76} height={60} borderRadius={radius.card} />
                <Skeleton width={56} height={60} borderRadius={radius.card} />
                <Skeleton width={56} height={60} borderRadius={radius.card} />
                <Skeleton width={56} height={60} borderRadius={radius.card} />
            </View>
            <Skeleton width={160} height={18} borderRadius={radius.sm} />
            <Skeleton height={64} borderRadius={radius.card} />
            <Skeleton height={64} borderRadius={radius.card} />
            <Skeleton height={64} borderRadius={radius.card} />
        </ContentFrame>
    );
}

function HomeworksContentV2() {
    const navigation = useNavigation();
    const { colors, isDark } = useTheme();
    const tint = getTintAlpha(isDark);
    const { screenX, headerBtnSize, ms } = useResponsive();
    const token = useUserStore((state) => state.token);

    const {
        data: upcomingData,
        state: upcomingState,
        isRefetching: isRefetchingUpcoming,
        refetch: refetchUpcoming,
        toggleHomework,
    } = useHomeworks(token);

    const addCustomHomework = useCustomDataStore(
        (state) => state.addCustomHomework
    );
    const toggleCustomHomeworkDone = useCustomDataStore(
        (state) => state.toggleCustomHomeworkDone
    );

    const [modeOption, setModeOption] = useState(MODE_OPTIONS[0]);
    const mode = modeOption.id;

    const [pastDaysBack, setPastDaysBack] = useState(14);
    const pastQuery = usePastHomeworksV2(
        token,
        pastDaysBack,
        mode === "past" || mode === "sessions"
    );

    const [activeUpcomingKey, setActiveUpcomingKey] = useState(ALL_DATES_KEY);
    const [activePastKey, setActivePastKey] = useState(ALL_DATES_KEY);
    const [activeSessionDate, setActiveSessionDate] = useState("");
    const [filter, setFilter] = useState("all");

    const [modalVisible, setModalVisible] = useState(false);
    const [docsModal, setDocsModal] = useState({
        visible: false,
        documents: [],
    });

    const freeAnimRef = useRef(null);
    const lastAutoLoadForRef = useRef(0);

    const loadMorePast = useCallback(
        (isAuto = false) => {
            if (pastQuery.isFetching) return;
            if (isAuto) {
                if (pastDaysBack >= MAX_PAST_DAYS_BACK) return;
                if (lastAutoLoadForRef.current === pastDaysBack) return;
                lastAutoLoadForRef.current = pastDaysBack;
            }
            setPastDaysBack((d) =>
                Math.min(d + 7, isAuto ? MAX_PAST_DAYS_BACK : d + 7)
            );
        },
        [pastQuery.isFetching, pastDaysBack]
    );

    const handleVerticalScroll = useCallback(
        (event) => {
            if (mode !== "past" || activePastKey !== ALL_DATES_KEY) return;
            const { layoutMeasurement, contentOffset, contentSize } =
                event.nativeEvent;
            if (contentOffset.y <= 0) return;
            const distanceFromBottom =
                contentSize.height -
                (layoutMeasurement.height + contentOffset.y);
            if (distanceFromBottom < 220) {
                loadMorePast(true);
            }
        },
        [mode, activePastKey, loadMorePast]
    );

    // Auto-fetch next week when viewing a date within 1 week of the oldest loaded day
    useEffect(() => {
        if (mode !== "past" && mode !== "sessions") return;
        if (pastQuery.isLoading || pastQuery.isFetching) return;
        const selectedDate =
            mode === "past" ? activePastKey : activeSessionDate;
        if (!selectedDate || selectedDate === ALL_DATES_KEY) return;
        const windowStart = dayjs(pastQuery.today).subtract(
            pastDaysBack,
            "day"
        );
        const daysFromEnd = dayjs(selectedDate).diff(windowStart, "day");
        if (daysFromEnd <= PREFETCH_THRESHOLD_DAYS) {
            loadMorePast(true);
        }
    }, [
        mode,
        activePastKey,
        activeSessionDate,
        pastDaysBack,
        pastQuery.today,
        pastQuery.isLoading,
        pastQuery.isFetching,
        loadMorePast,
    ]);

    // Upcoming dates sorted chronologically
    const upcomingDates = useMemo(() => {
        if (!upcomingData) return [];
        return Object.keys(upcomingData)
            .filter(
                (k) =>
                    k !== "formatedDates" &&
                    Array.isArray(upcomingData[k]) &&
                    upcomingData[k].length > 0
            )
            .sort((a, b) => a.localeCompare(b));
    }, [upcomingData]);

    const visibleUpcomingHomeworks = useMemo(() => {
        if (!upcomingData) return [];
        const dates =
            activeUpcomingKey === ALL_DATES_KEY
                ? upcomingDates
                : [activeUpcomingKey];
        return dates.flatMap((date) =>
            Array.isArray(upcomingData[date]) ? upcomingData[date] : []
        );
    }, [upcomingData, upcomingDates, activeUpcomingKey]);

    const availableFilterOptions = useMemo(() => {
        const hasTodo = visibleUpcomingHomeworks.some(
            (hw) => hw.isDone === "todo"
        );
        const hasEval = visibleUpcomingHomeworks.some((hw) => hw.isEvaluation);
        return FILTER_OPTIONS.filter((opt) => {
            if (opt.id === "todo") return hasTodo;
            if (opt.id === "eval") return hasEval;
            return true;
        });
    }, [visibleUpcomingHomeworks]);

    const activeFilter = availableFilterOptions.some((opt) => opt.id === filter)
        ? filter
        : "all";

    useEffect(() => {
        if (filter !== activeFilter) {
            setFilter(activeFilter);
        }
    }, [filter, activeFilter]);

    // Auto-select latest date with sessions when entering Séances mode
    useEffect(() => {
        if (mode !== "sessions") return;
        if (
            activeSessionDate &&
            pastQuery.sortedSessionDates.includes(activeSessionDate)
        ) {
            return;
        }
        if (pastQuery.sortedSessionDates.length > 0) {
            setActiveSessionDate(pastQuery.sortedSessionDates[0]);
        }
    }, [mode, pastQuery.sortedSessionDates, activeSessionDate]);

    const handleToggleDone = useCallback(
        (hw) => {
            if (hw.isCustom) {
                toggleCustomHomeworkDone(hw.id);
            } else {
                toggleHomework({ id: hw.id, state: hw.isDone !== "done" });
            }
        },
        [toggleCustomHomeworkDone, toggleHomework]
    );

    const handleOpenDetails = useCallback(
        (hw) => {
            navigation.navigate(routesNames.client.homeworks.details, {
                homeworksData: serializeHomework(hw),
            });
        },
        [navigation]
    );

    const handleOpenDocuments = useCallback((documents) => {
        setDocsModal({ visible: true, documents });
    }, []);

    const handleOpenCreate = useCallback(() => {
        setModalVisible(true);
    }, []);

    const handleModalSubmit = useCallback(
        (hw) => {
            addCustomHomework(hw);
        },
        [addCustomHomework]
    );

    const defaultModalDate =
        mode === "upcoming" && activeUpcomingKey !== ALL_DATES_KEY
            ? activeUpcomingKey
            : upcomingDates[0];

    const renderHomeworkGroups = (datesList, sourceMap, selectedFilter) => {
        const isFiltered = selectedFilter !== "all";
        const groups = datesList
            .map((date) => {
                const all = Array.isArray(sourceMap[date])
                    ? sourceMap[date]
                    : [];
                const filtered = applyFilter(all, selectedFilter);
                const completed = all.filter(
                    (hw) => hw.isDone === "done"
                ).length;
                return { date, all, filtered, completed };
            })
            .filter((g) => g.filtered.length > 0);

        if (groups.length === 0) {
            return (
                <View
                    style={{
                        paddingVertical: spacing.xl,
                        alignItems: "center",
                        gap: spacing.sm,
                    }}
                >
                    <Text preset="title.md" emphasized align="center">
                        {isFiltered
                            ? "Aucun devoir pour ce filtre"
                            : "Aucun devoir"}
                    </Text>
                    <Text
                        preset="body.sm"
                        color={colors.text.secondary}
                        align="center"
                    >
                        {isFiltered
                            ? "Essaie de passer le filtre sur « Tous »."
                            : "Profite-en pour souffler un peu."}
                    </Text>
                </View>
            );
        }

        return (
            <View style={{ gap: spacing.sectionGap }}>
                {groups.map(({ date, all, filtered, completed }) => (
                    <View key={date} style={{ gap: spacing.tileGap }}>
                        <DayProgressRow
                            completed={completed}
                            total={all.length}
                            label={formatFrenchDate(date)}
                        />
                        {filtered.map((hw, idx) => {
                            const key = hw.customHomeworkMd5Key ?? `${date}-${hw.id}`;
                            return (
                                <HomeworkCardV2
                                    key={key}
                                    homework={hw}
                                    index={idx}
                                    totalCount={filtered.length}
                                    onToggleDone={handleToggleDone}
                                    onOpenDetails={handleOpenDetails}
                                />
                            );
                        })}
                    </View>
                ))}
            </View>
        );
    };

    const currentRefresh =
        mode === "upcoming"
            ? {
                  refreshing: isRefetchingUpcoming,
                  onRefresh: () => void refetchUpcoming(),
              }
            : {
                  refreshing: pastQuery.isRefetching,
                  onRefresh: () => void pastQuery.refetch(),
              };

    const activeSessions =
        activeSessionDate && pastQuery.sessionsByDate[activeSessionDate]
            ? pastQuery.sessionsByDate[activeSessionDate]
            : [];

    return (
        <View style={{ flex: 1, backgroundColor: colors.background.app }}>
            <HomeworkModalV2
                visible={modalVisible}
                defaultDate={defaultModalDate}
                onClose={() => setModalVisible(false)}
                onSubmit={handleModalSubmit}
            />

            <DocumentModalV2
                visible={docsModal.visible}
                documents={docsModal.documents}
                onClose={() => setDocsModal({ visible: false, documents: [] })}
            />

            {/* Header unifié (Grades / Messaging / Timetable) */}
            <ContentFrame style={{ paddingHorizontal: screenX, zIndex: 50 }}>
                <SafeAreaView
                    edges={["top"]}
                    style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        paddingTop: spacing.md,
                        paddingBottom: spacing.sm,
                        gap: spacing.smMd,
                    }}
                >
                    <Selector
                        type="dropdown"
                        options={MODE_OPTIONS}
                        value={modeOption}
                        minWidth={150}
                        onSelect={(opt) => {
                            if (opt?.id) {
                                setModeOption(opt);
                            }
                        }}
                    />

                    <ExpressivePressable
                        variant="icon"
                        radiusMorph={[headerBtnSize / 2, radius.input]}
                        hitSlop={4}
                        accessibilityRole="button"
                        accessibilityLabel="Ajouter un devoir personnalisé"
                        onPress={handleOpenCreate}
                        style={{
                            width: headerBtnSize,
                            height: headerBtnSize,
                            borderRadius: radius.pill,
                            backgroundColor: colors.surface.default,
                            alignItems: "center",
                            justifyContent: "center",
                        }}
                    >
                        <Plus
                            size={iconSize.md}
                            strokeWidth={2.5}
                            color={colors.brand.primary}
                        />
                    </ExpressivePressable>
                </SafeAreaView>
            </ContentFrame>

            <ScrollView
                showsVerticalScrollIndicator={false}
                refreshControl={<RefreshControl {...currentRefresh} />}
                onScroll={handleVerticalScroll}
                scrollEventThrottle={100}
                contentContainerStyle={{
                    flexGrow: 1,
                    paddingBottom: spacing.xxl,
                }}
            >
                {/* MODE 1 : DEVOIRS À VENIR */}
                {mode === "upcoming" && (
                    <>
                        {upcomingState.status === "loading" ? (
                            <HomeworksSkeleton screenX={screenX} />
                        ) : upcomingState.status === "error" ? (
                            <ContentFrame
                                style={{
                                    flex: 1,
                                    justifyContent: "center",
                                    alignItems: "center",
                                    paddingHorizontal: spacing.xl,
                                    gap: spacing.smMd,
                                }}
                            >
                                <ErrorMascot size={ms(240)} />
                                <Text preset="title.lg" emphasized align="center">
                                    Impossible de charger les devoirs
                                </Text>
                                <Text
                                    preset="body.md"
                                    color={colors.text.secondary}
                                    align="center"
                                >
                                    {upcomingState.error?.message ||
                                        "Vérifie ta connexion et réessaie."}
                                </Text>
                                <ExpressivePressable
                                    variant="button"
                                    rippleColor={colors.text.onBrand}
                                    onPress={() => refetchUpcoming()}
                                    style={{
                                        minHeight: touchTarget.comfortable,
                                        paddingHorizontal: spacing.lg,
                                        borderRadius: radius.input,
                                        backgroundColor: colors.brand.primary,
                                        alignItems: "center",
                                        justifyContent: "center",
                                        marginTop: spacing.xs,
                                    }}
                                >
                                    <Text
                                        preset="label.lg"
                                        emphasized
                                        color={colors.text.onBrand}
                                    >
                                        Réessayer
                                    </Text>
                                </ExpressivePressable>
                            </ContentFrame>
                        ) : upcomingState.status === "empty" ? (
                            <ContentFrame
                                style={{
                                    flex: 1,
                                    justifyContent: "center",
                                    alignItems: "center",
                                    paddingHorizontal: spacing.xl,
                                    paddingBottom: spacing.xl,
                                    gap: spacing.smMd,
                                }}
                            >
                                <ExpressivePressable
                                    variant="icon"
                                    disableRipple
                                    radiusMorph={false}
                                    accessibilityRole="button"
                                    accessibilityLabel="Mascotte Kolybri"
                                    onPress={() =>
                                        freeAnimRef.current?.play(10, 60)
                                    }
                                >
                                    <KolybriFreeLottie
                                        ref={freeAnimRef}
                                        autoPlay
                                        loop={false}
                                        speed={1.35}
                                        style={{
                                            width: ms(260),
                                            height: ms(260),
                                        }}
                                    />
                                </ExpressivePressable>
                                <Text
                                    preset="headline.sm"
                                    emphasized
                                    align="center"
                                >
                                    Pas de devoir ! Tu es libre !
                                </Text>
                                <Text
                                    preset="body.md"
                                    color={colors.text.secondary}
                                    align="center"
                                >
                                    Un devoir oublié ? Ajoute-le avec le bouton +
                                    en haut à droite.
                                </Text>
                            </ContentFrame>
                        ) : (
                            <View style={{ gap: spacing.smMd }}>
                                <HomeworkDatesRowV2
                                    dates={upcomingDates}
                                    activeKey={activeUpcomingKey}
                                    onSelectKey={setActiveUpcomingKey}
                                    allLabel="À venir"
                                    homeworksByDate={upcomingData}
                                />

                                <ContentFrame
                                    style={{
                                        paddingHorizontal: screenX,
                                        gap: spacing.md,
                                    }}
                                >
                                    {/* Filtres rapides */}
                                    <View
                                        style={{
                                            flexDirection: "row",
                                            gap: spacing.cardGap,
                                        }}
                                    >
                                        {availableFilterOptions.map((opt) => {
                                            const active =
                                                activeFilter === opt.id;
                                            return (
                                                <ExpressivePressable
                                                    key={opt.id}
                                                    variant="chip"
                                                    radiusMorph={false}
                                                    accessibilityRole="button"
                                                    accessibilityState={{
                                                        selected: active,
                                                    }}
                                                    onPress={() =>
                                                        setFilter(opt.id)
                                                    }
                                                    style={{
                                                        paddingHorizontal:
                                                            spacing.smMd,
                                                        paddingVertical:
                                                            spacing.xs +
                                                            spacing.xxs,
                                                        borderRadius:
                                                            radius.pill,
                                                        backgroundColor: active
                                                            ? withAlpha(
                                                                  colors.brand
                                                                      .primary,
                                                                  tint.soft
                                                              )
                                                            : colors.surface
                                                                  .default,
                                                    }}
                                                >
                                                    <Text
                                                        preset="label.md"
                                                        emphasized={active}
                                                        color={
                                                            active
                                                                ? colors.brand
                                                                      .primary
                                                                : colors.text
                                                                      .secondary
                                                        }
                                                    >
                                                        {opt.label}
                                                    </Text>
                                                </ExpressivePressable>
                                            );
                                        })}
                                    </View>

                                    {renderHomeworkGroups(
                                        activeUpcomingKey === ALL_DATES_KEY
                                            ? upcomingDates
                                            : [activeUpcomingKey],
                                        upcomingData,
                                        activeFilter
                                    )}
                                </ContentFrame>
                            </View>
                        )}
                    </>
                )}

                {/* MODE 2 : DEVOIRS PASSÉS (2 dernières semaines par défaut) */}
                {mode === "past" && (
                    <>
                        {pastQuery.isLoading ? (
                            <HomeworksSkeleton screenX={screenX} />
                        ) : pastQuery.sortedHwDates.length === 0 ? (
                            <ContentFrame
                                style={{
                                    paddingHorizontal: screenX,
                                    paddingTop: spacing.xl,
                                    alignItems: "center",
                                    gap: spacing.smMd,
                                }}
                            >
                                <Text preset="title.md" emphasized align="center">
                                    Aucun devoir sur les {pastDaysBack} derniers jours
                                </Text>
                                <ExpressivePressable
                                    variant="button"
                                    onPress={() =>
                                        setPastDaysBack((d) => d + 7)
                                    }
                                    style={{
                                        minHeight: touchTarget.min,
                                        paddingHorizontal: spacing.mdLg,
                                        borderRadius: radius.input,
                                        backgroundColor: colors.surface.default,
                                        alignItems: "center",
                                        justifyContent: "center",
                                    }}
                                >
                                    <Text
                                        preset="label.lg"
                                        emphasized
                                        color={colors.brand.primary}
                                    >
                                        Charger 7 jours de plus
                                    </Text>
                                </ExpressivePressable>
                            </ContentFrame>
                        ) : (
                            <View style={{ gap: spacing.smMd }}>
                                <HomeworkDatesRowV2
                                    dates={pastQuery.sortedHwDates}
                                    activeKey={activePastKey}
                                    onSelectKey={setActivePastKey}
                                    allLabel="Tous"
                                    homeworksByDate={pastQuery.homeworksByDate}
                                    onLoadMore={loadMorePast}
                                    isLoadingMore={pastQuery.isFetching}
                                />

                                <ContentFrame
                                    style={{
                                        paddingHorizontal: screenX,
                                        gap: spacing.md,
                                    }}
                                >
                                    {renderHomeworkGroups(
                                        activePastKey === ALL_DATES_KEY
                                            ? pastQuery.sortedHwDates
                                            : [activePastKey],
                                        pastQuery.homeworksByDate,
                                        "all"
                                    )}
                                </ContentFrame>
                            </View>
                        )}
                    </>
                )}

                {/* MODE 3 : CONTENUS DE SÉANCE */}
                {mode === "sessions" && (
                    <>
                        {pastQuery.isLoading ? (
                            <HomeworksSkeleton screenX={screenX} />
                        ) : pastQuery.sortedSessionDates.length === 0 ? (
                            <ContentFrame
                                style={{
                                    paddingHorizontal: screenX,
                                    paddingTop: spacing.xl,
                                    alignItems: "center",
                                    gap: spacing.smMd,
                                }}
                            >
                                <Text preset="title.md" emphasized align="center">
                                    Aucun contenu de séance sur les{" "}
                                    {pastDaysBack} derniers jours
                                </Text>
                                <ExpressivePressable
                                    variant="button"
                                    onPress={() =>
                                        setPastDaysBack((d) => d + 7)
                                    }
                                    style={{
                                        minHeight: touchTarget.min,
                                        paddingHorizontal: spacing.mdLg,
                                        borderRadius: radius.input,
                                        backgroundColor: colors.surface.default,
                                        alignItems: "center",
                                        justifyContent: "center",
                                    }}
                                >
                                    <Text
                                        preset="label.lg"
                                        emphasized
                                        color={colors.brand.primary}
                                    >
                                        Charger 7 jours de plus
                                    </Text>
                                </ExpressivePressable>
                            </ContentFrame>
                        ) : (
                            <View style={{ gap: spacing.smMd }}>
                                <HomeworkDatesRowV2
                                    dates={pastQuery.sortedSessionDates}
                                    activeKey={activeSessionDate}
                                    onSelectKey={setActiveSessionDate}
                                    showAllTile={false}
                                    onLoadMore={loadMorePast}
                                    isLoadingMore={pastQuery.isFetching}
                                />

                                <ContentFrame
                                    style={{
                                        paddingHorizontal: screenX,
                                        gap: spacing.tileGap,
                                    }}
                                >
                                    {!!activeSessionDate && (
                                        <Text
                                            preset="title.sm"
                                            emphasized
                                            uppercase
                                            color={colors.text.primary}
                                            style={{
                                                paddingHorizontal: spacing.sm,
                                            }}
                                        >
                                            {formatFrenchDate(
                                                activeSessionDate
                                            )}
                                        </Text>
                                    )}
                                    {activeSessions.map((session, idx) => (
                                        <SessionCardV2
                                            key={session.id}
                                            session={session}
                                            index={idx}
                                            totalCount={activeSessions.length}
                                            onOpenDocuments={
                                                handleOpenDocuments
                                            }
                                            onOpenHomework={(s) => {
                                                const match = (
                                                    pastQuery.homeworksByDate[
                                                        s.date
                                                    ] ?? []
                                                ).find(
                                                    (hw) =>
                                                        hw.id === s.homeworkId
                                                );
                                                if (match) {
                                                    handleOpenDetails(match);
                                                }
                                            }}
                                        />
                                    ))}
                                </ContentFrame>
                            </View>
                        )}
                    </>
                )}
            </ScrollView>
        </View>
    );
}

export default function HomeworksScreenV2() {
    const {
        client: {
            homeworks: { content, details },
        },
    } = routesNames;

    return (
        <NativeStack.Navigator
            initialRouteName={content}
            screenOptions={{
                headerShown: false,
                animation: "fade",
            }}
        >
            <NativeStack.Screen
                name={content}
                component={HomeworksContentV2}
            />
            <NativeStack.Screen
                name={details}
                component={HomeworkDetailsV2}
            />
        </NativeStack.Navigator>
    );
}
