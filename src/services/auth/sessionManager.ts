import { GUEST_CREDENTIALS } from "@/constants/config";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useCustomDataStore } from "@/hooks/useCustomDataStore";
import { useErrorStore } from "@/hooks/useErrorStore";
import { useNetworkStore } from "@/hooks/useNetworkStore";
import { useSubjectStore } from "@/hooks/useSubjectStore";
import { useUserStore } from "@/hooks/useUserStore";
import { queryClient } from "@/provider/QueryProvider";
import {
    clearCacheStorage,
    clearDocumentCache,
    clearProfilePhotoCache,
    clearSecureStorage,
    clearStoredSession,
    getStoredOwnerUserId,
    isTokenSessionValid,
    readSessionAsync,
    rotateMmkvEncryptionKey,
    saveSession,
    setStoredOwnerUserId,
    type StoredCredentials,
} from "@/storage";
import type { UserProfile } from "@/types";
import { cacheProfilePhoto } from "@/utils/profilePhoto";
import { authApi } from "./authApi";

export type HeadlessRefreshResult =
    | { status: "ok"; token: string; userId: number | string }
    | { status: "auth_required"; reason: string }
    | { status: "network_error"; error: unknown }
    | { status: "no_credentials" }
    | { status: "cancelled" };

const SESSION_EXPIRED_MSG = "Votre session a expiré. Veuillez vous reconnecter.";

let sessionEpoch = 0;
let inFlightRefresh: Promise<HeadlessRefreshResult> | null = null;
let inFlightRefreshEpoch = -1;
let inFlightLogout: Promise<void> | null = null;

export const getSessionEpoch = () => sessionEpoch;
export const bumpSessionEpoch = () => ++sessionEpoch;

const isGuest = (c: StoredCredentials | null | undefined) =>
    c?.identifiant === GUEST_CREDENTIALS.username &&
    c?.motdepasse === GUEST_CREDENTIALS.password;

const formatProfile = (data: any): UserProfile =>
    "name" in data
        ? (data as UserProfile)
        : {
              id: data.id,
              name: data.prenom,
              surname: data.nom,
              sex: data.profile?.sexe || "",
              phone: data.profile?.telPortable || "",
              email: data.email || "",
              schoolName: data.nomEtablissement || "",
              photoUrl: data.profile?.photo || "",
              class: {
                  libelle: data.profile?.classe?.libelle || "",
                  code: data.profile?.classe?.code || "",
              },
          };

export function applyAccountSession({
    data,
    token,
}: {
    data: any;
    token?: string | null;
}): void {
    if (!data) return;
    const profile = formatProfile(data);

    if (profile.id != null) {
        const nextKey = String(profile.id);
        const owner = getStoredOwnerUserId();
        if (owner != null && owner !== nextKey) {
            useCustomDataStore.getState().reset();
            useSubjectStore.getState().reset();
            clearProfilePhotoCache(owner);
        }
        if (owner !== nextKey) setStoredOwnerUserId(profile.id);
    }

    const current = useUserStore.getState().profile;
    const sameUser = current != null && String(current.id) === String(profile.id);
    const merged: UserProfile = sameUser
        ? {
              ...profile,
              localPhotoUri: current.localPhotoUri || profile.localPhotoUri,
          }
        : profile;

    useUserStore.getState().setProfile(merged);
    if (token) useUserStore.getState().setToken(token);

    if (profile.photoUrl && !merged.localPhotoUri && token) {
        cacheProfilePhoto(profile.id, profile.photoUrl, token).then((localPath) => {
            if (!localPath) return;
            const latest = useUserStore.getState().profile;
            if (latest && String(latest.id) === String(profile.id)) {
                useUserStore.getState().setProfile({
                    ...latest,
                    localPhotoUri: localPath,
                });
            }
        });
    }
}

async function wipePersonalData(userId?: number | string | null): Promise<void> {
    useUserStore.getState().reset();
    useCustomDataStore.getState().reset();
    useSubjectStore.getState().reset();
    setStoredOwnerUserId(null);
    clearSecureStorage();
    clearCacheStorage();
    clearProfilePhotoCache(userId);
    await rotateMmkvEncryptionKey();
}

export async function logout({
    clearPersonalData = false,
    errorMessage = null,
}: {
    clearPersonalData?: boolean;
    errorMessage?: string | null;
} = {}): Promise<void> {
    if (inFlightLogout) {
        await inFlightLogout;
        if (clearPersonalData) await wipePersonalData(null);
        return;
    }

    const task = (async () => {
        bumpSessionEpoch();
        const userId = useUserStore.getState().profile?.id ?? null;
        if (!clearPersonalData && userId != null && !getStoredOwnerUserId()) {
            setStoredOwnerUserId(userId);
        }

        useUserStore.getState().clearSession();
        await queryClient.cancelQueries();
        queryClient.clear();
        await clearStoredSession();
        clearCacheStorage();
        clearDocumentCache();
        clearProfilePhotoCache(userId);
        if (clearPersonalData) await wipePersonalData(userId);

        const {
            unregisterBackgroundNotificationTask,
        } = require("@/services/notifications/backgroundNotificationTask");
        await unregisterBackgroundNotificationTask().catch(() => undefined);

        useErrorStore.getState().clearAll();
        useAuthStore.getState().reset();
        if (errorMessage) useAuthStore.getState().setError(errorMessage);
    })().finally(() => {
        if (inFlightLogout === task) inFlightLogout = null;
    });

    inFlightLogout = task;
    return task;
}

