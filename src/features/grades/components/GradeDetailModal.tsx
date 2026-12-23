import { Text } from "@/components/core";
import { formatDelta, formatGrade, formatLongDateFr } from "@/features/grades/format";
import { GRADE_BADGE_META, type Grade } from "@/features/grades/types";
import { useTheme } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import { FileCheck2, FileText, Sparkles } from "lucide-react-native";
import { memo } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { renderGradeBadgeIcon } from "./gradeBadgeIcons";
import { RangeBar } from "./RangeBar";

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

interface GradeDetailBodyProps {
    grade: Grade;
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
                                ? `(${formatGrade(grade.numericValue)})`
                                : formatGrade(grade.numericValue)}
                        </Text>
                        <Text
                            preset="metric.md"
                            color={colors.text.secondary}
                            maxFontSizeMultiplier={1.15}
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
                        {formatGrade(disciplineAverage)}
                    </Text>
                </View>
            </View>

            {/* Class Positioning (flat directly on modal surface) */}
            {hasClassStats ? (
                <View style={styles.detailSection}>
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
                                    { backgroundColor: colors.surface.muted },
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

            {/* Competencies (flat hairline-divided list) */}
            {grade.skills.length > 0 ? (
                <View
                    style={[
                        styles.skillsSection,
                        { borderTopColor: colors.border.subtle },
                    ]}
                >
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

const styles = StyleSheet.create({
    flexOne: { flex: 1 },
    flexShrinkOne: { flexShrink: 1 },
    subjectDotSmall: { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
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
    metricTilesRow: {
        flexDirection: "row",
        alignItems: "center",
        borderTopWidth: StyleSheet.hairlineWidth,
        borderBottomWidth: StyleSheet.hairlineWidth,
        paddingVertical: 10,
    },
    metricTile: {
        flex: 1,
        paddingHorizontal: 6,
        alignItems: "center",
        gap: 2,
    },
    metricDivider: {
        width: StyleSheet.hairlineWidth,
        height: 28,
    },
    detailSection: {
        gap: 8,
    },
    detailMetaSection: {
        borderTopWidth: StyleSheet.hairlineWidth,
        paddingTop: 12,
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
        borderRadius: 999,
    },
    metaRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "flex-start",
        gap: 12,
    },
    metaRowLabel: { flexShrink: 0 },
    commentBlock: {
        borderTopWidth: StyleSheet.hairlineWidth,
        paddingTop: 8,
        gap: 3,
    },
    attachmentsRow: {
        borderTopWidth: StyleSheet.hairlineWidth,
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
    skillsSection: {
        borderTopWidth: StyleSheet.hairlineWidth,
        paddingTop: 12,
        gap: 6,
    },
    skillsEyebrow: { letterSpacing: 0.5 },
    skillsList: { gap: 0 },
    skillCard: {
        paddingVertical: 9,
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
});
