import { Linking } from "react-native";
import { Text } from "../core";

export default function LinkText({
    href,
    color,
    underline = false,
    preset = "label.lg",
    emphasized = true,
    children,
    ...props
}) {
    const openURL = () => {
        Linking.openURL(href).catch((err) =>
            console.error("Erreur lors de l'ouverture du lien :", err)
        );
    };

    return (
        <Text
            color={color}
            onPress={openURL}
            preset={preset}
            emphasized={emphasized}
            decoration={underline ? "underline" : undefined}
            {...props}
        >
            {children}
        </Text>
    );
}

