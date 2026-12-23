import type {
    ApiHomeworksOverviewResponse,
    ApiHomeworkSummary,
} from "@/features/homeworks/types";
import type { ApiMessage } from "@/features/messaging/types";
import type { ApiTimetableEntry } from "@/features/timetable/types";

const MAX_STORED_MESSAGE_IDS = 300;

export type SnapshotGrade = {
    id?: number | null;
    codePeriode?: string;
    codeMatiere?: string;
    date?: string;
    devoir?: string;
    valeur?: string | number | null;
    noteSur?: string | number | null;
    coef?: string | number | null;
    nonSignificatif?: boolean;
};

export function getGradeKey(grade: SnapshotGrade): string {
    if (grade.id != null) return String(grade.id);
    return `${grade.codePeriode ?? ""}|${grade.codeMatiere ?? ""}|${grade.date ?? ""}|${grade.devoir ?? ""}`;
}

export function getGradeSignature(grade: SnapshotGrade): string {
    return `${grade.valeur ?? ""}|${grade.noteSur ?? ""}|${grade.coef ?? ""}|${Boolean(grade.nonSignificatif)}|${grade.devoir ?? ""}`;
}

export function buildGradesSnapshot(
    notes: SnapshotGrade[]
): Record<string, string> {
    const map: Record<string, string> = {};
    for (const note of notes) {
        map[getGradeKey(note)] = getGradeSignature(note);
    }
    return map;
}

export function buildMessagesSnapshot(
    messages: Pick<ApiMessage, "id">[],
    previousIds: number[] = []
): number[] {
    const seen = new Set<number>();
    const merged: number[] = [];

    for (const msg of messages) {
        if (typeof msg.id === "number" && !seen.has(msg.id)) {
            seen.add(msg.id);
            merged.push(msg.id);
        }
    }
    for (const id of previousIds) {
        if (merged.length >= MAX_STORED_MESSAGE_IDS) break;
        if (typeof id === "number" && !seen.has(id)) {
            seen.add(id);
            merged.push(id);
        }
    }
    return merged;
}

export function getHomeworkSignature(
    date: string,
    hw: ApiHomeworkSummary
): string {
    // Intentionally excludes `effectue` so checking off a homework does not trigger a notification
    return `${date}|${hw.codeMatiere ?? ""}|${Boolean(hw.aFaire)}|${Boolean(hw.interrogation)}|${Boolean(hw.documentsAFaire)}|${Boolean(hw.rendreEnLigne)}`;
}

export function buildHomeworksSnapshot(
    overview: ApiHomeworksOverviewResponse
): Record<string, string> {
    const map: Record<string, string> = {};
    for (const [date, list] of Object.entries(overview || {})) {
        if (!Array.isArray(list)) continue;
        for (const hw of list) {
            if (hw?.idDevoir == null) continue;
            map[String(hw.idDevoir)] = getHomeworkSignature(date, hw);
        }
    }
    return map;
}

export function getTimetableSignature(entry: ApiTimetableEntry): string {
    return `${entry.start_date ?? ""}|${entry.end_date ?? ""}|${Boolean(entry.isAnnule)}|${Boolean(entry.isModifie)}|${(entry.salle ?? "").trim()}`;
}

export function buildTimetableSnapshot(
    entries: ApiTimetableEntry[]
): Record<string, string> {
    const map: Record<string, string> = {};
    for (const entry of entries) {
        if (!entry || entry.id <= 0 || entry.typeCours === "CONGE") continue;
        map[String(entry.id)] = getTimetableSignature(entry);
    }
    return map;
}
