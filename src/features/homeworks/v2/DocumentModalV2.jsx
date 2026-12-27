import { Text } from "@/components/core";
import { AppModalCard, ExpressivePressable } from "@/components/ui";
import {
    downloadDocument,
    openDocument,
} from "@/features/homeworks/utils/documents";
import { assignUnit } from "@/features/homeworks/utils/homeworks";
import { useTheme } from "@/hooks/useThemeStore";
import { useUserStore } from "@/hooks/useUserStore";
import { useResponsive } from "@/themes/responsive";
import { iconSize, radius, spacing, touchTarget } from "@/themes/tokens";
import dynamicBorderRadius from "@/utils/borderRadius";
import { Download, FileText } from "lucide-react-native";
import { useCallback, useState } from "react";
import { FlatList, Modal, StyleSheet, View } from "react-native";

function normalizeDoc(doc) {
    return {
        ...doc,
        fileId: doc?.fileId ?? doc?.id,
        fileName: doc?.fileName ?? doc?.libelle ?? doc?.nom ?? "Document",
        fileType: doc?.fileType ?? doc?.type ?? "FICHIER_CDT",
    };
}

export default function DocumentModalV2({
    visible,
    documents = [],
    onClose,
}) {
    const { colors } = useTheme();
    const { modalMaxW } = useResponsive();
    const token = useUserStore((state) => state.token);
    const isOfflineMode = useUserStore((state) => state.isOfflineMode);
    const [progressById, setProgressById] = useState({});

    const handleDownload = useCallback(
        (rawDoc) => {
            if (isOfflineMode) return;
            const doc = normalizeDoc(rawDoc);
            if (!doc.fileId) return;
            downloadDocument(doc, token, setProgressById);
        },
        [isOfflineMode, token]
    );

    const handleOpen = useCallback(
        (rawDoc) => {
            if (isOfflineMode) return;
            const doc = normalizeDoc(rawDoc);
            if (!doc.fileId) return;
            openDocument(doc, token, setProgressById);
        },
        [isOfflineMode, token]
    );

    const renderItem = useCallback(
        ({ item, index }) => {
            const doc = normalizeDoc(item);
            const p = progressById[doc.fileId];
            return (
                <ExpressivePressable
                    variant="card"
                    radiusMorph={false}
                    accessibilityRole="button"
                    accessibilityLabel={`Ouvrir ${doc.fileName}`}
                    onPress={() => handleOpen(item)}
                    onLongPress={() => handleDownload(item)}
                    style={[
                        styles.row,
                        { backgroundColor: colors.surface.muted },
                        dynamicBorderRadius(
                            index,
                            documents.length,
                            radius.tile,
                            radius.input
                        ),
                    ]}
                >
                    <FileText
                        size={iconSize.md}
                        color={colors.brand.primary}
                    />
                    <View style={styles.meta}>
                        <Text preset="title.sm" emphasized oneLine>
                            {doc.fileName}
                        </Text>
                        <Text preset="body.sm" color={colors.text.secondary}>
                            {p != null && p > 0 && p < 100
                                ? `Téléchargement : ${Math.round(p)} %`
                                : item?.taille
                                  ? assignUnit(item.taille)
                                  : "Toucher pour ouvrir"}
                        </Text>
                    </View>
                    <ExpressivePressable
                        variant="icon"
                        disabled={isOfflineMode}
                        accessibilityRole="button"
                        accessibilityLabel="Télécharger"
                        onPress={() => handleDownload(item)}
                        style={styles.dlBtn}
                    >
                        <Download
                            size={iconSize.sm}
                            color={
                                isOfflineMode
                                    ? colors.text.secondary
                                    : colors.brand.primary
                            }
                        />
                    </ExpressivePressable>
                </ExpressivePressable>
            );
        },
        [
            progressById,
            documents.length,
            colors,
            isOfflineMode,
            handleOpen,
            handleDownload,
        ]
    );

    return (
        <Modal
            visible={visible}
            animationType="fade"
            transparent
            onRequestClose={onClose}
        >
            <View
                style={[
                    styles.overlay,
                    { backgroundColor: colors.background.modal },
                ]}
            >
                <AppModalCard style={[styles.card, { maxWidth: modalMaxW }]}>
                    <View style={styles.header}>
                        <Text preset="title.lg" emphasized>
                            Documents joints
                        </Text>
                        {isOfflineMode && (
                            <Text
                                preset="body.sm"
                                color={colors.text.secondary}
                            >
                                Connexion requise pour télécharger.
                            </Text>
                        )}
                    </View>

                    <FlatList
                        data={documents}
                        renderItem={renderItem}
                        keyExtractor={(item, idx) =>
                            String(item?.fileId ?? item?.id ?? `doc-${idx}`)
                        }
                        contentContainerStyle={styles.listContent}
                        showsVerticalScrollIndicator={false}
                    />

                    <ExpressivePressable
                        variant="button"
                        accessibilityRole="button"
                        onPress={onClose}
                        style={[
                            styles.closeBtn,
                            { backgroundColor: colors.surface.muted },
                        ]}
                    >
                        <Text preset="label.lg" emphasized>
                            Fermer
                        </Text>
                    </ExpressivePressable>
                </AppModalCard>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        padding: spacing.mdLg,
    },
    card: {
        width: "100%",
        padding: spacing.lg,
        gap: spacing.md,
    },
    header: {
        gap: spacing.xxs,
    },
    listContent: {
        gap: spacing.tileGap,
    },
    row: {
        flexDirection: "row",
        alignItems: "center",
        minHeight: 56,
        paddingLeft: spacing.md,
        paddingRight: spacing.xs,
        paddingVertical: spacing.sm,
        gap: spacing.smMd,
    },
    meta: {
        flex: 1,
        minWidth: 0,
        gap: spacing.xxs,
    },
    dlBtn: {
        width: touchTarget.min,
        height: touchTarget.min,
        borderRadius: radius.pill,
        alignItems: "center",
        justifyContent: "center",
    },
    closeBtn: {
        minHeight: touchTarget.comfortable,
        borderRadius: radius.input,
        alignItems: "center",
        justifyContent: "center",
    },
});
