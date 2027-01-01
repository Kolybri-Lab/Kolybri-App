import { API } from "@/constants/api/api";
import { File, Paths } from "expo-file-system";

function isAllowedProfilePhotoUrl(rawUrl: string): boolean {
    try {
        const parsed = new URL(rawUrl);
        if (parsed.protocol !== "https:") return false;
        const hostname = parsed.hostname.toLowerCase();
        return (
            hostname === "ecoledirecte.com" || hostname.endsWith(".ecoledirecte.com")
        );
    } catch {
        return false;
    }
}

export async function cacheProfilePhoto(
    userId: number | string,
    remoteUrl: string,
    token: string
): Promise<string | null> {
    if (!remoteUrl) return null;

    const formattedUrl = remoteUrl.startsWith("//")
        ? `https:${remoteUrl}`
        : remoteUrl;

    if (!isAllowedProfilePhotoUrl(formattedUrl)) {
        return null;
    }

    const localFile = new File(Paths.cache, `user_${userId}.jpg`);

    try {
        if (localFile.exists) {
            if (localFile.size < 1000) {
                localFile.delete();
            } else {
                return localFile.uri;
            }
        }

        const downloadedFile = await File.downloadFileAsync(
            formattedUrl,
            localFile,
            {
                idempotent: true,
                headers: {
                    "X-Token": token,
                    Referer: "https://www.ecoledirecte.com/",
                    "User-Agent": API.USER_AGENT,
                },
            }
        );

        return downloadedFile.uri;
    } catch (error) {
        if (localFile.exists) {
            localFile.delete();
        }
        console.error("Cache Profile Photo Error:", error);
        return null;
    }
}
