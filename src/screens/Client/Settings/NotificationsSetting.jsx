import { Section, Selector, Switch, Text } from "@/components";
import {
    GradesIcon,
    HomeworksIcon,
    MessagingIcon,
    TimetableIcon,
} from "@/components/svg";
import {
    ALLOWED_NOTIFICATION_INTERVALS,
    useSettingsStore,
} from "@/hooks/useSettingsStore";
import { useTheme } from "@/hooks/useThemeStore";
import {
    BACKGROUND_NOTIFICATION_TASK,
    waitForPendingTaskOps,
} from "@/services/notifications/backgroundNotificationTask";
import {
    getNotificationPermissionStatus,
    requestNotificationPermissions,
} from "@/services/notifications/notificationService";
import {
    getLastSyncDebugInfo,
    isDebugNotifyEverySyncEnabled,
    setDebugNotifyEverySyncEnabled,
} from "@/services/notifications/notificationSnapshotStorage";
import { runNotificationSync } from "@/services/notifications/notificationSyncManager";
import { withAlpha } from "@/themes/color";
import dayjs from "dayjs";
import * as Notifications from "expo-notifications";
import * as TaskManager from "expo-task-manager";
import { Bell, RefreshCw } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Alert, Linking, Pressable, View } from "react-native";
import SettingSectionLayout from "./components/SettingSectionLayout";

const ICON_SIZE = 18;

