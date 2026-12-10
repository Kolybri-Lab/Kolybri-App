import { createMMKV } from "react-native-mmkv";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type NotificationDomain =
    | "grades"
    | "messages"
    | "homeworks"
    | "timetable";

export type NotificationIntervalMinutes = 20 | 30 | 60 | 120 | 240;

export const MIN_INTERVAL_MINUTES = 20;
export const DEFAULT_INTERVAL_MINUTES: NotificationIntervalMinutes = 60;

export const ALLOWED_NOTIFICATION_INTERVALS: ReadonlyArray<{
    id: NotificationIntervalMinutes;
    name: string;
}> = [
    { id: 20, name: "Toutes les 20 minutes" },
    { id: 30, name: "Toutes les 30 minutes" },
    { id: 60, name: "Toutes les heures (Recommandé)" },
    { id: 120, name: "Toutes les 2 heures" },
    { id: 240, name: "Toutes les 4 heures" },
];

export function sanitizeIntervalMinutes(
    minutes: number
): NotificationIntervalMinutes {
    const safe = Math.max(MIN_INTERVAL_MINUTES, Math.round(minutes));
    const exact = ALLOWED_NOTIFICATION_INTERVALS.find((item) => item.id === safe);
    if (exact) return exact.id;

    // Snap to the closest allowed interval >= MIN_INTERVAL_MINUTES
    for (const item of ALLOWED_NOTIFICATION_INTERVALS) {
        if (safe <= item.id) return item.id;
    }
    return 240;
}

export interface NotificationDomainsConfig {
    grades: boolean;
    messages: boolean;
    homeworks: boolean;
    timetable: boolean;
}

interface NotificationStoreState {
    enabled: boolean;
    intervalMinutes: NotificationIntervalMinutes;
    domains: NotificationDomainsConfig;
    lastSyncAt: string | null;
    hasHydrated: boolean;

    setEnabled: (enabled: boolean) => void;
    setIntervalMinutes: (minutes: number) => void;
    setDomainEnabled: (domain: NotificationDomain, enabled: boolean) => void;
    setLastSyncAt: (isoDate: string | null) => void;
    setHasHydrated: (hydrated: boolean) => void;
    reset: () => void;
}

const storage = createMMKV({ id: "notification-settings-store" });

const mmkvStorage = createJSONStorage(() => ({
    getItem: (key) => storage.getString(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.remove(key),
}));

const DEFAULT_DOMAINS: NotificationDomainsConfig = {
    grades: true,
    messages: true,
    homeworks: true,
    timetable: true,
};

export const useNotificationStore = create<NotificationStoreState>()(
    persist(
        (set) => ({
            enabled: false,
            intervalMinutes: DEFAULT_INTERVAL_MINUTES,
            domains: { ...DEFAULT_DOMAINS },
            lastSyncAt: null,
            hasHydrated: false,

            setEnabled: (enabled) => set({ enabled }),
            setIntervalMinutes: (minutes) =>
                set({ intervalMinutes: sanitizeIntervalMinutes(minutes) }),
            setDomainEnabled: (domain, enabled) =>
                set((state) => ({
                    domains: {
                        ...state.domains,
                        [domain]: enabled,
                    },
                })),
            setLastSyncAt: (lastSyncAt) => set({ lastSyncAt }),
            setHasHydrated: (hasHydrated) => set({ hasHydrated }),
            reset: () =>
                set({
                    enabled: false,
                    intervalMinutes: DEFAULT_INTERVAL_MINUTES,
                    domains: { ...DEFAULT_DOMAINS },
                    lastSyncAt: null,
                }),
        }),
        {
            name: "notification-settings-store",
            storage: mmkvStorage,
            partialize: (state) => ({
                enabled: state.enabled,
                intervalMinutes: state.intervalMinutes,
                domains: state.domains,
                lastSyncAt: state.lastSyncAt,
            }),
            onRehydrateStorage: () => (state) => {
                if (state) {
                    const sanitized = sanitizeIntervalMinutes(state.intervalMinutes);
                    if (sanitized !== state.intervalMinutes) {
                        state.setIntervalMinutes(sanitized);
                    }
                    state.setHasHydrated(true);
                }
            },
        }
    )
);
