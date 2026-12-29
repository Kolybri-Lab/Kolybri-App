import base64Handler from "@/utils/handleBase64";

const MONTHS_SHORT_FR = [
    "jan.",
    "fév.",
    "mars",
    "avr.",
    "mai",
    "juin",
    "juil.",
    "août",
    "sept.",
    "oct.",
    "nov.",
    "déc.",
];

const MONTHS_LONG_FR = [
    "janvier",
    "février",
    "mars",
    "avril",
    "mai",
    "juin",
    "juillet",
    "août",
    "septembre",
    "octobre",
    "novembre",
    "décembre",
];

const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})/;

// Pure helpers

export function cleanRawText(value: unknown): string {
    if (value == null) return "";
    return String(value)
        .replace(/\u00a0/g, " ")
        .trim();
}

export function round2(value: number): number {
    return Math.round(value * 100) / 100;
}

export function parseFrenchNumber(value: unknown): number | null {
    if (typeof value === "number") {
        return Number.isFinite(value) ? round2(value) : null;
    }
    const cleaned = cleanRawText(value).replace(",", ".");
    if (!cleaned) return null;
    if (!/^-?\d+(?:\.\d+)?$/.test(cleaned)) return null;
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? round2(parsed) : null;
}

export function formatGrade(
    value: number | null | undefined,
    decimals: number | "auto" = 2
): string {
    if (value == null || !Number.isFinite(value)) return "—";
    if (decimals === "auto") {
        return String(round2(value)).replace(".", ",");
    }
    return value.toFixed(decimals).replace(".", ",");
}

export function formatDelta(delta: number): string {
    const rounded = round2(delta);
    const abs = Math.abs(rounded).toFixed(2).replace(".", ",");
    if (rounded > 0) return `+${abs}`;
    if (rounded < 0) return `-${abs}`;
    return "0,00";
}

export function decodeBase64Safe(raw: unknown): string {
    const cleaned = cleanRawText(raw);
    if (!cleaned) return "";
    const noSpaces = cleaned.replace(/\s+/g, "");
    if (
        noSpaces.length >= 4 &&
        noSpaces.length % 4 === 0 &&
        BASE64_PATTERN.test(noSpaces)
    ) {
        const decoded = base64Handler.decode(noSpaces);
        if (
            typeof decoded === "string" &&
            decoded.trim().length > 0 &&
            !decoded.includes("\uFFFD")
        ) {
            return decoded
                .replace(/<[^>]+>/g, " ")
                .replace(/[ \t]+/g, " ")
                .trim();
        }
    }
    return cleaned
        .replace(/<[^>]+>/g, " ")
        .replace(/[ \t]+/g, " ")
        .trim();
}

export function splitTeachers(raw?: string): string[] {
    const cleaned = cleanRawText(raw);
    if (!cleaned) return [];
    return cleaned
        .split("¤")
        .map((part) => part.trim())
        .filter((part) => part.length > 0);
}

export function parseIsoDateSafe(iso?: string): Date | null {
    const cleaned = cleanRawText(iso);
    const match = ISO_DATE_PATTERN.exec(cleaned);
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (!year || month < 1 || month > 12 || day < 1 || day > 31) return null;
    const date = new Date(year, month - 1, day, 12, 0, 0);
    return Number.isNaN(date.getTime()) ? null : date;
}

export function formatShortDateFr(iso?: string): string {
    const date = parseIsoDateSafe(iso);
    if (!date) return "";
    return `${date.getDate()} ${MONTHS_SHORT_FR[date.getMonth()]}`;
}

export function formatLongDateFr(iso?: string): string {
    const date = parseIsoDateSafe(iso);
    if (!date) return "Date non communiquée";
    return `${date.getDate()} ${MONTHS_LONG_FR[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatMonthTitleFr(iso?: string): string {
    const date = parseIsoDateSafe(iso);
    if (!date) return "DATE INCONNUE";
    return `${MONTHS_LONG_FR[date.getMonth()].toUpperCase()} ${date.getFullYear()}`;
}

export function formatCouncilDateFr(
    dateConseil?: string | null,
    heureConseil?: string | null
): string | null {
    const date = parseIsoDateSafe(dateConseil ?? undefined);
    if (!date) return null;
    const base = `${date.getDate()} ${MONTHS_SHORT_FR[date.getMonth()]}`;
    const hour = cleanRawText(heureConseil).replace(":", "h");
    return hour ? `${base} · ${hour}` : base;
}

export function formatDateCalculFr(raw?: string | null): string | null {
    const cleaned = cleanRawText(raw);
    if (!cleaned) return null;
    const date = parseIsoDateSafe(cleaned);
    if (!date) return null;
    const base = `${date.getDate()} ${MONTHS_SHORT_FR[date.getMonth()]}`;
    const timeMatch = /(\d{2}):(\d{2})/.exec(cleaned);
    return timeMatch ? `${base} à ${timeMatch[1]}h${timeMatch[2]}` : base;
}

export function getTodayIso(): string {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

export function isDateInRange(
    dateIso: string,
    startIso: string,
    endIso: string
): boolean {
    if (!ISO_DATE_PATTERN.test(dateIso)) return false;
    const d = dateIso.slice(0, 10);
    const s = startIso.slice(0, 10);
    const e = endIso.slice(0, 10);
    if (s && d < s) return false;
    if (e && d > e) return false;
    return true;
}

export function getBasePeriodPrefix(code: string): string {
    const match = /^([A-Z]\d{3})/i.exec(code);
    return match ? match[1].toUpperCase() : code;
}

export function makeSubKey(parentCode: string, subCode: string): string {
    return `${parentCode}::${subCode}`;
}
