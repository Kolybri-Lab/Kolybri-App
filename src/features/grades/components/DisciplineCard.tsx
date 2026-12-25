import { Text } from "@/components/core";
import { Person } from "@/components/svg";
import {
    ExpressivePressable,
    Pill,
    StaggerTile,
    SubjectTitle,
} from "@/components/ui";
import SimpleFlamme from "@/features/grades/components/SimpleFlamme";
import {
    type AverageProjection,
    type Discipline,
    formatDelta,
    formatGrade,
    type Grade,
    type SimulatedGrade,
} from "@/features/grades";
import { useHaptic } from "@/hooks/useHaptics";
import { useTheme } from "@/hooks/useThemeStore";
import { RangeBar } from "./RangeBar";
import { withAlpha } from "@/themes/color";
import { useResponsive } from "@/themes/responsive";
import {
    getStateLayerColor,
    getTintAlpha,
    iconSize,
    motion,
    radius,
    spacing,
    touchTarget,
} from "@/themes/tokens";
import { FileText, Plus } from "lucide-react-native";
import {
    memo,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import {
    type LayoutChangeEvent,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";
import Animated, {
    Easing,
    Extrapolation,
    interpolate,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withSpring,
    withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { GradeRow, SimulatedGradeRow } from "./GradeRows";

const DISC_EXPAND_EASING = Easing.bezier(0.22, 1, 0.36, 1);
const DISC_COLLAPSE_EASING = Easing.bezier(0.4, 0, 0.2, 1);

function makeSubKey(parentCode: string, subCode: string): string {
    return `${parentCode}::${subCode}`;
}

export interface DisciplineCardProps {
    discipline: Discipline;
    targetScale: number;
    isExpanded: boolean;
    activeSubCode: string;
    projection: AverageProjection | undefined;
    subProjections: Record<string, AverageProjection>;
    sims: SimulatedGrade[];
    onToggle: (code: string) => void;
    onSelectSub: (discCode: string, subCode: string) => void;
    onOpenGrade: (grade: Grade, discAvg: number | null) => void;
    onOpenSimulate: (discCode: string, subCode: string) => void;
    onEditSim: (sim: SimulatedGrade) => void;
}

export const DisciplineCard = memo(function DisciplineCard({
    discipline,
    targetScale,
    isExpanded,
    activeSubCode,
    projection,
    subProjections,
    sims,
    onToggle,
    onSelectSub,
    onOpenGrade,
    onOpenSimulate,
    onEditSim,
}: DisciplineCardProps) {
    const { colors, isDark } = useTheme();
    const tint = getTintAlpha(isDark);
    const { cardPadH, cardPadV, avgChipMinW } = useResponsive();
    const reducedMotion = useReducedMotion();
    const haptic = useHaptic("light");

    const [shouldRenderContent, setShouldRenderContent] = useState(isExpanded);
    const initiallyExpandedRef = useRef(isExpanded);
    const expandProgress = useSharedValue(isExpanded ? 1 : 0);
    const extrasHeight = useSharedValue(0);
    const stackHeight = useSharedValue(0);
    const pressScale = useSharedValue(1);

    useEffect(() => {
        if (isExpanded) {
            setShouldRenderContent(true);
            expandProgress.value = reducedMotion
                ? 1
                : withTiming(1, {
                      duration: motion.accordion.expandMs,
                      easing: DISC_EXPAND_EASING,
                  });
        } else {
            initiallyExpandedRef.current = false;
            if (reducedMotion) {
                expandProgress.value = 0;
                setShouldRenderContent(false);
                return;
            }
            expandProgress.value = withTiming(
                0,
                {
                    duration: motion.accordion.collapseMs,
                    easing: DISC_COLLAPSE_EASING,
                },
                (finished) => {
                    if (finished) {
                        scheduleOnRN(setShouldRenderContent, false);
                    }
                }
            );
        }
    }, [isExpanded, expandProgress, reducedMotion]);

    const handleExtrasLayout = useCallback(
        (event: LayoutChangeEvent) => {
            const nextH = Math.ceil(event.nativeEvent.layout.height);
            if (nextH <= 0) return;
            if (extrasHeight.value === 0) {
                extrasHeight.value = nextH;
            } else if (isExpanded && Math.abs(nextH - extrasHeight.value) > 1) {
                extrasHeight.value = withTiming(nextH, {
                    duration: motion.accordion.resizeMs,
                    easing: DISC_EXPAND_EASING,
                });
            }
        },
        [isExpanded, extrasHeight]
    );

    const handleStackLayout = useCallback(
        (event: LayoutChangeEvent) => {
            const nextH = Math.ceil(event.nativeEvent.layout.height);
            if (nextH <= 0) return;
            if (stackHeight.value === 0) {
                stackHeight.value = nextH;
            } else if (isExpanded && Math.abs(nextH - stackHeight.value) > 1) {
                stackHeight.value = withTiming(nextH, {
                    duration: motion.accordion.resizeMs,
                    easing: DISC_EXPAND_EASING,
                });
            }
        },
        [isExpanded, stackHeight]
    );

    const topSurfaceAnimStyle = useAnimatedStyle(() => {
        const bottomRadius = interpolate(
            expandProgress.value,
            [0, 1],
            [radius.card, radius.tile],
            Extrapolation.CLAMP
        );
        return {
            borderBottomLeftRadius: bottomRadius,
            borderBottomRightRadius: bottomRadius,
            transform: [{ scale: pressScale.value }],
        };
    });

    const extrasContainerAnimStyle = useAnimatedStyle(() => ({
        height: extrasHeight.value * expandProgress.value,
        opacity: interpolate(
            expandProgress.value,
            [0, 0.12, 0.78, 1],
            [0, 0, 1, 1],
            Extrapolation.CLAMP
        ),
        overflow: "hidden",
    }));

    const extrasContentAnimStyle = useAnimatedStyle(() => ({
        transform: [
            {
                translateY: interpolate(
                    expandProgress.value,
                    [0, 1],
                    [-8, 0],
                    Extrapolation.CLAMP
                ),
            },
        ],
    }));

    const stackContainerAnimStyle = useAnimatedStyle(() => ({
        height: stackHeight.value * expandProgress.value,
        marginTop: interpolate(
            expandProgress.value,
            [0, 0.25, 1],
            [0, spacing.tileGap, spacing.tileGap],
            Extrapolation.CLAMP
        ),
        overflow: "hidden",
    }));

    const hasAverage = discipline.realAverage !== null;
    const activeSub = activeSubCode
        ? discipline.subDisciplines.find((s) => s.code === activeSubCode) ??
          null
        : null;

    const statsSource = activeSub ?? discipline;
    const statsProjection = activeSub
        ? subProjections[makeSubKey(discipline.code, activeSub.code)]
        : projection;
    const hasStatsSpread =
        statsSource.minAverage !== null &&
        statsSource.maxAverage !== null &&
        statsSource.maxAverage > statsSource.minAverage;

    const displayedGrades = activeSub ? activeSub.grades : discipline.grades;
    const displayedSims = activeSub
        ? sims.filter((s) => s.subDisciplineCode === activeSub.code)
        : sims;

    const amberText = colors.state.streakText;

    const subLabelMap = useMemo(() => {
        const map: Record<string, string> = {};
        for (const s of discipline.subDisciplines) {
            map[s.code] = s.libelle;
        }
        return map;
    }, [discipline.subDisciplines]);

    const hasStatsSim = Boolean(
        statsProjection &&
            statsProjection.simCount > 0 &&
            statsProjection.simulated !== null
    );
    const statsSimColor =
        statsProjection?.delta !== null && statsProjection?.delta !== undefined
            ? statsProjection.delta >= 0
                ? colors.state.success
                : colors.state.warning
            : colors.brand.primary;

    const showStatsMeta =
        discipline.coef !== 1 || statsSource.rank !== null || hasStatsSim;

    const teacherText =
        discipline.teachers.length === 0
            ? ""
            : discipline.teachers.length === 1
              ? discipline.teachers[0]
              : `${discipline.teachers[0]} +${discipline.teachers.length - 1}`;
    const gradesCountText = String(discipline.grades.length);

    const hasHeaderExtras =
        discipline.subDisciplines.length > 0 ||
        hasStatsSpread ||
        showStatsMeta;

    let staggerIdx = 0;

    return (
        <View>
            <Animated.View
                style={[
                    styles.discTopSurface,
                    { backgroundColor: colors.surface.default },
                    topSurfaceAnimStyle,
                ]}
            >
                <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: isExpanded }}
                    accessibilityLabel={`${discipline.libelle}${hasAverage ? `, moyenne ${formatGrade(discipline.realAverage)}` : ""}`}
                    onPress={() => {
                        haptic();
                        onToggle(discipline.code);
                    }}
                    onPressIn={() => {
                        if (!reducedMotion) {
                            pressScale.value = withSpring(
                                0.985,
                                motion.spring.spatial
                            );
                        }
                    }}
                    onPressOut={() => {
                        if (!reducedMotion) {
                            pressScale.value = withSpring(
                                1,
                                motion.spring.spatialSettle
                            );
                        }
                    }}
                    android_ripple={{
                        color: getStateLayerColor(isDark),
                        foreground: true,
                    }}
                    style={({ pressed }) => [
                        styles.discHeaderCard,
                        {
                            paddingLeft: cardPadH,
                            paddingRight: Math.max(
                                spacing.sm,
                                cardPadH - spacing.xs
                            ),
                            paddingVertical: cardPadV,
                            opacity:
                                Platform.OS === "ios" && pressed ? 0.92 : 1,
                        },
                    ]}
                >
                    <View style={styles.discLeftCol}>
                        <View style={styles.discTitleRow}>
                            <SubjectTitle color={discipline.color}>
                                {discipline.libelle}
                            </SubjectTitle>
                            {discipline.option !== 0 ? (
                                <Pill variant="neutral" size="xs">
                                    <Text
                                        preset="label.sm"
                                        emphasized
                                        color={colors.text.secondary}
                                    >
                                        Option
                                    </Text>
                                </Pill>
                            ) : null}
                            {discipline.streakCount > 0 ? (
                                <Pill
                                    variant="tinted"
                                    tone={colors.state.streak}
                                    size="xs"
                                >
                                    <SimpleFlamme
                                        size={iconSize.xs}
                                        color="orange"
                                    />
                                    <Text
                                        preset="label.sm"
                                        emphasized
                                        color={amberText}
                                    >
                                        {discipline.streakCount}
                                    </Text>
                                </Pill>
                            ) : null}
                        </View>

                        <View style={styles.discMetaRow}>
                            {teacherText ? (
                                <View style={styles.discMetaItem}>
                                    <Person
                                        fill={colors.text.secondary}
                                        size={iconSize.xs}
                                    />
                                    <Text
                                        preset="body.sm"
                                        color={colors.text.secondary}
                                        oneLine
                                    >
                                        {teacherText}
                                    </Text>
                                </View>
                            ) : null}
                            <View style={styles.discMetaItem}>
                                <FileText
                                    color={colors.text.secondary}
                                    size={iconSize.xs}
                                    strokeWidth={2.2}
                                />
                                <Text
                                    preset="body.sm"
                                    color={colors.text.secondary}
                                    oneLine
                                >
                                    {gradesCountText}
                                </Text>
                            </View>
                        </View>
                    </View>

                    <View style={styles.discAvgStack}>
                        <View
                            style={[
                                styles.discAvgChip,
                                {
                                    minWidth: avgChipMinW,
                                    backgroundColor: hasAverage
                                        ? withAlpha(
                                              discipline.color,
                                              tint.soft
                                          )
                                        : colors.surface.muted,
                                },
                            ]}
                        >
                            <Text
                                preset="title.md"
                                emphasized
                                color={
                                    hasAverage
                                        ? discipline.color
                                        : colors.text.raised
                                }
                            >
                                {formatGrade(discipline.realAverage)}
                            </Text>
                        </View>
                    </View>
                </Pressable>

                {shouldRenderContent && hasHeaderExtras ? (
                    <Animated.View style={extrasContainerAnimStyle}>
                        <Animated.View
                            onLayout={handleExtrasLayout}
                            style={[
                                styles.discHeaderExtras,
                                styles.discMeasuredInner,
                                {
                                    paddingHorizontal: cardPadH,
                                    paddingBottom: cardPadV,
                                },
                                extrasContentAnimStyle,
                            ]}
                        >
                            {discipline.subDisciplines.length > 0 ? (
                                <ScrollView
                                    horizontal
                                    showsHorizontalScrollIndicator={false}
                                    contentContainerStyle={styles.subFilterRow}
                                >
                                    <ExpressivePressable
                                        variant="chip"
                                        onPress={() => {
                                            onSelectSub(discipline.code, "");
                                        }}
                                        hitSlop={4}
                                        accessibilityRole="button"
                                        accessibilityState={{
                                            selected: !activeSubCode,
                                        }}
                                        style={[
                                            styles.subFilterChip,
                                            {
                                                backgroundColor: !activeSubCode
                                                    ? withAlpha(
                                                          discipline.color,
                                                          tint.medium
                                                      )
                                                    : colors.surface.muted,
                                                borderColor: !activeSubCode
                                                    ? withAlpha(
                                                          discipline.color,
                                                          tint.border
                                                      )
                                                    : colors.border.subtle,
                                            },
                                        ]}
                                    >
                                        <Text
                                            preset="label.md"
                                            emphasized
                                            color={
                                                !activeSubCode
                                                    ? discipline.color
                                                    : colors.text.secondary
                                            }
                                        >
                                            Toutes ({discipline.grades.length})
                                        </Text>
                                    </ExpressivePressable>
                                    {discipline.subDisciplines.map((sub) => {
                                        const isActive =
                                            activeSubCode === sub.code;
                                        return (
                                            <ExpressivePressable
                                                key={sub.code}
                                                variant="chip"
                                                onPress={() => {
                                                    onSelectSub(
                                                        discipline.code,
                                                        sub.code
                                                    );
                                                }}
                                                hitSlop={4}
                                                accessibilityRole="button"
                                                accessibilityState={{
                                                    selected: isActive,
                                                }}
                                                style={[
                                                    styles.subFilterChip,
                                                    {
                                                        backgroundColor:
                                                            isActive
                                                                ? withAlpha(
                                                                      discipline.color,
                                                                      tint.medium
                                                                  )
                                                                : colors.surface
                                                                      .muted,
                                                        borderColor: isActive
                                                            ? withAlpha(
                                                                  discipline.color,
                                                                  tint.border
                                                              )
                                                            : colors.border
                                                                  .subtle,
                                                    },
                                                ]}
                                            >
                                                <Text
                                                    preset="label.md"
                                                    emphasized
                                                    color={
                                                        isActive
                                                            ? discipline.color
                                                            : colors.text
                                                                  .secondary
                                                    }
                                                >
                                                    {sub.libelle} ·{" "}
                                                    {formatGrade(
                                                        sub.realAverage
                                                    )}
                                                </Text>
                                            </ExpressivePressable>
                                        );
                                    })}
                                </ScrollView>
                            ) : null}

                            {hasStatsSpread || showStatsMeta ? (
                                <View style={styles.discStatsStrip}>
                                    {hasStatsSpread ? (
                                        <RangeBar
                                            min={statsSource.minAverage}
                                            classAvg={
                                                statsProjection?.simulatedClassAverage ??
                                                statsSource.classAverage
                                            }
                                            max={statsSource.maxAverage}
                                            studentValue={
                                                statsSource.realAverage
                                            }
                                            simulatedValue={
                                                statsProjection?.simulated ??
                                                null
                                            }
                                            scale={targetScale}
                                            accentColor={discipline.color}
                                        />
                                    ) : null}
                                    {showStatsMeta ? (
                                        <View style={styles.statsMetaRow}>
                                            {(() => {
                                                const parts: string[] = [];
                                                if (discipline.coef !== 1) {
                                                    parts.push(
                                                        `Coef ${formatGrade(discipline.coef, "auto")}`
                                                    );
                                                }
                                                if (statsSource.rank !== null) {
                                                    parts.push(
                                                        `Rang ${statsSource.rank}/${statsSource.workforce}`
                                                    );
                                                }
                                                if (parts.length === 0) {
                                                    return null;
                                                }
                                                return (
                                                    <Text
                                                        preset="label.sm"
                                                        color={
                                                            colors.text
                                                                .secondary
                                                        }
                                                    >
                                                        {parts.join(" · ")}
                                                    </Text>
                                                );
                                            })()}
                                            {hasStatsSim ? (
                                                <Pill
                                                    variant="tinted"
                                                    tone={statsSimColor}
                                                    size="sm"
                                                >
                                                    <Text
                                                        preset="label.sm"
                                                        emphasized
                                                        color={statsSimColor}
                                                    >
                                                        {statsProjection?.delta !==
                                                            null &&
                                                        statsProjection?.delta !==
                                                            undefined
                                                            ? `Sim. ${formatGrade(statsProjection.simulated)} (${formatDelta(statsProjection.delta)})`
                                                            : `Sim. ${formatGrade(statsProjection?.simulated)}`}
                                                    </Text>
                                                </Pill>
                                            ) : null}
                                        </View>
                                    ) : null}
                                </View>
                            ) : null}
                        </Animated.View>
                    </Animated.View>
                ) : null}
            </Animated.View>

            {shouldRenderContent ? (
                <Animated.View style={stackContainerAnimStyle}>
                    <View
                        onLayout={handleStackLayout}
                        style={[
                            styles.discDetachedStack,
                            styles.discMeasuredInner,
                        ]}
                    >
                        {discipline.appreciations.map((app, aIdx) => (
                            <StaggerTile
                                key={`${app.label}-${aIdx}`}
                                index={staggerIdx++}
                                isVisible={isExpanded}
                                initiallyVisible={initiallyExpandedRef.current}
                            >
                                <View
                                    style={[
                                        styles.appreciationBox,
                                        {
                                            paddingHorizontal: cardPadH,
                                            paddingVertical: cardPadV,
                                            backgroundColor:
                                                colors.surface.default,
                                            borderLeftColor: discipline.color,
                                        },
                                    ]}
                                >
                                    <Text
                                        preset="label.sm"
                                        emphasized
                                        color={colors.text.secondary}
                                    >
                                        {app.label}
                                    </Text>
                                    <Text preset="body.sm">{app.text}</Text>
                                </View>
                            </StaggerTile>
                        ))}
                        {discipline.classAppreciation ? (
                            <StaggerTile
                                key="class-appreciation"
                                index={staggerIdx++}
                                isVisible={isExpanded}
                                initiallyVisible={initiallyExpandedRef.current}
                            >
                                <View
                                    style={[
                                        styles.appreciationBox,
                                        {
                                            paddingHorizontal: cardPadH,
                                            paddingVertical: cardPadV,
                                            backgroundColor:
                                                colors.surface.default,
                                            borderLeftColor:
                                                colors.text.secondary,
                                        },
                                    ]}
                                >
                                    <Text
                                        preset="label.sm"
                                        emphasized
                                        color={colors.text.secondary}
                                    >
                                        Appréciation de classe
                                    </Text>
                                    <Text preset="body.sm">
                                        {discipline.classAppreciation}
                                    </Text>
                                </View>
                            </StaggerTile>
                        ) : null}

                        {displayedGrades.length > 0 ? (
                            displayedGrades.map((grade) => (
                                <StaggerTile
                                    key={grade.id}
                                    index={staggerIdx++}
                                    isVisible={isExpanded}
                                    initiallyVisible={
                                        initiallyExpandedRef.current
                                    }
                                >
                                    <GradeRow
                                        grade={grade}
                                        showSubDiscipline={!activeSubCode}
                                        onPress={(g) =>
                                            onOpenGrade(
                                                g,
                                                discipline.realAverage
                                            )
                                        }
                                    />
                                </StaggerTile>
                            ))
                        ) : (
                            <StaggerTile
                                key="empty-disc-row"
                                index={staggerIdx++}
                                isVisible={isExpanded}
                                initiallyVisible={initiallyExpandedRef.current}
                            >
                                <View
                                    style={[
                                        styles.emptyDiscRow,
                                        {
                                            paddingHorizontal: cardPadH,
                                            paddingVertical: cardPadV,
                                            backgroundColor:
                                                colors.surface.default,
                                        },
                                    ]}
                                >
                                    <Text
                                        preset="body.sm"
                                        color={colors.text.secondary}
                                        align="center"
                                    >
                                        Aucune note enregistrée
                                    </Text>
                                </View>
                            </StaggerTile>
                        )}

                        {displayedSims.map((sim) => (
                            <StaggerTile
                                key={sim.id}
                                index={staggerIdx++}
                                isVisible={isExpanded}
                                initiallyVisible={initiallyExpandedRef.current}
                            >
                                <SimulatedGradeRow
                                    sim={sim}
                                    subDisciplineLabel={
                                        sim.subDisciplineCode
                                            ? subLabelMap[
                                                  sim.subDisciplineCode
                                              ] ?? sim.subDisciplineCode
                                            : null
                                    }
                                    onEdit={onEditSim}
                                />
                            </StaggerTile>
                        ))}

                        <StaggerTile
                            key="add-sim-cta"
                            index={staggerIdx++}
                            isVisible={isExpanded}
                            initiallyVisible={initiallyExpandedRef.current}
                        >
                            <ExpressivePressable
                                variant="button"
                                radiusMorph={false}
                                accessibilityRole="button"
                                accessibilityLabel={
                                    activeSub
                                        ? `Simuler une note en ${activeSub.libelle}`
                                        : "Simuler une note"
                                }
                                onPress={() => {
                                    onOpenSimulate(
                                        discipline.code,
                                        activeSubCode
                                    );
                                }}
                                style={[
                                    styles.addSimBtn,
                                    {
                                        backgroundColor: withAlpha(
                                            colors.brand.primary,
                                            tint.soft
                                        ),
                                        borderColor: withAlpha(
                                            colors.brand.primary,
                                            tint.border
                                        ),
                                    },
                                ]}
                            >
                                <Plus
                                    size={iconSize.sm}
                                    color={colors.brand.primary}
                                    strokeWidth={2.5}
                                />
                                <Text
                                    preset="label.lg"
                                    emphasized
                                    color={colors.brand.primary}
                                >
                                    {activeSub
                                        ? `Simuler en ${activeSub.libelle}`
                                        : "Simuler une note"}
                                </Text>
                            </ExpressivePressable>
                        </StaggerTile>
                    </View>
                </Animated.View>
            ) : null}
        </View>
    );
});

const styles = StyleSheet.create({
    discMeasuredInner: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
    },
    discTopSurface: {
        borderRadius: radius.card,
        overflow: "hidden",
    },
    discHeaderCard: {
        minHeight: touchTarget.comfortable,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.smMd,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: spacing.smMd,
    },
    discLeftCol: {
        flex: 1,
        minWidth: 0,
        gap: spacing.xxs,
    },
    discTitleRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
        minWidth: 0,
    },
    discAvgStack: {
        alignItems: "flex-end",
        justifyContent: "center",
        gap: spacing.xs,
        flexShrink: 0,
    },
    discAvgChip: {
        minWidth: 64,
        paddingHorizontal: spacing.smMd,
        paddingVertical: spacing.xs,
        borderRadius: radius.pill,
        alignItems: "center",
    },
    discMetaRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.smMd,
    },
    discMetaItem: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.xs,
        flexShrink: 1,
    },
    discHeaderExtras: {
        paddingHorizontal: spacing.md,
        paddingTop: spacing.xs,
        paddingBottom: spacing.md,
        gap: spacing.smMd,
    },
    discDetachedStack: {
        gap: spacing.tileGap,
    },
    subFilterRow: { flexDirection: "row", gap: spacing.sm, paddingRight: spacing.xs },
    subFilterChip: {
        minHeight: 36,
        justifyContent: "center",
        paddingHorizontal: spacing.smMd,
        paddingVertical: spacing.sm,
        borderRadius: radius.pill,
        borderWidth: 1,
    },
    discStatsStrip: {
        gap: spacing.sm,
    },
    statsMetaRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        gap: spacing.sm,
    },
    appreciationBox: {
        borderRadius: radius.tile,
        borderLeftWidth: 3,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.smMd,
        gap: spacing.xs,
    },
    emptyDiscRow: {
        borderRadius: radius.tile,
        paddingVertical: spacing.md,
        paddingHorizontal: spacing.md,
    },
    addSimBtn: {
        minHeight: touchTarget.min,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: spacing.sm,
        borderTopLeftRadius: radius.tile,
        borderTopRightRadius: radius.tile,
        borderBottomLeftRadius: radius.card,
        borderBottomRightRadius: radius.card,
        borderWidth: 1,
        paddingVertical: spacing.smMd,
    },
});
