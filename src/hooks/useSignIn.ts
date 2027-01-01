import { getApiMessage } from "@/constants/api/codes";
import { GUEST_CREDENTIALS } from "@/constants/config";
import {
    authApi,
    completeA2fLogin,
    finalizeAccountLogin,
    logout,
} from "@/services/auth";
import { useCallback } from "react";
import { useAuthStore } from "./useAuthStore";
import { useUserStore } from "./useUserStore";

export const useSignIn = () => {
    const error = useAuthStore((state) => state.error);
    const mcqDatas = useAuthStore((state) => state.mcqDatas);
    const userAccessToken = useUserStore((state) => state.token);

    const setError = useAuthStore((state) => state.setError);
    const setMcqDatas = useAuthStore((state) => state.setMcqDatas);
    const setA2fToken = useAuthStore((state) => state.setA2fToken);
    const setA2fInfos = useAuthStore((state) => state.setA2fInfos);
    const setKeepConnected = useAuthStore((state) => state.setKeepConnected);
    const clearA2f = useAuthStore((state) => state.clearA2f);

    const signIn = useCallback(
        async ({
            username,
            password,
            keepConnected,
        }: {
            username: string;
            password: string;
            keepConnected: boolean;
        }) => {
            setKeepConnected(keepConnected);

            if (
                username === GUEST_CREDENTIALS.username &&
                password === GUEST_CREDENTIALS.password
            ) {
                try {
                    const { loginAsGuest } = require("@/mock/guest/guestData");
                    await loginAsGuest(keepConnected);
                    return;
                } catch {
                    setError("Erreur lors de la connexion invité");
                    return;
                }
            }

            try {
                const gtkCookie = await authApi.generateGTK();
                const apiLoginData = await authApi.login({
                    username,
                    password,
                    headers: {
                        Cookie: gtkCookie,
                        "X-GTK": gtkCookie.split("=")[1] ?? "",
                    },
                });

                switch (apiLoginData.code) {
                    case 200:
                        await finalizeAccountLogin({
                            account: apiLoginData.data?.accounts?.[0],
                            token: apiLoginData.token,
                            credentials: {
                                identifiant: username,
                                motdepasse: password,
                            },
                            keepConnected,
                        });
                        break;
                    case 250: {
                        const a2fTokenHeader =
                            apiLoginData.responseHeaders?.["2fa-token"];
                        if (!a2fTokenHeader) {
                            setError(
                                "Impossible d'initialiser la double authentification."
                            );
                            break;
                        }
                        const { choices, question } =
                            await authApi.getA2fChoices(a2fTokenHeader);
                        setA2fInfos({
                            identifiant: username,
                            motdepasse: password,
                        });
                        setMcqDatas({ choices, question });
                        setA2fToken(a2fTokenHeader);
                        break;
                    }
                    default:
                        setError(
                            getApiMessage(apiLoginData.code) || "Erreur de connexion"
                        );
                        break;
                }
            } catch (err: any) {
                const code = typeof err?.code === "number" ? err.code : undefined;
                setError(
                    (code && getApiMessage(code)) ||
                        err?.message ||
                        "Une erreur inattendue est survenue"
                );
            }
        },
        [setKeepConnected, setA2fInfos, setMcqDatas, setA2fToken, setError]
    );

    const submitA2f = useCallback(
        (encodedChoice: string) => completeA2fLogin(encodedChoice),
        []
    );

    const cancelA2f = useCallback(() => clearA2f(), [clearA2f]);

    const signOut = useCallback(
        (options?: { clearPersonalData?: boolean }) =>
            logout({ clearPersonalData: Boolean(options?.clearPersonalData) }),
        []
    );

    return {
        signIn,
        signOut,
        userAccessToken,
        mcqDatas,
        apiError: error,
        setMcqDatas,
        submitA2f,
        setApiError: setError,
        cancelA2f,
    };
};
