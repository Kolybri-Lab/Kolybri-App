import { File, Paths } from "expo-file-system";

export async function cacheProfilePhoto(
    userId: number,
    remoteUrl: string,
    token: string
): Promise<string | null> {
    if (!remoteUrl) return null;

    const formattedUrl = remoteUrl.startsWith("//")
        ? `https:${remoteUrl}`
        : remoteUrl;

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
                    "User-Agent":
                        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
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

