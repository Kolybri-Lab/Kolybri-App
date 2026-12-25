import { ExpressivePressable } from "@/components/ui";
import { useSettingsStore } from "@/hooks/useSettingsStore";
import { useTheme } from "@/hooks/useThemeStore";
import { useWhatsNewStore } from "@/hooks/useWhatsNew";
import { openBatteryOptimizationSettings } from "@/services/notifications/batteryStatus";
import { registerBackgroundNotificationTask } from "@/services/notifications/backgroundNotificationTask";
import { requestNotificationPermissions } from "@/services/notifications/notificationService";
import { runNotificationSync } from "@/services/notifications/notificationSyncManager";
import { withAlpha } from "@/themes/color";
import { useResponsive } from "@/themes/responsive";
import { getTintAlpha, radius, spacing, touchTarget } from "@/themes/tokens";
import Constants from "expo-constants";
import { memo, useState, type ReactNode } from "react";
import {
    ScrollView,
    Share,
    StyleSheet,
    View,
    type StyleProp,
    type ViewStyle,
} from "react-native";
import { Text } from "../core";
import { WinnerBadgeLottie } from "../lottie";
import { NotificationMascot } from "../svg";

export interface PopupChangeItem {
    type?: string;
    text?: string;
}

export interface PeekingVisualProps {
    size: number;
    clipRatio?: number;
    position?: "top" | "bottom";
    children: ReactNode;
}

export interface SystemPopupCardProps {
    icon?: ReactNode;
    topVisual?: ReactNode;
    bottomVisual?: ReactNode;
    containerStyle?: StyleProp<ViewStyle>;
    title: string;
    badge?: string;
    subtitle?: string;
    description?: string;
    changes?: PopupChangeItem[];
    errorMessage?: string | null;
    primaryLabel: string;
    primaryIcon?: ReactNode;
    onPrimaryPress: () => void;
    primaryDisabled?: boolean;
    secondaryLabel?: string;
    onSecondaryPress?: () => void;
    secondaryDisabled?: boolean;
}

export interface SharePopupProps {
    navigation?: { canGoBack: () => boolean; goBack: () => void };
    dismiss?: () => void;
    embedded?: boolean;
}

interface ChangeBadgeStyle {
    label: string;
    bg: string;
    text: string;
}

interface PromptPopupProps {
    dismiss: () => void;
}

const DEFAULT_PLAY_STORE_URL =
    "https://play.google.com/store/apps/details?id=org.kolybri.app";
const MASCOT_SIZE = 280;
const MASCOT_CLIP_RATIO = 0.72;
// In notification-modal.svg (400x400), the beak ends at y=272; clipping at 72% cuts cleanly just below the eyes & beak
const MASCOT_VISIBLE_HEIGHT = Math.round(MASCOT_SIZE * MASCOT_CLIP_RATIO);

const CHANGE_BADGE_MAP: Record<string, ChangeBadgeStyle> = {
    new: {
        label: "Nouveau",
        bg: "rgba(16, 185, 129, 0.12)",
        text: "#10B981",
    },
    improved: {
        label: "Amélioration",
        bg: "rgba(59, 130, 246, 0.12)",
        text: "#3B82F6",
    },
    fix: {
        label: "Correctif",
        bg: "rgba(245, 158, 11, 0.12)",
        text: "#F59E0B",
    },
};

function getChangeBadgeStyle(
    type: string | undefined,
    mutedSurface: string,
    secondaryText: string
): ChangeBadgeStyle {
    if (type && CHANGE_BADGE_MAP[type]) {
        return CHANGE_BADGE_MAP[type];
    }
    return {
        label: type || "Autre",
        bg: mutedSurface,
        text: secondaryText,
    };
}

const ChangeRow = memo(function ChangeRow({
    change,
    mutedSurface,
    secondaryText,
}: {
    change: PopupChangeItem;
    mutedSurface: string;
    secondaryText: string;
}) {
    const badgeStyle = getChangeBadgeStyle(
        change.type,
        mutedSurface,
        secondaryText
    );
    return (
        <View style={styles.changeRow}>
            <View
                style={[styles.changeBadge, { backgroundColor: badgeStyle.bg }]}
            >
                <Text preset="label.sm" emphasized color={badgeStyle.text}>
                    {badgeStyle.label}
                </Text>
            </View>
            <Text
                preset="body.sm"
                color={secondaryText}
                style={styles.flexOne}
            >
                {change.text}
            </Text>
        </View>
    );
});

