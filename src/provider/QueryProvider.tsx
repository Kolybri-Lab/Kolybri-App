import { useErrorStore } from "@/hooks/useErrorStore";
import { useNetworkStore } from "@/hooks/useNetworkStore";
import { useUserStore } from "@/hooks/useUserStore";
import { toggleHomeworkInApi } from "@/features/homeworks/resolver/homeworks";
import { errorNormalizer } from "@/services/errorNormalizer";
import {
    defaultShouldDehydrateQuery,
    hydrate,
    MutationCache,
    QueryCache,
    QueryClient,
} from "@tanstack/react-query";
import type {
    PersistedClient,
    Persister,
} from "@tanstack/react-query-persist-client";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import dayjs from "dayjs";
import { getCacheStorage } from "@/storage";

const CACHE_MAX_AGE = 1000 * 60 * 60 * 24 * 7; // 7 days
const PERSIST_KEY = "REACT_QUERY_OFFLINE_CACHE";

function handleCacheSuccess() {
    useNetworkStore.getState().setOfflineMode(false);
    useErrorStore.getState().clearNetworkErrors();
}

function handleCacheError(error: any, options?: { silent?: boolean }) {
    const normalized = errorNormalizer(error);
    if (!normalized) return;

    if (normalized.type === "network") {
        useNetworkStore.getState().setOfflineMode(true);
        return;
    }
    if (normalized.type === "auth" && normalized.reason === "session_expired") {
        if (__DEV__) {
            console.warn(
                `[Auth] Session expirée / token invalide (${normalized.code ?? "unknown"}):`,
                normalized.message
            );
        }
        return;
    }
    if (options?.silent) return;
    useErrorStore.getState().pushError(normalized);
}

export const queryClient = new QueryClient({
    queryCache: new QueryCache({
        onSuccess: handleCacheSuccess,
        onError: (error, query) =>
            handleCacheError(error, { silent: Boolean(query.meta?.silent) }),
    }),
    mutationCache: new MutationCache({
        onSuccess: handleCacheSuccess,
        onError: (error, _variables, _context, mutation) =>
            handleCacheError(error, { silent: Boolean(mutation.meta?.silent) }),
    }),
    defaultOptions: {
        queries: {
            staleTime: 1000 * 60 * 30, // 30 minutes
            gcTime: CACHE_MAX_AGE,
            retry: (failureCount, error: any) => {
                if (
                    error?.type === "auth" ||
                    error?.type === "api-business" ||
                    error?.type === "corrupted" ||
                    error?.code === 403 ||
                    error?.code === 401
                ) {
                    return false;
                }
                return failureCount < 1;
            },
        },
    },
});

queryClient.setMutationDefaults(["toggleHomework"], {
    mutationFn: ({ id, state }: { id: number; state: boolean }) =>
        toggleHomeworkInApi({
            token: useUserStore.getState().token ?? "",
            id,
            state,
        }),
});

queryClient.getQueryCache().subscribe((event) => {
    if (event.type === "updated" && event.query.state.fetchStatus === "paused") {
        useNetworkStore.getState().setOfflineMode(true);
    }
});

queryClient.getMutationCache().subscribe((event) => {
    if (event.type === "updated" && event.mutation.state.isPaused) {
        useNetworkStore.getState().setOfflineMode(true);
    }
});

const mmkv = getCacheStorage();

function readPersistedClientSync(): PersistedClient | undefined {
    try {
        const raw = mmkv.getString(PERSIST_KEY);
        if (!raw) return undefined;
        return JSON.parse(raw) as PersistedClient;
    } catch {
        return undefined;
    }
}

export const mmkvPersister: Persister = {
    persistClient: (client: PersistedClient) => {
        try {
            mmkv.set(PERSIST_KEY, JSON.stringify(client));
        } catch (error) {
            console.warn("Failed to persist query cache to MMKV:", error);
        }
    },
    restoreClient: () => readPersistedClientSync(),
    removeClient: () => {
        mmkv.remove(PERSIST_KEY);
    },
};

// Synchronous initial hydration so cached queries are available on the very first render
const initialCache = readPersistedClientSync();
if (initialCache && Date.now() - initialCache.timestamp <= CACHE_MAX_AGE) {
    hydrate(queryClient, initialCache.clientState);
}

export function QueryProvider({ children }: { children: React.ReactNode }) {
    return (
        <PersistQueryClientProvider
            client={queryClient}
            persistOptions={{
                persister: mmkvPersister,
                maxAge: CACHE_MAX_AGE,
                dehydrateOptions: {
                    shouldDehydrateQuery: (query) => {
                        if (query.queryKey[0] === "timetable") {
                            // queryKey: ["timetable", userId, mondayDate]
                            const mondayDate = query.queryKey[2];
                            if (typeof mondayDate !== "string") return false;

                            // Ne persister que les semaines autour d'aujourd'hui (+/- 14 jours)
                            const now = dayjs();
                            const monday = dayjs(mondayDate);
                            const diffDays = Math.abs(monday.diff(now, "day"));
                            return (
                                diffDays <= 14 && query.state.status === "success"
                            );
                        }
                        return defaultShouldDehydrateQuery(query);
                    },
                },
            }}
            onSuccess={() => queryClient.resumePausedMutations()}
        >
            {children}
        </PersistQueryClientProvider>
    );
}
