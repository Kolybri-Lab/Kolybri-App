import { Switch, Text, TextInput } from "@/components";
import { SendingCheckLottie } from "@/components/lottie";
import { ExpressivePressable } from "@/components/ui";
import { useTheme } from "@/hooks/useThemeStore";
import { routesNames } from "@/router/config/routesNames";
import { sendDevReport } from "@/services/feedbackService";
import { withAlpha } from "@/themes/color";
import {
    getTintAlpha,
    iconSize,
    radius,
    spacing,
    touchTarget,
    typography,
} from "@/themes/tokens";
import { useNavigation } from "@react-navigation/native";
import * as Application from "expo-application";
import * as Device from "expo-device";
import { Lock } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import {
    PixelRatio,
    Platform,
    ScrollView,
    useWindowDimensions,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import SettingSectionLayout from "./components/SettingSectionLayout";

const FEEDBACK_OPT = [
    { name: "Général", placeHolderMessage: "Comment trouvez vous l'application ?" },
    { name: "Style", placeHolderMessage: "Joli, trop sombre, coloré, petit..." },
    {
        name: "Fonctionnalités",
        placeHolderMessage: "Ce que vous voulez, ou ce qui est peu pratique",
    },
    {
        name: "Bug",
        placeHolderMessage: "Un comportement bizarre de l'app, soyez précis.",
    },
];

const DEFAULT_TECH_SHARING = {
    modelInfo: true,
    osInfo: true,
    screenInfo: true,
    theme: true,
};

const MESSAGE_MAX_LENGTH = 500;
const TITLE_MAX_LENGTH = 50;

export default function FeedbackScreen({ route }) {
    const label = route?.params?.label || "Vos retours";
    const navigation = useNavigation();
    const { width, height } = useWindowDimensions();
    const scale = PixelRatio.get();
    const [error, setError] = useState("");
    const { colors, isDark } = useTheme();
    const tint = getTintAlpha(isDark);
    const [activeChip, setActiveChip] = useState(FEEDBACK_OPT[0]);
    const [isSending, setIsSending] = useState(false);
    const [isSent, setIsSent] = useState(false);
    const [focusedField, setFocusedField] = useState(null);
    const [formValues, setFormValues] = useState({
        title: "",
        message: "",
        tech: DEFAULT_TECH_SHARING,
    });

    const updateField = (field, value) => {
        setFormValues((prev) => ({ ...prev, [field]: value }));
        setError("");
    };

    useEffect(() => {
        if (error === "") return;
        const timer = setTimeout(() => setError(""), 4000);
        return () => clearTimeout(timer);
    }, [error]);

    const toggleTechSharing = (key) =>
        setFormValues((prev) => ({
            ...prev,
            tech: { ...prev.tech, [key]: !prev.tech[key] },
        }));

    const isFormValid =
        formValues.title.trim().length > 0 && formValues.message.trim().length > 0;

    const TECH_OPTIONS = useMemo(
        () => [
            {
                storeKey: "appVersion",
                title: "Version de l'application",
                locked: true,
                subtitle: Application.nativeApplicationVersion,
            },
            {
                storeKey: "modelInfo",
                title: "Modèle du téléphone",
                subtitle:
                    [Device.brand, Device.modelName]
                        .filter(Boolean)
                        .join(" ") || "Modèle inconnu",
            },
            {
                storeKey: "osInfo",
                title: "Version du système",
                subtitle:
                    `${Device.osName ?? Platform.OS} ${Device.osVersion ?? ""} ${Device.osBuildId ?? ""}`.trim(),
            },
            {
                storeKey: "screenInfo",
                title: "Dimensions de l'écran",
                subtitle: `${Math.round(width)} × ${Math.round(height)} px · échelle ${scale}x`,
            },
            {
                storeKey: "theme",
                title: "Thème utilisé",
                subtitle: isDark ? "Sombre" : "Clair",
            },
        ],
        [isDark, width, height, scale]
    );

    const techPayload = useMemo(() => {
        return TECH_OPTIONS.reduce((acc, option) => {
            const isIncluded = option.locked || formValues.tech[option.storeKey];
            acc[option.storeKey] = isIncluded ? option.subtitle : "Partage refusé";
            return acc;
        }, {});
    }, [formValues.tech, TECH_OPTIONS]);

    const feedbackPayload = {
        category: activeChip.name,
        title: formValues.title,
        message: formValues.message,
        tech: techPayload,
    };

    const sendFeedback = () => {
        if (isSending) return;
        if (!isFormValid) {
            setError("Veuillez compléter tous les champs requis (*)");
            return;
        }
        setIsSending(true);
        sendDevReport({ type: "feedback", form: feedbackPayload })
            .then(({ success, message }) => {
                if (!success && message) setError(message);
                else if (success) {
                    setFormValues({
                        title: "",
                        message: "",
                        tech: DEFAULT_TECH_SHARING,
                    });
                    setActiveChip(FEEDBACK_OPT[0]);
                    setIsSent(true);
                }
            })
            .finally(() => setIsSending(false));
    };

    if (isSent) {
        return (
            <SettingSectionLayout label={label}>
                <SafeAreaView
                    edges={["bottom"]}
                    style={{
                        flex: 1,
                        alignItems: "center",
                        justifyContent: "center",
                        gap: spacing.md,
                        paddingHorizontal: spacing.lg,
                    }}
                >
                    <View
                        style={{
                            width: 96,
                            height: 96,
                            borderRadius: radius.pill,
                            backgroundColor: withAlpha(
                                colors.state.success,
                                tint.soft
                            ),
                            alignItems: "center",
                            justifyContent: "center",
                            marginBottom: spacing.sm,
                        }}
                    >
                        <SendingCheckLottie
                            loop={false}
                            autoPlay
                            style={{ width: 140, height: 140 }}
                        />
                    </View>
                    <Text preset="title.lg" emphasized align="center">
                        Merci pour votre retour !
                    </Text>
                    <Text
                        preset="body.lg"
                        color={colors.text.secondary}
                        align="center"
                    >
                        Votre message a bien été envoyé à l'équipe. On y jette un œil
                        très vite.
                    </Text>
                    <ExpressivePressable
                        variant="button"
                        onPress={() => {
                            navigation.navigate(routesNames.settings.home);
                            const unsubscribe = navigation.addListener(
                                "transitionEnd",
                                () => {
                                    unsubscribe();
                                    setIsSent(false);
                                }
                            );
                        }}
                        accessibilityRole="button"
                        style={{
                            backgroundColor: colors.brand.primary,
                            minHeight: touchTarget.comfortable,
                            paddingHorizontal: spacing.lg,
                            borderRadius: radius.input,
                            alignItems: "center",
                            justifyContent: "center",
                            marginTop: spacing.md,
                        }}
                    >
                        <Text
                            preset="label.lg"
                            emphasized
                            color={colors.text.onBrand}
                        >
                            Retour aux paramètres
                        </Text>
                    </ExpressivePressable>
                </SafeAreaView>
            </SettingSectionLayout>
        );
    }

    return (
        <SettingSectionLayout
            label={label}
            subtitle={"Un bug, une idée, un coup de gueule : on lit tout."}
        >
            <View style={{ gap: spacing.sectionGap, paddingBottom: spacing.md }}>
                <View style={{ gap: spacing.tileGap }}>
                    <Text
                        preset="title.sm"
                        emphasized
                        uppercase
                        color={colors.text.primary}
                        style={{ paddingHorizontal: spacing.sm }}
                    >
                        Sur quoi porte votre retour ?
                    </Text>
                    <ScrollView
                        horizontal
                        contentContainerStyle={{
                            gap: spacing.cardGap,
                            paddingTop: spacing.xs,
                        }}
                        showsHorizontalScrollIndicator={false}
                    >
                        {FEEDBACK_OPT.map((option) => {
                            const isActive = option.name === activeChip.name;

                            return (
                                <ExpressivePressable
                                    key={option.name}
                                    variant="chip"
                                    radiusMorph={false}
                                    accessibilityRole="button"
                                    accessibilityState={{ selected: isActive }}
                                    onPress={() => setActiveChip(option)}
                                    style={{
                                        paddingHorizontal: spacing.md,
                                        paddingVertical: spacing.sm,
                                        justifyContent: "center",
                                        borderRadius: radius.pill,
                                        borderColor: isActive
                                            ? colors.brand.primary
                                            : colors.border.subtle,
                                        borderWidth: 1.5,
                                        backgroundColor: isActive
                                            ? withAlpha(
                                                  colors.brand.primary,
                                                  tint.soft
                                              )
                                            : colors.surface.default,
                                    }}
                                >
                                    <Text
                                        preset="label.lg"
                                        emphasized={isActive}
                                        color={
                                            isActive
                                                ? colors.brand.primary
                                                : colors.text.secondary
                                        }
                                    >
                                        {option.name}
                                    </Text>
                                </ExpressivePressable>
                            );
                        })}
                    </ScrollView>
                </View>

                <View style={{ gap: spacing.tileGap }}>
                    <View
                        style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: spacing.xs,
                            paddingHorizontal: spacing.sm,
                        }}
                    >
                        <Text
                            preset="title.sm"
                            emphasized
                            uppercase
                            color={colors.text.primary}
                        >
                            Titre
                        </Text>
                        <Text
                            preset="title.sm"
                            emphasized
                            color={colors.brand.primary}
                        >
                            *
                        </Text>
                    </View>
                    <View style={{ gap: spacing.xs }}>
                        <TextInput
                            value={formValues.title}
                            placeholder={"Résumez en quelques mots"}
                            maxLength={TITLE_MAX_LENGTH}
                            onChangeText={(text) => updateField("title", text)}
                            onFocus={() => setFocusedField("title")}
                            onBlur={() =>
                                setFocusedField((prev) =>
                                    prev === "title" ? null : prev
                                )
                            }
                            autoCapitalize="sentences"
                            style={{
                                backgroundColor: colors.surface.default,
                                borderColor:
                                    focusedField === "title"
                                        ? colors.brand.primary
                                        : colors.border.subtle,
                                borderWidth: 1.5,
                                borderRadius: radius.input,
                                paddingVertical: spacing.smMd,
                                paddingHorizontal: spacing.md,
                                fontSize: typography["body.lg"].fontSize,
                                color: colors.text.primary,
                            }}
                            placeholderTextColor={withAlpha(
                                colors.text.primary,
                                0.35
                            )}
                        />
                        <Text
                            preset="body.sm"
                            align="right"
                            color={colors.text.secondary}
                        >
                            {formValues.title.length}/{TITLE_MAX_LENGTH}
                        </Text>
                    </View>
                </View>

                <View style={{ gap: spacing.tileGap }}>
                    <View
                        style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: spacing.xs,
                            paddingHorizontal: spacing.sm,
                        }}
                    >
                        <Text
                            preset="title.sm"
                            emphasized
                            uppercase
                            color={colors.text.primary}
                        >
                            Votre message
                        </Text>
                        <Text
                            preset="title.sm"
                            emphasized
                            color={colors.brand.primary}
                        >
                            *
                        </Text>
                    </View>
                    <View style={{ gap: spacing.xs }}>
                        <TextInput
                            value={formValues.message}
                            placeholder={activeChip.placeHolderMessage}
                            multiline
                            textAlignVertical="top"
                            maxLength={MESSAGE_MAX_LENGTH}
                            onChangeText={(text) => updateField("message", text)}
                            onFocus={() => setFocusedField("message")}
                            onBlur={() =>
                                setFocusedField((prev) =>
                                    prev === "message" ? null : prev
                                )
                            }
                            style={{
                                backgroundColor: colors.surface.default,
                                borderColor:
                                    focusedField === "message"
                                        ? colors.brand.primary
                                        : colors.border.subtle,
                                borderWidth: 1.5,
                                borderRadius: radius.input,
                                paddingVertical: spacing.smMd,
                                paddingHorizontal: spacing.md,
                                height: 112,
                                fontSize: typography["body.lg"].fontSize,
                                color: colors.text.primary,
                            }}
                            placeholderTextColor={withAlpha(
                                colors.text.primary,
                                0.35
                            )}
                        />
                        <View style={{ flexDirection: "row", gap: spacing.smMd }}>
                            <Text
                                preset="body.sm"
                                color={colors.text.secondary}
                                style={{ flexShrink: 1 }}
                            >
                                Note : si vous souhaitez un retour de notre part,
                                pensez à indiquer un moyen de contact dans votre
                                message (Discord, e-mail, etc.).
                            </Text>
                            <Text
                                preset="body.sm"
                                align="right"
                                color={colors.text.secondary}
                                style={{ flexShrink: 0 }}
                            >
                                {formValues.message.length}/{MESSAGE_MAX_LENGTH}
                            </Text>
                        </View>
                    </View>
                </View>

                <SafeAreaView
                    edges={["bottom"]}
                    style={{ gap: spacing.md, marginBottom: spacing.lg }}
                >
                    <View
                        style={{
                            backgroundColor: colors.surface.default,
                            padding: spacing.md,
                            borderRadius: radius.card,
                            borderColor: colors.border.subtle,
                            borderWidth: 1,
                            gap: spacing.smMd,
                        }}
                    >
                        <View style={{ gap: spacing.xxs }}>
                            <Text preset="title.md" emphasized>
                                Informations techniques envoyées
                            </Text>
                            <Text
                                preset="body.sm"
                                color={colors.text.secondary}
                            >
                                Elles aident les développeurs à corriger les
                                problèmes.{"\n"}
                                Choisissez ce que vous partagez.
                            </Text>
                        </View>
                        <View>
                            {TECH_OPTIONS.map((option, index) => (
                                <Option
                                    key={option.storeKey}
                                    title={option.title}
                                    subtitle={option.subtitle}
                                    value={formValues.tech[option.storeKey]}
                                    locked={option.locked}
                                    isFirst={index === 0}
                                    onToggle={() =>
                                        toggleTechSharing(option.storeKey)
                                    }
                                />
                            ))}
                        </View>
                    </View>
                    {!!error && (
                        <View
                            style={{
                                backgroundColor: withAlpha(
                                    colors.state.warning,
                                    tint.soft
                                ),
                                paddingVertical: spacing.smMd,
                                paddingHorizontal: spacing.md,
                                borderRadius: radius.input,
                            }}
                        >
                            <Text
                                preset="body.md"
                                color={colors.state.warning}
                                align="center"
                            >
                                {error}
                            </Text>
                        </View>
                    )}
                    <ExpressivePressable
                        variant="button"
                        onPress={sendFeedback}
                        disabled={isSending}
                        accessibilityRole="button"
                        accessibilityState={{ disabled: isSending }}
                        style={{
                            backgroundColor: isFormValid
                                ? colors.brand.primary
                                : withAlpha(colors.text.primary, tint.stateLayer),
                            minHeight: touchTarget.comfortable,
                            borderRadius: radius.input,
                            alignItems: "center",
                            justifyContent: "center",
                        }}
                    >
                        <Text
                            preset="label.lg"
                            emphasized
                            color={
                                isFormValid
                                    ? colors.text.onBrand
                                    : colors.text.secondary
                            }
                        >
                            {isSending ? "En cours d'envoi..." : "Envoyer"}
                        </Text>
                    </ExpressivePressable>
                </SafeAreaView>
            </View>
        </SettingSectionLayout>
    );
}