export function PeekingVisual({
    size,
    clipRatio = MASCOT_CLIP_RATIO,
    position = "top",
    children,
}: PeekingVisualProps) {
    const isTop = position === "top";
    return (
        <View
            pointerEvents="none"
            style={[
                styles.peekingVisual,
                {
                    height: Math.round(size * clipRatio),
                    width: size,
                    justifyContent: isTop ? "flex-start" : "flex-end",
                    marginBottom: isTop ? -2 : 0,
                    marginTop: isTop ? 0 : -2,
                },
            ]}
        >
            {children}
        </View>
    );
}

export function SystemPopupCard({
    icon,
    topVisual,
    bottomVisual,
    containerStyle,
    title,
    badge,
    subtitle,
    description,
    changes,
    errorMessage,
    primaryLabel,
    primaryIcon,
    onPrimaryPress,
    primaryDisabled = false,
    secondaryLabel = "Plus tard",
    onSecondaryPress,
    secondaryDisabled = false,
}: SystemPopupCardProps) {
    const { colors, isDark } = useTheme();
    const { modalMaxW } = useResponsive();
    const tint = getTintAlpha(isDark);
    const hasChanges = Boolean(changes && changes.length > 0);
    const hasBodyContent = Boolean(subtitle || description || hasChanges);

    return (
        <View style={[styles.container, { maxWidth: modalMaxW }, containerStyle]}>
            {topVisual}
            <View
                style={[
                    styles.card,
                    { backgroundColor: colors.surface.default },
                ]}
            >
                {icon ? <View style={styles.iconContainer}>{icon}</View> : null}

                <Text
                    preset="title.lg"
                    emphasized
                    align="center"
                    style={styles.title}
                >
                    {title}
                </Text>

                {badge ? (
                    <View
                        style={[
                            styles.badge,
                            {
                                backgroundColor: withAlpha(
                                    colors.brand.primary,
                                    tint.soft
                                ),
                            },
                        ]}
                    >
                        <Text
                            preset="label.md"
                            emphasized
                            color={colors.brand.primary}
                        >
                            {badge}
                        </Text>
                    </View>
                ) : null}

                {hasBodyContent ? (
                    <ScrollView
                        style={[
                            styles.bodyScroll,
                            { marginBottom: errorMessage ? spacing.smMd : spacing.lg },
                        ]}
                        contentContainerStyle={[
                            styles.bodyContent,
                            { alignItems: hasChanges ? "stretch" : "center" },
                        ]}
                        showsVerticalScrollIndicator={false}
                    >
                        {subtitle ? (
                            <Text preset="title.md" emphasized align="center">
                                {subtitle}
                            </Text>
                        ) : null}

                        {hasChanges
                            ? changes?.map((change, index) => (
                                  <ChangeRow
                                      key={index}
                                      change={change}
                                      mutedSurface={colors.surface.muted}
                                      secondaryText={colors.text.secondary}
                                  />
                              ))
                            : null}

                        {!hasChanges && description ? (
                            <Text
                                preset="body.md"
                                color={colors.text.secondary}
                                align="center"
                            >
                                {description}
                            </Text>
                        ) : null}
                    </ScrollView>
                ) : null}

                {errorMessage ? (
                    <Text
                        preset="body.sm"
                        color={colors.state.warning}
                        align="center"
                        style={styles.errorText}
                    >
                        {errorMessage}
                    </Text>
                ) : null}

                <ExpressivePressable
                    variant="button"
                    rippleColor={colors.text.onBrand}
                    disabled={primaryDisabled}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: primaryDisabled }}
                    style={[
                        styles.primaryButton,
                        {
                            backgroundColor: colors.brand.primary,
                            marginBottom: onSecondaryPress ? spacing.smMd : 0,
                        },
                    ]}
                    onPress={onPrimaryPress}
                >
                    <Text
                        preset="label.lg"
                        emphasized
                        color={colors.text.onBrand}
                        oneLine
                        style={styles.flexShrinkOne}
                    >
                        {primaryLabel}
                    </Text>
                    {primaryIcon ? (
                        <View style={styles.flexShrinkZero}>{primaryIcon}</View>
                    ) : null}
                </ExpressivePressable>

                {onSecondaryPress ? (
                    <ExpressivePressable
                        variant="chip"
                        radiusMorph={false}
                        accessibilityRole="button"
                        onPress={onSecondaryPress}
                        disabled={secondaryDisabled}
                        hitSlop={spacing.sm}
                        style={styles.secondaryButton}
                    >
                        <Text
                            preset="label.lg"
                            color={colors.text.secondary}
                        >
                            {secondaryLabel}
                        </Text>
                    </ExpressivePressable>
                ) : null}
            </View>
            {bottomVisual}
        </View>
    );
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
                DEFAULT_PLAY_STORE_URL;

            await Share.share({
                message: `J'utilise cette app pour suivre mes cours, notes et devoirs. Tu peux la télécharger ici : ${url}`,
                url,
            });
        } catch (error) {
            console.error(error);
        } finally {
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
                    style={styles.winnerBadge}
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

    return <View style={styles.shareBackdrop}>{card}</View>;
}

