import { Text } from "@/components/core";
import { ExpressivePressable } from "@/components/ui";
import {
    formatGrade,
    formatShortDateFr,
    type Grade,
    type SimulatedGrade,
} from "@/features/grades";
import { useTheme } from "@/hooks/useThemeStore";
import { renderGradeBadgeIcon } from "./gradeBadgeIcons";
import { withAlpha } from "@/themes/color";
import { useResponsive } from "@/themes/responsive";
import {
    getTintAlpha,
    iconSize,
    radius,
    spacing,
    touchTarget,
} from "@/themes/tokens";
import { FileText } from "lucide-react-native";
import { memo } from "react";
import { StyleSheet, View } from "react-native";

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
    const tint = getTintAlpha(isDark);
    const { cardPadH, cardPadV } = useResponsive();
    const isStreakUp = grade.actionOnStreak === "up";
    const hasNumeric = grade.numericValue !== null;
    const isAbs = grade.statusShort === "Abs";
    const evaluatedSkills = grade.skills.filter((skill) => skill.levelValue > 0);
    const visibleSkills = evaluatedSkills.slice(0, 5);
    const extraSkillsCount = evaluatedSkills.length - visibleSkills.length;
    const skillsA11y =
        evaluatedSkills.length > 0
            ? `, ${evaluatedSkills.map((s) => `${s.name} : ${s.levelLabel}`).join(", ")}`
            : "";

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
        <ExpressivePressable
            variant="card"
            onPress={() => onPress(grade)}
            accessibilityRole="button"
            accessibilityLabel={`${grade.libelle}, ${hasNumeric ? `${formatGrade(grade.numericValue)} sur ${formatGrade(grade.outOf, "auto")}` : grade.statusShort ?? "non noté"}${skillsA11y}`}
            style={[
                styles.gradeRow,
                {
                    paddingHorizontal: cardPadH,
                    paddingVertical: cardPadV,
                    backgroundColor: isStreakUp
                        ? withAlpha(colors.state.streak, tint.soft)
                        : grade.notSignificant
                          ? colors.surface.muted
                          : colors.surface.default,
                },
            ]}
        >
            <View style={styles.gradeRowLeft}>
                <Text preset="title.sm" emphasized oneLine>
                    {grade.libelle}
                </Text>
                <View style={styles.gradeMetaRow}>
                    <Text
                        preset="label.sm"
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
                                preset="label.sm"
                                emphasized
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
                                        tint.soft
                                    ),
                                },
                            ]}
                        >
                            <Text
                                preset="label.sm"
                                emphasized
                                color={colors.state.success}
                            >
                                Bonus
                            </Text>
                        </View>
                    ) : null}
                    {grade.hasSubjectFile || grade.hasCorrectionFile ? (
                        <FileText
                            size={iconSize.xs}
                            color={colors.text.secondary}
                        />
                    ) : null}
                    {visibleSkills.length > 0 ? (
                        <View style={styles.skillDots}>
                            {visibleSkills.map((skill) => (
                                <View
                                    key={skill.id}
                                    style={[
                                        styles.skillDot,
                                        { backgroundColor: skill.levelColor },
                                    ]}
                                />
                            ))}
                            {extraSkillsCount > 0 ? (
                                <Text
                                    preset="label.sm"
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
                        <View key={b}>
                            {renderGradeBadgeIcon(b, iconSize.sm)}
                        </View>
                    ))}
                    {extraBadgesCount > 0 ? (
                        <Text
                            preset="label.sm"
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
                        preset="title.md"
                        emphasized
                        color={
                            grade.notSignificant
                                ? colors.text.secondary
                                : colors.text.primary
                        }
                    >
                        {grade.notSignificant
                            ? `(${formatGrade(grade.numericValue)})`
                            : formatGrade(grade.numericValue)}
                        {grade.outOf !== 20 ? (
                            <Text
                                preset="label.sm"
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
                                    ? withAlpha(colors.brand.primary, tint.soft)
                                    : isAbs
                                      ? withAlpha(
                                            colors.state.warning,
                                            tint.soft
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
                            preset="label.sm"
                            emphasized
                            color={
                                grade.onlySkills
                                    ? colors.brand.primary
                                    : isAbs
                                      ? colors.state.warning
                                      : colors.text.secondary
                            }
                        >
                            {grade.statusShort ?? "—"}
                        </Text>
                    </View>
                )}
            </View>
        </ExpressivePressable>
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
    const tint = getTintAlpha(isDark);
    const { cardPadH, cardPadV } = useResponsive();

    return (
        <ExpressivePressable
            variant="card"
            onPress={() => {
                onEdit(sim);
            }}
            accessibilityRole="button"
            accessibilityLabel={`Modifier la simulation ${sim.libelle}`}
            style={[
                styles.simRow,
                {
                    paddingHorizontal: cardPadH,
                    paddingVertical: cardPadV,
                    backgroundColor: withAlpha(colors.brand.primary, tint.soft),
                    borderColor: withAlpha(colors.brand.primary, tint.border),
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
                            preset="label.sm"
                            emphasized
                            color={colors.text.onBrand}
                        >
                            SIM
                        </Text>
                    </View>
                    <Text
                        preset="title.sm"
                        emphasized
                        oneLine
                        style={styles.flexShrinkOne}
                    >
                        {sim.libelle}
                    </Text>
                </View>
                <Text preset="label.sm" color={colors.text.secondary}>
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
                    preset="title.md"
                    emphasized
                    color={colors.brand.primary}
                    align="right"
                    style={styles.simScoreText}
                >
                    {formatGrade(sim.grade)}
                    {sim.outOf !== 20 ? (
                        <Text
                            preset="label.sm"
                            color={colors.text.secondary}
                        >
                            /{formatGrade(sim.outOf, "auto")}
                        </Text>
                    ) : null}
                </Text>
            </View>
        </ExpressivePressable>
    );
});

const styles = StyleSheet.create({
    flexShrinkOne: { flexShrink: 1 },
    gradeRow: {
        minHeight: touchTarget.comfortable,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.smMd,
        borderRadius: radius.tile,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.smMd,
    },
    gradeRowLeft: { flex: 1, minWidth: 0, gap: spacing.xxs },
    gradeMetaRow: {
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: spacing.xs,
    },
    microChip: {
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.xxs,
        borderRadius: radius.tile,
    },
    gradeBadgesRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.xs,
        flexShrink: 0,
    },
    skillDots: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.xs,
    },
    skillDot: {
        width: spacing.sm,
        height: spacing.sm,
        borderRadius: radius.pill,
    },
    gradeRowRight: {
        alignItems: "flex-end",
        flexShrink: 0,
        minWidth: touchTarget.comfortable,
    },
    statusTagPill: {
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.xs,
        borderRadius: radius.pill,
        borderWidth: 1,
    },
    simRow: {
        minHeight: touchTarget.comfortable,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.smMd,
        borderRadius: radius.tile,
        borderWidth: 1,
        borderStyle: "dashed",
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.smMd,
    },
    simTitleRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
    },
    simBadge: {
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.xxs,
        borderRadius: radius.tile,
        flexShrink: 0,
    },
    simRight: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
        flexShrink: 0,
    },
    simScoreText: {
        minWidth: touchTarget.min,
    },
});
