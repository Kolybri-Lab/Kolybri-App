import { describe, expect, it, jest } from "@jest/globals";

jest.mock("react-native-mmkv", () => ({
    createMMKV: jest.fn(() => ({
        getString: jest.fn(),
        set: jest.fn(),
        remove: jest.fn(),
        clearAll: jest.fn(),
        encrypt: jest.fn(),
        decrypt: jest.fn(),
    })),
    deleteMMKV: jest.fn(),
    existsMMKV: jest.fn(() => false),
}));

jest.mock("expo-secure-store", () => ({
    AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 1,
    getItem: jest.fn(() => null),
    setItem: jest.fn(),
    getItemAsync: jest.fn(async () => null),
    setItemAsync: jest.fn(async () => undefined),
    deleteItemAsync: jest.fn(async () => undefined),
}));

jest.mock("expo-crypto", () => ({
    getRandomBytes: jest.fn((count: number) => new Uint8Array(count)),
}));

import { CorruptedDataError } from "@/services/errorNormalizer";
import { resolveFeatureState } from "../featureState";
import {
    isValidResolvedMessaging,
    validateApiMessaging,
} from "@/features/messaging/validators";
import {
    isGradesEmpty,
    isValidResolvedGrades,
    validateApiGrades,
} from "@/features/grades/validators";
import {
    isHomeworksEmpty,
    isValidResolvedHomeworks,
    validateApiHomeworksOverview,
} from "@/features/homeworks/validators";
import {
    isTimetableEmpty,
    isValidResolvedWeeks,
    validateApiTimetable,
} from "@/features/timetable/validators";

describe("resolveFeatureState", () => {
    const validate = (d: unknown): d is { items: string[] } =>
        typeof d === "object" &&
        d !== null &&
        Array.isArray((d as { items?: unknown }).items);
    const isEmpty = (d: { items: string[] }) => d.items.length === 0;

    it("returns loading when booting or restoring without data", () => {
        const res = resolveFeatureState({
            feature: "test",
            data: undefined,
            isLoading: false,
            isBooting: true,
            isError: false,
            validate,
            isEmpty,
        });
        expect(res.status).toBe("loading");
    });

    it("returns ready and preserves data while refreshing", () => {
        const res = resolveFeatureState({
            feature: "test",
            data: { items: ["a"] },
            isLoading: false,
            isFetching: true,
            isRefetching: true,
            isError: true,
            error: { isNetworkError: true },
            validate,
            isEmpty,
        });
        expect(res.status).toBe("ready");
        expect(res.isRefreshing).toBe(true);
        expect(res.data).toEqual({ items: ["a"] });
        expect(res.errorKind).toBeNull();
    });

    it("returns empty for valid empty data (never error)", () => {
        const res = resolveFeatureState({
            feature: "test",
            data: { items: [] },
            isLoading: false,
            isError: false,
            validate,
            isEmpty,
        });
        expect(res.status).toBe("empty");
        expect(res.errorKind).toBeNull();
    });

    it("returns error with errorKind=corrupted when cached/resolved data fails validation", () => {
        const res = resolveFeatureState({
            feature: "test",
            data: { items: "not-an-array" } as unknown as { items: string[] },
            isLoading: false,
            isError: false,
            validate,
            isEmpty,
        });
        expect(res.status).toBe("error");
        expect(res.errorKind).toBe("corrupted");
        expect(res.data).toBeNull();
    });

    it("returns error with errorKind=network when paused offline without data", () => {
        const res = resolveFeatureState({
            feature: "test",
            data: undefined,
            isLoading: false,
            isPending: true,
            isPaused: true,
            isError: false,
            validate,
            isEmpty,
        });
        expect(res.status).toBe("error");
        expect(res.errorKind).toBe("network");
    });

    it("returns error with errorKind=corrupted when query fails with CorruptedDataError", () => {
        const res = resolveFeatureState({
            feature: "test",
            data: undefined,
            isLoading: false,
            isError: true,
            error: new CorruptedDataError("bad_payload", { feature: "test" }),
            validate,
            isEmpty,
        });
        expect(res.status).toBe("error");
        expect(res.errorKind).toBe("corrupted");
    });
});

describe("feature validators", () => {
    it("validates messaging including custom folder keys and rejects malformed messages", () => {
        expect(() =>
            validateApiMessaging({
                messages: {
                    received: [{ id: 1, date: "2026-10-01 10:00" }],
                    customFolder: [{ id: 2, date: "2026-10-02 11:00" }],
                },
                classeurs: [{ id: 10, libelle: "Important" }],
            })
        ).not.toThrow();

        expect(() =>
            validateApiMessaging({
                messages: {
                    customFolder: [{ id: "bad-id", date: "2026-10-02" }],
                },
            })
        ).toThrow(CorruptedDataError);

        expect(
            isValidResolvedMessaging({
                received: [],
                sent: [],
                draft: [],
                archived: [],
                folders: [],
            })
        ).toBe(true);
    });

    it("validates grades including synthetic Matières group and unopened periods", () => {
        expect(() =>
            validateApiGrades({
                periodes: [
                    {
                        annuel: false,
                        codePeriode: "A003",
                        periode: "Trimestre 3",
                        ensembleMatieres: {},
                    },
                ],
                notes: [],
            })
        ).not.toThrow();
        expect(() => validateApiGrades({ periodes: "oops" })).toThrow(
            CorruptedDataError
        );
        expect(
            isValidResolvedGrades({
                lastGrades: [],
                A001: {
                    periodName: "Trimestre 1",
                    groups: [
                        {
                            libelle: "Matières",
                            isDisciplineGroup: true,
                            disciplines: [{ grades: [] }],
                        },
                    ],
                },
            })
        ).toBe(true);
        expect(isGradesEmpty({ lastGrades: [] } as any)).toBe(true);
    });

    it("validates homeworks overview and detects empty vs corrupted", () => {
        expect(() => validateApiHomeworksOverview({})).not.toThrow();
        expect(() => validateApiHomeworksOverview({ "not-a-date": [] })).toThrow(
            CorruptedDataError
        );
        expect(isValidResolvedHomeworks({ formatedDates: {} })).toBe(true);
        expect(isHomeworksEmpty({ formatedDates: {} } as any)).toBe(true);
    });

    it("validates timetable entries and detects empty 3-week range", () => {
        expect(() => validateApiTimetable([])).not.toThrow();
        expect(() =>
            validateApiTimetable([{ start_date: "invalid", end_date: "invalid" }])
        ).toThrow(CorruptedDataError);

        const emptyWeek = [
            {
                from: { date: "2026-10-12", time: "00:00" },
                to: { date: "2026-10-18", time: "23:59" },
                days: [
                    {
                        date: "2026-10-12",
                        fullDate: "Lundi 12 octobre",
                        infos: null,
                        courses: [],
                        breaks: [],
                    },
                ],
            },
        ];
        expect(isValidResolvedWeeks(emptyWeek)).toBe(true);
        expect(isTimetableEmpty(emptyWeek as any)).toBe(true);
    });
});
