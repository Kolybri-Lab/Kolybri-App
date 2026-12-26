import { AppModalCard, ExpressivePressable } from "@/components/ui";
import { useTheme } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import { useResponsive } from "@/themes/responsive";
import { getTintAlpha, radius, spacing, touchTarget } from "@/themes/tokens";
import dynamicBorderRadius from "@/utils/borderRadius";
import { Check } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { FlatList, Modal, StyleSheet, useWindowDimensions, View } from "react-native";
import { Text } from "../core";

export interface A2fSelectableModalProps {
    visible: boolean;
    onClose: () => void;
    items: string[];
    onSelect: (item: string) => void;
    question: string | null;
}

export default function A2fSelectableModal({
    visible,
    onClose,
    items,
    onSelect,
    question,
}: A2fSelectableModalProps) {
    const [selectedItem, setSelectedItem] = useState<string | null>(null);
    const { colors, isDark } = useTheme();
    const tint = getTintAlpha(isDark);
    const { modalMaxW } = useResponsive();
    const { height } = useWindowDimensions();
    const listMaxHeight = Math.max(320, Math.round(height * 0.5));

    useEffect(() => {
        if (!visible) {
            setSelectedItem(null);
        }
    }, [visible]);

    const handleCancel = useCallback(() => {
        setSelectedItem(null);
        onClose();
    }, [onClose]);

    const handleConfirm = useCallback(() => {
        if (!selectedItem) return;
        const choice = selectedItem;
        setSelectedItem(null);
        onSelect(choice);
        onClose();
    }, [selectedItem, onSelect, onClose]);

    const renderItem = useCallback(
        ({ item, index }: { item: string; index: number }) => {
            const isSelected = selectedItem === item;
            const tileRadius = isSelected
                ? { borderRadius: radius.card }
                : dynamicBorderRadius(
                      index,
                      items.length,
                      radius.tile,
                      radius.card
                  );
            return (
                <ExpressivePressable
                    variant="card"
                    haptic="selection"
                    radiusMorph={false}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: isSelected }}
                    onPress={() => setSelectedItem(item)}
                    style={[
                        styles.optionTile,
                        tileRadius,
                        {
                            backgroundColor: isSelected
                                ? withAlpha(colors.brand.primary, tint.medium)
                                : colors.surface.muted,
                        },
                    ]}
                >
                    <Text
                        preset={isSelected ? "title.sm" : "body.md"}
                        emphasized={isSelected}
                        color={
                            isSelected
                                ? colors.brand.primary
                                : colors.text.primary
                        }
                        style={styles.optionLabel}
                    >
                        {item}
                    </Text>
                    <View
                        style={[
                            styles.radioOuter,
                            isSelected
                                ? {
                                      backgroundColor: colors.brand.primary,
                                      borderColor: colors.brand.primary,
                                  }
                                : {
                                      borderColor: colors.border.strong,
                                  },
                        ]}
                    >
                        {isSelected && (
                            <Check
                                size={12}
                                strokeWidth={3}
                                color={colors.text.onBrand}
                            />
                        )}
                    </View>
                </ExpressivePressable>
            );
        },
        [selectedItem, items.length, colors, tint.medium]
    );

    const canConfirm = Boolean(selectedItem);

    return (
        <Modal
            visible={visible}
            animationType="fade"
            transparent
            onRequestClose={handleCancel}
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
                            Vérification de sécurité
                        </Text>
                        <Text preset="body.sm" color={colors.text.secondary}>
                            Authentification à deux facteurs demandée par École
                            Directe.
                        </Text>
                    </View>

                    <View style={styles.listSection}>
                        {!!question && (
                            <Text preset="title.md" emphasized>
                                {question}
                            </Text>
                        )}

                        <FlatList
                            data={items}
                            renderItem={renderItem}
                            extraData={selectedItem}
                            keyExtractor={(item, index) => `${item}-${index}`}
                            contentContainerStyle={styles.listContent}
                            style={{ maxHeight: listMaxHeight }}
                            showsVerticalScrollIndicator={false}
                            accessibilityRole="radiogroup"
                        />
                    </View>

                    <View style={styles.footer}>
                        <ExpressivePressable
                            variant="button"
                            accessibilityRole="button"
                            onPress={handleCancel}
                            style={[
                                styles.cancelBtn,
                                { backgroundColor: colors.surface.muted },
                            ]}
                        >
                            <Text preset="label.lg" emphasized>
                                Annuler
                            </Text>
                        </ExpressivePressable>

                        <ExpressivePressable
                            variant="button"
                            disabled={!canConfirm}
                            rippleColor={colors.text.onBrand}
                            accessibilityRole="button"
                            accessibilityState={{ disabled: !canConfirm }}
                            onPress={handleConfirm}
                            style={[
                                styles.confirmBtn,
                                { backgroundColor: colors.brand.primary },
                            ]}
                        >
                            <Text
                                preset="label.lg"
                                emphasized
                                color={colors.text.onBrand}
                            >
                                Valider
                            </Text>
                        </ExpressivePressable>
                    </View>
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
        maxHeight: "88%",
        padding: spacing.lg,
        gap: spacing.md,
    },
    header: {
        gap: spacing.xxs,
    },
    listSection: {
        gap: spacing.sm,
        flexShrink: 1,
    },
    listContent: {
        gap: spacing.tileGap,
    },
    optionTile: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        minHeight: 52,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        gap: spacing.smMd,
    },
    optionLabel: {
        flex: 1,
        minWidth: 0,
    },
    radioOuter: {
        width: 22,
        height: 22,
        borderRadius: radius.pill,
        borderWidth: 2,
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
    },
    footer: {
        flexDirection: "row",
        gap: spacing.smMd,
        paddingTop: spacing.xs,
    },
    cancelBtn: {
        flex: 1,
        minHeight: touchTarget.comfortable,
        borderRadius: radius.input,
        justifyContent: "center",
        alignItems: "center",
    },
    confirmBtn: {
        flex: 1,
        minHeight: touchTarget.comfortable,
        borderRadius: radius.input,
        justifyContent: "center",
        alignItems: "center",
    },
});
