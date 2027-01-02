import { Selector, Text } from "@/components";
import { KolybriFreeLottie } from "@/components/lottie";
import { ProgressBar } from "@/components/progression/ProgressBar";
import { ErrorMascot } from "@/components/svg";
import { ContentFrame, ExpressivePressable } from "@/components/ui";
import { motivationSentences } from "@/constants/features/homeworksConfig";
import { useHomeworks, usePastHomeworks, type Homework } from "@/features/homeworks";
import {
    ALL_DATES_KEY,
    HomeworkCard,
    HomeworkDatesRow,
    HomeworkModal,
} from "@/features/homeworks/components";
import {
    serializeHomework,
    sortHomeworks,
} from "@/features/homeworks/utils/homeworks";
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
import Plus from "lucide-react-native/icons/plus";
import { useCallback, useMemo, useRef, useState, type ComponentRef } from "react";
import {
    ActivityIndicator,
    RefreshControl,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type HomeworkModeId = "upcoming" | "past";

interface ModeOption {
    id: HomeworkModeId;
    name: string;
}

const MODE_OPTIONS: ModeOption[] = [
    { id: "upcoming", name: "Devoirs" },
    { id: "past", name: "Passés" },
];

const DEFAULT_PAST_DAYS = 14;
const PAST_DAYS_STEP = 7;

type MotivationBucket = keyof typeof motivationSentences;

function getMotivationBucket(progression: number): MotivationBucket {
    if (progression === 0) return 0;
    if (progression < 0.25) return 0.25;
    if (progression < 0.5) return 0.5;
    if (progression < 1) return 0.75;
    return 1;
}

interface DayProgressBannerProps {
    completed: number;
    total: number;
    date: string;
}

function DayProgressBanner({ completed, total, date }: DayProgressBannerProps) {
    const { colors, components } = useTheme();
    const progression = total > 0 ? Math.round((completed / total) * 100) / 100 : 0;
    const bucket = getMotivationBucket(progression);

    const sentence = useMemo(() => {
        const list = motivationSentences[bucket];
        if (!Array.isArray(list) || list.length === 0) return "";
        const seed = `${bucket}:${date}`;
        let hash = 0;
        for (let i = 0; i < seed.length; i++) {
            hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
        }
        return list[hash % list.length];
    }, [bucket, date]);

    const allDone = total > 0 && completed === total;

    return (
        <View style={styles.progressBanner}>
            {!!sentence && (
                <Text preset="body.lg" align="center" color={colors.text.primary}>
                    {sentence}
                </Text>
            )}
            <ProgressBar
                progression={progression}
                minWidth={10}
                color={
                    allDone ? colors.state.success : components.progressBar.progress
                }
                style={[
                    styles.progressBar,
                    { backgroundColor: components.progressBar.track },
                ]}
            />
        </View>
    );
}

interface DayProgressRowProps {
    completed: number;
    total: number;
    label: string;
}

function DayProgressRow({ completed, total, label }: DayProgressRowProps) {
    const { colors } = useTheme();
    const allDone = total > 0 && completed === total;

    return (
        <View style={styles.dayProgressRow}>
            <Text
                preset="title.sm"
                emphasized
                uppercase
                oneLine
                style={styles.flexOne}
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

interface AddHomeworkTileProps {
    isStandalone: boolean;
    onPress: () => void;
}

function AddHomeworkTile({ isStandalone, onPress }: AddHomeworkTileProps) {
    const { colors, isDark } = useTheme();
    const tint = getTintAlpha(isDark);

    return (
        <ExpressivePressable
            variant="button"
            radiusMorph={false}
            accessibilityRole="button"
            accessibilityLabel="Ajouter un devoir pour ce jour"
            onPress={onPress}
            style={[
                styles.addTile,
                {
                    borderTopLeftRadius: isStandalone ? radius.card : radius.tile,
                    borderTopRightRadius: isStandalone ? radius.card : radius.tile,
                    backgroundColor: withAlpha(colors.brand.primary, tint.soft),
                    borderColor: withAlpha(colors.brand.primary, tint.border),
                },
            ]}
        >
            <Plus
                size={iconSize.sm}
                strokeWidth={2.5}
                color={colors.brand.primary}
            />
            <Text preset="label.lg" emphasized color={colors.brand.primary}>
                Ajouter un devoir
            </Text>
        </ExpressivePressable>
    );
}

interface HomeworkGroupsProps {
    datesList: string[];
    sourceMap: Record<string, Homework[]>;
    showDateHeader: boolean;
    showProgressBanner?: boolean;
    showAddButton?: boolean;
    onToggleDone: (homework: Homework) => void;
    onOpenDetails: (homework: Homework) => void;
    onAddPress: () => void;
}

function HomeworkGroups({
    datesList,
    sourceMap,
    showDateHeader,
    showProgressBanner = true,
    showAddButton = false,
    onToggleDone,
    onOpenDetails,
    onAddPress,
}: HomeworkGroupsProps) {
    const { colors } = useTheme();

    const groups = datesList
        .map((date) => {
            const raw = Array.isArray(sourceMap[date]) ? sourceMap[date] : [];
            const all = sortHomeworks(raw);
            const completed = all.filter((hw) => hw.isDone === "done").length;
            return { date, all, completed };
        })
        .filter((g) => g.all.length > 0);

    if (groups.length === 0) {
        return (
            <View style={styles.emptyGroup}>
                <Text preset="title.md" emphasized align="center">
                    Aucun devoir
                </Text>
                <Text preset="body.sm" color={colors.text.secondary} align="center">
                    Rien de prévu.
                </Text>
                {showAddButton && (
                    <AddHomeworkTile isStandalone onPress={onAddPress} />
                )}
            </View>
        );
    }

    return (
        <View style={styles.groupsContainer}>
            {groups.map(({ date, all, completed }) => (
                <View key={date} style={styles.groupBlock}>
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
                    {all.map((hw, idx) => (
                        <HomeworkCard
                            key={hw.customHomeworkMd5Key ?? `${date}-${hw.id}`}
                            homework={hw}
                            index={idx}
                            totalCount={showAddButton ? all.length + 1 : all.length}
                            onToggleDone={onToggleDone}
                            onOpenDetails={onOpenDetails}
                        />
                    ))}
                    {showAddButton && (
                        <AddHomeworkTile isStandalone={false} onPress={onAddPress} />
                    )}
                </View>
            ))}
        </View>
    );
}

export default function HomeworksContent() {
    const navigation = useNavigation<any>();
    const { colors, isDark } = useTheme();
    const { screenX, headerBtnSize, ms } = useResponsive();
    const token = useUserStore((state) => state.token);

    const {
        data: upcomingData,
        state: upcomingState,
        refetch: refetchUpcoming,
        toggleHomework,
    } = useHomeworks(token);

    const addCustomHomework = useCustomDataStore((state) => state.addCustomHomework);
    const toggleCustomHomeworkDone = useCustomDataStore(
        (state) => state.toggleCustomHomeworkDone
    );

    const [modeOption, setModeOption] = useState<ModeOption>(MODE_OPTIONS[0]);
    const mode = modeOption.id;

    const [pastDaysBack, setPastDaysBack] = useState(DEFAULT_PAST_DAYS);
    const pastQuery = usePastHomeworks(token, pastDaysBack, mode === "past");

    const [activeUpcomingKey, setActiveUpcomingKey] = useState(ALL_DATES_KEY);
    const [activePastKey, setActivePastKey] = useState(ALL_DATES_KEY);

    const [modalVisible, setModalVisible] = useState(false);
    const [isManualRefreshing, setIsManualRefreshing] = useState(false);

    const freeAnimRef = useRef<ComponentRef<typeof KolybriFreeLottie>>(null);

    const handleLoadMorePast = useCallback(() => {
        if (pastQuery.isFetching) return;
        setPastDaysBack((d) => d + PAST_DAYS_STEP);
    }, [pastQuery.isFetching]);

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
        (hw: Homework) => {
            if (hw.isCustom) {
                toggleCustomHomeworkDone(hw.id);
            } else {
                toggleHomework({ id: hw.id, state: hw.isDone !== "done" });
            }
        },
        [toggleCustomHomeworkDone, toggleHomework]
    );

    const handleOpenDetails = useCallback(
        (hw: Homework) => {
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
        (hw: Homework) => {
            addCustomHomework(hw);
        },
        [addCustomHomework]
    );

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

    const defaultModalDate =
        mode === "upcoming" && activeUpcomingKey !== ALL_DATES_KEY
            ? activeUpcomingKey
            : upcomingDates[0];

    return (
        <View style={[styles.root, { backgroundColor: colors.background.app }]}>
            {modalVisible && (
                <HomeworkModal
                    visible={modalVisible}
                    defaultDate={defaultModalDate}
                    onClose={() => setModalVisible(false)}
                    onSubmit={handleModalSubmit}
                />
            )}

            <ContentFrame
                style={[styles.headerFrame, { paddingHorizontal: screenX }]}
            >
                <SafeAreaView edges={["top"]} style={styles.headerRow}>
                    <Selector
                        type="dropdown"
                        options={MODE_OPTIONS}
                        value={modeOption}
                        minWidth={150}
                        onSelect={(opt: ModeOption) => {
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
                        style={[
                            styles.headerAddBtn,
                            {
                                width: headerBtnSize,
                                height: headerBtnSize,
                                backgroundColor: colors.surface.default,
                            },
                        ]}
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
                refreshControl={
                    <RefreshControl
                        refreshing={isManualRefreshing}
                        onRefresh={handleManualRefresh}
                    />
                }
                contentContainerStyle={styles.scrollContent}
            >
                {mode === "upcoming" && (
                    <>
                        {upcomingState.status === "loading" ? (
                            <View style={styles.loadingState}>
                                <ActivityIndicator
                                    size="large"
                                    color={colors.brand.primary}
                                />
                            </View>
                        ) : upcomingState.status === "error" ? (
                            <ContentFrame style={styles.centeredState}>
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
                                    style={[
                                        styles.retryBtn,
                                        { backgroundColor: colors.brand.primary },
                                    ]}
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
                                style={[
                                    styles.centeredState,
                                    styles.emptyMascotState,
                                ]}
                            >
                                <ExpressivePressable
                                    variant="icon"
                                    disableRipple
                                    radiusMorph={false}
                                    accessibilityRole="button"
                                    accessibilityLabel="Mascotte Kolybri"
                                    onPress={() => freeAnimRef.current?.play(10, 60)}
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
                                <Text preset="headline.sm" emphasized align="center">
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
                            <View style={styles.modeContent}>
                                <HomeworkDatesRow
                                    dates={upcomingDates}
                                    activeKey={activeUpcomingKey}
                                    onSelectKey={setActiveUpcomingKey}
                                    allLabel="À venir"
                                    homeworksByDate={upcomingData}
                                />

                                <ContentFrame style={{ paddingHorizontal: screenX }}>
                                    <HomeworkGroups
                                        datesList={
                                            activeUpcomingKey === ALL_DATES_KEY
                                                ? upcomingDates
                                                : [activeUpcomingKey]
                                        }
                                        sourceMap={upcomingData}
                                        showDateHeader={
                                            activeUpcomingKey === ALL_DATES_KEY
                                        }
                                        showProgressBanner
                                        showAddButton={
                                            activeUpcomingKey !== ALL_DATES_KEY
                                        }
                                        onToggleDone={handleToggleDone}
                                        onOpenDetails={handleOpenDetails}
                                        onAddPress={handleOpenCreate}
                                    />
                                </ContentFrame>
                            </View>
                        )}
                    </>
                )}

                {mode === "past" && (
                    <>
                        {pastQuery.isLoading ? (
                            <View style={styles.loadingState}>
                                <ActivityIndicator
                                    size="large"
                                    color={colors.brand.primary}
                                />
                            </View>
                        ) : pastQuery.isError ? (
                            <ContentFrame style={styles.centeredState}>
                                <ErrorMascot size={ms(240)} />
                                <Text preset="title.lg" emphasized align="center">
                                    Chargement impossible
                                </Text>
                                <Text
                                    preset="body.md"
                                    color={colors.text.secondary}
                                    align="center"
                                >
                                    {pastQuery.error?.message ||
                                        "Vérifie ta connexion et réessaie."}
                                </Text>
                                <ExpressivePressable
                                    variant="button"
                                    rippleColor={colors.text.onBrand}
                                    onPress={() => pastQuery.refetchFailed()}
                                    style={[
                                        styles.retryBtn,
                                        { backgroundColor: colors.brand.primary },
                                    ]}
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
                        ) : pastQuery.sortedHwDates.length === 0 ? (
                            <ContentFrame
                                style={[
                                    styles.emptyPast,
                                    { paddingHorizontal: screenX },
                                ]}
                            >
                                <Text preset="title.md" emphasized align="center">
                                    Aucun devoir sur les {pastDaysBack} derniers
                                    jours
                                </Text>
                                <ExpressivePressable
                                    variant="button"
                                    onPress={handleLoadMorePast}
                                    style={[
                                        styles.loadMoreFallbackBtn,
                                        {
                                            backgroundColor: colors.surface.default,
                                        },
                                    ]}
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
                            <View style={styles.modeContent}>
                                <HomeworkDatesRow
                                    dates={pastQuery.sortedHwDates}
                                    activeKey={activePastKey}
                                    onSelectKey={setActivePastKey}
                                    allLabel="Tous"
                                    showCompletionState={false}
                                    homeworksByDate={pastQuery.homeworksByDate}
                                    onLoadMore={handleLoadMorePast}
                                    isLoadingMore={pastQuery.isFetching}
                                />

                                {pastQuery.hasPartialError && (
                                    <ContentFrame
                                        style={{ paddingHorizontal: screenX }}
                                    >
                                        <View
                                            style={[
                                                styles.partialErrorBanner,
                                                {
                                                    backgroundColor: withAlpha(
                                                        colors.state.warning,
                                                        isDark ? 0.16 : 0.12
                                                    ),
                                                },
                                            ]}
                                        >
                                            <Text
                                                preset="body.sm"
                                                color={colors.text.primary}
                                                style={styles.flexOne}
                                            >
                                                {pastQuery.error?.message ||
                                                    "Certains jours n'ont pas pu être chargés."}
                                            </Text>
                                            <ExpressivePressable
                                                variant="button"
                                                disabled={pastQuery.isFetching}
                                                onPress={() =>
                                                    pastQuery.refetchFailed()
                                                }
                                                style={[
                                                    styles.partialRetryBtn,
                                                    {
                                                        backgroundColor:
                                                            colors.state.warning,
                                                        opacity: pastQuery.isFetching
                                                            ? 0.6
                                                            : 1,
                                                    },
                                                ]}
                                            >
                                                <Text
                                                    preset="label.sm"
                                                    emphasized
                                                    color={colors.text.onBrand}
                                                >
                                                    Réessayer
                                                </Text>
                                            </ExpressivePressable>
                                        </View>
                                    </ContentFrame>
                                )}

                                <ContentFrame style={{ paddingHorizontal: screenX }}>
                                    <HomeworkGroups
                                        datesList={
                                            activePastKey === ALL_DATES_KEY
                                                ? pastQuery.sortedHwDates
                                                : [activePastKey]
                                        }
                                        sourceMap={pastQuery.homeworksByDate}
                                        showDateHeader={
                                            activePastKey === ALL_DATES_KEY
                                        }
                                        showProgressBanner={false}
                                        showAddButton={false}
                                        onToggleDone={handleToggleDone}
                                        onOpenDetails={handleOpenDetails}
                                        onAddPress={handleOpenCreate}
                                    />
                                </ContentFrame>
                            </View>
                        )}
                    </>
                )}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
    },
    flexOne: {
        flex: 1,
    },
    headerFrame: {
        zIndex: 50,
    },
    headerRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingTop: spacing.md,
        paddingBottom: spacing.lg,
        gap: spacing.smMd,
    },
    headerAddBtn: {
        borderRadius: radius.pill,
        alignItems: "center",
        justifyContent: "center",
    },
    scrollContent: {
        flexGrow: 1,
        paddingBottom: spacing.xxl,
    },
    modeContent: {
        gap: spacing.xl,
    },
    progressBanner: {
        paddingBottom: spacing.md,
        gap: spacing.sm,
    },
    progressBar: {
        width: "80%",
        height: 14,
        alignSelf: "center",
    },
    dayProgressRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: spacing.sm,
        gap: spacing.sm,
    },
    addTile: {
        alignSelf: "stretch",
        minHeight: touchTarget.min,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: spacing.sm,
        paddingVertical: spacing.smMd,
        borderBottomLeftRadius: radius.card,
        borderBottomRightRadius: radius.card,
        borderWidth: 1,
    },
    groupsContainer: {
        gap: spacing.lg,
    },
    groupBlock: {
        gap: spacing.tileGap,
    },
    emptyGroup: {
        paddingVertical: spacing.xl,
        alignItems: "center",
        gap: spacing.sm,
    },
    loadingState: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        paddingVertical: spacing.xxl,
    },
    centeredState: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        paddingHorizontal: spacing.xl,
        gap: spacing.smMd,
    },
    emptyMascotState: {
        paddingBottom: spacing.xl,
    },
    retryBtn: {
        minHeight: touchTarget.comfortable,
        paddingHorizontal: spacing.lg,
        borderRadius: radius.input,
        alignItems: "center",
        justifyContent: "center",
        marginTop: spacing.xs,
    },
    emptyPast: {
        paddingTop: spacing.xl,
        alignItems: "center",
        gap: spacing.smMd,
    },
    loadMoreFallbackBtn: {
        minHeight: touchTarget.min,
        paddingHorizontal: spacing.mdLg,
        borderRadius: radius.input,
        alignItems: "center",
        justifyContent: "center",
    },
    partialErrorBanner: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.smMd,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.smMd,
        borderRadius: radius.card,
    },
    partialRetryBtn: {
        minHeight: touchTarget.min,
        paddingHorizontal: spacing.md,
        borderRadius: radius.pill,
        alignItems: "center",
        justifyContent: "center",
    },
});
