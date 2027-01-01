import { GoBackHeader, ScreenStack, Text } from "@/components";
import { CopyButton } from "@/components/core";
import { File as FileIcon } from "@/components/svg";
import { ContentFrame, ExpressivePressable, Pill } from "@/components/ui";
import { useMessageContent } from "@/features/messaging/hooks/useMessaging";
import type {
    FormattedMessage,
    MessageAttachment,
} from "@/features/messaging/types";
import { downloadDocument, openDocument } from "@/helpers/documents/documentsHelper";
import { useNetworkStore } from "@/hooks/useNetworkStore";
import { useTheme } from "@/hooks/useThemeStore";
import { routesNames } from "@/router/config/routesNames";
import { withAlpha } from "@/themes/color";
import { useResponsive } from "@/themes/responsive";
import {
    FONT_FAMILIES,
    getTintAlpha,
    iconSize,
    radius,
    spacing,
    touchTarget,
    typography,
} from "@/themes/tokens";
import { htmlToPlainText } from "@/utils/clipboard";
import { formatDate } from "@/utils/date";
import { openExternalUrl } from "@/utils/url";
import { memo, type ComponentType, useCallback, useMemo, useState } from "react";
import {
    ActivityIndicator,
    StyleSheet,
    useWindowDimensions,
    View,
} from "react-native";
import { ScrollView } from "react-native-gesture-handler";
import RenderHTML, { defaultSystemFonts } from "@native-html/render";

const systemFonts = [...defaultSystemFonts, ...Object.values(FONT_FAMILIES.baloo)];
const GoBackHeaderView = GoBackHeader as ComponentType<any>;

const RECOVERY_MODE_BY_TYPE: Record<string, "recipient" | "sender" | undefined> = {
    received: "recipient",
    send: "sender",
    sent: "sender",
    draft: "sender",
    archived: undefined,
};

interface FileProps {
    item: MessageAttachment;
    progress: number | null;
    colors: any;
    onOpen: (item: MessageAttachment) => void;
    onDownload: (item: MessageAttachment) => void;
}

const File = memo(({ item, progress, colors, onOpen, onDownload }: FileProps) => {
    const { colors: themeColors, isDark } = useTheme();
    const tint = getTintAlpha(isDark);
    const { libelle } = item;
    const ext = libelle.slice(libelle.lastIndexOf(".") + 1).toLowerCase();
    const isDownloading = progress !== null && progress !== undefined;

    return (
        <ExpressivePressable
            variant="card"
            radiusMorph={false}
            accessibilityRole="button"
            accessibilityLabel={`Ouvrir la pièce jointe ${libelle}`}
            style={{
                minHeight: touchTarget.min,
                borderRadius: radius.input,
                backgroundColor: isDownloading
                    ? "transparent"
                    : themeColors.surface.muted,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.smMd,
                gap: spacing.smMd,
                flexDirection: "row",
                alignItems: "center",
            }}
            onPress={() => onOpen(item)}
            onLongPress={() => onDownload(item)}
            disabled={isDownloading}
        >
            {isDownloading && (
                <View
                    style={{
                        position: "absolute",
                        left: 0,
                        top: 0,
                        bottom: 0,
                        width: `${progress}%`,
                        backgroundColor: withAlpha(
                            themeColors.state.success,
                            tint.medium
                        ),
                    }}
                />
            )}
            <FileIcon
                fill={colors.text.primary}
                size={iconSize.md}
                extention={ext}
            />
            <View style={{ flex: 1, minWidth: 0 }}>
                <Text preset="label.lg" decoration="underline" oneLine>
                    {libelle}
                </Text>
            </View>
        </ExpressivePressable>
    );
});

interface MessagingDetailsProps {
    route?: {
        params?: {
            token?: string;
            message?: FormattedMessage;
            recoveryType?: string;
        };
    };
}

