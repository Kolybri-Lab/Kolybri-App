import { Selector } from "@/components";
import { Text } from "@/components/core";
import { BoxMascot, ErrorMascot } from "@/components/svg";
import { ContentFrame, ExpressivePressable } from "@/components/ui";
import { DisciplineCard } from "@/features/grades/components/DisciplineCard";
import { GradesSkeleton } from "@/features/grades/components/GradesSkeleton";
import { HeroSummaryCard } from "@/features/grades/components/HeroSummaryCard";
import {
    computePeriodSimulationStats,
    formatDateCalculFr,
    formatGrade,
    type Grade,
    type Period,
    type SimulatedGrade,
    useGrades,
} from "@/features/grades";
import { useCustomDataStore } from "@/hooks/useCustomDataStore";
import { useHaptic } from "@/hooks/useHaptics";
import { useTheme } from "@/hooks/useThemeStore";
import { useUserStore } from "@/hooks/useUserStore";
import { routesNames } from "@/router/config/routesNames";
import { withAlpha } from "@/themes/color";
import { useResponsive } from "@/themes/responsive";
import {
    getTintAlpha,
    iconSize,
    motion,
    radius,
    spacing,
    touchTarget,
} from "@/themes/tokens";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Lock, Plus, RotateCcw } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Alert,
    Pressable,
    RefreshControl,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";
import Animated, {
    FadeIn,
    FadeOut,
    useReducedMotion,
} from "react-native-reanimated";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { GradeDetailModal } from "@/features/grades/components/GradeDetailModal";
import { SimulateGradeModal } from "@/features/grades/components/SimulateGradeModal";
import { GradeDetailsScreen } from "./GradeDetailsScreen";

// Types & constants

interface PeriodOption {
    value: string;
    label: string;
}

interface SimModalTarget {
    disciplineCode: string | null;
    subDisciplineCode: string;
    editingSim?: SimulatedGrade | null;
}

interface SelectedGradeDetail {
    grade: Grade;
    disciplineAverage: number | null;
}

const NativeStack = createNativeStackNavigator();

// GradesContent

