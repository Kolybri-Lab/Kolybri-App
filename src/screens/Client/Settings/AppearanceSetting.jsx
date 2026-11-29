import { Section, Text } from "@/components";
import { Moon, Sun } from "@/components/svg";
import { useTheme, useThemeStore } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import { memo, useCallback } from "react";
import { Pressable, View } from "react-native";
import SettingSectionLayout from "./components/SettingSectionLayout";

export default function AppearanceScreen({ route }) {
    const label = route?.params?.label || "Apparence";

    const { colors } = useTheme();

    const appearanceSettings = [
        {
            label: "Thème",
            icon: <Sun fill={colors.text.primary} size={18} opacity={0.6} />,
            children: <ThemeSelector />,
        },
    ];

    return (
        <SettingSectionLayout label={label}>
            <View style={{ gap: 2 }}>
                {appearanceSettings.map(({ children, icon, label }, index) => (
                    <Section
                        key={label}
                        label={label}
                        icon={icon}
                        disabled
                        index={index}
                        totalLength={appearanceSettings.length}
                    >
                        {children}
                    </Section>
                ))}
            </View>
        </SettingSectionLayout>
    );
}

const THEME_OPTIONS = [
    { id: "dark", Icon: Moon, size: 18 },
    { id: "system", label: "Auto" },
    { id: "light", Icon: Sun, size: 21 },
];

const ThemeSelector = memo(function ThemeSelector() {
    const { colors } = useTheme();

    const value = useThemeStore((state) =>
        state.followSystem ? "system" : state.themeMode
    );
    const setThemeMode = useThemeStore((state) => state.setThemeMode);
    const setFollowSystem = useThemeStore((state) => state.setFollowSystem);

    const handleSelect = useCallback(
        (id) => {
            if (id === "system") {
                setFollowSystem(true);
            } else {
                setFollowSystem(false);
                setThemeMode(id);
            }
        },
        [setFollowSystem, setThemeMode]
    );

    const activeBackground = colors.brand.primary;

    return (
        <View
            style={{
                borderColor: withAlpha(colors.text.primary, 0.3),
                alignItems: "center",
                flexDirection: "row",
                gap: 16,
                borderWidth: 1,
                paddingVertical: 2,
                paddingHorizontal: 4,
                borderRadius: 50,
            }}
        >
            {THEME_OPTIONS.map((option) => (
                <ThemeOption
                    key={option.id}
                    {...option}
                    selected={value === option.id}
                    onSelect={handleSelect}
                    activeBackground={activeBackground}
                    activeColor={colors.text.onBrand}
                    idleColor={colors.text.primary}
                />
            ))}
        </View>
    );
});

const ThemeOption = memo(function ThemeOption({
    id,
    label,
    Icon,
    size,
    selected,
    onSelect,
    activeBackground,
    activeColor,
    idleColor,
}) {
    const handlePress = useCallback(() => onSelect(id), [onSelect, id]);

    return (
        <Pressable
            onPress={handlePress}
            style={[
                {
                    padding: 6,
                    borderRadius: 50,
                },
                selected && { backgroundColor: activeBackground },
            ]}
        >
            {Icon ? (
                <Icon size={size} fill={selected ? activeColor : idleColor} />
            ) : (
                <Text
                    preset="control.sm"
                    weight="medium"
                    color={selected ? activeColor : idleColor}
                >
                    {label}
                </Text>
            )}
        </Pressable>
    );
});