export const softLogoutExpiredSession = (
    message: string | null = SESSION_EXPIRED_MSG
) => logout({ clearPersonalData: false, errorMessage: message });

async function runRefresh(
    timeoutMs: number,
    epoch: number
): Promise<HeadlessRefreshResult> {
    const cancelled = () => getSessionEpoch() !== epoch;
    try {
        const snapshot = await readSessionAsync();
        if (cancelled()) return { status: "cancelled" };
        if (snapshot.hasLegacyCredentials) {
            return { status: "auth_required", reason: "legacy_credentials" };
        }
        if (!snapshot.credentials) return { status: "no_credentials" };

        const creds = snapshot.credentials;
        if (isGuest(creds)) {
            return {
                status: "ok",
                token: "guest_token",
                userId: useUserStore.getState().profile?.id ?? "guest",
            };
        }

        const gtk = await authApi.generateGTK({ timeoutMs, silent: true });
        if (cancelled()) return { status: "cancelled" };

        const res = await authApi.login({
            authConnectionDatas: creds,
            headers: { Cookie: gtk, "X-GTK": gtk.split("=")[1] ?? "" },
            timeoutMs,
            silent: true,
        });
        if (cancelled()) return { status: "cancelled" };
        if (res?.code === 250) {
            return { status: "auth_required", reason: "a2f_required" };
        }

        const account = res?.data?.accounts?.[0];
        if (!res?.token || !account) {
            return { status: "auth_required", reason: "missing_account" };
        }

        applyAccountSession({ data: account, token: res.token });
        await saveSession({
            token: res.token,
            userId: account.id,
            credentials: creds,
        });
        if (cancelled()) {
            await clearStoredSession();
            return { status: "cancelled" };
        }
        return { status: "ok", token: res.token, userId: account.id };
    } catch (error: any) {
        if (cancelled()) return { status: "cancelled" };
        if (error?.code === 505 || error?.code === 522) {
            return { status: "auth_required", reason: "invalid_credentials" };
        }
        return { status: "network_error", error };
    }
}

export function forceRefreshTokenHeadless({
    timeoutMs = 15000,
}: { timeoutMs?: number } = {}): Promise<HeadlessRefreshResult> {
    const epoch = getSessionEpoch();
    if (inFlightRefresh && inFlightRefreshEpoch === epoch) return inFlightRefresh;
    inFlightRefreshEpoch = epoch;
    const task = runRefresh(timeoutMs, epoch).finally(() => {
        if (inFlightRefresh === task) {
            inFlightRefresh = null;
            inFlightRefreshEpoch = -1;
        }
    });
    return (inFlightRefresh = task);
}

export async function restoreSessionHeadless({
    timeoutMs = 15000,
}: { timeoutMs?: number } = {}): Promise<HeadlessRefreshResult> {
    try {
        const { token, profile } = useUserStore.getState();
        if (token === "guest_token") {
            return { status: "ok", token, userId: profile?.id ?? "guest" };
        }

        const snapshot = await readSessionAsync();
        if (snapshot.hasLegacyCredentials) {
            return { status: "auth_required", reason: "legacy_credentials" };
        }
        if (snapshot.tokenSession && isTokenSessionValid(snapshot.tokenSession)) {
            const userId = snapshot.tokenSession.userId ?? profile?.id;
            if (userId != null) {
                return { status: "ok", token: snapshot.tokenSession.token, userId };
            }
        }
        if (snapshot.credentials) {
            const res = await forceRefreshTokenHeadless({ timeoutMs });
            return res.status === "cancelled" ? { status: "no_credentials" } : res;
        }
        if (token && profile?.id != null) {
            return { status: "ok", token, userId: profile.id };
        }
        return { status: "no_credentials" };
    } catch (error) {
        return { status: "network_error", error };
    }
}

