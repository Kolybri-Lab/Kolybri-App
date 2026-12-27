import { MorphingText, Text } from "@/components/core";
import { Pill } from "@/components/ui";
import SimpleFlamme from "@/features/grades/components/SimpleFlamme";
import {
    type AverageProjection,
    formatCouncilDateFr,
    formatGrade,
    type Period,
} from "@/features/grades";
import { useTheme } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import { useResponsive } from "@/themes/responsive";
import { getTintAlpha, iconSize, radius, spacing } from "@/themes/tokens";
import { Calendar, Lock } from "lucide-react-native";
import { memo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

export interface HeroSummaryCardProps {
    period: Period;
    periodProjection: AverageProjection;
    simulatedStreak: number | null;
    streakDelta: number | null;
}

export const HeroSummaryCard = memo(function HeroSummaryCard({
    period,
    periodProjection,
    simulatedStreak,
    streakDelta,
}: HeroSummaryCardProps) {
    const { colors, isDark } = useTheme();
    const tint = getTintAlpha(isDark);
    const { isCompact, cardPadH, cardPadV } = useResponsive();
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
    const amberText = colors.state.streakText;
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
            <View
                style={[
                    styles.heroCard,
                    {
                        backgroundColor: colors.surface.default,
                        paddingHorizontal: cardPadH,
                        paddingVertical: cardPadV,
                    },
                ]}
            >
                <View style={styles.heroAverageCol}>
                    <Text
                        preset="label.md"
                        emphasized
                        uppercase
                        color={colors.text.secondary}
                        oneLine
                    >
                        Moyenne générale
                    </Text>
                    <View style={styles.heroValueRow}>
                        <View style={styles.morphShrink}>
                            <MorphingText
                                preset="headline.lg"
                                emphasized
                                color={
                                    period.realGeneralAverage !== null
                                        ? colors.brand.primary
                                        : colors.text.secondary
                                }
                                value={formatGrade(period.realGeneralAverage)}
                            />
                        </View>
                        {hasSims ? (
                            <Pill variant="tinted" tone={simColor} size="sm">
                                <Text
                                    preset="label.sm"
                                    emphasized
                                    color={simColor}
                                >
                                    {period.realGeneralAverage !== null &&
                                    simDelta !== null
                                        ? `→ ${formatGrade(periodProjection.simulated)}`
                                        : `Sim. ${formatGrade(periodProjection.simulated)}`}
                                </Text>
                            </Pill>
                        ) : null}
                    </View>
                </View>

                <View
                    accessibilityLabel={`Streak ${period.globalStreakScore}`}
                    style={styles.heroStreakCol}
                >
                    <View
                        style={[
                            styles.heroStreakPill,
                            {
                                backgroundColor: hasStreak
                                    ? withAlpha(colors.state.streak, tint.soft)
                                    : colors.surface.muted,
                            },
                        ]}
                    >
                        <SimpleFlamme
                            size={iconSize.md}
                            color={hasStreak ? "orange" : "gray"}
                        />
                        <Text
                            preset="title.lg"
                            emphasized
                            color={
                                hasStreak ? amberText : colors.text.secondary
                            }
                        >
                            {period.globalStreakScore}
                        </Text>
                    </View>
                    {hasStreakSim ? (
                        <Pill
                            variant="tinted"
                            tone={streakSimColor}
                            size="xs"
                        >
                            <Text
                                preset="label.sm"
                                emphasized
                                color={streakSimColor}
                            >
                                {`→ ${simulatedStreak}`}
                            </Text>
                        </Pill>
                    ) : null}
                </View>
            </View>

            {councilLabel ? (
                <View
                    accessibilityLabel={`Conseil de classe le ${councilLabel}${period.headTeachers.length > 0 ? `, professeur principal ${period.headTeachers.join(", ")}` : ""}`}
                    style={[
                        styles.councilBar,
                        {
                            paddingHorizontal: cardPadH,
                            paddingVertical: cardPadV,
                            backgroundColor: colors.surface.default,
                        },
                    ]}
                >
                    <View style={styles.councilLeft}>
                        <View
                            style={[
                                styles.councilIconWrap,
                                {
                                    borderRadius: Math.max(
                                        radius.tile,
                                        radius.card - cardPadV
                                    ),
                                    backgroundColor: withAlpha(
                                        colors.brand.primary,
                                        tint.soft
                                    ),
                                },
                            ]}
                        >
                            <Calendar
                                size={iconSize.sm}
                                color={colors.brand.primary}
                            />
                        </View>
                        <View style={styles.flexOne}>
                            <Text preset="title.sm" emphasized oneLine>
                                Conseil le {councilLabel}
                            </Text>
                            {period.headTeachers.length > 0 ? (
                                <Text
                                    preset="label.sm"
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
                        hitSlop={4}
                        accessibilityRole="button"
                        accessibilityState={{ disabled: true }}
                        accessibilityLabel="Bilan du conseil bientôt disponible"
                        style={[
                            styles.bilanDisabledBtn,
                            isCompact && styles.bilanDisabledBtnCompact,
                            {
                                backgroundColor: colors.surface.muted,
                                borderColor: colors.border.subtle,
                            },
                        ]}
                    >
                        <Lock
                            size={iconSize.xs}
                            color={colors.text.secondary}
                        />
                        {!isCompact ? (
                            <Text
                                preset="label.md"
                                emphasized
                                color={colors.text.secondary}
                            >
                                Bilan
                            </Text>
                        ) : null}
                    </Pressable>
                </View>
            ) : null}
        </View>
    );
});

const styles = StyleSheet.create({
    flexOne: { flex: 1 },
    heroStack: { gap: spacing.smMd, marginBottom: spacing.heroGap },
    heroCard: {
        width: "100%",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: spacing.smMd,
        borderRadius: radius.card,
    },
    heroAverageCol: {
        flex: 1,
        minWidth: 0,
        justifyContent: "center",
        gap: spacing.xxs,
    },
    heroValueRow: {
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: spacing.sm,
    },
    heroStreakCol: {
        alignItems: "flex-end",
        gap: spacing.xs,
        flexShrink: 0,
    },
    heroStreakPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.xs,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        borderRadius: radius.pill,
    },
    morphShrink: { flexShrink: 1, alignSelf: "center" },
    councilBar: {
        borderRadius: radius.card,
        padding: spacing.smMd,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: spacing.smMd,
    },
    councilLeft: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.smMd,
        minWidth: 0,
    },
    // Concentric radius: card (20) - padding (12) = 8 (radius.sm)
    councilIconWrap: {
        width: 32,
        height: 32,
        borderRadius: radius.sm,
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
    },
    bilanDisabledBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.xs,
        paddingHorizontal: spacing.smMd,
        paddingVertical: spacing.sm,
        borderRadius: radius.pill,
        borderWidth: 1,
        opacity: 0.55,
        flexShrink: 0,
    },
    bilanDisabledBtnCompact: {
        paddingHorizontal: spacing.sm,
    },
});
