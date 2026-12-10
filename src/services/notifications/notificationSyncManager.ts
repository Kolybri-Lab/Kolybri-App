import type { ApiGrade } from "@/features/grades/types";
import type {
    ApiHomeworksOverviewResponse,
    ApiHomeworkSummary,
} from "@/features/homeworks/types";
import type { ApiMessage } from "@/features/messaging/types";
import type { ApiTimetableEntry } from "@/features/timetable/types";
import {
    useNotificationStore,
    type NotificationDomain,
} from "@/hooks/useNotificationStore";
import {
    forceRefreshTokenHeadless,
    restoreSessionHeadless,
} from "@/services/login/tools/bootstrapAsync";
import {
    fetchGradesRaw,
    fetchHomeworksRaw,
    fetchMessagesRaw,
    fetchTimetableRaw,
} from "@/services/query/rawFetchers";
import dayjs from "dayjs";
import { sendLocalNotification } from "./notificationService";
import {
    getDomainSnapshot,
    isSessionExpiredNotified,
    markDomainDirty,
    setDomainSnapshot,
    setSessionExpiredNotified,
} from "./notificationSnapshotStorage";

const BACKGROUND_REQUEST_TIMEOUT_MS = 12000;
const MAX_STORED_MESSAGE_IDS = 300;

export interface NotificationSyncResult {
    status:
        | "skipped_disabled"
        | "no_credentials"
        | "auth_required"
        | "network_error"
        | "completed";
    notifiedDomains: NotificationDomain[];
    baselineDomains: NotificationDomain[];
    errors: Partial<Record<NotificationDomain, unknown>>;
}

export interface RunNotificationSyncOptions {
    source?: "background" | "manual" | "baseline";
    /** Allows Guest Mode test buttons to run even if the Settings master switch is off */
    ignoreEnabledFlag?: boolean;
    /** If true, only captures snapshots without emitting notifications */
    baselineOnly?: boolean;
}

// --- Snapshot builders (shared with foreground TanStack Query bridge in B4) ---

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

    // Keep newest fetched IDs first, then previous IDs up to cap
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

// --- Auth expiration helper ---

export async function notifySessionExpiredOnce(): Promise<boolean> {
    if (isSessionExpiredNotified()) {
        return false;
    }
    const id = await sendLocalNotification({
        title: "Reconnexion requise",
        body: "Votre session a expiré. Ouvrez Kolybri pour continuer à recevoir vos notifications.",
        data: { domain: "auth" },
    });
    if (id) {
        setSessionExpiredNotified(true);
        return true;
    }
    return false;
}

function isTokenExpiredError(error: any): boolean {
    return error?.code === 520 || error?.code === 525;
}

// --- Domain diffing & notification emitters ---

async function syncGrades(
    token: string,
    userId: string | number,
    baselineOnly: boolean
): Promise<"notified" | "baseline" | "unchanged"> {
    const raw = await fetchGradesRaw({
        token,
        userId,
        timeoutMs: BACKGROUND_REQUEST_TIMEOUT_MS,
        silent: true,
    });
    if (!raw) return "unchanged";

    const notes = raw.notes || [];
    const nextSnapshot = buildGradesSnapshot(notes);
    const prevSnapshot = getDomainSnapshot("grades");

    setDomainSnapshot("grades", nextSnapshot);

    if (!prevSnapshot || baselineOnly) {
        return "baseline";
    }

    const added: ApiGrade[] = [];
    const modified: ApiGrade[] = [];

    for (const note of notes) {
        const key = getGradeKey(note);
        const prevSig = prevSnapshot[key];
        if (prevSig === undefined) {
            added.push(note);
        } else if (prevSig !== nextSnapshot[key]) {
            modified.push(note);
        }
    }

    if (added.length === 0 && modified.length === 0) {
        return "unchanged";
    }

    markDomainDirty("grades");

    const formatGradeValue = (g: ApiGrade) =>
        g.valeur ? `${g.valeur}/${g.noteSur || "20"}` : "Non notée";

    if (added.length === 1 && modified.length === 0) {
        const g = added[0];
        await sendLocalNotification({
            title: `Nouvelle note en ${g.libelleMatiere || g.codeMatiere}`,
            body: `${g.devoir || "Évaluation"} : ${formatGradeValue(g)}`,
            data: { url: "kolybri://grades", domain: "grades" },
        });
    } else if (added.length === 0 && modified.length === 1) {
        const g = modified[0];
        await sendLocalNotification({
            title: `Note modifiée en ${g.libelleMatiere || g.codeMatiere}`,
            body: `${g.devoir || "Évaluation"} : ${formatGradeValue(g)}`,
            data: { url: "kolybri://grades", domain: "grades" },
        });
    } else {
        const allChanged = [...added, ...modified];
        const subjects = [
            ...new Set(
                allChanged.map((g) => g.libelleMatiere || g.codeMatiere).filter(Boolean)
            ),
        ].slice(0, 3);
        const title =
            added.length > 0 && modified.length === 0
                ? `${added.length} nouvelles notes`
                : added.length === 0
                  ? `${modified.length} notes modifiées`
                  : `${allChanged.length} notes mises à jour`;
        const body =
            subjects.length > 0
                ? `Matières : ${subjects.join(", ")}${allChanged.length > subjects.length ? "…" : ""}`
                : "Consultez vos notes sur Kolybri.";

        await sendLocalNotification({
            title,
            body,
            data: { url: "kolybri://grades", domain: "grades" },
        });
    }

    return "notified";
}

