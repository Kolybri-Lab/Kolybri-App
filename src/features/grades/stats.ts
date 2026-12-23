import { round2 } from "./format";
import type { Discipline, GradeBadgeId, Grade } from "./types";

// Averages, streaks & badges

export interface CalculableGrade {
    numericValue: number | null;
    outOf: number;
    coef: number;
    notSignificant?: boolean;
    onlySkills?: boolean;
    isBonus?: boolean;
}

export function computeWeightedGradesAverage(
    grades: ReadonlyArray<CalculableGrade>,
    targetScale = 20
): number | null {
    let weightedSum = 0;
    let totalCoef = 0;
    const bonusPoints: number[] = [];

    for (const g of grades) {
        if (g.notSignificant || g.onlySkills) continue;
        if (g.numericValue == null || !Number.isFinite(g.numericValue)) continue;
        if (!Number.isFinite(g.outOf) || g.outOf <= 0) continue;
        if (!Number.isFinite(g.coef) || g.coef <= 0) continue;

        const normalized = (g.numericValue / g.outOf) * targetScale;
        if (g.isBonus) {
            const half = targetScale / 2;
            if (normalized > half) {
                bonusPoints.push((normalized - half) * g.coef);
            }
            continue;
        }
        weightedSum += normalized * g.coef;
        totalCoef += g.coef;
    }

    if (totalCoef <= 0) return null;
    const bonusSum = bonusPoints.reduce((acc, p) => acc + p, 0);
    return round2(Math.min(targetScale, (weightedSum + bonusSum) / totalCoef));
}

export function computeWeightedField(
    items: ReadonlyArray<{ value: number | null; coef: number }>
): number | null {
    let weightedSum = 0;
    let totalCoef = 0;
    let simpleSum = 0;
    let simpleCount = 0;

    for (const item of items) {
        if (item.value == null || !Number.isFinite(item.value)) continue;
        const c = Number.isFinite(item.coef) && item.coef > 0 ? item.coef : 0;
        if (c > 0) {
            weightedSum += item.value * c;
            totalCoef += c;
        }
        simpleSum += item.value;
        simpleCount += 1;
    }

    if (totalCoef > 0) return round2(weightedSum / totalCoef);
    if (simpleCount > 0) return round2(simpleSum / simpleCount);
    return null;
}

export function isValidClassSpread(
    min: number | null,
    avg: number | null,
    max: number | null
): boolean {
    if (min == null || avg == null || max == null) return false;
    return min >= 0 && min <= avg && avg <= max && max > min;
}

export function applyStreaksToDisciplines(
    disciplines: Discipline[],
    targetScale: number
): number {
    const validGrades = disciplines
        .flatMap((d) => d.grades)
        .filter(
            (g) =>
                !g.notSignificant &&
                !g.onlySkills &&
                g.numericValue !== null &&
                g.outOf > 0 &&
                g.coef > 0 &&
                Boolean(g.date)
        )
        .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);

    const streakByCode: Record<string, number> = {};
    const iterated: Grade[] = [];
    let globalStreak = 0;
    const halfScale = targetScale / 2;

    for (const grade of validGrades) {
        const code = grade.disciplineCode;
        streakByCode[code] = streakByCode[code] ?? 0;

        if (iterated.length === 0) {
            const norm = grade.normalizedOutOf20 ?? 0;
            if (norm >= (halfScale * 20) / targetScale) {
                grade.actionOnStreak = "up";
                streakByCode[code] += 1;
                globalStreak += 1;
            } else {
                grade.actionOnStreak = "nothing";
            }
            iterated.push(grade);
            continue;
        }

        const prevForDisc = iterated.filter((g) => g.disciplineCode === code);
        const oldGeneral = computeWeightedGradesAverage(iterated, targetScale);
        const oldDisc = computeWeightedGradesAverage(prevForDisc, targetScale);

        iterated.push(grade);

        const newDisc = computeWeightedGradesAverage(
            [...prevForDisc, grade],
            targetScale
        );

        const wentUp =
            prevForDisc.length === 0
                ? newDisc !== null && oldGeneral !== null && newDisc > oldGeneral
                : newDisc !== null && oldDisc !== null && newDisc > oldDisc;

        if (wentUp) {
            grade.actionOnStreak = "up";
            streakByCode[code] += 1;
            globalStreak += 1;
        } else {
            grade.actionOnStreak = "nothing";
            globalStreak -= streakByCode[code];
            streakByCode[code] = 0;
            for (const prev of prevForDisc) {
                if (prev.actionOnStreak === "up") {
                    prev.actionOnStreak = "previous_up";
                }
            }
        }
    }

    for (const d of disciplines) {
        d.streakCount = streakByCode[d.code] ?? 0;
    }

    return Math.max(0, globalStreak);
}

export function applyBadgesToDisciplines(disciplines: Discipline[], targetScale: number): void {
    for (const d of disciplines) {
        const avg = d.realAverage;
        for (const g of d.grades) {
            if (g.notSignificant || g.onlySkills || g.numericValue === null) {
                g.badges = [];
                continue;
            }
            const badges: GradeBadgeId[] = [];
            const val = g.numericValue;
            const norm =
                g.outOf > 0 ? round2((val / g.outOf) * targetScale) : null;

            if (g.actionOnStreak === "up") badges.push("up_the_streak");
            if (g.outOf > 0 && val === g.outOf) badges.push("max_grade");
            if (g.classMax !== null && val === g.classMax) badges.push("best_grade");
            if (g.classAverage !== null && val > g.classAverage) {
                badges.push("upper_than_class_average");
            }
            if (avg !== null && norm !== null && norm > avg) {
                badges.push("upper_than_discipline_average");
            } else if (avg !== null && norm !== null && norm === avg) {
                badges.push("equal_to_discipline_average");
            }
            g.badges = badges;
        }
    }
}
