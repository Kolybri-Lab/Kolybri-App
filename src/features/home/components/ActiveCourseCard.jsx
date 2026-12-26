import { Text } from "@/components";
import { ProgressBar } from "@/components/progression/ProgressBar";
import { BackArrow } from "@/components/svg";
import { ExpressivePressable } from "@/components/ui";
import { useTimetable } from "@/features/timetable";
import { useCurrentTime } from "@/hooks/useCurrentTime";
import { useTheme } from "@/hooks/useThemeStore";
import { useUserStore } from "@/hooks/useUserStore";
import { routesNames } from "@/router/config/routesNames";
import { useResponsive } from "@/themes/responsive";
import { iconSize, radius, spacing } from "@/themes/tokens";
import {
    convertTimeHoursMinToMinutes,
    isAfter,
    isBefore,
    isInInterval,
} from "@/utils/time";
import { useNavigation } from "@react-navigation/native";
import { useMemo } from "react";
import { View } from "react-native";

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

    const activeDay = useMemo(() => {
        return allDays.find((d) => d.date === currentTime.date) ?? null;
    }, [allDays, currentTime.date]);

    const todayCourses = useMemo(() => {
        if (!activeDay?.courses) return [];
        return activeDay.courses.filter((c) => !c.states?.cancelled);
    }, [activeDay]);

    const activeCourse = useMemo(() => {
        if (todayCourses.length === 0) return null;
        return (
            todayCourses.find((course) =>
                isInInterval(
                    currentTime.time,
                    course.schedules.start.time,
                    course.schedules.end.time
                )
            ) ?? null
        );
    }, [todayCourses, currentTime.time]);

    const progression = useMemo(() => {
        if (!activeCourse) return 0;
        const [activeMinutes, startMinutes, endMinutes] =
            convertTimeHoursMinToMinutes(
                currentTime.time,
                activeCourse.schedules.start.time,
                activeCourse.schedules.end.time
            );
        if (endMinutes <= startMinutes) return 0;
        const progress =
            (activeMinutes - startMinutes) / (endMinutes - startMinutes);
        return Math.min(Math.max(parseFloat(progress.toFixed(4)), 0), 1);
    }, [activeCourse, currentTime.time]);

    const { nextCourse, isLastCourseOfTheDay } = useMemo(() => {
        if (todayCourses.length === 0) {
            const followingDay = allDays.find(
                (d) =>
                    d.date > currentTime.date &&
                    d.courses.some((c) => !c.states?.cancelled)
            );
            const nextC =
                followingDay?.courses.find((c) => !c.states?.cancelled) ?? null;
            return { nextCourse: nextC, isLastCourseOfTheDay: false };
        }

        const firstCourse = todayCourses[0];
        const lastCourse = todayCourses[todayCourses.length - 1];

        const activeCourseIndex = activeCourse
            ? todayCourses.findIndex((c) => c.id === activeCourse.id)
            : -1;

        const isLast =
            activeCourseIndex !== -1 &&
            activeCourseIndex === todayCourses.length - 1;

        // 1. Avant le début des cours de la journée
        if (isBefore(currentTime.time, firstCourse.schedules.start.time)) {
            return {
                nextCourse: firstCourse,
                isLastCourseOfTheDay: todayCourses.length === 1,
            };
        }

        // 2. Pendant une pause / récréation
        if (
            !activeCourse &&
            isInInterval(
                currentTime.time,
                firstCourse.schedules.start.time,
                lastCourse.schedules.end.time
            )
        ) {
            const nextC =
                todayCourses.find((c) =>
                    isAfter(c.schedules.start.time, currentTime.time)
                ) ?? null;
            return {
                nextCourse: nextC,
                isLastCourseOfTheDay: nextC?.id === lastCourse.id,
            };
        }

        // 3. En plein cours et ce n'est pas le dernier
        if (activeCourse && !isLast) {
            return {
                nextCourse: todayCourses[activeCourseIndex + 1],
                isLastCourseOfTheDay: false,
            };
        }

        // 4. Dernier cours en cours ou fin de journée de cours
        const followingDay = allDays.find(
            (d) =>
                d.date > currentTime.date &&
                d.courses.some((c) => !c.states?.cancelled)
        );
        const nextC =
            followingDay?.courses.find((c) => !c.states?.cancelled) ?? null;

        return {
            nextCourse: nextC,
            isLastCourseOfTheDay: isLast,
        };
    }, [todayCourses, allDays, activeCourse, currentTime]);

    const inClass = Boolean(activeCourse);
    const nextCourseKnown = Boolean(nextCourse);

    if (timetableState.status !== "ready" || (!inClass && !nextCourseKnown)) {
        return null;
    }

    const message = nextCourseKnown ? "EN COURS" : "DERNIER COURS CONNU";

    return (
        <View style={{ width: "100%", gap: spacing.tileGap }}>
            {inClass && (
                <View style={{ gap: spacing.xs }}>
                    <View
                        style={{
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
                            }}
                        />
                        <Text
                            preset="title.sm"
                            emphasized
                            uppercase
                            color={colors.brand.primary}
                        >
                            {isLastCourseOfTheDay
                                ? "Dernier cours de la journée !"
                                : message}
                        </Text>
                    </View>
                    <Course
                        course={activeCourse}
                        progression={progression}
                        isLast={isLastCourseOfTheDay}
                        onPress={() => {
                            navigation.navigate(routesNames.client.timetable.group, {
                                screen: routesNames.client.timetable.content,
                            });
                        }}
                    />
                </View>
            )}
            {nextCourseKnown && (
                <NextCourse
                    course={nextCourse}
                    inClass={inClass}
                    onPress={() => {
                        navigation.navigate(routesNames.client.timetable.group, {
                            screen: routesNames.client.timetable.content,
                        });
                    }}
                />
            )}
            {!inClass && !nextCourseKnown && <AnyCourse />}
        </View>
    );
}

