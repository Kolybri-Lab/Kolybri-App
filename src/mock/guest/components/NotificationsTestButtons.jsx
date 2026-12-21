import { Text } from "@/components";
import { useSettingsStore } from "@/hooks/useSettingsStore";
import { useWhatsNewStore } from "@/hooks/useWhatsNew";
import {
    requestNotificationPermissions,
    sendLocalNotification,
} from "@/services/notifications/notificationService";
import * as Notifications from "expo-notifications";
import {
    clearAllSnapshots,
    getDomainSnapshot,
    setSessionExpiredNotified,
} from "@/services/notifications/notificationSnapshotStorage";
import {
    notifySessionExpiredOnce,
    runNotificationSync,
} from "@/services/notifications/notificationSyncManager";
import React, { useState } from "react";
import { Alert, TouchableOpacity, View } from "react-native";
import {
    injectGuestCancelledCourse,
    injectGuestModifiedGrade,
    injectGuestNewGrade,
    injectGuestNewHomework,
    injectGuestNewMessage,
    resetGuestNotificationsSimulations,
} from "../guestData";

export default function NotificationsTestButtons() {
    const [statusMessage, setStatusMessage] = useState(null);
    const [busy, setBusy] = useState(false);

    const runWithFeedback = async (label, action) => {
        if (busy) return;
        setBusy(true);
        try {
            const granted = await requestNotificationPermissions();
            if (!granted) {
                setStatusMessage("Permission refusée par Android");
                Alert.alert(
                    "Permission requise",
                    "Activez les notifications pour Kolybri dans les paramètres Android pour tester."
                );
                return;
            }
            const summary = await action();
            setStatusMessage(`${label} → ${summary}`);
        } catch (err) {
            setStatusMessage(`${label} → Erreur : ${err?.message || String(err)}`);
        } finally {
            setBusy(false);
        }
    };

    const runDomainSimulation = (label, domain, injectFn, emptyMsg) =>
        runWithFeedback(label, async () => {
            if (!getDomainSnapshot(domain)) {
                await runNotificationSync({
                    source: "baseline",
                    ignoreEnabledFlag: true,
                    baselineOnly: true,
                });
            }
            injectFn();
            const res = await runNotificationSync({
                source: "manual",
                ignoreEnabledFlag: true,
            });
            return res.notifiedDomains.includes(domain)
                ? `Notif ${domain} envoyée`
                : emptyMsg || `Statut: ${res.status}`;
        });

    const buttons = [
        {
            label: "🪟 Prévisualiser la pop-up d'autorisation",
            bg: "rgba(58, 146, 253, 0.15)",
            color: "#93C5FD",
            onPress: () => {
                useSettingsStore
                    .getState()
                    .updateNotifications({ hasPromptedNotifications: false });
                useWhatsNewStore
                    .getState()
                    .setTestItem({ kind: "notification_prompt" });
            },
        },
        {
            label: "🔋 Prévisualiser la pop-up batterie (Non restreinte)",
            bg: "rgba(245, 158, 11, 0.15)",
            color: "#FCD34D",
            onPress: () => {
                useSettingsStore.getState().updateNotifications({
                    hasPromptedBatteryOptimization: false,
                });
                useWhatsNewStore
                    .getState()
                    .setTestItem({ kind: "battery_optimization_prompt" });
            },
        },
        {
            label: "🔔 Tester une notification immédiate (→ Notes)",
            bg: "rgba(58, 146, 253, 0.2)",
            color: "#60A5FA",
            onPress: () =>
                runWithFeedback("Notif directe", async () => {
                    const id = await sendLocalNotification({
                        title: "Test Kolybri",
                        body: "Notification locale fonctionnelle ! Appuyez pour ouvrir vos notes.",
                        data: { url: "kolybri://grades", domain: "grades" },
                    });
                    return id ? "Envoyée (canal : Notifications Kolybri)" : "Échec";
                }),
        },
        {
            label: "⏳ Tester notif dans 5s (quittez l'app / verrouillez)",
            bg: "rgba(58, 146, 253, 0.18)",
            color: "#38BDF8",
            onPress: () =>
                runWithFeedback("Notif différée 5s", async () => {
                    const id = await Notifications.scheduleNotificationAsync({
                        content: {
                            title: "Test Kolybri (arrière-plan)",
                            body: "Vérifiez le vibreur, l'icône et le contour Samsung !",
                            data: { url: "kolybri://grades", domain: "grades" },
                            sound: true,
                            color: "#3A92FD",
                        },
                        trigger: {
                            type: Notifications.SchedulableTriggerInputTypes
                                .TIME_INTERVAL,
                            seconds: 5,
                            channelId: "kolybri_default_v2",
                        },
                    });
                    return id
                        ? "Programmée dans 5s — quittez l'app maintenant"
                        : "Échec";
                }),
        },
        {
            label: "📸 Capturer Snapshot initial (Baseline)",
            bg: "rgba(148, 163, 184, 0.2)",
            color: "#CBD5E1",
            onPress: () =>
                runWithFeedback("Baseline", async () => {
                    const res = await runNotificationSync({
                        source: "baseline",
                        ignoreEnabledFlag: true,
                        baselineOnly: true,
                    });
                    return `Capturée (${res.baselineDomains.join(", ") || "aucun domaine"})`;
                }),
        },
        {
            label: "📝 Simuler Nouvelle Note + Sync",
            bg: "rgba(99, 102, 241, 0.2)",
            color: "#818CF8",
            onPress: () =>
                runDomainSimulation("Nouvelle note", "grades", injectGuestNewGrade),
        },
        {
            label: "✏️ Simuler Note Modifiée + Sync",
            bg: "rgba(139, 92, 246, 0.2)",
            color: "#A78BFA",
            onPress: () =>
                runDomainSimulation(
                    "Note modifiée",
                    "grades",
                    injectGuestModifiedGrade
                ),
        },
        {
            label: "💬 Simuler Nouveau Message Non Lu + Sync",
            bg: "rgba(14, 165, 233, 0.2)",
            color: "#38BDF8",
            onPress: () =>
                runDomainSimulation("Nouveau message", "messages", () =>
                    injectGuestNewMessage(false)
                ),
        },
        {
            label: "📚 Simuler Nouveau Devoir + Sync",
            bg: "rgba(245, 158, 11, 0.2)",
            color: "#FBBF24",
            onPress: () =>
                runDomainSimulation(
                    "Nouveau devoir",
                    "homeworks",
                    injectGuestNewHomework,
                    "Activez le domaine Devoirs pour tester"
                ),
        },
        {
            label: "📅 Simuler Cours Annulé + Sync",
            bg: "rgba(239, 68, 68, 0.2)",
            color: "#F87171",
            onPress: () =>
                runDomainSimulation(
                    "Cours annulé",
                    "timetable",
                    injectGuestCancelledCourse,
                    "Aucun cours restant à annuler"
                ),
        },
        {
            label: "🔐 Simuler Notification Session Expirée",
            bg: "rgba(249, 115, 22, 0.2)",
            color: "#FB923C",
            onPress: () =>
                runWithFeedback("Session expirée", async () => {
                    setSessionExpiredNotified(false);
                    const sent = await notifySessionExpiredOnce();
                    return sent ? "Notif reconnexion envoyée" : "Déjà notifiée";
                }),
        },
        {
            label: "🔄 Reset Snapshots & Simulations",
            bg: "rgba(16, 185, 129, 0.2)",
            color: "#34D399",
            onPress: () => {
                clearAllSnapshots();
                resetGuestNotificationsSimulations();
                setStatusMessage("Snapshots MMKV et simulations réinitialisés");
            },
        },
    ];

    return (
        <View style={{ gap: 8, width: "100%" }}>
            <Text size={13} color="rgba(255, 255, 255, 0.5)">
                🔔 NOTIFICATIONS
            </Text>

            {buttons.map((btn) => (
                <TouchableOpacity
                    key={btn.label}
                    disabled={busy}
                    onPress={btn.onPress}
                    style={{
                        padding: 10,
                        borderRadius: 8,
                        backgroundColor: btn.bg,
                        opacity: busy ? 0.6 : 1,
                    }}
                >
                    <Text size={13} color={btn.color}>
                        {btn.label}
                    </Text>
                </TouchableOpacity>
            ))}

            {statusMessage && (
                <Text size={11} color="rgba(255, 255, 255, 0.65)">
                    {statusMessage}
                </Text>
            )}
        </View>
    );
}
