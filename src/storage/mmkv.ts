import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { createMMKV, deleteMMKV, existsMMKV, type MMKV } from "react-native-mmkv";
import { createJSONStorage } from "zustand/middleware";

const KEY_NAME = "mmkv-encryption-key-v1";
const KEY_ALPHABET =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const SECURE_ID = "kolybri-secure-v1";
const CACHE_ID = "kolybri-cache-v1";
const OWNER_KEY = "meta:ownerUserId";
const LEGACY_USER_IDS = ["user-store", "custom-data-store", "subject-store"];
const LEGACY_CACHE_IDS = ["query-cache", "notification-snapshots"];
const STORE_OPTS =
    SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY !== undefined
        ? { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY }
        : undefined;

let cachedKey: string | null = null;
let secureStorage: MMKV | null = null;
let cacheStorage: MMKV | null = null;
let migratedLegacy = false;
let cleanedLegacyCaches = false;
const plainStorages = new Map<string, MMKV>();
const fallbackIds = new Set<string>();

const safeExists = (id: string) => {
    try {
        return existsMMKV(id);
    } catch {
        return false;
    }
};

const safeDelete = (id: string) => {
    try {
        deleteMMKV(id);
    } catch {
        // Ignore
    }
};

function createMemoryFallback(id: string): MMKV {
    fallbackIds.add(id);
    const map = new Map<string, boolean | string | number | ArrayBuffer>();
    return {
        id,
        get length() {
            return map.size;
        },
        set: (k: string, v: boolean | string | number | ArrayBuffer) =>
            map.set(k, v),
        getString: (k: string) =>
            typeof map.get(k) === "string" ? (map.get(k) as string) : undefined,
        getBoolean: (k: string) =>
            typeof map.get(k) === "boolean" ? (map.get(k) as boolean) : undefined,
        getNumber: (k: string) =>
            typeof map.get(k) === "number" ? (map.get(k) as number) : undefined,
        contains: (k: string) => map.has(k),
        remove: (k: string) => map.delete(k),
        getAllKeys: () => Array.from(map.keys()),
        clearAll: () => map.clear(),
    } as unknown as MMKV;
}

function generateRandomKey(): string {
    const bytes = Crypto.getRandomBytes(32);
    let key = "";
    for (let i = 0; i < 32; i++) key += KEY_ALPHABET[bytes[i] & 63];
    return key;
}

function getEncryptionKey(): string | null {
    if (cachedKey) return cachedKey;
    try {
        const existing = SecureStore.getItem(KEY_NAME, STORE_OPTS);
        if (existing && existing.length === 32) {
            return (cachedKey = existing);
        }
        const key = generateRandomKey();
        SecureStore.setItem(KEY_NAME, key, STORE_OPTS);
        safeDelete(SECURE_ID);
        safeDelete(CACHE_ID);
        return (cachedKey = key);
    } catch (error) {
        console.warn("[Storage] Clé MMKV indisponible, fallback mémoire :", error);
        return null;
    }
}

function openEncrypted(id: string): MMKV {
    const key = getEncryptionKey();
    if (!key) return createMemoryFallback(id);
    try {
        return createMMKV({ id, encryptionKey: key, encryptionType: "AES-256" });
    } catch {
        try {
            safeDelete(id);
            const fresh = createMMKV({
                id,
                encryptionKey: key,
                encryptionType: "AES-256",
            });
            fresh.clearAll();
            return fresh;
        } catch (error) {
            console.warn(`[Storage] Fallback mémoire pour "${id}" :`, error);
            return createMemoryFallback(id);
        }
    }
}

function cleanLegacyCachesOnce(): void {
    if (cleanedLegacyCaches) return;
    cleanedLegacyCaches = true;
    for (const id of LEGACY_CACHE_IDS) {
        if (safeExists(id)) safeDelete(id);
    }
}

function migrateLegacyOnce(secure: MMKV): void {
    if (migratedLegacy) return;
    migratedLegacy = true;

    for (const id of LEGACY_USER_IDS) {
        if (!safeExists(id)) continue;
        try {
            const raw = createMMKV({ id }).getString(id);
            if (raw && !secure.contains(id)) {
                JSON.parse(raw);
                secure.set(id, raw);
            }
        } catch (error) {
            console.warn(`[Storage] Migration ignorée pour "${id}" :`, error);
        } finally {
            safeDelete(id);
        }
    }
    cleanLegacyCachesOnce();
}

export function getSecureStorage(): MMKV {
    if (!secureStorage) {
        secureStorage = openEncrypted(SECURE_ID);
        if (!fallbackIds.has(SECURE_ID)) migrateLegacyOnce(secureStorage);
    }
    return secureStorage;
}

export function getCacheStorage(): MMKV {
    if (!cacheStorage) {
        cacheStorage = openEncrypted(CACHE_ID);
        cleanLegacyCachesOnce();
    }
    return cacheStorage;
}

export function getPlainStorage(id: string): MMKV {
    let instance = plainStorages.get(id);
    if (!instance) {
        instance = createMMKV({ id });
        plainStorages.set(id, instance);
    }
    return instance;
}

export function clearCacheStorage(): void {
    getCacheStorage().clearAll();
    if (fallbackIds.has(CACHE_ID)) safeDelete(CACHE_ID);
}

export function clearSecureStorage(): void {
    getSecureStorage().clearAll();
    if (fallbackIds.has(SECURE_ID)) safeDelete(SECURE_ID);
}

export async function rotateMmkvEncryptionKey(): Promise<void> {
    cachedKey = null;
    try {
        await SecureStore.deleteItemAsync(KEY_NAME, STORE_OPTS);
    } catch (error) {
        console.warn("[Storage] Échec de suppression de la clé MMKV :", error);
    }

    try {
        const nextKey = generateRandomKey();
        await SecureStore.setItemAsync(KEY_NAME, nextKey, STORE_OPTS);

        if (secureStorage && !fallbackIds.has(SECURE_ID)) {
            secureStorage.clearAll();
            secureStorage.encrypt(nextKey, "AES-256");
        } else {
            safeDelete(SECURE_ID);
        }

        if (cacheStorage && !fallbackIds.has(CACHE_ID)) {
            cacheStorage.clearAll();
            cacheStorage.encrypt(nextKey, "AES-256");
        } else {
            safeDelete(CACHE_ID);
        }
    } catch (error) {
        console.warn("[Storage] Échec de rotation de la clé MMKV :", error);
    } finally {
        cachedKey = null;
    }
}

export const getStoredOwnerUserId = (): string | null =>
    getSecureStorage().getString(OWNER_KEY) ?? null;

export const setStoredOwnerUserId = (userId: number | string | null): void => {
    const s = getSecureStorage();
    if (userId == null) s.remove(OWNER_KEY);
    else s.set(OWNER_KEY, String(userId));
};

export function createZustandStorage(storage: MMKV) {
    return createJSONStorage(() => ({
        getItem: (key: string) => {
            const raw = storage.getString(key);
            if (raw == null) return null;
            try {
                JSON.parse(raw);
                return raw;
            } catch {
                storage.remove(key);
                return null;
            }
        },
        setItem: (key: string, value: string) => storage.set(key, value),
        removeItem: (key: string) => storage.remove(key),
    }));
}