function GradesContent() {
    const { colors, isDark } = useTheme();
    const tint = getTintAlpha(isDark);
    const reducedMotion = useReducedMotion();
    const { screenX, isCompact, headerBtnSize } = useResponsive();
    const insets = useSafeAreaInsets();
    const hapticLight = useHaptic("light");
    const token = useUserStore((s) => s.token);
    const simulatedGrades = useCustomDataStore((s) => s.simulatedGrades);
    const removeSimulatedGrade = useCustomDataStore(
        (s) => s.removeSimulatedGrade
    );

    const { data, state, isRefetching, refetch } = useGrades(token);

    const [selectedPeriodCode, setSelectedPeriodCode] = useState<string | null>(
        null
    );
    const [expandedDiscCode, setExpandedDiscCode] = useState<string | null>(
        null
    );
    const [subFilters, setSubFilters] = useState<Record<string, string>>({});
    const [selectedDetail, setSelectedDetail] =
        useState<SelectedGradeDetail | null>(null);
    const [simModalTarget, setSimModalTarget] = useState<SimModalTarget | null>(
        null
    );

    // Keep user's selected period across refetches / theme toggles
    useEffect(() => {
        if (!data || data.periods.length === 0) return;
        setSelectedPeriodCode((prev) =>
            prev && data.periodsByCode[prev] ? prev : data.defaultPeriodCode
        );
    }, [data]);

    const activePeriod = useMemo<Period | null>(() => {
        if (!data) return null;
        if (selectedPeriodCode && data.periodsByCode[selectedPeriodCode]) {
            return data.periodsByCode[selectedPeriodCode];
        }
        return data.defaultPeriodCode
            ? data.periodsByCode[data.defaultPeriodCode] ?? null
            : data.periods[0] ?? null;
    }, [data, selectedPeriodCode]);

    const periodOptions = useMemo<PeriodOption[]>(
        () =>
            (data?.periods ?? []).map((p) => ({
                value: p.code,
                label: p.dropdownLabel,
            })),
        [data]
    );

    const periodSims = useMemo<SimulatedGrade[]>(() => {
        if (!activePeriod) return [];
        return (simulatedGrades as SimulatedGrade[]).filter(
            (s) => s.periodCode === activePeriod.code
        );
    }, [simulatedGrades, activePeriod]);

    const targetScale = data?.parametrage.moyenneSur ?? 20;
    const dateCalculLabel = activePeriod
        ? formatDateCalculFr(activePeriod.dateCalcul)
        : null;

    const simStats = useMemo(
        () =>
            computePeriodSimulationStats(activePeriod, periodSims, targetScale),
        [activePeriod, periodSims, targetScale]
    );

    const handleSelectPeriod = useCallback((option: PeriodOption) => {
        setSelectedPeriodCode(option.value);
        setExpandedDiscCode(null);
        setSubFilters({});
    }, []);

    const handleToggleDisc = useCallback((code: string) => {
        setExpandedDiscCode((prev) => (prev === code ? null : code));
    }, []);

    const handleSelectSub = useCallback((discCode: string, subCode: string) => {
        setSubFilters((prev) => ({ ...prev, [discCode]: subCode }));
    }, []);

    const handleOpenGrade = useCallback(
        (grade: Grade, disciplineAverage: number | null) => {
            hapticLight();
            setSelectedDetail({ grade, disciplineAverage });
        },
        [hapticLight]
    );

    const handleOpenSimulate = useCallback(
        (disciplineCode: string | null, subDisciplineCode = "") => {
            setSimModalTarget({
                disciplineCode,
                subDisciplineCode,
                editingSim: null,
            });
        },
        []
    );

    const handleEditSim = useCallback((sim: SimulatedGrade) => {
        setSimModalTarget({
            disciplineCode: sim.disciplineCode,
            subDisciplineCode: sim.subDisciplineCode ?? "",
            editingSim: sim,
        });
    }, []);

    // Period-scoped reset (NEVER call clearSimulatedGrades which wipes all periods!)
    const handleResetPeriodSims = useCallback(() => {
        if (periodSims.length === 0) return;
        Alert.alert(
            "Effacer les simulations ?",
            `Supprimer les ${periodSims.length} simulation${periodSims.length > 1 ? "s" : ""} de cette période ?`,
            [
                { text: "Annuler", style: "cancel" },
                {
                    text: "Effacer",
                    style: "destructive",
                    onPress: () => {
                        for (const sim of periodSims) {
                            removeSimulatedGrade(sim.id);
                        }
                    },
                },
            ]
        );
    }, [periodSims, removeSimulatedGrade]);

    // Fullscreen States
    if (state.status === "loading") {
        return <GradesSkeleton />;
    }

    if (state.status === "error") {
        return (
            <View
                style={[
                    styles.centeredState,
                    { backgroundColor: colors.background.app },
                ]}
            >
                <ErrorMascot size={260} />
                <Text preset="title.lg" emphasized align="center">
                    Impossible de charger les notes
                </Text>
                <Text
                    preset="body.md"
                    align="center"
                    color={colors.text.secondary}
                >
                    {state.errorKind === "corrupted"
                        ? "Les données reçues semblent corrompues."
                        : state.error?.message ||
                          "Une erreur est survenue lors du chargement des notes."}
                </Text>
                <ExpressivePressable
                    variant="button"
                    rippleColor={colors.text.onBrand}
                    accessibilityRole="button"
                    accessibilityLabel="Réessayer le chargement des notes"
                    onPress={() => {
                        void refetch();
                    }}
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
            </View>
        );
    }

    if (state.status === "empty" || !activePeriod) {
        return (
            <ScrollView
                style={{ backgroundColor: colors.background.app }}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={isRefetching}
                        onRefresh={() => {
                            void refetch();
                        }}
                        tintColor={colors.brand.primary}
                        colors={[colors.brand.primary]}
                        progressViewOffset={insets.top}
                    />
                }
                contentContainerStyle={styles.centeredScrollState}
            >
                <BoxMascot size={260} />
                <Text preset="title.lg" emphasized align="center">
                    Aucune note pour le moment
                </Text>
                <Text
                    preset="body.md"
                    align="center"
                    color={colors.text.secondary}
                >
                    Tes notes apparaîtront ici dès qu'elles seront publiées.
                </Text>
            </ScrollView>
        );
    }

    return (
        <SafeAreaView
            edges={["top"]}
            style={[
                styles.screenRoot,
                { backgroundColor: colors.background.app },
            ]}
        >
            <ContentFrame style={{ paddingHorizontal: screenX }}>
                <View style={styles.headerRow}>
                    <View style={styles.headerSelectorWrap}>
                        {periodOptions.length > 0 ? (
                            <Selector<PeriodOption>
                                type="dropdown"
                                options={periodOptions}
                                value={
                                    periodOptions.find(
                                        (o) => o.value === activePeriod.code
                                    ) ?? periodOptions[0]
                                }
                                onSelect={handleSelectPeriod}
                            />
                        ) : null}
                        {activePeriod.isClosed && !activePeriod.isAnnual ? (
                            <View
                                style={[
                                    styles.headerClosedBadge,
                                    { backgroundColor: colors.surface.default },
                                ]}
                            >
                                <Lock
                                    size={iconSize.xs}
                                    color={colors.text.secondary}
                                />
                                {!isCompact ? (
                                    <Text
                                        preset="label.sm"
                                        emphasized
                                        color={colors.text.secondary}
                                        oneLine
                                    >
                                        Clôturée
                                    </Text>
                                ) : null}
                            </View>
                        ) : null}
                    </View>

                    <View style={styles.headerActions}>
                        {periodSims.length > 0 ? (
                            <Animated.View
                                entering={
                                    reducedMotion
                                        ? undefined
                                        : FadeIn.duration(motion.duration.fast)
                                }
                                exiting={
                                    reducedMotion
                                        ? undefined
                                        : FadeOut.duration(motion.duration.fast)
                                }
                            >
                                <View>
                                    <ExpressivePressable
                                        variant="icon"
                                        radiusMorph={[
                                            headerBtnSize / 2,
                                            radius.input,
                                        ]}
                                        onPress={handleResetPeriodSims}
                                        hitSlop={4}
                                        accessibilityRole="button"
                                        accessibilityLabel="Réinitialiser les simulations"
                                        style={[
                                            styles.headerCircleBtn,
                                            {
                                                width: headerBtnSize,
                                                height: headerBtnSize,
                                                backgroundColor:
                                                    colors.surface.default,
                                                borderWidth: 1,
                                                borderColor: withAlpha(
                                                    colors.state.warning,
                                                    tint.border
                                                ),
                                            },
                                        ]}
                                    >
                                        <RotateCcw
                                            size={iconSize.sm}
                                            color={colors.state.warning}
                                        />
                                    </ExpressivePressable>
                                    <View
                                        pointerEvents="none"
                                        style={[
                                            styles.simCountBadge,
                                            {
                                                backgroundColor:
                                                    colors.brand.primary,
                                            },
                                        ]}
                                    >
                                        <Text
                                            preset="label.sm"
                                            emphasized
                                            color={colors.text.onBrand}
                                        >
                                            {periodSims.length}
                                        </Text>
                                    </View>
                                </View>
                            </Animated.View>
                        ) : null}

                        <ExpressivePressable
                            variant="icon"
                            radiusMorph={[headerBtnSize / 2, radius.input]}
                            hitSlop={4}
                            onPress={() => {
                                handleOpenSimulate(null, "");
                            }}
                            accessibilityRole="button"
                            accessibilityLabel="Simuler une note"
                            style={[
                                styles.headerCircleBtn,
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
                    </View>
                </View>
            </ContentFrame>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={[
                    styles.scrollContent,
                    { paddingHorizontal: screenX },
                ]}
                refreshControl={
                    <RefreshControl
                        refreshing={isRefetching}
                        onRefresh={() => {
                            void refetch();
                        }}
                        tintColor={colors.brand.primary}
                        colors={[colors.brand.primary]}
                    />
                }
            >
                <ContentFrame>
                    <HeroSummaryCard
                        period={activePeriod}
                        periodProjection={simStats.period}
                        simulatedStreak={simStats.simulatedStreak}
                        streakDelta={simStats.streakDelta}
                    />

                    <View style={styles.subjectsContainer}>
                        {activePeriod.groups.map((group, gIdx) => {
                            const groupProj = simStats.byGroup[group.id];
                            const hasGroupSim = Boolean(
                                groupProj &&
                                    groupProj.simCount > 0 &&
                                    groupProj.simulated !== null
                            );
                            return (
                                <View key={group.id} style={styles.groupBlock}>
                                    <View
                                        style={[
                                            styles.groupHeader,
                                            gIdx === 0 &&
                                                styles.groupHeaderFirst,
                                        ]}
                                    >
                                        <Text
                                            preset="title.sm"
                                            emphasized
                                            uppercase
                                            color={colors.text.primary}
                                            oneLine
                                            style={styles.flexShrinkOne}
                                        >
                                            {group.libelle}
                                        </Text>
                                        <View style={styles.groupAvgRow}>
                                            <Text
                                                preset="label.sm"
                                                emphasized={
                                                    group.isNamedGroup &&
                                                    group.realAverage !== null
                                                }
                                                color={
                                                    group.isNamedGroup &&
                                                    group.realAverage !== null
                                                        ? colors.text.primary
                                                        : colors.text.secondary
                                                }
                                            >
                                                {group.isNamedGroup &&
                                                group.realAverage !== null
                                                    ? formatGrade(
                                                          group.realAverage
                                                      )
                                                    : `${group.disciplines.length} matière${group.disciplines.length > 1 ? "s" : ""}`}
                                            </Text>
                                            {group.isNamedGroup &&
                                            hasGroupSim ? (
                                                <Text
                                                    preset="label.sm"
                                                    emphasized
                                                    color={
                                                        (groupProj?.delta ??
                                                            0) >= 0
                                                            ? colors.state
                                                                  .success
                                                            : colors.state
                                                                  .warning
                                                    }
                                                >
                                                    →{" "}
                                                    {formatGrade(
                                                        groupProj?.simulated
                                                    )}
                                                </Text>
                                            ) : null}
                                        </View>
                                    </View>
                                    <View style={styles.discCardsStack}>
                                        {group.disciplines.map((disc) => (
                                            <DisciplineCard
                                                key={`${activePeriod.code}-${disc.code}-${disc.id}`}
                                                discipline={disc}
                                                targetScale={targetScale}
                                                isExpanded={
                                                    expandedDiscCode ===
                                                    disc.code
                                                }
                                                activeSubCode={
                                                    subFilters[disc.code] ?? ""
                                                }
                                                projection={
                                                    simStats.byDiscipline[
                                                        disc.code
                                                    ]
                                                }
                                                subProjections={
                                                    simStats.bySubDiscipline
                                                }
                                                sims={periodSims.filter(
                                                    (s) =>
                                                        s.disciplineCode ===
                                                        disc.code
                                                )}
                                                onToggle={handleToggleDisc}
                                                onSelectSub={handleSelectSub}
                                                onOpenGrade={handleOpenGrade}
                                                onOpenSimulate={
                                                    handleOpenSimulate
                                                }
                                                onEditSim={handleEditSim}
                                            />
                                        ))}
                                    </View>
                                </View>
                            );
                        })}
                </View>

                    {dateCalculLabel ? (
                        <Text
                            preset="label.sm"
                            color={colors.text.secondary}
                            align="center"
                            style={styles.dateCalculFooter}
                        >
                            Moyennes de classe calculées le {dateCalculLabel}
                        </Text>
                    ) : null}
                </ContentFrame>
            </ScrollView>

            {/* Conditionally Mounted Modals */}
            {selectedDetail ? (
                <GradeDetailModal
                    grade={selectedDetail.grade}
                    disciplineAverage={selectedDetail.disciplineAverage}
                    onClose={() => setSelectedDetail(null)}
                />
            ) : null}

            {simModalTarget ? (
                <SimulateGradeModal
                    visible
                    period={activePeriod}
                    targetScale={targetScale}
                    existingPeriodSims={periodSims}
                    initialDisciplineCode={simModalTarget.disciplineCode}
                    initialSubDisciplineCode={simModalTarget.subDisciplineCode}
                    editingSim={simModalTarget.editingSim ?? null}
                    onClose={() => setSimModalTarget(null)}
                />
            ) : null}
        </SafeAreaView>
    );
}

// Stack navigator export

export default function GradesScreen() {
    const {
        client: {
            grades: { content, details },
        },
    } = routesNames;

    return (
        <NativeStack.Navigator
            initialRouteName={content}
            screenOptions={{ headerShown: false, animation: "fade" }}
        >
            <NativeStack.Screen name={content} component={GradesContent} />
            <NativeStack.Screen
                name={details}
                component={GradeDetailsScreen}
            />
        </NativeStack.Navigator>
    );
}

// Styles

const styles = StyleSheet.create({
    screenRoot: { flex: 1 },
    flexShrinkOne: { flexShrink: 1 },
    centeredState: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: spacing.lg,
        gap: spacing.smMd,
    },
    centeredScrollState: {
        flexGrow: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: spacing.lg,
        gap: spacing.smMd,
    },
    retryBtn: {
        minHeight: touchTarget.min,
        justifyContent: "center",
        paddingHorizontal: spacing.mdLg,
        paddingVertical: spacing.smMd,
        borderRadius: radius.input,
        marginTop: spacing.xs,
    },

    headerRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: spacing.sm,
        marginTop: spacing.mdLg,
        marginBottom: spacing.heroGap,
    },
    headerSelectorWrap: {
        flex: 1,
        minWidth: 0,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
    },
    headerClosedBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.xs,
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.xs,
        borderRadius: radius.pill,
        flexShrink: 0,
    },
    headerActions: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
        flexShrink: 0,
    },
    headerCircleBtn: {
        width: 40,
        height: 40,
        borderRadius: radius.pill,
        alignItems: "center",
        justifyContent: "center",
    },
    simCountBadge: {
        position: "absolute",
        top: -2,
        right: -2,
        minWidth: 16,
        height: 16,
        borderRadius: radius.pill,
        paddingHorizontal: spacing.xs,
        alignItems: "center",
        justifyContent: "center",
    },

    scrollContent: {
        paddingBottom: spacing.xl,
    },
    dateCalculFooter: {
        marginTop: spacing.sectionGap,
        opacity: 0.72,
    },

    // Groups & Cards
    subjectsContainer: { gap: spacing.xs },
    groupBlock: { gap: spacing.tileGap },
    groupHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "baseline",
        paddingHorizontal: spacing.sm,
        marginTop: spacing.sectionGap,
    },
    groupHeaderFirst: { marginTop: 0 },
    groupAvgRow: { flexDirection: "row", alignItems: "baseline", gap: spacing.sm },
    discCardsStack: { gap: spacing.cardGap },
});
