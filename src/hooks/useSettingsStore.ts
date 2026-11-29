import { createMMKV } from "react-native-mmkv";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

const storage = createMMKV({ id: "settings-store" });

const mmkvStorage = createJSONStorage(() => ({
    getItem: (key) => storage.getString(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.remove(key),
}));

interface AccountSettings {
    account: Record<string, never>;
    dataAndConfidentiality: Record<string, never>;
}

interface AppSettings {
    appearance: Record<string, never>;
    display: { showStatusBadge: boolean };
    interactions: { playAnimations: boolean; hapticsFeedback: boolean };
}

interface SettingsStoreState extends AccountSettings, AppSettings {}

interface SettingsStoreActions {
    updateTheme: (patch: Partial<AppSettings["appearance"]>) => void;
    updateDisplay: (patch: Partial<AppSettings["display"]>) => void;
    updateInteractions: (patch: Partial<AppSettings["interactions"]>) => void;
}

interface HydrationState {
    hasHydrated: boolean;
    setHasHydrated: (value: boolean) => void;
}

type SettingsStore = SettingsStoreState & SettingsStoreActions & HydrationState;

const DEFAULT_SETTINGS: SettingsStoreState = {
    account: {},
    dataAndConfidentiality: {},
    display: { showStatusBadge: true },
    appearance: {/* theme definition is handled by theme store */},
    interactions: { hapticsFeedback: true, playAnimations: true },
};

export const useSettingsStore = create<SettingsStore>()(
    persist(
        (set) => ({
            ...DEFAULT_SETTINGS,

            updateTheme: (patch) =>
                set((s) => ({ appearance: { ...s.appearance, ...patch } })),
            updateDisplay: (patch) =>
                set((s) => ({ display: { ...s.display, ...patch } })),
            updateInteractions: (patch) =>
                set((s) => ({ interactions: { ...s.interactions, ...patch } })),

            hasHydrated: false,
            setHasHydrated: (value) => set({ hasHydrated: value }),
        }),
        {
            name: "settings-store",
            storage: mmkvStorage,
            partialize: (s) => ({
                account: s.account,
                dataAndConfidentiality: s.dataAndConfidentiality,
                theme: s.appearance,
                display: s.display,
                interactions: s.interactions,
            }),
            onRehydrateStorage: () => (state) => {
                state?.setHasHydrated(true);
            },
        }
    )
);
