import { generateSubjectColor } from "@/themes/color";
import {
    createMMKVStorage,
    isPlainObject,
    type StorageStatus,
} from "@/utils/mmkvStorage";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { OfficialSubject, SubjectColor } from "../types";
import { useThemeStore } from "./useThemeStore";

const { storage: mmkvStorage, consumeCorruptedFlag } =
    createMMKVStorage("subject-store");

function isValidOfficialSubject(value: unknown): value is OfficialSubject {
    if (!isPlainObject(value)) return false;
    return (
        typeof value.code === "string" &&
        typeof value.name === "string" &&
        typeof value.index === "number" &&
        isPlainObject(value.color) &&
        typeof value.color.light === "string" &&
        typeof value.color.dark === "string"
    );
}

const GOLDEN = 137.508;

export const getDefaultSubjectHue = (index: number): number =>
    Math.round((index * GOLDEN) % 360);

const pickVariant = (pair: SubjectColor, isDark: boolean): string =>
    isDark ? pair.dark : pair.light;

export interface RegisterSubjectInput {
    code: string;
    name: string;
    teachers: string[];
}

interface SubjectStoreState {
    subjects: Record<string, OfficialSubject>;
    nextIndex: number;
    officialVersion: number;
    storageStatus: StorageStatus;
    // Warning: Updates store state, do not call inside render methods!
    registerSubject: (input: RegisterSubjectInput) => string;
    getSubject: (code?: string) => OfficialSubject | undefined;
    getAllSubjects: () => OfficialSubject[];
    getSubjectColor: (code?: string) => string;
    resolveColorForTheme: (color: string | undefined, isDark: boolean) => string;
    setSubjectColor: (code: string, hue: number) => void;
    resetSubjectColors: () => void;
    reset: () => void;
}

export const useSubjectStore = create<SubjectStoreState>()(
    persist(
        (set, get) => ({
            subjects: {},
            nextIndex: 0,
            officialVersion: 0,
            storageStatus: "ok",

            registerSubject: ({ code, name, teachers }): string => {
                const key = code?.trim();
                if (!key) return get().getSubjectColor(code);

                const { subjects, nextIndex, officialVersion } = get();
                const isDark = useThemeStore.getState().getTheme().isDark;
                const existing = subjects[key];

                if (existing) {
                    const cleanName = name?.trim() || existing.name;
                    const teachersChanged =
                        teachers.length !== existing.teachers.length ||
                        teachers.some((t, i) => t !== existing.teachers[i]);

                    if (cleanName !== existing.name || teachersChanged) {
                        set({
                            subjects: {
                                ...subjects,
                                [key]: {
                                    ...existing,
                                    name: cleanName,
                                    teachers,
                                },
                            },
                        });
                    }
                    return pickVariant(existing.color, isDark);
                }

                const newIndex = nextIndex;
                const color = generateSubjectColor((newIndex * GOLDEN) % 360);
                set({
                    subjects: {
                        ...subjects,
                        [key]: {
                            code: key,
                            name: name?.trim() || key,
                            teachers,
                            index: newIndex,
                            color,
                        },
                    },
                    nextIndex: newIndex + 1,
                    officialVersion: officialVersion + 1,
                });

                return pickVariant(color, isDark);
            },

            getSubject: (code) => {
                const key = code?.trim();
                return key ? get().subjects[key] : undefined;
            },

            getAllSubjects: () =>
                Object.values(get().subjects).sort((a, b) => a.index - b.index),

            getSubjectColor: (code): string => {
                const { subjects } = get();
                const theme = useThemeStore.getState().getTheme();

                if (Object.keys(subjects).length === 0) {
                    return theme.colors.brand.primary;
                }

                const key = code?.trim();
                const existing = key ? subjects[key] : undefined;
                if (!existing) {
                    return theme.colors.text.secondary;
                }

                return pickVariant(existing.color, theme.isDark);
            },

            resolveColorForTheme: (color, isDark): string => {
                if (!color) return "";
                for (const subject of Object.values(get().subjects)) {
                    if (
                        subject.color.light === color ||
                        subject.color.dark === color
                    ) {
                        return pickVariant(subject.color, isDark);
                    }
                }
                return color;
            },

            setSubjectColor: (code, hue) =>
                set((state) => {
                    const key = code?.trim();
                    const existing = key ? state.subjects[key] : undefined;
                    if (!key || !existing || !Number.isFinite(hue)) return state;
                    const color = generateSubjectColor(hue);
                    return {
                        subjects: {
                            ...state.subjects,
                            [key]: { ...existing, color },
                        },
                        officialVersion: state.officialVersion + 1,
                    };
                }),

            resetSubjectColors: () =>
                set((state) => {
                    const nextSubjects: Record<string, OfficialSubject> = {};
                    for (const [key, subject] of Object.entries(
                        state.subjects
                    )) {
                        nextSubjects[key] = {
                            ...subject,
                            color: generateSubjectColor(
                                getDefaultSubjectHue(subject.index)
                            ),
                        };
                    }
                    return {
                        subjects: nextSubjects,
                        officialVersion: state.officialVersion + 1,
                    };
                }),

            reset: () => set({ subjects: {}, nextIndex: 0 }),
        }),
        {
            name: "subject-store",
            version: 1,
            storage: mmkvStorage,
            migrate: (persistedState) => persistedState as SubjectStoreState,
            partialize: (state) => ({
                subjects: state.subjects,
                nextIndex: state.nextIndex,
            }),
            merge: (persistedState: unknown, currentState) => {
                const rawJsonCorrupted = consumeCorruptedFlag();
                if (!isPlainObject(persistedState)) {
                    return {
                        ...currentState,
                        storageStatus:
                            rawJsonCorrupted || persistedState != null
                                ? "corrupted"
                                : "ok",
                    };
                }

                let status: StorageStatus = "ok";
                const subjects: Record<string, OfficialSubject> = {};

                if (isPlainObject(persistedState.subjects)) {
                    for (const [key, value] of Object.entries(
                        persistedState.subjects
                    )) {
                        if (isValidOfficialSubject(value)) {
                            subjects[key] = value;
                        } else {
                            status = "recovered";
                        }
                    }
                } else if (persistedState.subjects !== undefined) {
                    status = "recovered";
                }

                const nextIndex =
                    typeof persistedState.nextIndex === "number" &&
                    persistedState.nextIndex >= 0
                        ? persistedState.nextIndex
                        : Object.keys(subjects).length;

                return {
                    ...currentState,
                    subjects,
                    nextIndex,
                    storageStatus: status,
                };
            },
        }
    )
);
