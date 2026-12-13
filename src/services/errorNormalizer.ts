import { AppError, CorruptedDataAppError } from "@/types";

export class CorruptedDataError extends Error {
    readonly type = "corrupted" as const;
    readonly feature?: string;
    readonly reason: string;
    readonly originalError?: unknown;

    constructor(
        reason: string,
        options?: { feature?: string; message?: string; originalError?: unknown }
    ) {
        super(
            options?.message ||
                "Les données reçues sont corrompues ou dans un format inattendu."
        );
        this.name = "CorruptedDataError";
        this.feature = options?.feature;
        this.reason = reason;
        this.originalError = options?.originalError;
    }

    toAppError(): CorruptedDataAppError {
        return {
            type: "corrupted",
            feature: this.feature,
            reason: this.reason,
            message: this.message,
            originalError: this.originalError,
        };
    }
}

function normalizeCorruptedError(rawError: any): CorruptedDataAppError {
    return {
        type: "corrupted",
        feature: rawError.feature,
        reason: rawError.reason || "invalid_data",
        message:
            rawError.message ||
            "Les données reçues sont corrompues ou dans un format inattendu.",
        originalError: rawError.originalError,
    };
}

function normalizeApiError(rawError: any): AppError | null {
    const code = rawError.code;

    if (code === 250) {
        return null;
    }

    if (code === 505 || code === 522) {
        return {
            type: "auth",
            reason: "invalid_credentials",
            code,
            message: rawError.message || "Identifiants invalides",
        };
    }

    if (code === 520 || code === 525) {
        return {
            type: "auth",
            reason: "session_expired",
            code,
            message: rawError.message || "Session expirée",
        };
    }

    return {
        type: "api-business",
        code,
        message: rawError.message || "Erreur du serveur École Directe",
    };
}

function normalizeNetworkError(rawError: any): AppError {
    return {
        type: "network",
        message: "Connexion Internet interrompue",
        isRetryable: true,
        originalError: rawError,
    };
}

function createUnknownError(message?: string, rawError?: any): AppError {
    return {
        type: "unknown",
        message: message || "Une erreur inattendue est survenue",
        originalError: rawError,
    };
}

export function errorNormalizer(rawError: any): AppError | null {
    if (!rawError) {
        return createUnknownError("Une erreur inconnue est survenue");
    }

    if (rawError instanceof CorruptedDataError || rawError.type === "corrupted") {
        return normalizeCorruptedError(rawError);
    }

    if (typeof rawError.code === "number") {
        return normalizeApiError(rawError);
    }

    if (rawError.isNetworkError || rawError.type === "network") {
        return normalizeNetworkError(rawError);
    }

    return createUnknownError(rawError.message, rawError);
}

