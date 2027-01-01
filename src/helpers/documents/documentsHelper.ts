import { API } from "@/constants/api/api";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useUserStore } from "@/hooks/useUserStore";
import {
    forceRefreshTokenHeadless,
    getSessionEpoch,
    softLogoutExpiredSession,
} from "@/services/auth";
import { getDocumentCacheFile, sanitizeFileName } from "@/storage";
import { logger } from "@/utils/logger";
import { Directory } from "expo-file-system";
import * as IntentLauncher from "expo-intent-launcher";
import { fetch } from "expo/fetch";
import { Alert } from "react-native";
import {
    DocumentActionResult,
    DocumentFile,
    SetDownloadProgress,
} from "../../types/types";

const MIME_TYPES: Record<string, string> = {
    pdf: "application/pdf",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    doc: "application/msword",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    xls: "application/vnd.ms-excel",
    pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ppt: "application/vnd.ms-powerpoint",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    gif: "image/gif",
    txt: "text/plain",
    zip: "application/zip",
};

const getMimeType = (fileName: string): string => {
    const ext = fileName.slice(fileName.lastIndexOf(".") + 1).toLowerCase();
    return MIME_TYPES[ext] ?? "application/octet-stream";
};

class SilentAuthAbortError extends Error {
    constructor() {
        super("Session interrompue");
        this.name = "SilentAuthAbortError";
    }
}

const getFirstNonWhitespaceByte = (bytes: Uint8Array): number => {
    for (let i = 0; i < Math.min(bytes.length, 32); i++) {
        const b = bytes[i];
        if (b !== 0x20 && b !== 0x09 && b !== 0x0a && b !== 0x0d) return b;
    }
    return -1;
};

const fetchAndConvertToBase64 = async (
    fileId: string | number,
    fileType: string,
    userAccesToken: string,
    onProgress: (progress: number) => void,
    hasRetriedAuth = false
): Promise<string> => {
    const url = `https://api.ecoledirecte.com/v3/telechargement.awp?verbe=get&fichierId=${encodeURIComponent(String(fileId))}&leTypeDeFichier=${encodeURIComponent(fileType)}&v=${API.API_VERSION}`;
    const activeToken = useUserStore.getState().token || userAccesToken;
    logger.log(`[FETCH] POST ${url}`);
    const response = await fetch(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            "User-Agent": API.USER_AGENT,
            "X-Token": activeToken,
        },
        body: `data=${JSON.stringify({ forceDownload: 0 })}`,
    });

    if (!response.ok) throw new Error(`Erreur HTTP : ${response.status}`);

    onProgress(40);

    const arrayBuffer = await response.arrayBuffer();
    const uint8Array = new Uint8Array(arrayBuffer);

    const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
    const looksLikeJson =
        contentType.includes("application/json") ||
        getFirstNonWhitespaceByte(uint8Array) === 0x7b;

    if (looksLikeJson && uint8Array.byteLength < 8192) {
        let rawText = "";
        if (typeof TextDecoder !== "undefined") {
            rawText = new TextDecoder("utf-8").decode(uint8Array);
        } else {
            for (let i = 0; i < uint8Array.length; i++) {
                rawText += String.fromCharCode(uint8Array[i]);
            }
        }
        let jsonPayload: any = null;
        try {
            jsonPayload = JSON.parse(rawText);
        } catch {
            // Pas un JSON d'erreur ED : laisser passer le contenu binaire
        }
        const code = jsonPayload?.code;
        if (typeof code === "number" && code !== 200) {
            if (
                (code === 520 || code === 525) &&
                !hasRetriedAuth &&
                activeToken !== "guest_token" &&
                useAuthStore.getState().isAuthenticated
            ) {
                const epoch = getSessionEpoch();
                const refreshed = await forceRefreshTokenHeadless();
                if (
                    refreshed.status === "cancelled" ||
                    getSessionEpoch() !== epoch ||
                    !useAuthStore.getState().isAuthenticated
                ) {
                    throw new SilentAuthAbortError();
                }
                if (refreshed.status === "ok" && refreshed.token) {
                    return await fetchAndConvertToBase64(
                        fileId,
                        fileType,
                        refreshed.token,
                        onProgress,
                        true
                    );
                }
                if (
                    refreshed.status === "auth_required" ||
                    refreshed.status === "no_credentials"
                ) {
                    await softLogoutExpiredSession();
                    throw new SilentAuthAbortError();
                }
            }
            throw new Error(
                jsonPayload?.message || `Erreur téléchargement (code ${code})`
            );
        }
    }

    onProgress(60);

    let binary = "";
    const chunkSize = 8192;
    const total = uint8Array.length;

    for (let i = 0; i < total; i += chunkSize) {
        const chunk = uint8Array.subarray(i, i + chunkSize);
        binary += String.fromCharCode(...chunk);
        onProgress(60 + Math.round((i / total) * 30));
    }

    return btoa(binary);
};

