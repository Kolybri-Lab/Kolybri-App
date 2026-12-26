import { ScreenStack, Section, Text } from "@/components";
import {
    Chevron,
    Cross,
    GraduationCap,
    Info,
    Merge,
    Person,
    Power,
    SafetyShield,
    Star,
} from "@/components/svg";
import { useSettingsStore } from "@/hooks/useSettingsStore";
import { useSignIn } from "@/hooks/useSignIn";
import { useTheme } from "@/hooks/useThemeStore";
import { useUserStore } from "@/hooks/useUserStore";
import { routesNames } from "@/router/config/routesNames";
import { withAlpha } from "@/themes/color";
import { spacing } from "@/themes/tokens";
import { isProductionUpdatesChannel } from "@/updates/updateConfig";
import { useUpdateStore } from "@/updates/useUpdateStore";
import { useNavigation } from "@react-navigation/native";
import * as Updates from "expo-updates";
import {
    Bell,
    Download,
    Palette,
    SlidersHorizontal,
} from "lucide-react-native";
import { useEffect } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const RADIUS_INT = 5;
const RADIUS_EXT = 12;
const ICON_SIZE = 18;

function SettingsSection({ options }) {
    const navigation = useNavigation();
    const { colors } = useTheme();
    return (
        <View style={{ gap: 3, marginTop: spacing.tileGap }}>
            {options.map((opt, index) => (
                <Section
                    icon={opt.icon}
                    label={opt.label}
                    subtitle={opt.subtitle}
                    disabled={opt.disabled}
                    height={opt.height}
                    onPress={
                        opt.onPress ??
                        (() =>
                            navigation.navigate(opt.route, {
                                label: opt.label,
                            }))
                    }
                    //backgroundColor={withAlpha(colors.text.primary, 0.1)}
                    index={index}
                    totalLength={options.length}
                    radiusExt={RADIUS_EXT}
                    radiusInt={RADIUS_INT}
                    key={opt.key ?? opt.label}
                >
                    {opt.right !== undefined ? (
                        opt.right
                    ) : (
                        <Chevron
                            size={16}
                            fill={withAlpha(colors.text.primary, 0.3)}
                        />
                    )}
                </Section>
            ))}
        </View>
    );
}

