import { GUEST_CREDENTIALS } from "@/constants/config";
import { payloadHelper } from "@/helpers/cryptoHelper";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useUserStore } from "@/hooks/useUserStore";
import { queryClient } from "@/provider/QueryProvider";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import authService from "../authService";
import storeDatas from "./storeLoginDatas";

dayjs.extend(customParseFormat);

/**
 * Get token and user data from storage
 * @param {Object} credentialsCipherText
 * @returns {Promise<boolean>}
 */

export async function tryLoginWithStoredCreds({ cipherText }) {
    try {
        const payload = await payloadHelper.decrypt({ cipherHex: cipherText });
        const now = dayjs();
        const expiration = dayjs(payload.expirationDate, "YYYY-MM-DD_HH:mm");

        let getDataFromStorage = useUserStore.getState().profile;

        if (!getDataFromStorage && payload.superSecretUserToken === "guest_token") {
            const { mockLogin } = require("@/mock/guest/json");
            getDataFromStorage = mockLogin?.data?.accounts?.[0];
        }

        if (now.isBefore(expiration)) {
            if (payload.superSecretUserToken === "guest_token") {
                console.log("Restauration du compte développeur");
            }

            storeDatas({
                data: getDataFromStorage,
                token: payload.superSecretUserToken,
            });

            useAuthStore.getState().setAuthenticated(true);
            useAuthStore.getState().setBooting(false);
            return true;
        }

        if (getDataFromStorage) {
            storeDatas({
                data: getDataFromStorage,
                token: payload.superSecretUserToken,
            });
        }
        return false;
    } catch (error) {
        console.log("Error in tryLoginWithStoredCreds:", error);
        return false;
    }
}

export async function tryRestoreToken({ credentialsPassword }) {
    try {
        const authData = JSON.parse(credentialsPassword);
        const guestUser = GUEST_CREDENTIALS.username;
        const guestPass = GUEST_CREDENTIALS.password;

        if (
            authData?.identifiant === guestUser &&
            authData?.motdepasse === guestPass
        ) {
            console.log("Restauration du compte développeur");
            try {
                const { loginAsGuest } = require("@/mock/guest/guestData");
                await loginAsGuest(true);
                return true;
            } catch (err) {
                return false;
            }
        }

        const gtkCookie = await authService.generateGTK();

        const loginResponse = await authService.login({
            authConnectionDatas: authData,
            headers: {
                Cookie: gtkCookie,
                "X-GTK": gtkCookie.split("=")[1],
            },
        });

        const { data, token } = loginResponse;

        const accountData = data?.accounts?.[0];
        if (!accountData) {
            console.error("No account found during token restoration");
            return false;
        }

        storeDatas({
            data: accountData,
            token,
        });

        await authService.saveCredentials(token, accountData.id, authData);
        useAuthStore.getState().setAuthenticated(true);
        useAuthStore.getState().setBooting(false);

        queryClient.invalidateQueries();

        return true;
    } catch (error) {
        if (error?.code === 505 || error?.code === 522) {
            console.warn(
                "Stored credentials are no longer valid (505/522). Clearing credentials."
            );
            await authService.deleteCredentials();
            useAuthStore
                .getState()
                .setError("Votre session a expiré. Veuillez vous reconnecter.");
            useAuthStore.getState().setAuthenticated(false);
            return false;
        }
        console.warn(
            "Erreur lors du rafraîchissement du token en arrière-plan (session hors-ligne conservée) :",
            error
        );
        return false;
    }
}

/**
 * Headless-safe token refresh using stored login credentials.
 * Does NOT trigger UI auth state resets or queryClient.invalidateQueries().
 * Distinguishes between:
 * - "ok": valid token ready to use
 * - "auth_required": A2F required (250) or invalid credentials (505/522)
 * - "network_error": transient network/server failure
 * - "no_credentials": user is not logged in / keepConnected disabled
 */
export async function forceRefreshTokenHeadless({ timeoutMs = 15000 } = {}) {
    try {
        const credentials = await authService.restoreCredentials();
        if (!credentials?.password) {
            return { status: "no_credentials" };
        }

        const authData = JSON.parse(credentials.password);
        const guestUser = GUEST_CREDENTIALS.username;
        const guestPass = GUEST_CREDENTIALS.password;

        if (
            authData?.identifiant === guestUser &&
            authData?.motdepasse === guestPass
        ) {
            const cachedProfile = useUserStore.getState().profile;
            return {
                status: "ok",
                token: "guest_token",
                userId: cachedProfile?.id ?? "guest",
            };
        }

        const gtkCookie = await authService.generateGTK({
            timeoutMs,
            silent: true,
        });

        const loginResponse = await authService.login({
            authConnectionDatas: authData,
            headers: {
                Cookie: gtkCookie,
                "X-GTK": gtkCookie.split("=")[1],
            },
            timeoutMs,
            silent: true,
        });

        if (loginResponse?.code === 250) {
            return { status: "auth_required", reason: "a2f_required" };
        }

        const { data, token } = loginResponse || {};
        const accountData = data?.accounts?.[0];

        if (!token || !accountData) {
            return { status: "auth_required", reason: "missing_account" };
        }

        storeDatas({ data: accountData, token });
        await authService.saveCredentials(token, accountData.id, authData);

        return {
            status: "ok",
            token,
            userId: accountData.id,
        };
    } catch (error) {
        if (error?.code === 505 || error?.code === 522) {
            return { status: "auth_required", reason: "invalid_credentials" };
        }
        return { status: "network_error", error };
    }
}

/**
 * Headless-safe session resolver for background tasks (WorkManager).
 * Reuses a valid stored token if not expired, otherwise silently re-authenticates.
 */
export async function restoreSessionHeadless({ timeoutMs = 15000 } = {}) {
    try {
        const storeState = useUserStore.getState();
        if (storeState.token === "guest_token") {
            return {
                status: "ok",
                token: "guest_token",
                userId: storeState.profile?.id ?? "guest",
            };
        }

        const credentials = await authService.restoreCredentials();

        if (credentials?.cipherText) {
            try {
                const payload = await payloadHelper.decrypt({
                    cipherHex: credentials.cipherText,
                });
                const now = dayjs();
                const expiration = dayjs(
                    payload.expirationDate,
                    "YYYY-MM-DD_HH:mm"
                );
                const userId = payload.userId ?? storeState.profile?.id;

                if (
                    payload.superSecretUserToken &&
                    now.isBefore(expiration) &&
                    userId != null
                ) {
                    return {
                        status: "ok",
                        token: payload.superSecretUserToken,
                        userId,
                    };
                }
            } catch {
                // Fall through to full re-login with stored credentials
            }
        }

        if (credentials?.password) {
            return await forceRefreshTokenHeadless({ timeoutMs });
        }

        if (storeState.token && storeState.profile?.id != null) {
            return {
                status: "ok",
                token: storeState.token,
                userId: storeState.profile.id,
            };
        }

        return { status: "no_credentials" };
    } catch (error) {
        return { status: "network_error", error };
    }
}

