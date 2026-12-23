import { Text, TextInput } from "@/components/core";
import GoBackHeader from "@/components/navigation/GoBackHeader";
import {
    BestGrade,
    EqualToDisciplineAverage,
    MaxGrade,
    UpTheStreak,
    UpperThanClassAverage,
    UpperThanDisciplineAverage,
} from "@/components/svg";
import {
    type DisciplineV2,
    findHydratedGradeV2,
    formatDeltaV2,
    formatGradeV2,
    formatLongDateFr,
    GRADE_BADGE_META,
    type GradeBadgeId,
    type GradeV2,
    type LegacyGradeParams,
    type PeriodV2,
    previewSimulationImpact,
    type SimulatedGradeV2,
    useGradesV2,
} from "@/features/grades/v2/gradesV2";
import { useCustomDataStore } from "@/hooks/useCustomDataStore";
import { useHaptic } from "@/hooks/useHaptics";
import { useSettingsStore } from "@/hooks/useSettingsStore";
import { useTheme } from "@/hooks/useThemeStore";
import { useUserStore } from "@/hooks/useUserStore";
import { routesNames } from "@/router/config/routesNames";
import { withAlpha } from "@/themes/color";
import { FileCheck2, FileText, Sparkles, Trash2 } from "lucide-react-native";
import { memo, type FC, useEffect, useMemo, useState } from "react";

const TypedGoBackHeader = GoBackHeader as FC<{
    onPress?: () => void;
    fallbackRoute?: string;
}>;
import {
    KeyboardAvoidingView,
    type LayoutChangeEvent,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";
import Animated, {
    useAnimatedStyle,
    useSharedValue,
    withSpring,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

/* -------------------------------------------------------------------------- */
/*                                 Constants                                  */
/* -------------------------------------------------------------------------- */

const BADGE_SVGS: Record<GradeBadgeId, FC<{ size?: number }>> = {
    max_grade: MaxGrade,
    best_grade: BestGrade,
    upper_than_class_average: UpperThanClassAverage,
    upper_than_discipline_average: UpperThanDisciplineAverage,
    equal_to_discipline_average: EqualToDisciplineAverage,
    up_the_streak: UpTheStreak,
};

const OUT_OF_PRESETS = [20, 10, 5, 40] as const;
const COEF_PRESETS = [0.5, 1, 2, 3, 4] as const;
const DOT_SIZE = 12;
const SIM_RING_SIZE = 10;
const TICK_WIDTH = 2.5;
const TRACK_SPRING = { damping: 24, stiffness: 220, mass: 0.7 };

/* -------------------------------------------------------------------------- */
/*                                Pure Helpers                                */
/* -------------------------------------------------------------------------- */

function sanitizeDecimalInput(raw: string): string {
    return raw.replace(/[^0-9.,]/g, "");
}

function parseInputDecimal(raw: string): number | null {
    const cleaned = raw.trim().replace(",", ".");
    if (!cleaned || !/^\d+(?:\.\d+)?$/.test(cleaned)) return null;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
}

function clamp01(value: number): number {
    return Math.min(1, Math.max(0, value));
}

function getModalShadow(isDark: boolean) {
    return {
        boxShadow: [
            {
                offsetX: 0,
                offsetY: 8,
                blurRadius: 24,
                spreadDistance: 0,
                color: `hsla(0, 0%, 0%, ${isDark ? 0.45 : 0.16})`,
            },
        ],
    };
}

export function renderGradeBadgeIcon(badge: GradeBadgeId, size = 16) {
    const Comp = BADGE_SVGS[badge];
    return Comp ? <Comp size={size} /> : null;
}

/* -------------------------------------------------------------------------- */
/*                                  RangeBar                                  */
/* -------------------------------------------------------------------------- */

export interface RangeBarProps {
    min: number | null;
    classAvg: number | null;
    max: number | null;
    studentValue: number | null;
    simulatedValue?: number | null;
    scale: number;
    accentColor: string;
    showCaption?: boolean;
}

export const RangeBar = memo(function RangeBar({
    min,
    classAvg,
    max,
    studentValue,
    simulatedValue = null,
    scale,
    accentColor,
    showCaption = true,
}: RangeBarProps) {
    const { colors, isDark } = useTheme();
    const playAnimations = useSettingsStore(
        (s) => s.interactions.playAnimations
    );
    const safeScale = scale > 0 ? scale : 20;

    const trackWidth = useSharedValue(0);
    const studentPos = useSharedValue(0);
    const classPos = useSharedValue(0);
    const simPos = useSharedValue(0);

    const hasRange = min !== null && max !== null && max >= min;
    const minRatio = hasRange ? clamp01(min / safeScale) : 0;
    const maxRatio = hasRange ? clamp01(max / safeScale) : 0;
    const classRatio = classAvg !== null ? clamp01(classAvg / safeScale) : 0;
    const studentRatio =
        studentValue !== null ? clamp01(studentValue / safeScale) : 0;
    const simRatio =
        simulatedValue !== null ? clamp01(simulatedValue / safeScale) : 0;

    const updatePositions = (w: number, animate: boolean) => {
        if (w <= 0) return;
        const apply = (target: number) =>
            animate && playAnimations ? withSpring(target, TRACK_SPRING) : target;
        studentPos.value = apply(studentRatio * w);
        classPos.value = apply(classRatio * w);
        simPos.value = apply(simRatio * w);
    };

    const handleLayout = (event: LayoutChangeEvent) => {
        const w = event.nativeEvent.layout.width;
        trackWidth.value = w;
        updatePositions(w, false);
    };

    useEffect(() => {
        if (trackWidth.value > 0) {
            updatePositions(trackWidth.value, true);
        }
    }, [studentRatio, classRatio, simRatio, playAnimations]);

    const bandStyle = useAnimatedStyle(() => {
        const w = trackWidth.value;
        const left = minRatio * w;
        const rawWidth = Math.max(10, (maxRatio - minRatio) * w);
        return {
            left,
            width: Math.min(rawWidth, Math.max(0, w - left)),
        };
    });

    const classTickStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: classPos.value - TICK_WIDTH / 2 }],
    }));

    const studentDotStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: studentPos.value - DOT_SIZE / 2 }],
    }));

    const simRingStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: simPos.value - SIM_RING_SIZE / 2 }],
    }));

    const deltaConnectorStyle = useAnimatedStyle(() => {
        const start = Math.min(studentPos.value, simPos.value);
        const width = Math.abs(simPos.value - studentPos.value);
        return { left: start, width };
    });

    const hasSim = simulatedValue !== null;
    const simDeltaPositive =
        hasSim && studentValue !== null
            ? simulatedValue >= studentValue
            : true;
    const simColor = simDeltaPositive
        ? colors.state.success
        : colors.state.warning;

    return (
        <View>
            <View style={styles.rangeTrackWrap} onLayout={handleLayout}>
                <View
                    style={[
                        styles.rangeBaseTrack,
                        {
                            backgroundColor: isDark
                                ? colors.surface.muted
                                : withAlpha(colors.border.strong, 0.16),
                        },
                    ]}
                />

                {hasRange ? (
                    <Animated.View
                        style={[
                            styles.rangeSpreadBand,
                            {
                                backgroundColor: withAlpha(
                                    accentColor,
                                    isDark ? 0.3 : 0.22
                                ),
                            },
                            bandStyle,
                        ]}
                    />
                ) : null}

                {hasSim && studentValue !== null ? (
                    <Animated.View
                        style={[
                            styles.rangeSimConnector,
                            { backgroundColor: simColor },
                            deltaConnectorStyle,
                        ]}
                    />
                ) : null}

                {classAvg !== null ? (
                    <Animated.View
                        style={[
                            styles.rangeClassTick,
                            { backgroundColor: colors.text.secondary },
                            classTickStyle,
                        ]}
                    />
                ) : null}

                {hasSim ? (
                    <Animated.View
                        style={[
                            styles.rangeSimRing,
                            {
                                borderColor: simColor,
                                backgroundColor: colors.surface.default,
                            },
                            simRingStyle,
                        ]}
                    />
                ) : null}

                {studentValue !== null ? (
                    <Animated.View
                        style={[
                            styles.rangeStudentDot,
                            {
                                backgroundColor: accentColor,
                                borderColor: colors.surface.default,
                            },
                            studentDotStyle,
                        ]}
                    />
                ) : null}
            </View>

            {showCaption ? (
                <View style={styles.rangeCaptionRow}>
                    <View style={styles.rangeCaptionItem}>
                        <Text
                            preset="meta.sm"
                            size={11}
                            color={colors.text.secondary}
                            maxFontSizeMultiplier={1.15}
                        >
                            Min
                        </Text>
                        <Text
                            preset="metric.xs"
                            weight="bold"
                            maxFontSizeMultiplier={1.15}
                        >
                            {formatGradeV2(min)}
                        </Text>
                    </View>
                    <View
                        style={[
                            styles.rangeCaptionItem,
                            styles.rangeCaptionCenter,
                        ]}
                    >
                        <Text
                            preset="meta.sm"
                            size={11}
                            color={colors.text.secondary}
                            maxFontSizeMultiplier={1.15}
                        >
                            Classe
                        </Text>
                        <Text
                            preset="metric.xs"
                            weight="bold"
                            maxFontSizeMultiplier={1.15}
                        >
                            {formatGradeV2(classAvg)}
                        </Text>
                    </View>
                    <View
                        style={[
                            styles.rangeCaptionItem,
                            styles.rangeCaptionRight,
                        ]}
                    >
                        <Text
                            preset="meta.sm"
                            size={11}
                            color={colors.text.secondary}
                            maxFontSizeMultiplier={1.15}
                        >
                            Max
                        </Text>
                        <Text
                            preset="metric.xs"
                            weight="bold"
                            maxFontSizeMultiplier={1.15}
                        >
                            {formatGradeV2(max)}
                        </Text>
                    </View>
                </View>
            ) : null}

            {/* Compact visual legend matching active markers */}
            {showCaption && (hasRange || classAvg !== null || studentValue !== null || hasSim) ? (
                <View style={styles.rangeLegendRow}>
                    {hasRange ? (
                        <View style={styles.rangeLegendItem}>
                            <View
                                style={[
                                    styles.rangeLegendBand,
                                    {
                                        backgroundColor: withAlpha(
                                            accentColor,
                                            isDark ? 0.36 : 0.28
                                        ),
                                    },
                                ]}
                            />
                            <Text
                                preset="meta.sm"
                                size={10}
                                color={colors.text.secondary}
                                maxFontSizeMultiplier={1.15}
                            >
                                Plage classe
                            </Text>
                        </View>
                    ) : null}
                    {classAvg !== null ? (
                        <View style={styles.rangeLegendItem}>
                            <View
                                style={[
                                    styles.rangeLegendTick,
                                    { backgroundColor: colors.text.secondary },
                                ]}
                            />
                            <Text
                                preset="meta.sm"
                                size={10}
                                color={colors.text.secondary}
                                maxFontSizeMultiplier={1.15}
                            >
                                Moy. classe
                            </Text>
                        </View>
                    ) : null}
                    {studentValue !== null ? (
                        <View style={styles.rangeLegendItem}>
                            <View
                                style={[
                                    styles.rangeLegendDot,
                                    { backgroundColor: accentColor },
                                ]}
                            />
                            <Text
                                preset="meta.sm"
                                size={10}
                                color={colors.text.secondary}
                                maxFontSizeMultiplier={1.15}
                            >
                                Toi
                            </Text>
                        </View>
                    ) : null}
                    {hasSim ? (
                        <View style={styles.rangeLegendItem}>
                            <View
                                style={[
                                    styles.rangeLegendRing,
                                    {
                                        borderColor: simColor,
                                        backgroundColor: colors.surface.default,
                                    },
                                ]}
                            />
                            <Text
                                preset="meta.sm"
                                size={10}
                                color={colors.text.secondary}
                                maxFontSizeMultiplier={1.15}
                            >
                                Simulée
                            </Text>
                        </View>
                    ) : null}
                </View>
            ) : null}
        </View>
    );
});

