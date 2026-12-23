import { Selector } from "@/components";
import { MorphingText, Text } from "@/components/core";
import { KolybriFrontTier2_1Lottie } from "@/components/lottie";
import { BoxMascot, ErrorMascot, Person } from "@/components/svg";
import SimpleFlamme from "@/features/grades/components/SimpleFlamme";
import {
    type AverageProjection,
    computePeriodSimulationStats,
    type DisciplineV2,
    formatCouncilDateFr,
    formatDateCalculFr,
    formatDeltaV2,
    formatGradeV2,
    formatMonthTitleFr,
    formatShortDateFr,
    type GradeV2,
    type PeriodV2,
    type SimulatedGradeV2,
    useGradesV2,
} from "@/features/grades/v2/gradesV2";
import { useCustomDataStore } from "@/hooks/useCustomDataStore";
import { useHaptic } from "@/hooks/useHaptics";
import { useNetworkStore } from "@/hooks/useNetworkStore";
import { useTheme } from "@/hooks/useThemeStore";
import { useUserStore } from "@/hooks/useUserStore";
import { routesNames } from "@/router/config/routesNames";
import { withAlpha } from "@/themes/color";
import dynamicBorderRadius from "@/utils/borderRadius";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import {
    Calendar,
    FileText,
    Lock,
    Plus,
    RotateCcw,
    WifiOff,
} from "lucide-react-native";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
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
    LinearTransition,
    useAnimatedStyle,
    useSharedValue,
    withSpring,
} from "react-native-reanimated";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import {
    GradeDetailModalV2,
    GradeDetailsV2Screen,
    RangeBar,
    renderGradeBadgeIcon,
    SimulateGradeModalV2,
} from "./GradesV2Modals";

/* -------------------------------------------------------------------------- */
/*                               Types & Consts                               */
/* -------------------------------------------------------------------------- */

type GradesViewMode = "subjects" | "recent";

interface PeriodOption {
    value: string;
    label: string;
}

interface SimModalTarget {
    disciplineCode: string | null;
    subDisciplineCode: string;
    editingSim?: SimulatedGradeV2 | null;
}

interface SelectedGradeDetail {
    grade: GradeV2;
    disciplineAverage: number | null;
}

const NativeStack = createNativeStackNavigator();
const RADIUS_EXT = 16;
const RADIUS_INT = 4;
const SEG_OPTIONS: ReadonlyArray<{ value: GradesViewMode; label: string }> = [
    { value: "subjects", label: "Matières" },
    { value: "recent", label: "Récentes" },
];
const TAB_SPRING = { damping: 24, stiffness: 280, mass: 0.7 };
const AMBER_HEX = "#F28931";
const AMBER_TEXT_DARK = "#F4BB86";
const AMBER_TEXT_LIGHT = "#B85605";

function makeSubKey(parentCode: string, subCode: string): string {
    return `${parentCode}::${subCode}`;
}

/* -------------------------------------------------------------------------- */
/*                               Underline Tabs                               */
/* -------------------------------------------------------------------------- */

function GradesPillTabs({
    value,
    onChange,
}: {
    value: GradesViewMode;
    onChange: (next: GradesViewMode) => void;
}) {
    const { colors } = useTheme();
    const haptic = useHaptic("light");

    return (
        <View style={styles.pillTabsRow}>
            {SEG_OPTIONS.map((opt) => {
                const isActive = opt.value === value;
                return (
                    <Pressable
                        key={opt.value}
                        onPress={() => {
                            if (!isActive) {
                                haptic();
                                onChange(opt.value);
                            }
                        }}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: isActive }}
                        style={({ pressed }) => [
                            styles.pillTabBtn,
                            {
                                backgroundColor: isActive
                                    ? colors.brand.primary
                                    : colors.surface.default,
                                opacity: pressed ? 0.78 : 1,
                            },
                        ]}
                    >
                        <Text
                            preset="control.sm"
                            weight={isActive ? "bold" : "semibold"}
                            color={
                                isActive
                                    ? colors.text.onBrand
                                    : colors.text.secondary
                            }
                            maxFontSizeMultiplier={1.15}
                        >
                            {opt.label}
                        </Text>
                    </Pressable>
                );
            })}
        </View>
    );
}

/* -------------------------------------------------------------------------- */
/*                               HeroSummaryCard                              */
/* -------------------------------------------------------------------------- */

