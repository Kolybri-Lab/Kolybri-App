import { Check } from "@/components/svg";
import { ExpressivePressable } from "@/components/ui";
import { useTheme } from "@/hooks/useThemeStore";
import { radius, spacing } from "@/themes/tokens";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "../core";

export default function CheckBox({
    initialValue = false,
    onValueChange,
    libelle = "",
}) {
    const [isChecked, setIsChecked] = useState(initialValue);
    const { colors } = useTheme();
    const toggleCheckbox = () => {
        const newValue = !isChecked;
        setIsChecked(newValue);
        if (onValueChange) {
            onValueChange(newValue);
        }
    };

    return (
        <View style={styles.checkboxContainer}>
            <ExpressivePressable
                variant="icon"
                haptic="selection"
                radiusMorph={[radius.sm, radius.tile]}
                hitSlop={spacing.sm}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isChecked }}
                onPress={toggleCheckbox}
                style={[styles.checkbox, { borderColor: colors.brand.primary }]}
            >
                {isChecked ? <Check fill={colors.text.primary} /> : null}
            </ExpressivePressable>
            <Text style={styles.text} color={colors.brand.primary} preset="label.lg">
                {libelle}
            </Text>
        </View>
    );
}

const styles = StyleSheet.create({
    checkbox: {
        width: 24,
        height: 24,
        borderWidth: 2,
        justifyContent: "center",
        alignItems: "center",
        borderRadius: radius.sm,
    },
    text: {
        marginLeft: spacing.md,
    },
    checkboxContainer: {
        flexDirection: "row",
        alignItems: "center",
    },
});

