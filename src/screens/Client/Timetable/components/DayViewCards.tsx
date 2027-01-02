import { Text } from "@/components";
import { Person } from "@/components/svg";
import { Pill, SubjectTitle } from "@/components/ui";
import { Break, Course } from "@/features/timetable";
import { isLunchBreak } from "@/features/timetable/utils/sort";
import { useTheme } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import { getTintAlpha, iconSize, radius, spacing } from "@/themes/tokens";
import Coffee from "lucide-react-native/icons/coffee";
import ForkKnife from "lucide-react-native/icons/fork-knife";
import MapPin from "lucide-react-native/icons/map-pin";
import { memo, useMemo } from "react";
import { StyleSheet, View } from "react-native";

const TIME_COL_WIDTH = 64;

interface DayViewCourseProps {
    course: Course | Course[];
}
interface DayViewBreakProps {
    breakItem: Break;
}

interface CourseCardItemProps {
    course: Course;
    isMulti: boolean;
    slotHeight: number;
    colors: any;
}

function CourseCardItem({
    course,
    isMulti,
    slotHeight,
    colors,
}: CourseCardItemProps) {
    const { isDark } = useTheme();
    const tint = getTintAlpha(isDark);
    const isCancelled = Boolean(course.states?.cancelled);
    const isDispensed = Boolean(course.states?.dispensed);
    const isInactive = isCancelled || isDispensed;
    const isEdited = Boolean(course.states?.edited) && !isInactive;

    return (
        <View
            style={{
                flex: 1,
                minHeight: Math.max(slotHeight, 64),
                backgroundColor: isInactive
                    ? colors.surface.muted
                    : colors.surface.default,
                borderRadius: radius.card,
                overflow: "hidden",
            }}
        >
            <View
                style={{
                    flex: 1,
                    justifyContent: "space-between",
                    paddingHorizontal: isMulti ? spacing.smMd : spacing.md,
                    paddingVertical: isMulti ? spacing.sm : spacing.smMd,
                    backgroundColor: isInactive
                        ? colors.surface.muted
                        : withAlpha(course.color, tint.band),
                    opacity: isInactive ? 0.35 : 1,
                }}
            >
                <View
                    style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: spacing.sm,
                    }}
                >
                    <SubjectTitle
                        color={isInactive ? colors.text.secondary : course.color}
                        size={isMulti ? "sm" : "md"}
                        lineThrough={isCancelled}
                        style={{ flex: 1 }}
                    >
                        {course.libelle}
                    </SubjectTitle>
                    {isEdited && (
                        <Pill variant="solid" tone={colors.brand.primary} size="xs">
                            <Text
                                preset="label.sm"
                                emphasized
                                color={colors.text.onBrand}
                            >
                                Modifié
                            </Text>
                        </Pill>
                    )}
                    {!isMulti && (
                        <Pill
                            variant="neutral"
                            size="xs"
                            style={{ backgroundColor: colors.surface.default }}
                        >
                            <Text
                                preset="label.md"
                                emphasized
                                color={colors.text.secondary}
                            >
                                {course.schedules.duration.text.replace(":", "h")}
                            </Text>
                        </Pill>
                    )}
                </View>
                <View
                    style={{
                        flexDirection: isMulti ? "column" : "row",
                        alignItems: isMulti ? "flex-start" : "center",
                        gap: isMulti ? spacing.xs : spacing.smMd,
                    }}
                >
                    {course.teacher ? (
                        <View
                            style={{
                                flexDirection: "row",
                                alignItems: "center",
                                gap: spacing.xs,
                                flexShrink: 1,
                            }}
                        >
                            <Person
                                fill={colors.text.secondary}
                                size={isMulti ? iconSize.xs : iconSize.sm}
                            />
                            <Text
                                preset="body.sm"
                                color={colors.text.secondary}
                                oneLine
                            >
                                {course.teacher}
                            </Text>
                        </View>
                    ) : null}
                    {course.room ? (
                        <View
                            style={{
                                flexDirection: "row",
                                alignItems: "center",
                                gap: spacing.xs,
                                flexShrink: 1,
                            }}
                        >
                            <MapPin
                                strokeWidth={2}
                                stroke={colors.text.secondary}
                                size={isMulti ? iconSize.xs : iconSize.sm}
                            />
                            <Text
                                preset="body.sm"
                                color={colors.text.secondary}
                                oneLine
                            >
                                {course.room}
                            </Text>
                        </View>
                    ) : null}
                </View>
            </View>
            {isInactive && (
                <View
                    pointerEvents="none"
                    style={[
                        StyleSheet.absoluteFill,
                        {
                            alignItems: "center",
                            justifyContent: "center",
                        },
                    ]}
                >
                    <Pill
                        variant="solid"
                        tone={
                            isCancelled
                                ? colors.state.warning
                                : colors.text.secondary
                        }
                        size="md"
                        style={{
                            paddingHorizontal: spacing.mdLg,
                            paddingVertical: spacing.xs,
                            transform: [{ rotate: "-7deg" }],
                        }}
                    >
                        <Text
                            preset="label.lg"
                            emphasized
                            uppercase
                            color={colors.text.onBrand}
                        >
                            {isCancelled ? "Annulé" : "Dispensé"}
                        </Text>
                    </Pill>
                </View>
            )}
        </View>
    );
}