const HeroSummaryCard = memo(function HeroSummaryCard({
    period,
    targetScale,
    periodProjection,
    simulatedStreak,
    streakDelta,
    viewMode,
    onChangeViewMode,
}: {
    period: PeriodV2;
    targetScale: number;
    periodProjection: AverageProjection;
    simulatedStreak: number | null;
    streakDelta: number | null;
    viewMode: GradesViewMode;
    onChangeViewMode: (next: GradesViewMode) => void;
}) {
    const { colors, isDark } = useTheme();
    const hasSims =
        periodProjection.simCount > 0 && periodProjection.simulated !== null;
    const simDelta = periodProjection.delta;
    const simColor =
        simDelta === null
            ? colors.brand.primary
            : simDelta > 0
              ? colors.state.success
              : simDelta < 0
                ? colors.state.warning
                : colors.brand.primary;

    const councilLabel = formatCouncilDateFr(
        period.dateConseil,
        period.heureConseil
    );

    const hasStreak = period.globalStreakScore > 0;
    const amberText = isDark ? AMBER_TEXT_DARK : AMBER_TEXT_LIGHT;
    const hasStreakSim = simulatedStreak !== null && streakDelta !== null;
    const streakSimColor =
        streakDelta === null
            ? colors.brand.primary
            : streakDelta > 0
              ? colors.state.success
              : streakDelta < 0
                ? colors.state.warning
                : colors.text.secondary;

    return (
        <View style={styles.heroStack}>
            {/* Two-column Hero: Stacked Info Cards on Left | Living Kolybri on Right */}
            <View style={styles.heroCenteredStage}>
                <View
                    style={[
                        styles.heroSplitRow,
                        { gap: hasSims ? 6 : 14 },
                    ]}
                >
                    <View style={styles.heroSplitInfoCol}>
                        <View
                            style={[
                                styles.heroSplitCard,
                                { backgroundColor: colors.surface.default },
                            ]}
                        >
                            <Text
                                preset="meta.md"
                                weight="semibold"
                                color={colors.text.secondary}
                                oneLine
                            >
                                Moyenne
                            </Text>
                            <View style={styles.heroSplitValueRow}>
                                {hasSims ? (
                                    <View
                                        style={[
                                            styles.heroSimPill,
                                            {
                                                backgroundColor: withAlpha(
                                                    simColor,
                                                    isDark ? 0.18 : 0.12
                                                ),
                                            },
                                        ]}
                                    >
                                        <Text
                                            preset="badge.sm"
                                            size={10}
                                            color={simColor}
                                            maxFontSizeMultiplier={1.1}
                                        >
                                            {period.realGeneralAverage !==
                                                null && simDelta !== null
                                                ? `→ ${formatGradeV2(periodProjection.simulated)}`
                                                : `Sim. ${formatGradeV2(periodProjection.simulated)}`}
                                        </Text>
                                    </View>
                                ) : null}
                                <View style={styles.morphShrink}>
                                    <MorphingText
                                        preset="metric.lg"
                                        size={24}
                                        color={
                                            period.realGeneralAverage !== null
                                                ? colors.brand.primary
                                                : colors.text.secondary
                                        }
                                        value={formatGradeV2(
                                            period.realGeneralAverage
                                        )}
                                        maxFontSizeMultiplier={1.15}
                                    />
                                </View>
                            </View>
                        </View>

                        <View
                            style={[
                                styles.heroSplitCard,
                                {
                                    backgroundColor: hasStreak
                                        ? withAlpha(
                                              AMBER_HEX,
                                              isDark ? 0.2 : 0.14
                                          )
                                        : colors.surface.default,
                                },
                            ]}
                        >
                            <Text
                                preset="meta.md"
                                weight="semibold"
                                color={
                                    hasStreak
                                        ? amberText
                                        : colors.text.secondary
                                }
                            >
                                Streak
                            </Text>
                            <View style={styles.heroSplitValueRow}>
                                {hasStreakSim ? (
                                    <View
                                        style={[
                                            styles.heroSimPill,
                                            {
                                                backgroundColor: withAlpha(
                                                    streakSimColor,
                                                    isDark ? 0.22 : 0.14
                                                ),
                                            },
                                        ]}
                                    >
                                        <Text
                                            preset="badge.sm"
                                            size={11}
                                            color={streakSimColor}
                                            maxFontSizeMultiplier={1.15}
                                        >
                                            {`→ ${simulatedStreak}`}
                                        </Text>
                                    </View>
                                ) : null}
                                <View style={styles.heroScoreRow}>
                                    <SimpleFlamme
                                        size={19}
                                        color={hasStreak ? "orange" : "gray"}
                                    />
                                    <Text
                                        preset="metric.md"
                                        size={24}
                                        weight="bold"
                                        color={
                                            hasStreak
                                                ? amberText
                                                : colors.text.secondary
                                        }
                                        maxFontSizeMultiplier={1.15}
                                    >
                                        {period.globalStreakScore}
                                    </Text>
                                </View>
                            </View>
                        </View>
                    </View>

                    <View
                        style={[
                            styles.heroSplitMascotBox,
                            { width: hasSims ? 92 : 122 },
                        ]}
                    >
                        <KolybriFrontTier2_1Lottie
                            autoPlay
                            loop
                            style={styles.heroSplitMascot}
                        />
                    </View>
                </View>
            </View>

            {/* Council Card (only when council date exists) */}
            {councilLabel ? (
                <View
                    style={[
                        styles.councilBar,
                        { backgroundColor: colors.surface.default },
                    ]}
                >
                    <View style={styles.councilLeft}>
                        <View
                            style={[
                                styles.councilIconWrap,
                                {
                                    backgroundColor: withAlpha(
                                        colors.brand.primary,
                                        isDark ? 0.16 : 0.1
                                    ),
                                },
                            ]}
                        >
                            <Calendar size={14} color={colors.brand.primary} />
                        </View>
                        <View style={styles.flexOne}>
                            <Text preset="body.sm" weight="semibold" oneLine>
                                Conseil le {councilLabel}
                            </Text>
                            {period.headTeachers.length > 0 ? (
                                <Text
                                    preset="meta.sm"
                                    size={11}
                                    color={colors.text.secondary}
                                    oneLine
                                >
                                    PP : {period.headTeachers.join(", ")}
                                </Text>
                            ) : null}
                        </View>
                    </View>

                    <Pressable
                        disabled
                        accessibilityState={{ disabled: true }}
                        accessibilityLabel="Bilan du conseil bientôt disponible"
                        style={[
                            styles.bilanDisabledBtn,
                            {
                                backgroundColor: colors.surface.muted,
                                borderColor: colors.border.subtle,
                            },
                        ]}
                    >
                        <Lock size={13} color={colors.text.secondary} />
                        <Text
                            preset="control.xs"
                            weight="semibold"
                            color={colors.text.secondary}
                            maxFontSizeMultiplier={1.15}
                        >
                            Bilan
                        </Text>
                    </Pressable>
                </View>
            ) : null}
        </View>
    );
});

/* -------------------------------------------------------------------------- */
/*                               GradeRowV2                                   */
/* -------------------------------------------------------------------------- */

