import { ExpressivePressable } from "@/components/ui";
import { useTheme } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import { useResponsive } from "@/themes/responsive";
import { radius, spacing, touchTarget } from "@/themes/tokens";
import { useState } from "react";
import { FlatList, Modal, StyleSheet, View } from "react-native";
import { Text } from "../core";

export default function A2fSelectableModal({
    visible,
    onClose,
    items,
    onSelect,
    question,
}) {
    const [selectedItem, setSelectedItem] = useState(null);
    const [emptyError, setEmptyError] = useState(false);
    const { colors } = useTheme();
    const { modalMaxW } = useResponsive();
    const handleSelectItem = (item) => setSelectedItem(item);

    const handleConfirmSelection = () => {
        if (!selectedItem) {
            setEmptyError(true);
            return;
        }
        onSelect(selectedItem);
        onClose();
        setEmptyError(false);
        setSelectedItem(null);
    };

    const renderItem = ({ item }) => {
        const isSelected = selectedItem === item;
        return (
            <ExpressivePressable
                variant="card"
                haptic="selection"
                radiusMorph={false}
                accessibilityRole="radio"
                accessibilityState={{ checked: isSelected }}
                onPress={() => handleSelectItem(item)}
                style={styles.renderItemContainer}
            >
                <View style={styles.renderItemRadioContainer}>
                    <View
                        style={[
                            styles.renderItemRadioButton,
                            { borderColor: colors.border.strong },
                            isSelected && {
                                backgroundColor: colors.surface.default,
                                borderColor: colors.brand.primary,
                            },
                        ]}
                    />
                </View>
                <Text
                    preset="label.lg"
                    emphasized={isSelected}
                    color={colors.brand.primary}
                >
                    {item}
                </Text>
            </ExpressivePressable>
        );
    };

    return (
        <Modal
            visible={visible}
            animationType="fade"
            transparent={true}
            onRequestClose={onClose}
        >
            <View style={styles.modalOverlay}>
                <View
                    style={[
                        styles.modalContent,
                        {
                            backgroundColor: colors.surface.raised,
                            maxWidth: modalMaxW,
                        },
                    ]}
                >
                    <Text
                        preset="title.lg"
                        emphasized
                        align="center"
                        style={[
                            styles.a2fText,
                            {
                                backgroundColor: withAlpha(
                                    colors.surface.muted,
                                    0.5
                                ),
                            },
                        ]}
                    >
                        Authentification à deux facteurs
                    </Text>
                    <Text
                        preset="body.md"
                        color={colors.brand.primary}
                        style={styles.a2fTextInfo}
                    >
                        Ce formulaire est une mesure de sécurité mise en place par
                        EcoleDirecte afin de vérifier votre identité.
                    </Text>
                    <Text
                        preset="title.md"
                        emphasized
                        align="center"
                        style={styles.question}
                    >
                        {question}
                    </Text>
                    <FlatList
                        data={items}
                        renderItem={renderItem}
                        keyExtractor={(item, index) => index.toString()}
                        contentContainerStyle={styles.listContent}
                        style={styles.flatList}
                        showsVerticalScrollIndicator={false}
                        showsHorizontalScrollIndicator={false}
                    />

                    {emptyError && (
                        <Text
                            preset="label.md"
                            emphasized
                            align="center"
                            color={colors.state.warning}
                            style={styles.errorText}
                        >
                            Veuillez sélectionner une réponse
                        </Text>
                    )}
                    <View
                        style={[
                            styles.buttonsContainer,
                            {
                                backgroundColor: withAlpha(
                                    colors.surface.muted,
                                    0.5
                                ),
                            },
                        ]}
                    >
                        <ExpressivePressable
                            variant="button"
                            accessibilityRole="button"
                            onPress={() => {
                                onClose();
                                setEmptyError(false);
                            }}
                            style={styles.button}
                        >
                            <Text
                                preset="label.lg"
                                emphasized
                                color={colors.brand.primary}
                            >
                                Annuler
                            </Text>
                        </ExpressivePressable>
                        <ExpressivePressable
                            variant="button"
                            rippleColor={colors.text.onBrand}
                            accessibilityRole="button"
                            onPress={handleConfirmSelection}
                            style={[
                                styles.button,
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
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    modalOverlay: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        padding: spacing.lg,
        // Intentional fixed dark scrim for modal backdrop
        backgroundColor: "rgba(0, 0, 0, 0.5)",
    },
    modalContent: {
        borderRadius: radius.modal,
        width: "100%",
        overflow: "hidden",
    },
    question: {
        marginTop: spacing.md,
        marginBottom: spacing.md,
        marginHorizontal: spacing.lg,
    },
    flatList: {
        maxHeight: 280,
    },
    listContent: {
        paddingVertical: spacing.sm,
        paddingHorizontal: spacing.md,
        gap: spacing.xs,
    },
    errorText: {
        marginBottom: spacing.sm,
    },
    buttonsContainer: {
        flexDirection: "row",
        justifyContent: "space-between",
        gap: spacing.smMd,
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.smMd,
    },
    button: {
        flex: 1,
        minHeight: touchTarget.min,
        borderRadius: radius.input,
        justifyContent: "center",
        alignItems: "center",
        paddingHorizontal: spacing.md,
    },
    renderItemContainer: {
        flexDirection: "row",
        alignItems: "center",
        minHeight: touchTarget.min,
        paddingHorizontal: spacing.sm,
        borderRadius: radius.input,
        gap: spacing.smMd,
    },
    renderItemRadioContainer: {
        alignItems: "center",
        justifyContent: "center",
        width: 24,
        height: 24,
    },
    renderItemRadioButton: {
        width: 20,
        height: 20,
        borderRadius: radius.pill,
        borderWidth: 2,
    },
    a2fText: {
        paddingVertical: spacing.mdLg,
        paddingHorizontal: spacing.md,
    },
    a2fTextInfo: {
        marginHorizontal: spacing.md,
        marginTop: spacing.smMd,
    },
});

