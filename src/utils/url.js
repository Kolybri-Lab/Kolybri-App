import { navigateFromUrl } from "@/router/rootNavigation";
import { Linking } from "react-native";

const ALLOWED_EXTERNAL_PROTOCOLS = new Set(["https:", "mailto:"]);

export const isInternalUrl = (href) => {
    if (typeof href !== "string" || !href) return false;
    return (
        href.startsWith("kolybri://") ||
        href.startsWith("kolybri-dev://") ||
        href.startsWith("kolybri-preview://") ||
        href.startsWith("app://")
    );
};

export const isAllowedExternalUrl = (href) => {
    if (typeof href !== "string") return false;
    const trimmed = href.trim();
    if (!trimmed) return false;
    try {
        const parsed = new URL(trimmed);
        return ALLOWED_EXTERNAL_PROTOCOLS.has(parsed.protocol.toLowerCase());
    } catch {
        return false;
    }
};

export const openExternalUrl = (href) => {
    if (!isAllowedExternalUrl(href)) return false;

    Linking.openURL(href.trim()).catch((err) =>
        console.error("Erreur lors de l'ouverture du lien :", err)
    );
    return true;
};

export const openUrl = (href) => {
    if (typeof href !== "string" || !href) return;

    if (isInternalUrl(href)) {
        navigateFromUrl(href);
        return;
    }

    openExternalUrl(href);
};
