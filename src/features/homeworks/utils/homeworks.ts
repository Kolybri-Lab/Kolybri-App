import type { FormattedDate, Homework, ResolvedHomeworks } from "@/features/homeworks/types";
import { formatDate, formatFrenchDate } from "@/utils/date";
import base64Handler from "@/utils/handleBase64";

/**
 * Extrait le texte brut dépouillé de toute balise HTML, image, style et retour à la ligne
 */
export function extractPlainText(
    rawContent: string | null | undefined,
    isCustom = false
): string {
    if (!rawContent) return "";

    let text = rawContent;
    if (!isCustom) {
        try {
            text = base64Handler.decode(rawContent);
        } catch {
            text = rawContent;
        }
    }

    return text
        .replace(/<br\s*[\/]?>/gi, " ")
        .replace(/<\/(p|div|li|h[1-6])>/gi, " ")
        .replace(/<[^>]*>/g, "")
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/gi, "&")
        .replace(/&quot;/gi, '"')
        .replace(/&#39;/gi, "'")
        .replace(/&apos;/gi, "'")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&[a-z0-9#]+;/gi, "")
        .replace(/\s+/g, " ")
        .trim();
}

export function createHomework(raw: any): Homework {
    let isDone: "done" | "todo" = "todo";
    if (raw.isDone === true || raw.isDone === "done") {
        isDone = "done";
    }

    const rawContent = raw.homeworksContent?.content;
    let renderHtml = "";
    if (raw.isCustom) {
        renderHtml = rawContent || "";
    } else if (rawContent?.trim()) {
        try {
            renderHtml = base64Handler.decode(rawContent);
        } catch {
            renderHtml = rawContent;
        }
    }

    const plainText = extractPlainText(rawContent, raw.isCustom);

    return {
        courseContent: raw.courseContent ?? null,
        discipline: raw.discipline,
        givenOn: raw.givenOn || formatDate(new Date(), "ed"),
        homeworksContent: {
            ...raw.homeworksContent,
            renderHtml,
        },
        plainText,
        id: raw.id ?? null,
        isDone,
        loadingState: raw.loadingState || "idle",
        isEvaluation: Boolean(raw.isEvaluation),
        returnOnline: raw.returnOnline ?? null,
        student: raw.student ?? null,
        customHomeworkMd5Key: raw.customHomeworkMd5Key ?? null,
        isCustom: raw.isCustom ?? false,
        date: raw.date,
        decodedHTMLCourseContent: "",
        decodedHTMLHomework: renderHtml,
    };
}

export function decodeHomeworkContent(homework: Homework): Homework {
    const rawContent = homework.homeworksContent?.content;
    const renderHtml = rawContent?.trim()
        ? base64Handler.decode(rawContent)
        : "";

    return {
        ...homework,
        decodedHTMLCourseContent: homework.courseContent?.trim()
            ? base64Handler.decode(homework.courseContent)
            : "",
        decodedHTMLHomework: renderHtml,
        homeworksContent: {
            ...homework.homeworksContent,
            renderHtml,
        },
    };
}

export function serializeHomework(homework: Homework): Homework {
    if (!homework.isCustom) return homework;
    return {
        ...homework,
        homeworksContent: {
            content: homework.homeworksContent.content,
            renderHtml:
                homework.homeworksContent?.renderHtml ||
                homework.homeworksContent?.content ||
                "",
            joinedDocuments: [],
        },
        plainText:
            homework.plainText || homework.homeworksContent?.content || "",
    };
}

export const assignUnit = (size: number = 0): string => {
    const absNombre = Math.abs(size);
    if (absNombre >= 1000000) {
        return (size / 1000000).toFixed(2).replace(/\.?0+$/, "") + " Mo";
    } else if (absNombre >= 1000) {
        return (size / 1000).toFixed(2).replace(/\.?0+$/, "") + " ko";
    } else {
        return size.toString();
    }
};

export function injectHomeworksIntoModel(
    model: Partial<ResolvedHomeworks> & Record<string, any> = {},
    homeworksList: Homework[] = [],
    minDate?: string
): ResolvedHomeworks {
    const next: Record<string, any> = {};
    const existingIds = new Set<number>();

    // Conserver uniquement les dates non expirées du modèle de base
    for (const [key, value] of Object.entries(model)) {
        if (key === "formatedDates" || !Array.isArray(value)) continue;
        if (minDate && key < minDate) continue;

        next[key] = value;
        for (const hw of value) {
            if (hw?.id != null) existingIds.add(hw.id);
        }
    }

    // Injecter les devoirs customs valides (non expirés et non dupliqués)
    for (const homework of homeworksList) {
        const { date } = homework;
        if (!date || (minDate && date < minDate)) continue;
        if (homework.id != null && existingIds.has(homework.id)) continue;
        if (homework.id != null) existingIds.add(homework.id);

        const existing = (next[date] as Homework[] | undefined) ?? [];
        next[date] = [...existing, homework];
    }

    // Recalculer et trier chronologiquement formatedDates pour toutes les dates
    const existingFormattedDates = (model.formatedDates ?? {}) as Record<
        string,
        FormattedDate
    >;
    const sortedDates = Object.keys(next).sort((a, b) => a.localeCompare(b));
    const formatedDates: Record<string, FormattedDate> = {};

    for (const date of sortedDates) {
        const dayHomeworks = next[date] as Homework[];
        const totalEvaluations = dayHomeworks.filter(
            (h) => h.isEvaluation
        ).length;
        const allTasksCompleted =
            dayHomeworks.length > 0 &&
            dayHomeworks.every((h) => h.isDone === "done");

        const long = existingFormattedDates[date]?.long ?? formatFrenchDate(date);
        formatedDates[date] = {
            allTasksCompleted,
            isEvaluation: totalEvaluations > 0,
            totalEvaluations,
            long,
            contracted: existingFormattedDates[date]?.contracted ?? [
                long.charAt(0).toLowerCase() + long.slice(1, 3),
                long.split(" ")[1] ?? "",
            ],
        };
    }

    next.formatedDates = formatedDates;
    return next as ResolvedHomeworks;
}