export default function MessagingDetails({ route }: MessagingDetailsProps) {
    const { token = "", message, recoveryType } = route?.params || {};
    const {
        id: messageId,
        type: typeOfRecovery = "received",
        date = "",
        files = [],
        read = true,
        sender = {
            id: null,
            fullName: "Inconnu",
            firstName: "",
            lastName: "",
            initials: "?",
            role: null,
        },
        subject = "",
    } = message || {};
    const recoveryMode =
        RECOVERY_MODE_BY_TYPE[typeOfRecovery] ??
        (recoveryType ? RECOVERY_MODE_BY_TYPE[recoveryType] : undefined) ??
        "recipient";

    const {
        data: messageContent,
        isLoading,
        isError,
    } = useMessageContent(token, messageId, recoveryMode);
    const isOfflineMode = useNetworkStore((state) => state.isOfflineMode);
    const { colors } = useTheme();
    const { screenX, cardPadH } = useResponsive();
    const { width } = useWindowDimensions();

    const [downloadProgress, setDownloadProgress] = useState<
        Record<string | number, number>
    >({});

    const tagsStyles = useMemo(
        () => ({
            u: { textDecorationLine: "underline" as const },
            i: { fontStyle: "italic" as const },
            a: {
                textDecorationLine: "underline" as const,
                color: colors.brand.primary,
            },
            strong: {
                fontFamily: FONT_FAMILIES.baloo.bold,
                fontWeight: "normal" as const,
            },
            b: {
                fontFamily: FONT_FAMILIES.baloo.bold,
                fontWeight: "normal" as const,
            },
        }),
        [colors.brand.primary]
    );

    const baseStyle = useMemo(
        () => ({
            color: colors.text.primary,
            fontFamily: FONT_FAMILIES.baloo.medium,
            fontSize: typography["body.lg"].fontSize,
            lineHeight: typography["body.lg"].lineHeight,
        }),
        [colors.text.primary]
    );

    const renderersProps = useMemo(
        () => ({
            a: {
                onPress: (_event: unknown, href: string) => {
                    openExternalUrl(href);
                },
            },
        }),
        []
    );

    const MessageHTML = useMemo(
        () => (
            <RenderHTML
                contentWidth={Math.max(0, width - screenX * 2 - cardPadH * 2)}
                source={{ html: messageContent?.content ?? "" }}
                ignoredDomTags={["script", "iframe", "object", "o:p"]}
                systemFonts={systemFonts}
                baseStyle={baseStyle}
                tagsStyles={tagsStyles}
                renderersProps={renderersProps}
            />
        ),
        [
            messageContent?.content,
            baseStyle,
            tagsStyles,
            renderersProps,
            width,
            screenX,
            cardPadH,
        ]
    );

    const handleOpen = useCallback(
        (item: MessageAttachment) =>
            openDocument(
                { fileName: item.libelle, fileType: item.type, fileId: item.id },
                token,
                setDownloadProgress
            ),
        [token]
    );

    const handleDownload = useCallback(
        (item: MessageAttachment) =>
            downloadDocument(
                { fileName: item.libelle, fileType: item.type, fileId: item.id },
                token,
                setDownloadProgress
            ),
        [token]
    );

    if (isLoading) {
        return (
            <ScreenStack
                horizontalSpacing={0}
                style={{ backgroundColor: colors.background.app }}
            >
                <ContentFrame style={{ flex: 1, paddingHorizontal: screenX }}>
                    <GoBackHeaderView
                        title="Détail du message"
                        buttonBackgroundColor={colors.surface.default}
                        fallbackRoute={routesNames.client.messaging.content}
                    />
                    <View
                        style={{
                            flex: 1,
                            alignItems: "center",
                            justifyContent: "center",
                        }}
                    >
                        <ActivityIndicator
                            size="large"
                            color={colors.brand.primary}
                        />
                    </View>
                </ContentFrame>
            </ScreenStack>
        );
    }

    if (isError || !messageContent) {
        return (
            <ScreenStack
                horizontalSpacing={0}
                style={{ backgroundColor: colors.background.app }}
            >
                <ContentFrame style={{ flex: 1, paddingHorizontal: screenX }}>
                    <GoBackHeaderView
                        title="Détail du message"
                        buttonBackgroundColor={colors.surface.default}
                        fallbackRoute={routesNames.client.messaging.content}
                    />
                    <View
                        style={{
                            flex: 1,
                            alignItems: "center",
                            justifyContent: "center",
                            padding: spacing.lg,
                        }}
                    >
                        <Text
                            preset="body.lg"
                            align="center"
                            color={colors.text.secondary}
                        >
                            {isOfflineMode
                                ? "Contenu du message non disponible hors connexion."
                                : "Une erreur est survenue lors du chargement du message."}
                        </Text>
                    </View>
                </ContentFrame>
            </ScreenStack>
        );
    }

    return (
        <ScreenStack
            horizontalSpacing={0}
            style={{ backgroundColor: colors.background.app }}
        >
            <ContentFrame style={{ flex: 1, paddingHorizontal: screenX }}>
                <GoBackHeaderView
                    title="Détail du message"
                    buttonBackgroundColor={colors.surface.default}
                    fallbackRoute={routesNames.client.messaging.content}
                />
                <ScrollView showsVerticalScrollIndicator={false}>
                    <Text
                        preset="title.lg"
                        emphasized
                        style={{ marginBottom: spacing.md }}
                    >
                        {subject}
                    </Text>

                    <View
                        style={{
                            backgroundColor: colors.surface.default,
                            padding: cardPadH,
                            borderRadius: radius.card,
                        }}
                    >
                        <View
                            style={{
                                flexDirection: "row",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: spacing.sm,
                            }}
                        >
                            <View
                                style={{
                                    flex: 1,
                                    minWidth: 0,
                                    flexDirection: "row",
                                    alignItems: "center",
                                    gap: spacing.smMd,
                                }}
                            >
                                <View
                                    style={{
                                        width: 40,
                                        height: 40,
                                        borderRadius: radius.pill,
                                        backgroundColor: colors.brand.primary,
                                        alignItems: "center",
                                        justifyContent: "center",
                                        flexShrink: 0,
                                    }}
                                >
                                    <Text
                                        preset="label.lg"
                                        emphasized
                                        color={colors.text.onBrand}
                                    >
                                        {sender.initials ?? "??"}
                                    </Text>
                                </View>
                                <View
                                    style={{
                                        flex: 1,
                                        minWidth: 0,
                                        gap: spacing.xxs,
                                    }}
                                >
                                    <Text
                                        preset="title.md"
                                        emphasized
                                        uppercase
                                        oneLine
                                    >
                                        {sender.fullName}
                                    </Text>
                                    <Text
                                        preset="body.sm"
                                        color={colors.text.secondary}
                                        oneLine
                                    >
                                        {formatDate(new Date(date), "full")}
                                    </Text>
                                </View>
                            </View>
                            <View
                                style={{
                                    flexDirection: "row",
                                    alignItems: "center",
                                    gap: spacing.sm,
                                    flexShrink: 0,
                                }}
                            >
                                <Pill
                                    variant={read ? "neutral" : "tinted"}
                                    tone={colors.brand.primary}
                                    size="xs"
                                >
                                    <Text
                                        preset="label.sm"
                                        emphasized
                                        color={
                                            read
                                                ? colors.text.secondary
                                                : colors.brand.primary
                                        }
                                    >
                                        {read ? "Lu" : "Non lu"}
                                    </Text>
                                </Pill>
                                <CopyButton
                                    getText={() =>
                                        htmlToPlainText(messageContent?.content)
                                    }
                                />
                            </View>
                        </View>

                        <View
                            style={{
                                height: StyleSheet.hairlineWidth,
                                backgroundColor: colors.border.subtle,
                                marginVertical: spacing.md,
                            }}
                        />

                        {MessageHTML}

                        {files?.length > 0 && (
                            <View style={{ marginTop: spacing.md, gap: spacing.xs }}>
                                {files.map((item) => (
                                    <File
                                        key={item.id}
                                        item={item}
                                        progress={downloadProgress[item.id] ?? null}
                                        colors={colors}
                                        onOpen={handleOpen}
                                        onDownload={handleDownload}
                                    />
                                ))}
                            </View>
                        )}
                    </View>
                    <View style={{ height: spacing.xl }} />
                </ScrollView>
            </ContentFrame>
        </ScreenStack>
    );
}
