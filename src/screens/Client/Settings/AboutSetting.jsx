import { Section, Text } from "@/components";
import {
    Chevron,
    Discord as DiscordLogo,
    Github as GithubLogo,
    Info,
    Kolybri as KolybriLogo,
    Link,
    Person,
} from "@/components/svg";
import { DISCORD_URL, GITHUB_URL } from "@/constants/config";
import { useTheme } from "@/hooks/useThemeStore";
import { routesNames } from "@/router/config/routesNames";
import { withAlpha } from "@/themes/color";
import { iconSize, radius, spacing } from "@/themes/tokens";
import { openUrl } from "@/utils/url";
import { useNavigation } from "@react-navigation/native";
import Heart from "lucide-react-native/icons/heart";
import Share2 from "lucide-react-native/icons/share-2";
import { Image, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import AnimatedFrenchFlag from "./components/AnimatedFrenchFlag";
import SettingSectionLayout from "./components/SettingSectionLayout";

export default function AboutScreen({ route }) {
    const label = route?.params?.label || "À propos";
    const navigation = useNavigation();
    const { colors } = useTheme();
    return (
        <SettingSectionLayout label={label}>
            <View style={{ gap: spacing.lg }}>
                <View
                    style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-around",
                    }}
                >
                    <AnimatedFrenchFlag baseRotation={350} />
                    <View
                        style={{
                            backgroundColor: colors.surface.default,
                            padding: spacing.md,
                            borderRadius: radius.card,
                            alignItems: "center",
                            justifyContent: "center",
                        }}
                    >
                        <KolybriLogo size={100} />
                    </View>
                    <AnimatedFrenchFlag baseRotation={10} />
                </View>

                <View
                    style={{
                        justifyContent: "center",
                        alignItems: "center",
                        backgroundColor: withAlpha(colors.surface.raised, 0.7),
                        padding: spacing.md,
                        borderRadius: radius.card,
                    }}
                >
                    <Text preset="body.md" align="center">
                        Kolybri simplifie l'accès à vos données École Directe grâce à
                        une interface moderne, rapide et respectueuse de votre vie
                        privée. Aucune donnée n'est collectée ni revendue : votre
                        confidentialité est notre priorité.
                    </Text>
                </View>
            </View>

            <View
                style={{ gap: spacing.tileGap, flex: 1, justifyContent: "center" }}
            >
                <Text
                    preset="title.sm"
                    emphasized
                    uppercase
                    style={{
                        marginTop: spacing.sectionGap,
                        paddingHorizontal: spacing.sm,
                    }}
                    color={colors.text.primary}
                >
                    Développeurs principaux
                </Text>
                <Section
                    index={0}
                    totalLength={2}
                    label={"As de Pique"}
                    icon={
                        <Image
                            source={{
                                uri: "https://avatars.githubusercontent.com/u/187793762?v=4",
                            }}
                            style={{
                                width: 32,
                                height: 32,
                                borderRadius: radius.pill,
                            }}
                        />
                    }
                    onPress={() => openUrl("https://github.com/as2pick")}
                >
                    <Link
                        size={iconSize.md}
                        fill={withAlpha(colors.text.primary, 0.3)}
                    />
                </Section>
                <Section
                    index={1}
                    totalLength={2}
                    label={"Lucilus"}
                    icon={
                        <Image
                            source={{
                                uri: "https://avatars.githubusercontent.com/u/208399537?v=4",
                            }}
                            style={{
                                width: 32,
                                height: 32,
                                borderRadius: radius.pill,
                            }}
                        />
                    }
                    onPress={() => openUrl("https://github.com/Lucilus78")}
                >
                    <Link
                        size={iconSize.md}
                        fill={withAlpha(colors.text.primary, 0.3)}
                    />
                </Section>
                <Text
                    preset="title.sm"
                    emphasized
                    uppercase
                    style={{
                        marginTop: spacing.sectionGap,
                        paddingHorizontal: spacing.sm,
                    }}
                    color={colors.text.primary}
                >
                    Le projet et les contributeurs
                </Text>
                <View style={{ gap: spacing.cardGap }}>
                    <View
                        style={{
                            flexDirection: "row",
                            justifyContent: "space-between",
                            gap: spacing.cardGap,
                        }}
                    >
                        <View style={{ flex: 1 }}>
                            <Section
                                index={0}
                                totalLength={1}
                                label={"Github"}
                                icon={
                                    <GithubLogo
                                        size={22}
                                        fill={colors.text.primary}
                                    />
                                }
                                onPress={() => openUrl(GITHUB_URL)}
                            >
                                <Link
                                    size={iconSize.md}
                                    fill={withAlpha(colors.text.primary, 0.3)}
                                />
                            </Section>
                        </View>
                        <View style={{ flex: 1 }}>
                            <Section
                                index={0}
                                totalLength={1}
                                label={"Discord"}
                                icon={
                                    <DiscordLogo
                                        size={22}
                                        fill={colors.text.primary}
                                    />
                                }
                                onPress={() => openUrl(DISCORD_URL)}
                            >
                                <Link
                                    size={iconSize.md}
                                    fill={withAlpha(colors.text.primary, 0.3)}
                                />
                            </Section>
                        </View>
                    </View>
                    <View style={{ gap: spacing.tileGap }}>
                        <Section
                            index={0}
                            totalLength={3}
                            label={"Contributeurs"}
                            icon={<Person size={20} fill={colors.text.primary} />}
                            onPress={() =>
                                navigation.navigate(
                                    routesNames.settings.about_settings.contributors,
                                    { label: "Contributeurs" }
                                )
                            }
                        >
                            <Chevron
                                size={iconSize.sm}
                                fill={withAlpha(colors.text.primary, 0.3)}
                            />
                        </Section>
                        <Section
                            index={1}
                            totalLength={3}
                            label={"Partager l'application"}
                            icon={<Share2 size={20} color={colors.text.primary} />}
                            onPress={() =>
                                navigation.navigate(
                                    routesNames.settings.about_settings.share
                                )
                            }
                        >
                            <Chevron
                                size={iconSize.sm}
                                fill={withAlpha(colors.text.primary, 0.3)}
                            />
                        </Section>
                        <Section
                            index={2}
                            totalLength={3}
                            label={"Plus..."}
                            icon={<Info size={22} fill={colors.text.primary} />}
                            onPress={() =>
                                navigation.navigate(
                                    routesNames.settings.about_settings.plus,
                                    { label: "Plus" }
                                )
                            }
                        >
                            <Chevron
                                size={iconSize.sm}
                                fill={withAlpha(colors.text.primary, 0.3)}
                            />
                        </Section>
                    </View>
                </View>
            </View>

            <SafeAreaView
                edges={["bottom"]}
                style={{
                    alignItems: "center",
                    gap: spacing.xs,
                    marginVertical: spacing.mdLg,
                }}
            >
                <Text preset="body.md" emphasized align="center">
                    Cette application a été designée, conçue et développée par des
                    étudiants français avec
                </Text>
                <Heart fill={"hsl(0, 70%, 60%)"} color={"transparent"} size={28} />
                <Text preset="label.sm" color={withAlpha(colors.text.primary, 0.25)}>
                    mais genre vrm ;-)
                </Text>
            </SafeAreaView>
        </SettingSectionLayout>
    );
}
