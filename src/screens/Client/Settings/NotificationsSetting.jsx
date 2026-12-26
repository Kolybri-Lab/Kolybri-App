import { Section, Selector, Switch, Text } from "@/components";
import {
    GradesIcon,
    HomeworksIcon,
    MessagingIcon,
    TimetableIcon,
} from "@/components/svg";
import { ExpressivePressable } from "@/components/ui";
import {
    ALLOWED_NOTIFICATION_INTERVALS,
    useSettingsStore,
} from "@/hooks/useSettingsStore";
import { useTheme } from "@/hooks/useThemeStore";
import { useWhatsNewStore } from "@/hooks/useWhatsNew";
import {
    BACKGROUND_NOTIFICATION_TASK,
    waitForPendingTaskOps,
} from "@/services/notifications/backgroundNotificationTask";
import { getBatteryRestrictionStatusAsync } from "@/services/notifications/batteryStatus";
import {
    getNotificationPermissionStatus,
    requestNotificationPermissions,
} from "@/services/notifications/notificationService";
import { runNotificationSync } from "@/services/notifications/notificationSyncManager";
import { withAlpha } from "@/themes/color";
import {
    getTintAlpha,
    iconSize,
    radius,
    spacing,
    touchTarget,
} from "@/themes/tokens";
import dayjs from "dayjs";
import * as Notifications from "expo-notifications";
import * as TaskManager from "expo-task-manager";
import { BatteryCharging, Bell, RefreshCw } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Alert, AppState, Linking, Platform, View } from "react-native";
import SettingSectionLayout from "./components/SettingSectionLayout";

const ICON_SIZE = 18;

