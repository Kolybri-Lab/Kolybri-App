import { Text } from "@/components/core";
import { ExpressivePressable, Pill, SubjectTitle } from "@/components/ui";
import AnimatedToggle from "@/features/homeworks/components/AnimatedToggle";
import { useHaptic } from "@/hooks/useHaptics";
import { useTheme } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import { useResponsive } from "@/themes/responsive";
import { getTintAlpha, iconSize, radius, spacing } from "@/themes/tokens";
import dynamicBorderRadius from "@/utils/borderRadius";
import { Paperclip } from "lucide-react-native";
import { memo, useCallback } from "react";
import { View } from "react-native";

const HomeworkCardV2 = memo(function HomeworkCardV2({
    homework,
    index = 0,
    totalCount = 1,
    onToggleDone,
    onOpenDetails,
}) {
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
                {
                    minHeight: previewText ? 64 : 52,
                    paddingHorizontal: cardPadH,
                    paddingVertical: cardPadV,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: spacing.smMd,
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
            <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
                <View
                    style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: spacing.sm,
                        minWidth: 0,
                    }}
                >
                    <SubjectTitle
                        color={
                            homework.discipline?.color ?? colors.brand.primary
                        }
                        size="md"
                        lineThrough={isDone}
                        style={{ flex: 1, minWidth: 0 }}
                    >
                        {homework.discipline?.name ?? "Matière"}
                    </SubjectTitle>

                    {docs.length > 0 && (
                        <View
                            style={{
                                flexDirection: "row",
                                alignItems: "center",
                                gap: spacing.xxs,
                                flexShrink: 0,
                            }}
                        >
                            <Paperclip
                                size={iconSize.xs}
                                color={colors.text.secondary}
                            />
                            <Text
                                preset="label.sm"
                                color={colors.text.secondary}
                            >
                                {docs.length}
                            </Text>
                        </View>
                    )}

                    {isCustom ? (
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
                    ) : homework.isEvaluation ? (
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
                    ) : null}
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

            <View style={{ flexShrink: 0 }}>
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

export default HomeworkCardV2;
