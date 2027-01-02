import { ScreenStack, Section, Switch, Text } from "@/components";
import {
    Chevron,
    GraduationCap,
    Info,
    Merge,
    Person,
    Power,
    SafetyShield,
    Star,
} from "@/components/svg";
import { AppModalCard, ContentFrame, ExpressivePressable } from "@/components/ui";
import { useSettingsStore } from "@/hooks/useSettingsStore";
import { useSignIn } from "@/hooks/useSignIn";
import { useTheme } from "@/hooks/useThemeStore";
import { useUserStore } from "@/hooks/useUserStore";
import { routesNames } from "@/router/config/routesNames";
import { withAlpha } from "@/themes/color";
import { useResponsive } from "@/themes/responsive";
import {
    getTintAlpha,
    iconSize,
    radius,
    spacing,
    touchTarget,
} from "@/themes/tokens";
import { isProductionUpdatesChannel } from "@/updates/updateConfig";
import { useUpdateStore } from "@/updates/useUpdateStore";
import { useNavigation } from "@react-navigation/native";
import * as Updates from "expo-updates";
import Bell from "lucide-react-native/icons/bell";
import Download from "lucide-react-native/icons/download";
import Palette from "lucide-react-native/icons/palette";
import SlidersHorizontal from "lucide-react-native/icons/sliders-horizontal";
import X from "lucide-react-native/icons/x";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Image,
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const ICON_SIZE = 18;

