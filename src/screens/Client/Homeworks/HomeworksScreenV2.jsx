import { Selector, Text } from "@/components";
import { KolybriFreeLottie } from "@/components/lottie";
import { ProgressBar } from "@/components/progression/ProgressBar";
import { ErrorMascot } from "@/components/svg";
import { motivationSentences } from "@/constants/features/homeworksConfig";
import {
    ContentFrame,
    ExpressivePressable,
    Skeleton,
} from "@/components/ui";
import { useHomeworks } from "@/features/homeworks";
import { serializeHomework } from "@/features/homeworks/utils/homeworks";
import HomeworkCardV2 from "@/features/homeworks/v2/HomeworkCardV2";
import HomeworkDatesRowV2, {
    ALL_DATES_KEY,
} from "@/features/homeworks/v2/HomeworkDatesRowV2";
import HomeworkModalV2 from "@/features/homeworks/v2/HomeworkModalV2";
import { usePastHomeworksV2 } from "@/features/homeworks/v2/homeworksV2";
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
];

function getMotivationBucket(progression) {
    if (progression === 0) return 0;
    if (progression < 0.25) return 0.25;
    if (progression < 0.5) return 0.5;
    if (progression < 1) return 0.75;
    return 1;
}

function DayProgressBanner({ completed, total, date }) {
    const { colors, components } = useTheme();
    const progression =
        total > 0 ? Math.round((completed / total) * 100) / 100 : 0;
    const bucket = getMotivationBucket(progression);

    const sentence = useMemo(() => {
        const list = motivationSentences[bucket];
        if (!Array.isArray(list) || list.length === 0) return "";
        return list[Math.floor(Math.random() * list.length)];
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [bucket, date]);

    const allDone = total > 0 && completed === total;

    return (
        <View
            style={{
                paddingBottom: spacing.md,
                gap: spacing.sm,
            }}
        >
            {!!sentence && (
                <Text
                    preset="body.lg"
                    align="center"
                    color={colors.text.primary}
                >
                    {sentence}
                </Text>
            )}
            <ProgressBar
                progression={progression}
                minWidth={10}
                color={
                    allDone
                        ? colors.state.success
                        : components.progressBar.progress
                }
                style={{
                    width: "80%",
                    height: 14,
                    alignSelf: "center",
                    backgroundColor: components.progressBar.track,
                }}
            />
        </View>
    );
}

function DayProgressRow({ completed, total, label }) {
    const { colors } = useTheme();
    const allDone = total > 0 && completed === total;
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
            <Text
                preset="label.sm"
                emphasized={allDone}
                color={allDone ? colors.state.success : colors.text.secondary}
            >
                {completed}/{total}
            </Text>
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
        mode === "past"
    );

    const [activeUpcomingKey, setActiveUpcomingKey] = useState(ALL_DATES_KEY);
    const [activePastKey, setActivePastKey] = useState(ALL_DATES_KEY);

    const [modalVisible, setModalVisible] = useState(false);
    const [isManualRefreshing, setIsManualRefreshing] = useState(false);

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
        if (mode !== "past") return;
        if (pastQuery.isLoading || pastQuery.isFetching) return;
        if (!activePastKey || activePastKey === ALL_DATES_KEY) return;
        const windowStart = dayjs(pastQuery.today).subtract(
            pastDaysBack,
            "day"
        );
        const daysFromEnd = dayjs(activePastKey).diff(windowStart, "day");
        if (daysFromEnd <= PREFETCH_THRESHOLD_DAYS) {
            loadMorePast(true);
        }
    }, [
        mode,
        activePastKey,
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

    const renderHomeworkGroups = (
        datesList,
        sourceMap,
        showDateHeader,
        showProgressBanner = true,
        showAddButton = false
    ) => {
        const renderAddButton = (isStandalone = false) =>
            showAddButton ? (
                <ExpressivePressable
                    variant="button"
                    radiusMorph={false}
                    accessibilityRole="button"
                    accessibilityLabel="Ajouter un devoir pour ce jour"
                    onPress={handleOpenCreate}
                    style={{
                        alignSelf: "stretch",
                        minHeight: touchTarget.min,
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: spacing.sm,
                        paddingVertical: spacing.smMd,
                        borderTopLeftRadius: isStandalone
                            ? radius.card
                            : radius.tile,
                        borderTopRightRadius: isStandalone
                            ? radius.card
                            : radius.tile,
                        borderBottomLeftRadius: radius.card,
                        borderBottomRightRadius: radius.card,
                        borderWidth: 1,
                        backgroundColor: withAlpha(
                            colors.brand.primary,
                            tint.soft
                        ),
                        borderColor: withAlpha(
                            colors.brand.primary,
                            tint.border
                        ),
                    }}
                >
                    <Plus
                        size={iconSize.sm}
                        strokeWidth={2.5}
                        color={colors.brand.primary}
                    />
                    <Text
                        preset="label.lg"
                        emphasized
                        color={colors.brand.primary}
                    >
                        Ajouter un devoir
                    </Text>
                </ExpressivePressable>
            ) : null;

        const groups = datesList
            .map((date) => {
                const all = Array.isArray(sourceMap[date])
                    ? sourceMap[date]
                    : [];
                const completed = all.filter(
                    (hw) => hw.isDone === "done"
                ).length;
                return { date, all, completed };
            })
            .filter((g) => g.all.length > 0);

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
                        Aucun devoir
                    </Text>
                    <Text
                        preset="body.sm"
                        color={colors.text.secondary}
                        align="center"
                    >
                        Rien de prévu.
                    </Text>
                    {renderAddButton(true)}
                </View>
            );
        }

        return (
            <View style={{ gap: spacing.lg }}>
                {groups.map(({ date, all, completed }) => (
                    <View key={date} style={{ gap: spacing.tileGap }}>
                        {showDateHeader ? (
                            <DayProgressRow
                                completed={completed}
                                total={all.length}
                                label={formatFrenchDate(date)}
                            />
                        ) : showProgressBanner ? (
                            <DayProgressBanner
                                completed={completed}
                                total={all.length}
                                date={date}
                            />
                        ) : null}
                        {all.map((hw, idx) => {
                            const key =
                                hw.customHomeworkMd5Key ?? `${date}-${hw.id}`;
                            return (
                                <HomeworkCardV2
                                    key={key}
                                    homework={hw}
                                    index={idx}
                                    totalCount={
                                        showAddButton
                                            ? all.length + 1
                                            : all.length
                                    }
                                    onToggleDone={handleToggleDone}
                                    onOpenDetails={handleOpenDetails}
                                />
                            );
                        })}
                        {renderAddButton(false)}
                    </View>
                ))}
            </View>
        );
    };

    const refetchPast = pastQuery.refetch;
    const handleManualRefresh = useCallback(async () => {
        setIsManualRefreshing(true);
        try {
            if (mode === "upcoming") {
                await refetchUpcoming();
            } else {
                await refetchPast();
            }
        } finally {
            setIsManualRefreshing(false);
        }
    }, [mode, refetchUpcoming, refetchPast]);

    const currentRefresh = {
        refreshing: isManualRefreshing,
        onRefresh: handleManualRefresh,
    };

    return (
        <View style={{ flex: 1, backgroundColor: colors.background.app }}>
            <HomeworkModalV2
                visible={modalVisible}
                defaultDate={defaultModalDate}
                onClose={() => setModalVisible(false)}
                onSubmit={handleModalSubmit}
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
                        paddingBottom: spacing.lg,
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
                                    Chargement impossible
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
                                    Aucun devoir
                                </Text>
                                <Text
                                    preset="body.md"
                                    color={colors.text.secondary}
                                    align="center"
                                >
                                    Rien à faire pour l'instant.
                                </Text>
                            </ContentFrame>
                        ) : (
                            <View style={{ gap: spacing.xl }}>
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
                                    }}
                                >
                                    {renderHomeworkGroups(
                                        activeUpcomingKey === ALL_DATES_KEY
                                            ? upcomingDates
                                            : [activeUpcomingKey],
                                        upcomingData,
                                        activeUpcomingKey === ALL_DATES_KEY,
                                        true,
                                        activeUpcomingKey !== ALL_DATES_KEY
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
                            <View style={{ gap: spacing.xl }}>
                                <HomeworkDatesRowV2
                                    dates={pastQuery.sortedHwDates}
                                    activeKey={activePastKey}
                                    onSelectKey={setActivePastKey}
                                    allLabel="Tous"
                                    showCompletionState={false}
                                    homeworksByDate={pastQuery.homeworksByDate}
                                    onLoadMore={loadMorePast}
                                    isLoadingMore={pastQuery.isFetching}
                                />

                                <ContentFrame
                                    style={{
                                        paddingHorizontal: screenX,
                                    }}
                                >
                                    {renderHomeworkGroups(
                                        activePastKey === ALL_DATES_KEY
                                            ? pastQuery.sortedHwDates
                                            : [activePastKey],
                                        pastQuery.homeworksByDate,
                                        activePastKey === ALL_DATES_KEY,
                                        false
                                    )}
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
