import { useAuthStore } from "@/hooks/useAuthStore";
import { useSettingsStore } from "@/hooks/useSettingsStore";
import { queryClient } from "@/provider/QueryProvider";
import { useEffect } from "react";
import { AppState } from "react-native";
import { syncBackgroundTaskRegistration } from "./backgroundNotificationTask";
import { initNotificationListeners } from "./notificationService";
import { flushDirtyDomainsToQueryClient } from "./queryNotificationBridge";

/**
 * Manages notification listeners, Android WorkManager registration,
 * and foreground TanStack Query cache invalidation.
 */
export function useNotificationLifecycle(): void {
    const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
    const notificationsEnabled = useSettingsStore(
        (s) => s.notifications.enabled
    );
    const notificationInterval = useSettingsStore(
        (s) => s.notifications.intervalMinutes
    );

    useEffect(() => {
        return initNotificationListeners();
    }, []);

    useEffect(() => {
        syncBackgroundTaskRegistration(isAuthenticated);
    }, [isAuthenticated, notificationsEnabled, notificationInterval]);

    useEffect(() => {
        flushDirtyDomainsToQueryClient(queryClient);
        const sub = AppState.addEventListener("change", (nextState) => {
            if (nextState === "active") {
                flushDirtyDomainsToQueryClient(queryClient);
            }
        });
        return () => sub.remove();
    }, []);
}