const Course = ({ course, progression, isLast, onPress }) => {
    const { colors, components } = useTheme();
    const { cardPadH, cardPadV } = useResponsive();

    return (
        <ExpressivePressable
            variant="card"
            haptic="medium"
            radiusMorph={false}
            accessibilityRole="button"
            accessibilityLabel={`En cours : ${course.libelle}`}
            onPress={onPress}
            style={{
                width: "100%",
                minHeight: 68,
                flexDirection: "row",
                backgroundColor: colors.surface.raised,
                borderTopLeftRadius: radius.card,
                borderTopRightRadius: radius.card,
                borderBottomLeftRadius: isLast ? radius.card : radius.tile,
                borderBottomRightRadius: isLast ? radius.card : radius.tile,
            }}
        >
            <View
                style={{
                    width: 64,
                    alignItems: "center",
                    justifyContent: "center",
                    paddingVertical: cardPadV,
                }}
            >
                <Text
                    preset="body.sm"
                    color={colors.text.secondary}
                >
                    {course.schedules.start.time}
                </Text>
                <View
                    style={{
                        width: 2,
                        height: 8,
                        borderRadius: radius.pill,
                        backgroundColor: colors.border.subtle,
                    }}
                />
                <Text
                    preset="body.sm"
                    color={colors.text.secondary}
                >
                    {course.schedules.end.time}
                </Text>
            </View>

            <View
                style={{
                    flex: 1,
                    paddingVertical: cardPadV,
                    paddingLeft: spacing.md,
                    paddingRight: cardPadH,
                    justifyContent: "center",
                    gap: spacing.xs,
                }}
            >
                <View
                    style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: spacing.sm,
                    }}
                >
                    <Text
                        preset="title.md"
                        emphasized
                        oneLine
                        color={colors.text.primary}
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
                        <Text
                            preset="body.sm"
                            color={colors.text.secondary}
                        >
                            {course.schedules.end.time}
                        </Text>
                    </View>
                </View>

                <ProgressBar
                    progression={progression}
                    color={components.progressBar.progress}
                    style={{
                        backgroundColor: components.progressBar.track,
                        height: 8,
                    }}
                />
            </View>
        </ExpressivePressable>
    );
};

const NextCourse = ({ course, inClass, onPress }) => {
    const { colors } = useTheme();
    const { cardPadH, cardPadV } = useResponsive();

    return (
        <ExpressivePressable
            variant="card"
            haptic="medium"
            radiusMorph={false}
            accessibilityRole="button"
            accessibilityLabel={`Prochain cours : ${course.libelle}`}
            onPress={onPress}
            style={{
                width: "100%",
                minHeight: 68,
                flexDirection: "row",
                backgroundColor: colors.surface.default,
                borderTopLeftRadius: inClass ? radius.tile : radius.card,
                borderTopRightRadius: inClass ? radius.tile : radius.card,
                borderBottomLeftRadius: radius.card,
                borderBottomRightRadius: radius.card,
            }}
        >
            <View
                style={{
                    width: 64,
                    alignItems: "center",
                    justifyContent: "center",
                    paddingVertical: cardPadV,
                }}
            >
                <Text
                    preset="body.sm"
                    color={colors.text.secondary}
                >
                    {course.schedules.start.time}
                </Text>
                <View
                    style={{
                        width: 2,
                        height: 8,
                        borderRadius: radius.pill,
                        backgroundColor: colors.text.secondary,
                    }}
                />
                <Text
                    preset="body.sm"
                    color={colors.text.secondary}
                >
                    {course.schedules.end.time}
                </Text>
            </View>

            <View
                style={{
                    flex: 1,
                    paddingVertical: cardPadV,
                    paddingLeft: spacing.md,
                    paddingRight: cardPadH,
                    justifyContent: "center",
                    gap: spacing.xxs,
                }}
            >
                <Text preset="title.md" emphasized oneLine>
                    {course.libelle}
                </Text>

                <View
                    style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: spacing.sm,
                    }}
                >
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

const AnyCourse = () => {
    const { colors } = useTheme();
    const { cardPadH, cardPadV } = useResponsive();

    return (
        <View
            style={{
                width: "100%",
                minHeight: 88,
                backgroundColor: colors.surface.default,
                borderRadius: radius.card,
                paddingVertical: cardPadV,
                paddingHorizontal: cardPadH,
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.smMd,
            }}
        >
            <View
                style={{
                    width: 48,
                    height: 48,
                    borderRadius: radius.pill,
                    backgroundColor: colors.brand.soft,
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                }}
            >
                <Text preset="headline.sm">🎉</Text>
            </View>
            <View style={{ flex: 1, gap: spacing.xxs }}>
                <Text preset="title.md" emphasized>
                    Aucun cours pour le moment
                </Text>
                <Text preset="body.md" color={colors.text.secondary}>
                    Profites-en pour souffler un peu 😌
                </Text>
            </View>
        </View>
    );
};