export const openDocument = async (
    file: DocumentFile,
    userAccesToken: string,
    setDownloadProgress: SetDownloadProgress
): Promise<DocumentActionResult> => {
    const { fileName, fileType, fileId } = file;

    setDownloadProgress((prev) => ({ ...prev, [fileId]: 0 }));
    const tempFile = getDocumentCacheFile(fileName);

    try {
        if (tempFile.exists) tempFile.delete();

        setDownloadProgress((prev) => ({ ...prev, [fileId]: 10 }));

        const base64 = await fetchAndConvertToBase64(
            fileId,
            fileType,
            userAccesToken,
            (progress) =>
                setDownloadProgress((prev) => ({ ...prev, [fileId]: progress }))
        );

        setDownloadProgress((prev) => ({ ...prev, [fileId]: 95 }));

        tempFile.create({ overwrite: true });
        await tempFile.write(base64, { encoding: "base64" });

        setDownloadProgress((prev) => ({ ...prev, [fileId]: 100 }));

        const contentUri = tempFile.contentUri;
        const mimeType = getMimeType(fileName);

        setDownloadProgress((prev) => {
            const next = { ...prev };
            delete next[fileId];
            return next;
        });

        await IntentLauncher.startActivityAsync("android.intent.action.VIEW", {
            data: contentUri,
            flags: 1,
            type: mimeType,
        });
        return { sucess: true, message: "" };
    } catch (error) {
        setDownloadProgress((prev) => {
            const next = { ...prev };
            delete next[fileId];
            return next;
        });
        if (!(error instanceof SilentAuthAbortError)) {
            console.error("Erreur :", error);
            Alert.alert("Erreur", "Impossible de télécharger le fichier.");
        }
        return { sucess: false, message: error };
    }
};

export const downloadDocument = async (
    file: DocumentFile,
    userAccesToken: string,
    setDownloadProgress: SetDownloadProgress
): Promise<DocumentActionResult | undefined> => {
    const { fileName, fileType, fileId } = file;

    setDownloadProgress((prev) => ({ ...prev, [fileId]: 0 }));

    try {
        setDownloadProgress((prev) => ({ ...prev, [fileId]: 10 }));

        const base64 = await fetchAndConvertToBase64(
            fileId,
            fileType,
            userAccesToken,
            (progress) =>
                setDownloadProgress((prev) => ({ ...prev, [fileId]: progress }))
        );

        setDownloadProgress((prev) => ({ ...prev, [fileId]: 95 }));

        const directory = await Directory.pickDirectoryAsync(
            "content://com.android.externalstorage.documents/tree/primary%3ADownload"
        );

        const safeName = sanitizeFileName(fileName);
        const destFile = directory.createFile(safeName, getMimeType(safeName));
        await destFile.write(base64, { encoding: "base64" });

        setDownloadProgress((prev) => ({ ...prev, [fileId]: 100 }));

        setTimeout(() => {
            setDownloadProgress((prev) => {
                const next = { ...prev };
                delete next[fileId];
                return next;
            });
        }, 1000);

        return { sucess: true, message: "" };
    } catch (error) {
        setDownloadProgress((prev) => {
            const next = { ...prev };
            delete next[fileId];
            return next;
        });
        if (!(error instanceof SilentAuthAbortError)) {
            Alert.alert("Erreur", "Impossible de télécharger le fichier.");
        }
        return { sucess: false, message: error };
    }
};

export const assignUnit = (size: number): string => {
    const absNumber = Math.abs(size);
    if (absNumber >= 1000000) {
        return (size / 1000000).toFixed(2).replace(/\.?0+$/, "") + " Mo";
    } else if (absNumber >= 1000) {
        return (size / 1000).toFixed(2).replace(/\.?0+$/, "") + " ko";
    } else {
        return size.toString();
    }
};
