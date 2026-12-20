import * as Updates from "expo-updates";
import { useEffect, useRef } from "react";
import { Alert, AppState } from "react-native";
import {
    isPreviewChannel,
    isProductionUpdatesChannel,
} from "../updateConfig";
import { useUpdateStore } from "../useUpdateStore";

function PreviewUpdateNotifier() {
    const { isUpdatePending } = Updates.useUpdates();

    useEffect(() => {
        if (isUpdatePending) {
            Alert.alert(
                "Mise à jour disponible",
                "Une nouvelle version de l'app a été téléchargée. Redémarrer maintenant pour l'appliquer ?",
                [
                    { text: "Plus tard", style: "cancel" },
                    { text: "Redémarrer", onPress: () => Updates.reloadAsync() },
                ]
            );
        }
    }, [isUpdatePending]);

    return null;
}

function ProductionUpdateManager() {
    const checkForProdUpdate = useUpdateStore((s) => s.checkForProdUpdate);
    const registerDownloadedUpdate = useUpdateStore(
        (s) => s.registerDownloadedUpdate
    );
    const {
        isStartupProcedureRunning,
        isChecking,
        isDownloading,
        isUpdatePending,
        downloadedUpdate,
    } = Updates.useUpdates();

    const appStateRef = useRef(AppState.currentState);
    const isBusyRef = useRef(false);
    isBusyRef.current =
        isStartupProcedureRunning ||
        isChecking ||
        isDownloading ||
        isUpdatePending;

    // Synchronise les MAJ déjà téléchargées par ON_LOAD natif (zéro double fetch)
    useEffect(() => {
        if (!isUpdatePending || !downloadedUpdate) {
            return;
        }
        if (downloadedUpdate.type === Updates.UpdateInfoType.ROLLBACK) {
            registerDownloadedUpdate(undefined, true);
            return;
        }
        registerDownloadedUpdate(downloadedUpdate.manifest, false);
    }, [isUpdatePending, downloadedUpdate, registerDownloadedUpdate]);

    // Vérifie au retour en premier plan (ou au montage si ON_LOAD n'est pas actif)
    useEffect(() => {
        if (!isBusyRef.current) {
            checkForProdUpdate({ manual: false });
        }

        const subscription = AppState.addEventListener(
            "change",
            (nextAppState) => {
                const prev = appStateRef.current;
                appStateRef.current = nextAppState;
                if (
                    (prev === "background" || prev === "inactive") &&
                    nextAppState === "active" &&
                    !isBusyRef.current
                ) {
                    checkForProdUpdate({ manual: false });
                }
            }
        );

        return () => subscription.remove();
    }, [checkForProdUpdate]);

    return null;
}

export function UpdateNotifier() {
    const showPreview =
        Updates.isEnabled && isPreviewChannel(Updates.channel);
    const showProd = isProductionUpdatesChannel(
        Updates.isEnabled,
        Updates.channel
    );

    if (showPreview) {
        return <PreviewUpdateNotifier />;
    }

    if (showProd) {
        return <ProductionUpdateManager />;
    }

    return null;
}
