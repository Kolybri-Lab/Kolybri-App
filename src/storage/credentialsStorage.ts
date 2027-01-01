import { CONFIG } from "@/constants/config";
import * as SecureStore from "expo-secure-store";
import { isPlainObject } from "./validation";

const TOKEN_KEY = "kolybri_session_token";
const CREDS_KEY = "kolybri_session_credentials";
const LEGACY_PAYLOAD_KEY = `${CONFIG.localSecretKeyStoreName}Payload`;
const LEGACY_CREDS_KEY = `${CONFIG.localSecretKeyStoreName}Credentials`;
const LEGACY_KEYS = [
    CONFIG.localSecretKeyStoreName,
    LEGACY_PAYLOAD_KEY,
    LEGACY_CREDS_KEY,
    "password",
];
const GUEST_TTL_MS = 1000 * 60 * 60 * 24 * 365 * 99;

export interface StoredCredentials {
    identifiant: string;
    motdepasse: string;
    fa?: Array<Record<string, unknown>>;
    isReLogin?: boolean;
    uuid?: string;
}

export interface StoredTokenSession {
    token: string;
    userId: number | string;
    expiresAt: number;
}

export interface SessionSnapshot {
    tokenSession: StoredTokenSession | null;
    credentials: StoredCredentials | null;
    hasLegacyCredentials: boolean;
}

function parseJson(raw: string | null): Record<string, unknown> | null {
    if (!raw) return null;
    try {
        const parsed = JSON.parse(raw);
        return isPlainObject(parsed) ? parsed : null;
    } catch {
        return null;
    }
}

function buildSnapshot(
    rawToken: string | null,
    rawCreds: string | null,
    hasLegacy: boolean
): SessionSnapshot {
    const t = parseJson(rawToken);
    const tokenSession =
        t &&
        typeof t.token === "string" &&
        t.token &&
        (typeof t.userId === "string" || typeof t.userId === "number") &&
        typeof t.expiresAt === "number"
            ? { token: t.token, userId: t.userId, expiresAt: t.expiresAt }
            : null;

    const c = parseJson(rawCreds);
    const credentials =
        c && typeof c.identifiant === "string" && typeof c.motdepasse === "string"
            ? (c as unknown as StoredCredentials)
            : null;

    return {
        tokenSession,
        credentials,
        hasLegacyCredentials: !tokenSession && !credentials && hasLegacy,
    };
}

export const isTokenSessionValid = (session: StoredTokenSession | null): boolean =>
    Boolean(session?.token && Date.now() < session.expiresAt);

export function readSessionSync(): SessionSnapshot {
    try {
        const rawToken = SecureStore.getItem(TOKEN_KEY);
        const rawCreds = SecureStore.getItem(CREDS_KEY);
        const hasLegacy =
            !rawToken &&
            !rawCreds &&
            Boolean(
                SecureStore.getItem(LEGACY_PAYLOAD_KEY) ||
                SecureStore.getItem(LEGACY_CREDS_KEY)
            );
        return buildSnapshot(rawToken, rawCreds, hasLegacy);
    } catch {
        return {
            tokenSession: null,
            credentials: null,
            hasLegacyCredentials: false,
        };
    }
}

export async function readSessionAsync(): Promise<SessionSnapshot> {
    try {
        const [rawToken, rawCreds] = await Promise.all([
            SecureStore.getItemAsync(TOKEN_KEY),
            SecureStore.getItemAsync(CREDS_KEY),
        ]);
        if (rawToken || rawCreds) {
            return buildSnapshot(rawToken, rawCreds, false);
        }
        const [legacyPayload, legacyCreds] = await Promise.all([
            SecureStore.getItemAsync(LEGACY_PAYLOAD_KEY),
            SecureStore.getItemAsync(LEGACY_CREDS_KEY),
        ]);
        return buildSnapshot(null, null, Boolean(legacyPayload || legacyCreds));
    } catch (error) {
        console.warn("[Storage] Échec de lecture SecureStore :", error);
        return {
            tokenSession: null,
            credentials: null,
            hasLegacyCredentials: false,
        };
    }
}

export async function saveSession({
    token,
    userId,
    credentials,
}: {
    token: string;
    userId: number | string;
    credentials: StoredCredentials;
}): Promise<void> {
    const ttlMs =
        token === "guest_token"
            ? GUEST_TTL_MS
            : CONFIG.totalTokenExpirationTime * 1000;
    const tokenPayload: StoredTokenSession = {
        token,
        userId,
        expiresAt: Date.now() + ttlMs,
    };
    await Promise.all([
        SecureStore.setItemAsync(CREDS_KEY, JSON.stringify(credentials)),
        SecureStore.setItemAsync(TOKEN_KEY, JSON.stringify(tokenPayload)),
    ]);
    await Promise.allSettled(
        LEGACY_KEYS.map((key) => SecureStore.deleteItemAsync(key))
    );
}

export async function clearStoredSession(): Promise<void> {
    const keys = [TOKEN_KEY, CREDS_KEY, ...LEGACY_KEYS];
    await Promise.allSettled(keys.map((key) => SecureStore.deleteItemAsync(key)));
}
