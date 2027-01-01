export function isPlainObject(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
