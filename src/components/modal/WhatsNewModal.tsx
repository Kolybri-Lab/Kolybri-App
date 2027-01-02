import { useTheme } from "@/hooks/useThemeStore";
import type { AnnouncementItem, WhatsNewItem } from "@/hooks/useWhatsNew";
import { iconSize, spacing } from "@/themes/tokens";
import { ClassicUpdateCard } from "@/updates/components/ClassicUpdateModal";
import { isInternalUrl, openUrl } from "@/utils/url";
import * as Application from "expo-application";
import Link from "lucide-react-native/icons/link";
import { type ReactNode } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import {
    BatteryOptimizationPopup,
    NotificationPromptPopup,
    SharePopup,
    SystemPopupCard,
} from "./SystemAnnouncementPopup";

interface WhatsNewModalProps {
    item: WhatsNewItem | null;
    dismiss: () => void;
    topVisual?: ReactNode;
    bottomVisual?: ReactNode;
}

interface AnnouncementPopupProps {
    announcement: AnnouncementItem;
    dismiss: () => void;
    topVisual?: ReactNode;
    bottomVisual?: ReactNode;
}

const noop = () => undefined;

function isBlockingWhatsNewItem(item: WhatsNewItem): boolean {
    return (
        item.kind === "notification_prompt" ||
        item.kind === "battery_optimization_prompt" ||
        item.kind === "app_update"
    );
}

function AnnouncementPopup({
    announcement,
    dismiss,
    topVisual,
    bottomVisual,
}: AnnouncementPopupProps) {
    const { colors } = useTheme();
    const link = announcement.link;
    const hasLink = Boolean(link);

    const handlePrimaryPress = () => {
        if (!link) {
            dismiss();
            return;
        }
        if (isInternalUrl(link.url)) {
            dismiss();
        }
        openUrl(link.url);
    };

    return (
        <SystemPopupCard
            topVisual={topVisual}
            bottomVisual={bottomVisual}
            title={announcement.title}
            badge={
                hasLink
                    ? undefined
                    : `v${Application.nativeApplicationVersion ?? "0.0.0"}`
            }
            description={announcement.message}
            primaryLabel={link?.label ?? "Fermer"}
            primaryIcon={
                hasLink ? (
                    <Link color={colors.text.onBrand} size={iconSize.sm} />
                ) : undefined
            }
            onPrimaryPress={handlePrimaryPress}
            secondaryLabel={hasLink ? "Fermer" : undefined}
            onSecondaryPress={hasLink ? dismiss : undefined}
        />
    );
}

export default function WhatsNewModal({
    item,
    dismiss,
    topVisual,
    bottomVisual,
}: WhatsNewModalProps) {
    const { colors } = useTheme();
    if (!item) return null;

    const isBlocking = isBlockingWhatsNewItem(item);

    const renderContent = () => {
        switch (item.kind) {
            case "notification_prompt":
                return <NotificationPromptPopup dismiss={dismiss} />;
            case "battery_optimization_prompt":
                return <BatteryOptimizationPopup dismiss={dismiss} />;
            case "share":
                return <SharePopup embedded dismiss={dismiss} />;
            case "app_update":
                return <ClassicUpdateCard />;
            case "announcement":
                return (
                    <AnnouncementPopup
                        announcement={item.announcement}
                        dismiss={dismiss}
                        topVisual={topVisual}
                        bottomVisual={bottomVisual}
                    />
                );
        }
    };

    return (
        <Modal
            visible
            transparent
            animationType="fade"
            onRequestClose={isBlocking ? noop : dismiss}
        >
            <View
                style={[
                    styles.backdrop,
                    { backgroundColor: colors.background.modal },
                ]}
            >
                <Pressable
                    onPress={isBlocking ? undefined : dismiss}
                    style={StyleSheet.absoluteFill}
                />
                {renderContent()}
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    backdrop: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        padding: spacing.lg,
    },
});