const GradeRowV2 = memo(function GradeRowV2({
    grade,
    showSubDiscipline,
    onPress,
}: {
    grade: GradeV2;
    showSubDiscipline: boolean;
    onPress: (grade: GradeV2) => void;
}) {
    const { colors, isDark } = useTheme();
    const isStreakUp = grade.actionOnStreak === "up";
    const hasNumeric = grade.numericValue !== null;
    const isAbs = grade.statusShort === "Abs";

    const metaParts: string[] = [];
    if (showSubDiscipline && grade.subDisciplineName) {
        metaParts.push(grade.subDisciplineName);
    }
    const shortDate = formatShortDateFr(grade.date);
    if (shortDate) metaParts.push(shortDate);
    if (grade.coef !== 1) {
        metaParts.push(`Coef ${formatGradeV2(grade.coef, "auto")}`);
    }

    const visibleBadges = grade.badges.slice(0, 2);
    const extraBadgesCount = Math.max(0, grade.badges.length - visibleBadges.length);

    return (
        <Pressable
            onPress={() => onPress(grade)}
            style={({ pressed }) => [
                styles.gradeRow,
                {
                    backgroundColor: isStreakUp
                        ? withAlpha(AMBER_HEX, isDark ? 0.11 : 0.08)
                        : colors.surface.muted,
                    borderColor: isStreakUp
                        ? withAlpha(AMBER_HEX, isDark ? 0.28 : 0.22)
                        : colors.border.subtle,
                    opacity: pressed ? 0.72 : 1,
                },
            ]}
        >
            <View style={styles.gradeRowLeft}>
                <Text preset="cardTitle.sm" oneLine>
                    {grade.libelle}
                </Text>
                <View style={styles.gradeMetaRow}>
                    <Text
                        preset="meta.sm"
                        size={11}
                        color={colors.text.secondary}
                        oneLine
                    >
                        {metaParts.join(" · ")}
                    </Text>
                    {grade.notSignificant ? (
                        <View
                            style={[
                                styles.microChip,
                                { backgroundColor: colors.surface.default },
                            ]}
                        >
                            <Text
                                preset="meta.sm"
                                size={10}
                                color={colors.text.secondary}
                            >
                                Non sig.
                            </Text>
                        </View>
                    ) : null}
                    {grade.isBonus ? (
                        <View
                            style={[
                                styles.microChip,
                                {
                                    backgroundColor: withAlpha(
                                        colors.state.success,
                                        isDark ? 0.18 : 0.12
                                    ),
                                },
                            ]}
                        >
                            <Text
                                preset="meta.sm"
                                size={10}
                                color={colors.state.success}
                            >
                                Bonus
                            </Text>
                        </View>
                    ) : null}
                    {grade.hasSubjectFile || grade.hasCorrectionFile ? (
                        <FileText size={11} color={colors.text.secondary} />
                    ) : null}
                </View>
            </View>

            {visibleBadges.length > 0 ? (
                <View style={styles.gradeBadgesRow}>
                    {visibleBadges.map((b) => (
                        <View key={b}>{renderGradeBadgeIcon(b, 16)}</View>
                    ))}
                    {extraBadgesCount > 0 ? (
                        <Text
                            preset="meta.sm"
                            size={10}
                            color={colors.text.secondary}
                        >
                            +{extraBadgesCount}
                        </Text>
                    ) : null}
                </View>
            ) : null}

            <View style={styles.gradeRowRight}>
                {hasNumeric ? (
                    <Text
                        preset="metric.sm"
                        weight="bold"
                        color={
                            grade.notSignificant
                                ? colors.text.secondary
                                : colors.text.primary
                        }
                        maxFontSizeMultiplier={1.15}
                    >
                        {grade.notSignificant
                            ? `(${formatGradeV2(grade.numericValue)})`
                            : formatGradeV2(grade.numericValue)}
                        {grade.outOf !== 20 ? (
                            <Text
                                preset="meta.sm"
                                size={11}
                                color={colors.text.secondary}
                            >
                                /{formatGradeV2(grade.outOf, "auto")}
                            </Text>
                        ) : null}
                    </Text>
                ) : (
                    <View
                        style={[
                            styles.statusTagPill,
                            {
                                backgroundColor: grade.onlySkills
                                    ? withAlpha(
                                          colors.brand.primary,
                                          isDark ? 0.2 : 0.12
                                      )
                                    : isAbs
                                      ? withAlpha(
                                            colors.state.warning,
                                            isDark ? 0.18 : 0.12
                                        )
                                      : colors.surface.default,
                                borderColor: grade.onlySkills
                                    ? "transparent"
                                    : isAbs
                                      ? "transparent"
                                      : colors.border.subtle,
                            },
                        ]}
                    >
                        <Text
                            preset="badge.sm"
                            size={11}
                            color={
                                grade.onlySkills
                                    ? colors.brand.primary
                                    : isAbs
                                      ? colors.state.warning
                                      : colors.text.secondary
                            }
                            maxFontSizeMultiplier={1.15}
                        >
                            {grade.statusShort ?? "—"}
                        </Text>
                    </View>
                )}
            </View>
        </Pressable>
    );
});

/* -------------------------------------------------------------------------- */
/*                             SimulatedGradeRowV2                            */
/* -------------------------------------------------------------------------- */

const SimulatedGradeRowV2 = memo(function SimulatedGradeRowV2({
    sim,
    subDisciplineLabel,
    onEdit,
}: {
    sim: SimulatedGradeV2;
    subDisciplineLabel: string | null;
    onEdit: (sim: SimulatedGradeV2) => void;
}) {
    const { colors, isDark } = useTheme();
    const hapticLight = useHaptic("light");

    return (
        <Pressable
            onPress={() => {
                hapticLight();
                onEdit(sim);
            }}
            accessibilityRole="button"
            accessibilityLabel={`Modifier la simulation ${sim.libelle}`}
            style={({ pressed }) => [
                styles.simRow,
                {
                    backgroundColor: withAlpha(
                        colors.brand.primary,
                        isDark ? 0.12 : 0.07
                    ),
                    borderColor: withAlpha(
                        colors.brand.primary,
                        isDark ? 0.55 : 0.45
                    ),
                    opacity: pressed ? 0.72 : 1,
                },
            ]}
        >
            <View style={styles.gradeRowLeft}>
                <View style={styles.simTitleRow}>
                    <View
                        style={[
                            styles.simBadge,
                            { backgroundColor: colors.brand.primary },
                        ]}
                    >
                        <Text
                            preset="badge.sm"
                            size={10}
                            color={colors.text.onBrand}
                        >
                            SIM
                        </Text>
                    </View>
                    <Text
                        preset="cardTitle.sm"
                        oneLine
                        style={styles.flexShrinkOne}
                    >
                        {sim.libelle}
                    </Text>
                </View>
                <Text preset="meta.sm" size={11} color={colors.text.secondary}>
                    {[
                        subDisciplineLabel,
                        `Coef ${formatGradeV2(sim.coef, "auto")}`,
                        sim.classAverage !== undefined
                            ? `Classe ${formatGradeV2(sim.classAverage)}`
                            : null,
                    ]
                        .filter(Boolean)
                        .join(" · ")}
                </Text>
            </View>

            <View style={styles.simRight}>
                <Text
                    preset="metric.sm"
                    weight="bold"
                    color={colors.brand.primary}
                    align="right"
                    maxFontSizeMultiplier={1.15}
                    style={styles.simScoreText}
                >
                    {formatGradeV2(sim.grade)}
                    {sim.outOf !== 20 ? (
                        <Text
                            preset="meta.sm"
                            size={11}
                            color={colors.text.secondary}
                        >
                            /{formatGradeV2(sim.outOf, "auto")}
                        </Text>
                    ) : null}
                </Text>
            </View>
        </Pressable>
    );
});

/* -------------------------------------------------------------------------- */
/*                              DisciplineCardV2                              */
/* -------------------------------------------------------------------------- */