function Option({
    title,
    subtitle,
    value,
    onToggle,
    locked = false,
    isFirst = false,
}) {
    const { colors, isDark } = useTheme();
    const tint = getTintAlpha(isDark);
    const rowContent = (
        <>
            <View style={{ gap: spacing.xxs, flex: 1, minWidth: 0 }}>
                <Text preset="title.md">{title}</Text>
                <Text preset="body.sm" color={colors.text.secondary}>
                    {subtitle}
                </Text>
            </View>

            {locked ? (
                <View
                    style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: spacing.xs,
                        backgroundColor: withAlpha(
                            colors.text.primary,
                            tint.stateLayer
                        ),
                        paddingHorizontal: spacing.sm,
                        paddingVertical: spacing.xs,
                        borderRadius: radius.sm,
                    }}
                >
                    <Lock size={iconSize.xs} color={colors.text.secondary} />
                    <Text preset="label.sm" color={colors.text.secondary}>
                        toujours incluse
                    </Text>
                </View>
            ) : (
                <Switch value={value} onValueChange={onToggle} />
            )}
        </>
    );

    const rowStyle = {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: spacing.smMd,
        paddingVertical: spacing.xs,
    };

    return (
        <View>
            {!isFirst && (
                <View
                    style={{
                        height: 1,
                        backgroundColor: colors.border.subtle,
                        marginVertical: spacing.sm,
                    }}
                />
            )}
            {locked ? (
                <View style={rowStyle}>{rowContent}</View>
            ) : (
                <ExpressivePressable
                    variant="card"
                    radiusMorph={false}
                    onPress={onToggle}
                    accessibilityRole="switch"
                    accessibilityState={{ checked: value }}
                    style={{ ...rowStyle, borderRadius: radius.sm }}
                >
                    {rowContent}
                </ExpressivePressable>
            )}
        </View>
    );
}