function SettingsSection({ options }) {
    const navigation = useNavigation();
    const { colors } = useTheme();
    return (
        <View style={{ gap: spacing.tileGap, marginTop: spacing.tileGap }}>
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
                    index={index}
                    totalLength={options.length}
                    radiusExt={radius.input}
                    radiusInt={radius.tile}
                    key={opt.key ?? opt.label}
                >
                    {opt.right !== undefined ? (
                        opt.right
                    ) : (
                        <Chevron
                            size={iconSize.sm}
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
    const { colors, isDark } = useTheme();
    const { screenX, headerBtnSize } = useResponsive();
    const tint = getTintAlpha(isDark);
    const navigation = useNavigation();
    const [logoutModalVisible, setLogoutModalVisible] = useState(false);
    const [keepPersonalData, setKeepPersonalData] = useState(true);
    const [isSigningOut, setIsSigningOut] = useState(false);

    const openLogoutModal = () => {
        setKeepPersonalData(true);
        setLogoutModalVisible(true);
    };

    const closeLogoutModal = () => {
        if (isSigningOut) return;
        setLogoutModalVisible(false);
    };

    const handleConfirmSignOut = async () => {
        if (isSigningOut) return;
        setIsSigningOut(true);
        try {
            await signOut({ clearPersonalData: !keepPersonalData });
            setLogoutModalVisible(false);
        } catch (error) {
            console.warn("Échec lors de la déconnexion :", error);
        } finally {
            setIsSigningOut(false);
        }
    };
    const profile = useUserStore((state) => state.profile);
    const token = useUserStore((state) => state.token);
    const showProfilePhoto = useSettingsStore(
        (state) => state.display.showProfilePhoto
    );
    const updateStatus = useUpdateStore((state) => state.status);
    const availableUpdate = useUpdateStore((state) => state.availableUpdate);
    const updateErrorMessage = useUpdateStore((state) => state.errorMessage);
    const checkForProdUpdate = useUpdateStore((state) => state.checkForProdUpdate);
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
                <Bell size={ICON_SIZE} opacity={0.8} color={colors.text.primary} />
            ),
            route: routesNames.settings.app_settings.notifications,
        },
    ];
    const getProdUpdateOption = () => {
        const icon = (
            <Download size={ICON_SIZE} opacity={0.8} color={colors.text.primary} />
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
                            paddingHorizontal: spacing.smMd,
                            paddingVertical: spacing.xs,
                            borderRadius: radius.pill,
                            backgroundColor: withAlpha(
                                colors.brand.primary,
                                tint.soft
                            ),
                        }}
                    >
                        <Text
                            preset="label.sm"
                            emphasized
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
                    <ActivityIndicator size="small" color={colors.brand.primary} />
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
                horizontalSpacing={0}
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

    const initials =
        `${profile?.name?.[0] ?? ""}${profile?.surname?.[0] ?? ""}`.toUpperCase();

    return (
        <ScreenStack
            horizontalSpacing={0}
            style={{ backgroundColor: colors.background.app }}
        >
            <ContentFrame style={{ paddingHorizontal: screenX }}>
                <SafeAreaView
                    edges={["top"]}
                    style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        paddingTop: spacing.sm,
                        paddingBottom: spacing.md,
                        gap: spacing.smMd,
                    }}
                >
                    <ExpressivePressable
                        variant="icon"
                        radiusMorph={[headerBtnSize / 2, radius.input]}
                        hitSlop={4}
                        accessibilityRole="button"
                        accessibilityLabel="Fermer les paramètres"
                        onPress={() => navigation.goBack()}
                        style={{
                            width: headerBtnSize,
                            height: headerBtnSize,
                            borderRadius: radius.pill,
                            backgroundColor: colors.surface.default,
                            alignItems: "center",
                            justifyContent: "center",
                        }}
                    >
                        <X
                            size={iconSize.md}
                            strokeWidth={2.5}
                            color={colors.text.primary}
                        />
                    </ExpressivePressable>
                    <Text preset="headline.sm" emphasized style={{ flex: 1 }}>
                        Paramètres
                    </Text>
                </SafeAreaView>
            </ContentFrame>

            <ScrollView
                showsVerticalScrollIndicator={false}
                bounces={false}
                alwaysBounceVertical={false}
                overScrollMode="never"
            >
                <ContentFrame style={{ paddingHorizontal: screenX }}>
                    {/* En-tête profil compact (sans carte englobante) */}
                    <View
                        style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: spacing.md,
                            paddingTop: spacing.sm,
                            paddingBottom: spacing.sm,
                        }}
                    >
                        <View
                            style={{
                                padding: 3,
                                borderRadius: radius.md + 3,
                                borderWidth: 1.5,
                                borderColor: withAlpha(
                                    colors.brand.primary,
                                    tint.border
                                ),
                                flexShrink: 0,
                            }}
                        >
                            <View
                                style={{
                                    width: 60,
                                    height: 76,
                                    borderRadius: radius.md,
                                    backgroundColor: withAlpha(
                                        colors.brand.primary,
                                        tint.soft
                                    ),
                                    alignItems: "center",
                                    justifyContent: "center",
                                    overflow: "hidden",
                                }}
                            >
                                {!showProfilePhoto || !profile?.localPhotoUri ? (
                                    <Text
                                        preset="title.lg"
                                        emphasized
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

                        <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
                            <Text preset="title.lg" emphasized oneLine>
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
                                        gap: spacing.xs,
                                        marginTop: spacing.xs,
                                        paddingHorizontal: spacing.smMd,
                                        paddingVertical: spacing.xxs,
                                        borderRadius: radius.pill,
                                        backgroundColor: withAlpha(
                                            colors.brand.primary,
                                            tint.soft
                                        ),
                                    }}
                                >
                                    <GraduationCap
                                        size={14}
                                        fill={colors.brand.primary}
                                    />
                                    <Text
                                        preset="label.sm"
                                        emphasized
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
                            style={{
                                marginTop: spacing.sectionGap,
                                paddingHorizontal: spacing.sm,
                            }}
                            color={colors.text.primary}
                        >
                            Paramètres de compte
                        </Text>
                        <SettingsSection options={accountOptions} />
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
                            Paramètres de l'app
                        </Text>
                        <SettingsSection options={appOptions} />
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
                            À propos
                        </Text>
                        <SettingsSection options={aboutOptions} />
                        <View
                            style={{
                                marginTop: spacing.lg,
                                marginBottom: spacing.md,
                            }}
                        >
                            <Section
                                label={"Se déconnecter"}
                                textColor={colors.text.onBrand}
                                icon={
                                    <Power
                                        size={ICON_SIZE}
                                        opacity={0.85}
                                        fill={colors.text.onBrand}
                                    />
                                }
                                onPress={openLogoutModal}
                                index={0}
                                totalLength={1}
                                backgroundColor={withAlpha(
                                    colors.state.warning,
                                    isDark ? 0.85 : 0.9
                                )}
                            />
                        </View>
                    </View>
                    <SafeAreaView
                        edges={["bottom"]}
                        style={{ marginBottom: spacing.mdLg }}
                    >
                        <View
                            style={{
                                backgroundColor: withAlpha(
                                    colors.surface.raised,
                                    0.6
                                ),
                                paddingVertical: spacing.smMd,
                                paddingHorizontal: spacing.md,
                                alignItems: "center",
                                justifyContent: "center",
                                borderRadius: radius.card,
                            }}
                        >
                            <Text preset="body.sm" color={colors.text.secondary}>
                                Le meilleur reste à venir...
                            </Text>
                        </View>
                    </SafeAreaView>
                </ContentFrame>
            </ScrollView>

            <Modal
                visible={logoutModalVisible}
                transparent
                animationType="fade"
                statusBarTranslucent
                onRequestClose={closeLogoutModal}
            >
                <View
                    style={[
                        styles.modalBackdrop,
                        { backgroundColor: colors.background.modal },
                    ]}
                >
                    <Pressable
                        onPress={closeLogoutModal}
                        style={StyleSheet.absoluteFill}
                    />
                    <AppModalCard>
                        <View style={{ padding: spacing.lg, gap: spacing.md }}>
                            <View
                                style={{
                                    flexDirection: "row",
                                    alignItems: "center",
                                    gap: spacing.smMd,
                                }}
                            >
                                <View
                                    style={{
                                        width: 40,
                                        height: 40,
                                        borderRadius: radius.pill,
                                        alignItems: "center",
                                        justifyContent: "center",
                                        backgroundColor: withAlpha(
                                            colors.state.warning,
                                            isDark ? 0.2 : 0.14
                                        ),
                                    }}
                                >
                                    <Power
                                        size={iconSize.sm}
                                        fill={colors.state.warning}
                                    />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text
                                        preset="title.md"
                                        emphasized
                                        color={colors.text.primary}
                                    >
                                        Se déconnecter
                                    </Text>
                                    <Text
                                        preset="body.sm"
                                        color={colors.text.secondary}
                                    >
                                        Votre session et votre cache scolaire seront
                                        effacés.
                                    </Text>
                                </View>
                            </View>

                            <ExpressivePressable
                                variant="tile"
                                onPress={() => setKeepPersonalData((prev) => !prev)}
                                disabled={isSigningOut}
                                style={{
                                    flexDirection: "row",
                                    alignItems: "center",
                                    gap: spacing.smMd,
                                    padding: spacing.md,
                                    borderRadius: radius.card,
                                    backgroundColor: colors.surface.raised,
                                }}
                            >
                                <View style={{ flex: 1, gap: spacing.xxs }}>
                                    <Text
                                        preset="title.sm"
                                        emphasized
                                        color={colors.text.primary}
                                    >
                                        Conserver mes données personnalisées
                                    </Text>
                                    <Text
                                        preset="body.sm"
                                        color={colors.text.secondary}
                                    >
                                        Devoirs personnalisés, notes simulées et
                                        couleurs de matières pour ce compte.
                                        Supprimées automatiquement si un autre compte
                                        se connecte.
                                    </Text>
                                </View>
                                <Switch
                                    value={keepPersonalData}
                                    onValueChange={setKeepPersonalData}
                                    disabled={isSigningOut}
                                />
                            </ExpressivePressable>

                            {!keepPersonalData && (
                                <Text
                                    preset="body.sm"
                                    color={colors.state.warning}
                                    style={{ paddingHorizontal: spacing.xs }}
                                >
                                    Toutes vos données personnalisées et préférences
                                    de compte seront définitivement effacées de cet
                                    appareil.
                                </Text>
                            )}

                            <View
                                style={{
                                    flexDirection: "row",
                                    gap: spacing.sm,
                                    marginTop: spacing.xs,
                                }}
                            >
                                <ExpressivePressable
                                    variant="button"
                                    onPress={closeLogoutModal}
                                    disabled={isSigningOut}
                                    style={{
                                        flex: 1,
                                        minHeight: touchTarget.comfortable,
                                        borderRadius: radius.pill,
                                        alignItems: "center",
                                        justifyContent: "center",
                                        paddingHorizontal: spacing.md,
                                        backgroundColor: colors.surface.raised,
                                    }}
                                >
                                    <Text
                                        preset="label.lg"
                                        emphasized
                                        color={colors.text.primary}
                                    >
                                        Annuler
                                    </Text>
                                </ExpressivePressable>
                                <ExpressivePressable
                                    variant="button"
                                    onPress={handleConfirmSignOut}
                                    disabled={isSigningOut}
                                    style={{
                                        flex: 1,
                                        minHeight: touchTarget.comfortable,
                                        borderRadius: radius.pill,
                                        alignItems: "center",
                                        justifyContent: "center",
                                        paddingHorizontal: spacing.md,
                                        backgroundColor: colors.state.warning,
                                        opacity: isSigningOut ? 0.7 : 1,
                                    }}
                                >
                                    {isSigningOut ? (
                                        <ActivityIndicator
                                            size="small"
                                            color={colors.text.onBrand}
                                        />
                                    ) : (
                                        <Text
                                            preset="label.lg"
                                            emphasized
                                            color={colors.text.onBrand}
                                        >
                                            {keepPersonalData
                                                ? "Se déconnecter"
                                                : "Tout effacer"}
                                        </Text>
                                    )}
                                </ExpressivePressable>
                            </View>
                        </View>
                    </AppModalCard>
                </View>
            </Modal>
        </ScreenStack>
    );
}

const styles = StyleSheet.create({
    modalBackdrop: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        padding: spacing.lg,
    },
});
