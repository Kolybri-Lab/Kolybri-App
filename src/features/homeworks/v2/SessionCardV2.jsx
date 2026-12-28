import { Text } from "@/components/core";
import { ExpressivePressable, Pill, SubjectTitle } from "@/components/ui";
import { useTheme } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import { useResponsive } from "@/themes/responsive";
import { getTintAlpha, iconSize, radius, spacing } from "@/themes/tokens";
import dynamicBorderRadius from "@/utils/borderRadius";
import { BookOpen, Paperclip } from "lucide-react-native";
import { memo } from "react";
import { View } from "react-native";

const SessionCardV2 = memo(function SessionCardV2({
    session,
    index = 0,
    totalCount = 1,
    onOpenDocuments,
    onOpenHomework,
}) {
    const { colors, isDark } = useTheme();
    const tint = getTintAlpha(isDark);
    const { cardPadH, cardPadV } = useResponsive();
    const docs = Array.isArray(session.joinedDocuments)
        ? session.joinedDocuments
        : [];

    return (
        <View
            style={[
                {
                    backgroundColor: colors.surface.default,
                    paddingHorizontal: cardPadH,
                    paddingVertical: cardPadV,
                    gap: spacing.sm,
                },
                dynamicBorderRadius(index, totalCount, radius.tile, radius.card),
            ]}
        >
            <View
                style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: spacing.sm,
                }}
            >
                <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
                    <SubjectTitle
                        color={
                            session.discipline?.color ?? colors.brand.primary
                        }
                        size="md"
                    >
                        {session.discipline?.name ?? "Matière"}
                    </SubjectTitle>
                    {!!session.discipline?.teacher && (
                        <Text
                            preset="body.sm"
                            color={colors.text.secondary}
                            oneLine
                        >
                            {session.discipline.teacher}
                        </Text>
                    )}
                </View>

                {session.hasHomework && (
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
                            Devoir
                        </Text>
                    </Pill>
                )}
            </View>

            {!!session.plainText && (
                <Text preset="body.md" color={colors.text.primary}>
                    {session.plainText}
                </Text>
            )}

            {(docs.length > 0 || session.hasHomework) && (
                <View
                    style={{
                        flexDirection: "row",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: spacing.sm,
                        marginTop: spacing.xxs,
                    }}
                >
                    {docs.length > 0 && (
                        <ExpressivePressable
                            variant="chip"
                            radiusMorph={false}
                            accessibilityRole="button"
                            onPress={() => onOpenDocuments?.(docs)}
                            style={{
                                flexDirection: "row",
                                alignItems: "center",
                                gap: spacing.xs,
                                paddingHorizontal: spacing.smMd,
                                paddingVertical: spacing.sm,
                                borderRadius: radius.sm,
                                backgroundColor: colors.surface.muted,
                            }}
                        >
                            <Paperclip
                                size={iconSize.xs}
                                color={colors.text.primary}
                            />
                            <Text
                                preset="label.sm"
                                emphasized
                                color={colors.text.primary}
                            >
                                Documents ({docs.length})
                            </Text>
                        </ExpressivePressable>
                    )}

                    {session.hasHomework && onOpenHomework && (
                        <ExpressivePressable
                            variant="chip"
                            radiusMorph={false}
                            accessibilityRole="button"
                            onPress={() => onOpenHomework(session)}
                            style={{
                                flexDirection: "row",
                                alignItems: "center",
                                gap: spacing.xs,
                                paddingHorizontal: spacing.smMd,
                                paddingVertical: spacing.sm,
                                borderRadius: radius.sm,
                                backgroundColor: withAlpha(
                                    colors.brand.primary,
                                    tint.soft
                                ),
                            }}
                        >
                            <BookOpen
                                size={iconSize.xs}
                                color={colors.brand.primary}
                            />
                            <Text
                                preset="label.sm"
                                emphasized
                                color={colors.brand.primary}
                            >
                                Voir le devoir
                            </Text>
                        </ExpressivePressable>
                    )}
                </View>
            )}
        </View>
    );
});

export default SessionCardV2;
