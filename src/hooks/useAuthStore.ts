import { isTokenSessionValid, readSessionSync } from "@/storage";
import { create } from "zustand";
import { useUserStore } from "./useUserStore";

interface AuthState {
    isAuthenticated: boolean;
    isBooting: boolean;
    error: string | null;

    mcqDatas: { question: Record<string, any>; choices: Record<string, any> } | null;
    selectedChoice: string | null;
    a2fInfos: {
        identifiant: string | null;
        motdepasse: string | null;
        fa: any[] | null;
    } | null;
    a2fToken: string | null;
    keepConnected: boolean;

    setAuthenticated: (value: boolean) => void;
    setBooting: (value: boolean) => void;
    setError: (error: string | null) => void;
    setMcqDatas: (datas: AuthState["mcqDatas"]) => void;
    setSelectedChoice: (choice: string) => void;

    setA2fInfos: (infos: Partial<NonNullable<AuthState["a2fInfos"]>> | null) => void;
    setA2fToken: (token: string | null) => void;
    setKeepConnected: (keep: boolean) => void;
    clearA2f: () => void;

    reset: () => void;
}

function resolveInitialAuthState(): {
    isAuthenticated: boolean;
    isBooting: boolean;
} {
    const hasExistingAccount = Boolean(useUserStore.getState().profile);
    const snapshot = readSessionSync();
    const hasValidSession =
        !snapshot.hasLegacyCredentials &&
        (Boolean(snapshot.credentials) ||
            isTokenSessionValid(snapshot.tokenSession));

    if (!hasExistingAccount) {
        return {
            isAuthenticated: false,
            isBooting: hasValidSession || snapshot.hasLegacyCredentials,
        };
    }

    if (hasValidSession) {
        return { isAuthenticated: true, isBooting: false };
    }

    return { isAuthenticated: false, isBooting: true };
}

const initialAuthState = resolveInitialAuthState();

export const useAuthStore = create<AuthState>((set) => ({
    isAuthenticated: initialAuthState.isAuthenticated,
    isBooting: initialAuthState.isBooting,
    error: null,
    mcqDatas: null,
    selectedChoice: null,
    a2fInfos: null,
    a2fToken: null,
    keepConnected: true,

    setAuthenticated: (isAuthenticated) => set({ isAuthenticated }),
    setBooting: (isBooting) => set({ isBooting }),
    setError: (error) => set({ error }),
    setMcqDatas: (mcqDatas) => set({ mcqDatas }),
    setSelectedChoice: (selectedChoice) => set({ selectedChoice }),
    setA2fInfos: (infos) =>
        set((state) => ({
            a2fInfos:
                infos === null
                    ? null
                    : state.a2fInfos
                      ? { ...state.a2fInfos, ...infos }
                      : { identifiant: null, motdepasse: null, fa: null, ...infos },
        })),
    setA2fToken: (a2fToken) => set({ a2fToken }),
    setKeepConnected: (keepConnected) => set({ keepConnected }),

    clearA2f: () =>
        set({
            mcqDatas: null,
            selectedChoice: null,
            a2fInfos: null,
            a2fToken: null,
        }),

    reset: () =>
        set({
            isAuthenticated: false,
            isBooting: false,
            error: null,
            mcqDatas: null,
            selectedChoice: null,
            a2fInfos: null,
            a2fToken: null,
        }),
}));
