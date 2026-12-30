import { getTodayIso, makeSubKey, round2 } from "./format";
import {
    applyStreaksToDisciplines,
    type CalculableGrade,
    computeWeightedField,
    computeWeightedGradesAverage,
} from "./stats";
import type {
    AverageProjection,
    Discipline,
    Grade,
    PeriodSimulationStats,
    Period,
    SimulatedGrade,
} from "./types";

// Coexisting simulation engine

function toCalculableSim(sim: SimulatedGrade): CalculableGrade {
    return {
        numericValue: sim.grade,
        outOf: sim.outOf,
        coef: sim.coef,
        notSignificant: false,
        onlySkills: false,
        isBonus: false,
    };
}

function computeSimulatedClassAverage(
    realGrades: ReadonlyArray<Grade>,
    sims: ReadonlyArray<SimulatedGrade>,
    realClassAverage: number | null,
    targetScale: number
): number | null {
    const simsWithClassAvg = sims.filter(
        (s) =>
            s.classAverage !== undefined &&
            Number.isFinite(s.classAverage) &&
            s.outOf > 0 &&
            s.coef > 0
    );
    if (simsWithClassAvg.length === 0) return null;

    const realCalculable: CalculableGrade[] = realGrades
        .filter(
            (g) =>
                !g.notSignificant &&
                !g.onlySkills &&
                g.classAverage !== null &&
                g.outOf > 0 &&
                g.coef > 0
        )
        .map((g) => ({
            numericValue: g.classAverage,
            outOf: g.outOf,
            coef: g.coef,
        }));

    const simCalculable: CalculableGrade[] = simsWithClassAvg.map((s) => ({
        numericValue: s.classAverage!,
        outOf: s.outOf,
        coef: s.coef,
    }));

    if (realCalculable.length > 0) {
        return computeWeightedGradesAverage(
            [...realCalculable, ...simCalculable],
            targetScale
        );
    }

    if (realClassAverage !== null) {
        const realCoefSum = realGrades
            .filter((g) => !g.notSignificant && !g.onlySkills && g.coef > 0)
            .reduce((acc, g) => acc + g.coef, 0);
        if (realCoefSum > 0) {
            return computeWeightedGradesAverage(
                [
                    {
                        numericValue: realClassAverage,
                        outOf: targetScale,
                        coef: realCoefSum,
                    },
                    ...simCalculable,
                ],
                targetScale
            );
        }
    }

    return computeWeightedGradesAverage(simCalculable, targetScale);
}

function makeProjection(
    real: number | null,
    simulated: number | null,
    simCount: number,
    simulatedClassAverage: number | null = null
): AverageProjection {
    if (simCount === 0 || simulated === null) {
        return { real, simulated: null, delta: null, simCount: 0 };
    }
    return {
        real,
        simulated,
        delta: real !== null ? round2(simulated - real) : null,
        simCount,
        ...(simulatedClassAverage !== null ? { simulatedClassAverage } : {}),
    };
}

