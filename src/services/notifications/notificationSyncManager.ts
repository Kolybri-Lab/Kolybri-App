import type { ApiGrade } from "@/features/grades/types";
import type { ApiHomeworkSummary } from "@/features/homeworks/types";
import type { ApiTimetableEntry } from "@/features/timetable/types";
import {
    useSettingsStore,
    type NotificationDomain,
} from "@/hooks/useSettingsStore";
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
import * as Notifications from "expo-notifications";
import {
    getNotificationPermissionStatus,
    sendLocalNotification,
    type LocalNotificationPayload,
} from "./notificationService";
import {
    buildGradesSnapshot,
    buildHomeworksSnapshot,
    buildMessagesSnapshot,
    buildTimetableSnapshot,
    getGradeKey,
} from "./notificationSnapshots";
import {
    getDomainSnapshot,
    isDebugNotifyEverySyncEnabled,
    isSessionExpiredNotified,
    markDomainDirty,
    setDomainSnapshot,
    setLastSyncDebugInfo,
    setSessionExpiredNotified,
    type NotificationSnapshotMap,
} from "./notificationSnapshotStorage";

const BACKGROUND_REQUEST_TIMEOUT_MS = 12000;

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
    ignoreEnabledFlag?: boolean;
    baselineOnly?: boolean;
}

type DomainSyncOutcome = "notified" | "baseline" | "unchanged";

interface DomainSyncContext {
    token: string;
    userId: string | number;
    baselineOnly: boolean;
}

async function runDomainPipeline<K extends NotificationDomain, TRaw>(
    domain: K,
    ctx: DomainSyncContext,
    spec: {
        fetchRaw: (ctx: DomainSyncContext) => Promise<TRaw | null>;
        buildSnapshot: (
            raw: TRaw,
            prev: NotificationSnapshotMap[K] | null
        ) => NotificationSnapshotMap[K];
        buildNotification: (
            raw: TRaw,
            prev: NotificationSnapshotMap[K],
            next: NotificationSnapshotMap[K]
        ) => LocalNotificationPayload | null;
    }
): Promise<DomainSyncOutcome> {
    const raw = await spec.fetchRaw(ctx);
    if (!raw) return "unchanged";

    const prevSnapshot = getDomainSnapshot(domain);
    const nextSnapshot = spec.buildSnapshot(raw, prevSnapshot);
    setDomainSnapshot(domain, nextSnapshot);

    if (!prevSnapshot || ctx.baselineOnly) {
        return "baseline";
    }

    const notification = spec.buildNotification(raw, prevSnapshot, nextSnapshot);
    if (!notification) {
        return "unchanged";
    }

    markDomainDirty(domain);
    await sendLocalNotification(notification);
    return "notified";
}

const DOMAIN_SYNC_HANDLERS: Record<
    NotificationDomain,
    (ctx: DomainSyncContext) => Promise<DomainSyncOutcome>
