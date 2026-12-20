import * as Updates from "expo-updates";
import { create } from "zustand";
import packageJson from "../../package.json";
import {
    AUTO_CHECK_COOLDOWN_MS,
    AvailableUpdateInfo,
    ChangelogRelease,
    extractUpdateInfo,
    isProductionUpdatesChannel,
    shouldPromptClassicUpdate,
} from "./updateConfig";

export type UpdateStatus =
    | "idle"
    | "checking"
    | "downloading"
    | "ready"
    | "silent-ready"
    | "up-to-date"
    | "error";

export interface SimulatedUpdateOptions {
    version?: string | null;
    status?: UpdateStatus;
    errorMessage?: string | null;
    release?: ChangelogRelease | null;
    showModal?: boolean;
}

export interface UpdateStoreState {
    status: UpdateStatus;
    availableUpdate: AvailableUpdateInfo | null;
    isModalVisible: boolean;
    deferredUpdateId: string | null;
    errorMessage: string | null;
    lastCheckedAt: number | null;
    isSimulated: boolean;
    simulatedRelease: ChangelogRelease | null;
    checkForProdUpdate: (options?: { manual?: boolean }) => Promise<void>;
    registerDownloadedUpdate: (
        manifest: Record<string, any> | undefined,
        isRollback?: boolean
    ) => void;
    restartToApplyUpdate: () => Promise<void>;
    deferUpdate: () => void;
    openUpdateModal: () => void;
    setSimulatedUpdate: (options?: SimulatedUpdateOptions) => void;
    markUpToDate: () => void;
    resetUpdateState: () => void;
}

