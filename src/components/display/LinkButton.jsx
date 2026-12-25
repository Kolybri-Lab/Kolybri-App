import { ExpressivePressable } from "@/components/ui";
import { Linking } from "react-native";

export default function LinkButton({ url, styles, children }) {
    const openURL = () => {
        Linking.openURL(url).catch((err) =>
            console.error("Erreur lors de l'ouverture du lien :", err)
        );
    };

    return (
        <ExpressivePressable
            variant="card"
            radiusMorph={false}
            style={styles}
            onPress={openURL}
            accessibilityRole="link"
        >
            {children}
        </ExpressivePressable>
    );
}

