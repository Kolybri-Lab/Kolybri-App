import { Directory, File, Paths } from "expo-file-system";

const DOCS_DIR = "kolybri-documents";

export function sanitizeFileName(fileName: string): string {
    const cleaned = fileName
        .replace(/[/\\]/g, "_")
        .replace(/\.{2,}/g, "_")
        .trim();
    return !cleaned || cleaned === "." ? "document" : cleaned;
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