export function MascotPopupCard({
    mascot,
    ...props
}: Omit<SystemPopupCardProps, "containerStyle" | "topVisual"> & {
    mascot?: ReactNode;
}) {
    return (
        <SystemPopupCard
            {...props}
            containerStyle={styles.mascotContainer}
            topVisual={
                <PeekingVisual size={MASCOT_SIZE} clipRatio={MASCOT_CLIP_RATIO}>
                    {mascot ?? <NotificationMascot size={MASCOT_SIZE} />}
                </PeekingVisual>
            }
        />
    );
}

export function NotificationPromptPopup({ dismiss }: PromptPopupProps) {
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

export function BatteryOptimizationPopup({ dismiss }: PromptPopupProps) {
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

const styles = StyleSheet.create({
    peekingVisual: {
        overflow: "hidden",
        alignItems: "center",
        zIndex: 1,
    },
    container: {
        width: "100%",
        maxHeight: "88%",
        alignItems: "center",
    },
    card: {
        borderRadius: radius.modal,
        padding: spacing.lg,
        width: "100%",
        alignItems: "center",
        flexShrink: 1,
        zIndex: 2,
    },
    iconContainer: {
        justifyContent: "center",
        alignItems: "center",
        marginBottom: spacing.md,
    },
    title: {
        marginBottom: spacing.sm,
    },
    badge: {
        paddingHorizontal: spacing.smMd,
        paddingVertical: spacing.xxs,
        borderRadius: radius.pill,
        marginBottom: spacing.smMd,
    },
    bodyScroll: {
        width: "100%",
        flexShrink: 1,
        maxHeight: 220,
    },
    bodyContent: {
        gap: spacing.sm,
    },
    changeRow: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: spacing.sm,
    },
    changeBadge: {
        paddingVertical: spacing.xxs,
        paddingHorizontal: spacing.sm,
        borderRadius: radius.sm,
        marginTop: 1,
    },
    errorText: {
        marginBottom: spacing.md,
    },
    primaryButton: {
        minHeight: touchTarget.comfortable,
        paddingVertical: spacing.smMd,
        paddingHorizontal: spacing.lg,
        borderRadius: radius.input,
        width: "100%",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: spacing.sm,
    },
    secondaryButton: {
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs,
        borderRadius: radius.pill,
    },
    flexOne: {
        flex: 1,
    },
    flexShrinkOne: {
        flexShrink: 1,
    },
    flexShrinkZero: {
        flexShrink: 0,
    },
    winnerBadge: {
        width: 90,
        aspectRatio: 1,
    },
    shareBackdrop: {
        flex: 1,
        // Intentional fixed dark scrim for modal backdrop
        backgroundColor: "rgba(0,0,0,0.5)",
        justifyContent: "center",
        alignItems: "center",
        paddingHorizontal: spacing.lg,
    },
    mascotContainer: {
        marginBottom: MASCOT_VISIBLE_HEIGHT / 2,
    },
});

export default SharePopup;
