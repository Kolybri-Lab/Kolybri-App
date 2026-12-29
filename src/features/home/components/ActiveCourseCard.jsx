import { Text } from "@/components";
import { ProgressBar } from "@/components/progression/ProgressBar";
import { BackArrow } from "@/components/svg";
import { ExpressivePressable } from "@/components/ui";
import { useTimetable } from "@/features/timetable";
import { useCurrentTime } from "@/hooks/useCurrentTime";
import { useTheme } from "@/hooks/useThemeStore";
import { useUserStore } from "@/hooks/useUserStore";
import { routesNames } from "@/router/config/routesNames";
import { useResponsive, useTextScale } from "@/themes/responsive";
import { iconSize, radius, spacing, typography } from "@/themes/tokens";
import dynamicBorderRadius from "@/utils/borderRadius";
import { convertTimeHoursMinToMinutes, isAfter, isInInterval } from "@/utils/time";
import { useNavigation } from "@react-navigation/native";
import { useMemo } from "react";
import { View } from "react-native";

const isHeld = (course) => !course.states?.cancelled;

export default function ActiveCourseCard() {
    const { colors } = useTheme();
    const navigation = useNavigation();

    const token = useUserStore((state) => state.token);
    const { data: allWeeks, state: timetableState } = useTimetable(token);
    const currentTime = useCurrentTime();

    const allDays = useMemo(() => {
        if (!Array.isArray(allWeeks)) return [];
        return allWeeks.flatMap((w) => w.days || []);
    }, [allWeeks]);

    const todayCourses = useMemo(() => {
        const today = allDays.find((d) => d.date === currentTime.date);
        return today?.courses?.filter(isHeld) ?? [];
    }, [allDays, currentTime.date]);

    const activeCourse =
        todayCourses.find((course) =>
            isInInterval(
                currentTime.time,
                course.schedules.start.time,
                course.schedules.end.time
            )
        ) ?? null;

    // Prochain cours : d'abord aujourd'hui, sinon le premier d'un jour suivant
    const nextToday = activeCourse
        ? todayCourses[todayCourses.indexOf(activeCourse) + 1]
        : todayCourses.find((c) =>
              isAfter(c.schedules.start.time, currentTime.time)
          );

    const nextCourse =
        nextToday ??
        allDays
            .find((d) => d.date > currentTime.date && d.courses?.some(isHeld))
            ?.courses.find(isHeld) ??
        null;

    const hasActive = activeCourse !== null;
    const hasNext = nextCourse !== null;

    if (timetableState.status !== "ready" || (!hasActive && !hasNext)) {
        return null;
    }

    const isLastOfDay =
        hasActive && activeCourse === todayCourses[todayCourses.length - 1];
    const label = isLastOfDay
        ? "Dernier cours !"
        : hasNext
          ? "EN COURS"
          : "DERNIER COURS CONNU";

    // Une seule règle : grands coins à l'extérieur du groupe, petits entre deux cartes
    const cardCount = Number(hasActive) + Number(hasNext);
    const shapeAt = (index) =>
        dynamicBorderRadius(index, cardCount, radius.tile, radius.card);

    const openTimetable = () => {
        navigation.navigate(routesNames.client.timetable.group, {
            screen: routesNames.client.timetable.content,
        });
    };

    return (
        <View style={{ width: "100%", gap: spacing.tileGap }}>
            {hasActive && (
                <View style={{ position: "relative" }}>
                    <View
                        pointerEvents="none"
                        style={{
                            position: "absolute",
                            left: 0,
                            right: 0,
                            bottom: "100%",
                            marginBottom: spacing.xs,
                            flexDirection: "row",
                            alignItems: "center",
                            gap: spacing.sm,
                            paddingHorizontal: spacing.sm,
                        }}
                    >
                        <View
                            style={{
                                backgroundColor: colors.brand.primary,
                                width: 6,
                                height: 6,
                                borderRadius: radius.pill,
                                flexShrink: 0,
                            }}
                        />
                        <Text
                            preset="title.sm"
                            emphasized
                            uppercase
                            oneLine
                            color={colors.brand.primary}
                            style={{ flex: 1, minWidth: 0 }}
                        >
                            {label}
                        </Text>
                    </View>
                    <Course
                        course={activeCourse}
                        now={currentTime.time}
                        shape={shapeAt(0)}
                        onPress={openTimetable}
                    />
                </View>
            )}
            {hasNext && (
                <NextCourse
                    course={nextCourse}
                    shape={shapeAt(cardCount - 1)}
                    onPress={openTimetable}
                />
            )}
        </View>
    );
}

const getProgression = (now, course) => {
    const [current, start, end] = convertTimeHoursMinToMinutes(
        now,
        course.schedules.start.time,
        course.schedules.end.time
    );
    if (end <= start) return 0;
    const progress = (current - start) / (end - start);
    return Math.min(Math.max(progress, 0), 1);
};