async function syncMessages(
    token: string,
    userId: string | number,
    baselineOnly: boolean
): Promise<"notified" | "baseline" | "unchanged"> {
    const raw = await fetchMessagesRaw({
        token,
        userId,
        page: 0,
        itemsPerPage: 20,
        typeOfRecovery: "received",
        binderId: 0,
        timeoutMs: BACKGROUND_REQUEST_TIMEOUT_MS,
        silent: true,
    });
    if (!raw) return "unchanged";

    const received = raw.messages?.received || [];
    const prevIds = getDomainSnapshot("messages");
    const nextIds = buildMessagesSnapshot(received, prevIds ?? []);

    setDomainSnapshot("messages", nextIds);

    if (!prevIds || baselineOnly) {
        return "baseline";
    }

    const knownIdSet = new Set(prevIds);
    const newUnreadMessages = received.filter(
        (m) => !knownIdSet.has(m.id) && !m.read
    );

    if (newUnreadMessages.length === 0) {
        return "unchanged";
    }

    markDomainDirty("messages");

    const unreadInPage = received.filter((m) => !m.read).length;
    const totalUnread = Math.max(
        raw.pagination?.messagesRecusNotReadCount ?? 0,
        unreadInPage,
        newUnreadMessages.length
    );
    const newCount = newUnreadMessages.length;

    const totalLabel =
        totalUnread > 1
            ? `${totalUnread} messages non lus`
            : "1 message non lu";
    const newLabel =
        newCount > 1 ? `${newCount} nouveaux` : "1 nouveau";

    await sendLocalNotification({
        title: "Messagerie",
        body: `${totalLabel} dont ${newLabel}`,
        data: { url: "kolybri://messaging", domain: "messages" },
    });

    return "notified";
}

async function syncHomeworks(
    token: string,
    userId: string | number,
    baselineOnly: boolean
): Promise<"notified" | "baseline" | "unchanged"> {
    const raw = await fetchHomeworksRaw({
        token,
        userId,
        timeoutMs: BACKGROUND_REQUEST_TIMEOUT_MS,
        silent: true,
    });
    if (!raw) return "unchanged";

    const nextSnapshot = buildHomeworksSnapshot(raw);
    const prevSnapshot = getDomainSnapshot("homeworks");

    setDomainSnapshot("homeworks", nextSnapshot);

    if (!prevSnapshot || baselineOnly) {
        return "baseline";
    }

    const added: Array<{ date: string; hw: ApiHomeworkSummary }> = [];
    const modified: Array<{ date: string; hw: ApiHomeworkSummary }> = [];

    for (const [date, list] of Object.entries(raw)) {
        if (!Array.isArray(list)) continue;
        for (const hw of list) {
            if (hw?.idDevoir == null) continue;
            const key = String(hw.idDevoir);
            const prevSig = prevSnapshot[key];
            if (prevSig === undefined) {
                added.push({ date, hw });
            } else if (prevSig !== nextSnapshot[key]) {
                modified.push({ date, hw });
            }
        }
    }

    if (added.length === 0 && modified.length === 0) {
        return "unchanged";
    }

    markDomainDirty("homeworks");

    const formatDateFr = (iso: string) => dayjs(iso).format("DD/MM");

    if (added.length === 1 && modified.length === 0) {
        const { date, hw } = added[0];
        await sendLocalNotification({
            title: `Nouveau devoir en ${hw.matiere || hw.codeMatiere}`,
            body: `${hw.interrogation ? "Évaluation" : "Travail à faire"} pour le ${formatDateFr(date)}`,
            data: { url: "kolybri://homeworks", domain: "homeworks" },
        });
    } else if (added.length === 0 && modified.length === 1) {
        const { date, hw } = modified[0];
        await sendLocalNotification({
            title: `Devoir modifié en ${hw.matiere || hw.codeMatiere}`,
            body: `Mis à jour pour le ${formatDateFr(date)}`,
            data: { url: "kolybri://homeworks", domain: "homeworks" },
        });
    } else {
        const total = added.length + modified.length;
        const body =
            added.length > 0 && modified.length === 0
                ? `${added.length} nouveaux devoirs ajoutés au cahier de texte.`
                : added.length === 0
                  ? `${modified.length} devoirs ont été modifiés.`
                  : `${total} devoirs ajoutés ou modifiés dans le cahier de texte.`;

        await sendLocalNotification({
            title: "Cahier de texte",
            body,
            data: { url: "kolybri://homeworks", domain: "homeworks" },
        });
    }

    return "notified";
}

