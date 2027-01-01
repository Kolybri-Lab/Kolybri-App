import { getBatteryRestrictionStatusAsync } from "@/services/notifications/batteryStatus";
import { getNotificationPermissionStatus } from "@/services/notifications/notificationService";
import { useQuery } from "@tanstack/react-query";
import * as Application from "expo-application";
import * as Notifications from "expo-notifications";
import { useEffect, useMemo, useState } from "react";
import { AppState, Platform } from "react-native";
import { createMMKV } from "react-native-mmkv";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { useUpdateStore } from "@/updates/useUpdateStore";
import { useSettingsStore } from "./useSettingsStore";

// Zustand store declaration
const storage = createMMKV({ id: "whats-new-store" });

const mmkvStorage = createJSONStorage(() => ({
    getItem: (key) => storage.getString(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.remove(key),
}));

export interface WhatsNewStoreState {
    lastSeenVersion: string | null;
    seenAnnouncementIds: string[];
    hasHydrated: boolean;
    isClientActive: boolean;
    testItem: WhatsNewItem | null;
    osPermissionGranted: boolean;
    hasShownAnnouncementThisSession: boolean;
    setHasHydrated: (v: boolean) => void;
    setClientActive: (v: boolean) => void;
    setLastSeenVersion: (version: string) => void;
    markAnnouncementSeen: (id: string) => void;
    initialize: (version: string, announcementIds: string[]) => void;
    setTestItem: (item: WhatsNewItem | null) => void;
    setOsPermissionGranted: (v: boolean) => void;
    setHasShownAnnouncementThisSession: (v: boolean) => void;
    reset: () => void;
}

export interface AnnouncementItem {
    id: string;
    title: string;
    message: string;
    link?: { label: string; url: string };
    type?: "community" | "alert";
    minVersion?: string;
    maxDate?: string;
    priority?: number;
    disabled?: boolean;
}

export type GithubAnnouncementsResponse =
    AnnouncementItem[] | { announcements: AnnouncementItem[] };

export type WhatsNewItem =
    | {
          kind: "announcement";
          announcement: AnnouncementItem;
      }
    | {
          kind: "notification_prompt";
      }
    | {
          kind: "battery_optimization_prompt";
      }
    | {
          kind: "share";
      }
    | {
          kind: "app_update";
      };

export const useWhatsNewStore = create<WhatsNewStoreState>()(
    persist(
        (set) => ({
            lastSeenVersion: null,
            seenAnnouncementIds: [],
            hasHydrated: false,
            isClientActive: false,
            testItem: null,
            osPermissionGranted: false,
            hasShownAnnouncementThisSession: false,
            setHasHydrated: (v: boolean) => set({ hasHydrated: v }),
            setClientActive: (isClientActive: boolean) => set({ isClientActive }),
            setLastSeenVersion: (v: string) => set({ lastSeenVersion: v }),
            markAnnouncementSeen: (id: string) =>
                set((s) => ({
                    seenAnnouncementIds: s.seenAnnouncementIds.includes(id)
                        ? s.seenAnnouncementIds
                        : [...s.seenAnnouncementIds, id],
                })),
            initialize: (version, announcementIds) =>
                set({
                    lastSeenVersion: version,
                    seenAnnouncementIds: announcementIds,
                }),
            setTestItem: (item) => set({ testItem: item }),
            setOsPermissionGranted: (osPermissionGranted) =>
                set({ osPermissionGranted }),
            setHasShownAnnouncementThisSession: (hasShownAnnouncementThisSession) =>
                set({ hasShownAnnouncementThisSession }),
            reset: () =>
                set({
                    lastSeenVersion: null,
                    seenAnnouncementIds: [],
                    testItem: null,
                    hasShownAnnouncementThisSession: false,
                }),
        }),
        {
            name: "whats-new",
            storage: mmkvStorage,
            partialize: (state) => ({
                lastSeenVersion: state.lastSeenVersion,
                seenAnnouncementIds: state.seenAnnouncementIds,
            }),
            onRehydrateStorage: () => (state) => state?.setHasHydrated(true),
        }
    )
);

// util function

export const compareVersions = (a: string, b: string) => {
    const cleanA = String(a || "")
        .replace(/^v/i, "")
        .split("-")[0];
    const cleanB = String(b || "")
        .replace(/^v/i, "")
        .split("-")[0];
    const pa = cleanA.split(".").map((n) => parseInt(n, 10) || 0);
    const pb = cleanB.split(".").map((n) => parseInt(n, 10) || 0);
    const len = Math.max(pa.length, pb.length, 3);
    for (let i = 0; i < len; i++) {
        const diff = (pa[i] || 0) - (pb[i] || 0);
        if (diff !== 0) return diff;
    }
    return 0;
};

export const isAnnouncementExpired = (maxDate?: string): boolean => {
    if (!maxDate) return false;
    const target = maxDate.includes("T") ? maxDate : `${maxDate}T23:59:59.999`;
    const expDate = new Date(target);
    if (isNaN(expDate.getTime())) return false;
    return Date.now() > expDate.getTime();
};

const OFFICIAL_ANNOUNCEMENTS_URL =
    "https://kolybri-lab.github.io/kolybri-announcements/announcements.json";

export function useWhatsNew() {
    const seenAnnouncementIds = useWhatsNewStore((s) => s.seenAnnouncementIds);
    const markAnnouncementSeen = useWhatsNewStore((s) => s.markAnnouncementSeen);
    const hasShownAnnouncementThisSession = useWhatsNewStore(
        (s) => s.hasShownAnnouncementThisSession
    );
    const setHasShownAnnouncementThisSession = useWhatsNewStore(
        (s) => s.setHasShownAnnouncementThisSession
    );
    const hasHydrated = useWhatsNewStore((s) => s.hasHydrated);
    const isClientActive = useWhatsNewStore((s) => s.isClientActive);
    const isUpdateModalVisible = useUpdateStore((s) => s.isModalVisible);
    const availableUpdate = useUpdateStore((s) => s.availableUpdate);

    const currentVersion = Application.nativeApplicationVersion ?? "1.0.0";

    const { data, isPending } = useQuery({
        queryKey: ["announcements"],
        enabled: isClientActive,
        queryFn: async () => {
            const res = await fetch(
                `${OFFICIAL_ANNOUNCEMENTS_URL}?t=${Date.now()}`,
                {
                    headers: {
                        "Cache-Control": "no-cache",
                        Pragma: "no-cache",
                    },
                }
            );
            if (!res.ok) throw new Error("announcements fetch failed");
            const text = await res.text();
            if (!text || !text.trim()) return [] as AnnouncementItem[];
            const json = JSON.parse(text);
            return (
                Array.isArray(json) ? json : (json.announcements ?? [])
            ) as AnnouncementItem[];
        },
        staleTime: 0,
        gcTime: 0,
        refetchOnMount: "always",
        refetchOnWindowFocus: true,
        refetchOnReconnect: true,
        retry: 1,
    });

    const testItem = useWhatsNewStore((s) => s.testItem);
    const setTestItem = useWhatsNewStore((s) => s.setTestItem);
    const hasPromptedNotifications = useSettingsStore(
        (s) => s.notifications.hasPromptedNotifications
    );
    const hasPromptedBatteryOptimization = useSettingsStore(
        (s) => s.notifications.hasPromptedBatteryOptimization
    );
    const notificationsEnabled = useSettingsStore((s) => s.notifications.enabled);
    const notifHydrated = useSettingsStore((s) => s.hasHydrated);
    const updateNotifications = useSettingsStore((s) => s.updateNotifications);

    const osPermissionGranted = useWhatsNewStore((s) => s.osPermissionGranted);
    const setOsPermissionGranted = useWhatsNewStore((s) => s.setOsPermissionGranted);
    const [osPermissionChecked, setOsPermissionChecked] = useState(false);
    const [batteryChecked, setBatteryChecked] = useState(Platform.OS !== "android");
    const [isBatteryBlocked, setIsBatteryBlocked] = useState(false);

    useEffect(() => {
        if (!isClientActive) return;

        let mounted = true;
        const checkStatus = () => {
            getNotificationPermissionStatus()
                .then((status) => {
                    if (!mounted) return;
                    const granted =
                        status === Notifications.PermissionStatus.GRANTED;
                    setOsPermissionGranted(granted);
                    setOsPermissionChecked(true);
                    if (
                        granted &&
                        !useSettingsStore.getState().notifications
                            .hasPromptedNotifications
                    ) {
                        updateNotifications({ hasPromptedNotifications: true });
                    }
                })
                .catch(() => {
                    if (mounted) setOsPermissionChecked(true);
                });

            if (Platform.OS === "android") {
                getBatteryRestrictionStatusAsync()
                    .then((status) => {
                        if (!mounted) return;
                        setIsBatteryBlocked(Boolean(status?.isBlocked));
                        setBatteryChecked(true);
                    })
                    .catch(() => {
                        if (mounted) setBatteryChecked(true);
                    });
            }
        };

        checkStatus();
        const sub = AppState.addEventListener("change", (next) => {
            if (next === "active") checkStatus();
        });
        return () => {
            mounted = false;
            sub.remove();
        };
    }, [
        isClientActive,
        updateNotifications,
        setOsPermissionGranted,
        hasPromptedNotifications,
        notificationsEnabled,
    ]);

    const settled =
        hasHydrated &&
        notifHydrated &&
        osPermissionChecked &&
        batteryChecked &&
        !isPending;

    const item = useMemo<WhatsNewItem | null>(() => {
        if (testItem) return testItem;

        if (!isClientActive) {
            return isUpdateModalVisible && availableUpdate
                ? { kind: "app_update" }
                : null;
        }

        if (!hasHydrated) return null;

        const eligibleAnnouncements =
            data && Array.isArray(data)
                ? data
                      .map((item, originalIndex) => ({ item, originalIndex }))
                      .filter(({ item: a }) => {
                          if (!a || !a.id) return false;
                          if (a.disabled) return false;
                          if (seenAnnouncementIds.includes(a.id)) return false;
                          if (isAnnouncementExpired(a.maxDate)) return false;
                          if (
                              a.minVersion &&
                              compareVersions(currentVersion, a.minVersion) < 0
                          ) {
                              return false;
                          }
                          return true;
                      })
                      .sort((a, b) => {
                          const priorityA =
                              typeof a.item.priority === "number"
                                  ? a.item.priority
                                  : 3;
                          const priorityB =
                              typeof b.item.priority === "number"
                                  ? b.item.priority
                                  : 3;

                          // Lower number = higher priority; newest JSON entry wins ties
                          if (priorityA !== priorityB) {
                              return priorityA - priorityB;
                          }
                          return b.originalIndex - a.originalIndex;
                      })
                      .map(({ item: a }) => a)
                : [];

        const announcement = hasShownAnnouncementThisSession
            ? null
            : (eligibleAnnouncements[0] ?? null);

        if (announcement) return { kind: "announcement", announcement };

        if (settled && !hasPromptedNotifications && !osPermissionGranted) {
            return { kind: "notification_prompt" };
        }

        if (
            Platform.OS === "android" &&
            settled &&
            notificationsEnabled &&
            osPermissionGranted &&
            !hasPromptedBatteryOptimization &&
            isBatteryBlocked
        ) {
            return { kind: "battery_optimization_prompt" };
        }

        if (isUpdateModalVisible && availableUpdate) {
            return { kind: "app_update" };
        }

        return null;
    }, [
        testItem,
        isClientActive,
        data,
        hasHydrated,
        seenAnnouncementIds,
        hasShownAnnouncementThisSession,
        currentVersion,
        settled,
        hasPromptedNotifications,
        hasPromptedBatteryOptimization,
        notificationsEnabled,
        osPermissionGranted,
        isBatteryBlocked,
        isUpdateModalVisible,
        availableUpdate,
    ]);

    const dismiss = () => {
        if (testItem) {
            setTestItem(null);
            return;
        }
        if (!item) return;
        if (item.kind === "notification_prompt") {
            updateNotifications({
                enabled: false,
                hasPromptedNotifications: true,
            });
            return;
        }
        if (item.kind === "battery_optimization_prompt") {
            updateNotifications({
                hasPromptedBatteryOptimization: true,
            });
            return;
        }
        if (item.kind === "share") {
            return;
        }
        if (item.kind === "app_update") {
            useUpdateStore.getState().deferUpdate();
            return;
        }
        markAnnouncementSeen(item.announcement.id);
        setHasShownAnnouncementThisSession(true);
    };
    return { item, dismiss, settled, currentVersion };
}