const DisciplineCardV2 = memo(function DisciplineCardV2({
    discipline,
    index,
    totalLength,
    targetScale,
    isExpanded,
    activeSubCode,
    projection,
    subProjections,
    sims,
    onToggle,
    onSelectSub,
    onOpenGrade,
    onOpenSimulate,
    onEditSim,
}: {
    discipline: DisciplineV2;
    index: number;
    totalLength: number;
    targetScale: number;
    isExpanded: boolean;
    activeSubCode: string;
    projection: AverageProjection | undefined;
    subProjections: Record<string, AverageProjection>;
    sims: SimulatedGradeV2[];
    onToggle: (code: string) => void;
    onSelectSub: (discCode: string, subCode: string) => void;
    onOpenGrade: (grade: GradeV2, discAvg: number | null) => void;
    onOpenSimulate: (discCode: string, subCode: string) => void;
    onEditSim: (sim: SimulatedGradeV2) => void;
}) {
    const { colors, isDark } = useTheme();
    const haptic = useHaptic("light");

    const hasGrades = discipline.grades.length > 0;
    const hasAverage = discipline.realAverage !== null;
    const hasSim = Boolean(
        projection && projection.simCount > 0 && projection.simulated !== null
    );
    const simColor =
        projection?.delta !== null && projection?.delta !== undefined
            ? projection.delta >= 0
                ? colors.state.success
                : colors.state.warning
            : colors.brand.primary;

    const activeSub = activeSubCode
        ? discipline.subDisciplines.find((s) => s.code === activeSubCode) ??
          null
        : null;

    const statsSource = activeSub ?? discipline;
    const statsProjection = activeSub
        ? subProjections[makeSubKey(discipline.code, activeSub.code)]
        : projection;
    const hasStatsSpread =
        statsSource.minAverage !== null &&
        statsSource.maxAverage !== null &&
        statsSource.maxAverage > statsSource.minAverage;

    const displayedGrades = activeSub ? activeSub.grades : discipline.grades;
    const displayedSims = activeSub
        ? sims.filter((s) => s.subDisciplineCode === activeSub.code)
        : sims;

    const amberText = isDark ? AMBER_TEXT_DARK : AMBER_TEXT_LIGHT;

    const subLabelMap = useMemo(() => {
        const map: Record<string, string> = {};
        for (const s of discipline.subDisciplines) {
            map[s.code] = s.libelle;
        }
        return map;
    }, [discipline.subDisciplines]);

    const hasStatsSim = Boolean(
        statsProjection &&
            statsProjection.simCount > 0 &&
            statsProjection.simulated !== null
    );
    const statsSimColor =
        statsProjection?.delta !== null && statsProjection?.delta !== undefined
            ? statsProjection.delta >= 0
                ? colors.state.success
                : colors.state.warning
            : colors.brand.primary;

    const showStatsMeta =
        discipline.coef !== 1 ||
        statsSource.workforce > 0 ||
        statsSource.rank !== null ||
        hasStatsSim;

    const teacherText =
        discipline.teachers.length === 0
            ? ""
            : discipline.teachers.length === 1
              ? discipline.teachers[0]
              : `${discipline.teachers[0]} +${discipline.teachers.length - 1}`;
    const gradesCountText = String(discipline.grades.length);

    return (
        <Animated.View
            layout={LinearTransition.duration(220)}
            style={[
                styles.discCard,
                { backgroundColor: colors.surface.default },
            ]}
        >
            {/* DayViewCards layout on clean surface.default */}
            <Pressable
                onPress={() => {
                    haptic();
                    onToggle(discipline.code);
                }}
                style={({ pressed }) => [
                    styles.discHeaderCard,
                    {
                        backgroundColor: colors.surface.default,
                        opacity: pressed ? 0.82 : 1,
                    },
                ]}
            >
                {/* Left column: title row + meta row */}
                <View style={styles.discLeftCol}>
                    <View style={styles.discTitleRow}>
                        <Text
                            preset="cardTitle.md"
                            size={15}
                            weight="bold"
                            color={discipline.color}
                            oneLine
                            style={styles.discTitleText}
                        >
                            {discipline.libelle}
                        </Text>
                        {discipline.option !== 0 ? (
                            <View
                                style={[
                                    styles.optionChip,
                                    { backgroundColor: colors.surface.muted },
                                ]}
                            >
                                <Text
                                    preset="badge.sm"
                                    color={colors.text.secondary}
                                >
                                    Option
                                </Text>
                            </View>
                        ) : null}
                        {discipline.streakCount > 0 ? (
                            <View
                                style={[
                                    styles.miniStreakPill,
                                    {
                                        backgroundColor: withAlpha(
                                            AMBER_HEX,
                                            isDark ? 0.16 : 0.12
                                        ),
                                    },
                                ]}
                            >
                                <SimpleFlamme size={12} color="orange" />
                                <Text
                                    preset="badge.sm"
                                    color={amberText}
                                    maxFontSizeMultiplier={1.15}
                                >
                                    {discipline.streakCount}
                                </Text>
                            </View>
                        ) : null}
                    </View>

                    <View style={styles.discMetaRow}>
                        {teacherText ? (
                            <View style={styles.discMetaItem}>
                                <Person fill={colors.text.secondary} size={13} />
                                <Text
                                    preset="meta.sm"
                                    size={13}
                                    color={colors.text.secondary}
                                    oneLine
                                >
                                    {teacherText}
                                </Text>
                            </View>
                        ) : null}
                        <View style={styles.discMetaItem}>
                            <FileText
                                color={colors.text.secondary}
                                size={12}
                                strokeWidth={2.2}
                            />
                            <Text
                                preset="meta.sm"
                                size={13}
                                color={colors.text.secondary}
                                oneLine
                            >
                                {gradesCountText}
                            </Text>
                        </View>
                    </View>
                </View>

                {/* Right column: colored average pill */}
                <View style={styles.discAvgStack}>
                    <View
                        style={[
                            styles.discAvgChip,
                            {
                                backgroundColor: hasAverage
                                    ? withAlpha(
                                          discipline.color,
                                          isDark ? 0.16 : 0.12
                                      )
                                    : colors.surface.muted,
                            },
                        ]}
                    >
                        <Text
                            preset="metric.md"
                            size={17}
                            weight="bold"
                            color={
                                hasAverage
                                    ? discipline.color
                                    : colors.text.raised
                            }
                            maxFontSizeMultiplier={1.15}
                        >
                            {formatGradeV2(discipline.realAverage)}
                        </Text>
                    </View>
                </View>
            </Pressable>

            {/* Expanded Accordion Body (kept intact on clean surface.default) */}
            {isExpanded ? (
                <Animated.View
                    entering={FadeIn.duration(180)}
                    exiting={FadeOut.duration(120)}
                    style={[
                        styles.discExpandedBody,
                        {
                            backgroundColor: colors.surface.default,
                            borderTopColor: colors.border.subtle,
                        },
                    ]}
                >
                    {/* Sub-discipline Quick Filters */}
                    {discipline.subDisciplines.length > 0 ? (
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.subFilterRow}
                        >
                            <Pressable
                                onPress={() => {
                                    haptic();
                                    onSelectSub(discipline.code, "");
                                }}
                                style={[
                                    styles.subFilterChip,
                                    {
                                        backgroundColor: !activeSubCode
                                            ? withAlpha(
                                                  discipline.color,
                                                  isDark ? 0.22 : 0.14
                                              )
                                            : colors.surface.muted,
                                        borderColor: !activeSubCode
                                            ? withAlpha(discipline.color, 0.45)
                                            : colors.border.subtle,
                                    },
                                ]}
                            >
                                <Text
                                    preset="badge.sm"
                                    size={12}
                                    color={
                                        !activeSubCode
                                            ? discipline.color
                                            : colors.text.secondary
                                    }
                                    maxFontSizeMultiplier={1.15}
                                >
                                    Toutes ({discipline.grades.length})
                                </Text>
                            </Pressable>
                            {discipline.subDisciplines.map((sub) => {
                                const isActive = activeSubCode === sub.code;
                                return (
                                    <Pressable
                                        key={sub.code}
                                        onPress={() => {
                                            haptic();
                                            onSelectSub(
                                                discipline.code,
                                                sub.code
                                            );
                                        }}
                                        style={[
                                            styles.subFilterChip,
                                            {
                                                backgroundColor: isActive
                                                    ? withAlpha(
                                                          discipline.color,
                                                          isDark ? 0.22 : 0.14
                                                      )
                                                    : colors.surface.muted,
                                                borderColor: isActive
                                                    ? withAlpha(
                                                          discipline.color,
                                                          0.45
                                                      )
                                                    : colors.border.subtle,
                                            },
                                        ]}
                                    >
                                        <Text
                                            preset="badge.sm"
                                            size={12}
                                            color={
                                                isActive
                                                    ? discipline.color
                                                    : colors.text.secondary
                                            }
                                            maxFontSizeMultiplier={1.15}
                                        >
                                            {sub.libelle} ·{" "}
                                            {formatGradeV2(sub.realAverage)}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </ScrollView>
                    ) : null}

                    {/* Stats Strip */}
                    {hasStatsSpread || showStatsMeta ? (
                        <View
                            style={[
                                styles.discStatsStrip,
                                { backgroundColor: colors.surface.muted },
                            ]}
                        >
                            {hasStatsSpread ? (
                                <RangeBar
                                    min={statsSource.minAverage}
                                    classAvg={
                                        statsProjection?.simulatedClassAverage ??
                                        statsSource.classAverage
                                    }
                                    max={statsSource.maxAverage}
                                    studentValue={statsSource.realAverage}
                                    simulatedValue={
                                        statsProjection?.simulated ?? null
                                    }
                                    scale={targetScale}
                                    accentColor={discipline.color}
                                />
                            ) : null}
                            {showStatsMeta ? (
                                <View style={styles.statsMetaRow}>
                                    {discipline.coef !== 1 ? (
                                        <View
                                            style={[
                                                styles.statsMetaChip,
                                                {
                                                    backgroundColor:
                                                        colors.surface.default,
                                                },
                                            ]}
                                        >
                                            <Text
                                                preset="meta.sm"
                                                size={11}
                                                color={colors.text.secondary}
                                            >
                                                Coef{" "}
                                                {formatGradeV2(
                                                    discipline.coef,
                                                    "auto"
                                                )}
                                            </Text>
                                        </View>
                                    ) : null}
                                    {statsSource.workforce > 0 ? (
                                        <View
                                            style={[
                                                styles.statsMetaChip,
                                                {
                                                    backgroundColor:
                                                        colors.surface.default,
                                                },
                                            ]}
                                        >
                                            <Text
                                                preset="meta.sm"
                                                size={11}
                                                color={colors.text.secondary}
                                            >
                                                Effectif {statsSource.workforce}
                                            </Text>
                                        </View>
                                    ) : null}
                                    {statsSource.rank !== null ? (
                                        <View
                                            style={[
                                                styles.statsMetaChip,
                                                {
                                                    backgroundColor:
                                                        colors.surface.default,
                                                },
                                            ]}
                                        >
                                            <Text
                                                preset="meta.sm"
                                                size={11}
                                                color={colors.text.secondary}
                                            >
                                                Rang {statsSource.rank}/
                                                {statsSource.workforce}
                                            </Text>
                                        </View>
                                    ) : null}
                                    {hasStatsSim ? (
                                        <View
                                            style={[
                                                styles.statsMetaChip,
                                                {
                                                    backgroundColor: withAlpha(
                                                        statsSimColor,
                                                        isDark ? 0.18 : 0.12
                                                    ),
                                                },
                                            ]}
                                        >
                                            <Text
                                                preset="badge.sm"
                                                size={11}
                                                color={statsSimColor}
                                                maxFontSizeMultiplier={1.15}
                                            >
                                                {statsProjection?.delta !==
                                                    null &&
                                                statsProjection?.delta !==
                                                    undefined
                                                    ? `Sim. ${formatGradeV2(statsProjection.simulated)} (${formatDeltaV2(statsProjection.delta)})`
                                                    : `Sim. ${formatGradeV2(statsProjection?.simulated)}`}
                                            </Text>
                                        </View>
                                    ) : null}
                                </View>
                            ) : null}
                        </View>
                    ) : null}

                    {/* Teacher / Class Appreciations */}
                    {discipline.appreciations.map((app, aIdx) => (
                        <View
                            key={`${app.label}-${aIdx}`}
                            style={[
                                styles.appreciationBox,
                                {
                                    backgroundColor: colors.surface.muted,
                                    borderLeftColor: discipline.color,
                                },
                            ]}
                        >
                            <Text
                                preset="meta.sm"
                                size={11}
                                weight="semibold"
                                color={colors.text.secondary}
                            >
                                {app.label}
                            </Text>
                            <Text preset="body.sm">{app.text}</Text>
                        </View>
                    ))}
                    {discipline.classAppreciation ? (
                        <View
                            style={[
                                styles.appreciationBox,
                                {
                                    backgroundColor: colors.surface.muted,
                                    borderLeftColor: colors.text.secondary,
                                },
                            ]}
                        >
                            <Text
                                preset="meta.sm"
                                size={11}
                                weight="semibold"
                                color={colors.text.secondary}
                            >
                                Appréciation de classe
                            </Text>
                            <Text preset="body.sm">
                                {discipline.classAppreciation}
                            </Text>
                        </View>
                    ) : null}

                    {/* Real Grades */}
                    {displayedGrades.length > 0 ? (
                        <View style={styles.gradesList}>
                            {displayedGrades.map((grade) => (
                                <GradeRowV2
                                    key={grade.id}
                                    grade={grade}
                                    showSubDiscipline={!activeSubCode}
                                    onPress={(g) =>
                                        onOpenGrade(g, discipline.realAverage)
                                    }
                                />
                            ))}
                        </View>
                    ) : (
                        <View
                            style={[
                                styles.emptyDiscRow,
                                { backgroundColor: colors.surface.muted },
                            ]}
                        >
                            <Text
                                preset="body.sm"
                                color={colors.text.secondary}
                                align="center"
                            >
                                Aucune note enregistrée
                            </Text>
                        </View>
                    )}

                    {/* Coexisting Simulated Grades */}
                    {displayedSims.length > 0 ? (
                        <View style={styles.gradesList}>
                            {displayedSims.map((sim) => (
                                <SimulatedGradeRowV2
                                    key={sim.id}
                                    sim={sim}
                                    subDisciplineLabel={
                                        sim.subDisciplineCode
                                            ? subLabelMap[
                                                  sim.subDisciplineCode
                                              ] ?? sim.subDisciplineCode
                                            : null
                                    }
                                    onEdit={onEditSim}
                                />
                            ))}
                        </View>
                    ) : null}

                    {/* Add Simulation CTA */}
                    <Pressable
                        onPress={() => {
                            haptic();
                            onOpenSimulate(discipline.code, activeSubCode);
                        }}
                        style={({ pressed }) => [
                            styles.addSimBtn,
                            {
                                backgroundColor: withAlpha(
                                    colors.brand.primary,
                                    isDark ? 0.14 : 0.09
                                ),
                                borderColor: withAlpha(
                                    colors.brand.primary,
                                    isDark ? 0.28 : 0.2
                                ),
                                opacity: pressed ? 0.72 : 1,
                            },
                        ]}
                    >
                        <Plus
                            size={15}
                            color={colors.brand.primary}
                            strokeWidth={2.5}
                        />
                        <Text
                            preset="control.sm"
                            color={colors.brand.primary}
                            maxFontSizeMultiplier={1.15}
                        >
                            {activeSub
                                ? `Simuler en ${activeSub.libelle}`
                                : "Simuler une note"}
                        </Text>
                    </Pressable>
                </Animated.View>
            ) : null}
        </Animated.View>
    );
});

/* -------------------------------------------------------------------------- */
/*                                 RecentFeed                                 */
/* -------------------------------------------------------------------------- */

const RecentGradesFeed = memo(function RecentGradesFeed({
    period,
    onOpenGrade,
}: {
    period: PeriodV2;
    onOpenGrade: (grade: GradeV2, discAvg: number | null) => void;
}) {
    const { colors, isDark } = useTheme();

    const discAvgMap = useMemo(() => {
        const map: Record<string, number | null> = {};
        for (const g of period.groups) {
            for (const d of g.disciplines) {
                map[d.code] = d.realAverage;
            }
        }
        return map;
    }, [period]);

    const monthGroups = useMemo(() => {
        const out: Array<{ title: string; grades: GradeV2[] }> = [];
        for (const grade of period.allGradesChronological) {
            const title = formatMonthTitleFr(grade.dateSaisie || grade.date);
            const last = out[out.length - 1];
            if (last && last.title === title) {
                last.grades.push(grade);
            } else {
                out.push({ title, grades: [grade] });
            }
        }
        return out;
    }, [period.allGradesChronological]);

    if (monthGroups.length === 0) {
        return (
            <View style={styles.emptySection}>
                <BoxMascot size={200} />
                <Text preset="cardTitle.md" align="center">
                    Aucune note sur cette période
                </Text>
                <Text
                    preset="body.sm"
                    align="center"
                    color={colors.text.secondary}
                >
                    Tes dernières évaluations apparaîtront ici.
                </Text>
            </View>
        );
    }

    return (
        <View style={styles.recentContainer}>
            {monthGroups.map((group, gIdx) => (
                <View key={group.title} style={styles.groupBlock}>
                    <View
                        style={[
                            styles.groupHeader,
                            gIdx === 0 && styles.groupHeaderFirst,
                        ]}
                    >
                        <Text
                            preset="meta.sm"
                            size={12}
                            weight="bold"
                            color={colors.text.secondary}
                            style={styles.groupEyebrow}
                        >
                            {group.title}
                        </Text>
                        <Text
                            preset="meta.sm"
                            size={12}
                            color={colors.text.secondary}
                        >
                            {group.grades.length} note
                            {group.grades.length > 1 ? "s" : ""}
                        </Text>
                    </View>
                    <View style={styles.cardsStack}>
                        {group.grades.map((grade, idx) => {
                            const hasNumeric = grade.numericValue !== null;
                            const isAbs = grade.statusShort === "Abs";
                            const subjectTitle = grade.subDisciplineName
                                ? `${grade.disciplineName} · ${grade.subDisciplineName}`
                                : grade.disciplineName;

                            const pillBg = hasNumeric
                                ? withAlpha(
                                      grade.disciplineColor,
                                      isDark ? 0.16 : 0.12
                                  )
                                : grade.onlySkills
                                  ? withAlpha(
                                        colors.brand.primary,
                                        isDark ? 0.2 : 0.12
                                    )
                                  : isAbs
                                    ? withAlpha(
                                          colors.state.warning,
                                          isDark ? 0.18 : 0.12
                                      )
                                    : colors.surface.muted;

                            const pillColor = hasNumeric
                                ? grade.notSignificant
                                    ? colors.text.secondary
                                    : grade.disciplineColor
                                : grade.onlySkills
                                  ? colors.brand.primary
                                  : isAbs
                                    ? colors.state.warning
                                    : colors.text.secondary;

                            return (
                                <Pressable
                                    key={grade.id}
                                    onPress={() =>
                                        onOpenGrade(
                                            grade,
                                            discAvgMap[grade.disciplineCode] ??
                                                null
                                        )
                                    }
                                    style={({ pressed }) => [
                                        styles.recentCard,
                                        dynamicBorderRadius(
                                            idx,
                                            group.grades.length,
                                            RADIUS_INT,
                                            RADIUS_EXT
                                        ),
                                        {
                                            backgroundColor:
                                                colors.surface.default,
                                            opacity: pressed ? 0.82 : 1,
                                        },
                                    ]}
                                >
                                    <View style={styles.recentCenter}>
                                        <Text
                                            preset="cardTitle.md"
                                            size={15}
                                            weight="bold"
                                            color={grade.disciplineColor}
                                            oneLine
                                            style={styles.recentSubjectText}
                                        >
                                            {subjectTitle}
                                        </Text>
                                        <Text
                                            preset="body.sm"
                                            size={13}
                                            color={colors.text.secondary}
                                            oneLine
                                        >
                                            {grade.libelle}
                                        </Text>
                                    </View>

                                    <View
                                        style={[
                                            styles.recentGradePill,
                                            { backgroundColor: pillBg },
                                        ]}
                                    >
                                        <Text
                                            preset="metric.md"
                                            size={17}
                                            weight="bold"
                                            color={pillColor}
                                            maxFontSizeMultiplier={1.15}
                                        >
                                            {hasNumeric
                                                ? grade.notSignificant
                                                    ? `(${formatGradeV2(grade.numericValue)})`
                                                    : formatGradeV2(
                                                          grade.numericValue
                                                      )
                                                : grade.statusShort ?? "—"}
                                            {hasNumeric &&
                                            grade.outOf !== 20 ? (
                                                <Text
                                                    preset="meta.sm"
                                                    size={11}
                                                    color={
                                                        colors.text.secondary
                                                    }
                                                >
                                                    /
                                                    {formatGradeV2(
                                                        grade.outOf,
                                                        "auto"
                                                    )}
                                                </Text>
                                            ) : null}
                                        </Text>
                                    </View>
                                </Pressable>
                            );
                        })}
                    </View>
                </View>
            ))}
        </View>
    );
});

/* -------------------------------------------------------------------------- */
/*                               GradesContentV2                              */
/* -------------------------------------------------------------------------- */

function GradesContentV2() {
    const { colors, isDark } = useTheme();
    const insets = useSafeAreaInsets();
    const hapticLight = useHaptic("light");
    const token = useUserStore((s) => s.token);
    const isOfflineMode = useNetworkStore((s) => s.isOfflineMode);
    const simulatedGrades = useCustomDataStore((s) => s.simulatedGrades);
    const removeSimulatedGrade = useCustomDataStore(
        (s) => s.removeSimulatedGrade
    );

    const { data, state, isRefetching, refetch } = useGradesV2(token);

    const [selectedPeriodCode, setSelectedPeriodCode] = useState<string | null>(
        null
    );
    const [viewMode, setViewMode] = useState<GradesViewMode>("subjects");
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

    const activePeriod = useMemo<PeriodV2 | null>(() => {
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

    const periodSims = useMemo<SimulatedGradeV2[]>(() => {
        if (!activePeriod) return [];
        return (simulatedGrades as SimulatedGradeV2[]).filter(
            (s) => s.periodCode === activePeriod.code
        );
    }, [simulatedGrades, activePeriod]);

    const targetScale = data?.parametrage.moyenneSur ?? 20;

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
        (grade: GradeV2, disciplineAverage: number | null) => {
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

    const handleEditSim = useCallback((sim: SimulatedGradeV2) => {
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
                {isOfflineMode ? (
                    <View
                        style={[
                            styles.offlinePill,
                            {
                                backgroundColor: withAlpha(
                                    colors.state.warning,
                                    0.12
                                ),
                            },
                        ]}
                    >
                        <WifiOff size={13} color={colors.state.warning} />
                        <Text
                            preset="meta.sm"
                            size={12}
                            color={colors.state.warning}
                        >
                            Hors connexion (cache local)
                        </Text>
                    </View>
                ) : null}

                {/* Hero Summary Card + inline compact tabs beside big mascot */}
                <HeroSummaryCard
                    period={activePeriod}
                    targetScale={targetScale}
                    periodProjection={simStats.period}
                    simulatedStreak={simStats.simulatedStreak}
                    streakDelta={simStats.streakDelta}
                    viewMode={viewMode}
                    onChangeViewMode={setViewMode}
                />

                {/* Active View */}
                {viewMode === "subjects" ? (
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
                                                    ? formatGradeV2(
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
                                                    {formatGradeV2(
                                                        groupProj?.simulated
                                                    )}
                                                </Text>
                                            ) : null}
                                        </View>
                                    </View>
                                    <View style={styles.discCardsStack}>
                                        {group.disciplines.map((disc, dIdx) => (
                                            <DisciplineCardV2
                                                key={`${activePeriod.code}-${disc.code}-${disc.id}`}
                                                discipline={disc}
                                                index={dIdx}
                                                totalLength={
                                                    group.disciplines.length
                                                }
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
                ) : (
                    <RecentGradesFeed
                        period={activePeriod}
                        onOpenGrade={handleOpenGrade}
                    />
                )}

                {formatDateCalculFr(activePeriod.dateCalcul) ? (
                    <Text
                        preset="meta.sm"
                        size={11}
                        color={colors.text.secondary}
                        align="center"
                        style={styles.dateCalculFooter}
                    >
                        Moyennes de classe calculées le{" "}
                        {formatDateCalculFr(activePeriod.dateCalcul)}
                    </Text>
                ) : null}
            </ScrollView>

            {/* Conditionally Mounted Modals */}
            {selectedDetail ? (
                <GradeDetailModalV2
                    grade={selectedDetail.grade}
                    disciplineAverage={selectedDetail.disciplineAverage}
                    onClose={() => setSelectedDetail(null)}
                />
            ) : null}

            {simModalTarget ? (
                <SimulateGradeModalV2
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

/* -------------------------------------------------------------------------- */
/*                          Stack Navigator (Export)                          */
/* -------------------------------------------------------------------------- */

export default function GradesScreenV2() {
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
            <NativeStack.Screen name={content} component={GradesContentV2} />
            <NativeStack.Screen
                name={details}
                component={GradeDetailsV2Screen}
            />
        </NativeStack.Navigator>
    );
}

/* -------------------------------------------------------------------------- */
/*                                   Styles                                   */
/* -------------------------------------------------------------------------- */

const styles = StyleSheet.create({
    flexOne: { flex: 1 },
    flexShrinkOne: { flexShrink: 1 },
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
    offlinePill: {
        flexDirection: "row",
        alignItems: "center",
        alignSelf: "center",
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 999,
        marginBottom: 12,
    },

    // Header Option A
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

    // Two-column Hero: Stacked Info Cards on Left | Living Kolybri on Right
    heroStack: { gap: 10, marginBottom: 22 },
    heroCenteredStage: {
        alignItems: "center",
        gap: 8,
        paddingTop: 2,
    },
    heroSplitRow: {
        width: "100%",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
    },
    heroSplitInfoCol: {
        flex: 1,
        minWidth: 0,
        gap: 8,
    },
    heroSplitCard: {
        height: 54,
        borderRadius: 18,
        paddingHorizontal: 14,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 6,
    },
    heroSplitValueRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        flexShrink: 0,
    },
    heroSplitMascotBox: {
        width: 122,
        height: 116,
        alignItems: "center",
        justifyContent: "center",
        overflow: "visible",
        flexShrink: 0,
    },
    heroSplitMascot: {
        width: 132,
        height: 132,
        transform: [{ scale: 1.7 }],
    },
    heroScoreRow: {
        height: 36,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 4,
    },
    morphShrink: { flexShrink: 1, alignSelf: "center" },
    heroSimPill: {
        paddingHorizontal: 9,
        paddingVertical: 2,
        borderRadius: 50,
    },
    pillTabsWrapper: {
        marginTop: 14,
        alignSelf: "center",
    },
    pillTabsRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    pillTabBtn: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 50,
    },

    // Council Card (matches hero card radius & surface)
    councilBar: {
        borderRadius: 18,
        paddingHorizontal: 14,
        paddingVertical: 11,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
    },
    councilLeft: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        minWidth: 0,
    },
    councilIconWrap: {
        width: 30,
        height: 30,
        borderRadius: 10,
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
    },
    bilanDisabledBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 50,
        borderWidth: 1,
        opacity: 0.55,
        flexShrink: 0,
    },

    // Underline Tabs (compact width, visually anchored to content below)
    underlineTabsBar: {
        flexDirection: "row",
        alignSelf: "flex-start",
        alignItems: "center",
        gap: 20,
        borderBottomWidth: 1,
        position: "relative",
    },
    underlineTabBtn: {
        paddingBottom: 7,
    },
    underlineIndicator: {
        position: "absolute",
        bottom: -1,
        left: 0,
        height: 2.5,
        borderRadius: 2,
    },

    // Groups & Cards
    subjectsContainer: { gap: 4 },
    recentContainer: { gap: 4 },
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
    cardsStack: { gap: 3 },
    discCardsStack: { gap: 8 },

    // Discipline Card (clean surface.default, DayViewCards rhythm)
    discCard: { borderRadius: 18, overflow: "hidden" },
    discHeaderCard: {
        paddingLeft: 18,
        paddingRight: 14,
        paddingVertical: 14,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
    },
    discLeftCol: {
        flex: 1,
        minWidth: 0,
        gap: 2,
    },
    discTitleRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        minWidth: 0,
    },
    discTitleText: {
        flexShrink: 1,
        lineHeight: 20,
    },
    optionChip: {
        paddingHorizontal: 8,
        paddingVertical: 1,
        borderRadius: 50,
        flexShrink: 0,
    },
    miniStreakPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
        paddingHorizontal: 8,
        paddingVertical: 1,
        borderRadius: 50,
        flexShrink: 0,
    },
    discAvgStack: {
        alignItems: "flex-end",
        justifyContent: "center",
        gap: 4,
        flexShrink: 0,
    },
    discAvgChip: {
        minWidth: 60,
        paddingHorizontal: 12,
        paddingVertical: 5,
        borderRadius: 50,
        alignItems: "center",
    },
    discMetaRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
    },
    discMetaItem: {
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
        flexShrink: 1,
    },

    // Expanded Body
    discExpandedBody: {
        borderTopWidth: 1,
        paddingHorizontal: 14,
        paddingTop: 12,
        paddingBottom: 14,
        gap: 10,
    },
    subFilterRow: { flexDirection: "row", gap: 6, paddingRight: 4 },
    subFilterChip: {
        paddingHorizontal: 11,
        paddingVertical: 6,
        borderRadius: 999,
        borderWidth: 1,
    },
    discStatsStrip: {
        borderRadius: 12,
        padding: 12,
        gap: 8,
    },
    statsMetaRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
    statsMetaChip: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
    },
    appreciationBox: {
        borderRadius: 12,
        borderLeftWidth: 3,
        paddingHorizontal: 12,
        paddingVertical: 9,
        gap: 2,
    },
    gradesList: { gap: 6 },
    emptyDiscRow: {
        borderRadius: 12,
        paddingVertical: 14,
        paddingHorizontal: 12,
    },

    // Grade Row
    gradeRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        borderRadius: 12,
        borderWidth: 1,
        paddingHorizontal: 12,
        paddingVertical: 10,
    },
    gradeRowLeft: { flex: 1, minWidth: 0, gap: 2 },
    gradeMetaRow: {
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 5,
    },
    microChip: {
        paddingHorizontal: 6,
        paddingVertical: 1,
        borderRadius: 5,
    },
    gradeBadgesRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        flexShrink: 0,
    },
    gradeRowRight: {
        alignItems: "flex-end",
        flexShrink: 0,
        minWidth: 48,
    },
    statusTagPill: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 999,
        borderWidth: 1,
    },

    // Simulated Grade Row
    simRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        borderRadius: 12,
        borderWidth: 1,
        borderStyle: "dashed",
        paddingHorizontal: 12,
        paddingVertical: 9,
    },
    simTitleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
    simBadge: {
        paddingHorizontal: 5,
        paddingVertical: 1,
        borderRadius: 4,
        flexShrink: 0,
    },
    simRight: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        flexShrink: 0,
    },
    simScoreText: {
        minWidth: 44,
        marginLeft: 2,
    },

    addSimBtn: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        borderRadius: 12,
        borderWidth: 1,
        paddingVertical: 10,
    },

    // Recent Feed
    emptySection: {
        paddingVertical: 36,
        alignItems: "center",
        gap: 8,
    },
    recentCard: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        paddingHorizontal: 16,
        paddingVertical: 12,
    },
    recentCenter: { flex: 1, minWidth: 0, gap: 2 },
    recentSubjectText: { lineHeight: 20 },
    recentGradePill: {
        minWidth: 60,
        paddingHorizontal: 12,
        paddingVertical: 5,
        borderRadius: 50,
        alignItems: "center",
        flexShrink: 0,
    },
});
