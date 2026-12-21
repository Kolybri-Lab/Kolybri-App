import { Clipboard } from "react-native";

/**
 * Convertit un contenu HTML en texte brut lisible en préservant les sauts de ligne.
 */
export function htmlToPlainText(html: string | null | undefined): string {
    if (!html) return "";

    return html
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, "\n")
        .replace(/<[^>]*>/g, "")
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/gi, "&")
        .replace(/&quot;/gi, '"')
        .replace(/&#39;/gi, "'")
        .replace(/&apos;/gi, "'")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&[a-z0-9#]+;/gi, "")
        .replace(/[^\S\n]+/g, " ")
        .replace(/\n /g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

export function copyToClipboard(text: string): void {
    Clipboard.setString(text);
}
