import { Section, Selector, Text } from "@/components";
import { Key } from "@/components/svg";
import { ExpressivePressable } from "@/components/ui";
import { downloadCustomData } from "@/helpers/documents/customDataAction";
import { useCustomDataStore } from "@/hooks/useCustomDataStore";
import { useTheme } from "@/hooks/useThemeStore";
import { useUserStore } from "@/hooks/useUserStore";
import { withAlpha } from "@/themes/color";
import {
    getTintAlpha,
    iconSize,
    radius,
    spacing,
    touchTarget,
} from "@/themes/tokens";
import Check from "lucide-react-native/icons/check";
import Download from "lucide-react-native/icons/download";
import { useCallback, useState } from "react";
import { Alert, View } from "react-native";
import SettingSectionLayout from "./components/SettingSectionLayout";

const BUTTON_STATE = {
    IDLE: "idle",
    LOADING: "loading",
    SUCCESS: "success",
};

export default function DataAndConfidentialityScreen({ route }) {
    const label = route?.params?.label || "Données et confidentialité";
    const [selectedCustomData, setSelectedCustomData] = useState({
        id: "custom_homeworks",
        name: "Devoirs personnalisés",
    });
    const [buttonState, setButtonState] = useState(BUTTON_STATE.IDLE);
    const { colors, isDark } = useTheme();
    const tint = getTintAlpha(isDark);
    const customHomeworks = useCustomDataStore((state) => state.customHomeworks);
    const simulatedGrades = useCustomDataStore((state) => state.simulatedGrades);
    const token = useUserStore((state) => state.token);

    const download = useCallback(async () => {
        setButtonState(BUTTON_STATE.LOADING);

        const dataToExport =
            selectedCustomData.id === "custom_homeworks"
                ? customHomeworks
                : simulatedGrades;

        const result = await downloadCustomData(dataToExport, selectedCustomData.id);

        if (result.sucess) {
            setButtonState(BUTTON_STATE.SUCCESS);
            Alert.alert(
                "Téléchargement réussi",
                `Le fichier "${result.message}" a été enregistré dans votre dossier Téléchargements.`
            );
            setTimeout(() => setButtonState(BUTTON_STATE.IDLE), 2000);
        } else {
            setButtonState(BUTTON_STATE.IDLE);
            if (result.message !== "Aucune donnée à exporter") {
                Alert.alert("Erreur", "Impossible de télécharger le fichier.");
            }
        }
    }, [selectedCustomData, customHomeworks, simulatedGrades]);

    const isLoading = buttonState === BUTTON_STATE.LOADING;
    const isSuccess = buttonState === BUTTON_STATE.SUCCESS;
    const isDisabled = !selectedCustomData || isLoading;
    const sessionStatusLabel = token ? "Session active" : "Aucune session";

    return (
        <SettingSectionLayout label={label}>
            <View style={{ gap: spacing.sectionGap, paddingBottom: spacing.xl }}>
                <View
                    style={{
                        backgroundColor: withAlpha(
                            colors.state.warning,
                            isDark ? 0.8 : 0.88
                        ),
                        padding: spacing.md,
                        borderRadius: radius.card,
                        gap: spacing.xs,
                    }}
                >
                    <Text preset="body.md" color={colors.text.onBrand}>
                        <Text
                            preset="title.sm"
                            emphasized
                            color={colors.text.onBrand}
                        >
                            Information :{" "}
                        </Text>
                        Kolybri n'utilise aucun serveur intermédiaire : vos données
                        scolaires et identifiants transitent uniquement entre votre
                        appareil et École Directe.
                    </Text>
                    <Text preset="body.md" color={colors.text.onBrand}>
                        Des requêtes techniques sans données scolaires peuvent
                        toutefois contacter GitHub Pages (annonces et notes de
                        version), l'API GitHub (liste des contributeurs), Expo
                        Updates (mises à jour) et Discord (uniquement si vous envoyez
                        volontairement un retour).
                    </Text>
                    <Text preset="body.md" color={colors.text.onBrand}>
                        Aucune donnée personnelle ou technique n'est collectée à des
                        fins publicitaires ou de suivi sans votre consentement.
                    </Text>
                    <Text
                        preset="title.sm"
                        emphasized
                        align="center"
                        color={colors.text.onBrand}
                        style={{ marginTop: spacing.xs }}
                    >
                        Votre vie privée est notre priorité.
                    </Text>
                </View>

                <View style={{ gap: spacing.tileGap }}>
                    <Text
                        preset="title.sm"
                        emphasized
                        uppercase
                        color={colors.text.primary}
                        style={{ paddingHorizontal: spacing.sm }}
                    >
                        Télécharger vos données personnalisées
                    </Text>
                    <View
                        style={{
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: spacing.smMd,
                            marginTop: spacing.xs,
                        }}
                    >
                        <View style={{ flex: 1, minWidth: 0 }}>
                            <Selector
                                type="dropdown"
                                options={[
                                    {
                                        id: "custom_homeworks",
                                        name: "Devoirs personnalisés",
                                    },
                                    {
                                        id: "simulated_grades",
                                        name: "Notes simulées",
                                    },
                                ]}
                                value={selectedCustomData}
                                minWidth="100%"
                                onSelect={(value) => setSelectedCustomData(value)}
                            />
                        </View>
                        <ExpressivePressable
                            variant="button"
                            disabled={isDisabled}
                            onPress={download}
                            accessibilityRole="button"
                            accessibilityState={{ disabled: isDisabled }}
                            style={{
                                flexShrink: 0,
                                flexDirection: "row",
                                alignItems: "center",
                                gap: spacing.xs + spacing.xxs,
                                backgroundColor: isDisabled
                                    ? withAlpha(colors.text.primary, tint.stateLayer)
                                    : isSuccess
                                      ? colors.state.success
                                      : colors.brand.primary,
                                minHeight: touchTarget.comfortable,
                                justifyContent: "center",
                                paddingHorizontal: spacing.md,
                                borderRadius: radius.pill,
                            }}
                        >
                            {isSuccess ? (
                                <Check
                                    size={iconSize.sm}
                                    color={colors.text.onBrand}
                                />
                            ) : (
                                <Download
                                    size={iconSize.sm}
                                    color={
                                        isDisabled
                                            ? colors.text.secondary
                                            : colors.text.onBrand
                                    }
                                />
                            )}
                            <Text
                                preset="label.lg"
                                emphasized
                                color={
                                    isDisabled
                                        ? colors.text.secondary
                                        : colors.text.onBrand
                                }
                            >
                                {isLoading
                                    ? "En cours..."
                                    : isSuccess
                                      ? "Téléchargé"
                                      : "Télécharger"}
                            </Text>
                        </ExpressivePressable>
                    </View>
                </View>

                <View style={{ gap: spacing.tileGap }}>
                    <Text
                        preset="title.sm"
                        emphasized
                        uppercase
                        color={colors.text.primary}
                        style={{ paddingHorizontal: spacing.sm }}
                    >
                        État de la session
                    </Text>
                    <Section
                        index={0}
                        totalLength={1}
                        label={sessionStatusLabel}
                        icon={
                            <Key
                                fill={withAlpha(colors.text.primary, 0.35)}
                                size={22}
                            />
                        }
                    />
                </View>
            </View>
        </SettingSectionLayout>
    );
}
