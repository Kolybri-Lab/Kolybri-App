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
import { iconSize, spacing } from "@/themes/tokens";
import { memo } from "react";
import { StyleSheet, View } from "react-native";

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
    const { colors } = useTheme();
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
            <View style={styles.duoRow}>
                <View style={styles.statCol}>
                    <View style={styles.valueRow}>
                        <MorphingText
                            preset="headline.lg"
                            emphasized
                            color={
                                period.realGeneralAverage !== null
                                    ? colors.text.primary
                                    : colors.text.secondary
                            }
                            value={formatGrade(period.realGeneralAverage)}
                        />
                        {hasSims ? (
                            <Pill variant="tinted" tone={simColor} size="xs">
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
                    <Text preset="body.sm" color={colors.text.secondary}>
                        Moyenne
                    </Text>
                </View>

                <View
                    style={[
                        styles.divider,
                        { backgroundColor: withAlpha(colors.text.primary, 0.14) },
                    ]}
                />

                <View
                    accessibilityLabel={`Série ${period.globalStreakScore}`}
                    style={styles.statCol}
                >
                    <View style={styles.valueRow}>
                        <SimpleFlamme
                            size={iconSize.md}
                            color={hasStreak ? "orange" : "gray"}
                        />
                        <Text
                            preset="headline.lg"
                            emphasized
                            color={
                                hasStreak ? amberText : colors.text.secondary
                            }
                        >
                            {period.globalStreakScore}
                        </Text>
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
                    <Text preset="body.sm" color={colors.text.secondary}>
                        Série
                    </Text>
                </View>
            </View>

            {councilLabel ? (
                <Text
                    preset="body.sm"
                    align="center"
                    color={colors.text.secondary}
                >
                    Conseil le {councilLabel}
                </Text>
            ) : null}
        </View>
    );
});

const styles = StyleSheet.create({
    heroStack: {
        alignItems: "center",
        paddingVertical: spacing.xs,
        marginBottom: spacing.lg,
        gap: spacing.sm,
    },
    duoRow: {
        flexDirection: "row",
        alignItems: "stretch",
        justifyContent: "center",
        gap: spacing.lg,
    },
    statCol: {
        alignItems: "center",
        justifyContent: "center",
        gap: spacing.xxs,
    },
    valueRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.xs,
    },
    divider: {
        width: StyleSheet.hairlineWidth * 2,
        marginVertical: spacing.xs,
    },
});