const getScaledLineHeight = (preset, textScale, fontScale = 1) => {
    const def = typography[preset];
    const scaledSize = Math.round(def.fontSize * textScale);
    const ratio = def.lineHeight / def.fontSize;
    const effectiveScale = def.maxFontScale
        ? Math.min(fontScale, def.maxFontScale)
        : fontScale;
    const baseLineHeight =
        scaledSize !== def.fontSize
            ? Math.max(Math.round(scaledSize * ratio), Math.ceil(scaledSize * 1.248))
            : def.lineHeight;
    return Math.round(baseLineHeight * effectiveScale);
};

const useCourseCardLayout = () => {
    const { cardPadH, cardPadV, fontScale } = useResponsive();
    const textScale = useTextScale();

    return useMemo(() => {
        const row = {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: spacing.sm,
        };
        return {
            card: { width: "100%", minHeight: 68, flexDirection: "row" },
            timeColumn: {
                width: 64,
                alignItems: "center",
                justifyContent: "center",
                paddingVertical: cardPadV,
            },
            contentColumn: {
                flex: 1,
                paddingVertical: cardPadV,
                paddingLeft: spacing.md,
                paddingRight: cardPadH,
                justifyContent: "center",
                gap: spacing.xxs,
            },
            titleRow: {
                ...row,
                minHeight: Math.max(
                    getScaledLineHeight("title.md", textScale, fontScale),
                    iconSize.md
                ),
            },
            metaRow: {
                ...row,
                minHeight: getScaledLineHeight("body.sm", textScale, fontScale),
            },
        };
    }, [cardPadH, cardPadV, fontScale, textScale]);
};

const TimeColumn = ({ course, lineColor }) => {
    const { colors } = useTheme();
    const layout = useCourseCardLayout();

    return (
        <View style={layout.timeColumn}>
            <Text preset="body.sm" color={colors.text.secondary}>
                {course.schedules.start.time}
            </Text>
            <View
                style={{
                    width: 2,
                    height: 8,
                    borderRadius: radius.pill,
                    backgroundColor: lineColor,
                }}
            />
            <Text preset="body.sm" color={colors.text.secondary}>
                {course.schedules.end.time}
            </Text>
        </View>
    );
};

const Course = ({ course, now, shape, onPress }) => {
    const { colors, components } = useTheme();
    const layout = useCourseCardLayout();

    return (
        <ExpressivePressable
            variant="card"
            haptic="medium"
            radiusMorph={false}
            accessibilityRole="button"
            accessibilityLabel={`En cours : ${course.libelle}`}
            onPress={onPress}
            style={{
                ...layout.card,
                ...shape,
                backgroundColor: colors.surface.raised,
            }}
        >
            <TimeColumn course={course} lineColor={colors.border.subtle} />

            <View style={layout.contentColumn}>
                <View style={layout.titleRow}>
                    <Text
                        preset="title.md"
                        emphasized
                        oneLine
                        color={course.color || colors.brand.primary}
                        style={{ flexShrink: 1 }}
                    >
                        {course.libelle}
                    </Text>
                    <View
                        style={{
                            flexShrink: 0,
                            flexDirection: "row",
                            alignItems: "center",
                            gap: spacing.sm,
                        }}
                    >
                        <BackArrow
                            props={{ transform: [{ rotate: "180deg" }] }}
                            fill={colors.text.secondary}
                            size={iconSize.md}
                        />
                        <Text preset="body.sm" color={colors.text.secondary}>
                            {course.schedules.end.time}
                        </Text>
                    </View>
                </View>

                <View style={layout.metaRow}>
                    <ProgressBar
                        progression={getProgression(now, course)}
                        color={components.progressBar.progress}
                        style={{
                            flex: 1,
                            backgroundColor: components.progressBar.track,
                            height: 8,
                        }}
                    />
                </View>
            </View>
        </ExpressivePressable>
    );
};

const NextCourse = ({ course, shape, onPress }) => {
    const { colors } = useTheme();
    const layout = useCourseCardLayout();

    return (
        <ExpressivePressable
            variant="card"
            haptic="medium"
            radiusMorph={false}
            accessibilityRole="button"
            accessibilityLabel={`Prochain cours : ${course.libelle}`}
            onPress={onPress}
            style={{
                ...layout.card,
                ...shape,
                backgroundColor: colors.surface.default,
            }}
        >
            <TimeColumn course={course} lineColor={colors.text.secondary} />

            <View style={layout.contentColumn}>
                <View style={layout.titleRow}>
                    <Text
                        preset="title.md"
                        emphasized
                        oneLine
                        color={course.color || colors.brand.primary}
                        style={{ flexShrink: 1 }}
                    >
                        {course.libelle}
                    </Text>
                </View>

                <View style={layout.metaRow}>
                    <Text
                        preset="body.sm"
                        oneLine
                        color={colors.text.secondary}
                        style={{ flexShrink: 1 }}
                    >
                        {course.teacher ?? "Pas de prof."}
                    </Text>
                    <Text
                        preset="body.sm"
                        oneLine
                        color={colors.text.secondary}
                        style={{ flexShrink: 0 }}
                    >
                        {course.room ?? "Aucune salle"}
                    </Text>
                </View>
            </View>
        </ExpressivePressable>
    );
};
