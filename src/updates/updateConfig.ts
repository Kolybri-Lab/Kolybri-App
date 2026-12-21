export type UpdateKind = "silent" | "classic";

export interface AvailableUpdateInfo {
    id: string;
    type: UpdateKind;
    version: string | null;
    createdAt: string | null;
}

export interface ChangelogChange {
    type?: string;
    text?: string;
}

export interface ChangelogRelease {
    version: string;
    title?: string;
    date?: string;
    changes?: ChangelogChange[];
}

export const AUTO_CHECK_COOLDOWN_MS = 5 * 60 * 1000;
export const OFFICIAL_CHANGELOG_URL =
    "https://kolybri-lab.github.io/kolybri-announcements/changelog.json";

export function normalizeVersion(version?: string | null): string | null {
    if (typeof version !== "string") {
        return null;
    }
    const cleaned = version.trim().replace(/^v/i, "");
    return cleaned.length > 0 ? cleaned : null;
}

export function classifyUpdateKind(
    currentVersion?: string | null,
    remoteVersion?: string | null
): UpdateKind {
    const curr = normalizeVersion(currentVersion);
    const remote = normalizeVersion(remoteVersion);
    return curr !== null && remote !== null && curr === remote
        ? "silent"
        : "classic";
}

export function isPreviewChannel(channel?: string | null): boolean {
    return channel === "preview";
}

export function isProductionUpdatesChannel(
    isEnabled: boolean,
    channel?: string | null
): boolean {
    return Boolean(isEnabled && channel === "production");
}

export function extractUpdateInfo(
    manifest: Record<string, any> | undefined | null,
    currentVersion: string
): AvailableUpdateInfo | null {
    if (typeof manifest?.id !== "string" || manifest.id.length === 0) {
        return null;
    }

    const remoteVersion = normalizeVersion(
        manifest?.extra?.expoClient?.version
    );
    const type = classifyUpdateKind(currentVersion, remoteVersion);
    const createdAt =
        typeof manifest?.createdAt === "string" ? manifest.createdAt : null;

    return {
        id: manifest.id,
        type,
        version: remoteVersion,
        createdAt,
    };
}

export function shouldPromptClassicUpdate(
    update: AvailableUpdateInfo,
    deferredUpdateId: string | null
): boolean {
    return update.type === "classic" && deferredUpdateId !== update.id;
}

export function findReleaseInChangelog(
    payload: unknown,
    targetVersion: string | null
): ChangelogRelease | null {
    const normalizedTarget = normalizeVersion(targetVersion);
    if (!normalizedTarget) {
        return null;
    }

    const releases = Array.isArray(payload)
        ? payload
        : (payload as { changelog?: unknown } | null | undefined)?.changelog;

    if (!Array.isArray(releases)) {
        return null;
    }

    const match = releases.find(
        (entry) =>
            entry &&
            typeof entry === "object" &&
            normalizeVersion((entry as ChangelogRelease).version) ===
                normalizedTarget
    );

    return (match as ChangelogRelease | undefined) ?? null;
}
