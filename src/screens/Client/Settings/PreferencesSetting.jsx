import { Section, Switch, Text } from "@/components";
import { Lightning, Moon, Sun } from "@/components/svg";
import { ExpressivePressable } from "@/components/ui";
import { useSettingsStore } from "@/hooks/useSettingsStore";
import { useTheme, useThemeStore } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import { radius, spacing } from "@/themes/tokens";
import Tag from "lucide-react-native/icons/tag";
import Vibrate from "lucide-react-native/icons/vibrate";
import { memo, useCallback } from "react";
import { View } from "react-native";
import SettingSectionLayout from "./components/SettingSectionLayout";

const ICON_SIZE = 18;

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
    const updateInteractions = useSettingsStore((state) => state.updateInteractions);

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
                    icon: (
                        <Tag
                            color={colors.text.primary}
                            size={ICON_SIZE}
                            opacity={0.8}
                        />
                    ),
                    onPress: () =>
                        updateDisplay({ showStatusBadge: !statusBadgeVisible }),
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
                    icon: (
                        <Lightning
                            stroke={colors.text.primary}
                            size={ICON_SIZE}
                            opacity={0.6}
                        />
                    ),
                    onPress: () =>
                        updateInteractions({
                            playAnimations: !animationsEnabled,
                        }),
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
                    icon: (
                        <Vibrate
                            stroke={colors.text.primary}
                            size={ICON_SIZE}
                            opacity={0.8}
                        />
                    ),
                    onPress: () =>
                        updateInteractions({
                            hapticsFeedback: !hapticsEnabled,
                        }),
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
            <View style={{ gap: spacing.sectionGap, paddingBottom: spacing.xl }}>
                {groups.map((group) => (
                    <View key={group.title} style={{ gap: spacing.tileGap }}>
                        <Text
                            preset="title.sm"
                            emphasized
                            uppercase
                            color={colors.text.primary}
                            style={{ paddingHorizontal: spacing.sm }}
                        >
                            {group.title}
                        </Text>
                        <View style={{ gap: spacing.tileGap }}>
                            {group.items.map(
                                (
                                    { children, icon, label: itemLabel, ...extra },
                                    index
                                ) => (
                                    <Section
                                        key={itemLabel}
                                        label={itemLabel}
                                        icon={icon}
                                        index={index}
                                        totalLength={group.items.length}
                                        radiusExt={radius.input}
                                        radiusInt={radius.tile}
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
    { id: "dark", Icon: Moon, size: 18, a11y: "Thème sombre" },
    { id: "system", label: "Auto", a11y: "Thème automatique" },
    { id: "light", Icon: Sun, size: 20, a11y: "Thème clair" },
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
                borderColor: withAlpha(colors.text.primary, 0.25),
                alignItems: "center",
                flexDirection: "row",
                gap: spacing.xs,
                borderWidth: 1,
                padding: spacing.xxs,
                borderRadius: radius.pill,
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
    a11y,
    selected,
    onSelect,
    activeBackground,
    activeColor,
    idleColor,
}) {
    const handlePress = useCallback(() => onSelect(id), [onSelect, id]);

    return (
        <ExpressivePressable
            variant="chip"
            radiusMorph={false}
            accessibilityRole="button"
            accessibilityLabel={a11y}
            accessibilityState={{ selected }}
            onPress={handlePress}
            style={[
                {
                    paddingHorizontal: spacing.sm,
                    paddingVertical: spacing.xs + spacing.xxs,
                    minWidth: 36,
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: radius.pill,
                },
                selected && { backgroundColor: activeBackground },
            ]}
        >
            {Icon ? (
                <Icon size={size} fill={selected ? activeColor : idleColor} />
            ) : (
                <Text
                    preset="label.md"
                    emphasized={selected}
                    color={selected ? activeColor : idleColor}
                >
                    {label}
                </Text>
            )}
        </ExpressivePressable>
    );
});
