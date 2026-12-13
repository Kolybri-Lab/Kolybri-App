import type { ApiGrade } from "@/features/grades/types";
import type { ApiHomeworksOverviewResponse } from "@/features/homeworks/types";
import type { ApiMessage } from "@/features/messaging/types";
import type { ApiTimetableEntry } from "@/features/timetable/types";
import type { NotificationDomain } from "@/hooks/useSettingsStore";
import { queryKeys } from "@/services/query/queryKeys";
import type { QueryClient } from "@tanstack/react-query";
import dayjs from "dayjs";
import {
    buildGradesSnapshot,
    buildHomeworksSnapshot,
    buildMessagesSnapshot,
    buildTimetableSnapshot,
} from "./notificationSnapshots";
import {
    consumeDirtyDomains,
    getDomainSnapshot,
    setDomainSnapshot,
} from "./notificationSnapshotStorage";

const DOMAIN_QUERY_KEY_MAP: Record<NotificationDomain, readonly unknown[]> = {
    grades: queryKeys.gradesRoot,
    messages: queryKeys.messagingRoot,
    homeworks: queryKeys.homeworksRoot,
    timetable: queryKeys.timetableRoot,
};

/**
 * Invalidates TanStack Query caches for every domain that changed in the background.
 * Guarantees fresh UI data even when staleTime (30 min) has not elapsed.
 */
export function flushDirtyDomainsToQueryClient(
    queryClient: QueryClient
): NotificationDomain[] {
    const dirtyDomains = consumeDirtyDomains();
    for (const domain of dirtyDomains) {
        queryClient.invalidateQueries({
            queryKey: DOMAIN_QUERY_KEY_MAP[domain],
        });
    }
    return dirtyDomains;
}

/**
 * Foreground → Snapshot helpers:
 * Keep MMKV snapshots aligned whenever the user fetches data in the foreground
 * so background WorkManager runs never emit duplicate notifications for items already seen.
 */

export function syncGradesBaselineFromForeground(notes?: ApiGrade[]): void {
    if (!Array.isArray(notes)) return;
    setDomainSnapshot("grades", buildGradesSnapshot(notes));
}

export function syncMessagesBaselineFromForeground(
    received?: ApiMessage[]
): void {
    if (!Array.isArray(received)) return;
    const prevIds = getDomainSnapshot("messages") ?? [];
    setDomainSnapshot("messages", buildMessagesSnapshot(received, prevIds));
}

export function syncHomeworksBaselineFromForeground(
    overview?: ApiHomeworksOverviewResponse
): void {
    if (!overview || typeof overview !== "object") return;
    setDomainSnapshot("homeworks", buildHomeworksSnapshot(overview));
}

export function syncTimetableBaselineFromForeground(
    entries?: ApiTimetableEntry[]
): void {
    if (!Array.isArray(entries) || entries.length === 0) return;
    const todayPrefix = dayjs().format("YYYY-MM-DD");
    const prev = getDomainSnapshot("timetable") ?? {};
    const prunedPrev: Record<string, string> = {};
    for (const [id, sig] of Object.entries(prev)) {
        if (sig.slice(0, 10) >= todayPrefix) {
            prunedPrev[id] = sig;
        }
    }
    const partial = buildTimetableSnapshot(entries);
    setDomainSnapshot("timetable", { ...prunedPrev, ...partial });
}
