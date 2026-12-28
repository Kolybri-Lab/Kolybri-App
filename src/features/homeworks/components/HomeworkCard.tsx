import { Text } from "@/components/core";
import { ExpressivePressable, Pill, SubjectTitle } from "@/components/ui";
import type { Homework } from "@/features/homeworks/types";
import { useHaptic } from "@/hooks/useHaptics";
import { useTheme } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import { useResponsive } from "@/themes/responsive";
import { getTintAlpha, iconSize, radius, spacing } from "@/themes/tokens";
import dynamicBorderRadius from "@/utils/borderRadius";
import { Paperclip } from "lucide-react-native";
import { memo, useCallback } from "react";
import { StyleSheet, View } from "react-native";
import AnimatedToggle from "./AnimatedToggle";

export interface HomeworkCardProps {
    homework: Homework;
    index?: number;
    totalCount?: number;
    onToggleDone?: (homework: Homework) => void;
    onOpenDetails?: (homework: Homework) => void;
}

export const HomeworkCard = memo(function HomeworkCard({
    homework,
    index = 0,
    totalCount = 1,
    onToggleDone,
    onOpenDetails,
}: HomeworkCardProps) {
    const { colors, isDark } = useTheme();
    const tint = getTintAlpha(isDark);
    const { cardPadH, cardPadV } = useResponsive();
    const haptic = useHaptic("success");

    const isDone = homework.isDone === "done";
    const isCustom = Boolean(homework.isCustom);
    const docs = Array.isArray(homework.homeworksContent?.joinedDocuments)
        ? homework.homeworksContent.joinedDocuments
        : [];
    const previewText = (
        isCustom ? homework.homeworksContent?.content : homework.plainText
    )?.trim();

    const handleToggleDone = useCallback(() => {
        if (
            homework.loadingState === "loading" ||
            homework.loadingState === "error"
        ) {
            return;
        }
        haptic();
        onToggleDone?.(homework);
    }, [homework, haptic, onToggleDone]);

    const cardRadius = dynamicBorderRadius(
        index,
        totalCount,
        radius.tile,
        radius.card
    );

    return (
        <ExpressivePressable
            variant="card"
            radiusMorph={false}
            accessibilityRole="button"
            accessibilityLabel={`${homework.discipline?.name ?? "Devoir"}${isDone ? ", fait" : ", à faire"}`}
            onPress={() => onOpenDetails?.(homework)}
            style={[
                styles.card,
                {
                    minHeight: previewText ? 64 : 52,
                    paddingHorizontal: cardPadH,
                    paddingVertical: cardPadV,
                    backgroundColor: isDone
                        ? colors.surface.muted
                        : colors.surface.default,
                },
                cardRadius,
                isCustom && {
                    borderWidth: 1,
                    borderStyle: "dashed",
                    borderColor: withAlpha(colors.brand.primary, tint.border),
                },
            ]}
        >
            <View style={styles.content}>
                <View style={styles.titleRow}>
                    <SubjectTitle
                        color={homework.discipline?.color ?? colors.brand.primary}
                        size="md"
                        lineThrough={isDone}
                        style={styles.subjectTitle}
                    >
                        {homework.discipline?.name ?? "Matière"}
                    </SubjectTitle>

                    {docs.length > 0 && (
                        <View style={styles.docsBadge}>
                            <Paperclip
                                size={iconSize.xs}
                                color={colors.text.secondary}
                            />
                            <Text preset="label.sm" color={colors.text.secondary}>
                                {docs.length}
                            </Text>
                        </View>
                    )}

                    {isCustom && (
                        <Pill
                            variant="tinted"
                            tone={colors.brand.primary}
                            size="xs"
                        >
                            <Text
                                preset="label.sm"
                                emphasized
                                color={colors.brand.primary}
                            >
                                Perso
                            </Text>
                        </Pill>
                    )}

                    {homework.isEvaluation && (
                        <Pill
                            variant="tinted"
                            tone={colors.state.warning}
                            size="xs"
                        >
                            <Text
                                preset="label.sm"
                                emphasized
                                color={colors.state.warning}
                            >
                                Contrôle
                            </Text>
                        </Pill>
                    )}
                </View>

                {!!previewText && (
                    <Text
                        preset="body.sm"
                        color={colors.text.secondary}
                        numberOfLines={2}
                    >
                        {previewText}
                    </Text>
                )}
            </View>

            <View style={styles.toggleWrap}>
                <AnimatedToggle
                    isDone={homework.isDone}
                    loadingState={homework.loadingState}
                    onToggle={handleToggleDone}
                    size={36}
                />
            </View>
        </ExpressivePressable>
    );
});

export default HomeworkCard;

const styles = StyleSheet.create({
    card: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.smMd,
    },
    content: {
        flex: 1,
        minWidth: 0,
        gap: spacing.xxs,
    },
    titleRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
        minWidth: 0,
    },
    subjectTitle: {
        flex: 1,
        minWidth: 0,
    },
    docsBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.xxs,
        flexShrink: 0,
    },
    toggleWrap: {
        flexShrink: 0,
    },
});
