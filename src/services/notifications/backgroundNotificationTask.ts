import {
    MIN_INTERVAL_MINUTES,
    useSettingsStore,
} from "@/hooks/useSettingsStore";
import * as BackgroundTask from "expo-background-task";
import * as Notifications from "expo-notifications";
import * as TaskManager from "expo-task-manager";
import { getNotificationPermissionStatus } from "./notificationService";
import {
    getRegisteredInterval,
    setRegisteredInterval,
} from "./notificationSnapshotStorage";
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

let registrationQueue: Promise<any> = Promise.resolve();

function enqueueTaskOp<T>(op: () => Promise<T>): Promise<T> {
    const next = registrationQueue.then(op, op);
    registrationQueue = next.catch(() => undefined);
    return next;
}

/**
 * Waits for any in-flight register/unregister operation to finish.
 */
export function waitForPendingTaskOps(): Promise<void> {
    return registrationQueue.then(() => undefined);
}

async function safeUnregisterTask(): Promise<void> {
    try {
        const isRegistered = await TaskManager.isTaskRegisteredAsync(
            BACKGROUND_NOTIFICATION_TASK
        );
        if (isRegistered) {
            await BackgroundTask.unregisterTaskAsync(BACKGROUND_NOTIFICATION_TASK);
        }
    } catch (error: any) {
        const msg = String(error?.message || error || "");
        if (msg.includes("TaskNotFoundException") || msg.includes("not found")) {
            return;
        }
        throw error;
    }
}

/**
 * Registers (or updates) the periodic Android WorkManager background task
 * with a strict minimum interval of 20 minutes.
 */
export function registerBackgroundNotificationTask(): Promise<boolean> {
    return enqueueTaskOp(async () => {
        try {
            const status = await BackgroundTask.getStatusAsync();
            if (status !== BackgroundTask.BackgroundTaskStatus.Available) {
                return false;
            }

            const { enabled, intervalMinutes } =
                useSettingsStore.getState().notifications;
            const permStatus = await getNotificationPermissionStatus();
            if (
                !enabled ||
                permStatus !== Notifications.PermissionStatus.GRANTED
            ) {
                await safeUnregisterTask();
                return false;
            }

            const minimumInterval = Math.max(MIN_INTERVAL_MINUTES, intervalMinutes);
            const isRegistered = await TaskManager.isTaskRegisteredAsync(
                BACKGROUND_NOTIFICATION_TASK
            );
            const previousInterval = getRegisteredInterval();

            // Avoid cancelling and resetting the WorkManager countdown when nothing changed
            if (isRegistered && previousInterval === minimumInterval) {
                return true;
            }

            await safeUnregisterTask();
            await BackgroundTask.registerTaskAsync(BACKGROUND_NOTIFICATION_TASK, {
                minimumInterval,
            });
            setRegisteredInterval(minimumInterval);
            return true;
        } catch (error) {
            console.warn("Failed to register background notification task:", error);
            return false;
        }
    });
}

/**
 * Unregisters the background notification task if currently scheduled.
 */
export function unregisterBackgroundNotificationTask(): Promise<void> {
    return enqueueTaskOp(async () => {
        try {
            await safeUnregisterTask();
            setRegisteredInterval(null);
        } catch (error) {
            console.warn(
                "Failed to unregister background notification task:",
                error
            );
        }
    });
}

/**
 * Synchronizes WorkManager registration with current auth + user notification preferences.
 */
export async function syncBackgroundTaskRegistration(
    isAuthenticated: boolean
): Promise<boolean> {
    const { enabled } = useSettingsStore.getState().notifications;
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
