import { Text } from "@/components/core";
import { Person } from "@/components/svg";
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
import { FileText, Plus } from "lucide-react-native";
import {
    memo,
    type ReactNode,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import {
    type LayoutChangeEvent,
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
    useSharedValue,
    withDelay,
    withSpring,
    withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import {
    AMBER_HEX,
    AMBER_TEXT_DARK,
    AMBER_TEXT_LIGHT,
    TILE_RADIUS,
} from "./constants";
import { GradeRow, SimulatedGradeRow } from "./GradeRows";

const DISC_EXPAND_DURATION_MS = 320;
const DISC_COLLAPSE_DURATION_MS = 230;
const DISC_RESIZE_DURATION_MS = 220;
const DISC_EXPAND_EASING = Easing.bezier(0.22, 1, 0.36, 1);
const DISC_COLLAPSE_EASING = Easing.bezier(0.4, 0, 0.2, 1);

const NOTE_STAGGER_STEP_MS = 28;
const NOTE_MAX_STAGGER_ITEMS = 10;
const NOTE_ENTER_OFFSET_MS = 24;
const NOTE_ENTER_DURATION_MS = 190;
const NOTE_EXIT_DURATION_MS = 130;
const NOTE_ENTER_EASING = Easing.out(Easing.cubic);
const NOTE_EXIT_EASING = Easing.in(Easing.cubic);

function makeSubKey(parentCode: string, subCode: string): string {
    return `${parentCode}::${subCode}`;
}

const StaggerTile = memo(function StaggerTile({
    index,
    isExpanded,
    initiallyVisible = false,
    children,
}: {
    index: number;
    isExpanded: boolean;
    initiallyVisible?: boolean;
    children: ReactNode;
}) {
    const progress = useSharedValue(initiallyVisible ? 1 : 0);

    useEffect(() => {
        if (isExpanded) {
            const delay =
                NOTE_ENTER_OFFSET_MS +
                Math.min(index, NOTE_MAX_STAGGER_ITEMS) * NOTE_STAGGER_STEP_MS;
            progress.value = withDelay(
                delay,
                withTiming(1, {
                    duration: NOTE_ENTER_DURATION_MS,
                    easing: NOTE_ENTER_EASING,
                })
            );
        } else {
            progress.value = withTiming(0, {
                duration: NOTE_EXIT_DURATION_MS,
                easing: NOTE_EXIT_EASING,
            });
        }
    }, [isExpanded, index, progress]);

    const animatedStyle = useAnimatedStyle(() => ({
        opacity: progress.value,
        transform: [
            {
                translateY: interpolate(
                    progress.value,
                    [0, 1],
                    [10, 0],
                    Extrapolation.CLAMP
                ),
            },
            {
                scale: interpolate(
                    progress.value,
                    [0, 1],
                    [0.975, 1],
                    Extrapolation.CLAMP
                ),
            },
        ],
    }));

    return <Animated.View style={animatedStyle}>{children}</Animated.View>;
});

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
            expandProgress.value = withTiming(1, {
                duration: DISC_EXPAND_DURATION_MS,
                easing: DISC_EXPAND_EASING,
            });
        } else {
            initiallyExpandedRef.current = false;
            expandProgress.value = withTiming(
                0,
                {
                    duration: DISC_COLLAPSE_DURATION_MS,
                    easing: DISC_COLLAPSE_EASING,
                },
                (finished) => {
                    if (finished) {
                        scheduleOnRN(setShouldRenderContent, false);
                    }
                }
            );
        }
    }, [isExpanded, expandProgress]);

    const handleExtrasLayout = useCallback(
        (event: LayoutChangeEvent) => {
            const nextH = Math.ceil(event.nativeEvent.layout.height);
            if (nextH <= 0) return;
            if (extrasHeight.value === 0) {
                extrasHeight.value = nextH;
            } else if (isExpanded && Math.abs(nextH - extrasHeight.value) > 1) {
                extrasHeight.value = withTiming(nextH, {
                    duration: DISC_RESIZE_DURATION_MS,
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
                    duration: DISC_RESIZE_DURATION_MS,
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
            [18, TILE_RADIUS],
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
            [0, 3, 3],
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

    const amberText = isDark ? AMBER_TEXT_DARK : AMBER_TEXT_LIGHT;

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
                    onPress={() => {
                        haptic();
                        onToggle(discipline.code);
                    }}
                    onPressIn={() => {
                        pressScale.value = withSpring(0.985, {
                            damping: 20,
                            stiffness: 380,
                        });
                    }}
                    onPressOut={() => {
                        pressScale.value = withSpring(1, {
                            damping: 18,
                            stiffness: 320,
                        });
                    }}
                    style={({ pressed }) => [
                        styles.discHeaderCard,
                        { opacity: pressed ? 0.86 : 1 },
                    ]}
                >
                    <View style={styles.discLeftCol}>
                        <View style={styles.discTitleRow}>
                            <Text
                                preset="cardTitle.md"
                                size={15}
                                weight="bold"
                                color={discipline.color}
                                oneLine
                                style={styles.discTitleText}
                            >
                                {discipline.libelle}
                            </Text>
                            {discipline.option !== 0 ? (
                                <View
                                    style={[
                                        styles.optionChip,
                                        {
                                            backgroundColor:
                                                colors.surface.muted,
                                        },
                                    ]}
                                >
                                    <Text
                                        preset="badge.sm"
                                        color={colors.text.secondary}
                                    >
                                        Option
                                    </Text>
                                </View>
                            ) : null}
                            {discipline.streakCount > 0 ? (
                                <View
                                    style={[
                                        styles.miniStreakPill,
                                        {
                                            backgroundColor: withAlpha(
                                                AMBER_HEX,
                                                isDark ? 0.16 : 0.12
                                            ),
                                        },
                                    ]}
                                >
                                    <SimpleFlamme size={12} color="orange" />
                                    <Text
                                        preset="badge.sm"
                                        color={amberText}
                                        maxFontSizeMultiplier={1.15}
                                    >
                                        {discipline.streakCount}
                                    </Text>
                                </View>
                            ) : null}
                        </View>

                        <View style={styles.discMetaRow}>
                            {teacherText ? (
                                <View style={styles.discMetaItem}>
                                    <Person
                                        fill={colors.text.secondary}
                                        size={13}
                                    />
                                    <Text
                                        preset="meta.sm"
                                        size={13}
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
                                    size={12}
                                    strokeWidth={2.2}
                                />
                                <Text
                                    preset="meta.sm"
                                    size={13}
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
                                    backgroundColor: hasAverage
                                        ? withAlpha(
                                              discipline.color,
                                              isDark ? 0.16 : 0.12
                                          )
                                        : colors.surface.muted,
                                },
                            ]}
                        >
                            <Text
                                preset="metric.md"
                                size={17}
                                weight="bold"
                                color={
                                    hasAverage
                                        ? discipline.color
                                        : colors.text.raised
                                }
                                maxFontSizeMultiplier={1.15}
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
                                extrasContentAnimStyle,
                            ]}
                        >
                            {discipline.subDisciplines.length > 0 ? (
                                <ScrollView
                                    horizontal
                                    showsHorizontalScrollIndicator={false}
                                    contentContainerStyle={styles.subFilterRow}
                                >
                                    <Pressable
                                        onPress={() => {
                                            haptic();
                                            onSelectSub(discipline.code, "");
                                        }}
                                        style={[
                                            styles.subFilterChip,
                                            {
                                                backgroundColor: !activeSubCode
                                                    ? withAlpha(
                                                          discipline.color,
                                                          isDark ? 0.22 : 0.14
                                                      )
                                                    : colors.surface.muted,
                                                borderColor: !activeSubCode
                                                    ? withAlpha(
                                                          discipline.color,
                                                          0.45
                                                      )
                                                    : colors.border.subtle,
                                            },
                                        ]}
                                    >
                                        <Text
                                            preset="badge.sm"
                                            size={12}
                                            color={
                                                !activeSubCode
                                                    ? discipline.color
                                                    : colors.text.secondary
                                            }
                                            maxFontSizeMultiplier={1.15}
                                        >
                                            Toutes ({discipline.grades.length})
                                        </Text>
                                    </Pressable>
                                    {discipline.subDisciplines.map((sub) => {
                                        const isActive =
                                            activeSubCode === sub.code;
                                        return (
                                            <Pressable
                                                key={sub.code}
                                                onPress={() => {
                                                    haptic();
                                                    onSelectSub(
                                                        discipline.code,
                                                        sub.code
                                                    );
                                                }}
                                                style={[
                                                    styles.subFilterChip,
                                                    {
                                                        backgroundColor:
                                                            isActive
                                                                ? withAlpha(
                                                                      discipline.color,
                                                                      isDark
                                                                          ? 0.22
                                                                          : 0.14
                                                                  )
                                                                : colors.surface
                                                                      .muted,
                                                        borderColor: isActive
                                                            ? withAlpha(
                                                                  discipline.color,
                                                                  0.45
                                                              )
                                                            : colors.border
                                                                  .subtle,
                                                    },
                                                ]}
                                            >
                                                <Text
                                                    preset="badge.sm"
                                                    size={12}
                                                    color={
                                                        isActive
                                                            ? discipline.color
                                                            : colors.text
                                                                  .secondary
                                                    }
                                                    maxFontSizeMultiplier={1.15}
                                                >
                                                    {sub.libelle} ·{" "}
                                                    {formatGrade(
                                                        sub.realAverage
                                                    )}
                                                </Text>
                                            </Pressable>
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
                                                        preset="meta.sm"
                                                        size={11}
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
                                                <View
                                                    style={[
                                                        styles.statsMetaChip,
                                                        {
                                                            backgroundColor:
                                                                withAlpha(
                                                                    statsSimColor,
                                                                    isDark
                                                                        ? 0.18
                                                                        : 0.12
                                                                ),
                                                        },
                                                    ]}
                                                >
                                                    <Text
                                                        preset="badge.sm"
                                                        size={11}
                                                        color={statsSimColor}
                                                        maxFontSizeMultiplier={
                                                            1.15
                                                        }
                                                    >
                                                        {statsProjection?.delta !==
                                                            null &&
                                                        statsProjection?.delta !==
                                                            undefined
                                                            ? `Sim. ${formatGrade(statsProjection.simulated)} (${formatDelta(statsProjection.delta)})`
                                                            : `Sim. ${formatGrade(statsProjection?.simulated)}`}
                                                    </Text>
                                                </View>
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
                                isExpanded={isExpanded}
                                initiallyVisible={initiallyExpandedRef.current}
                            >
                                <View
                                    style={[
                                        styles.appreciationBox,
                                        {
                                            backgroundColor:
                                                colors.surface.default,
                                            borderLeftColor: discipline.color,
                                        },
                                    ]}
                                >
                                    <Text
                                        preset="meta.sm"
                                        size={11}
                                        weight="semibold"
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
                                isExpanded={isExpanded}
                                initiallyVisible={initiallyExpandedRef.current}
                            >
                                <View
                                    style={[
                                        styles.appreciationBox,
                                        {
                                            backgroundColor:
                                                colors.surface.default,
                                            borderLeftColor:
                                                colors.text.secondary,
                                        },
                                    ]}
                                >
                                    <Text
                                        preset="meta.sm"
                                        size={11}
                                        weight="semibold"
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
                                    isExpanded={isExpanded}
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
                                isExpanded={isExpanded}
                                initiallyVisible={initiallyExpandedRef.current}
                            >
                                <View
                                    style={[
                                        styles.emptyDiscRow,
                                        {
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
                                isExpanded={isExpanded}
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
                            isExpanded={isExpanded}
                            initiallyVisible={initiallyExpandedRef.current}
                        >
                            <Pressable
                                onPress={() => {
                                    haptic();
                                    onOpenSimulate(
                                        discipline.code,
                                        activeSubCode
                                    );
                                }}
                                style={({ pressed }) => [
                                    styles.addSimBtn,
                                    {
                                        backgroundColor: withAlpha(
                                            colors.brand.primary,
                                            isDark ? 0.16 : 0.1
                                        ),
                                        borderColor: withAlpha(
                                            colors.brand.primary,
                                            isDark ? 0.3 : 0.22
                                        ),
                                        opacity: pressed ? 0.72 : 1,
                                    },
                                ]}
                            >
                                <Plus
                                    size={15}
                                    color={colors.brand.primary}
                                    strokeWidth={2.5}
                                />
                                <Text
                                    preset="control.sm"
                                    color={colors.brand.primary}
                                    maxFontSizeMultiplier={1.15}
                                >
                                    {activeSub
                                        ? `Simuler en ${activeSub.libelle}`
                                        : "Simuler une note"}
                                </Text>
                            </Pressable>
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
        borderRadius: 18,
        overflow: "hidden",
    },
    discHeaderCard: {
        paddingLeft: 18,
        paddingRight: 14,
        paddingVertical: 14,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
    },
    discLeftCol: {
        flex: 1,
        minWidth: 0,
        gap: 2,
    },
    discTitleRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        minWidth: 0,
    },
    discTitleText: {
        flexShrink: 1,
        lineHeight: 20,
    },
    optionChip: {
        paddingHorizontal: 8,
        paddingVertical: 1,
        borderRadius: 50,
        flexShrink: 0,
    },
    miniStreakPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
        paddingHorizontal: 8,
        paddingVertical: 1,
        borderRadius: 50,
        flexShrink: 0,
    },
    discAvgStack: {
        alignItems: "flex-end",
        justifyContent: "center",
        gap: 4,
        flexShrink: 0,
    },
    discAvgChip: {
        minWidth: 60,
        paddingHorizontal: 12,
        paddingVertical: 5,
        borderRadius: 50,
        alignItems: "center",
    },
    discMetaRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
    },
    discMetaItem: {
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
        flexShrink: 1,
    },
    discHeaderExtras: {
        paddingHorizontal: 16,
        paddingTop: 2,
        paddingBottom: 14,
        gap: 10,
    },
    discDetachedStack: {
        gap: 3,
    },
    subFilterRow: { flexDirection: "row", gap: 6, paddingRight: 4 },
    subFilterChip: {
        paddingHorizontal: 11,
        paddingVertical: 6,
        borderRadius: 999,
        borderWidth: 1,
    },
    discStatsStrip: {
        gap: 8,
    },
    statsMetaRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 8,
    },
    statsMetaChip: {
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 999,
    },
    appreciationBox: {
        borderRadius: TILE_RADIUS,
        borderLeftWidth: 3,
        paddingHorizontal: 14,
        paddingVertical: 10,
        gap: 2,
    },
    emptyDiscRow: {
        borderRadius: TILE_RADIUS,
        paddingVertical: 14,
        paddingHorizontal: 16,
    },
    addSimBtn: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        borderTopLeftRadius: TILE_RADIUS,
        borderTopRightRadius: TILE_RADIUS,
        borderBottomLeftRadius: 18,
        borderBottomRightRadius: 18,
        borderWidth: 1,
        paddingVertical: 11,
    },
});
