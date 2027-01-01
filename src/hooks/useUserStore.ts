// stores/userStore.ts
import { createZustandStorage, getSecureStorage, isPlainObject } from "@/storage";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { UserPreferences, UserProfile } from "../types";

const mmkvStorage = createZustandStorage(getSecureStorage());

type DataPreferenceKey = keyof UserPreferences["dataPreferences"];

interface SharePromptState {
    sessionCount: number;
    promptsShown: number;
    lastPromptAtSession: number | null;
    hasShared: boolean;
    dismissedForGood: boolean;
}

interface UserStoreState {
    profile: UserProfile | null;
    preferences: UserPreferences;
    token: string | null;
    hasHydrated: boolean;
    sharePrompt: SharePromptState;

    setProfile: (profile: UserProfile | null) => void;
    setToken: (token: string | null) => void;
    setDataPreference: (key: DataPreferenceKey, value: boolean) => void;
    setPreferences: (preferences: Partial<UserPreferences>) => void;
    setHasHydrated: (value: boolean) => void;
    incrementSession: () => void;
    markSharePromptShown: () => void;
    markShared: () => void;
    markShareDismissedForGood: () => void;
    clearSession: () => void;
    reset: () => void;
}

const DEFAULT_PREFERENCES: UserPreferences = {
    dataPreferences: {
        sendData: "only_things",
        osInfo: false,
        modelInfo: false,
        screenInfo: true,
    },
};

const DEFAULT_SHARE_PROMPT: SharePromptState = {
    sessionCount: 0,
    promptsShown: 0,
    lastPromptAtSession: null,
    hasShared: false,
    dismissedForGood: false,
};

const FIRST_PROMPT_AT_SESSION = 4;
const SESSIONS_BETWEEN_RETRIES = 20;
const MAX_PROMPTS = 2;

export const useUserStore = create<UserStoreState>()(
    persist(
        (set) => ({
            profile: null,
            preferences: DEFAULT_PREFERENCES,
            token: null,
            hasHydrated: false,
            sharePrompt: DEFAULT_SHARE_PROMPT,

            setProfile: (profile) => set({ profile }),
            setToken: (token) => set({ token }),
            setDataPreference: (key, value) =>
                set((state) => ({
                    preferences: {
                        ...state.preferences,
                        dataPreferences: {
                            ...state.preferences.dataPreferences,
                            [key]: value,
                        },
                    },
                })),

            setPreferences: (partial) =>
                set((state) => ({
                    preferences: { ...state.preferences, ...partial },
                })),

            setHasHydrated: (value) => set({ hasHydrated: value }),

            incrementSession: () =>
                set((state) => ({
                    sharePrompt: {
                        ...state.sharePrompt,
                        sessionCount: state.sharePrompt.sessionCount + 1,
                    },
                })),

            markSharePromptShown: () =>
                set((state) => ({
                    sharePrompt: {
                        ...state.sharePrompt,
                        promptsShown: state.sharePrompt.promptsShown + 1,
                        lastPromptAtSession: state.sharePrompt.sessionCount,
                        dismissedForGood:
                            state.sharePrompt.promptsShown + 1 >= MAX_PROMPTS,
                    },
                })),

            markShared: () =>
                set((state) => ({
                    sharePrompt: { ...state.sharePrompt, hasShared: true },
                })),

            markShareDismissedForGood: () =>
                set((state) => ({
                    sharePrompt: { ...state.sharePrompt, dismissedForGood: true },
                })),

            clearSession: () =>
                set({
                    profile: null,
                    token: null,
                }),

            reset: () =>
                set({
                    profile: null,
                    token: null,
                    preferences: DEFAULT_PREFERENCES,
                    sharePrompt: DEFAULT_SHARE_PROMPT,
                }),
        }),
        {
            name: "user-store",
            version: 1,
            storage: mmkvStorage,
            migrate: (persistedState) => persistedState as UserStoreState,
            partialize: (state) => ({
                profile: state.profile,
                preferences: state.preferences,
                sharePrompt: state.sharePrompt,
            }),
            merge: (persistedState: unknown, currentState) => {
                if (!isPlainObject(persistedState)) {
                    return currentState;
                }

                const rawProfile = persistedState.profile;
                let profile: UserProfile | null = null;
                if (
                    isPlainObject(rawProfile) &&
                    (typeof rawProfile.id === "number" ||
                        typeof rawProfile.id === "string")
                ) {
                    profile = rawProfile as unknown as UserProfile;
                }

                const rawPrefs = isPlainObject(persistedState.preferences)
                    ? persistedState.preferences
                    : null;
                const rawDataPrefs =
                    rawPrefs && isPlainObject(rawPrefs.dataPreferences)
                        ? rawPrefs.dataPreferences
                        : {};
                const preferences: UserPreferences = {
                    dataPreferences: {
                        ...DEFAULT_PREFERENCES.dataPreferences,
                        ...rawDataPrefs,
                    },
                };

                const rawShare = isPlainObject(persistedState.sharePrompt)
                    ? persistedState.sharePrompt
                    : {};
                const sharePrompt: SharePromptState = {
                    ...DEFAULT_SHARE_PROMPT,
                    ...rawShare,
                };

                return {
                    ...currentState,
                    profile,
                    preferences,
                    sharePrompt,
                };
            },
            onRehydrateStorage: () => (state) => {
                state?.setHasHydrated(true);
            },
        }
    )
);

export function shouldShowSharePrompt(sharePrompt: SharePromptState): boolean {
    if (sharePrompt.hasShared || sharePrompt.dismissedForGood) return false;
    if (sharePrompt.promptsShown === 0) {
        return sharePrompt.sessionCount >= FIRST_PROMPT_AT_SESSION;
    }
    if (sharePrompt.lastPromptAtSession === null) return false;
    return (
        sharePrompt.sessionCount - sharePrompt.lastPromptAtSession >=
        SESSIONS_BETWEEN_RETRIES
    );
}
