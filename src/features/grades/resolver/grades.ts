import { useSubjectStore } from "@/hooks/useSubjectStore";
import { CorruptedDataError } from "@/services/errorNormalizer";
import fetchApi from "@/services/fetchApi";
import { syncGradesBaselineFromForeground } from "@/services/notifications/queryNotificationBridge";
import { FetchApiResponse } from "@/types";
import { isInDateInterval } from "@/utils/date";
import base64Handler from "@/utils/handleBase64";
import Discipline from "../models/Discipline";
import { validateApiGrades } from "../validators";
import {
    ApiDiscipline,
    ApiGrade,
    ApiGradesResponse,
    ApiPeriod,
    FormattedGrade,
    FormattedPeriod,
    ResolvedGrades,
    SkillLevel,
} from "../types";
import { parseNumber } from "../utils/averages";
import { streakDataInjectedIntoGrades } from "../utils/streaks";


// Intentional fixed semantic colors for curriculum skill acquisition levels
const SKILL_LEVELS: Record<string, SkillLevel> = {
    "1": { label: "Non acquis",           color: "hsl(0, 40%, 50%)" },
    "2": { label: "Partiellement acquis", color: "hsl(60, 70%, 40%)" },
    "3": { label: "Acquis",               color: "hsl(200, 40%, 50%)" },
    "4": { label: "Dépassé",              color: "hsl(130, 50%, 60%)" },
};

export interface FetchGradesRawParams {
    token: string;
    userId?: string | number;
    signal?: AbortSignal;
    timeoutMs?: number;
    silent?: boolean;
}

export async function fetchGradesRaw({
    token,
    userId,
    signal,
    timeoutMs,
    silent,
}: FetchGradesRawParams): Promise<ApiGradesResponse | null> {
    const gradesResponse = await fetchApi<FetchApiResponse<ApiGradesResponse>>(
        "https://api.ecoledirecte.com/v3/eleves/{USER_ID}/notes.awp?verbe=get&{API_VERSION}",
        {
            headers: { "X-Token": token },
            method: "POST",
            body: {
                anneeScolaire: "",
            },
            userId,
            signal,
            timeoutMs,
            silent,
        }
    );
    if (!gradesResponse || gradesResponse.data === undefined) {
        throw new CorruptedDataError("grades_missing_data", {
            feature: "grades",
        });
    }
    validateApiGrades(gradesResponse.data);
    return gradesResponse.data;
}

export default async function gradesResolver(
    token: string
): Promise<ResolvedGrades | Record<string, never>> {
    const grades = await fetchGradesRaw({ token });
    if (!grades) {
        return {};
    }
    syncGradesBaselineFromForeground(grades.notes);
    const activePeriod = extractActivePeriod(grades.periodes);
    const periodsObj = (grades.periodes || []).reduce<
        Record<string, FormattedPeriod>
    >((acc, period) => {
        if (period.annuel) return acc;

        const groups: Array<any> = [];
        let currentGroup: any = null;

        const disciplinesList = period.ensembleMatieres?.disciplines || [];
        const standaloneSubjects: Array<any> = [];

        for (const disciplineRaw of disciplinesList) {
            const discipline = parseDiscipline(disciplineRaw);

            if (discipline.isDisciplineGroup) {
                delete (discipline as any).code;
                delete (discipline as any).coef;

                currentGroup = {
                    ...discipline,
                    disciplines: [],
                    disciplineCodes: [],
                };

                groups.push(currentGroup);
            } else if (currentGroup) {
                currentGroup.disciplines.push(discipline);
                currentGroup.disciplineCodes.push(discipline.code);
            } else {
                standaloneSubjects.push(discipline);
            }
        }

        if (standaloneSubjects.length > 0) {
            groups.push({
                libelle: "Matières",
                isDisciplineGroup: true,
                averageDatas: {
                    classAverage: null,
                    minAverage: null,
                    maxAverage: null,
                    userAverage: null,
                },
                disciplines: standaloneSubjects,
                disciplineCodes: standaloneSubjects.map((s) => s.code),
            });
        }

        acc[period.codePeriode] = {
            globalStreakScore: undefined,
            groups,
            periodName: period.periode,
        };
        return acc;
    }, {});

    const rawNotes = grades.notes || [];

    Object.entries(periodsObj).forEach(([periodCode, periodData]) => {
        periodData.groups = periodData.groups.map((group: any) => {
            if (group.isDisciplineGroup) {
                group.disciplines = group.disciplines.map((discipline: any) => {
                    return enrichDiscipline(
                        discipline,
                        periodCode,
                        rawNotes
                    );
                });
                group.averageDatas.userAverage = new Discipline(
                    group
                ).getDisciplineGroupAverage();
                return group;
            } else {
                return enrichDiscipline(group, periodCode, rawNotes);
            }
        });
    });

    const result = streakDataInjectedIntoGrades(periodsObj) as any;

    const lastGrades = getLatestGrades(grades.notes || [], 10);

    Object.defineProperty(result, "lastGrades", {
        value: lastGrades,
        enumerable: true,
        writable: true,
        configurable: true,
    });

    return { ...result, activePeriod } as ResolvedGrades;
}
const extractActivePeriod = (periods: ApiPeriod[]) => {
    const date = new Date();
    const todaysDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    const validPeriods = periods.filter(({ annuel, dateDebut, dateFin }) => {
        if (annuel) return false;
        return isInDateInterval(todaysDate, dateDebut, dateFin) === true;
    });
    if (validPeriods.length === 0) {
        if (periods.length === 0) return null;
        const { codePeriode: periodCode, periode: periodName } = periods[0];
        return { periodCode, periodName };
    }
    const nonClosedPeriods = validPeriods.find(({ cloture }) => !cloture);
    if (!nonClosedPeriods) {
        const { codePeriode: periodCode, periode: periodName } = validPeriods[0];

        return { periodCode, periodName };
    }
    const { codePeriode: periodCode, periode: periodName } = nonClosedPeriods;
    return { periodCode, periodName };
};

