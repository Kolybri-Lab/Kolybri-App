import { CorruptedDataError } from "@/services/errorNormalizer";
import { isPlainObject } from "@/utils/mmkvStorage";
import type {
    ApiMessage,
    ApiMessagingResponseData,
    FormattedMessage,
    MessageContent,
    ResolvedMessaging,
} from "./types";

function isValidApiMessage(item: unknown): item is ApiMessage {
    if (!isPlainObject(item)) return false;
    return (
        typeof item.id === "number" &&
        typeof item.date === "string" &&
        item.date.trim().length > 0
    );
}

function isValidFormattedMessage(item: unknown): item is FormattedMessage {
    if (!isPlainObject(item)) return false;
    return (
        typeof item.id === "number" &&
        typeof item.date === "string" &&
        typeof item.subject === "string" &&
        isPlainObject(item.sender) &&
        typeof item.sender.fullName === "string"
    );
}

export function validateApiMessaging(
    data: unknown
): asserts data is ApiMessagingResponseData {
    if (!isPlainObject(data)) {
        throw new CorruptedDataError("messaging_root_not_object", {
            feature: "messaging",
        });
    }

    if (!isPlainObject(data.messages)) {
        throw new CorruptedDataError("messaging_messages_not_object", {
            feature: "messaging",
        });
    }

    // Valider TOUTES les clés présentes dans data.messages (y compris dossiers custom)
    for (const [key, list] of Object.entries(data.messages)) {
        if (list === undefined || list === null) continue;
        if (!Array.isArray(list)) {
            throw new CorruptedDataError(`messaging_list_not_array:${key}`, {
                feature: "messaging",
            });
        }
        if (!list.every(isValidApiMessage)) {
            throw new CorruptedDataError(`messaging_invalid_item:${key}`, {
                feature: "messaging",
            });
        }
    }

    if (data.classeurs !== undefined && data.classeurs !== null) {
        if (
            !Array.isArray(data.classeurs) ||
            !data.classeurs.every(
                (f) =>
                    isPlainObject(f) &&
                    typeof f.id === "number" &&
                    typeof f.libelle === "string"
            )
        ) {
            throw new CorruptedDataError("messaging_invalid_folders", {
                feature: "messaging",
            });
        }
    }
}

export function isValidResolvedMessaging(
    data: unknown
): data is ResolvedMessaging {
    if (!isPlainObject(data)) return false;

    const standardKeys = ["received", "sent", "draft", "archived"] as const;
    for (const key of standardKeys) {
        const list = data[key];
        if (!Array.isArray(list) || !list.every(isValidFormattedMessage)) {
            return false;
        }
    }

    if (data.folders !== undefined) {
        if (
            !Array.isArray(data.folders) ||
            !data.folders.every(
                (folder) =>
                    isPlainObject(folder) &&
                    typeof folder.id === "number" &&
                    typeof folder.name === "string" &&
                    Array.isArray(folder.messages) &&
                    folder.messages.every(isValidFormattedMessage)
            )
        ) {
            return false;
        }
    }

    return true;
}

export function isValidMessageContent(data: unknown): data is MessageContent {
    if (!isPlainObject(data)) return false;
    return (
        (typeof data.id === "number" || typeof data.id === "string") &&
        typeof data.content === "string"
    );
}
