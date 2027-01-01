import { useAuthStore } from "@/hooks/useAuthStore";
import { queryClient } from "@/provider/QueryProvider";
import { navigateFromUrl, navigationRef } from "@/router/rootNavigation";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { flushDirtyDomainsToQueryClient } from "./queryNotificationBridge";

export const KOLYBRI_NOTIFICATION_CHANNEL_ID = "kolybri_default_v2";
export const KOLYBRI_NOTIFICATION_CHANNEL_NAME = "Notifications Kolybri";
const LEGACY_CHANNEL_ID = "kolybri_default_channel";

export interface LocalNotificationPayload {
    title: string;
    body: string;
    data?: {
        url?: string;
        domain?: "grades" | "messages" | "homeworks" | "timetable" | "auth";
        [key: string]: unknown;
    };
}

let handlerConfigured = false;
let channelPromise: Promise<void> | null = null;
let pendingDeepLinkUrl: string | null = null;
let pendingDeepLinkTimer: ReturnType<typeof setTimeout> | null = null;
let lastHandledNotificationId: string | null = null;

/**
 * Ensures notifications are also displayed when the app is in the foreground
 * (useful both for testing and real-time updates).
 */
export function configureNotificationHandler(): void {
    if (handlerConfigured) return;
    handlerConfigured = true;

    Notifications.setNotificationHandler({
        handleNotification: async () => ({
            shouldShowBanner: true,
            shouldShowList: true,
            shouldPlaySound: true,
            shouldSetBadge: false,
        }),
    });
}

/**
 * Creates/updates the unified Android notification channel.
 * No-op on iOS.
 */
export async function ensureNotificationChannel(): Promise<void> {
    if (Platform.OS !== "android") return;
    if (!channelPromise) {
        channelPromise = Promise.all([
            Notifications.deleteNotificationChannelAsync(LEGACY_CHANNEL_ID).catch(
                () => undefined
            ),
            Notifications.setNotificationChannelAsync(
                KOLYBRI_NOTIFICATION_CHANNEL_ID,
                {
                    name: KOLYBRI_NOTIFICATION_CHANNEL_NAME,
                    importance: Notifications.AndroidImportance.HIGH,
                    lockscreenVisibility:
                        Notifications.AndroidNotificationVisibility.PRIVATE,
                    enableVibrate: true,
                    vibrationPattern: [0, 250, 250, 250],
                    enableLights: true,
                    lightColor: "#3A92FD",
                }
            ),
        ])
            .then(() => undefined)
            .catch((err) => {
                channelPromise = null;
                throw err;
            });
    }
    return channelPromise;
}

/**
 * Returns the current OS notification permission status.
 */
export async function getNotificationPermissionStatus(): Promise<Notifications.PermissionStatus> {
    const settings = await Notifications.getPermissionsAsync();
    return settings.status;
}

/**
 * Requests OS notification permission (required on Android 13+ / iOS)
 * and ensures the Android channel exists.
 */
export async function requestNotificationPermissions(): Promise<boolean> {
    configureNotificationHandler();
    await ensureNotificationChannel();

    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;

    const requested = await Notifications.requestPermissionsAsync();
    return requested.granted;
}

/**
 * Publishes an immediate local notification on the unified Kolybri channel.
 */
export async function sendLocalNotification({
    title,
    body,
    data,
}: LocalNotificationPayload): Promise<string | null> {
    configureNotificationHandler();
    await ensureNotificationChannel();

    const status = await getNotificationPermissionStatus();
    if (status !== Notifications.PermissionStatus.GRANTED) {
        return null;
    }

    return await Notifications.scheduleNotificationAsync({
        content: {
            title,
            body,
            data: data ?? {},
            sound: true,
            ...(Platform.OS === "android"
                ? {
                      color: "#3A92FD",
                      priority: Notifications.AndroidNotificationPriority.HIGH,
                      vibrationPattern: [0, 250, 250, 250],
                  }
                : {}),
        },
        trigger:
            Platform.OS === "android"
                ? { channelId: KOLYBRI_NOTIFICATION_CHANNEL_ID }
                : null,
    });
}

function clearPendingNavigationTimer(): void {
    if (pendingDeepLinkTimer !== null) {
        clearTimeout(pendingDeepLinkTimer);
        pendingDeepLinkTimer = null;
    }
}

function tryNavigateToNotificationUrl(url: string, attempt = 0): void {
    clearPendingNavigationTimer();
    const { isBooting, isAuthenticated } = useAuthStore.getState();
    if (
        !isBooting &&
        isAuthenticated &&
        navigationRef.isReady() &&
        navigateFromUrl(url)
    ) {
        pendingDeepLinkUrl = null;
        return;
    }
    pendingDeepLinkUrl = url;
    if (attempt < 40) {
        pendingDeepLinkTimer = setTimeout(() => {
            pendingDeepLinkTimer = null;
            if (pendingDeepLinkUrl) {
                tryNavigateToNotificationUrl(pendingDeepLinkUrl, attempt + 1);
            }
        }, 250);
    }
}

function handleNotificationResponse(
    response: Notifications.NotificationResponse | null,
    invalidateCache: boolean
): void {
    if (!response) return;
    const notifId = response.notification?.request?.identifier;
    if (notifId && notifId === lastHandledNotificationId) {
        return;
    }
    if (notifId) {
        lastHandledNotificationId = notifId;
    }
    if (invalidateCache) {
        flushDirtyDomainsToQueryClient(queryClient);
    }
    const url = response.notification?.request?.content?.data?.url;
    if (typeof url === "string" && url.length > 0) {
        tryNavigateToNotificationUrl(url);
    }
}

/**
 * Initializes foreground notification handler, Android channel, and tap deep-link listeners.
 * Returns a cleanup function to unsubscribe.
 */
export function initNotificationListeners(): () => void {
    configureNotificationHandler();
    ensureNotificationChannel().catch((err) => {
        console.warn("Failed to initialize notification channel:", err);
    });

    Notifications.getLastNotificationResponseAsync()
        .then((response) => handleNotificationResponse(response, false))
        .catch(() => undefined);

    const responseSub = Notifications.addNotificationResponseReceivedListener(
        (response) => handleNotificationResponse(response, true)
    );

    return () => {
        responseSub.remove();
        clearPendingNavigationTimer();
    };
}