function parseDiscipline(discipline: ApiDiscipline) {
    const teachersWithoutId = (discipline.professeurs || []).map(({ nom }) => nom);

    const obj = {
        code: discipline.codeMatiere,
        codeSousMatiere: (discipline as any).codeSousMatiere || "",
        libelle: discipline.discipline,
        color: useSubjectStore.getState().registerSubject({
            code: discipline.codeMatiere,
            name: discipline.discipline,
            teachers: teachersWithoutId,
        }),
        averageDatas: {
            classAverage: parseNumber(discipline.moyenneClasse),
            minAverage: parseNumber(discipline.moyenneMin),
            maxAverage: parseNumber(discipline.moyenneMax),
            userAverage: parseNumber((discipline as any).moyenne),
        },
        coef:
            typeof discipline.coef === "number"
                ? discipline.coef
                : parseNumber((discipline as any).coef) ?? 1,
        isDisciplineGroup: discipline.groupeMatiere,
        isSubDisciplines: Boolean(discipline.sousMatiere),
        workforce: discipline.effectif,
        rank: discipline.rang,
        teachers: teachersWithoutId,
    };

    return obj;
}

function formatGrade(grade: ApiGrade, periodCode: string): FormattedGrade {
    const {
        codeMatiere,
        codeSousMatiere,
        codePeriode,
        devoir,
        libelleMatiere,
        date,
        coef,
        noteSur,
        valeur,
        nonSignificatif,
        moyenneClasse,
        minClasse,
        maxClasse,
        elementsProgramme,
        typeDevoir,
    } = grade as any;

    const formatted: any = {
        libelle: devoir,
        notSignificant: nonSignificatif,
        date,
        isExam: codePeriode.includes("X"),
        homeworkType: typeDevoir,
        disciplineName: libelleMatiere,
        codes: {
            period: codePeriode,
            discipline: codeMatiere,
            subDiscipline: codeSousMatiere || "",
        },
        data: {
            coef: parseNumber(coef) ?? 1,
            classAverage: parseNumber(moyenneClasse),
            outOf: parseNumber(noteSur),
            classMax: parseNumber(maxClasse),
            classMin: parseNumber(minClasse),
            grade: parseNumber(valeur),
        },
        skills: (elementsProgramme || []).map(
            ({ descriptif, valeur, libelleCompetence }: any) => ({
                name: libelleCompetence,
                description: descriptif,
                value: SKILL_LEVELS[String(valeur)] ?? null,
            })
        ),
        onlySkills:
            (valeur == null || valeur === undefined) &&
            (elementsProgramme || []).length > 0,

        actionOnStreak: undefined,
        badges: [],
    };

    return formatted as FormattedGrade;
}

function getGradesForDiscipline(
    {
        periodCode,
        disciplineCode,
        subDisciplineCode,
        isSubDiscipline,
    }: {
        periodCode: string;
        disciplineCode: string;
        subDisciplineCode?: string;
        isSubDiscipline?: boolean;
    },
    rawGrades: ApiGrade[]
): ApiGrade[] {
    return rawGrades.filter((note) => {
        if (!note.codePeriode?.includes(periodCode)) return false;
        if (note.codeMatiere !== disciplineCode) return false;

        if (isSubDiscipline && subDisciplineCode) {
            return (note as any).codeSousMatiere === subDisciplineCode;
        }

        return true;
    });
}

function enrichDiscipline(
    discipline: any,
    periodCode: string,
    rawGrades: ApiGrade[]
) {
    const gradesList = getGradesForDiscipline(
        {
            disciplineCode: discipline.code,
            periodCode,
            subDisciplineCode: discipline.codeSousMatiere,
            isSubDiscipline: discipline.isSubDisciplines,
        },
        rawGrades
    );

    const formattedGrades = gradesList.map((grade) =>
        formatGrade(grade, periodCode)
    );

    const enrichedDiscipline = {
        ...discipline,
        grades: formattedGrades,
        averageDatas: {
            ...discipline.averageDatas,
        },
    };

    const calculatedAverage = new Discipline(
        enrichedDiscipline
    ).getWeightedAverage();

    enrichedDiscipline.averageDatas.userAverage =
        calculatedAverage !== null
            ? calculatedAverage
            : discipline.averageDatas?.userAverage;

    return enrichedDiscipline;
}

export function getLatestGrades(rawNotes: ApiGrade[], limit = 5): any[] {
    if (!Array.isArray(rawNotes)) return [];

    return rawNotes
        .filter((note) => note.date)
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, limit)
        .map((note) => {
            return {
                libelle: note.devoir,
                date: note.date,
                disciplineName: note.libelleMatiere,
                disciplineColor: useSubjectStore
                    .getState()
                    .getSubjectColor(note.codeMatiere),
                codes: {
                    period: note.codePeriode,
                    discipline: note.codeMatiere,
                },
                data: {
                    coef: parseNumber(note.coef) ?? 1,
                    grade: parseNumber(note.valeur),
                    outOf: parseNumber(note.noteSur),
                },
            };
        });
}

