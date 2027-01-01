import { Directory, File, Paths } from "expo-file-system";

const DOCS_DIR = "kolybri-documents";
const MAX_FILE_NAME_LENGTH = 120;
// eslint-disable-next-line no-control-regex
const CONTROL_AND_BIDI_REGEX = /[\x00-\x1f\x7f\u200e\u200f\u202a-\u202e]/g;

export function sanitizeFileName(fileName: string): string {
    const cleaned = fileName
        .replace(CONTROL_AND_BIDI_REGEX, "")
        .replace(/[/\\]/g, "_")
        .replace(/\.{2,}/g, "_")
        .trim();
    if (!cleaned || cleaned === ".") return "document";
    if (cleaned.length <= MAX_FILE_NAME_LENGTH) return cleaned;

    const lastDot = cleaned.lastIndexOf(".");
    if (lastDot > 0 && cleaned.length - lastDot <= 16) {
        const ext = cleaned.slice(lastDot);
        const base = cleaned.slice(0, MAX_FILE_NAME_LENGTH - ext.length);
        return `${base}${ext}`;
    }
    return cleaned.slice(0, MAX_FILE_NAME_LENGTH);
}

export function getDocumentCacheFile(fileName: string): File {
    const dir = new Directory(Paths.cache, DOCS_DIR);
    if (!dir.exists) dir.create({ idempotent: true, intermediates: true });
    return new File(dir, sanitizeFileName(fileName));
}

export function clearDocumentCache(): void {
    try {
        const dir = new Directory(Paths.cache, DOCS_DIR);
        if (dir.exists) dir.delete();
    } catch {
        // Ignore
    }
}

export function clearProfilePhotoCache(userId?: number | string | null): void {
    try {
        if (userId != null) {
            const file = new File(Paths.cache, `user_${userId}.jpg`);
            if (file.exists) file.delete();
            return;
        }
        for (const entry of Paths.cache.list()) {
            if (entry instanceof File && /^user_.*\.jpg$/.test(entry.name)) {
                entry.delete();
            }
        }
    } catch {
        // Ignore
    }
}
