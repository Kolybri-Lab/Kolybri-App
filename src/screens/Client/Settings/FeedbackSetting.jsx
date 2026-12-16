import { Switch, Text, TextInput } from "@/components";
import { SendingCheckLottie } from "@/components/lottie";
import { useTheme } from "@/hooks/useThemeStore";
import { routesNames } from "@/router/config/routesNames";
import { sendDevReport } from "@/services/feedbackService";
import { withAlpha } from "@/themes/color";
import { useNavigation } from "@react-navigation/native";
import * as Application from "expo-application";
import * as Device from "expo-device";
import { Lock } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import {
    Dimensions,
    PixelRatio,
    Platform,
    Pressable,
    ScrollView,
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

const { width, height } = Dimensions.get("window");
const scale = PixelRatio.get();

const MESSAGE_MAX_LENGTH = 500;
const TITLE_MAX_LENGTH = 50;

export default function FeedbackScreen({ route }) {
    const label = route?.params?.label || "Vos retours";
    const navigation = useNavigation();
    const [error, setError] = useState("");
    const { colors, isDark } = useTheme();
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
        [isDark]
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
                        gap: 16,
                        paddingHorizontal: 24,
                    }}
                >
                    <View
                        style={{
                            width: 94,
                            height: 94,
                            borderRadius: 90,
                            backgroundColor: withAlpha(colors.state.success, 0.16),
                            alignItems: "center",
                            justifyContent: "center",
                            marginBottom: 8,
                        }}
                    >
                        <SendingCheckLottie
                            loop={false}
                            autoPlay
                            style={{ width: 140, height: 140 }}
                        />
                    </View>
                    <Text
                        preset="heading.section"
                        size={18}
                        weight="bold"
                        align="center"
                    >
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
                    <Pressable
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
                        style={{
                            backgroundColor: colors.brand.primary,
                            paddingVertical: 14,
                            paddingHorizontal: 28,
                            borderRadius: 16,
                            alignItems: "center",
                            marginTop: 16,
                        }}
                    >
                        <Text preset="control.md" color={colors.text.onBrand}>
                            Retour aux paramètres
                        </Text>
                    </Pressable>
                </SafeAreaView>
            </SettingSectionLayout>
        );
    }

    return (
        <SettingSectionLayout
            label={label}
            subtitle={"Un bug, une idée, un coup de gueule : on lit tout."}
        >
            <View style={{ gap: 20, paddingBottom: 16 }}>
                <View style={{ gap: 8 }}>
                    <Text
                        preset="label2"
                        color={withAlpha(colors.text.primary, 0.7)}
                    >
                        Sur quoi porte votre retour ?
                    </Text>
                    <ScrollView
                        horizontal
                        contentContainerStyle={{ gap: 8 }}
                        showsHorizontalScrollIndicator={false}
                    >
                        {FEEDBACK_OPT.map((option) => {
                            const isActive = option.name === activeChip.name;

                            return (
                                <Pressable
                                    key={option.name}
                                    onPress={() => setActiveChip(option)}
                                    style={{
                                        paddingHorizontal: 15,
                                        paddingVertical: 7,
                                        borderRadius: 50,
                                        borderColor: isActive
                                            ? colors.brand.primary
                                            : colors.border.subtle,
                                        borderWidth: 1.5,
                                        backgroundColor: isActive
                                            ? withAlpha(
                                                  colors.brand.primary,
                                                  0.14
                                              )
                                            : colors.surface.default,
                                    }}
                                >
                                    <Text
                                        preset="control.md"
                                        weight={
                                            isActive ? "semibold" : "medium"
                                        }
                                        color={
                                            isActive
                                                ? colors.brand.primary
                                                : colors.text.secondary
                                        }
                                    >
                                        {option.name}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </ScrollView>
                </View>

                <View style={{ gap: 8 }}>
                    <View
                        style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 4,
                        }}
                    >
                        <Text
                            preset="label2"
                            color={withAlpha(colors.text.primary, 0.7)}
                        >
                            Titre
                        </Text>
                        <Text
                            preset="label2"
                            weight="bold"
                            color={colors.brand.primary}
                        >
                            *
                        </Text>
                    </View>
                    <View style={{ gap: 4 }}>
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
                                borderRadius: 16,
                                paddingVertical: 13,
                                paddingHorizontal: 14,
                                fontSize: 15,
                                color: colors.text.primary,
                            }}
                            placeholderTextColor={withAlpha(
                                colors.text.primary,
                                0.35
                            )}
                        />
                        <Text
                            preset="meta.sm"
                            align="right"
                            color={colors.text.secondary}
                        >
                            {formValues.title.length}/{TITLE_MAX_LENGTH}
                        </Text>
                    </View>
                </View>

                <View style={{ gap: 8 }}>
                    <View
                        style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 4,
                        }}
                    >
                        <Text
                            preset="label2"
                            color={withAlpha(colors.text.primary, 0.7)}
                        >
                            Votre message
                        </Text>
                        <Text
                            preset="label2"
                            weight="bold"
                            color={colors.brand.primary}
                        >
                            *
                        </Text>
                    </View>
                    <View style={{ gap: 6 }}>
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
                                borderRadius: 16,
                                paddingVertical: 13,
                                paddingHorizontal: 14,
                                height: 110,
                                fontSize: 15,
                                color: colors.text.primary,
                            }}
                            placeholderTextColor={withAlpha(
                                colors.text.primary,
                                0.35
                            )}
                        />
                        <View style={{ flexDirection: "row", gap: 10 }}>
                            <Text
                                preset="body.sm"
                                color={colors.text.secondary}
                                style={{ flexShrink: 1 }}
                            >
                                Note: si vous souhaitez un retour de notre part
                                pensez à indiquer un moyen de contact dans votre
                                message (Discord, e-mail, etc)
                            </Text>
                            <Text
                                preset="meta.sm"
                                align="right"
                                color={colors.text.secondary}
                                style={{ flexShrink: 0 }}
                            >
                                {formValues.message.length}/{MESSAGE_MAX_LENGTH}
                            </Text>
                        </View>
                    </View>
                </View>

                <View
                    style={{
                        height: 1,
                        backgroundColor: colors.border.subtle,
                        marginVertical: 2,
                    }}
                />

                <SafeAreaView
                    edges={["bottom"]}
                    style={{ gap: 16, marginBottom: 24 }}
                >
                    <View
                        style={{
                            backgroundColor: colors.surface.default,
                            padding: 16,
                            borderRadius: 20,
                            borderColor: colors.border.subtle,
                            borderWidth: 1,
                            gap: 14,
                        }}
                    >
                        <View style={{ gap: 2 }}>
                            <Text preset="control.md">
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
                                    0.14
                                ),
                                paddingVertical: 10,
                                paddingHorizontal: 14,
                                borderRadius: 14,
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
                    <Pressable
                        onPress={sendFeedback}
                        disabled={isSending}
                        style={({ pressed }) => ({
                            backgroundColor: isFormValid
                                ? colors.brand.primary
                                : withAlpha(colors.text.primary, 0.08),
                            paddingVertical: 14,
                            borderRadius: 16,
                            alignItems: "center",
                            opacity: isSending
                                ? 0.6
                                : pressed
                                  ? 0.85
                                  : 1,
                        })}
                    >
                        <Text
                            preset="control.md"
                            color={
                                isFormValid
                                    ? colors.text.onBrand
                                    : withAlpha(colors.text.primary, 0.4)
                            }
                        >
                            {isSending ? "En cours d'envoi..." : "Envoyer"}
                        </Text>
                    </Pressable>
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
    const { colors } = useTheme();
    return (
        <View>
            {!isFirst && (
                <View
                    style={{
                        height: 1,
                        backgroundColor: colors.border.subtle,
                        marginVertical: 12,
                    }}
                />
            )}
            <View
                style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                }}
            >
                <View style={{ gap: 2, flex: 1 }}>
                    <Text preset="cardTitle.md" weight="medium">
                        {title}
                    </Text>
                    <Text
                        preset="body.sm"
                        color={colors.text.secondary}
                    >
                        {subtitle}
                    </Text>
                </View>

                {locked ? (
                    <View
                        style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 5,
                            backgroundColor: withAlpha(
                                colors.text.primary,
                                0.07
                            ),
                            paddingHorizontal: 10,
                            paddingVertical: 5,
                            borderRadius: 10,
                        }}
                    >
                        <Lock size={11} color={colors.text.secondary} />
                        <Text
                            preset="badge.sm"
                            weight="medium"
                            color={colors.text.secondary}
                        >
                            toujours incluse
                        </Text>
                    </View>
                ) : (
                    <Switch value={value} onValueChange={onToggle} />
                )}
            </View>
        </View>
    );
}