/* -------------------------------------------------------------------------- */
/*                              GradeDetailBody                               */
/* -------------------------------------------------------------------------- */

interface GradeDetailBodyProps {
    grade: GradeV2;
    disciplineAverage: number | null;
}

export const GradeDetailBody = memo(function GradeDetailBody({
    grade,
    disciplineAverage,
}: GradeDetailBodyProps) {
    const { colors, isDark } = useTheme();
    const hasNumeric = grade.numericValue !== null;
    const hasClassStats =
        grade.classMin !== null ||
        grade.classAverage !== null ||
        grade.classMax !== null;
    const classDelta =
        hasNumeric && grade.classAverage !== null
            ? grade.numericValue! - grade.classAverage
            : null;
    const showNormalized =
        hasNumeric && grade.outOf !== 20 && grade.normalizedOutOf20 !== null;
    const showPublishedDate =
        Boolean(grade.dateSaisie) && grade.dateSaisie !== grade.date;

    const statusChips: Array<{ label: string; color: string }> = [];
    if (showNormalized) {
        statusChips.push({
            label: `= ${formatGradeV2(grade.normalizedOutOf20)}/20`,
            color: grade.disciplineColor,
        });
    }
    if (grade.notSignificant) {
        statusChips.push({
            label: "Non significatif",
            color: colors.text.secondary,
        });
    }
    if (grade.isBonus) {
        statusChips.push({
            label: "Bonus · Valorisée",
            color: colors.state.success,
        });
    }
    if (grade.isExam) {
        statusChips.push({
            label: "Examen blanc",
            color: colors.brand.primary,
        });
    }

    return (
        <View style={styles.detailBody}>
            {/* Hero Block */}
            <View style={styles.detailHero}>
                <Text
                    preset="heading.section"
                    weight="bold"
                    align="center"
                    style={styles.detailTitle}
                >
                    {grade.libelle}
                </Text>

                {hasNumeric ? (
                    <View style={styles.detailScoreRow}>
                        <Text
                            preset="metric.xl"
                            size={36}
                            color={
                                grade.notSignificant
                                    ? colors.text.secondary
                                    : grade.disciplineColor
                            }
                            maxFontSizeMultiplier={1.15}
                        >
                            {grade.notSignificant
                                ? `(${formatGradeV2(grade.numericValue)})`
                                : formatGradeV2(grade.numericValue)}
                        </Text>
                        <Text
                            preset="metric.md"
                            color={colors.text.secondary}
                            maxFontSizeMultiplier={1.15}
                        >
                            /{formatGradeV2(grade.outOf, "auto")}
                        </Text>
                    </View>
                ) : (
                    <View
                        style={[
                            styles.detailStatusHeroPill,
                            {
                                backgroundColor: withAlpha(
                                    grade.onlySkills
                                        ? colors.brand.primary
                                        : grade.statusShort === "Abs"
                                          ? colors.state.warning
                                          : colors.text.secondary,
                                    isDark ? 0.2 : 0.12
                                ),
                            },
                        ]}
                    >
                        <Text
                            preset="cardTitle.lg"
                            color={
                                grade.onlySkills
                                    ? colors.brand.primary
                                    : grade.statusShort === "Abs"
                                      ? colors.state.warning
                                      : colors.text.primary
                            }
                        >
                            {grade.statusLong || grade.statusShort || "—"}
                        </Text>
                    </View>
                )}

                {statusChips.length > 0 ? (
                    <View style={styles.chipWrapCenter}>
                        {statusChips.map((chip) => (
                            <View
                                key={chip.label}
                                style={[
                                    styles.metaChip,
                                    {
                                        backgroundColor: withAlpha(
                                            chip.color,
                                            isDark ? 0.16 : 0.11
                                        ),
                                    },
                                ]}
                            >
                                <Text
                                    preset="badge.sm"
                                    size={11}
                                    color={chip.color}
                                    maxFontSizeMultiplier={1.15}
                                >
                                    {chip.label}
                                </Text>
                            </View>
                        ))}
                    </View>
                ) : null}
            </View>

            {/* Quick Metric Tiles */}
            <View style={styles.metricTilesRow}>
                <View
                    style={[
                        styles.metricTile,
                        { backgroundColor: colors.surface.muted },
                    ]}
                >
                    <Text
                        preset="meta.sm"
                        size={11}
                        color={colors.text.secondary}
                    >
                        Coefficient
                    </Text>
                    <Text
                        preset="metric.sm"
                        weight="bold"
                        maxFontSizeMultiplier={1.15}
                    >
                        {formatGradeV2(grade.coef, "auto")}
                    </Text>
                </View>

                <View
                    style={[
                        styles.metricTile,
                        { backgroundColor: colors.surface.muted },
                    ]}
                >
                    <Text
                        preset="meta.sm"
                        size={11}
                        color={colors.text.secondary}
                    >
                        Écart classe
                    </Text>
                    <Text
                        preset="metric.sm"
                        weight="bold"
                        color={
                            classDelta === null
                                ? colors.text.secondary
                                : classDelta > 0
                                  ? colors.state.success
                                  : classDelta < 0
                                    ? colors.state.warning
                                    : colors.text.primary
                        }
                        maxFontSizeMultiplier={1.15}
                    >
                        {classDelta !== null ? formatDeltaV2(classDelta) : "—"}
                    </Text>
                </View>

                <View
                    style={[
                        styles.metricTile,
                        { backgroundColor: colors.surface.muted },
                    ]}
                >
                    <Text
                        preset="meta.sm"
                        size={11}
                        color={colors.text.secondary}
                    >
                        Moy. matière
                    </Text>
                    <Text
                        preset="metric.sm"
                        weight="bold"
                        color={
                            disciplineAverage !== null
                                ? grade.disciplineColor
                                : colors.text.secondary
                        }
                        maxFontSizeMultiplier={1.15}
                    >
                        {formatGradeV2(disciplineAverage)}
                    </Text>
                </View>
            </View>

            {/* Class Positioning */}
            {hasClassStats ? (
                <View
                    style={[
                        styles.detailCard,
                        { backgroundColor: colors.surface.muted },
                    ]}
                >
                    <Text
                        preset="meta.sm"
                        size={12}
                        weight="semibold"
                        color={colors.text.secondary}
                        style={styles.detailCardHeading}
                    >
                        Position dans la classe
                    </Text>
                    <RangeBar
                        min={grade.classMin}
                        classAvg={grade.classAverage}
                        max={grade.classMax}
                        studentValue={grade.numericValue}
                        scale={grade.outOf}
                        accentColor={grade.disciplineColor}
                    />
                </View>
            ) : null}

            {/* Badges with Explicit French Labels */}
            {grade.badges.length > 0 ? (
                <View style={styles.badgesWrap}>
                    {grade.badges.map((badgeId) => {
                        const meta = GRADE_BADGE_META[badgeId];
                        return (
                            <View
                                key={badgeId}
                                style={[
                                    styles.badgePill,
                                    {
                                        backgroundColor: colors.surface.muted,
                                        borderColor: colors.border.subtle,
                                    },
                                ]}
                            >
                                {renderGradeBadgeIcon(badgeId, 18)}
                                <Text
                                    preset="meta.sm"
                                    size={12}
                                    weight="semibold"
                                    maxFontSizeMultiplier={1.15}
                                >
                                    {meta.label}
                                </Text>
                            </View>
                        );
                    })}
                </View>
            ) : null}

            {/* Context & Metadata */}
            <View
                style={[
                    styles.detailCard,
                    { backgroundColor: colors.surface.muted },
                ]}
            >
                <DetailMetaRow
                    label="Type"
                    value={grade.homeworkType || "Non spécifié"}
                />
                <DetailMetaRow
                    label="Date du devoir"
                    value={formatLongDateFr(grade.date)}
                />
                {showPublishedDate ? (
                    <DetailMetaRow
                        label="Publiée le"
                        value={formatLongDateFr(grade.dateSaisie)}
                    />
                ) : null}
                <DetailMetaRow
                    label={
                        grade.teachers.length > 1 ? "Enseignants" : "Enseignant"
                    }
                    value={
                        grade.teachers.length > 0
                            ? grade.teachers.join(", ")
                            : "Non renseigné"
                    }
                />

                {grade.comment ? (
                    <View
                        style={[
                            styles.commentBlock,
                            { borderTopColor: colors.border.subtle },
                        ]}
                    >
                        <Text
                            preset="meta.sm"
                            size={11}
                            weight="semibold"
                            color={colors.text.secondary}
                        >
                            Commentaire
                        </Text>
                        <Text preset="body.sm">{grade.comment}</Text>
                    </View>
                ) : null}

                {grade.qcmTitle ||
                grade.hasSubjectFile ||
                grade.hasCorrectionFile ? (
                    <View
                        style={[
                            styles.attachmentsRow,
                            { borderTopColor: colors.border.subtle },
                        ]}
                    >
                        {grade.qcmTitle ? (
                            <View
                                style={[
                                    styles.attachChip,
                                    {
                                        backgroundColor: withAlpha(
                                            colors.brand.primary,
                                            isDark ? 0.16 : 0.1
                                        ),
                                    },
                                ]}
                            >
                                <Sparkles
                                    size={13}
                                    color={colors.brand.primary}
                                />
                                <Text
                                    preset="badge.sm"
                                    size={11}
                                    color={colors.brand.primary}
                                >
                                    QCM : {grade.qcmTitle}
                                </Text>
                            </View>
                        ) : null}
                        {grade.hasSubjectFile ? (
                            <View
                                style={[
                                    styles.attachChip,
                                    { backgroundColor: colors.surface.default },
                                ]}
                            >
                                <FileText
                                    size={13}
                                    color={colors.text.secondary}
                                />
                                <Text preset="badge.sm" size={11}>
                                    Sujet joint
                                </Text>
                            </View>
                        ) : null}
                        {grade.hasCorrectionFile ? (
                            <View
                                style={[
                                    styles.attachChip,
                                    { backgroundColor: colors.surface.default },
                                ]}
                            >
                                <FileCheck2
                                    size={13}
                                    color={colors.state.success}
                                />
                                <Text preset="badge.sm" size={11}>
                                    Corrigé joint
                                </Text>
                            </View>
                        ) : null}
                    </View>
                ) : null}
            </View>

            {/* Competencies */}
            {grade.skills.length > 0 ? (
                <View style={styles.skillsSection}>
                    <Text
                        preset="meta.sm"
                        size={12}
                        weight="bold"
                        color={colors.text.secondary}
                        style={styles.skillsEyebrow}
                    >
                        COMPÉTENCES ÉVALUÉES ({grade.skills.length})
                    </Text>
                    <View style={styles.skillsList}>
                        {grade.skills.map((skill) => (
                            <View
                                key={skill.id}
                                style={[
                                    styles.skillCard,
                                    { backgroundColor: colors.surface.muted },
                                ]}
                            >
                                <View style={styles.skillTopRow}>
                                    <Text
                                        preset="cardTitle.sm"
                                        style={styles.flexOne}
                                    >
                                        {skill.name}
                                    </Text>
                                    <View
                                        style={[
                                            styles.skillLevelPill,
                                            {
                                                backgroundColor: withAlpha(
                                                    skill.levelColor,
                                                    isDark ? 0.18 : 0.12
                                                ),
                                                borderColor: withAlpha(
                                                    skill.levelColor,
                                                    isDark ? 0.35 : 0.24
                                                ),
                                            },
                                        ]}
                                    >
                                        <View
                                            style={[
                                                styles.skillLevelDot,
                                                {
                                                    backgroundColor:
                                                        skill.levelColor,
                                                },
                                            ]}
                                        />
                                        <Text
                                            preset="meta.sm"
                                            size={11}
                                            weight="semibold"
                                            color={colors.text.primary}
                                            maxFontSizeMultiplier={1.15}
                                        >
                                            {skill.levelLabel}
                                        </Text>
                                    </View>
                                </View>
                                {skill.description ? (
                                    <Text
                                        preset="body.sm"
                                        color={colors.text.secondary}
                                    >
                                        {skill.description}
                                    </Text>
                                ) : null}
                            </View>
                        ))}
                    </View>
                </View>
            ) : null}
        </View>
    );
});

