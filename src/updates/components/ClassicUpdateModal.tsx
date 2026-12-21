import { MascotPopupCard } from "@/components/modal/SystemAnnouncementPopup";
import { UpdateMascot } from "@/components/svg";
import { useQuery } from "@tanstack/react-query";
import {
    OFFICIAL_CHANGELOG_URL,
    findReleaseInChangelog,
    type ChangelogRelease,
} from "../updateConfig";
import { useUpdateStore } from "../useUpdateStore";

const CHANGELOG_STALE_TIME_MS = 1000 * 60 * 5;

async function fetchChangelogRelease(
    targetVersion: string | null
): Promise<ChangelogRelease | null> {
    const res = await fetch(`${OFFICIAL_CHANGELOG_URL}?t=${Date.now()}`, {
        headers: {
            "Cache-Control": "no-cache",
            Pragma: "no-cache",
        },
    });
    if (!res.ok) return null;
    const text = await res.text();
    if (!text.trim()) return null;
    const json: unknown = JSON.parse(text);
    return findReleaseInChangelog(json, targetVersion);
}

export function ClassicUpdateCard() {
    const isModalVisible = useUpdateStore((s) => s.isModalVisible);
    const availableUpdate = useUpdateStore((s) => s.availableUpdate);
    const simulatedRelease = useUpdateStore((s) => s.simulatedRelease);
    const status = useUpdateStore((s) => s.status);
    const errorMessage = useUpdateStore((s) => s.errorMessage);
    const restartToApplyUpdate = useUpdateStore((s) => s.restartToApplyUpdate);
    const deferUpdate = useUpdateStore((s) => s.deferUpdate);

    const targetVersion = availableUpdate?.version ?? null;

    const { data: fetchedRelease } = useQuery({
        queryKey: ["ota-update-changelog", targetVersion],
        enabled: Boolean(isModalVisible && targetVersion && !simulatedRelease),
        staleTime: CHANGELOG_STALE_TIME_MS,
        retry: false,
        queryFn: () => fetchChangelogRelease(targetVersion),
    });

    if (!availableUpdate) {
        return null;
    }

    const release = simulatedRelease ?? fetchedRelease;
    const showError = status === "error" && Boolean(errorMessage);

    return (
        <MascotPopupCard
            mascot={<UpdateMascot size={280} />}
            title="Mise à jour prête"
            badge={
                availableUpdate.version
                    ? `v${availableUpdate.version}`
                    : undefined
            }
            subtitle={release?.title}
            changes={release?.changes}
            description="Une nouvelle version de Kolybri a été téléchargée. Redémarre maintenant pour l'appliquer, sinon elle le sera au prochain lancement."
            errorMessage={showError ? errorMessage : null}
            primaryLabel="Redémarrer maintenant"
            onPrimaryPress={restartToApplyUpdate}
            secondaryLabel="Plus tard"
            onSecondaryPress={deferUpdate}
        />
    );
}
