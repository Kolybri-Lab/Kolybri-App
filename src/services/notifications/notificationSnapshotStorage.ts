import type { ApiGrade } from "@/features/grades/types";
import type {
    ApiHomeworksOverviewResponse,
    ApiHomeworkSummary,
} from "@/features/homeworks/types";
import type { ApiMessage } from "@/features/messaging/types";
import type { ApiTimetableEntry } from "@/features/timetable/types";
import type { NotificationDomain } from "@/hooks/useNotificationStore";
import { createMMKV } from "react-native-mmkv";

const MAX_STORED_MESSAGE_IDS = 300;

export interface NotificationSnapshotMap {
    /** Map of gradeKey -> compact signature to detect both added and modified grades */
    grades: Record<string, string>;
    /** Numeric IDs of already-known received messages */
    messages: number[];
    /** Map of idDevoir -> compact signature to detect both new and modified homeworks */
    homeworks: Record<string, string>;
    /** Map of courseId -> compact signature to detect cancellations, room or time changes */
    timetable: Record<string, string>;
}

const SNAPSHOT_KEYS: Record<NotificationDomain, string> = {
    grades: "snapshot:grades",
    messages: "snapshot:messages",
    homeworks: "snapshot:homeworks",
    timetable: "snapshot:timetable",
};

const SESSION_EXPIRED_NOTIFIED_KEY = "meta:sessionExpiredNotified";
const DIRTY_DOMAINS_KEY = "meta:dirtyDomains";

const snapshotStorage = createMMKV({ id: "notification-snapshots" });

export function getDomainSnapshot<K extends NotificationDomain>(
    domain: K
): NotificationSnapshotMap[K] | null {
    try {
        const raw = snapshotStorage.getString(SNAPSHOT_KEYS[domain]);
        if (!raw) return null;
        return JSON.parse(raw) as NotificationSnapshotMap[K];
    } catch {
        return null;
    }
}

export function setDomainSnapshot<K extends NotificationDomain>(
    domain: K,
    value: NotificationSnapshotMap[K]
): void {
    try {
        snapshotStorage.set(SNAPSHOT_KEYS[domain], JSON.stringify(value));
    } catch (err) {
        console.warn(`Failed to save notification snapshot for ${domain}:`, err);
    }
}

export function clearDomainSnapshot(domain: NotificationDomain): void {
    snapshotStorage.remove(SNAPSHOT_KEYS[domain]);
}

export function isSessionExpiredNotified(): boolean {
    return snapshotStorage.getBoolean(SESSION_EXPIRED_NOTIFIED_KEY) ?? false;
}

export function setSessionExpiredNotified(notified: boolean): void {
    snapshotStorage.set(SESSION_EXPIRED_NOTIFIED_KEY, notified);
}

export function getDirtyDomains(): NotificationDomain[] {
    try {
        const raw = snapshotStorage.getString(DIRTY_DOMAINS_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? (parsed as NotificationDomain[]) : [];
    } catch {
        return [];
    }
}

export function markDomainDirty(domain: NotificationDomain): void {
    const current = new Set<NotificationDomain>(getDirtyDomains());
    current.add(domain);
    snapshotStorage.set(DIRTY_DOMAINS_KEY, JSON.stringify([...current]));
}

export function consumeDirtyDomains(): NotificationDomain[] {
    const domains = getDirtyDomains();
    if (domains.length > 0) {
        snapshotStorage.remove(DIRTY_DOMAINS_KEY);
    }
    return domains;
}

export function clearDirtyDomains(): void {
    snapshotStorage.remove(DIRTY_DOMAINS_KEY);
}

export function clearAllSnapshots(): void {
    (Object.keys(SNAPSHOT_KEYS) as NotificationDomain[]).forEach((domain) => {
        snapshotStorage.remove(SNAPSHOT_KEYS[domain]);
    });
    snapshotStorage.remove(SESSION_EXPIRED_NOTIFIED_KEY);
    snapshotStorage.remove(DIRTY_DOMAINS_KEY);
}

// --- Pure snapshot builders (shared by background sync & foreground TanStack Query bridge) ---

export function getGradeKey(grade: ApiGrade): string {
    if (grade.id != null) return String(grade.id);
    return `${grade.codePeriode}|${grade.codeMatiere}|${grade.date}|${grade.devoir}`;
}

export function getGradeSignature(grade: ApiGrade): string {
    return `${grade.valeur ?? ""}|${grade.noteSur ?? ""}|${grade.coef ?? ""}|${Boolean(grade.nonSignificatif)}|${grade.devoir ?? ""}`;
}

export function buildGradesSnapshot(
    notes: ApiGrade[]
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
