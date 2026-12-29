import { useTheme } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import { useEffect, useState } from "react";
import { FlatList, Modal, StyleSheet, TouchableOpacity, View } from "react-native";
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
    const [emptyError, setEmptyError] = useState(false);
    const { colors } = useTheme();
    const handleSelectItem = (item: string) => setSelectedItem(item);

    useEffect(() => {
        if (!visible) {
            setSelectedItem(null);
            setEmptyError(false);
        }
    }, [visible]);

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

    const renderItem = ({ item }: { item: string }) => (
        <TouchableOpacity
            onPress={() => handleSelectItem(item)}
            style={styles.renderItemContainer}
            accessibilityRole="radio"
            accessibilityState={{ checked: selectedItem === item }}
        >
            <View style={styles.renderItemRadioContainer}>
                <View
                    style={[
                        styles.renderItemRadioButton,
                        { borderColor: colors.border.strong },
                        selectedItem === item && {
                            backgroundColor: colors.brand.primary,
                            borderColor: "transparent",
                        },
                    ]}
                />
            </View>
            <Text
                preset="control.md"
                weight={selectedItem === item ? "bold" : undefined}
                color={colors.brand.primary}
            >
                {item}
            </Text>
        </TouchableOpacity>
    );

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
                        },
                    ]}
                >
                    <Text
                        preset="heading.section"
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
                        Authentification à deux facteurs demandée par École Directe.
                    </Text>
                    <Text
                        preset="heading.section"
                        align="center"
                        style={styles.question}
                    >
                        {question}
                    </Text>
                    <View style={{ alignItems: "center" }}>
                        <FlatList
                            data={items}
                            renderItem={renderItem}
                            extraData={selectedItem}
                            keyExtractor={(item, index) => index.toString()}
                            contentContainerStyle={{ paddingVertical: 10, gap: 4 }}
                            style={styles.flatList}
                            showsVerticalScrollIndicator={false}
                            showsHorizontalScrollIndicator={false}
                        />
                    </View>

                    {emptyError && <Text color={colors.state.warning}>ERREUR</Text>}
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
                        <TouchableOpacity
                            onPress={() => {
                                onClose();
                                setEmptyError(false);
                            }}
                            style={styles.button}
                        >
                            <Text
                                preset="control.md"
                                color={colors.brand.primary}
                                style={styles.buttonText}
                            >
                                Annuler
                            </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            onPress={handleConfirmSelection}
                            style={[
                                styles.button,
                                !selectedItem && { opacity: 0.3 },
                            ]}
                        >
                            <Text
                                preset="control.md"
                                color={colors.text.onBrand}
                                style={[
                                    styles.buttonSubmit,
                                    {
                                        backgroundColor: colors.brand.primary,
                                    },
                                ]}
                            >
                                Valider
                            </Text>
                        </TouchableOpacity>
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
        // Intentional fixed dark scrim for modal backdrop
        backgroundColor: "rgba(0, 0, 0, 0.5)",
        height: 200,
    },
    modalContent: {
        borderRadius: 24,
        width: 335,
        overflow: "hidden",
    },
    question: {
        marginTop: 18,
        marginBottom: 20,
        marginHorizontal: 42,
    },
    flatList: {
        maxHeight: 320,
    },
    buttonsContainer: {
        position: "relative",
        bottom: 0,
        flexDirection: "row",
        justifyContent: "space-between",
        paddingVertical: 12,
    },
    button: {
        borderRadius: 10,
        justifyContent: "center",
        alignItems: "center",
    },
    buttonText: {
        marginLeft: 46,
    },
    buttonSubmit: {
        paddingHorizontal: 18,
        paddingVertical: 6,
        borderRadius: 10,
        marginRight: 46,
    },
    renderItemContainer: {
        flexDirection: "row",
        width: "100%",
    },
    renderItemRadioContainer: { alignItems: "center", width: 42, height: 26 },
    renderItemRadioButton: {
        width: 20,
        height: 20,
        borderRadius: 10,

        borderWidth: 2,
    },

    a2fText: {
        paddingVertical: 22,
    },
    a2fTextInfo: { marginHorizontal: 17, marginVertical: 8 },
});
