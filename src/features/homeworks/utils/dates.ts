import type {
    ApiHomeworkSummary,
    FormattedDate,
    ShortDateParts,
} from "@/features/homeworks/types";
import { formatFrenchDate } from "@/utils/date";
import dayjs from "dayjs";

export function extractDates(
    homeworks: Record<string, ApiHomeworkSummary[]>
): Record<string, FormattedDate> {
    const evaluationsDates: string[] = [];
    for (const [date, value] of Object.entries(homeworks)) {
        for (const item of value) {
            if (item.interrogation) evaluationsDates.push(date);
        }
    }

    const countMap = new Map<string, number>();
    for (const date of evaluationsDates) {
        countMap.set(date, (countMap.get(date) ?? 0) + 1);
    }

    const sortedDates = Object.keys(homeworks).sort((a, b) => a.localeCompare(b));

    return Object.fromEntries(
        sortedDates.map((date) => {
            const frenchDate = formatFrenchDate(date);
            const contractedDate: [string, string] = [
                frenchDate.charAt(0).toLowerCase() + frenchDate.slice(1, 3),
                frenchDate.split(" ")[1] ?? "",
            ];
            return [
                date,
                {
                    long: frenchDate,
                    contracted: contractedDate,
                    isEvaluation: evaluationsDates.includes(date),
                    totalEvaluations: countMap.get(date),
                    allTasksCompleted: false,
                },
            ];
        })
    );
}

export function getShortDateParts(isoDate: string): ShortDateParts {
    const frenchDate = formatFrenchDate(isoDate);
    const parts = frenchDate.split(" ");
    const dayShort = (parts[0] ?? "").slice(0, 3).toUpperCase();
    const dayNum = parts[1] ?? "";
    return {
        long: frenchDate,
        dayShort,
        dayNum,
    };
}

export function extractPastDates(todayIso: string, daysBack = 14): string[] {
    const result: string[] = [];
    const base = dayjs(todayIso || dayjs().format("YYYY-MM-DD"));
    for (let i = 1; i <= daysBack; i++) {
        result.push(base.subtract(i, "day").format("YYYY-MM-DD"));
    }
    return result;
}
