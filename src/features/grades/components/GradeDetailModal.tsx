import { Text } from "@/components/core";
import { AppModalCard, ExpressivePressable } from "@/components/ui";
import { formatDelta, formatGrade, formatLongDateFr } from "@/features/grades/format";
import { GRADE_BADGE_META, type Grade } from "@/features/grades/types";
import { useTheme } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import {
    getTintAlpha,
    iconSize,
    radius,
    spacing,
    touchTarget,
} from "@/themes/tokens";
import { FileCheck2, FileText, Sparkles } from "lucide-react-native";
import { memo } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { renderGradeBadgeIcon } from "./gradeBadgeIcons";
import { RangeBar } from "./RangeBar";

interface GradeDetailBodyProps {
    grade: Grade;
    disciplineAverage: number | null;
}

export const GradeDetailBody = memo(function GradeDetailBody({
    grade,
    disciplineAverage,
}: GradeDetailBodyProps) {
    const { colors, isDark } = useTheme();
    const tint = getTintAlpha(isDark);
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
            label: `= ${formatGrade(grade.normalizedOutOf20)}/20`,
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
                    preset="title.lg"
                    emphasized
                    align="center"
                    style={styles.detailTitle}
                >
                    {grade.libelle}
                </Text>

                {hasNumeric ? (
                    <View style={styles.detailScoreRow}>
                        <Text
                            preset="display.sm"
                            emphasized
                            color={
                                grade.notSignificant
                                    ? colors.text.secondary
                                    : grade.disciplineColor
                            }
                        >
                            {grade.notSignificant
                                ? `(${formatGrade(grade.numericValue)})`
                                : formatGrade(grade.numericValue)}
                        </Text>
                        <Text
                            preset="title.lg"
                            color={colors.text.secondary}
                        >
                            /{formatGrade(grade.outOf, "auto")}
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
                                    tint.soft
                                ),
                            },
                        ]}
                    >
                        <Text
                            preset="title.lg"
                            emphasized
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
                                            tint.soft
                                        ),
                                    },
                                ]}
                            >
                                <Text
                                    preset="label.sm"
                                    emphasized
                                    color={chip.color}
                                >
                                    {chip.label}
                                </Text>
                            </View>
                        ))}
                    </View>
                ) : null}
            </View>

            {/* Quick Metric Strip (flat columns with hairline dividers) */}
            <View
                style={[
                    styles.metricTilesRow,
                    {
                        borderTopColor: colors.border.subtle,
                        borderBottomColor: colors.border.subtle,
                    },
                ]}
            >
                <View style={styles.metricTile}>
                    <Text preset="label.sm" color={colors.text.secondary}>
                        Coefficient
                    </Text>
                    <Text preset="title.md" emphasized>
                        {formatGrade(grade.coef, "auto")}
                    </Text>
                </View>

                <View
                    style={[
                        styles.metricDivider,
                        { backgroundColor: colors.border.subtle },
                    ]}
                />

                <View style={styles.metricTile}>
                    <Text preset="label.sm" color={colors.text.secondary}>
                        Écart classe
                    </Text>
                    <Text
                        preset="title.md"
                        emphasized
                        color={
                            classDelta === null
                                ? colors.text.secondary
                                : classDelta > 0
                                  ? colors.state.success
                                  : classDelta < 0
                                    ? colors.state.warning
                                    : colors.text.primary
                        }
                    >
                        {classDelta !== null ? formatDelta(classDelta) : "—"}
                    </Text>
                </View>

                <View
                    style={[
                        styles.metricDivider,
                        { backgroundColor: colors.border.subtle },
                    ]}
                />

                <View style={styles.metricTile}>
                    <Text preset="label.sm" color={colors.text.secondary}>
                        Moy. matière
                    </Text>
                    <Text
                        preset="title.md"
                        emphasized
                        color={
                            disciplineAverage !== null
                                ? grade.disciplineColor
                                : colors.text.secondary
                        }
                    >
                        {formatGrade(disciplineAverage)}
                    </Text>
                </View>
            </View>

            {/* Class Positioning (flat directly on modal surface) */}
            {hasClassStats ? (
                <View style={styles.detailSection}>
                    <Text
                        preset="label.sm"
                        emphasized
                        uppercase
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
                                    { backgroundColor: colors.surface.muted },
                                ]}
                            >
                                {renderGradeBadgeIcon(badgeId, iconSize.sm)}
                                <Text preset="label.md" emphasized>
                                    {meta.label}
                                </Text>
                            </View>
                        );
                    })}
                </View>
            ) : null}

            {/* Context & Metadata (flat rows with subtle top divider) */}
            <View
                style={[
                    styles.detailMetaSection,
                    { borderTopColor: colors.border.subtle },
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
                            preset="label.sm"
                            emphasized
                            uppercase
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
                                            tint.soft
                                        ),
                                    },
                                ]}
                            >
                                <Sparkles
                                    size={iconSize.xs}
                                    color={colors.brand.primary}
                                />
                                <Text
                                    preset="label.sm"
                                    emphasized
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
                                    { backgroundColor: colors.surface.muted },
                                ]}
                            >
                                <FileText
                                    size={iconSize.xs}
                                    color={colors.text.secondary}
                                />
                                <Text preset="label.sm" emphasized>
                                    Sujet joint
                                </Text>
                            </View>
                        ) : null}
                        {grade.hasCorrectionFile ? (
                            <View
                                style={[
                                    styles.attachChip,
                                    { backgroundColor: colors.surface.muted },
                                ]}
                            >
                                <FileCheck2
                                    size={iconSize.xs}
                                    color={colors.state.success}
                                />
                                <Text preset="label.sm" emphasized>
                                    Corrigé joint
                                </Text>
                            </View>
                        ) : null}
                    </View>
                ) : null}
            </View>

            {/* Competencies (flat hairline-divided list) */}
            {grade.skills.length > 0 ? (
                <View
                    style={[
                        styles.skillsSection,
                        { borderTopColor: colors.border.subtle },
                    ]}
                >
                    <Text
                        preset="label.sm"
                        emphasized
                        uppercase
                        color={colors.text.secondary}
                    >
                        Compétences évaluées ({grade.skills.length})
                    </Text>
                    <View style={styles.skillsList}>
                        {grade.skills.map((skill, sIdx) => (
                            <View
                                key={skill.id}
                                style={[
                                    styles.skillCard,
                                    sIdx < grade.skills.length - 1 && {
                                        borderBottomWidth:
                                            StyleSheet.hairlineWidth,
                                        borderBottomColor: colors.border.subtle,
                                    },
                                ]}
                            >
                                <View style={styles.skillTopRow}>
                                    <Text
                                        preset="title.sm"
                                        emphasized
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
                                                    tint.soft
                                                ),
                                                borderColor: withAlpha(
                                                    skill.levelColor,
                                                    tint.border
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
                                            preset="label.sm"
                                            emphasized
                                            color={colors.text.primary}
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
                preset="body.sm"
                color={colors.text.secondary}
                style={styles.metaRowLabel}
            >
                {label}
            </Text>
            <Text
                preset="body.sm"
                emphasized
                align="right"
                style={styles.flexOne}
            >
                {value}
            </Text>
        </View>
    );
}

export function SubjectPill({
    label,
    color,
    centered = false,
}: {
    label: string;
    color: string;
    centered?: boolean;
}) {
    const { isDark } = useTheme();
    const tint = getTintAlpha(isDark);
    return (
        <View
            style={[
                styles.modalSubjectPill,
                centered && styles.subjectPillCentered,
                { backgroundColor: withAlpha(color, tint.soft) },
            ]}
        >
            <View
                style={[styles.subjectDotSmall, { backgroundColor: color }]}
            />
            <Text
                preset="label.md"
                emphasized
                color={color}
                oneLine
                style={styles.flexShrinkOne}
            >
                {label}
            </Text>
        </View>
    );
}

export interface GradeDetailModalProps {
    grade: Grade | null;
    disciplineAverage: number | null;
    onClose: () => void;
}

export function GradeDetailModal({
    grade,
    disciplineAverage,
    onClose,
}: GradeDetailModalProps) {
    const { colors } = useTheme();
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
                <AppModalCard style={styles.modalCard}>
                    {/* Pinned Header */}
                    <View style={styles.modalHeader}>
                        <SubjectPill
                            label={subjectLabel}
                            color={grade.disciplineColor}
                        />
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
                        <ExpressivePressable
                            variant="button"
                            rippleColor={colors.text.onBrand}
                            accessibilityRole="button"
                            accessibilityLabel="Fermer le détail de la note"
                            onPress={onClose}
                            style={[
                                styles.modalPrimaryBtn,
                                { backgroundColor: colors.brand.primary },
                            ]}
                        >
                            <Text
                                preset="label.lg"
                                emphasized
                                color={colors.text.onBrand}
                            >
                                Fermer
                            </Text>
                        </ExpressivePressable>
                    </View>
                </AppModalCard>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    flexOne: { flex: 1 },
    flexShrinkOne: { flexShrink: 1 },
    subjectDotSmall: {
        width: 8,
        height: 8,
        borderRadius: radius.pill,
        flexShrink: 0,
    },
    detailBody: { gap: spacing.md },
    detailHero: { alignItems: "center", gap: spacing.sm },
    detailTitle: { paddingHorizontal: spacing.xs },
    detailScoreRow: {
        flexDirection: "row",
        alignItems: "baseline",
        gap: spacing.xs,
    },
    detailStatusHeroPill: {
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        borderRadius: radius.pill,
        marginVertical: spacing.xxs,
    },
    chipWrapCenter: {
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "center",
        gap: spacing.sm,
        marginTop: spacing.xxs,
    },
    metaChip: {
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.xs,
        borderRadius: radius.pill,
    },
    metricTilesRow: {
        flexDirection: "row",
        alignItems: "center",
        borderTopWidth: StyleSheet.hairlineWidth,
        borderBottomWidth: StyleSheet.hairlineWidth,
        paddingVertical: spacing.smMd,
    },
    metricTile: {
        flex: 1,
        paddingHorizontal: spacing.sm,
        alignItems: "center",
        gap: spacing.xxs,
    },
    metricDivider: {
        width: StyleSheet.hairlineWidth,
        height: 28,
    },
    detailSection: {
        gap: spacing.sm,
    },
    detailMetaSection: {
        borderTopWidth: StyleSheet.hairlineWidth,
        paddingTop: spacing.smMd,
        gap: spacing.sm,
    },
    detailCardHeading: { marginBottom: spacing.xxs },
    badgesWrap: {
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "center",
        gap: spacing.sm,
    },
    badgePill: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
        paddingHorizontal: spacing.smMd,
        paddingVertical: spacing.sm,
        borderRadius: radius.pill,
    },
    metaRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "flex-start",
        gap: spacing.smMd,
    },
    metaRowLabel: { flexShrink: 0 },
    commentBlock: {
        borderTopWidth: StyleSheet.hairlineWidth,
        paddingTop: spacing.sm,
        gap: spacing.xs,
    },
    attachmentsRow: {
        borderTopWidth: StyleSheet.hairlineWidth,
        paddingTop: spacing.sm,
        flexDirection: "row",
        flexWrap: "wrap",
        gap: spacing.sm,
    },
    attachChip: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.xs,
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.xs,
        borderRadius: radius.sm,
    },
    skillsSection: {
        borderTopWidth: StyleSheet.hairlineWidth,
        paddingTop: spacing.smMd,
        gap: spacing.sm,
    },
    skillsList: { gap: 0 },
    skillCard: {
        paddingVertical: spacing.sm,
        gap: spacing.xs,
    },
    skillTopRow: {
        flexDirection: "row",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: spacing.sm,
    },
    skillLevelPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.xs,
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.xs,
        borderRadius: radius.pill,
        borderWidth: 1,
        flexShrink: 0,
    },
    skillLevelDot: { width: 8, height: 8, borderRadius: radius.pill },
    modalBackdrop: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        padding: spacing.mdLg,
    },
    modalCard: {
        maxHeight: "86%",
    },
    modalHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: spacing.mdLg,
        paddingTop: spacing.mdLg,
        paddingBottom: spacing.smMd,
    },
    modalSubjectPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
        paddingHorizontal: spacing.smMd,
        paddingVertical: spacing.xs,
        borderRadius: radius.pill,
        flexShrink: 1,
    },
    subjectPillCentered: {
        alignSelf: "center",
    },
    modalScroll: { flexShrink: 1 },
    modalScrollContent: {
        paddingHorizontal: spacing.mdLg,
        paddingBottom: spacing.md,
    },
    modalFooter: {
        paddingHorizontal: spacing.mdLg,
        paddingTop: spacing.smMd,
        paddingBottom: spacing.mdLg,
        borderTopWidth: 1,
    },
    modalPrimaryBtn: {
        minHeight: touchTarget.min,
        borderRadius: radius.input,
        paddingVertical: spacing.smMd,
        alignItems: "center",
        justifyContent: "center",
    },
});
