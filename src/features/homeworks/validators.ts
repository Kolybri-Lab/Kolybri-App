import { CorruptedDataError } from "@/services/errorNormalizer";
import { ISO_DATE_REGEX, isPlainObject } from "@/utils/mmkvStorage";
import type {
    ApiHomeworksDetailsResponse,
    ApiHomeworksOverviewResponse,
    Homework,
    ResolvedHomeworks,
} from "./types";

export function validateApiHomeworksOverview(
    data: unknown
): asserts data is ApiHomeworksOverviewResponse {
    if (!isPlainObject(data)) {
        throw new CorruptedDataError("homeworks_overview_not_object", {
            feature: "homeworks",
        });
    }

    for (const [dateKey, list] of Object.entries(data)) {
        if (!ISO_DATE_REGEX.test(dateKey)) {
            throw new CorruptedDataError(`homeworks_invalid_date_key:${dateKey}`, {
                feature: "homeworks",
            });
        }
        if (!Array.isArray(list)) {
            throw new CorruptedDataError(`homeworks_day_not_array:${dateKey}`, {
                feature: "homeworks",
            });
        }
    }
}

export function validateApiHomeworksDetails(
    data: unknown
): asserts data is ApiHomeworksDetailsResponse {
    if (!isPlainObject(data) || !Array.isArray(data.matieres)) {
        throw new CorruptedDataError("homeworks_details_invalid_matieres", {
            feature: "homeworks",
        });
    }
}

function isValidHomeworkItem(item: unknown): item is Homework {
    if (!isPlainObject(item)) return false;
    return (
        typeof item.id === "number" &&
        typeof item.date === "string" &&
        isPlainObject(item.discipline) &&
        typeof item.discipline.name === "string" &&
        (item.isDone === "done" || item.isDone === "todo") &&
        isPlainObject(item.homeworksContent)
    );
}

export function isValidResolvedHomeworks(
    data: unknown
): data is ResolvedHomeworks {
    if (!isPlainObject(data)) return false;

    if (
        data.formatedDates !== undefined &&
        !isPlainObject(data.formatedDates)
    ) {
        return false;
    }

    for (const [key, value] of Object.entries(data)) {
        if (key === "formatedDates") continue;
        if (!ISO_DATE_REGEX.test(key)) return false;
        if (!Array.isArray(value) || !value.every(isValidHomeworkItem)) {
            return false;
        }
    }

    return true;
}

export function isHomeworksEmpty(data: ResolvedHomeworks): boolean {
    for (const [key, value] of Object.entries(data)) {
        if (key === "formatedDates") continue;
        if (Array.isArray(value) && value.length > 0) {
            return false;
        }
    }
    return true;
}
