import { Text } from "@/components/core";
import {
    formatGrade,
    formatShortDateFr,
    type Grade,
    type SimulatedGrade,
} from "@/features/grades";
import { useHaptic } from "@/hooks/useHaptics";
import { useTheme } from "@/hooks/useThemeStore";
import { renderGradeBadgeIcon } from "./gradeBadgeIcons";
import { withAlpha } from "@/themes/color";
import { FileText } from "lucide-react-native";
import { memo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AMBER_HEX, TILE_RADIUS } from "./constants";

export interface GradeRowProps {
    grade: Grade;
    showSubDiscipline: boolean;
    onPress: (grade: Grade) => void;
}

export const GradeRow = memo(function GradeRow({
    grade,
    showSubDiscipline,
    onPress,
}: GradeRowProps) {
    const { colors, isDark } = useTheme();
    const isStreakUp = grade.actionOnStreak === "up";
    const hasNumeric = grade.numericValue !== null;
    const isAbs = grade.statusShort === "Abs";
    const evaluatedSkills = grade.skills.filter((skill) => skill.levelValue > 0);
    const visibleSkills = evaluatedSkills.slice(0, 5);
    const extraSkillsCount = evaluatedSkills.length - visibleSkills.length;

    const metaParts: string[] = [];
    if (showSubDiscipline && grade.subDisciplineName) {
        metaParts.push(grade.subDisciplineName);
    }
    const shortDate = formatShortDateFr(grade.date);
    if (shortDate) metaParts.push(shortDate);
    if (grade.coef !== 1) {
        metaParts.push(`Coef ${formatGrade(grade.coef, "auto")}`);
    }

    const visibleBadges = grade.badges.slice(0, 2);
    const extraBadgesCount = Math.max(
        0,
        grade.badges.length - visibleBadges.length
    );

    return (
        <Pressable
            onPress={() => onPress(grade)}
            style={({ pressed }) => [
                styles.gradeRow,
                {
                    backgroundColor: isStreakUp
                        ? withAlpha(AMBER_HEX, isDark ? 0.16 : 0.12)
                        : colors.surface.default,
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
                                { backgroundColor: colors.surface.muted },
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
                    {visibleSkills.length > 0 ? (
                        <View style={styles.skillDots}>
                            {visibleSkills.map((skill) => (
                                <View
                                    key={skill.id}
                                    accessible
                                    accessibilityLabel={`${skill.name} : ${skill.levelLabel}`}
                                    style={[
                                        styles.skillDot,
                                        { backgroundColor: skill.levelColor },
                                    ]}
                                />
                            ))}
                            {extraSkillsCount > 0 ? (
                                <Text
                                    preset="meta.sm"
                                    size={10}
                                    color={colors.text.secondary}
                                >
                                    +{extraSkillsCount}
                                </Text>
                            ) : null}
                        </View>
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
                            ? `(${formatGrade(grade.numericValue)})`
                            : formatGrade(grade.numericValue)}
                        {grade.outOf !== 20 ? (
                            <Text
                                preset="meta.sm"
                                size={11}
                                color={colors.text.secondary}
                            >
                                /{formatGrade(grade.outOf, "auto")}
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
                                borderColor:
                                    grade.onlySkills || isAbs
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

export interface SimulatedGradeRowProps {
    sim: SimulatedGrade;
    subDisciplineLabel: string | null;
    onEdit: (sim: SimulatedGrade) => void;
}

export const SimulatedGradeRow = memo(function SimulatedGradeRow({
    sim,
    subDisciplineLabel,
    onEdit,
}: SimulatedGradeRowProps) {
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
                        `Coef ${formatGrade(sim.coef, "auto")}`,
                        sim.classAverage !== undefined
                            ? `Classe ${formatGrade(sim.classAverage)}`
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
                    {formatGrade(sim.grade)}
                    {sim.outOf !== 20 ? (
                        <Text
                            preset="meta.sm"
                            size={11}
                            color={colors.text.secondary}
                        >
                            /{formatGrade(sim.outOf, "auto")}
                        </Text>
                    ) : null}
                </Text>
            </View>
        </Pressable>
    );
});

const styles = StyleSheet.create({
    flexShrinkOne: { flexShrink: 1 },
    gradeRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        borderRadius: TILE_RADIUS,
        paddingHorizontal: 16,
        paddingVertical: 11,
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
    skillDots: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
    },
    skillDot: { width: 8, height: 8, borderRadius: 4 },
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
    simRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        borderRadius: TILE_RADIUS,
        borderWidth: 1,
        borderStyle: "dashed",
        paddingHorizontal: 15,
        paddingVertical: 10,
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
});