export default function NotificationsScreen({ route }) {
    const label = route?.params?.label || "Notifications";
    const { colors, isDark } = useTheme();
    const tint = getTintAlpha(isDark);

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
    const [batteryStatus, setBatteryStatus] = useState(undefined);
    const [isSyncing, setIsSyncing] = useState(false);

    const refreshDiagnostics = useCallback(async () => {
        try {
            await waitForPendingTaskOps();
            const [permStatus, registered, battery] = await Promise.all([
                getNotificationPermissionStatus(),
                TaskManager.isTaskRegisteredAsync(BACKGROUND_NOTIFICATION_TASK),
                getBatteryRestrictionStatusAsync(),
            ]);
            setPermissionGranted(
                permStatus === Notifications.PermissionStatus.GRANTED
            );
            setTaskRegistered(registered);
            setBatteryStatus(battery);
        } catch {
            // Keep previous diagnostic values on error
        }
    }, []);

    useEffect(() => {
        refreshDiagnostics();
        const sub = AppState.addEventListener("change", (next) => {
            if (next === "active") refreshDiagnostics();
        });
        return () => sub.remove();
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
            <View style={{ gap: spacing.sectionGap, paddingBottom: spacing.xl }}>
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
                    onPress={() => handleToggleEnabled(!enabled)}
                    index={0}
                    totalLength={1}
                >
                    <Switch
                        value={enabled}
                        onValueChange={handleToggleEnabled}
                    />
                </Section>

                {/* Fréquence de vérification */}
                <View
                    style={{
                        gap: spacing.tileGap,
                        opacity: enabled ? 1 : 0.45,
                        zIndex: 20,
                        alignItems: "flex-start",
                    }}
                >
                    <Text
                        preset="title.sm"
                        emphasized
                        uppercase
                        color={colors.text.primary}
                        style={{ paddingHorizontal: spacing.sm }}
                    >
                        Fréquence de vérification
                    </Text>
                    <View style={{ marginTop: spacing.xs }}>
                        <Selector
                            type="dropdown"
                            options={ALLOWED_NOTIFICATION_INTERVALS}
                            value={selectedInterval}
                            minWidth={200}
                            disabled={!enabled}
                            onSelect={handleSelectInterval}
                        />
                    </View>
                    <Text
                        preset="body.sm"
                        color={colors.text.secondary}
                        style={{
                            marginTop: spacing.xs,
                            paddingHorizontal: spacing.sm,
                        }}
                    >
                        Android optimise l'heure exacte selon la batterie et le réseau (minimum 20 minutes).
                    </Text>
                </View>

                {/* Catégories surveillées */}
                <View style={{ gap: spacing.tileGap, opacity: enabled ? 1 : 0.45 }}>
                    <Text
                        preset="title.sm"
                        emphasized
                        uppercase
                        color={colors.text.primary}
                        style={{ paddingHorizontal: spacing.sm }}
                    >
                        Catégories surveillées
                    </Text>
                    <View
                        style={{ gap: spacing.tileGap }}
                        pointerEvents={enabled ? "auto" : "none"}
                    >
                        {domainSettings.map((item, index) => (
                            <Section
                                key={item.key}
                                label={item.label}
                                icon={item.icon}
                                onPress={() =>
                                    setDomainEnabled(item.key, !item.value)
                                }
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
                        borderRadius: radius.card,
                        padding: spacing.md,
                        gap: spacing.sm,
                    }}
                >
                    <Text preset="title.md" emphasized>
                        État du service
                    </Text>
                    <View style={{ gap: spacing.xs }}>
                        <Text preset="body.sm" color={colors.text.secondary}>
                            Permission Android :{" "}
                            {permissionGranted === null
                                ? "Vérification..."
                                : permissionGranted
                                  ? "Accordée"
                                  : "Refusée"}
                        </Text>
                        <Text preset="body.sm" color={colors.text.secondary}>
                            Tâche en arrière-plan :{" "}
                            {taskRegistered === null
                                ? "Vérification..."
                                : taskRegistered
                                  ? "Active"
                                  : "Inactive"}
                        </Text>
                        <Text preset="body.sm" color={colors.text.secondary}>
                            Dernière vérification : {formattedLastSync}
                        </Text>
                    </View>

                    <ExpressivePressable
                        variant="button"
                        disabled={isSyncing}
                        onPress={handleManualSync}
                        accessibilityRole="button"
                        accessibilityState={{ disabled: isSyncing }}
                        style={{
                            marginTop: spacing.xs,
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: spacing.sm,
                            minHeight: touchTarget.min,
                            borderRadius: radius.input,
                            backgroundColor: withAlpha(
                                colors.brand.primary,
                                tint.soft
                            ),
                        }}
                    >
                        <RefreshCw
                            size={iconSize.sm}
                            color={colors.brand.primary}
                        />
                        <Text
                            preset="label.lg"
                            emphasized
                            color={colors.brand.primary}
                        >
                            {isSyncing
                                ? "Vérification en cours..."
                                : "Vérifier maintenant"}
                        </Text>
                    </ExpressivePressable>
                </View>

                {/* Optimisation de la batterie */}
                {Platform.OS === "android" && (
                    <View
                        style={{
                            backgroundColor: colors.surface.default,
                            borderRadius: radius.card,
                            padding: spacing.md,
                            gap: spacing.sm,
                        }}
                    >
                        <Text preset="title.md" emphasized>
                            Optimisation de la batterie
                        </Text>
                        <View style={{ gap: spacing.xs }}>
                            <Text preset="body.sm" color={colors.text.secondary}>
                                État actuel :{" "}
                                {batteryStatus === undefined
                                    ? "Vérification..."
                                    : batteryStatus === null
                                      ? "Indisponible (recompilation requise)"
                                      : batteryStatus.isBackgroundRestricted
                                        ? "Restreinte (arrière-plan bloqué)"
                                        : batteryStatus.isIgnoringBatteryOptimizations
                                          ? "Non restreinte"
                                          : "Optimisée"}
                            </Text>
                            {batteryStatus != null && (
                                <Text
                                    preset="body.sm"
                                    color={colors.text.secondary}
                                >
                                    Économie d'énergie :{" "}
                                    {batteryStatus.isPowerSaveMode
                                        ? "Activée"
                                        : "Désactivée"}
                                </Text>
                            )}
                            {batteryStatus?.isBlocked && (
                                <Text
                                    preset="body.sm"
                                    color={colors.state.warning}
                                >
                                    Les notifications peuvent être bloquées en arrière-plan.
                                </Text>
                            )}
                        </View>
                        {batteryStatus != null &&
                            !batteryStatus.isIgnoringBatteryOptimizations && (
                                <ExpressivePressable
                                    variant="button"
                                    onPress={() => {
                                        useWhatsNewStore
                                            .getState()
                                            .setTestItem({
                                                kind: "battery_optimization_prompt",
                                            });
                                    }}
                                    accessibilityRole="button"
                                    style={{
                                        marginTop: spacing.xs,
                                        flexDirection: "row",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        gap: spacing.sm,
                                        minHeight: touchTarget.min,
                                        borderRadius: radius.input,
                                        backgroundColor: withAlpha(
                                            colors.brand.primary,
                                            tint.soft
                                        ),
                                    }}
                                >
                                    <BatteryCharging
                                        size={iconSize.sm}
                                        color={colors.brand.primary}
                                    />
                                    <Text
                                        preset="label.lg"
                                        emphasized
                                        color={colors.brand.primary}
                                    >
                                        Passer en Non restreinte
                                    </Text>
                                </ExpressivePressable>
                            )}
                    </View>
                )}
            </View>
        </SettingSectionLayout>
    );
}