function DayViewCourseComponent({ course }: DayViewCourseProps) {
    const { colors } = useTheme();
    const coursesList = useMemo(() => {
        return Array.isArray(course) ? course : course ? [course] : [];
    }, [course]);

    if (coursesList.length === 0) return null;

    const startTime = coursesList.reduce(
        (min, c) => (c.schedules.start.time < min ? c.schedules.start.time : min),
        coursesList[0].schedules.start.time
    );
    const endTime = coursesList.reduce(
        (max, c) => (c.schedules.end.time > max ? c.schedules.end.time : max),
        coursesList[0].schedules.end.time
    );
    const slotHeight = Math.max(...coursesList.map((c) => c.dayView.height));
    const isMulti = coursesList.length > 1;

    return (
        <View
            style={{
                flexDirection: "row",
                alignItems: "stretch",
            }}
        >
            <View
                style={{
                    width: TIME_COL_WIDTH,
                    justifyContent: "space-between",
                }}
            >
                <Text preset="title.sm">{startTime}</Text>
                <Text preset="body.sm" color={colors.text.secondary}>
                    {endTime}
                </Text>
            </View>
            <View
                style={{
                    flex: 1,
                    flexDirection: "row",
                    gap: spacing.sm,
                }}
            >
                {coursesList.map((item) => (
                    <CourseCardItem
                        key={item.id}
                        course={item}
                        isMulti={isMulti}
                        slotHeight={slotHeight}
                        colors={colors}
                    />
                ))}
            </View>
        </View>
    );
}
function DayViewBreakComponent({ breakItem }: DayViewBreakProps) {
    const { colors } = useTheme();
    const lunchBreak = isLunchBreak(breakItem);
    return (
        <View
            style={{
                flexDirection: "row",
                backgroundColor: colors.surface.default,
                marginLeft: TIME_COL_WIDTH,
                borderRadius: radius.card,
                borderColor: colors.border.subtle,
                borderWidth: 1,
                minHeight: breakItem?.dayView?.height || undefined,
                padding: spacing.smMd,
                justifyContent: "space-between",
                alignItems: "center",
            }}
        >
            <View
                style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: spacing.sm,
                }}
            >
                <View
                    style={{
                        backgroundColor: colors.surface.raised,
                        aspectRatio: 1,
                        height: 36,
                        borderRadius: radius.sm,
                        alignItems: "center",
                        justifyContent: "center",
                    }}
                >
                    {lunchBreak ? (
                        <ForkKnife size={iconSize.md} stroke={colors.text.primary} />
                    ) : (
                        <Coffee size={iconSize.md} stroke={colors.text.primary} />
                    )}
                </View>
                <View style={{ gap: spacing.xxs }}>
                    <Text preset="title.sm" emphasized>
                        {lunchBreak ? "Pause méridienne" : "Pause"}
                    </Text>
                    <Text preset="body.sm" color={colors.text.secondary}>
                        {`${breakItem.schedules.start.time} - ${breakItem.schedules.end.time}`}
                    </Text>
                </View>
            </View>
            <Pill variant="solid" tone={colors.brand.primary} size="sm">
                <Text preset="label.md" emphasized color={colors.text.onBrand}>
                    {breakItem.schedules.duration.text.replace(":", "h")}
                </Text>
            </Pill>
        </View>
    );
}

export const DayViewCourse = memo(DayViewCourseComponent);
export const DayViewBreak = memo(DayViewBreakComponent);