function DetailMetaRow({ label, value }: { label: string; value: string }) {
    const { colors } = useTheme();
    return (
        <View style={styles.metaRow}>
            <Text
                preset="meta.sm"
                size={12}
                color={colors.text.secondary}
                style={styles.metaRowLabel}
            >
                {label}
            </Text>
            <Text
                preset="body.sm"
                weight="semibold"
                align="right"
                style={styles.flexOne}
            >
                {value}
            </Text>
        </View>
    );
}

/* -------------------------------------------------------------------------- */
/*                      GradeDetailModalV2 (WhatsNew DNA)                     */
/* -------------------------------------------------------------------------- */

export interface GradeDetailModalV2Props {
    grade: GradeV2 | null;
    disciplineAverage: number | null;
    onClose: () => void;
}

export function GradeDetailModalV2({
    grade,
    disciplineAverage,
    onClose,
}: GradeDetailModalV2Props) {
    const { colors, isDark } = useTheme();
    if (!grade) return null;

    const subjectLabel = grade.subDisciplineName
        ? `${grade.disciplineName} · ${grade.subDisciplineName}`
        : grade.disciplineName;

    return (
        <Modal
            visible
            transparent
            animationType="fade"
            statusBarTranslucent
            onRequestClose={onClose}
        >
            <View
                style={[
                    styles.modalBackdrop,
                    { backgroundColor: colors.background.modal },
                ]}
            >
                <Pressable onPress={onClose} style={StyleSheet.absoluteFill} />
                <View
                    style={[
                        styles.modalCard,
                        {
                            backgroundColor: colors.surface.default,
                            borderColor: colors.border.subtle,
                        },
                        getModalShadow(isDark),
                    ]}
                >
                    {/* Pinned Header */}
                    <View style={styles.modalHeader}>
                        <View
                            style={[
                                styles.modalSubjectPill,
                                {
                                    backgroundColor: withAlpha(
                                        grade.disciplineColor,
                                        isDark ? 0.16 : 0.12
                                    ),
                                },
                            ]}
                        >
                            <View
                                style={[
                                    styles.subjectDotSmall,
                                    { backgroundColor: grade.disciplineColor },
                                ]}
                            />
                            <Text
                                preset="badge.sm"
                                size={12}
                                color={grade.disciplineColor}
                                oneLine
                                maxFontSizeMultiplier={1.15}
                                style={styles.flexShrinkOne}
                            >
                                {subjectLabel}
                            </Text>
                        </View>
                    </View>

                    {/* Scrollable Body */}
                    <ScrollView
                        style={styles.modalScroll}
                        contentContainerStyle={styles.modalScrollContent}
                        showsVerticalScrollIndicator={false}
                    >
                        <GradeDetailBody
                            grade={grade}
                            disciplineAverage={disciplineAverage}
                        />
                    </ScrollView>

                    {/* Pinned Footer */}
                    <View
                        style={[
                            styles.modalFooter,
                            { borderTopColor: colors.border.subtle },
                        ]}
                    >
                        <Pressable
                            onPress={onClose}
                            style={({ pressed }) => [
                                styles.modalPrimaryBtn,
                                {
                                    backgroundColor: colors.brand.primary,
                                    opacity: pressed ? 0.85 : 1,
                                },
                            ]}
                        >
                            <Text
                                preset="control.md"
                                color={colors.text.onBrand}
                            >
                                Fermer
                            </Text>
                        </Pressable>
                    </View>
                </View>
            </View>
        </Modal>
    );
}

