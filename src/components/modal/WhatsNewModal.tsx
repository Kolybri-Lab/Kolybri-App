import { Text } from "@/components/core";
import { useTheme } from "@/hooks/useThemeStore";
import { AnnouncementItem, WhatsNewItem } from "@/hooks/useWhatsNew";
import { isInternalUrl, openUrl } from "@/utils/url";
import * as Application from "expo-application";
import { Link } from "lucide-react-native";
import { type ReactNode } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import {
    BatteryOptimizationPopup,
    NotificationPromptPopup,
    SharePopup,
} from "./SystemAnnouncementPopup";

type Props = {
    item: WhatsNewItem | null;
    dismiss: () => void;
    topVisual?: ReactNode;
    bottomVisual?: ReactNode;
};

export default function WhatsNewModal({
    item,
    dismiss,
    topVisual,
    bottomVisual,
}: Props) {
    const { colors } = useTheme();
    if (!item) return null;

    const isBlockingPrompt =
        item.kind === "notification_prompt" ||
        item.kind === "battery_optimization_prompt";
    const isSystemPopup = isBlockingPrompt || item.kind === "share";

    return (
        <Modal
            visible
            transparent
            animationType="fade"
            onRequestClose={isBlockingPrompt ? () => {} : dismiss}
        >
            <View
                style={{
                    flex: 1,
                    justifyContent: "center",
                    alignItems: isSystemPopup ? "center" : undefined,
                    padding: isSystemPopup ? 24 : 22,
                    backgroundColor: colors.background.modal,
                }}
            >
                <Pressable
                    onPress={isBlockingPrompt ? undefined : dismiss}
                    style={StyleSheet.absoluteFill}
                />
                {item.kind === "notification_prompt" ? (
                    <NotificationPromptPopup dismiss={dismiss} />
                ) : item.kind === "battery_optimization_prompt" ? (
                    <BatteryOptimizationPopup dismiss={dismiss} />
                ) : item.kind === "share" ? (
                    <SharePopup embedded dismiss={dismiss} />
                ) : (
                    <View
                        style={{
                            width: "100%",
                            maxHeight: "80%",
                            alignItems: "center",
                        }}
                    >
                        {topVisual}
                        <View
                            style={{
                                backgroundColor: colors.surface.default,
                                borderRadius: 28,
                                padding: 20,
                                flexShrink: 1,
                                width: "100%",
                                zIndex: 2,
                            }}
                        >
                            <AnnouncementLayout
                                announcement={item.announcement}
                            />

                            <View
                                style={{
                                    marginTop: 16,
                                    flexDirection: "row",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    gap: 10,
                                }}
                            >
                                {item.announcement.link ? (
                                    <Pressable
                                        accessibilityRole="link"
                                        onPress={() => {
                                            const url =
                                                item.announcement.link?.url;
                                            if (isInternalUrl(url)) {
                                                dismiss();
                                            }
                                            openUrl(url);
                                        }}
                                        hitSlop={6}
                                        style={({ pressed }) => ({
                                            backgroundColor:
                                                colors.brand.primary,
                                            paddingVertical: 5,
                                            paddingHorizontal: 12,
                                            borderRadius: 100,
                                            opacity: pressed ? 0.8 : 1,
                                            flexShrink: 1,
                                        })}
                                    >
                                        <View
                                            style={{
                                                flexDirection: "row",
                                                gap: 5,
                                                alignItems: "center",
                                                flexShrink: 1,
                                            }}
                                        >
                                            <Text
                                                preset="control.sm"
                                                size={13}
                                                color={colors.text.onBrand}
                                                oneLine
                                                style={{ flexShrink: 1 }}
                                            >
                                                {item.announcement.link.label}
                                            </Text>
                                            <View style={{ flexShrink: 0 }}>
                                                <Link
                                                    color={colors.text.onBrand}
                                                    size={12}
                                                />
                                            </View>
                                        </View>
                                    </Pressable>
                                ) : (
                                    <Text
                                        preset="meta.sm"
                                        size={13}
                                        color={colors.text.secondary}
                                        oneLine
                                        style={{ marginLeft: 6, flexShrink: 1 }}
                                    >
                                        v
                                        {Application.nativeApplicationVersion ??
                                            "0.0.0"}
                                    </Text>
                                )}

                                <Pressable
                                    onPress={dismiss}
                                    accessibilityRole="button"
                                    hitSlop={6}
                                    style={({ pressed }) => ({
                                        paddingVertical: 5,
                                        paddingHorizontal: 12,
                                        borderRadius: 100,
                                        borderWidth: 1,
                                        borderColor: colors.brand.primary,
                                        opacity: pressed ? 0.7 : 1,
                                        flexShrink: 0,
                                    })}
                                >
                                    <Text
                                        preset="control.sm"
                                        size={13}
                                        color={colors.brand.primary}
                                        oneLine
                                    >
                                        Fermer
                                    </Text>
                                </Pressable>
                            </View>
                        </View>
                        {bottomVisual}
                    </View>
                )}
            </View>
        </Modal>
    );
}

function AnnouncementLayout({
    announcement,
}: {
    announcement: AnnouncementItem;
}) {
    const { colors } = useTheme();
    return (
        <View style={{ flexShrink: 1 }}>
            <Text
                preset="heading.page"
                size={22}
                weight="semibold"
                style={{
                    marginLeft: 6,
                    marginBottom: 8,
                }}
            >
                {announcement.title}
            </Text>
            <ScrollView
                style={{
                    flexShrink: 1,
                    marginTop: 6,
                    maxHeight: 280,
                }}
                contentContainerStyle={{
                    paddingHorizontal: 6,
                    paddingVertical: 4,
                }}
                showsVerticalScrollIndicator={false}
            >
                <Text
                    preset="body.md"
                    color={colors.text.secondary}
                    align="left"
                >
                    {announcement.message}
                </Text>
            </ScrollView>
        </View>
    );
}