async function syncTimetable(
    token: string,
    userId: string | number,
    baselineOnly: boolean
): Promise<"notified" | "baseline" | "unchanged"> {
    const dateDebut = dayjs().format("YYYY-MM-DD");
    const dateFin = dayjs().add(7, "day").format("YYYY-MM-DD");

    const rawEntries = await fetchTimetableRaw({
        token,
        userId,
        dateDebut,
        dateFin,
        avecTrous: false,
        timeoutMs: BACKGROUND_REQUEST_TIMEOUT_MS,
        silent: true,
    });
    if (!rawEntries) return "unchanged";

    const nextSnapshot = buildTimetableSnapshot(rawEntries);
    const prevSnapshot = getDomainSnapshot("timetable");

    setDomainSnapshot("timetable", nextSnapshot);

    if (!prevSnapshot || baselineOnly) {
        return "baseline";
    }

    const cancelled: ApiTimetableEntry[] = [];
    const modified: ApiTimetableEntry[] = [];

    for (const entry of rawEntries) {
        if (!entry || entry.id <= 0 || entry.typeCours === "CONGE") continue;
        const key = String(entry.id);
        const prevSig = prevSnapshot[key];

        // Only alert on state transitions of already-tracked courses
        // (avoids false positives when a future day rolls into the 7-day window)
        if (prevSig === undefined || prevSig === nextSnapshot[key]) {
            continue;
        }

        const prevParts = prevSig.split("|");
        const wasCancelled = prevParts[2] === "true";

        if (!wasCancelled && entry.isAnnule) {
            cancelled.push(entry);
        } else {
            modified.push(entry);
        }
    }

    if (cancelled.length === 0 && modified.length === 0) {
        return "unchanged";
    }

    markDomainDirty("timetable");

    const formatSlot = (startDate: string) =>
        dayjs(startDate).format("DD/MM à HH:mm");

    if (cancelled.length === 1 && modified.length === 0) {
        const c = cancelled[0];
        await sendLocalNotification({
            title: "Cours annulé",
            body: `Le cours de ${c.matiere || c.text} du ${formatSlot(c.start_date)} a été annulé.`,
            data: { url: "kolybri://timetable", domain: "timetable" },
        });
    } else if (cancelled.length === 0 && modified.length === 1) {
        const c = modified[0];
        const roomSuffix = c.salle?.trim() ? ` (salle ${c.salle.trim()})` : "";
        await sendLocalNotification({
            title: "Emploi du temps modifié",
            body: `${c.matiere || c.text} du ${formatSlot(c.start_date)}${roomSuffix}`,
            data: { url: "kolybri://timetable", domain: "timetable" },
        });
    } else {
        const parts: string[] = [];
        if (cancelled.length > 0) {
            parts.push(
                cancelled.length > 1
                    ? `${cancelled.length} cours annulés`
                    : "1 cours annulé"
            );
        }
        if (modified.length > 0) {
            parts.push(
                modified.length > 1
                    ? `${modified.length} cours modifiés`
                    : "1 cours modifié"
            );
        }
        await sendLocalNotification({
            title: "Emploi du temps mis à jour",
            body: parts.join(" et ") + " dans les 7 prochains jours.",
            data: { url: "kolybri://timetable", domain: "timetable" },
        });
    }

    return "notified";
}

