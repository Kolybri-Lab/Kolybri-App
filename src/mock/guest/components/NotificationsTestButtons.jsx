import { Text } from "@/components";
import {
    requestNotificationPermissions,
    sendLocalNotification,
} from "@/services/notifications/notificationService";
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

    const ensurePermission = async () => {
        const granted = await requestNotificationPermissions();
        if (!granted) {
            setStatusMessage("Permission refusée par Android");
            Alert.alert(
                "Permission requise",
                "Activez les notifications pour Kolybri dans les paramètres Android pour tester."
            );
            return false;
        }
        return true;
    };

    const ensureBaselineReady = async (domain) => {
        if (!getDomainSnapshot(domain)) {
            await runNotificationSync({
                source: "baseline",
                ignoreEnabledFlag: true,
                baselineOnly: true,
            });
        }
    };

    const runWithFeedback = async (label, action) => {
        if (busy) return;
        setBusy(true);
        try {
            const ok = await ensurePermission();
            if (!ok) return;
            const summary = await action();
            setStatusMessage(`${label} → ${summary}`);
        } catch (err) {
            setStatusMessage(`${label} → Erreur : ${err?.message || String(err)}`);
        } finally {
            setBusy(false);
        }
    };

    const handleTestImmediate = () =>
        runWithFeedback("Notif directe", async () => {
            const id = await sendLocalNotification({
                title: "Test Kolybri",
                body: "Notification locale fonctionnelle ! Appuyez pour ouvrir vos notes.",
                data: { url: "kolybri://grades", domain: "grades" },
            });
            return id ? "Envoyée (canal : Notifications Kolybri)" : "Échec";
        });

    const handleCaptureBaseline = () =>
        runWithFeedback("Baseline", async () => {
            const res = await runNotificationSync({
                source: "baseline",
                ignoreEnabledFlag: true,
                baselineOnly: true,
            });
            return `Capturée (${res.baselineDomains.join(", ") || "aucun domaine"})`;
        });

    const handleSimulateNewGrade = () =>
        runWithFeedback("Nouvelle note", async () => {
            await ensureBaselineReady("grades");
            injectGuestNewGrade();
            const res = await runNotificationSync({
                source: "manual",
                ignoreEnabledFlag: true,
            });
            return res.notifiedDomains.includes("grades")
                ? "Notif note envoyée"
                : `Statut: ${res.status}`;
        });

    const handleSimulateModifiedGrade = () =>
        runWithFeedback("Note modifiée", async () => {
            await ensureBaselineReady("grades");
            injectGuestModifiedGrade();
            const res = await runNotificationSync({
                source: "manual",
                ignoreEnabledFlag: true,
            });
            return res.notifiedDomains.includes("grades")
                ? "Notif modification envoyée"
                : `Statut: ${res.status}`;
        });

    const handleSimulateNewMessage = () =>
        runWithFeedback("Nouveau message", async () => {
            await ensureBaselineReady("messages");
            injectGuestNewMessage(false);
            const res = await runNotificationSync({
                source: "manual",
                ignoreEnabledFlag: true,
            });
            return res.notifiedDomains.includes("messages")
                ? "Notif messagerie envoyée"
                : `Statut: ${res.status}`;
        });

    const handleSimulateNewHomework = () =>
        runWithFeedback("Nouveau devoir", async () => {
            await ensureBaselineReady("homeworks");
            injectGuestNewHomework();
            const res = await runNotificationSync({
                source: "manual",
                ignoreEnabledFlag: true,
            });
            return res.notifiedDomains.includes("homeworks")
                ? "Notif devoir envoyée"
                : `Statut: ${res.status}`;
        });

    const handleSimulateCancelledCourse = () =>
        runWithFeedback("Cours annulé", async () => {
            await ensureBaselineReady("timetable");
            injectGuestCancelledCourse();
            const res = await runNotificationSync({
                source: "manual",
                ignoreEnabledFlag: true,
            });
            return res.notifiedDomains.includes("timetable")
                ? "Notif cours annulé envoyée"
                : `Aucun cours restant à annuler (${res.status})`;
        });

    const handleSimulateSessionExpired = () =>
        runWithFeedback("Session expirée", async () => {
            setSessionExpiredNotified(false);
            const sent = await notifySessionExpiredOnce();
            return sent ? "Notif reconnexion envoyée" : "Déjà notifiée";
        });

    const handleReset = () => {
        clearAllSnapshots();
        resetGuestNotificationsSimulations();
        setStatusMessage("Snapshots MMKV et simulations réinitialisés");
    };

    const buttons = [
        {
            label: "🔔 Tester une notification immédiate (→ Notes)",
            onPress: handleTestImmediate,
            bg: "rgba(58, 146, 253, 0.2)",
            color: "#60A5FA",
        },
        {
            label: "📸 Capturer Snapshot initial (Baseline)",
            onPress: handleCaptureBaseline,
            bg: "rgba(148, 163, 184, 0.2)",
            color: "#CBD5E1",
        },
        {
            label: "📝 Simuler Nouvelle Note + Sync",
            onPress: handleSimulateNewGrade,
            bg: "rgba(99, 102, 241, 0.2)",
            color: "#818CF8",
        },
        {
            label: "✏️ Simuler Note Modifiée + Sync",
            onPress: handleSimulateModifiedGrade,
            bg: "rgba(139, 92, 246, 0.2)",
            color: "#A78BFA",
        },
        {
            label: "💬 Simuler Nouveau Message Non Lu + Sync",
            onPress: handleSimulateNewMessage,
            bg: "rgba(14, 165, 233, 0.2)",
            color: "#38BDF8",
        },
        {
            label: "📚 Simuler Nouveau Devoir + Sync",
            onPress: handleSimulateNewHomework,
            bg: "rgba(245, 158, 11, 0.2)",
            color: "#FBBF24",
        },
        {
            label: "📅 Simuler Cours Annulé + Sync",
            onPress: handleSimulateCancelledCourse,
            bg: "rgba(239, 68, 68, 0.2)",
            color: "#F87171",
        },
        {
            label: "🔐 Simuler Notification Session Expirée",
            onPress: handleSimulateSessionExpired,
            bg: "rgba(249, 115, 22, 0.2)",
            color: "#FB923C",
        },
        {
            label: "🔄 Reset Snapshots & Simulations",
            onPress: handleReset,
            bg: "rgba(16, 185, 129, 0.2)",
            color: "#34D399",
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
