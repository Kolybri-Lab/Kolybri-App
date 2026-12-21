import { createMMKV } from "react-native-mmkv";
import { createJSONStorage } from "zustand/middleware";

export type StorageStatus = "ok" | "recovered" | "corrupted";

/**
 * Crée un storage JSON MMKV pour Zustand persist, avec tolérance au JSON corrompu
 * et drapeau synchrone permettant au store de savoir si le JSON brut a dû être purgé.
 */
export function createMMKVStorage(id: string) {
    const storage = createMMKV({ id });
    let wasCorrupted = false;

    const zustandStorage = createJSONStorage(() => ({
        getItem: (key: string) => {
            const raw = storage.getString(key);
            if (raw == null) return null;
            try {
                JSON.parse(raw);
                return raw;
            } catch {
                wasCorrupted = true;
                storage.remove(key);
                return null;
            }
        },
        setItem: (key: string, value: string) => {
            storage.set(key, value);
        },
        removeItem: (key: string) => {
            storage.remove(key);
        },
    }));

    return {
        storage: zustandStorage,
        consumeCorruptedFlag: () => {
            const flag = wasCorrupted;
            wasCorrupted = false;
            return flag;
        },
    };
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
