import { Section, Switch } from "@/components";
import { Lightning } from "@/components/svg";
import { useSettingsStore } from "@/hooks/useSettingsStore";
import { useTheme } from "@/hooks/useThemeStore";
import { Vibrate } from "lucide-react-native";
import { View } from "react-native";
import SettingSectionLayout from "./components/SettingSectionLayout";

export default function InteractionsScreen({ route }) {
    const label = route?.params?.label || "Interactions";
    const { colors } = useTheme();

    const hapticsEnabled = useSettingsStore(
        (state) => state.interactions.hapticsFeedback
    );
    const animationsEnabled = useSettingsStore(
        (state) => state.interactions.playAnimations
    );

    const updateInteractions = useSettingsStore((state) => state.updateInteractions);

    const interactionsSettings = [
        {
            label: "Jouer les animations",
            icon: <Lightning stroke={colors.text.primary} size={18} opacity={0.6} />,
            children: (
                <Switch
                    value={animationsEnabled}
                    onValueChange={(prevState) =>
                        updateInteractions({ playAnimations: prevState })
                    }
                />
            ),
        },
        {
            label: "Retours haptiques",
            icon: <Vibrate stroke={colors.text.primary} size={18} opacity={0.8} />,
            children: (
                <Switch
                    value={hapticsEnabled}
                    onValueChange={(prevState) => {
                        updateInteractions({ hapticsFeedback: prevState });
                    }}
                />
            ),
        },
    ];
    return (
        <SettingSectionLayout label={label}>
            <View style={{ gap: 2 }}>
                {interactionsSettings.map(({ children, icon, label }, index) => (
                    <Section
                        key={label}
                        label={label}
                        icon={icon}
                        disabled
                        index={index}
                        totalLength={interactionsSettings.length}
                    >
                        {children}
                    </Section>
                ))}
            </View>
        </SettingSectionLayout>
    );
}
