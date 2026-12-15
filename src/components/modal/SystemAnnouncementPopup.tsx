import { useSettingsStore } from "@/hooks/useSettingsStore";
import { useTheme } from "@/hooks/useThemeStore";
import { useWhatsNewStore } from "@/hooks/useWhatsNew";
import { openBatteryOptimizationSettings } from "@/services/notifications/batteryStatus";
import { registerBackgroundNotificationTask } from "@/services/notifications/backgroundNotificationTask";
import { requestNotificationPermissions } from "@/services/notifications/notificationService";
import { runNotificationSync } from "@/services/notifications/notificationSyncManager";
import Constants from "expo-constants";
import { useState, type ReactNode } from "react";
import { Pressable, Share, View } from "react-native";
import { Text } from "../core";
import { WinnerBadgeLottie } from "../lottie";
import { NotificationMascot } from "../svg";

export interface PeekingVisualProps {
    size: number;
    clipRatio?: number;
    position?: "top" | "bottom";
    children: ReactNode;
}

export function PeekingVisual({
    size,
    clipRatio = 0.72,
    position = "top",
    children,
}: PeekingVisualProps) {
    const visibleHeight = Math.round(size * clipRatio);
    return (
        <View
            pointerEvents="none"
            style={{
                height: visibleHeight,
                width: size,
                overflow: "hidden",
                alignItems: "center",
                justifyContent: position === "top" ? "flex-start" : "flex-end",
                marginBottom: position === "top" ? -2 : 0,
                marginTop: position === "bottom" ? -2 : 0,
                zIndex: 1,
            }}
        >
            {children}
        </View>
    );
}

interface SystemPopupCardProps {
    icon?: ReactNode;
    topVisual?: ReactNode;
    bottomVisual?: ReactNode;
    containerStyle?: object;
    title: string;
    description: string;
    primaryLabel: string;
    onPrimaryPress: () => void;
    primaryDisabled?: boolean;
    secondaryLabel?: string;
    onSecondaryPress: () => void;
    secondaryDisabled?: boolean;
}

function SystemPopupCard({
    icon,
    topVisual,
    bottomVisual,
    containerStyle,
    title,
    description,
    primaryLabel,
    onPrimaryPress,
    primaryDisabled = false,
    secondaryLabel = "Plus tard",
    onSecondaryPress,
    secondaryDisabled = false,
}: SystemPopupCardProps) {
    const { colors } = useTheme();

    return (
        <View
            style={[
                { width: "100%", maxWidth: 340, alignItems: "center" },
                containerStyle,
            ]}
        >
            {topVisual}
            <View
                style={{
                    backgroundColor: colors.surface.default,
                    borderRadius: 22,
                    padding: 24,
                    width: "100%",
                    alignItems: "center",
                    zIndex: 2,
                }}
            >
                {icon ? (
                    <View
                        style={{
                            justifyContent: "center",
                            alignItems: "center",
                            marginBottom: 16,
                        }}
                    >
                        {icon}
                    </View>
                ) : null}

                <Text
                    preset="heading.section"
                    size={18}
                    weight="bold"
                    align="center"
                    style={{ marginBottom: 8 }}
                >
                    {title}
                </Text>

                <Text
                    preset="body.md"
                    color={colors.text.secondary}
                    align="center"
                    style={{ marginBottom: 24 }}
                >
                    {description}
                </Text>

                <Pressable
                    disabled={primaryDisabled}
                    style={({ pressed }) => ({
                        backgroundColor: colors.brand.primary,
                        paddingVertical: 13,
                        paddingHorizontal: 32,
                        borderRadius: 12,
                        width: "100%",
                        alignItems: "center",
                        marginBottom: 14,
                        opacity: pressed || primaryDisabled ? 0.8 : 1,
                    })}
                    onPress={onPrimaryPress}
                >
                    <Text preset="control.md" color={colors.text.onBrand}>
                        {primaryLabel}
                    </Text>
                </Pressable>

                <Pressable
                    onPress={onSecondaryPress}
                    disabled={secondaryDisabled}
                    hitSlop={8}
                    style={{ opacity: secondaryDisabled ? 0.25 : 0.4 }}
                >
                    <Text preset="control.sm">{secondaryLabel}</Text>
                </Pressable>
            </View>
            {bottomVisual}
        </View>
    );
}

export interface SharePopupProps {
    navigation?: { canGoBack: () => boolean; goBack: () => void };
    dismiss?: () => void;
    embedded?: boolean;
}

