import {
    MIN_INTERVAL_MINUTES,
    useNotificationStore,
} from "@/hooks/useNotificationStore";
import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";
import { runNotificationSync } from "./notificationSyncManager";

export const BACKGROUND_NOTIFICATION_TASK =
    "KOLYBRI_BACKGROUND_NOTIFICATION_SYNC";

// Must be executed at module top-level (imported from index.js) for Android WorkManager Headless JS
TaskManager.defineTask(BACKGROUND_NOTIFICATION_TASK, async () => {
    try {
        const result = await runNotificationSync({ source: "background" });
        if (result.status === "network_error") {
            return BackgroundTask.BackgroundTaskResult.Failed;
        }
        return BackgroundTask.BackgroundTaskResult.Success;
    } catch (error) {
        console.warn("Background notification task failed:", error);
        return BackgroundTask.BackgroundTaskResult.Failed;
    }
});

/**
 * Registers (or updates) the periodic Android WorkManager background task
 * with a strict minimum interval of 20 minutes.
 */
export async function registerBackgroundNotificationTask(): Promise<boolean> {
    try {
        const status = await BackgroundTask.getStatusAsync();
        if (status !== BackgroundTask.BackgroundTaskStatus.Available) {
            return false;
        }

        const { enabled, intervalMinutes } = useNotificationStore.getState();
        if (!enabled) {
            await unregisterBackgroundNotificationTask();
            return false;
        }

        const minimumInterval = Math.max(MIN_INTERVAL_MINUTES, intervalMinutes);

        const isRegistered = await TaskManager.isTaskRegisteredAsync(
            BACKGROUND_NOTIFICATION_TASK
        );
        if (isRegistered) {
            await BackgroundTask.unregisterTaskAsync(BACKGROUND_NOTIFICATION_TASK);
        }

        await BackgroundTask.registerTaskAsync(BACKGROUND_NOTIFICATION_TASK, {
            minimumInterval,
        });
        return true;
    } catch (error) {
        console.warn("Failed to register background notification task:", error);
        return false;
    }
}

/**
 * Unregisters the background notification task if currently scheduled.
 */
export async function unregisterBackgroundNotificationTask(): Promise<void> {
    try {
        const isRegistered = await TaskManager.isTaskRegisteredAsync(
            BACKGROUND_NOTIFICATION_TASK
        );
        if (isRegistered) {
            await BackgroundTask.unregisterTaskAsync(BACKGROUND_NOTIFICATION_TASK);
        }
    } catch (error) {
        console.warn("Failed to unregister background notification task:", error);
    }
}

/**
 * Synchronizes WorkManager registration with current auth + user notification preferences.
 */
export async function syncBackgroundTaskRegistration(
    isAuthenticated: boolean
): Promise<boolean> {
    const { enabled } = useNotificationStore.getState();
    if (!isAuthenticated || !enabled) {
        await unregisterBackgroundNotificationTask();
        return false;
    }
    return await registerBackgroundNotificationTask();
}

/**
 * Debug-only helper to ask Android WorkManager to trigger the worker immediately.
 */
export async function triggerBackgroundWorkerForTesting(): Promise<boolean> {
    if (!__DEV__) return false;
    try {
        return await BackgroundTask.triggerTaskWorkerForTestingAsync();
    } catch (error) {
        console.warn("Failed to trigger background worker:", error);
        return false;
    }
}
