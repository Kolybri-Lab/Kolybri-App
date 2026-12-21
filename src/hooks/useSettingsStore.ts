import {
    createMMKVStorage,
    isPlainObject,
    type StorageStatus,
} from "@/utils/mmkvStorage";
import { create } from "zustand";
import { persist } from "zustand/middleware";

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

export interface NotificationSettings {
    enabled: boolean;
    hasPromptedNotifications: boolean;
    hasPromptedBatteryOptimization: boolean;
    intervalMinutes: NotificationIntervalMinutes;
    domains: NotificationDomainsConfig;
    lastSyncAt: string | null;
}

const { storage: mmkvStorage, consumeCorruptedFlag } =
    createMMKVStorage("settings-store");

interface AccountSettings {
    account: Record<string, never>;
    dataAndConfidentiality: Record<string, never>;
}

interface AppSettings {
    appearance: {};
    display: { showStatusBadge: boolean; showProfilePhoto: boolean };
    interactions: { playAnimations: boolean; hapticsFeedback: boolean };
    notifications: NotificationSettings;
}

interface SettingsStoreState extends AccountSettings, AppSettings {}

interface SettingsStoreActions {
    updateTheme: (patch: Partial<AppSettings["appearance"]>) => void;
    updateDisplay: (patch: Partial<AppSettings["display"]>) => void;
    updateInteractions: (patch: Partial<AppSettings["interactions"]>) => void;
    updateNotifications: (patch: Partial<NotificationSettings>) => void;
    setNotificationDomainEnabled: (
        domain: NotificationDomain,
        enabled: boolean
    ) => void;
}

interface HydrationState {
    hasHydrated: boolean;
    storageStatus: StorageStatus;
    setHasHydrated: (value: boolean) => void;
}

type SettingsStore = SettingsStoreState & SettingsStoreActions & HydrationState;

const DEFAULT_NOTIFICATIONS: NotificationSettings = {
    enabled: true,
    hasPromptedNotifications: false,
    hasPromptedBatteryOptimization: false,
    intervalMinutes: DEFAULT_INTERVAL_MINUTES,
    domains: {
        grades: true,
        messages: true,
        homeworks: false,
        timetable: true,
    },
    lastSyncAt: null,
};

const DEFAULT_SETTINGS: SettingsStoreState = {
    account: {},
    dataAndConfidentiality: {},
    display: { showStatusBadge: true, showProfilePhoto: true },
    appearance: {/* theme definition is handled by theme store */},
    interactions: { hapticsFeedback: true, playAnimations: true },
    notifications: DEFAULT_NOTIFICATIONS,
};

export const useSettingsStore = create<SettingsStore>()(
    persist(
        (set) => ({
            ...DEFAULT_SETTINGS,

            updateTheme: (patch) =>
                set((s) => ({ appearance: { ...s.appearance, ...patch } })),
            updateDisplay: (patch) =>
                set((s) => ({ display: { ...s.display, ...patch } })),
            updateInteractions: (patch) =>
                set((s) => ({ interactions: { ...s.interactions, ...patch } })),
            updateNotifications: (patch) =>
                set((s) => ({
                    notifications: {
                        ...s.notifications,
                        ...patch,
                        ...(patch.intervalMinutes !== undefined
                            ? {
                                  intervalMinutes: sanitizeIntervalMinutes(
                                      patch.intervalMinutes
                                  ),
                              }
                            : {}),
                    },
                })),
            setNotificationDomainEnabled: (domain, enabled) =>
                set((s) => ({
                    notifications: {
                        ...s.notifications,
                        domains: {
                            ...s.notifications.domains,
                            [domain]: enabled,
                        },
                    },
                })),

            hasHydrated: false,
            storageStatus: "ok" as StorageStatus,
            setHasHydrated: (value) => set({ hasHydrated: value }),
        }),
        {
            name: "settings-store",
            version: 1,
            storage: mmkvStorage,
            migrate: (persistedState) => persistedState as SettingsStore,
            partialize: (s) => ({
                account: s.account,
                dataAndConfidentiality: s.dataAndConfidentiality,
                theme: s.appearance,
                display: s.display,
                interactions: s.interactions,
                notifications: s.notifications,
            }),
            merge: (persistedState: unknown, currentState) => {
                const rawJsonCorrupted = consumeCorruptedFlag();
                if (!isPlainObject(persistedState)) {
                    return {
                        ...currentState,
                        storageStatus:
                            rawJsonCorrupted || persistedState != null
                                ? "corrupted"
                                : "ok",
                    };
                }

                const rawNotifs = isPlainObject(persistedState.notifications)
                    ? persistedState.notifications
                    : {};
                const rawDomains = isPlainObject(rawNotifs.domains)
                    ? rawNotifs.domains
                    : {};

                return {
                    ...currentState,
                    display: {
                        ...currentState.display,
                        ...(isPlainObject(persistedState.display)
                            ? persistedState.display
                            : {}),
                    },
                    interactions: {
                        ...currentState.interactions,
                        ...(isPlainObject(persistedState.interactions)
                            ? persistedState.interactions
                            : {}),
                    },
                    notifications: {
                        ...DEFAULT_NOTIFICATIONS,
                        ...rawNotifs,
                        domains: {
                            ...DEFAULT_NOTIFICATIONS.domains,
                            ...rawDomains,
                        },
                        intervalMinutes: sanitizeIntervalMinutes(
                            typeof rawNotifs.intervalMinutes === "number"
                                ? rawNotifs.intervalMinutes
                                : DEFAULT_INTERVAL_MINUTES
                        ),
                    },
                    storageStatus: "ok" as StorageStatus,
                };
            },
            onRehydrateStorage: () => (state) => {
                state?.setHasHydrated(true);
            },
        }
    )
);