export function SharePopup({
    navigation,
    dismiss,
    embedded = false,
}: SharePopupProps) {
    const handleClose = () => {
        if (dismiss) {
            dismiss();
            return;
        }
        if (navigation?.canGoBack()) {
            navigation.goBack();
        }
    };

    const handleShare = async () => {
        try {
            const url =
                Constants.expoConfig?.android?.playStoreUrl ??
                "https://play.google.com/store/apps/details?id=org.kolybri.app";

            await Share.share({
                message: `J'utilise cette app pour suivre mes cours, notes et devoirs. Tu peux la télécharger ici : ${url}`,
                url,
            });

            handleClose();
        } catch (error) {
            console.error(error);
            handleClose();
        }
    };

    const card = (
        <SystemPopupCard
            icon={
                <WinnerBadgeLottie
                    loop={false}
                    autoPlay
                    speed={0.65}
                    style={{ width: 90, aspectRatio: 1 }}
                />
            }
            title="Fais gagner du temps à tes camarades"
            description="Plus vous êtes nombreux à utiliser l'app, plus elle est utile pour toute la classe : notes, emploi du temps et devoirs au même endroit."
            primaryLabel="Partager avec ma classe"
            onPrimaryPress={handleShare}
            onSecondaryPress={handleClose}
        />
    );

    if (embedded) {
        return card;
    }

    return (
        <View
            style={{
                flex: 1,
                // Intentional fixed dark scrim for modal backdrop
                backgroundColor: "rgba(0,0,0,0.5)",
                justifyContent: "center",
                alignItems: "center",
                paddingHorizontal: 24,
            }}
        >
            {card}
        </View>
    );
}

const MASCOT_SIZE = 280;
// In notification-modal.svg (400x400), the beak ends at y=272; clipping at 70% (280/400) cuts cleanly just below the eyes & beak
const MASCOT_VISIBLE_HEIGHT = Math.round(MASCOT_SIZE * 0.72);

function MascotPopupCard(
    props: Omit<SystemPopupCardProps, "containerStyle" | "topVisual">
) {
    return (
        <SystemPopupCard
            {...props}
            containerStyle={{ marginBottom: MASCOT_VISIBLE_HEIGHT / 2 }}
            topVisual={
                <PeekingVisual size={MASCOT_SIZE} clipRatio={0.72}>
                    <NotificationMascot size={MASCOT_SIZE} />
                </PeekingVisual>
            }
        />
    );
}

export function NotificationPromptPopup({ dismiss }: { dismiss: () => void }) {
    const [requesting, setRequesting] = useState(false);

    const handleEnable = async () => {
        if (requesting) return;
        setRequesting(true);
        try {
            const granted = await requestNotificationPermissions();
            useWhatsNewStore.getState().setOsPermissionGranted(granted);
            useSettingsStore.getState().updateNotifications({
                enabled: granted,
                hasPromptedNotifications: true,
            });
            useWhatsNewStore.getState().setTestItem(null);

            if (granted) {
                registerBackgroundNotificationTask().catch(() => undefined);
                runNotificationSync({
                    source: "baseline",
                    baselineOnly: true,
                }).catch(() => undefined);
            }
        } finally {
            setRequesting(false);
        }
    };

    return (
        <MascotPopupCard
            title="Notifications Kolybri"
            description="Reçois des notifications locales pour tes nouvelles notes, messages non lus et changements d'emploi du temps, directement sur ton téléphone sans serveur externe."
            primaryLabel={requesting ? "Activation..." : "Activer"}
            onPrimaryPress={handleEnable}
            primaryDisabled={requesting}
            onSecondaryPress={dismiss}
            secondaryDisabled={requesting}
        />
    );
}

export function BatteryOptimizationPopup({
    dismiss,
}: {
    dismiss: () => void;
}) {
    const handleOpenSettings = () => {
        useSettingsStore.getState().updateNotifications({
            hasPromptedBatteryOptimization: true,
        });
        useWhatsNewStore.getState().setTestItem(null);
        openBatteryOptimizationSettings().catch(() => undefined);
    };

    return (
        <MascotPopupCard
            title="Autoriser l'arrière-plan"
            description="L'économie d'énergie ou une restriction batterie est active sur ton téléphone. Pour recevoir tes notifications à coup sûr, cherche Kolybri dans les paramètres et passe-la en « Non restreinte »."
            primaryLabel="Ouvrir les paramètres"
            onPrimaryPress={handleOpenSettings}
            onSecondaryPress={dismiss}
        />
    );
}

export default SharePopup;
