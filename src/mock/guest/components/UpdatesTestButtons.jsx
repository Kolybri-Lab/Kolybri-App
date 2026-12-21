import { Text } from "@/components";
import { useTheme } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import { useUpdateStore } from "@/updates/useUpdateStore";
import React from "react";
import { Alert, TouchableOpacity, View } from "react-native";

export default function UpdatesTestButtons() {
    const { colors } = useTheme();
    const status = useUpdateStore((s) => s.status);
    const setSimulatedUpdate = useUpdateStore((s) => s.setSimulatedUpdate);
    const resetUpdateState = useUpdateStore((s) => s.resetUpdateState);

    return (
        <View style={{ gap: 8, width: "100%" }}>
            <View
                style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                }}
            >
                <Text size={13} color={colors.text.secondary}>
                    🔄 MISES À JOUR OTA
                </Text>
                <Text size={11} color={withAlpha(colors.text.secondary, 0.7)}>
                    État : {status}
                </Text>
            </View>

            <TouchableOpacity
                onPress={() =>
                    setSimulatedUpdate({
                        version: "1.5.0",
                        release: {
                            version: "1.5.0",
                            title: "Nouvelle expérience devoirs",
                            changes: [
                                {
                                    type: "new",
                                    text: "Ajout du suivi détaillé des devoirs et filtres par matière",
                                },
                                {
                                    type: "improved",
                                    text: "Performances améliorées au chargement de l'accueil",
                                },
                                {
                                    type: "fix",
                                    text: "Correction d'un bug d'affichage sur l'emploi du temps",
                                },
                            ],
                        },
                    })
                }
                style={{
                    padding: 10,
                    borderRadius: 8,
                    backgroundColor: withAlpha(colors.brand.primary, 0.15),
                }}
            >
                <Text size={13} color={colors.brand.primary}>
                    🚀 Modale MAJ prête (avec changelog)
                </Text>
            </TouchableOpacity>

            <TouchableOpacity
                onPress={() =>
                    setSimulatedUpdate({
                        version: "9.9.9",
                        release: null,
                    })
                }
                style={{
                    padding: 10,
                    borderRadius: 8,
                    backgroundColor: withAlpha(colors.brand.primary, 0.15),
                }}
            >
                <Text size={13} color={colors.brand.primary}>
                    📦 Modale MAJ prête (texte générique)
                </Text>
            </TouchableOpacity>

            <TouchableOpacity
                onPress={() =>
                    setSimulatedUpdate({
                        version: "1.5.0",
                        status: "error",
                        errorMessage:
                            "Impossible de redémarrer l'application. Relancez-la manuellement pour appliquer la mise à jour.",
                    })
                }
                style={{
                    padding: 10,
                    borderRadius: 8,
                    backgroundColor: withAlpha(colors.state.warning, 0.15),
                }}
            >
                <Text size={13} color={colors.state.warning}>
                    ❌ Modale MAJ prête (erreur redémarrage)
                </Text>
            </TouchableOpacity>

            <TouchableOpacity
                onPress={() =>
                    setSimulatedUpdate({
                        status: "silent-ready",
                        showModal: false,
                    })
                }
                style={{
                    padding: 10,
                    borderRadius: 8,
                    backgroundColor: withAlpha(colors.state.success, 0.15),
                }}
            >
                <Text size={13} color={colors.state.success}>
                    ⚙️ État Paramètres : Correctif silencieux prêt
                </Text>
            </TouchableOpacity>

            <TouchableOpacity
                onPress={() =>
                    Alert.alert(
                        "Mise à jour disponible",
                        "Une nouvelle version de l'app a été téléchargée. Redémarrer maintenant pour l'appliquer ?",
                        [
                            { text: "Plus tard", style: "cancel" },
                            {
                                text: "Redémarrer",
                                onPress: () =>
                                    console.log("[GuestTest] Preview reload"),
                            },
                        ]
                    )
                }
                style={{
                    padding: 10,
                    borderRadius: 8,
                    backgroundColor: withAlpha(colors.brand.primary, 0.15),
                }}
            >
                <Text size={13} color={colors.brand.primary}>
                    🔔 Alerte Preview (Redémarrer / Plus tard)
                </Text>
            </TouchableOpacity>

            <TouchableOpacity
                onPress={() => resetUpdateState()}
                style={{
                    padding: 10,
                    borderRadius: 8,
                    backgroundColor: withAlpha(colors.state.warning, 0.15),
                }}
            >
                <Text size={13} color={colors.state.warning}>
                    🔁 Réinitialiser l'état OTA
                </Text>
            </TouchableOpacity>
        </View>
    );
}
