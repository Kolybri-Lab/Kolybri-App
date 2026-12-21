import { Text } from "@/components";
import { useAppStatusTestStore } from "@/components/feedback/AppStatusBadge";
import { useErrorStore } from "@/hooks/useErrorStore";
import { useSignIn } from "@/hooks/useSignIn";
import { useTheme } from "@/hooks/useThemeStore";
import { queryClient } from "@/provider/QueryProvider";
import { queryKeys } from "@/services/query/queryKeys";
import { withAlpha } from "@/themes/color";
import React, { useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { setGuestFeatureError } from "../guestData";

export default function ErrorsTestButtons() {
    const { colors } = useTheme();
    const { signOut } = useSignIn();
    const setStatusOverride = useAppStatusTestStore((s) => s.setOverride);
    const [shouldCrashRender, setShouldCrashRender] = useState(false);

    if (shouldCrashRender) {
        throw new Error(
            "TypeError: Cannot read property 'courses' of undefined\n" +
                "    at ErrorsTestButtons (ErrorsTestButtons.tsx:11:24)\n" +
                "    at renderWithHooks (react-dom.development.js:16305)"
        );
    }

    return (
        <View style={{ gap: 8, width: "100%" }}>
            <Text size={13} color={colors.text.secondary}>
                📍 BADGE D'ÉTAT (AppStatusBadge)
            </Text>

            <TouchableOpacity
                onPress={() =>
                    setStatusOverride({
                        kind: "sync",
                        label: "Synchronisation...",
                    })
                }
                style={{
                    padding: 10,
                    borderRadius: 8,
                    backgroundColor: withAlpha(colors.brand.primary, 0.15),
                }}
            >
                <Text size={13} color={colors.brand.primary}>
                    🔵 Badge : Synchronisation (pastille bleue + spinner)
                </Text>
            </TouchableOpacity>

            <TouchableOpacity
                onPress={() =>
                    setStatusOverride({
                        kind: "reconnected",
                        label: "Connexion rétablie",
                    })
                }
                style={{
                    padding: 10,
                    borderRadius: 8,
                    backgroundColor: withAlpha(colors.state.success, 0.15),
                }}
            >
                <Text size={13} color={colors.state.success}>
                    🟢 Badge : Connexion rétablie (2s, pastille verte)
                </Text>
            </TouchableOpacity>

            <TouchableOpacity
                onPress={() =>
                    setStatusOverride({
                        kind: "offline",
                        label: "Hors connexion",
                    })
                }
                style={{
                    padding: 10,
                    borderRadius: 8,
                    backgroundColor: withAlpha(colors.state.warning, 0.15),
                }}
            >
                <Text size={13} color={colors.state.warning}>
                    🔴 Badge : Hors connexion (pastille rouge)
                </Text>
            </TouchableOpacity>

            <TouchableOpacity
                onPress={() =>
                    setStatusOverride({
                        kind: "error",
                        label: "Erreur de synchronisation",
                        errorId: "test-badge-error",
                    })
                }
                style={{
                    padding: 10,
                    borderRadius: 8,
                    backgroundColor: withAlpha(colors.state.warning, 0.15),
                }}
            >
                <Text size={13} color={colors.state.warning}>
                    ❗ Badge : Erreur (point d'exclamation)
                </Text>
            </TouchableOpacity>

            <TouchableOpacity
                onPress={() => setStatusOverride(null)}
                style={{
                    padding: 10,
                    borderRadius: 8,
                    backgroundColor: withAlpha(colors.state.success, 0.15),
                }}
            >
                <Text size={13} color={colors.state.success}>
                    🧹 Reset Badge d'état (mode réel)
                </Text>
            </TouchableOpacity>

            <Text size={13} color={colors.text.secondary} style={{ marginTop: 6 }}>
                ⚠️ ERREURS, TOASTS & CRASHS
            </Text>

            {/* TOASTS API ED & UNKNOWN */}
            <TouchableOpacity
                onPress={() =>
                    useErrorStore.getState().pushError({
                        type: "api-business",
                        code: 403,
                        message: "ED 403 : Adresse IP enregistrée / WAF",
                    })
                }
                style={{
                    padding: 10,
                    borderRadius: 8,
                    backgroundColor: withAlpha(colors.state.warning, 0.15),
                }}
            >
                <Text size={13} color={colors.state.warning}>
                    🟠 Toast : ED Code 403 (WAF Rate-limit)
                </Text>
            </TouchableOpacity>

            <TouchableOpacity
                onPress={() =>
                    useErrorStore.getState().pushError({
                        type: "api-business",
                        code: 535,
                        message: "ED 535 : Établissement indisponible",
                    })
                }
                style={{
                    padding: 10,
                    borderRadius: 8,
                    backgroundColor: withAlpha(colors.brand.primary, 0.15),
                }}
            >
                <Text size={13} color={colors.brand.primary}>
                    🏢 Toast : ED Code 535 (Établissement fermé)
                </Text>
            </TouchableOpacity>

            <TouchableOpacity
                onPress={() =>
                    useErrorStore.getState().pushError({
                        type: "api-business",
                        code: 517,
                        message: "ED 517 : Version d'API obsolète",
                    })
                }
                style={{
                    padding: 10,
                    borderRadius: 8,
                    backgroundColor: withAlpha(colors.brand.primary, 0.15),
                }}
            >
                <Text size={13} color={colors.brand.primary}>
                    ⚠️ Toast : ED Code 517 (API périmée)
                </Text>
            </TouchableOpacity>

            <TouchableOpacity
                onPress={() =>
                    useErrorStore.getState().pushError({
                        type: "unknown",
                        message: "Erreur inattendue au traitement des données",
                        endpoint: "/v3/eleves/notes.awp",
                    })
                }
                style={{
                    padding: 10,
                    borderRadius: 8,
                    backgroundColor: withAlpha(colors.brand.primary, 0.15),
                }}
            >
                <Text size={13} color={colors.brand.primary}>
                    ❓ Toast : Erreur Inconnue / Mapping
                </Text>
            </TouchableOpacity>

            {/* CRASHS BLOQUANTS & ERROR BOUNDARY */}
            <TouchableOpacity
                onPress={() => setShouldCrashRender(true)}
                style={{
                    padding: 10,
                    borderRadius: 8,
                    backgroundColor: withAlpha(colors.state.warning, 0.2),
                    borderWidth: 1,
                    borderColor: colors.state.warning,
                }}
            >
                <Text size={13} color={colors.state.warning}>
                    💥 Crash : Rendu Component React (ErrorBoundary)
                </Text>
            </TouchableOpacity>

            <TouchableOpacity
                onPress={() => {
                    const invalidObject: any = null;
                    invalidObject.triggerNullPointerMethod();
                }}
                style={{
                    padding: 10,
                    borderRadius: 8,
                    backgroundColor: withAlpha(colors.state.warning, 0.2),
                    borderWidth: 1,
                    borderColor: colors.state.warning,
                }}
            >
                <Text size={13} color={colors.state.warning}>
                    💣 Crash : Exception JS Null Pointer / TypeError
                </Text>
            </TouchableOpacity>

            <TouchableOpacity
                onPress={() => {
                    useErrorStore.getState().pushError({
                        type: "auth",
                        code: 520,
                        reason: "session_expired",
                        message: "Session expirée, veuillez vous reconnecter",
                    });
                    signOut();
                }}
                style={{
                    padding: 10,
                    borderRadius: 8,
                    backgroundColor: withAlpha(colors.state.warning, 0.2),
                    borderWidth: 1,
                    borderColor: colors.state.warning,
                }}
            >
                <Text size={13} color={colors.state.warning}>
                    🔑 Crash : Session Expirée ED (Auto-Logout)
                </Text>
            </TouchableOpacity>

            <Text size={13} color={colors.text.secondary} style={{ marginTop: 6 }}>
                🛑 ERREURS DES ÉCRANS (ErrorMascot)
            </Text>

            {[
                {
                    label: "💥 Toutes les features (Accueil + onglets)",
                    feature: "all",
                    keys: [
                        queryKeys.gradesRoot,
                        queryKeys.timetableRoot,
                        queryKeys.homeworksRoot,
                        queryKeys.messagingRoot,
                    ],
                },
                {
                    label: "📝 Notes : Simuler erreur",
                    feature: "grades",
                    keys: [queryKeys.gradesRoot],
                },
                {
                    label: "📅 Emploi du temps : Simuler erreur",
                    feature: "timetable",
                    keys: [queryKeys.timetableRoot],
                },
                {
                    label: "📚 Devoirs : Simuler erreur",
                    feature: "homeworks",
                    keys: [queryKeys.homeworksRoot],
                },
                {
                    label: "💬 Messagerie : Simuler erreur",
                    feature: "messaging",
                    keys: [queryKeys.messagingRoot],
                },
            ].map((btn) => (
                <TouchableOpacity
                    key={btn.feature}
                    onPress={() => {
                        setGuestFeatureError(btn.feature as any, true);
                        btn.keys.forEach((queryKey) =>
                            queryClient.resetQueries({ queryKey })
                        );
                    }}
                    style={{
                        padding: 10,
                        borderRadius: 8,
                        backgroundColor: withAlpha(colors.state.warning, 0.15),
                    }}
                >
                    <Text size={13} color={colors.state.warning}>
                        {btn.label}
                    </Text>
                </TouchableOpacity>
            ))}

            {/* RÉSOLUTION & EFFACEMENT DES ERREURS UNIQUEMENT */}
            <TouchableOpacity
                onPress={() => {
                    setStatusOverride(null);
                    useErrorStore.getState().clearAll();
                    setGuestFeatureError("all", false);
                    [
                        queryKeys.gradesRoot,
                        queryKeys.timetableRoot,
                        queryKeys.homeworksRoot,
                        queryKeys.messagingRoot,
                    ].forEach((queryKey) =>
                        queryClient.resetQueries({ queryKey })
                    );
                }}
                style={{
                    padding: 10,
                    borderRadius: 8,
                    backgroundColor: withAlpha(colors.state.success, 0.15),
                }}
            >
                <Text size={13} color={colors.state.success}>
                    🔄 Reset Tests Erreurs
                </Text>
            </TouchableOpacity>
        </View>
    );
}