export const useUpdateStore = create<UpdateStoreState>()((set, get) => ({
    status: "idle",
    availableUpdate: null,
    isModalVisible: false,
    deferredUpdateId: null,
    errorMessage: null,
    lastCheckedAt: null,
    isSimulated: false,
    simulatedRelease: null,

    checkForProdUpdate: async (options) => {
        const manual = Boolean(options?.manual);
        if (!isProductionUpdatesChannel(Updates.isEnabled, Updates.channel)) {
            return;
        }

        const { status, lastCheckedAt } = get();
        if (status === "checking" || status === "downloading") {
            return;
        }

        // Ne pas écraser ni retélécharger un correctif/MAJ déjà téléchargé
        if (!manual && (status === "silent-ready" || status === "ready")) {
            const { availableUpdate, deferredUpdateId } = get();
            if (
                status === "ready" &&
                availableUpdate &&
                shouldPromptClassicUpdate(availableUpdate, deferredUpdateId)
            ) {
                set({ isModalVisible: true });
            }
            return;
        }

        if (
            !manual &&
            lastCheckedAt !== null &&
            Date.now() - lastCheckedAt < AUTO_CHECK_COOLDOWN_MS
        ) {
            return;
        }

        set({
            status: "checking",
            errorMessage: null,
            isSimulated: false,
            simulatedRelease: null,
        });

        try {
            const result = await Updates.checkForUpdateAsync();
            const now = Date.now();

            if (result.isRollBackToEmbedded) {
                set({ status: "downloading" });
                await Updates.fetchUpdateAsync();
                set({
                    status: "silent-ready",
                    availableUpdate: null,
                    isModalVisible: false,
                    lastCheckedAt: now,
                });
                return;
            }

            if (!result.isAvailable) {
                set({
                    availableUpdate: null,
                    isModalVisible: false,
                    status: manual ? "up-to-date" : "idle",
                    lastCheckedAt: now,
                });
                return;
            }

            const info = extractUpdateInfo(
                result.manifest as Record<string, any> | undefined,
                packageJson.version
            );
            if (!info) {
                set({
                    availableUpdate: null,
                    isModalVisible: false,
                    status: manual ? "up-to-date" : "idle",
                    lastCheckedAt: now,
                });
                return;
            }

            // Toutes les MAJ sont téléchargées automatiquement (obligatoires)
            set({
                status: "downloading",
                errorMessage: null,
            });
            await Updates.fetchUpdateAsync();

            if (info.type === "silent") {
                set({
                    status: "silent-ready",
                    availableUpdate: null,
                    isModalVisible: false,
                    lastCheckedAt: now,
                });
                return;
            }

            const shouldShow =
                manual ||
                shouldPromptClassicUpdate(info, get().deferredUpdateId);

            set({
                availableUpdate: info,
                status: "ready",
                isModalVisible: shouldShow,
                lastCheckedAt: now,
            });
        } catch (err) {
            console.warn("[Updates] Failed to check/fetch update:", err);
            if (manual) {
                set({
                    status: "error",
                    errorMessage:
                        "Impossible de vérifier ou télécharger la mise à jour. Vérifiez votre connexion.",
                });
            } else {
                const { availableUpdate } = get();
                set({
                    status: availableUpdate ? "ready" : "idle",
                });
            }
        }
    },

    registerDownloadedUpdate: (manifest, isRollback = false) => {
        const now = Date.now();
        if (isRollback) {
            set({
                status: "silent-ready",
                availableUpdate: null,
                isModalVisible: false,
                lastCheckedAt: now,
            });
            return;
        }

        const info = extractUpdateInfo(manifest, packageJson.version);
        if (!info) {
            return;
        }

        if (info.type === "silent") {
            set({
                status: "silent-ready",
                availableUpdate: null,
                isModalVisible: false,
                lastCheckedAt: now,
            });
            return;
        }

        const { availableUpdate, deferredUpdateId } = get();
        if (availableUpdate?.id === info.id) {
            return;
        }

        set({
            availableUpdate: info,
            status: "ready",
            isModalVisible: shouldPromptClassicUpdate(info, deferredUpdateId),
            lastCheckedAt: now,
            isSimulated: false,
            simulatedRelease: null,
        });
    },

    restartToApplyUpdate: async () => {
        if (get().isSimulated) {
            set({
                status: "idle",
                isModalVisible: false,
                availableUpdate: null,
                isSimulated: false,
                simulatedRelease: null,
                errorMessage: null,
            });
            return;
        }

        try {
            await Updates.reloadAsync();
        } catch (err) {
            console.warn("[Updates] Failed to reload update:", err);
            set({
                status: "error",
                errorMessage:
                    "Impossible de redémarrer l'application. Relancez-la manuellement pour appliquer la mise à jour.",
            });
        }
    },

    deferUpdate: () => {
        set((state) => ({
            deferredUpdateId:
                state.availableUpdate?.id ?? state.deferredUpdateId,
            status: state.availableUpdate ? "ready" : state.status,
            isModalVisible: false,
            errorMessage: null,
        }));
    },

    openUpdateModal: () => {
        if (get().availableUpdate) {
            set({
                status: "ready",
                isModalVisible: true,
                errorMessage: null,
            });
        }
    },

    setSimulatedUpdate: (options = {}) => {
        if (options.status === "silent-ready") {
            set({
                isSimulated: true,
                status: "silent-ready",
                availableUpdate: null,
                simulatedRelease: null,
                isModalVisible: false,
                errorMessage: null,
            });
            return;
        }

        set({
            isSimulated: true,
            status: options.status ?? "ready",
            availableUpdate: {
                id: `sim-${Date.now()}`,
                type: "classic",
                version: options.version ?? null,
                createdAt: new Date().toISOString(),
            },
            simulatedRelease: options.release ?? null,
            isModalVisible: options.showModal ?? true,
            errorMessage: options.errorMessage ?? null,
        });
    },

    markUpToDate: () => {
        set({
            status: "up-to-date",
            availableUpdate: null,
            isModalVisible: false,
            errorMessage: null,
        });
    },

    resetUpdateState: () => {
        set({
            status: "idle",
            availableUpdate: null,
            isModalVisible: false,
            deferredUpdateId: null,
            errorMessage: null,
            lastCheckedAt: null,
            isSimulated: false,
            simulatedRelease: null,
        });
    },
}));
