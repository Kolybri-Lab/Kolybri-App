import type {
    FormattedDate,
    Homework,
    HomeworkDiscipline,
    HomeworkDocument,
    RawHomeworkDocument,
    ResolvedHomeworks,
} from "@/features/homeworks/types";
import { formatDate, formatFrenchDate } from "@/utils/date";
import base64Handler from "@/utils/handleBase64";

function hashStringFnv1a(input: string): string {
    let hash = 0x811c9dc5;
    for (let i = 0; i < input.length; i++) {
        hash ^= input.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0).toString(16).padStart(8, "0");
}

export const DEFAULT_EMPTY_SESSION_BASE64 =
    "PHA+Vm91cyBuJ2F2ZXogcGFzIGRlIGNvbnRlbnUgZGUgc8OpYW5jZTwvcD4=";

const EMPTY_SESSION_MARKER = "Vous n'avez pas de contenu de séance";

function decodeBase64Content(raw: string | null | undefined): string {
    if (typeof raw !== "string" || raw.trim() === "") return "";
    if (raw.trim() === DEFAULT_EMPTY_SESSION_BASE64) return "";
    return base64Handler.decode(raw);
}

export function extractPlainText(
    rawContent: string | null | undefined,
    isCustom = false
): string {
    if (!rawContent) return "";

    let text = rawContent;
    if (!isCustom) {
        text = decodeBase64Content(rawContent);
    }

    return text
        .replace(/<br\s*\/?>/gi, " ")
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
        renderHtml = decodeBase64Content(rawContent);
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
    const renderHtml = decodeBase64Content(rawContent);

    return {
        ...homework,
        decodedHTMLCourseContent: decodeBase64Content(homework.courseContent),
        decodedHTMLHomework: renderHtml,
        homeworksContent: {
            ...homework.homeworksContent,
            renderHtml,
        },
    };
}

export function hasRealCourseContent(homework: Homework): boolean {
    if (homework.isCustom) return false;
    const html =
        homework.decodedHTMLCourseContent ||
        decodeBase64Content(homework.courseContent);
    const plain = extractPlainText(html, true);
    return plain.length > 0 && !plain.includes(EMPTY_SESSION_MARKER);
}

export function normalizeHomeworkDocument(
    doc: RawHomeworkDocument
): HomeworkDocument {
    return {
        fileId: doc.fileId ?? doc.id ?? "",
        fileName: doc.fileName ?? doc.libelle ?? doc.nom ?? "Document",
        fileType: doc.fileType ?? doc.type ?? "FICHIER_CDT",
        taille: doc.taille,
    };
}

export function hashToNumberInRange(min: number, max: number, hash: string): number {
    const hashInt = parseInt(String(hash).substring(0, 8), 16);
    return min + (hashInt % (max - min + 1));
}

export interface BuildCustomHomeworkParams {
    existingId?: number;
    existingIsDone?: "done" | "todo";
    discipline: HomeworkDiscipline;
    date: string;
    content: string;
    isEvaluation: boolean;
}

export function buildCustomHomework({
    existingId,
    existingIsDone,
    discipline,
    date,
    content,
    isEvaluation,
}: BuildCustomHomeworkParams): Homework {
    const trimmed = content.trim();
    const hashKey = hashStringFnv1a(
        JSON.stringify({
            disciplineCode: discipline.code ?? discipline.name,
            date,
            content: trimmed,
            isEvaluation: Boolean(isEvaluation),
        })
    );
    const id = existingId ?? hashToNumberInRange(14000, 19998, hashKey);

    return createHomework({
        id,
        date,
        isCustom: true,
        isEvaluation: Boolean(isEvaluation),
        isDone: existingIsDone ?? "todo",
        discipline: {
            name: discipline.name,
            code: discipline.code,
            teacher: "Ajouté manuellement",
            color: discipline.color,
        },
        homeworksContent: {
            content: trimmed,
            joinedDocuments: [],
        },
        customHomeworkMd5Key: hashKey,
    });
}

export function sortHomeworks(list: Homework[]): Homework[] {
    const priority = (hw: Homework) =>
        (hw.isDone === "done" ? 4 : 0) +
        (hw.isEvaluation ? 0 : 2) +
        (hw.isCustom ? 1 : 0);
    return [...list].sort((a, b) => priority(a) - priority(b));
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
        plainText: homework.plainText || homework.homeworksContent?.content || "",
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
        const totalEvaluations = dayHomeworks.filter((h) => h.isEvaluation).length;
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