/* -------------------------------------------------------------------------- */
/*              GradeDetailsV2Screen (Bridge for Home LastGrades)             */
/* -------------------------------------------------------------------------- */

export function GradeDetailsV2Screen({
    route,
}: {
    route?: { params?: LegacyGradeParams };
}) {
    const { colors } = useTheme();
    const token = useUserStore((s) => s.token);
    const { data } = useGradesV2(token);

    const hydrated = useMemo(
        () => findHydratedGradeV2(data, route?.params),
        [data, route?.params]
    );

    const subjectLabel = hydrated
        ? hydrated.grade.subDisciplineName
            ? `${hydrated.grade.disciplineName} · ${hydrated.grade.subDisciplineName}`
            : hydrated.grade.disciplineName
        : "";

    return (
        <SafeAreaView
            edges={["top"]}
            style={[
                styles.detailsScreenRoot,
                { backgroundColor: colors.background.app },
            ]}
        >
            <View style={styles.detailsScreenHeader}>
                <TypedGoBackHeader
                    fallbackRoute={routesNames.client.grades.content}
                />
            </View>
            <ScrollView
                style={styles.flexOne}
                contentContainerStyle={styles.detailsScreenContent}
                showsVerticalScrollIndicator={false}
            >
                {hydrated ? (
                    <View
                        style={[
                            styles.detailsScreenCard,
                            {
                                backgroundColor: colors.surface.default,
                                borderColor: colors.border.subtle,
                            },
                        ]}
                    >
                        <View
                            style={[
                                styles.modalSubjectPill,
                                styles.detailsPillCenter,
                                {
                                    backgroundColor: withAlpha(
                                        hydrated.grade.disciplineColor,
                                        0.14
                                    ),
                                },
                            ]}
                        >
                            <View
                                style={[
                                    styles.subjectDotSmall,
                                    {
                                        backgroundColor:
                                            hydrated.grade.disciplineColor,
                                    },
                                ]}
                            />
                            <Text
                                preset="badge.sm"
                                color={hydrated.grade.disciplineColor}
                                oneLine
                            >
                                {subjectLabel}
                            </Text>
                        </View>
                        <GradeDetailBody
                            grade={hydrated.grade}
                            disciplineAverage={hydrated.discipline.realAverage}
                        />
                    </View>
                ) : (
                    <View
                        style={[
                            styles.detailsScreenCard,
                            {
                                backgroundColor: colors.surface.default,
                                borderColor: colors.border.subtle,
                            },
                        ]}
                    >
                        <Text preset="cardTitle.md" align="center">
                            {route?.params?.gradeData?.libelle ||
                                "Détail de la note indisponible"}
                        </Text>
                        <Text
                            preset="body.sm"
                            align="center"
                            color={colors.text.secondary}
                        >
                            Les informations complètes de cette évaluation ne
                            sont pas encore chargées.
                        </Text>
                    </View>
                )}
            </ScrollView>
        </SafeAreaView>
    );
}