> = {
    grades: (ctx) =>
        runDomainPipeline("grades", ctx, {
            fetchRaw: ({ token, userId }) =>
                fetchGradesRaw({
                    token,
                    userId,
                    timeoutMs: BACKGROUND_REQUEST_TIMEOUT_MS,
                    silent: true,
                }),
            buildSnapshot: (raw) => buildGradesSnapshot(raw.notes || []),
            buildNotification: (raw, prev, next) => {
                const notes = raw.notes || [];
                const added: ApiGrade[] = [];
                const modified: ApiGrade[] = [];

                for (const note of notes) {
                    const key = getGradeKey(note);
                    if (prev[key] === undefined) added.push(note);
                    else if (prev[key] !== next[key]) modified.push(note);
                }

                if (added.length === 0 && modified.length === 0) return null;

                const formatValue = (g: ApiGrade) =>
                    g.valeur ? `${g.valeur}/${g.noteSur || "20"}` : "Non notée";

                if (added.length + modified.length === 1) {
                    const isNew = added.length === 1;
                    const g = isNew ? added[0] : modified[0];
                    return {
                        title: `${isNew ? "Nouvelle note" : "Note modifiée"} en ${g.libelleMatiere || g.codeMatiere}`,
                        body: `${g.devoir || "Évaluation"} : ${formatValue(g)}`,
                        data: { url: "kolybri://grades", domain: "grades" },
                    };
                }

                const allChanged = [...added, ...modified];
                const subjects = [
                    ...new Set(
                        allChanged
                            .map((g) => g.libelleMatiere || g.codeMatiere)
                            .filter(Boolean)
                    ),
                ].slice(0, 3);

                const title =
                    added.length > 0 && modified.length === 0
                        ? `${added.length} nouvelles notes`
                        : added.length === 0
                          ? `${modified.length} notes modifiées`
                          : `${allChanged.length} notes mises à jour`;

                return {
                    title,
                    body:
                        subjects.length > 0
                            ? `Matières : ${subjects.join(", ")}${allChanged.length > subjects.length ? "…" : ""}`
                            : "Consultez vos notes sur Kolybri.",
                    data: { url: "kolybri://grades", domain: "grades" },
                };
            },
        }),

    messages: (ctx) =>
        runDomainPipeline("messages", ctx, {
            fetchRaw: ({ token, userId }) =>
                fetchMessagesRaw({
                    token,
                    userId,
                    page: 0,
                    itemsPerPage: 20,
                    typeOfRecovery: "received",
                    binderId: 0,
                    timeoutMs: BACKGROUND_REQUEST_TIMEOUT_MS,
                    silent: true,
                }),
            buildSnapshot: (raw, prev) =>
                buildMessagesSnapshot(raw.messages?.received || [], prev ?? []),
            buildNotification: (raw, prev) => {
                const received = raw.messages?.received || [];
                const knownSet = new Set(prev);
                const newUnread = received.filter(
                    (m) => !knownSet.has(m.id) && !m.read
                );
                if (newUnread.length === 0) return null;

                const unreadInPage = received.filter((m) => !m.read).length;
                const totalUnread = Math.max(
                    raw.pagination?.messagesRecusNotReadCount ?? 0,
                    unreadInPage,
                    newUnread.length
                );
                const newCount = newUnread.length;

                return {
                    title: "Messagerie",
                    body: `${totalUnread > 1 ? `${totalUnread} messages non lus` : "1 message non lu"} dont ${newCount > 1 ? `${newCount} nouveaux` : "1 nouveau"}`,
                    data: { url: "kolybri://messaging", domain: "messages" },
                };
            },
        }),

    homeworks: (ctx) =>
        runDomainPipeline("homeworks", ctx, {
            fetchRaw: ({ token, userId }) =>
                fetchHomeworksRaw({
                    token,
                    userId,
                    timeoutMs: BACKGROUND_REQUEST_TIMEOUT_MS,
                    silent: true,
                }),
            buildSnapshot: (raw) => buildHomeworksSnapshot(raw),
            buildNotification: (raw, prev, next) => {
                const added: Array<{ date: string; hw: ApiHomeworkSummary }> = [];
                const modified: Array<{ date: string; hw: ApiHomeworkSummary }> = [];

                for (const [date, list] of Object.entries(raw)) {
                    if (!Array.isArray(list)) continue;
                    for (const hw of list) {
                        if (hw?.idDevoir == null) continue;
                        const key = String(hw.idDevoir);
                        if (prev[key] === undefined) added.push({ date, hw });
                        else if (prev[key] !== next[key]) modified.push({ date, hw });
                    }
                }

                if (added.length === 0 && modified.length === 0) return null;

                if (added.length + modified.length === 1) {
                    const isNew = added.length === 1;
                    const { date, hw } = isNew ? added[0] : modified[0];
                    const dateFr = dayjs(date).format("DD/MM");
                    return {
                        title: `${isNew ? "Nouveau devoir" : "Devoir modifié"} en ${hw.matiere || hw.codeMatiere}`,
                        body: isNew
                            ? `${hw.interrogation ? "Évaluation" : "Travail à faire"} pour le ${dateFr}`
                            : `Mis à jour pour le ${dateFr}`,
                        data: { url: "kolybri://homeworks", domain: "homeworks" },
                    };
                }

                const total = added.length + modified.length;
                return {
                    title: "Cahier de texte",
                    body:
                        added.length > 0 && modified.length === 0
                            ? `${added.length} nouveaux devoirs ajoutés au cahier de texte.`
                            : added.length === 0
                              ? `${modified.length} devoirs ont été modifiés.`
                              : `${total} devoirs ajoutés ou modifiés dans le cahier de texte.`,
                    data: { url: "kolybri://homeworks", domain: "homeworks" },
                };
            },
        }),

    timetable: (ctx) =>
        runDomainPipeline("timetable", ctx, {
            fetchRaw: ({ token, userId }) =>
                fetchTimetableRaw({
                    token,
                    userId,
                    dateDebut: dayjs().format("YYYY-MM-DD"),
                    dateFin: dayjs().add(7, "day").format("YYYY-MM-DD"),
                    avecTrous: false,
                    timeoutMs: BACKGROUND_REQUEST_TIMEOUT_MS,
                    silent: true,
                }),
            buildSnapshot: (raw) => buildTimetableSnapshot(raw),
            buildNotification: (raw, prev, next) => {
                const cancelled: ApiTimetableEntry[] = [];
                const modified: ApiTimetableEntry[] = [];

                for (const entry of raw) {
                    if (!entry || entry.id <= 0 || entry.typeCours === "CONGE") {
                        continue;
                    }
                    const key = String(entry.id);
                    const prevSig = prev[key];
                    if (prevSig === undefined || prevSig === next[key]) {
                        continue;
                    }
                    const wasCancelled = prevSig.split("|")[2] === "true";
                    if (!wasCancelled && entry.isAnnule) cancelled.push(entry);
                    else modified.push(entry);
                }

                if (cancelled.length === 0 && modified.length === 0) return null;

                const formatSlot = (d: string) => dayjs(d).format("DD/MM à HH:mm");

                if (cancelled.length === 1 && modified.length === 0) {
                    const c = cancelled[0];
                    return {
                        title: "Cours annulé",
                        body: `Le cours de ${c.matiere || c.text} du ${formatSlot(c.start_date)} a été annulé.`,
                        data: { url: "kolybri://timetable", domain: "timetable" },
                    };
                }

                if (cancelled.length === 0 && modified.length === 1) {
                    const c = modified[0];
                    const room = c.salle?.trim() ? ` (salle ${c.salle.trim()})` : "";
                    return {
                        title: "Emploi du temps modifié",
                        body: `${c.matiere || c.text} du ${formatSlot(c.start_date)}${room}`,
                        data: { url: "kolybri://timetable", domain: "timetable" },
                    };
                }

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
                return {
                    title: "Emploi du temps mis à jour",
                    body: `${parts.join(" et ")} dans les 7 prochains jours.`,
                    data: { url: "kolybri://timetable", domain: "timetable" },
                };
            },
        }),
};

