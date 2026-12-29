import { create } from "zustand";

interface NetworkState {
    isConnected: boolean | null;
    isInternetReachable: boolean | null;
    type: string;
    inAirplaneMode: boolean | null;
}

interface NetworkStore {
    activeNetworkStatus: NetworkState;
    isOfflineMode: boolean;
    setOfflineMode: (isOfflineMode: boolean) => void;
    setActiveNetworkStatus: (
        status:
            Partial<NetworkState> | ((prev: NetworkState) => Partial<NetworkState>)
    ) => void;
}

export const useNetworkStore = create<NetworkStore>((set) => ({
    activeNetworkStatus: {
        isConnected: null,
        isInternetReachable: null,
        type: "unknown",
        inAirplaneMode: null,
    },
    isOfflineMode: false,
    setOfflineMode: (isOfflineMode) =>
        set((state) =>
            state.isOfflineMode === isOfflineMode ? state : { isOfflineMode }
        ),
    setActiveNetworkStatus: (status) =>
        set((state) => ({
            activeNetworkStatus: {
                ...state.activeNetworkStatus,
                ...(typeof status === "function"
                    ? status(state.activeNetworkStatus)
                    : status),
            },
        })),
}));
