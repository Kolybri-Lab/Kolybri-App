import { MorphingText, Text } from "@/components/core";
import { KolybriFrontTier2_1Lottie } from "@/components/lottie";
import SimpleFlamme from "@/features/grades/components/SimpleFlamme";
import {
    type AverageProjection,
    formatCouncilDateFr,
    formatGrade,
    type Period,
} from "@/features/grades";
import { useTheme } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import { Calendar, Lock } from "lucide-react-native";
import { memo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AMBER_HEX, AMBER_TEXT_DARK, AMBER_TEXT_LIGHT } from "./constants";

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
    const amberText = isDark ? AMBER_TEXT_DARK : AMBER_TEXT_LIGHT;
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
            <View style={styles.heroCenteredStage}>
                <View style={[styles.heroSplitRow, { gap: hasSims ? 6 : 14 }]}>
                    <View style={styles.heroSplitInfoCol}>
                        <View
                            style={[
                                styles.heroSplitCard,
                                { backgroundColor: colors.surface.default },
                            ]}
                        >
                            <Text
                                preset="meta.md"
                                weight="semibold"
                                color={colors.text.secondary}
                                oneLine
                            >
                                Moyenne
                            </Text>
                            <View style={styles.heroSplitValueRow}>
                                {hasSims ? (
                                    <View
                                        style={[
                                            styles.heroSimPill,
                                            {
                                                backgroundColor: withAlpha(
                                                    simColor,
                                                    isDark ? 0.18 : 0.12
                                                ),
                                            },
                                        ]}
                                    >
                                        <Text
                                            preset="badge.sm"
                                            size={10}
                                            color={simColor}
                                            maxFontSizeMultiplier={1.1}
                                        >
                                            {period.realGeneralAverage !==
                                                null && simDelta !== null
                                                ? `→ ${formatGrade(periodProjection.simulated)}`
                                                : `Sim. ${formatGrade(periodProjection.simulated)}`}
                                        </Text>
                                    </View>
                                ) : null}
                                <View style={styles.morphShrink}>
                                    <MorphingText
                                        preset="metric.lg"
                                        size={24}
                                        color={
                                            period.realGeneralAverage !== null
                                                ? colors.brand.primary
                                                : colors.text.secondary
                                        }
                                        value={formatGrade(
                                            period.realGeneralAverage
                                        )}
                                        maxFontSizeMultiplier={1.15}
                                    />
                                </View>
                            </View>
                        </View>

                        <View
                            style={[
                                styles.heroSplitCard,
                                {
                                    backgroundColor: hasStreak
                                        ? withAlpha(
                                              AMBER_HEX,
                                              isDark ? 0.2 : 0.14
                                          )
                                        : colors.surface.default,
                                },
                            ]}
                        >
                            <Text
                                preset="meta.md"
                                weight="semibold"
                                color={
                                    hasStreak
                                        ? amberText
                                        : colors.text.secondary
                                }
                            >
                                Streak
                            </Text>
                            <View style={styles.heroSplitValueRow}>
                                {hasStreakSim ? (
                                    <View
                                        style={[
                                            styles.heroSimPill,
                                            {
                                                backgroundColor: withAlpha(
                                                    streakSimColor,
                                                    isDark ? 0.22 : 0.14
                                                ),
                                            },
                                        ]}
                                    >
                                        <Text
                                            preset="badge.sm"
                                            size={11}
                                            color={streakSimColor}
                                            maxFontSizeMultiplier={1.15}
                                        >
                                            {`→ ${simulatedStreak}`}
                                        </Text>
                                    </View>
                                ) : null}
                                <View style={styles.heroScoreRow}>
                                    <SimpleFlamme
                                        size={19}
                                        color={hasStreak ? "orange" : "gray"}
                                    />
                                    <Text
                                        preset="metric.md"
                                        size={24}
                                        weight="bold"
                                        color={
                                            hasStreak
                                                ? amberText
                                                : colors.text.secondary
                                        }
                                        maxFontSizeMultiplier={1.15}
                                    >
                                        {period.globalStreakScore}
                                    </Text>
                                </View>
                            </View>
                        </View>
                    </View>

                    <View
                        style={[
                            styles.heroSplitMascotBox,
                            { width: hasSims ? 92 : 122 },
                        ]}
                    >
                        <KolybriFrontTier2_1Lottie
                            autoPlay
                            loop
                            style={styles.heroSplitMascot}
                        />
                    </View>
                </View>
            </View>

            {councilLabel ? (
                <View
                    style={[
                        styles.councilBar,
                        { backgroundColor: colors.surface.default },
                    ]}
                >
                    <View style={styles.councilLeft}>
                        <View
                            style={[
                                styles.councilIconWrap,
                                {
                                    backgroundColor: withAlpha(
                                        colors.brand.primary,
                                        isDark ? 0.16 : 0.1
                                    ),
                                },
                            ]}
                        >
                            <Calendar size={14} color={colors.brand.primary} />
                        </View>
                        <View style={styles.flexOne}>
                            <Text preset="body.sm" weight="semibold" oneLine>
                                Conseil le {councilLabel}
                            </Text>
                            {period.headTeachers.length > 0 ? (
                                <Text
                                    preset="meta.sm"
                                    size={11}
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
                        accessibilityState={{ disabled: true }}
                        accessibilityLabel="Bilan du conseil bientôt disponible"
                        style={[
                            styles.bilanDisabledBtn,
                            {
                                backgroundColor: colors.surface.muted,
                                borderColor: colors.border.subtle,
                            },
                        ]}
                    >
                        <Lock size={13} color={colors.text.secondary} />
                        <Text
                            preset="control.xs"
                            weight="semibold"
                            color={colors.text.secondary}
                            maxFontSizeMultiplier={1.15}
                        >
                            Bilan
                        </Text>
                    </Pressable>
                </View>
            ) : null}
        </View>
    );
});

const styles = StyleSheet.create({
    flexOne: { flex: 1 },
    heroStack: { gap: 10, marginBottom: 22 },
    heroCenteredStage: {
        alignItems: "center",
        gap: 8,
        paddingTop: 2,
    },
    heroSplitRow: {
        width: "100%",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
    },
    heroSplitInfoCol: {
        flex: 1,
        minWidth: 0,
        gap: 8,
    },
    heroSplitCard: {
        height: 54,
        borderRadius: 18,
        paddingHorizontal: 14,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 6,
    },
    heroSplitValueRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        flexShrink: 0,
    },
    heroSplitMascotBox: {
        width: 122,
        height: 116,
        alignItems: "center",
        justifyContent: "center",
        overflow: "visible",
        flexShrink: 0,
    },
    heroSplitMascot: {
        width: 132,
        height: 132,
        transform: [{ scale: 1.7 }],
    },
    heroScoreRow: {
        height: 36,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 4,
    },
    morphShrink: { flexShrink: 1, alignSelf: "center" },
    heroSimPill: {
        paddingHorizontal: 9,
        paddingVertical: 2,
        borderRadius: 50,
    },
    councilBar: {
        borderRadius: 18,
        paddingHorizontal: 14,
        paddingVertical: 11,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
    },
    councilLeft: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        minWidth: 0,
    },
    councilIconWrap: {
        width: 30,
        height: 30,
        borderRadius: 10,
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
    },
    bilanDisabledBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 50,
        borderWidth: 1,
        opacity: 0.55,
        flexShrink: 0,
    },
});
