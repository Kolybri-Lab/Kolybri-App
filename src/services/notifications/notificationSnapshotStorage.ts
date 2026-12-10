import type { NotificationDomain } from "@/hooks/useNotificationStore";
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