export function computePeriodSimulationStats(
    period: Period | null | undefined,
    periodSims: ReadonlyArray<SimulatedGrade>,
    targetScale: number
): PeriodSimulationStats {
    const empty: PeriodSimulationStats = {
        period: {
            real: period?.realGeneralAverage ?? null,
            simulated: null,
            delta: null,
            simCount: 0,
        },
        simulatedStreak: null,
        streakDelta: null,
        byGroup: {},
        byDiscipline: {},
        bySubDiscipline: {},
    };
    if (!period || periodSims.length === 0) return empty;

    const simsByDisc: Record<string, SimulatedGrade[]> = {};
    for (const sim of periodSims) {
        if (!simsByDisc[sim.disciplineCode]) {
            simsByDisc[sim.disciplineCode] = [];
        }
        simsByDisc[sim.disciplineCode].push(sim);
    }

    const byDiscipline: Record<string, AverageProjection> = {};
    const bySubDiscipline: Record<string, AverageProjection> = {};
    const byGroup: Record<string, AverageProjection> = {};
    const allDiscItems: Array<{ value: number | null; coef: number }> = [];

    for (const group of period.groups) {
        const groupItems: Array<{ value: number | null; coef: number }> = [];
        let groupSimCount = 0;

        for (const disc of group.disciplines) {
            const discSims = simsByDisc[disc.code] ?? [];
            const effectiveReal = disc.realAverage;
            let effectiveValue = effectiveReal;

            if (discSims.length > 0) {
                groupSimCount += discSims.length;
                const combined = computeWeightedGradesAverage(
                    [...disc.grades, ...discSims.map(toCalculableSim)],
                    targetScale
                );
                const simClassAvg = computeSimulatedClassAverage(
                    disc.grades,
                    discSims,
                    disc.classAverage,
                    targetScale
                );
                byDiscipline[disc.code] = makeProjection(
                    effectiveReal,
                    combined,
                    discSims.length,
                    simClassAvg
                );
                effectiveValue = combined ?? effectiveReal;

                for (const sub of disc.subDisciplines) {
                    const subSims = discSims.filter(
                        (s) => s.subDisciplineCode === sub.code
                    );
                    if (subSims.length > 0) {
                        const subCombined = computeWeightedGradesAverage(
                            [...sub.grades, ...subSims.map(toCalculableSim)],
                            targetScale
                        );
                        const subSimClassAvg = computeSimulatedClassAverage(
                            sub.grades,
                            subSims,
                            sub.classAverage,
                            targetScale
                        );
                        bySubDiscipline[makeSubKey(disc.code, sub.code)] =
                            makeProjection(
                                sub.realAverage,
                                subCombined,
                                subSims.length,
                                subSimClassAvg
                            );
                    }
                }
            }

            groupItems.push({ value: effectiveValue, coef: disc.coef });
            allDiscItems.push({ value: effectiveValue, coef: disc.coef });
        }

        if (groupSimCount > 0) {
            byGroup[group.id] = makeProjection(
                group.realAverage,
                computeWeightedField(groupItems),
                groupSimCount
            );
        }
    }

    // Pure (non-mutating) projected streak with simulated grades appended at the end
    const maxRealDate = period.groups
        .flatMap((g) => g.disciplines)
        .flatMap((d) => d.grades)
        .reduce((latest, g) => (g.date > latest ? g.date : latest), "");
    const todayIso = getTodayIso();
    const simDate = todayIso >= maxRealDate ? todayIso : maxRealDate || todayIso;

    const clonedDiscs: Discipline[] = period.groups.flatMap((g) =>
        g.disciplines.map((d) => {
            const discSims = simsByDisc[d.code] ?? [];
            const clonedReal: Grade[] = d.grades.map((gr) => ({
                ...gr,
                actionOnStreak: "nothing",
            }));
            const clonedSims: Grade[] = discSims.map((sim, sIdx) => ({
                id: 900000000 + sIdx,
                libelle: sim.libelle,
                disciplineCode: sim.disciplineCode,
                disciplineName: d.libelle,
                subDisciplineCode: sim.subDisciplineCode ?? "",
                subDisciplineName: "",
                periodCode: sim.periodCode,
                date: simDate,
                dateSaisie: simDate,
                homeworkType: "",
                numericValue: sim.grade,
                rawValue: String(sim.grade),
                statusShort: null,
                statusLong: null,
                outOf: sim.outOf,
                normalizedOutOf20:
                    sim.outOf > 0 ? round2((sim.grade / sim.outOf) * 20) : null,
                coef: sim.coef,
                notSignificant: false,
                isBonus: false,
                isExam: false,
                onlySkills: false,
                classAverage: null,
                classMin: null,
                classMax: null,
                comment: "",
                hasSubjectFile: false,
                hasCorrectionFile: false,
                qcmTitle: null,
                skills: [],
                actionOnStreak: "nothing",
                badges: [],
                teachers: [],
                disciplineColor: d.color,
            }));
            return {
                ...d,
                grades: [...clonedReal, ...clonedSims],
                streakCount: 0,
            };
        })
    );
    const simulatedStreak = applyStreaksToDisciplines(clonedDiscs, targetScale);
    const streakDelta = simulatedStreak - period.globalStreakScore;

    const generalSimulated = computeWeightedField(allDiscItems);
    return {
        period: makeProjection(
            period.realGeneralAverage,
            generalSimulated,
            periodSims.length
        ),
        simulatedStreak,
        streakDelta,
        byGroup,
        byDiscipline,
        bySubDiscipline,
    };
}
