import type { SimulatedGrade } from "@/features/grades";
import type { Homework } from "@/features/homeworks";
import {
    createMMKVStorage,
    ISO_DATE_REGEX,
    isPlainObject,
    type StorageStatus,
} from "@/utils/mmkvStorage";
import { create } from "zustand";
import { persist } from "zustand/middleware";

const { storage: mmkvStorage, consumeCorruptedFlag } =
    createMMKVStorage("custom-data-store");

function isValidCustomHomework(item: unknown): item is Homework {
    if (!isPlainObject(item)) return false;
    return (
        typeof item.id === "number" &&
        typeof item.date === "string" &&
        ISO_DATE_REGEX.test(item.date) &&
        isPlainObject(item.discipline) &&
        typeof item.discipline.name === "string" &&
        (item.isDone === "done" || item.isDone === "todo") &&
        isPlainObject(item.homeworksContent)
    );
}

function isValidSimulatedGrade(item: unknown): item is SimulatedGrade {
    if (!isPlainObject(item)) return false;
    return (
        typeof item.id === "string" &&
        item.id.length > 0 &&
        typeof item.disciplineCode === "string" &&
        item.disciplineCode.length > 0 &&
        typeof item.periodCode === "string" &&
        item.periodCode.length > 0 &&
        typeof item.grade === "number" &&
        Number.isFinite(item.grade) &&
        typeof item.outOf === "number" &&
        Number.isFinite(item.outOf) &&
        item.outOf > 0 &&
        typeof item.coef === "number" &&
        Number.isFinite(item.coef) &&
        (item.subDisciplineCode === undefined ||
            typeof item.subDisciplineCode === "string") &&
        (item.classAverage === undefined ||
            (typeof item.classAverage === "number" &&
                Number.isFinite(item.classAverage)))
    );
}

interface CustomDataState {
    customHomeworks: Homework[];
    simulatedGrades: SimulatedGrade[];
    storageStatus: StorageStatus;

    addCustomHomework: (homework: Homework) => void;
    updateCustomHomework: (id: number, updates: Partial<Homework>) => void;
    toggleCustomHomeworkDone: (id: number) => void;
    removeCustomHomework: (id: number) => void;
    pruneExpiredHomeworks: (minDate: string) => void;
    clearCustomHomeworks: () => void;

    addSimulatedGrade: (grade: SimulatedGrade) => void;
    removeSimulatedGrade: (id: string) => void;
    clearSimulatedGrades: (disciplineCode?: string) => void;

    reset: () => void;
}

export const useCustomDataStore = create<CustomDataState>()(
    persist(
        (set, get) => ({
            customHomeworks: [] as Homework[],
            simulatedGrades: [] as SimulatedGrade[],
            storageStatus: "ok",

            addCustomHomework: (homework) =>
                set((state) => ({
                    customHomeworks: [...state.customHomeworks, homework],
                })),

            updateCustomHomework: (id, updates) =>
                set((state) => ({
                    customHomeworks: state.customHomeworks.map((hw) =>
                        hw.id === id ? { ...hw, ...updates } : hw
                    ),
                })),

            toggleCustomHomeworkDone: (id) =>
                set((state) => ({
                    customHomeworks: state.customHomeworks.map((hw) =>
                        hw.id === id
                            ? {
                                  ...hw,
                                  isDone: hw.isDone === "done" ? "todo" : "done",
                              }
                            : hw
                    ),
                })),

            removeCustomHomework: (id) =>
                set((state) => ({
                    customHomeworks: state.customHomeworks.filter(
                        (hw) => hw.id !== id
                    ),
                })),

            pruneExpiredHomeworks: (minDate) => {
                const current = get().customHomeworks;
                const filtered = current.filter(
                    (hw) => !hw.date || hw.date >= minDate
                );
                if (filtered.length !== current.length) {
                    set({ customHomeworks: filtered });
                }
            },

            clearCustomHomeworks: () =>
                set({
                    customHomeworks: [],
                }),

            addSimulatedGrade: (grade) =>
                set((state) => ({
                    simulatedGrades: [...state.simulatedGrades, grade],
                })),

            removeSimulatedGrade: (id) =>
                set((state) => ({
                    simulatedGrades: state.simulatedGrades.filter(
                        (g) => g.id !== id
                    ),
                })),

            clearSimulatedGrades: (disciplineCode) =>
                set((state) => ({
                    simulatedGrades: disciplineCode
                        ? state.simulatedGrades.filter(
                              (g) => g.disciplineCode !== disciplineCode
                          )
                        : [],
                })),

            reset: () =>
                set({
                    customHomeworks: [],
                    simulatedGrades: [],
                    storageStatus: "ok",
                }),
        }),
        {
            name: "custom-data-store",
            version: 1,
            storage: mmkvStorage,
            migrate: (persistedState) => persistedState as CustomDataState,
            partialize: (state) => ({
                customHomeworks: state?.customHomeworks,
                simulatedGrades: state?.simulatedGrades,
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

                const rawHomeworks = persistedState.customHomeworks;
                let customHomeworks: Homework[] = [];
                if (Array.isArray(rawHomeworks)) {
                    customHomeworks = rawHomeworks.filter(isValidCustomHomework);
                    if (customHomeworks.length !== rawHomeworks.length) {
                        status = "recovered";
                    }
                } else if (rawHomeworks !== undefined) {
                    status = "recovered";
                }

                const rawGrades = persistedState.simulatedGrades;
                let simulatedGrades: SimulatedGrade[] = [];
                if (Array.isArray(rawGrades)) {
                    simulatedGrades = rawGrades.filter(isValidSimulatedGrade);
                    if (simulatedGrades.length !== rawGrades.length) {
                        status = "recovered";
                    }
                } else if (rawGrades !== undefined) {
                    status = "recovered";
                }

                return {
                    ...currentState,
                    customHomeworks,
                    simulatedGrades,
                    storageStatus: status,
                };
            },
        }
    )
);

