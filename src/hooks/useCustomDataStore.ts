import type { SimulatedGrade } from "@/features/grades";
import type { Homework } from "@/features/homeworks";
import {
    createZustandStorage,
    getSecureStorage,
    ISO_DATE_REGEX,
    isPlainObject,
} from "@/storage";
import { create } from "zustand";
import { persist } from "zustand/middleware";

const mmkvStorage = createZustandStorage(getSecureStorage());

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
                if (!isPlainObject(persistedState)) {
                    return currentState;
                }

                const rawHomeworks = persistedState.customHomeworks;
                const customHomeworks = Array.isArray(rawHomeworks)
                    ? rawHomeworks.filter(isValidCustomHomework)
                    : [];

                const rawGrades = persistedState.simulatedGrades;
                const simulatedGrades = Array.isArray(rawGrades)
                    ? rawGrades.filter(isValidSimulatedGrade)
                    : [];

                return {
                    ...currentState,
                    customHomeworks,
                    simulatedGrades,
                };
            },
        }
    )
);
