import { Section } from "@/components";
import { useTheme } from "@/hooks/useThemeStore";
import { View } from "react-native";
import SettingSectionLayout from "./components/SettingSectionLayout";

export default function DisplayScreen({ route }) {
    const label = route?.params?.label || "Affichage";
    const { colors } = useTheme();

    const displaySettings = [];
    return (
        <SettingSectionLayout label={label}>
            <View style={{ gap: 2 }}>
                {displaySettings.map(({ children, icon, label }, index) => (
                    <Section
                        key={label}
                        label={label}
                        icon={icon}
                        disabled
                        index={index}
                        totalLength={displaySettings.length}
                    >
                        {children}
                    </Section>
                ))}
            </View>
        </SettingSectionLayout>
    );
}
