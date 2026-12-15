import { Section, Switch, Text } from "@/components";
import { Lightning, Moon, Sun } from "@/components/svg";
import { useSettingsStore } from "@/hooks/useSettingsStore";
import { useTheme, useThemeStore } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import { Tag, Vibrate } from "lucide-react-native";
import { memo, useCallback } from "react";
import { Pressable, View } from "react-native";
import SettingSectionLayout from "./components/SettingSectionLayout";

const ICON_SIZE = 18;
const RADIUS_INT = 5;
const RADIUS_EXT = 12;

export default function PreferencesScreen({ route }) {
    const label = route?.params?.label || "Préférences";
    const { colors } = useTheme();

    const statusBadgeVisible = useSettingsStore(
        (state) => state.display.showStatusBadge
    );
    const hapticsEnabled = useSettingsStore(
        (state) => state.interactions.hapticsFeedback
    );
    const animationsEnabled = useSettingsStore(
        (state) => state.interactions.playAnimations
    );

    const updateDisplay = useSettingsStore((state) => state.updateDisplay);
    const updateInteractions = useSettingsStore(
        (state) => state.updateInteractions
    );

    const groups = [
        {
            title: "Apparence & affichage",
            items: [
                {
                    label: "Thème",
                    icon: (
                        <Sun
                            fill={colors.text.primary}
                            size={ICON_SIZE}
                            opacity={0.6}
                        />
                    ),
                    children: <ThemeSelector />,
                },
                {
                    label: "Badge d'état",
                    subtitle: "Affiche l'état de synchronisation",
                    height: 64,
                    icon: (
                        <Tag
                            color={colors.text.primary}
                            size={ICON_SIZE}
                            opacity={0.8}
                        />
                    ),
                    children: (
                        <Switch
                            value={statusBadgeVisible}
                            onValueChange={(nextValue) =>
                                updateDisplay({ showStatusBadge: nextValue })
                            }
                        />
                    ),
                },
            ],
        },
        {
            title: "Interactions",
            items: [
                {
                    label: "Jouer les animations",
                    subtitle: "Effets visuels et transitions",
                    height: 64,
                    icon: (
                        <Lightning
                            stroke={colors.text.primary}
                            size={ICON_SIZE}
                            opacity={0.6}
                        />
                    ),
                    children: (
                        <Switch
                            value={animationsEnabled}
                            onValueChange={(nextValue) =>
                                updateInteractions({ playAnimations: nextValue })
                            }
                        />
                    ),
                },
                {
                    label: "Retours haptiques",
                    subtitle: "Vibrations lors des actions",
                    height: 64,
                    icon: (
                        <Vibrate
                            stroke={colors.text.primary}
                            size={ICON_SIZE}
                            opacity={0.8}
                        />
                    ),
                    children: (
                        <Switch
                            value={hapticsEnabled}
                            onValueChange={(nextValue) =>
                                updateInteractions({ hapticsFeedback: nextValue })
                            }
                        />
                    ),
                },
            ],
        },
    ];

    return (
        <SettingSectionLayout
            label={label}
            subtitle="Thème, affichage et retours d'interaction"
        >
            <View style={{ gap: 24, paddingBottom: 32 }}>
                {groups.map((group) => (
                    <View key={group.title} style={{ gap: 8 }}>
                        <Text
                            preset="label2"
                            color={withAlpha(colors.text.primary, 0.7)}
                        >
                            {group.title}
                        </Text>
                        <View style={{ gap: 3 }}>
                            {group.items.map(
                                (
                                    { children, icon, label: itemLabel, ...extra },
                                    index
                                ) => (
                                    <Section
                                        key={itemLabel}
                                        label={itemLabel}
                                        icon={icon}
                                        disabled
                                        index={index}
                                        totalLength={group.items.length}
                                        radiusExt={RADIUS_EXT}
                                        radiusInt={RADIUS_INT}
                                        {...extra}
                                    >
                                        {children}
                                    </Section>
                                )
                            )}
                        </View>
                    </View>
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
