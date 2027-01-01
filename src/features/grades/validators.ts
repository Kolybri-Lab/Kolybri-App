import { CorruptedDataError } from "@/services/errorNormalizer";
import { isPlainObject } from "@/storage/validation";
import type { ApiGradesResponse, FormattedPeriod, ResolvedGrades } from "./types";

export function validateApiGrades(data: unknown): asserts data is ApiGradesResponse {
    if (!isPlainObject(data)) {
        throw new CorruptedDataError("grades_root_not_object", {
            feature: "grades",
        });
    }

    if (!Array.isArray(data.periodes)) {
        throw new CorruptedDataError("grades_periodes_not_array", {
            feature: "grades",
        });
    }

    if (!Array.isArray(data.notes)) {
        throw new CorruptedDataError("grades_notes_not_array", {
            feature: "grades",
        });
    }

    for (const period of data.periodes) {
        if (!isPlainObject(period)) {
            throw new CorruptedDataError("grades_period_not_object", {
                feature: "grades",
            });
        }
        if (period.annuel) continue;

        if (
            typeof period.codePeriode !== "string" ||
            period.codePeriode.trim().length === 0
        ) {
            throw new CorruptedDataError("grades_period_missing_code", {
                feature: "grades",
            });
        }

        if (
            period.ensembleMatieres !== undefined &&
            period.ensembleMatieres !== null
        ) {
            if (!isPlainObject(period.ensembleMatieres)) {
                throw new CorruptedDataError("grades_period_invalid_ensemble", {
                    feature: "grades",
                });
            }
            if (
                period.ensembleMatieres.disciplines !== undefined &&
                period.ensembleMatieres.disciplines !== null &&
                !Array.isArray(period.ensembleMatieres.disciplines)
            ) {
                throw new CorruptedDataError("grades_period_invalid_disciplines", {
                    feature: "grades",
                });
            }
        }
    }
}

function isValidDisciplineOrGroup(item: unknown): boolean {
    if (!isPlainObject(item)) return false;
    if (item.isDisciplineGroup) {
        return (
            Array.isArray(item.disciplines) &&
            item.disciplines.every(
                (d) => isPlainObject(d) && Array.isArray(d.grades)
            )
        );
    }
    return Array.isArray(item.grades);
}

export function isValidResolvedGrades(data: unknown): data is ResolvedGrades {
    if (!isPlainObject(data)) return false;

    if (data.lastGrades !== undefined && !Array.isArray(data.lastGrades)) {
        return false;
    }

    for (const [key, value] of Object.entries(data)) {
        if (key === "lastGrades" || key === "activePeriod") continue;
        if (!isPlainObject(value)) return false;
        if (typeof value.periodName !== "string") return false;
        if (
            !Array.isArray(value.groups) ||
            !value.groups.every(isValidDisciplineOrGroup)
        ) {
            return false;
        }
    }

    return true;
}

export function getValidGradePeriods(data: ResolvedGrades): FormattedPeriod[] {
    return Object.entries(data)
        .filter(
            ([key, val]) =>
                key !== "lastGrades" &&
                key !== "activePeriod" &&
                isPlainObject(val) &&
                Array.isArray((val as FormattedPeriod).groups)
        )
        .map(([, val]) => val as FormattedPeriod);
}

export function isGradesEmpty(data: ResolvedGrades): boolean {
    const periods = getValidGradePeriods(data);
    if (periods.length === 0) return true;
    return periods.every((period) => period.groups.length === 0);
}
