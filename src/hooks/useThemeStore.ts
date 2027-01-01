import { createZustandStorage, getPlainStorage } from "@/storage";
import { THEMES_ASSOCIATIONS } from "@/themes/themes";
import { Appearance } from "react-native";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AppTheme, AppThemeConfig } from "../types";

const mmkvStorage = createZustandStorage(getPlainStorage("theme-store"));

interface ThemeState {
    themeMode: AppTheme;
    followSystem: boolean;
    systemTheme: AppTheme;

    setThemeMode: (mode: AppTheme) => void;
    setFollowSystem: (follow: boolean) => void;
    setSystemTheme: (theme: AppTheme) => void;
    getTheme: () => AppThemeConfig;
}

export const useThemeStore = create<ThemeState>()(
    persist(
        (set, get) => ({
            themeMode: "dark",
            followSystem: true,
            systemTheme: Appearance.getColorScheme() === "light" ? "light" : "dark",
            setThemeMode: (themeMode) => set({ themeMode, followSystem: false }),
            setFollowSystem: (followSystem) => set({ followSystem }),
            setSystemTheme: (systemTheme) => set({ systemTheme }),
            getTheme: () => {
                const { followSystem, systemTheme, themeMode } = get();
                const activeMode = followSystem ? systemTheme : themeMode;
                return THEMES_ASSOCIATIONS[activeMode];
            },
        }),
        {
            name: "theme-store",
            storage: mmkvStorage,
            partialize: (state) => ({
                themeMode: state.themeMode,
                followSystem: state.followSystem,
            }),
        }
    )
);

export const useTheme = () => {
    return useThemeStore((state) => {
        const activeMode = state.followSystem ? state.systemTheme : state.themeMode;
        return THEMES_ASSOCIATIONS[activeMode];
    });
};

export const useActiveThemeMode = () => {
    return useThemeStore((state) =>
        state.followSystem ? state.systemTheme : state.themeMode
    );
};