/* -------------------------------------------------------------------------- */
/*                            SimulateGradeModalV2                            */
/* -------------------------------------------------------------------------- */

export interface SimulateGradeModalV2Props {
    visible: boolean;
    period: PeriodV2;
    targetScale: number;
    existingPeriodSims: SimulatedGradeV2[];
    initialDisciplineCode?: string | null;
    initialSubDisciplineCode?: string;
    editingSim?: SimulatedGradeV2 | null;
    onClose: () => void;
}

export function SimulateGradeModalV2({
    visible,
    period,
    targetScale,
    existingPeriodSims,
    initialDisciplineCode,
    initialSubDisciplineCode = "",
    editingSim = null,
    onClose,
}: SimulateGradeModalV2Props) {
    const { colors, isDark } = useTheme();
    const hapticSuccess = useHaptic("success");
    const hapticMedium = useHaptic("medium");
    const addSimulatedGrade = useCustomDataStore((s) => s.addSimulatedGrade);
    const removeSimulatedGrade = useCustomDataStore(
        (s) => s.removeSimulatedGrade
    );

    const isEditing = Boolean(editingSim);

    const otherPeriodSims = useMemo(
        () =>
            editingSim
                ? existingPeriodSims.filter((s) => s.id !== editingSim.id)
                : existingPeriodSims,
        [existingPeriodSims, editingSim]
    );

    const disciplines = useMemo<DisciplineV2[]>(
        () => period.groups.flatMap((g) => g.disciplines),
        [period]
    );

    const [discCode, setDiscCode] = useState<string>("");
    const [subCode, setSubCode] = useState<string>("");
    const [gradeText, setGradeText] = useState("15");
    const [outOfText, setOutOfText] = useState(String(targetScale || 20));
    const [coefText, setCoefText] = useState("1");
    const [classAvgText, setClassAvgText] = useState("");
    const [titleText, setTitleText] = useState("");

    useEffect(() => {
        if (!visible) return;
        if (editingSim) {
            setDiscCode(editingSim.disciplineCode);
            setSubCode(editingSim.subDisciplineCode ?? "");
            setGradeText(String(editingSim.grade).replace(".", ","));
            setOutOfText(String(editingSim.outOf).replace(".", ","));
            setCoefText(String(editingSim.coef).replace(".", ","));
            setClassAvgText(
                editingSim.classAverage !== undefined
                    ? String(editingSim.classAverage).replace(".", ",")
                    : ""
            );
            setTitleText(editingSim.libelle);
            return;
        }
        const fallbackCode = disciplines[0]?.code ?? "";
        const nextCode =
            initialDisciplineCode &&
            disciplines.some((d) => d.code === initialDisciplineCode)
                ? initialDisciplineCode
                : fallbackCode;
        setDiscCode(nextCode);
        setSubCode(initialSubDisciplineCode);
        setGradeText("15");
        setOutOfText(String(targetScale || 20));
        setCoefText("1");
        setClassAvgText("");
        setTitleText("");
    }, [
        visible,
        editingSim,
        initialDisciplineCode,
        initialSubDisciplineCode,
        disciplines,
        targetScale,
    ]);

    const selectedDiscipline = useMemo(
        () => disciplines.find((d) => d.code === discCode) ?? null,
        [disciplines, discCode]
    );

    const parsedGrade = parseInputDecimal(gradeText);
    const parsedOutOf = parseInputDecimal(outOfText);
    const parsedCoef = parseInputDecimal(coefText);
    const hasClassAvgInput = classAvgText.trim().length > 0;
    const parsedClassAvg = hasClassAvgInput
        ? parseInputDecimal(classAvgText)
        : null;

    const validationError = useMemo<string | null>(() => {
        if (!selectedDiscipline) return "Choisis une matière.";
        if (parsedGrade === null || parsedGrade < 0)
            return "Saisis une note valide (≥ 0).";
        if (parsedOutOf === null || parsedOutOf <= 0)
            return "Le barème doit être supérieur à 0.";
        if (parsedGrade > parsedOutOf)
            return "La note ne peut pas dépasser le barème.";
        if (parsedCoef === null || parsedCoef <= 0)
            return "Le coefficient doit être supérieur à 0.";
        if (hasClassAvgInput && (parsedClassAvg === null || parsedClassAvg < 0))
            return "Saisis une moyenne de classe valide (≥ 0).";
        if (
            parsedClassAvg !== null &&
            parsedOutOf !== null &&
            parsedClassAvg > parsedOutOf
        )
            return "La moyenne de classe ne peut pas dépasser le barème.";
        return null;
    }, [
        selectedDiscipline,
        parsedGrade,
        parsedOutOf,
        parsedCoef,
        hasClassAvgInput,
        parsedClassAvg,
    ]);

    const canSubmit = validationError === null;

    const impact = useMemo(
        () =>
            previewSimulationImpact(
                period,
                otherPeriodSims,
                canSubmit && selectedDiscipline
                    ? {
                          disciplineCode: selectedDiscipline.code,
                          subDisciplineCode: subCode || undefined,
                          periodCode: period.code,
                          grade: parsedGrade!,
                          outOf: parsedOutOf!,
                          coef: parsedCoef!,
                      }
                    : null,
                targetScale
            ),
        [
            period,
            otherPeriodSims,
            canSubmit,
            selectedDiscipline,
            subCode,
            parsedGrade,
            parsedOutOf,
            parsedCoef,
            targetScale,
        ]
    );

    const handleSubmit = () => {
        if (!canSubmit || !selectedDiscipline) return;
        const simCount = otherPeriodSims.length + 1;
        const sim: SimulatedGradeV2 = {
            id:
                editingSim?.id ??
                `sim_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            disciplineCode: selectedDiscipline.code,
            subDisciplineCode: subCode || undefined,
            periodCode: period.code,
            libelle: titleText.trim() || `Simulation #${simCount}`,
            grade: parsedGrade!,
            outOf: parsedOutOf!,
            coef: parsedCoef!,
            classAverage: parsedClassAvg !== null ? parsedClassAvg : undefined,
            isSimulation: true,
        };
        if (editingSim) {
            removeSimulatedGrade(editingSim.id);
        }
        addSimulatedGrade(sim);
        hapticSuccess();
        onClose();
    };

    const handleDelete = () => {
        if (!editingSim) return;
        hapticMedium();
        removeSimulatedGrade(editingSim.id);
        onClose();
    };

    if (!visible) return null;

    const getDeltaColor = (delta: number | null) =>
        delta === null
            ? colors.brand.primary
            : delta > 0
              ? colors.state.success
              : delta < 0
                ? colors.state.warning
                : colors.text.secondary;

    return (
        <Modal
            visible
            transparent
            animationType="fade"
            statusBarTranslucent
            onRequestClose={onClose}
        >
            <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : "height"}
                style={[
                    styles.modalBackdrop,
                    { backgroundColor: colors.background.modal },
                ]}
            >
                <Pressable onPress={onClose} style={StyleSheet.absoluteFill} />
                <View
                    style={[
                        styles.simCard,
                        {
                            backgroundColor: colors.surface.default,
                            borderColor: colors.border.subtle,
                        },
                        getModalShadow(isDark),
                    ]}
                >
                    {/* Header */}
                    <View style={styles.simHeader}>
                        <Text preset="heading.section" weight="bold">
                            {isEditing
                                ? "Modifier la simulation"
                                : "Simuler une note"}
                        </Text>
                        {isEditing ? (
                            <Pressable
                                onPress={handleDelete}
                                hitSlop={8}
                                accessibilityRole="button"
                                accessibilityLabel={`Supprimer la simulation ${editingSim?.libelle ?? ""}`}
                                style={({ pressed }) => [
                                    styles.modalCloseBtn,
                                    {
                                        backgroundColor: withAlpha(
                                            colors.state.warning,
                                            isDark ? 0.18 : 0.1
                                        ),
                                        opacity: pressed ? 0.65 : 1,
                                    },
                                ]}
                            >
                                <Trash2
                                    size={15}
                                    color={colors.state.warning}
                                />
                            </Pressable>
                        ) : null}
                    </View>

                    {/* Pinned Live Impact Preview */}
                    <View
                        style={[
                            styles.impactBanner,
                            {
                                backgroundColor: canSubmit
                                    ? withAlpha(
                                          getDeltaColor(impact.generalDelta),
                                          isDark ? 0.14 : 0.09
                                      )
                                    : colors.surface.muted,
                                borderColor: canSubmit
                                    ? withAlpha(
                                          getDeltaColor(impact.generalDelta),
                                          isDark ? 0.3 : 0.22
                                      )
                                    : colors.border.subtle,
                            },
                        ]}
                    >
                        <View style={styles.impactCol}>
                            <Text
                                preset="meta.sm"
                                size={11}
                                color={colors.text.secondary}
                            >
                                Matière
                            </Text>
                            <Text
                                preset="metric.sm"
                                weight="bold"
                                color={
                                    canSubmit
                                        ? getDeltaColor(impact.disciplineDelta)
                                        : colors.text.secondary
                                }
                                oneLine
                                maxFontSizeMultiplier={1.15}
                            >
                                {canSubmit
                                    ? `${formatGradeV2(impact.disciplineReal)} → ${formatGradeV2(impact.disciplineSimulated)}`
                                    : "—"}
                            </Text>
                            {canSubmit && impact.disciplineDelta !== null ? (
                                <Text
                                    preset="meta.sm"
                                    size={11}
                                    weight="semibold"
                                    color={getDeltaColor(
                                        impact.disciplineDelta
                                    )}
                                >
                                    {formatDeltaV2(impact.disciplineDelta)}
                                </Text>
                            ) : null}
                        </View>
                        <View
                            style={[
                                styles.impactDivider,
                                { backgroundColor: colors.border.subtle },
                            ]}
                        />
                        <View style={styles.impactCol}>
                            <Text
                                preset="meta.sm"
                                size={11}
                                color={colors.text.secondary}
                            >
                                Générale
                            </Text>
                            <Text
                                preset="metric.sm"
                                weight="bold"
                                color={
                                    canSubmit
                                        ? getDeltaColor(impact.generalDelta)
                                        : colors.text.secondary
                                }
                                oneLine
                                maxFontSizeMultiplier={1.15}
                            >
                                {canSubmit
                                    ? `${formatGradeV2(impact.generalReal)} → ${formatGradeV2(impact.generalSimulated)}`
                                    : "—"}
                            </Text>
                            {canSubmit && impact.generalDelta !== null ? (
                                <Text
                                    preset="meta.sm"
                                    size={11}
                                    weight="semibold"
                                    color={getDeltaColor(impact.generalDelta)}
                                >
                                    {formatDeltaV2(impact.generalDelta)}
                                </Text>
                            ) : null}
                        </View>
                    </View>

                    {/* Form */}
                    <ScrollView
                        style={styles.simScroll}
                        contentContainerStyle={styles.simScrollContent}
                        keyboardShouldPersistTaps="handled"
                        showsVerticalScrollIndicator={false}
                    >
                        {/* Inline Discipline Chips (never nested Modal!) */}
                        <View style={styles.fieldGroup}>
                            <Text preset="control.sm">Matière</Text>
                            <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={styles.chipsRow}
                            >
                                {disciplines.map((d) => {
                                    const active = d.code === discCode;
                                    return (
                                        <Pressable
                                            key={d.code}
                                            onPress={() => {
                                                setDiscCode(d.code);
                                                setSubCode("");
                                            }}
                                            style={[
                                                styles.pickerChip,
                                                {
                                                    backgroundColor: active
                                                        ? withAlpha(
                                                              d.color,
                                                              isDark
                                                                  ? 0.22
                                                                  : 0.14
                                                          )
                                                        : colors.surface.muted,
                                                    borderColor: active
                                                        ? d.color
                                                        : colors.border.subtle,
                                                },
                                            ]}
                                        >
                                            <View
                                                style={[
                                                    styles.subjectDotSmall,
                                                    { backgroundColor: d.color },
                                                ]}
                                            />
                                            <Text
                                                preset="badge.sm"
                                                size={12}
                                                color={
                                                    active
                                                        ? d.color
                                                        : colors.text.primary
                                                }
                                                oneLine
                                                maxFontSizeMultiplier={1.15}
                                            >
                                                {d.libelle}
                                            </Text>
                                        </Pressable>
                                    );
                                })}
                            </ScrollView>
                        </View>

                        {/* Sub-discipline Chips */}
                        {selectedDiscipline &&
                        selectedDiscipline.subDisciplines.length > 0 ? (
                            <View style={styles.fieldGroup}>
                                <Text preset="control.sm">Sous-matière</Text>
                                <View style={styles.chipsRowWrap}>
                                    {[
                                        { code: "", label: "Général" },
                                        ...selectedDiscipline.subDisciplines.map(
                                            (s) => ({
                                                code: s.code,
                                                label: s.libelle,
                                            })
                                        ),
                                    ].map((opt) => {
                                        const active = opt.code === subCode;
                                        return (
                                            <Pressable
                                                key={opt.code || "general"}
                                                onPress={() =>
                                                    setSubCode(opt.code)
                                                }
                                                style={[
                                                    styles.pickerChip,
                                                    {
                                                        backgroundColor: active
                                                            ? withAlpha(
                                                                  selectedDiscipline.color,
                                                                  isDark
                                                                      ? 0.22
                                                                      : 0.14
                                                              )
                                                            : colors.surface
                                                                  .muted,
                                                        borderColor: active
                                                            ? selectedDiscipline.color
                                                            : colors.border
                                                                  .subtle,
                                                    },
                                                ]}
                                            >
                                                <Text
                                                    preset="badge.sm"
                                                    size={12}
                                                    color={
                                                        active
                                                            ? selectedDiscipline.color
                                                            : colors.text
                                                                  .secondary
                                                    }
                                                >
                                                    {opt.label}
                                                </Text>
                                            </Pressable>
                                        );
                                    })}
                                </View>
                            </View>
                        ) : null}

                        {/* Grade / Scale */}
                        <View style={styles.fieldGroup}>
                            <Text preset="control.sm">Note et barème</Text>
                            <View style={styles.scoreInputRow}>
                                <TextInput
                                    value={gradeText}
                                    onChangeText={(t) =>
                                        setGradeText(sanitizeDecimalInput(t))
                                    }
                                    keyboardType="decimal-pad"
                                    placeholder="15"
                                    style={[
                                        styles.simInput,
                                        styles.flexOne,
                                        {
                                            backgroundColor:
                                                colors.surface.muted,
                                            borderColor:
                                                parsedGrade !== null &&
                                                parsedOutOf !== null &&
                                                parsedGrade > parsedOutOf
                                                    ? colors.state.warning
                                                    : colors.border.subtle,
                                        },
                                    ]}
                                />
                                <Text
                                    preset="metric.md"
                                    color={colors.text.secondary}
                                >
                                    /
                                </Text>
                                <TextInput
                                    value={outOfText}
                                    onChangeText={(t) =>
                                        setOutOfText(sanitizeDecimalInput(t))
                                    }
                                    keyboardType="decimal-pad"
                                    placeholder="20"
                                    style={[
                                        styles.simInput,
                                        styles.flexOne,
                                        {
                                            backgroundColor:
                                                colors.surface.muted,
                                            borderColor: colors.border.subtle,
                                        },
                                    ]}
                                />
                            </View>
                            <View style={styles.presetRow}>
                                {OUT_OF_PRESETS.map((preset) => {
                                    const active = parsedOutOf === preset;
                                    return (
                                        <Pressable
                                            key={preset}
                                            onPress={() =>
                                                setOutOfText(String(preset))
                                            }
                                            style={[
                                                styles.presetChip,
                                                {
                                                    backgroundColor: active
                                                        ? colors.brand.primary
                                                        : colors.surface.muted,
                                                },
                                            ]}
                                        >
                                            <Text
                                                preset="control.xs"
                                                weight="semibold"
                                                color={
                                                    active
                                                        ? colors.text.onBrand
                                                        : colors.text.secondary
                                                }
                                            >
                                                /{preset}
                                            </Text>
                                        </Pressable>
                                    );
                                })}
                            </View>
                        </View>

                        {/* Coef */}
                        <View style={styles.fieldGroup}>
                            <Text preset="control.sm">Coefficient</Text>
                            <TextInput
                                value={coefText}
                                onChangeText={(t) =>
                                    setCoefText(sanitizeDecimalInput(t))
                                }
                                keyboardType="decimal-pad"
                                placeholder="1"
                                style={[
                                    styles.simInput,
                                    {
                                        backgroundColor: colors.surface.muted,
                                        borderColor: colors.border.subtle,
                                    },
                                ]}
                            />
                            <View style={styles.presetRow}>
                                {COEF_PRESETS.map((preset) => {
                                    const active = parsedCoef === preset;
                                    return (
                                        <Pressable
                                            key={preset}
                                            onPress={() =>
                                                setCoefText(
                                                    String(preset).replace(
                                                        ".",
                                                        ","
                                                    )
                                                )
                                            }
                                            style={[
                                                styles.presetChip,
                                                {
                                                    backgroundColor: active
                                                        ? colors.brand.primary
                                                        : colors.surface.muted,
                                                },
                                            ]}
                                        >
                                            <Text
                                                preset="control.xs"
                                                weight="semibold"
                                                color={
                                                    active
                                                        ? colors.text.onBrand
                                                        : colors.text.secondary
                                                }
                                            >
                                                ×{String(preset).replace(".", ",")}
                                            </Text>
                                        </Pressable>
                                    );
                                })}
                            </View>
                        </View>

                        {/* Optional Estimated Class Average */}
                        <View style={styles.fieldGroup}>
                            <Text preset="control.sm">
                                Moyenne de classe (optionnel)
                            </Text>
                            <View style={styles.scoreInputRow}>
                                <TextInput
                                    value={classAvgText}
                                    onChangeText={(t) =>
                                        setClassAvgText(sanitizeDecimalInput(t))
                                    }
                                    keyboardType="decimal-pad"
                                    placeholder={
                                        selectedDiscipline?.classAverage !==
                                            null &&
                                        selectedDiscipline?.classAverage !==
                                            undefined
                                            ? formatGradeV2(
                                                  selectedDiscipline.classAverage
                                              )
                                            : "12"
                                    }
                                    style={[
                                        styles.simInput,
                                        styles.flexOne,
                                        {
                                            backgroundColor:
                                                colors.surface.muted,
                                            borderColor:
                                                hasClassAvgInput &&
                                                (parsedClassAvg === null ||
                                                    (parsedOutOf !== null &&
                                                        parsedClassAvg >
                                                            parsedOutOf))
                                                    ? colors.state.warning
                                                    : colors.border.subtle,
                                        },
                                    ]}
                                />
                                <Text
                                    preset="metric.sm"
                                    color={colors.text.secondary}
                                >
                                    /
                                    {parsedOutOf !== null
                                        ? formatGradeV2(parsedOutOf, "auto")
                                        : outOfText || "20"}
                                </Text>
                            </View>
                        </View>

                        {/* Optional Title */}
                        <View style={styles.fieldGroup}>
                            <Text preset="control.sm">Titre (optionnel)</Text>
                            <TextInput
                                value={titleText}
                                onChangeText={setTitleText}
                                placeholder={`Simulation #${existingPeriodSims.length + 1}`}
                                maxLength={40}
                                returnKeyType="done"
                                style={[
                                    styles.simInput,
                                    {
                                        backgroundColor: colors.surface.muted,
                                        borderColor: colors.border.subtle,
                                    },
                                ]}
                            />
                        </View>

                        {validationError ? (
                            <Text
                                preset="body.sm"
                                color={colors.state.warning}
                            >
                                {validationError}
                            </Text>
                        ) : null}
                    </ScrollView>

                    {/* Footer Buttons */}
                    <View style={styles.simFooter}>
                        <Pressable
                            onPress={onClose}
                            style={({ pressed }) => [
                                styles.simBtnCancel,
                                {
                                    backgroundColor: colors.surface.muted,
                                    opacity: pressed ? 0.75 : 1,
                                },
                            ]}
                        >
                            <Text preset="control.md">Annuler</Text>
                        </Pressable>
                        <Pressable
                            disabled={!canSubmit}
                            onPress={handleSubmit}
                            style={({ pressed }) => [
                                styles.simBtnSubmit,
                                {
                                    backgroundColor: colors.brand.primary,
                                    opacity: !canSubmit
                                        ? 0.45
                                        : pressed
                                          ? 0.85
                                          : 1,
                                },
                            ]}
                        >
                            <Text
                                preset="control.md"
                                color={colors.text.onBrand}
                            >
                                {isEditing ? "Enregistrer" : "Ajouter"}
                            </Text>
                        </Pressable>
                    </View>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
}

