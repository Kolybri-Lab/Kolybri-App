import { Section, Switch } from "@/components";
import { useSettingsStore } from "@/hooks/useSettingsStore";
import { useTheme } from "@/hooks/useThemeStore";
import { Tag } from "lucide-react-native";
import { View } from "react-native";
import SettingSectionLayout from "./components/SettingSectionLayout";

export default function DisplayScreen({ route }) {
    const label = route?.params?.label || "Affichage";
    const { colors } = useTheme();

    const statusBadgeVisible = useSettingsStore(
        (state) => state.display.showStatusBadge
    );
    const updateDisplay = useSettingsStore((state) => state.updateDisplay);

    const displaySettings = [
        {
            label: "Badge d'état",
            icon: <Tag color={colors.text.primary} size={18} opacity={0.8} />,
            children: (
                <Switch
                    value={statusBadgeVisible}
                    onValueChange={(prevState) =>
                        updateDisplay({ showStatusBadge: prevState })
                    }
                />
            ),
            // subtitle: "Synchronisation et état de la connexion",
        },
    ];
    return (
        <SettingSectionLayout label={label}>
            <View style={{ gap: 2 }}>
                {displaySettings.map(
                    ({ children, icon, label, ...extra }, index) => (
                        <Section
                            key={label}
                            label={label}
                            icon={icon}
                            disabled
                            index={index}
                            totalLength={displaySettings.length}
                            {...extra}
                        >
                            {children}
                        </Section>
                    )
                )}
            </View>
        </SettingSectionLayout>
    );
}

