import type { NotificationDomain } from "@/hooks/useSettingsStore";
import { createMMKV } from "react-native-mmkv";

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
const REGISTERED_INTERVAL_KEY = "meta:registeredIntervalMinutes";
const LAST_SYNC_DEBUG_KEY = "meta:lastSyncDebug";
const DEBUG_NOTIFY_EVERY_SYNC_KEY = "meta:debugNotifyEverySync";

export interface LastSyncDebugInfo {
    at: string;
    source: string;
    status: string;
    notifiedDomains: string[];
    errors: Record<string, string>;
}

const snapshotStorage = createMMKV({ id: "notification-snapshots" });

export function getDomainSnapshot<K extends NotificationDomain>(
    domain: K
): NotificationSnapshotMap[K] | null {
    try {
        const raw = snapshotStorage.getString(SNAPSHOT_KEYS[domain]);
        return raw ? (JSON.parse(raw) as NotificationSnapshotMap[K]) : null;
    } catch {
        return null;
    }
}

export function setDomainSnapshot<K extends NotificationDomain>(
    domain: K,
    value: NotificationSnapshotMap[K]
): void {
    try {
        const serialized = JSON.stringify(value);
        if (snapshotStorage.getString(SNAPSHOT_KEYS[domain]) === serialized) {
            return;
        }
        snapshotStorage.set(SNAPSHOT_KEYS[domain], serialized);
    } catch (err) {
        console.warn(`Failed to save notification snapshot for ${domain}:`, err);
    }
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

export function getRegisteredInterval(): number | null {
    const val = snapshotStorage.getNumber(REGISTERED_INTERVAL_KEY);
    return val !== undefined ? val : null;
}

export function setRegisteredInterval(minutes: number | null): void {
    if (minutes === null) {
        snapshotStorage.remove(REGISTERED_INTERVAL_KEY);
    } else {
        snapshotStorage.set(REGISTERED_INTERVAL_KEY, minutes);
    }
}

export function getLastSyncDebugInfo(): LastSyncDebugInfo | null {
    try {
        const raw = snapshotStorage.getString(LAST_SYNC_DEBUG_KEY);
        return raw ? (JSON.parse(raw) as LastSyncDebugInfo) : null;
    } catch {
        return null;
    }
}

export function setLastSyncDebugInfo(info: LastSyncDebugInfo): void {
    try {
        snapshotStorage.set(LAST_SYNC_DEBUG_KEY, JSON.stringify(info));
    } catch {
        // ignore storage errors
    }
}

export function isDebugNotifyEverySyncEnabled(): boolean {
    return snapshotStorage.getBoolean(DEBUG_NOTIFY_EVERY_SYNC_KEY) ?? false;
}

export function setDebugNotifyEverySyncEnabled(enabled: boolean): void {
    snapshotStorage.set(DEBUG_NOTIFY_EVERY_SYNC_KEY, enabled);
}

export function clearAllSnapshots(): void {
    (Object.keys(SNAPSHOT_KEYS) as NotificationDomain[]).forEach((domain) => {
        snapshotStorage.remove(SNAPSHOT_KEYS[domain]);
    });
    snapshotStorage.remove(SESSION_EXPIRED_NOTIFIED_KEY);
    snapshotStorage.remove(DIRTY_DOMAINS_KEY);
    snapshotStorage.remove(REGISTERED_INTERVAL_KEY);
    snapshotStorage.remove(LAST_SYNC_DEBUG_KEY);
    snapshotStorage.remove(DEBUG_NOTIFY_EVERY_SYNC_KEY);
}