export default function NotificationsScreen({ route }) {
    const label = route?.params?.label || "Notifications";
    const { colors } = useTheme();

    const enabled = useSettingsStore((state) => state.notifications.enabled);
    const intervalMinutes = useSettingsStore(
        (state) => state.notifications.intervalMinutes
    );
    const domains = useSettingsStore((state) => state.notifications.domains);
    const lastSyncAt = useSettingsStore(
        (state) => state.notifications.lastSyncAt
    );

    const updateNotifications = useSettingsStore(
        (state) => state.updateNotifications
    );
    const setDomainEnabled = useSettingsStore(
        (state) => state.setNotificationDomainEnabled
    );

    const [permissionGranted, setPermissionGranted] = useState(null);
    const [taskRegistered, setTaskRegistered] = useState(null);
    const [lastDebugInfo, setLastDebugInfo] = useState(() =>
        getLastSyncDebugInfo()
    );
    const [debugNotifyEverySync, setDebugNotifyEverySync] = useState(() =>
        isDebugNotifyEverySyncEnabled()
    );
    const [isSyncing, setIsSyncing] = useState(false);

    const refreshDiagnostics = useCallback(async () => {
        try {
            await waitForPendingTaskOps();
            const [permStatus, registered] = await Promise.all([
                getNotificationPermissionStatus(),
                TaskManager.isTaskRegisteredAsync(BACKGROUND_NOTIFICATION_TASK),
            ]);
            setPermissionGranted(
                permStatus === Notifications.PermissionStatus.GRANTED
            );
            setTaskRegistered(registered);
            setLastDebugInfo(getLastSyncDebugInfo());
        } catch {
            // Keep previous diagnostic values on error
        }
    }, []);

    useEffect(() => {
        refreshDiagnostics();
    }, [refreshDiagnostics, enabled, intervalMinutes]);

    const handleToggleEnabled = useCallback(
        async (nextValue) => {
            if (!nextValue) {
                updateNotifications({ enabled: false });
                return;
            }

            const granted = await requestNotificationPermissions();
            if (!granted) {
                setPermissionGranted(false);
                Alert.alert(
                    "Permission requise",
                    "Autorisez les notifications dans les paramètres Android pour recevoir vos alertes Kolybri.",
                    [
                        { text: "Annuler", style: "cancel" },
                        {
                            text: "Ouvrir les paramètres",
                            onPress: () => Linking.openSettings(),
                        },
                    ]
                );
                return;
            }

            updateNotifications({ enabled: true });

            // Capture baseline silently so the first WorkManager cycle only notifies new changes
            runNotificationSync({
                source: "baseline",
                baselineOnly: true,
            }).catch(() => undefined);
        },
        [updateNotifications]
    );

    const handleSelectInterval = useCallback(
        (option) => {
            if (!option?.id) return;
            updateNotifications({ intervalMinutes: option.id });
        },
        [updateNotifications]
    );

    const handleManualSync = useCallback(async () => {
        if (isSyncing) return;
        setIsSyncing(true);
        try {
            const res = await runNotificationSync({
                source: "manual",
                ignoreEnabledFlag: true,
            });
            await refreshDiagnostics();
            if (res.status === "auth_required") {
                Alert.alert(
                    "Reconnexion requise",
                    "Votre session a expiré. Reconnectez-vous pour synchroniser vos notifications."
                );
            } else if (res.status === "network_error") {
                Alert.alert(
                    "Erreur réseau",
                    "Impossible de joindre ÉcoleDirecte pour le moment."
                );
            } else if (Object.keys(res.errors || {}).length > 0) {
                const details = Object.entries(res.errors)
                    .map(([d, e]) => `${d}: ${e?.message || String(e)}`)
                    .join("\n");
                Alert.alert("Erreur partielle de synchronisation", details);
            }
        } finally {
            setIsSyncing(false);
        }
    }, [isSyncing, refreshDiagnostics]);

    const selectedInterval =
        ALLOWED_NOTIFICATION_INTERVALS.find(
            (item) => item.id === intervalMinutes
        ) || ALLOWED_NOTIFICATION_INTERVALS[2];

    const domainSettings = [
        {
            key: "grades",
            label: "Notes",
            icon: (
                <GradesIcon
                    color={withAlpha(colors.text.primary, 0.8)}
                    size={ICON_SIZE}
                />
            ),
            value: domains.grades,
        },
        {
            key: "messages",
            label: "Messages",
            icon: (
                <MessagingIcon
                    color={withAlpha(colors.text.primary, 0.8)}
                    size={ICON_SIZE}
                />
            ),
            value: domains.messages,
        },
        {
            key: "homeworks",
            label: "Devoirs",
            icon: (
                <HomeworksIcon
                    color={withAlpha(colors.text.primary, 0.8)}
                    size={ICON_SIZE}
                />
            ),
            value: domains.homeworks,
        },
        {
            key: "timetable",
            label: "Emploi du temps",
            icon: (
                <TimetableIcon
                    color={withAlpha(colors.text.primary, 0.8)}
                    size={ICON_SIZE}
                />
            ),
            value: domains.timetable,
        },
    ];

    const formattedLastSync = lastSyncAt
        ? dayjs(lastSyncAt).format("DD/MM/YYYY à HH:mm")
        : "Aucune vérification effectuée";

    return (
        <SettingSectionLayout
            label={label}
            subtitle="Vérification automatique en arrière-plan sur votre appareil"
        >
            <View style={{ gap: 24, paddingBottom: 32 }}>
                {/* Activation générale */}
                <Section
                    label="Activer les notifications"
                    icon={
                        <Bell
                            color={colors.text.primary}
                            size={ICON_SIZE}
                            opacity={0.8}
                        />
                    }
                    disabled
                    index={0}
                    totalLength={1}
                >
                    <Switch
                        value={enabled}
                        onValueChange={handleToggleEnabled}
                    />
                </Section>

                {/* Fréquence de vérification */}
                <View style={{ gap: 8, opacity: enabled ? 1 : 0.45, zIndex: 20 }}>
                    <Text
                        preset="label2"
                        color={withAlpha(colors.text.primary, 0.7)}
                    >
                        Fréquence de vérification
                    </Text>
                    <Selector
                        type="dropdown"
                        options={ALLOWED_NOTIFICATION_INTERVALS}
                        value={selectedInterval}
                        fontSize={16}
                        style={{ alignSelf: "flex-start" }}
                        disabled={!enabled}
                        onSelect={handleSelectInterval}
                    />
                    <Text
                        preset="caption"
                        color={withAlpha(colors.text.primary, 0.45)}
                    >
                        Android optimise l'heure exacte selon la batterie et le réseau (minimum 20 minutes).
                    </Text>
                </View>

                {/* Catégories surveillées */}
                <View style={{ gap: 8, opacity: enabled ? 1 : 0.45 }}>
                    <Text
                        preset="label2"
                        color={withAlpha(colors.text.primary, 0.7)}
                    >
                        Catégories surveillées
                    </Text>
                    <View
                        style={{ gap: 2 }}
                        pointerEvents={enabled ? "auto" : "none"}
                    >
                        {domainSettings.map((item, index) => (
                            <Section
                                key={item.key}
                                label={item.label}
                                icon={item.icon}
                                disabled
                                index={index}
                                totalLength={domainSettings.length}
                            >
                                <Switch
                                    value={item.value}
                                    onValueChange={(val) =>
                                        setDomainEnabled(item.key, val)
                                    }
                                />
                            </Section>
                        ))}
                    </View>
                </View>

                {/* État & Diagnostic */}
                <View
                    style={{
                        backgroundColor: colors.surface.default,
                        borderRadius: 16,
                        padding: 14,
                        gap: 8,
                    }}
                >
                    <Text
                        preset="label2"
                        color={withAlpha(colors.text.primary, 0.85)}
                    >
                        État du service
                    </Text>
                    <Text
                        preset="caption"
                        color={withAlpha(colors.text.primary, 0.6)}
                    >
                        Permission Android :{" "}
                        {permissionGranted === null
                            ? "Vérification..."
                            : permissionGranted
                              ? "Accordée"
                              : "Refusée"}
                    </Text>
                    <Text
                        preset="caption"
                        color={withAlpha(colors.text.primary, 0.6)}
                    >
                        Tâche en arrière-plan :{" "}
                        {taskRegistered === null
                            ? "Vérification..."
                            : taskRegistered
                              ? "Active"
                              : "Inactive"}
                    </Text>
                    <Text
                        preset="caption"
                        color={withAlpha(colors.text.primary, 0.6)}
                    >
                        Dernière vérification : {formattedLastSync}
                    </Text>
                    {lastDebugInfo && (
                        <Text
                            preset="caption"
                            color={withAlpha(colors.text.primary, 0.5)}
                        >
                            Dernier cycle ({lastDebugInfo.source}) :{" "}
                            {lastDebugInfo.status}
                            {Object.keys(lastDebugInfo.errors || {}).length > 0
                                ? ` • Erreurs: ${Object.entries(
                                      lastDebugInfo.errors
                                  )
                                      .map(([k, v]) => `${k}: ${v}`)
                                      .join(", ")}`
                                : ""}
                        </Text>
                    )}

                    <View
                        style={{
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                            marginTop: 4,
                        }}
                    >
                        <Text
                            preset="caption"
                            color={withAlpha(colors.text.primary, 0.7)}
                        >
                            Notifier à chaque cycle (debug)
                        </Text>
                        <Switch
                            value={debugNotifyEverySync}
                            onValueChange={(val) => {
                                setDebugNotifyEverySync(val);
                                setDebugNotifyEverySyncEnabled(val);
                            }}
                        />
                    </View>

                    <Pressable
                        disabled={isSyncing}
                        onPress={handleManualSync}
                        style={({ pressed }) => ({
                            marginTop: 6,
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 8,
                            paddingVertical: 10,
                            borderRadius: 12,
                            backgroundColor: withAlpha(
                                colors.brand.primary,
                                0.18
                            ),
                            opacity: pressed || isSyncing ? 0.6 : 1,
                        })}
                    >
                        <RefreshCw
                            size={15}
                            color={colors.brand.primary}
                        />
                        <Text
                            preset="label2"
                            color={colors.brand.primary}
                        >
                            {isSyncing
                                ? "Vérification en cours..."
                                : "Vérifier maintenant"}
                        </Text>
                    </Pressable>
                </View>
            </View>
        </SettingSectionLayout>
    );
}