export async function notifySessionExpiredOnce(): Promise<boolean> {
    if (isSessionExpiredNotified()) return false;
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

const isTokenExpiredError = (error: any): boolean =>
    error?.code === 520 || error?.code === 525;

let inFlightSync: Promise<NotificationSyncResult> | null = null;

export function runNotificationSync(
    options: RunNotificationSyncOptions = {}
): Promise<NotificationSyncResult> {
    if (inFlightSync) {
        return inFlightSync;
    }
    inFlightSync = executeNotificationSync(options)
        .then(async (res) => {
            const formattedErrors: Record<string, string> = {};
            for (const [k, v] of Object.entries(res.errors)) {
                formattedErrors[k] =
                    (v as any)?.message ||
                    (typeof v === "object" ? JSON.stringify(v) : String(v));
            }
            setLastSyncDebugInfo({
                at: new Date().toISOString(),
                source: options.source ?? "manual",
                status: res.status,
                notifiedDomains: res.notifiedDomains,
                errors: formattedErrors,
            });
            if (isDebugNotifyEverySyncEnabled() && !options.baselineOnly) {
                const errKeys = Object.keys(formattedErrors);
                const summaryParts = [
                    `Statut: ${res.status}`,
                    `Notifs: ${res.notifiedDomains.join(", ") || "aucune"}`,
                    ...(errKeys.length > 0
                        ? [
                              `Erreurs: ${errKeys.map((k) => `${k}=${formattedErrors[k]}`).join("; ")}`,
                          ]
                        : []),
                ];
                await sendLocalNotification({
                    title: `Debug Sync (${options.source ?? "manual"})`,
                    body: summaryParts.join(" • "),
                    data: { domain: "auth" },
                }).catch(() => undefined);
            }
            return res;
        })
        .finally(() => {
            inFlightSync = null;
        });
    return inFlightSync;
}

async function executeNotificationSync(
    options: RunNotificationSyncOptions = {}
): Promise<NotificationSyncResult> {
    const { ignoreEnabledFlag = false, baselineOnly = false } = options;
    const settingsState = useSettingsStore.getState();
    const { enabled, domains } = settingsState.notifications;

    if (!ignoreEnabledFlag && !enabled) {
        return {
            status: "skipped_disabled",
            notifiedDomains: [],
            baselineDomains: [],
            errors: {},
        };
    }

    const activeDomains = (
        ["grades", "messages", "homeworks", "timetable"] as NotificationDomain[]
    ).filter((d) => domains[d]);

    if (activeDomains.length === 0) {
        return {
            status: "completed",
            notifiedDomains: [],
            baselineDomains: [],
            errors: {},
        };
    }

    if (!baselineOnly) {
        const permStatus = await getNotificationPermissionStatus();
        if (permStatus !== Notifications.PermissionStatus.GRANTED) {
            return {
                status: "skipped_disabled",
                notifiedDomains: [],
                baselineDomains: [],
                errors: {},
            };
        }
    }

    const session = await restoreSessionHeadless({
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
        if (!baselineOnly) await notifySessionExpiredOnce();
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

    const runBatch = async (
        targetDomains: NotificationDomain[],
        token: string,
        userId: string | number
    ) => {
        const settled = await Promise.allSettled(
            targetDomains.map((d) =>
                DOMAIN_SYNC_HANDLERS[d]({ token, userId, baselineOnly })
            )
        );
        return targetDomains.map((domain, idx) => ({
            domain,
            result: settled[idx],
        }));
    };

    let outcomes = await runBatch(activeDomains, session.token, session.userId);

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
            if (!baselineOnly) await notifySessionExpiredOnce();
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
            const retried = await runBatch(
                expiredDomains,
                refreshed.token,
                refreshed.userId
            );
            const retriedMap = new Map(retried.map((r) => [r.domain, r.result]));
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

    settingsState.updateNotifications({
        lastSyncAt: new Date().toISOString(),
    });

    return {
        status: "completed",
        notifiedDomains,
        baselineDomains,
        errors,
    };
}
