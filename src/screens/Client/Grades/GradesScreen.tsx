import { Selector } from "@/components";
import { Text } from "@/components/core";
import { BoxMascot, ErrorMascot } from "@/components/svg";
import { DisciplineCard } from "@/features/grades/components/DisciplineCard";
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
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Lock, Plus, RotateCcw } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Pressable,
    RefreshControl,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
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
    const { colors } = useTheme();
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
        return (
            <View
                style={[
                    styles.centeredState,
                    { backgroundColor: colors.background.app },
                ]}
            >
                <ActivityIndicator size="large" color={colors.brand.primary} />
                <Text preset="body.md" color={colors.text.secondary}>
                    Chargement des notes...
                </Text>
            </View>
        );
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
                <Text preset="heading.section" weight="bold" align="center">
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
                <Pressable
                    onPress={() => {
                        void refetch();
                    }}
                    style={[
                        styles.retryBtn,
                        { backgroundColor: colors.brand.primary },
                    ]}
                >
                    <Text preset="control.sm" color={colors.text.onBrand}>
                        Réessayer
                    </Text>
                </Pressable>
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
                <Text preset="heading.section" weight="bold" align="center">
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
            {/* Header Option A (TimetableContent DNA) */}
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
                            <Lock size={11} color={colors.text.secondary} />
                            <Text
                                preset="meta.sm"
                                size={11}
                                weight="semibold"
                                color={colors.text.secondary}
                                maxFontSizeMultiplier={1.1}
                                oneLine
                            >
                                Clôturée
                            </Text>
                        </View>
                    ) : null}
                </View>

                <View style={styles.headerActions}>
                    {periodSims.length > 0 ? (
                        <Animated.View
                            entering={FadeIn.duration(160)}
                            exiting={FadeOut.duration(120)}
                        >
                            <Pressable
                                onPress={handleResetPeriodSims}
                                accessibilityRole="button"
                                accessibilityLabel="Réinitialiser les simulations"
                                style={({ pressed }) => [
                                    styles.headerCircleBtn,
                                    {
                                        backgroundColor: colors.surface.default,
                                        borderWidth: 1,
                                        borderColor: withAlpha(
                                            colors.state.warning,
                                            0.28
                                        ),
                                        opacity: pressed ? 0.72 : 1,
                                    },
                                ]}
                            >
                                <RotateCcw
                                    size={18}
                                    color={colors.state.warning}
                                />
                                <View
                                    style={[
                                        styles.simCountBadge,
                                        {
                                            backgroundColor:
                                                colors.brand.primary,
                                        },
                                    ]}
                                >
                                    <Text
                                        preset="meta.sm"
                                        size={10}
                                        weight="bold"
                                        color={colors.text.onBrand}
                                        maxFontSizeMultiplier={1.1}
                                    >
                                        {periodSims.length}
                                    </Text>
                                </View>
                            </Pressable>
                        </Animated.View>
                    ) : null}

                    <Pressable
                        onPress={() => {
                            hapticLight();
                            handleOpenSimulate(null, "");
                        }}
                        accessibilityRole="button"
                        accessibilityLabel="Simuler une note"
                        style={({ pressed }) => [
                            styles.headerCircleBtn,
                            {
                                backgroundColor: colors.surface.default,
                                opacity: pressed ? 0.72 : 1,
                            },
                        ]}
                    >
                        <Plus
                            size={20}
                            strokeWidth={2.5}
                            color={colors.brand.primary}
                        />
                    </Pressable>
                </View>
            </View>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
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
                                            preset="meta.sm"
                                            size={12}
                                            weight="bold"
                                            color={colors.text.secondary}
                                            oneLine
                                            style={styles.groupEyebrow}
                                        >
                                            {group.libelle.toUpperCase()}
                                        </Text>
                                        <View style={styles.groupAvgRow}>
                                            <Text
                                                preset={
                                                    group.isNamedGroup &&
                                                    group.realAverage !== null
                                                        ? "meta.md"
                                                        : "meta.sm"
                                                }
                                                size={
                                                    group.isNamedGroup &&
                                                    group.realAverage !== null
                                                        ? undefined
                                                        : 12
                                                }
                                                weight={
                                                    group.isNamedGroup &&
                                                    group.realAverage !== null
                                                        ? "bold"
                                                        : undefined
                                                }
                                                color={
                                                    group.isNamedGroup &&
                                                    group.realAverage !== null
                                                        ? colors.text.primary
                                                        : colors.text.secondary
                                                }
                                                maxFontSizeMultiplier={1.15}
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
                                                    preset="meta.sm"
                                                    size={11}
                                                    weight="semibold"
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
                        preset="meta.sm"
                        size={11}
                        color={colors.text.secondary}
                        align="center"
                        style={styles.dateCalculFooter}
                    >
                        Moyennes de classe calculées le {dateCalculLabel}
                    </Text>
                ) : null}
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
    centeredState: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 24,
        gap: 12,
    },
    centeredScrollState: {
        flexGrow: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 24,
        gap: 12,
    },
    retryBtn: {
        paddingHorizontal: 20,
        paddingVertical: 10,
        borderRadius: 12,
        marginTop: 4,
    },

    headerRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
        paddingHorizontal: 22,
        marginTop: 20,
        marginBottom: 22,
    },
    headerSelectorWrap: {
        flex: 1,
        minWidth: 0,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    headerClosedBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingHorizontal: 9,
        paddingVertical: 5,
        borderRadius: 50,
        flexShrink: 0,
    },
    headerActions: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        flexShrink: 0,
    },
    headerCircleBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: "center",
        justifyContent: "center",
    },
    simCountBadge: {
        position: "absolute",
        top: -2,
        right: -2,
        minWidth: 16,
        height: 16,
        borderRadius: 8,
        paddingHorizontal: 3,
        alignItems: "center",
        justifyContent: "center",
    },

    scrollContent: {
        paddingHorizontal: 22,
        paddingBottom: 32,
    },
    dateCalculFooter: {
        marginTop: 18,
        opacity: 0.72,
    },

    // Groups & Cards
    subjectsContainer: { gap: 4 },
    groupBlock: { gap: 6 },
    groupHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "baseline",
        paddingHorizontal: 6,
        marginTop: 18,
    },
    groupHeaderFirst: { marginTop: 0 },
    groupEyebrow: { letterSpacing: 0.5, flexShrink: 1 },
    groupAvgRow: { flexDirection: "row", alignItems: "baseline", gap: 6 },
    discCardsStack: { gap: 8 },
});
