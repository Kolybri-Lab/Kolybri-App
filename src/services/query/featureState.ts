import { CorruptedDataError, errorNormalizer } from "@/services/errorNormalizer";
import type { AppError } from "@/types";

export type DataStatus = "loading" | "ready" | "empty" | "error";

export type ErrorKind = "network" | "api" | "auth" | "corrupted" | "unknown";

export interface FeatureState<T> {
    status: DataStatus;
    data: T | null;
    isRefreshing: boolean;
    errorKind: ErrorKind | null;
    error: AppError | null;
}

export interface ResolveFeatureStateParams<T> {
    feature: string;
    data: T | undefined | null;
    isLoading: boolean;
    isPending?: boolean;
    isFetching?: boolean;
    isRefetching?: boolean;
    isPaused?: boolean;
    isError: boolean;
    error?: unknown;
    isRestoring?: boolean;
    isBooting?: boolean;
    validate: (data: unknown) => data is T;
    isEmpty: (data: T) => boolean;
}

export function getErrorKind(error: unknown): ErrorKind {
    if (!error) return "unknown";

    if (error instanceof CorruptedDataError) {
        return "corrupted";
    }

    const normalized =
        typeof error === "object" && "type" in (error as Record<string, unknown>)
            ? (error as AppError)
            : errorNormalizer(error);

    switch (normalized?.type) {
        case "corrupted":
            return "corrupted";
        case "network":
            return "network";
        case "auth":
            return "auth";
        case "api-business":
            return "api";
        default:
            return "unknown";
    }
}

export function resolveFeatureState<T>({
    feature,
    data,
    isLoading,
    isPending = false,
    isFetching = false,
    isRefetching = false,
    isPaused = false,
    isError,
    error,
    isRestoring = false,
    isBooting = false,
    validate,
    isEmpty,
}: ResolveFeatureStateParams<T>): FeatureState<T> {
    if (isBooting) {
        return {
            status: "loading",
            data: null,
            isRefreshing: false,
            errorKind: null,
            error: null,
        };
    }

    // 1. Si on dispose d'une donnée (réseau ou cache), on la valide d'abord
    if (data !== undefined && data !== null) {
        let isValid = false;
        let validationError: unknown = null;

        try {
            isValid = validate(data);
        } catch (err) {
            isValid = false;
            validationError = err;
        }

        if (!isValid) {
            const corrupted =
                validationError instanceof CorruptedDataError
                    ? validationError
                    : new CorruptedDataError("invalid_cached_or_resolved_data", {
                          feature,
                          originalError: validationError ?? data,
                      });

            return {
                status: "error",
                data: null,
                isRefreshing: false,
                errorKind: "corrupted",
                error: corrupted.toAppError(),
            };
        }

        const refreshing = Boolean(isFetching || isRefetching);

        if (isEmpty(data)) {
            return {
                status: "empty",
                data,
                isRefreshing: refreshing,
                errorKind: null,
                error: null,
            };
        }

        return {
            status: "ready",
            data,
            isRefreshing: refreshing,
            errorKind: null,
            error: null,
        };
    }

    // 2. Aucune donnée disponible
    if (isRestoring || isLoading) {
        return {
            status: "loading",
            data: null,
            isRefreshing: false,
            errorKind: null,
            error: null,
        };
    }

    if (isError) {
        const normalizedError = errorNormalizer(error);
        return {
            status: "error",
            data: null,
            isRefreshing: false,
            errorKind: getErrorKind(normalizedError ?? error),
            error: normalizedError,
        };
    }

    if (isPaused) {
        const networkError = errorNormalizer({ isNetworkError: true });
        return {
            status: "error",
            data: null,
            isRefreshing: false,
            errorKind: "network",
            error: networkError,
        };
    }

    if (isPending || isFetching) {
        return {
            status: "loading",
            data: null,
            isRefreshing: false,
            errorKind: null,
            error: null,
        };
    }

    // Fallback défensif : aucune donnée et pas d'erreur explicite
    const unknownError = errorNormalizer(
        new CorruptedDataError("missing_data_without_error", { feature })
    );
    return {
        status: "error",
        data: null,
        isRefreshing: false,
        errorKind: "corrupted",
        error: unknownError,
    };
}
