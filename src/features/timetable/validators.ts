import { CorruptedDataError } from "@/services/errorNormalizer";
import { isPlainObject } from "@/storage/validation";
import type { ApiTimetableEntry, Course, Day, Week } from "./types";

const ED_DATETIME_REGEX = /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/;

export function validateApiTimetable(
    data: unknown
): asserts data is ApiTimetableEntry[] {
    if (!Array.isArray(data)) {
        throw new CorruptedDataError("timetable_root_not_array", {
            feature: "timetable",
        });
    }

    for (const entry of data) {
        if (!isPlainObject(entry)) {
            throw new CorruptedDataError("timetable_entry_not_object", {
                feature: "timetable",
            });
        }
        if (
            typeof entry.start_date !== "string" ||
            !ED_DATETIME_REGEX.test(entry.start_date) ||
            typeof entry.end_date !== "string" ||
            !ED_DATETIME_REGEX.test(entry.end_date)
        ) {
            throw new CorruptedDataError("timetable_entry_invalid_dates", {
                feature: "timetable",
            });
        }
    }
}

function isValidCourse(course: unknown): course is Course {
    if (!isPlainObject(course)) return false;
    return (
        typeof course.id === "number" &&
        typeof course.libelle === "string" &&
        isPlainObject(course.schedules) &&
        isPlainObject(course.schedules.start) &&
        typeof course.schedules.start.time === "string" &&
        isPlainObject(course.schedules.end) &&
        typeof course.schedules.end.time === "string" &&
        isPlainObject(course.schedules.duration) &&
        typeof course.schedules.duration.text === "string" &&
        isPlainObject(course.dayView) &&
        typeof course.dayView.height === "number"
    );
}

function isValidDay(day: unknown): day is Day {
    if (!isPlainObject(day)) return false;
    return (
        typeof day.date === "string" &&
        typeof day.fullDate === "string" &&
        Array.isArray(day.courses) &&
        day.courses.every(isValidCourse) &&
        Array.isArray(day.breaks)
    );
}

function isValidWeek(week: unknown): week is Week {
    if (!isPlainObject(week)) return false;
    return (
        isPlainObject(week.from) &&
        typeof week.from.date === "string" &&
        isPlainObject(week.to) &&
        typeof week.to.date === "string" &&
        Array.isArray(week.days) &&
        week.days.every(isValidDay)
    );
}

export function isValidResolvedWeeks(data: unknown): data is Week[] {
    if (!Array.isArray(data) || data.length === 0) return false;
    return data.every(isValidWeek);
}

export function isTimetableEmpty(weeks: Week[]): boolean {
    return weeks.every((w) => w.days.every((d) => d.courses.length === 0));
}