/* -------------------------------------------------------------------------- */
/*                                   Styles                                   */
/* -------------------------------------------------------------------------- */

const styles = StyleSheet.create({
    flexOne: { flex: 1 },
    flexShrinkOne: { flexShrink: 1 },
    subjectDotSmall: { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },

    // RangeBar
    rangeTrackWrap: {
        height: 22,
        justifyContent: "center",
        position: "relative",
    },
    rangeBaseTrack: {
        height: 6,
        borderRadius: 999,
        width: "100%",
    },
    rangeSpreadBand: {
        position: "absolute",
        height: 6,
        borderRadius: 999,
    },
    rangeSimConnector: {
        position: "absolute",
        height: 2,
        borderRadius: 1,
    },
    rangeClassTick: {
        position: "absolute",
        width: TICK_WIDTH,
        height: 12,
        borderRadius: 2,
        left: 0,
    },
    rangeStudentDot: {
        position: "absolute",
        width: DOT_SIZE,
        height: DOT_SIZE,
        borderRadius: DOT_SIZE / 2,
        borderWidth: 2,
        left: 0,
    },
    rangeSimRing: {
        position: "absolute",
        width: SIM_RING_SIZE,
        height: SIM_RING_SIZE,
        borderRadius: SIM_RING_SIZE / 2,
        borderWidth: 2,
        left: 0,
    },
    rangeCaptionRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        marginTop: 6,
    },
    rangeCaptionItem: { gap: 1 },
    rangeCaptionCenter: { alignItems: "center" },
    rangeCaptionRight: { alignItems: "flex-end" },
    rangeLegendRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 10,
        marginTop: 8,
    },
    rangeLegendItem: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
    },
    rangeLegendBand: {
        width: 12,
        height: 5,
        borderRadius: 999,
    },
    rangeLegendTick: {
        width: 2.5,
        height: 9,
        borderRadius: 2,
    },
    rangeLegendDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    rangeLegendRing: {
        width: 8,
        height: 8,
        borderRadius: 4,
        borderWidth: 1.5,
    },

    // Detail Body
    detailBody: { gap: 14 },
    detailHero: { alignItems: "center", gap: 6 },
    detailTitle: { paddingHorizontal: 4 },
    detailScoreRow: {
        flexDirection: "row",
        alignItems: "baseline",
        gap: 3,
    },
    detailStatusHeroPill: {
        paddingHorizontal: 16,
        paddingVertical: 6,
        borderRadius: 999,
        marginVertical: 2,
    },
    chipWrapCenter: {
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "center",
        gap: 6,
        marginTop: 2,
    },
    metaChip: {
        paddingHorizontal: 9,
        paddingVertical: 3,
        borderRadius: 999,
    },
    metricTilesRow: { flexDirection: "row", gap: 8 },
    metricTile: {
        flex: 1,
        borderRadius: 12,
        paddingVertical: 9,
        paddingHorizontal: 6,
        alignItems: "center",
        gap: 2,
    },
    detailCard: {
        borderRadius: 14,
        padding: 12,
        gap: 8,
    },
    detailCardHeading: { marginBottom: 2 },
    badgesWrap: {
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "center",
        gap: 6,
    },
    badgePill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 10,
        borderWidth: 1,
    },
    metaRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "flex-start",
        gap: 12,
    },
    metaRowLabel: { flexShrink: 0 },
    commentBlock: {
        borderTopWidth: 1,
        paddingTop: 8,
        gap: 3,
    },
    attachmentsRow: {
        borderTopWidth: 1,
        paddingTop: 8,
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 6,
    },
    attachChip: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        paddingHorizontal: 9,
        paddingVertical: 5,
        borderRadius: 8,
    },
    skillsSection: { gap: 8 },
    skillsEyebrow: { letterSpacing: 0.5, paddingHorizontal: 2 },
    skillsList: { gap: 6 },
    skillCard: {
        borderRadius: 12,
        padding: 11,
        gap: 4,
    },
    skillTopRow: {
        flexDirection: "row",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: 8,
    },
    skillLevelPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 999,
        borderWidth: 1,
        flexShrink: 0,
    },
    skillLevelDot: { width: 7, height: 7, borderRadius: 3.5 },

    // WhatsNew-style Modal
    modalBackdrop: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        padding: 20,
    },
    modalCard: {
        width: "100%",
        maxWidth: 360,
        maxHeight: "86%",
        borderRadius: 22,
        borderWidth: 1,
        overflow: "hidden",
    },
    modalHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 20,
        paddingTop: 18,
        paddingBottom: 10,
    },
    modalSubjectPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 999,
        flexShrink: 1,
    },
    modalCloseBtn: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
    },
    modalScroll: { flexShrink: 1 },
    modalScrollContent: {
        paddingHorizontal: 20,
        paddingBottom: 16,
    },
    modalFooter: {
        paddingHorizontal: 20,
        paddingTop: 10,
        paddingBottom: 18,
        borderTopWidth: 1,
    },
    modalPrimaryBtn: {
        borderRadius: 12,
        paddingVertical: 12,
        alignItems: "center",
        justifyContent: "center",
    },

    // Bridge Detail Screen
    detailsScreenRoot: { flex: 1 },
    detailsScreenHeader: { paddingHorizontal: 22, paddingBottom: 8 },
    detailsScreenContent: { paddingHorizontal: 22, paddingBottom: 32 },
    detailsScreenCard: {
        borderRadius: 22,
        borderWidth: 1,
        padding: 20,
        gap: 14,
    },
    detailsPillCenter: { alignSelf: "center" },

    // Simulate Modal
    simCard: {
        width: "100%",
        maxWidth: 360,
        maxHeight: "88%",
        borderRadius: 22,
        borderWidth: 1,
        padding: 20,
        gap: 12,
    },
    simHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    impactBanner: {
        flexDirection: "row",
        alignItems: "center",
        borderRadius: 14,
        borderWidth: 1,
        paddingVertical: 10,
        paddingHorizontal: 12,
    },
    impactCol: { flex: 1, alignItems: "center", gap: 1 },
    impactDivider: { width: 1, height: 34, marginHorizontal: 8 },
    simScroll: { flexShrink: 1 },
    simScrollContent: { gap: 13, paddingBottom: 4 },
    fieldGroup: { gap: 6 },
    chipsRow: { flexDirection: "row", gap: 6, paddingRight: 8 },
    chipsRowWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
    pickerChip: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 11,
        paddingVertical: 7,
        borderRadius: 999,
        borderWidth: 1,
    },
    scoreInputRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
    },
    simInput: {
        borderRadius: 12,
        borderWidth: 1,
        paddingHorizontal: 14,
        paddingVertical: 10,
        fontSize: 16,
    },
    presetRow: { flexDirection: "row", gap: 6 },
    presetChip: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 999,
    },
    simFooter: { flexDirection: "row", gap: 10, marginTop: 2 },
    simBtnCancel: {
        flex: 1,
        borderRadius: 12,
        paddingVertical: 12,
        alignItems: "center",
        justifyContent: "center",
    },
    simBtnSubmit: {
        flex: 1.4,
        borderRadius: 12,
        paddingVertical: 12,
        alignItems: "center",
        justifyContent: "center",
    },
});