export default function SettingsScreen({}) {
    const { signOut } = useSignIn();
    const { colors } = useTheme();
    const navigation = useNavigation();
    const profile = useUserStore((state) => state.profile);
    const token = useUserStore((state) => state.token);
    const showProfilePhoto = useSettingsStore(
        (state) => state.display.showProfilePhoto
    );
    const updateStatus = useUpdateStore((state) => state.status);
    const availableUpdate = useUpdateStore((state) => state.availableUpdate);
    const updateErrorMessage = useUpdateStore((state) => state.errorMessage);
    const checkForProdUpdate = useUpdateStore(
        (state) => state.checkForProdUpdate
    );
    const openUpdateModal = useUpdateStore((state) => state.openUpdateModal);
    const restartToApplyUpdate = useUpdateStore(
        (state) => state.restartToApplyUpdate
    );
    const markUpToDate = useUpdateStore((state) => state.markUpToDate);

    useEffect(() => {
        if (updateStatus !== "up-to-date") return;
        const timer = setTimeout(() => {
            if (useUpdateStore.getState().status === "up-to-date") {
                useUpdateStore.setState({ status: "idle" });
            }
        }, 4000);
        return () => clearTimeout(timer);
    }, [updateStatus]);
    const isProdUpdates = isProductionUpdatesChannel(
        Updates.isEnabled,
        Updates.channel
    );
    const showUpdateOption = isProdUpdates || token === "guest_token";

    const accountOptions = [
        {
            label: "Compte",
            icon: (
                <Person size={ICON_SIZE} opacity={0.6} fill={colors.text.primary} />
            ),
            route: routesNames.settings.account_settings.account,
        },
        {
            label: "Données et confidentialité",
            icon: (
                <SafetyShield
                    size={ICON_SIZE}
                    opacity={0.6}
                    fill={colors.text.primary}
                />
            ),
            route: routesNames.settings.account_settings.data_and_confidentiality,
        },
    ];
    const appOptions = [
        {
            label: "Préférences",
            icon: (
                <SlidersHorizontal
                    size={ICON_SIZE}
                    opacity={0.8}
                    color={colors.text.primary}
                />
            ),
            route: routesNames.settings.app_settings.preferences,
        },
        {
            label: "Personnalisation",
            icon: (
                <Palette
                    size={ICON_SIZE}
                    opacity={0.8}
                    color={colors.text.primary}
                />
            ),
            route: routesNames.settings.app_settings.customization,
        },
        {
            label: "Notifications",
            icon: (
                <Bell
                    size={ICON_SIZE}
                    opacity={0.8}
                    color={colors.text.primary}
                />
            ),
            route: routesNames.settings.app_settings.notifications,
        },
    ];
    const getProdUpdateOption = () => {
        const icon = (
            <Download
                size={ICON_SIZE}
                opacity={0.8}
                color={colors.text.primary}
            />
        );

        if (availableUpdate) {
            return {
                key: "prod-updates",
                label: "Mise à jour prête",
                subtitle: availableUpdate.version
                    ? `Version ${availableUpdate.version} — redémarrer pour appliquer`
                    : "Redémarrer pour appliquer la mise à jour",
                height: 64,
                icon,
                onPress: openUpdateModal,
                right: (
                    <View
                        style={{
                            paddingHorizontal: 10,
                            paddingVertical: 4,
                            borderRadius: 50,
                            backgroundColor: withAlpha(
                                colors.brand.primary,
                                0.14
                            ),
                        }}
                    >
                        <Text
                            preset="meta.sm"
                            weight="semibold"
                            color={colors.brand.primary}
                        >
                            Voir
                        </Text>
                    </View>
                ),
            };
        }

        if (updateStatus === "silent-ready") {
            return {
                key: "prod-updates",
                label: "Correctif prêt",
                subtitle: "Appuyez pour redémarrer et appliquer",
                height: 64,
                icon,
                onPress: restartToApplyUpdate,
            };
        }

        if (updateStatus === "checking" || updateStatus === "downloading") {
            return {
                key: "prod-updates",
                label:
                    updateStatus === "downloading"
                        ? "Téléchargement..."
                        : "Vérification...",
                disabled: true,
                icon,
                right: (
                    <ActivityIndicator
                        size="small"
                        color={colors.brand.primary}
                    />
                ),
            };
        }

        const subtitle =
            updateStatus === "up-to-date"
                ? "Votre application est à jour"
                : updateStatus === "error"
                  ? (updateErrorMessage ?? "Erreur lors de la vérification")
                  : undefined;

        return {
            key: "prod-updates",
            label: "Vérifier les mises à jour",
            subtitle,
            height: subtitle ? 64 : 54,
            icon,
            right: null,
            onPress: () => {
                if (isProdUpdates) {
                    checkForProdUpdate({ manual: true });
                } else {
                    markUpToDate();
                }
            },
        };
    };

    const aboutOptions = [
        ...(showUpdateOption ? [getProdUpdateOption()] : []),
        {
            label: "Notes de version",
            icon: (
                <Merge size={ICON_SIZE} opacity={0.6} fill={colors.text.primary} />
            ),
            route: routesNames.settings.about_settings.release_notes,
        },
        {
            label: "Donnez votre avis !",
            icon: <Star size={ICON_SIZE} opacity={0.6} fill={colors.text.primary} />,
            route: routesNames.settings.about_settings.feedback,
        },
        {
            label: "À propos",
            icon: <Info size={ICON_SIZE} opacity={0.6} fill={colors.text.primary} />,
            route: routesNames.settings.about_settings.about,
        },
    ];

    if (!profile) {
        return (
            <ScreenStack
                horizontalSpacing={30}
                style={{ backgroundColor: colors.background.app }}
            >
                <View
                    style={{
                        flex: 1,
                        alignItems: "center",
                        justifyContent: "center",
                    }}
                >
                    <ActivityIndicator />
                </View>
            </ScreenStack>
        );
    }

    const initials = `${profile?.name?.[0] ?? ""}${profile?.surname?.[0] ?? ""}`.toUpperCase();

    return (
        <ScreenStack
            horizontalSpacing={30}
            style={{ backgroundColor: colors.background.app }}
        >
            <ScrollView
                showsVerticalScrollIndicator={false}
                bounces={false}
                alwaysBounceVertical={false}
                overScrollMode="never"
            >
                <SafeAreaView
                    style={{
                        marginTop: 8,
                    }}
                >
                    <Pressable
                        style={{
                            flexDirection: "row",
                            gap: 16,
                            alignItems: "center",
                        }}
                        onPress={() => navigation.goBack()}
                    >
                        <Cross size={ICON_SIZE} fill={colors.text.primary} />
                        <Text preset="heading.section">Paramètres</Text>
                    </Pressable>
                </SafeAreaView>

                {/* En-tête profil compact (sans carte englobante) */}
                <View
                    style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 16,
                        paddingTop: 14,
                        paddingBottom: 6,
                    }}
                >
                    <View
                        style={{
                            padding: 2.5,
                            borderRadius: 21,
                            borderWidth: 1.5,
                            borderColor: withAlpha(colors.brand.primary, 0.35),
                            flexShrink: 0,
                        }}
                    >
                        <View
                            style={{
                                width: 60,
                                height: 76,
                                borderRadius: 18,
                                backgroundColor: withAlpha(
                                    colors.brand.primary,
                                    0.14
                                ),
                                alignItems: "center",
                                justifyContent: "center",
                                overflow: "hidden",
                            }}
                        >
                            {!showProfilePhoto || !profile?.localPhotoUri ? (
                                <Text
                                    preset="heading.page"
                                    size={22}
                                    weight="bold"
                                    color={colors.brand.primary}
                                >
                                    {initials}
                                </Text>
                            ) : (
                                <Image
                                    source={{ uri: profile.localPhotoUri }}
                                    resizeMode="cover"
                                    style={{
                                        width: 60,
                                        height: 76,
                                        transform: [{ scale: 1.1 }],
                                    }}
                                />
                            )}
                        </View>
                    </View>

                    <View style={{ flex: 1, gap: 3 }}>
                        <Text preset="heading.page" size={22} oneLine>
                            {profile?.name} {profile?.surname}
                        </Text>
                        {!!profile?.schoolName && (
                            <Text
                                preset="body.sm"
                                color={colors.text.secondary}
                                oneLine
                            >
                                {profile.schoolName}
                            </Text>
                        )}
                        {!!profile?.class?.libelle && (
                            <View
                                style={{
                                    flexDirection: "row",
                                    alignItems: "center",
                                    alignSelf: "flex-start",
                                    gap: 6,
                                    marginTop: 4,
                                    paddingHorizontal: 10,
                                    paddingVertical: 3,
                                    borderRadius: 50,
                                    backgroundColor: withAlpha(
                                        colors.brand.primary,
                                        0.12
                                    ),
                                }}
                            >
                                <GraduationCap
                                    size={14}
                                    fill={colors.brand.primary}
                                />
                                <Text
                                    preset="meta.sm"
                                    weight="semibold"
                                    color={colors.brand.primary}
                                >
                                    {profile.class.libelle}
                                </Text>
                            </View>
                        )}
                    </View>
                </View>
                <View style={{ flex: 1 }}>
                    <Text
                        preset="title.sm"
                        emphasized
                        uppercase
                        style={{ marginTop: 26 }}
                        color={colors.text.primary}
                    >
                        Paramètres de compte
                    </Text>
                    <SettingsSection options={accountOptions} />
                    <Text
                        preset="title.sm"
                        emphasized
                        uppercase
                        style={{ marginTop: 26 }}
                        color={colors.text.primary}
                    >
                        Paramètres de l'app
                    </Text>
                    <SettingsSection options={appOptions} />
                    <Text
                        preset="title.sm"
                        emphasized
                        uppercase
                        style={{ marginTop: 26 }}
                        color={colors.text.primary}
                    >
                        À propos
                    </Text>
                    <SettingsSection options={aboutOptions} />
                    <View style={{ marginTop: 28, marginBottom: 18 }}>
                        <Section
                            label={"Se déconnecter"}
                            textColor={colors.text.onBrand}
                            icon={
                                <Power
                                    size={18}
                                    opacity={0.85}
                                    fill={colors.text.onBrand}
                                />
                            }
                            onPress={signOut}
                            index={0}
                            totalLength={1}
                            backgroundColor={withAlpha(colors.state.warning, 0.8)}
                        />
                    </View>
                </View>
                <SafeAreaView edges={["bottom"]} style={{ marginBottom: 20 }}>
                    <View
                        style={{
                            backgroundColor: withAlpha(colors.surface.raised, 0.6),
                            paddingVertical: 12,
                            paddingHorizontal: 14,
                            alignItems: "center",
                            justifyContent: "center",
                            borderRadius: 20,
                        }}
                    >
                        <Text preset="body.sm" color={colors.text.secondary}>
                            Le meilleur reste à venir...
                        </Text>
                    </View>
                </SafeAreaView>
            </ScrollView>
        </ScreenStack>
    );
}