async function restoreTokenInBackground(
    creds: StoredCredentials,
    fallbackExpiredToken: string | null,
    epoch: number
): Promise<void> {
    const keepOffline = () => {
        if (getSessionEpoch() !== epoch) return;
        useNetworkStore.getState().setOfflineMode(true);
        if (fallbackExpiredToken && !useUserStore.getState().token) {
            useUserStore.getState().setToken(fallbackExpiredToken);
        }
    };

    try {
        if (isGuest(creds)) {
            if (getSessionEpoch() === epoch) {
                const { loginAsGuest } = require("@/mock/guest/guestData");
                await loginAsGuest(true);
            }
            return;
        }

        const res = await forceRefreshTokenHeadless();
        if (getSessionEpoch() !== epoch || res.status === "cancelled") return;
        if (res.status === "ok") {
            useAuthStore.getState().setAuthenticated(true);
            useAuthStore.getState().setBooting(false);
            queryClient.invalidateQueries();
        } else if (
            res.status === "auth_required" ||
            res.status === "no_credentials"
        ) {
            await softLogoutExpiredSession();
        } else {
            keepOffline();
        }
    } catch {
        keepOffline();
    }
}

export async function bootstrapSession(): Promise<void> {
    const epoch = getSessionEpoch();
    try {
        const snapshot = await readSessionAsync();
        if (getSessionEpoch() !== epoch) return;
        const cachedProfile = useUserStore.getState().profile;

        if (snapshot.hasLegacyCredentials) {
            await softLogoutExpiredSession();
            return;
        }
        if (snapshot.tokenSession && isTokenSessionValid(snapshot.tokenSession)) {
            const profileData =
                cachedProfile ??
                (snapshot.tokenSession.token === "guest_token"
                    ? require("@/mock/guest/json").mockLogin?.data?.accounts?.[0]
                    : null);
            if (getSessionEpoch() !== epoch) return;
            if (profileData) {
                applyAccountSession({
                    data: profileData,
                    token: snapshot.tokenSession.token,
                });
                useAuthStore.getState().setAuthenticated(true);
                useAuthStore.getState().setBooting(false);
                return;
            }
        }
        if (snapshot.credentials) {
            if (cachedProfile) {
                useAuthStore.getState().setAuthenticated(true);
                useAuthStore.getState().setBooting(false);
                restoreTokenInBackground(
                    snapshot.credentials,
                    snapshot.tokenSession?.token ?? null,
                    epoch
                );
                return;
            }
            await restoreTokenInBackground(
                snapshot.credentials,
                snapshot.tokenSession?.token ?? null,
                epoch
            );
            if (getSessionEpoch() === epoch && !useUserStore.getState().profile) {
                useAuthStore.getState().setAuthenticated(false);
                useAuthStore.getState().setBooting(false);
            }
            return;
        }
        if (cachedProfile) {
            await softLogoutExpiredSession(null);
            return;
        }
        useAuthStore.getState().setAuthenticated(false);
        useAuthStore.getState().setBooting(false);
    } catch (error) {
        console.error("ERROR IN BOOTSTRAP_SESSION", error);
        useAuthStore.getState().setAuthenticated(false);
        useAuthStore.getState().setBooting(false);
    }
}

export async function finalizeAccountLogin({
    account,
    token,
    credentials,
    keepConnected,
    missingAccountMessage = "Aucun compte valide trouvé",
}: {
    account: any;
    token?: string | null;
    credentials: StoredCredentials;
    keepConnected: boolean;
    missingAccountMessage?: string;
}): Promise<boolean> {
    const auth = useAuthStore.getState();
    if (!account || !token) {
        auth.setError(missingAccountMessage);
        auth.setBooting(false);
        return false;
    }
    if (account.typeCompte !== "E") {
        auth.setError("Seuls les comptes élèves sont autorisés");
        auth.setBooting(false);
        return false;
    }
    bumpSessionEpoch();
    if (keepConnected) {
        await saveSession({ token, userId: account.id, credentials });
    }
    applyAccountSession({ data: account, token });
    auth.setAuthenticated(true);
    auth.setBooting(false);
    return true;
}

export async function completeA2fLogin(choice: string): Promise<void> {
    const {
        a2fToken,
        a2fInfos,
        keepConnected,
        setSelectedChoice,
        setError,
        clearA2f,
    } = useAuthStore.getState();

    if (!a2fToken || !a2fInfos?.identifiant || !a2fInfos?.motdepasse) {
        setError("Une erreur est survenue lors de la double authentification.");
        clearA2f();
        return;
    }

    setSelectedChoice(choice);
    try {
        const fa = await authApi.submitA2fChoice(a2fToken, choice);
        const creds: StoredCredentials = {
            identifiant: a2fInfos.identifiant,
            motdepasse: a2fInfos.motdepasse,
            fa: [{ ...fa.data }],
        };
        const gtk = await authApi.generateGTK();
        const res = await authApi.login({
            authConnectionDatas: creds,
            headers: {
                Cookie: gtk,
                "X-GTK": gtk.split("=")[1] ?? "",
                "X-Token": a2fToken,
            },
        });
        await finalizeAccountLogin({
            account: res?.data?.accounts?.[0],
            token: res?.token,
            credentials: creds,
            keepConnected,
            missingAccountMessage:
                "Une erreur est survenue lors de la double authentification.",
        });
    } catch (error: any) {
        setError(
            error?.message ||
                "Une erreur est survenue lors de la double authentification."
        );
    } finally {
        clearA2f();
    }
}