// --- Main orchestrator ---

export async function runNotificationSync(
    options: RunNotificationSyncOptions = {}
): Promise<NotificationSyncResult> {
    const { ignoreEnabledFlag = false, baselineOnly = false } = options;
    const store = useNotificationStore.getState();

    if (!ignoreEnabledFlag && !store.enabled) {
        return {
            status: "skipped_disabled",
            notifiedDomains: [],
            baselineDomains: [],
            errors: {},
        };
    }

    let session = await restoreSessionHeadless({
        timeoutMs: BACKGROUND_REQUEST_TIMEOUT_MS,
    });

    if (session.status === "no_credentials") {
        return {
            status: "no_credentials",
            notifiedDomains: [],
            baselineDomains: [],
            errors: {},
        };
    }

    if (session.status === "auth_required") {
        if (!baselineOnly) {
            await notifySessionExpiredOnce();
        }
        return {
            status: "auth_required",
            notifiedDomains: [],
            baselineDomains: [],
            errors: {},
        };
    }

    if (session.status !== "ok" || !session.token || session.userId == null) {
        return {
            status: "network_error",
            notifiedDomains: [],
            baselineDomains: [],
            errors: {},
        };
    }

    setSessionExpiredNotified(false);

    const activeDomains: NotificationDomain[] = (
        ["grades", "messages", "homeworks", "timetable"] as NotificationDomain[]
    ).filter((domain) => store.domains[domain]);

    const runDomain = async (
        domain: NotificationDomain,
        token: string,
        userId: string | number
    ) => {
        switch (domain) {
            case "grades":
                return syncGrades(token, userId, baselineOnly);
            case "messages":
                return syncMessages(token, userId, baselineOnly);
            case "homeworks":
                return syncHomeworks(token, userId, baselineOnly);
            case "timetable":
                return syncTimetable(token, userId, baselineOnly);
        }
    };

    const executeBatch = async (token: string, userId: string | number) => {
        const settled = await Promise.allSettled(
            activeDomains.map((domain) => runDomain(domain, token, userId))
        );
        return activeDomains.map((domain, idx) => ({
            domain,
            result: settled[idx],
        }));
    };

    let outcomes = await executeBatch(session.token, session.userId);

    // If any call failed because the cached token expired on ED's side (520/525), refresh once and retry failed domains
    const expiredDomains = outcomes
        .filter(
            (o) =>
                o.result.status === "rejected" &&
                isTokenExpiredError(o.result.reason)
        )
        .map((o) => o.domain);

    if (expiredDomains.length > 0) {
        const refreshed = await forceRefreshTokenHeadless({
            timeoutMs: BACKGROUND_REQUEST_TIMEOUT_MS,
        });

        if (refreshed.status === "auth_required") {
            if (!baselineOnly) {
                await notifySessionExpiredOnce();
            }
            return {
                status: "auth_required",
                notifiedDomains: [],
                baselineDomains: [],
                errors: {},
            };
        }

        if (
            refreshed.status === "ok" &&
            refreshed.token &&
            refreshed.userId != null
        ) {
            const retried = await Promise.allSettled(
                expiredDomains.map((domain) =>
                    runDomain(domain, refreshed.token!, refreshed.userId!)
                )
            );
            const retriedMap = new Map(
                expiredDomains.map((domain, idx) => [domain, retried[idx]])
            );
            outcomes = outcomes.map((o) =>
                retriedMap.has(o.domain)
                    ? { domain: o.domain, result: retriedMap.get(o.domain)! }
                    : o
            );
        }
    }

    const notifiedDomains: NotificationDomain[] = [];
    const baselineDomains: NotificationDomain[] = [];
    const errors: Partial<Record<NotificationDomain, unknown>> = {};

    for (const { domain, result } of outcomes) {
        if (result.status === "fulfilled") {
            if (result.value === "notified") notifiedDomains.push(domain);
            if (result.value === "baseline") baselineDomains.push(domain);
        } else {
            errors[domain] = result.reason;
        }
    }

    store.setLastSyncAt(new Date().toISOString());

    return {
        status: "completed",
        notifiedDomains,
        baselineDomains,
        errors,
    };
}
