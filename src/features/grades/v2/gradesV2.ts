import type { SimulatedGrade } from "@/features/grades";
import { useSubjectStore } from "@/hooks/useSubjectStore";
import { syncGradesBaselineFromForeground } from "@/services/notifications/queryNotificationBridge";
import {
    type FeatureState,
    resolveFeatureState,
} from "@/services/query/featureState";
import { queryKeys } from "@/services/query/queryKeys";
import { fetchGradesRaw } from "@/services/query/rawFetchers";
import {
    getStoreSubjectColor,
    useSubjectColorDependencies,
} from "@/services/query/subjectColors";
import { useAccountQueryContext } from "@/services/query/useAccountQuery";
import base64Handler from "@/utils/handleBase64";
import { isPlainObject } from "@/utils/mmkvStorage";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";

/* -------------------------------------------------------------------------- */
/*                               Raw API Types                                */
/* -------------------------------------------------------------------------- */

export interface RawApiSkill {
    idElemProg?: number;
    idCompetence?: number;
    descriptif?: string;
    valeur?: number | string | null;
    libelleCompetence?: string;
    cdt?: boolean;
}

export interface RawApiGrade {
    id?: number;
    codeMatiere: string;
    codeSousMatiere?: string;
    codePeriode: string;
    devoir?: string;
    libelleMatiere?: string;
    date?: string;
    dateSaisie?: string;
    coef?: string | number;
    noteSur?: string | number;
    valeur?: string | number | null;
    nonSignificatif?: boolean;
    enLettre?: boolean;
    valeurisee?: boolean;
    moyenneClasse?: string | number;
    minClasse?: string | number;
    maxClasse?: string | number;
    commentaire?: string;
    uncSujet?: string;
    uncCorrige?: string;
    typeDevoir?: string;
    qcm?: { idQCM?: number; idAssociation?: number; titre?: string } | null;
    elementsProgramme?: RawApiSkill[];
}

export interface RawApiTeacher {
    id?: number;
    nom: string;
}

export interface RawApiDiscipline {
    id?: number;
    codeMatiere: string;
    codeSousMatiere?: string;
    discipline: string;
    moyenne?: string | number;
    moyenneClasse?: string | number;
    moyenneMin?: string | number;
    moyenneMax?: string | number;
    coef?: number | string;
    groupeMatiere?: boolean;
    idGroupeMatiere?: number;
    option?: number;
    sousMatiere?: boolean;
    saisieAppreciationSSMat?: boolean;
    effectif?: number;
    rang?: number;
    professeurs?: RawApiTeacher[];
    appreciationClasse?: string;
    appreciations?: string[];
}

export interface RawApiEnsembleMatieres {
    dateCalcul?: string;
    moyenneGenerale?: string | number;
    moyenneClasse?: string | number;
    moyenneMin?: string | number;
    moyenneMax?: string | number;
    nomPP?: string;
    nomCE?: string;
    decisionDuConseil?: string;
    mention?: string;
    appreciationPP?: string;
    appreciationCE?: string;
    appreciationVS?: string;
    appreciationCN?: string;
    disciplines?: RawApiDiscipline[];
}

export interface RawApiPeriod {
    idPeriode?: string;
    codePeriode: string;
    periode: string;
    annuel?: boolean;
    examenBlanc?: boolean;
    cloture?: boolean;
    dateDebut?: string;
    dateFin?: string;
    dateConseil?: string;
    heureConseil?: string;
    moyNbreJoursApresConseil?: number;
    ensembleMatieres?: RawApiEnsembleMatieres;
}

export interface RawApiAppreciationParam {
    code?: string;
    id?: number;
    nbMaxCaractere?: number;
    libelle?: string;
}

export interface RawApiParametrage {
    moyenneSur?: number;
    moyenneGenerale?: boolean;
    moyenneRang?: boolean;
    affichageCompetence?: boolean;
    couleurEval1?: string;
    couleurEval2?: string;
    couleurEval3?: string;
    couleurEval4?: string;
    libelleEval1?: string;
    libelleEval2?: string;
    libelleEval3?: string;
    libelleEval4?: string;
    libellesAppreciations?: string[];
    appreciationsParametrage?: RawApiAppreciationParam[];
}

export interface RawApiGradesResponse {
    foStat?: string;
    periodes: RawApiPeriod[];
    notes: RawApiGrade[];
    parametrage?: RawApiParametrage;
}

/* -------------------------------------------------------------------------- */
/*                               Resolved Types                               */
/* -------------------------------------------------------------------------- */

export type GradeBadgeId =
    | "max_grade"
    | "best_grade"
    | "upper_than_class_average"
    | "upper_than_discipline_average"
    | "equal_to_discipline_average"
    | "up_the_streak";

export const GRADE_BADGE_META: Record<GradeBadgeId, { label: string }> = {
    max_grade: { label: "Note maximale" },
    best_grade: { label: "Meilleure note" },
    upper_than_class_average: { label: "Au-dessus de la classe" },
    upper_than_discipline_average: { label: "Au-dessus de ta moyenne" },
    equal_to_discipline_average: { label: "Égale à ta moyenne" },
    up_the_streak: { label: "Fait grimper ta série" },
};

export interface EvalLevelV2 {
    label: string;
    color: string;
}

export interface SkillV2 {
    id: string;
    name: string;
    description: string;
    levelValue: number;
    levelLabel: string;
    levelColor: string;
}

export interface GradeV2 {
    id: number;
    libelle: string;
    disciplineCode: string;
    disciplineName: string;
    subDisciplineCode: string;
    subDisciplineName: string;
    periodCode: string;
    date: string;
    dateSaisie: string;
    homeworkType: string;
    numericValue: number | null;
    rawValue: string;
    statusShort: string | null;
    statusLong: string | null;
    outOf: number;
    normalizedOutOf20: number | null;
    coef: number;
    notSignificant: boolean;
    isBonus: boolean;
    isExam: boolean;
    onlySkills: boolean;
    classAverage: number | null;
    classMin: number | null;
    classMax: number | null;
    comment: string;
    hasSubjectFile: boolean;
    hasCorrectionFile: boolean;
    qcmTitle: string | null;
    skills: SkillV2[];
    actionOnStreak: "up" | "previous_up" | "nothing";
    badges: GradeBadgeId[];
    teachers: string[];
    disciplineColor: string;
}

export interface SubDisciplineV2 {
    id: number;
    code: string;
    parentCode: string;
    libelle: string;
    realAverage: number | null;
    classAverage: number | null;
    minAverage: number | null;
    maxAverage: number | null;
    workforce: number;
    rank: number | null;
    teachers: string[];
    grades: GradeV2[];
}

export interface DisciplineV2 {
    id: number;
    code: string;
    libelle: string;
    color: string;
    coef: number;
    option: number;
    realAverage: number | null;
    classAverage: number | null;
    minAverage: number | null;
    maxAverage: number | null;
    workforce: number;
    rank: number | null;
    teachers: string[];
    appreciations: Array<{ label: string; text: string }>;
    classAppreciation: string;
    subDisciplines: SubDisciplineV2[];
    grades: GradeV2[];
    streakCount: number;
}

export interface DisciplineGroupV2 {
    id: string;
    libelle: string;
    isNamedGroup: boolean;
    realAverage: number | null;
    classAverage: number | null;
    minAverage: number | null;
    maxAverage: number | null;
    disciplines: DisciplineV2[];
}

export interface PeriodV2 {
    code: string;
    label: string;
    dropdownLabel: string;
    isAnnual: boolean;
    isReleve: boolean;
    isExamPeriod: boolean;
    isClosed: boolean;
    dateDebut: string;
    dateFin: string;
    dateConseil: string | null;
    heureConseil: string | null;
    dateCalcul: string;
    headTeachers: string[];
    principalName: string;
    councilDecision: string;
    realGeneralAverage: number | null;
    classAverage: number | null;
    minAverage: number | null;
    maxAverage: number | null;
    globalStreakScore: number;
    totalGradesCount: number;
    groups: DisciplineGroupV2[];
    allGradesChronological: GradeV2[];
}

export interface GradesParametrageV2 {
    moyenneSur: number;
    showGeneralAverage: boolean;
    showRank: boolean;
    showCompetencies: boolean;
    evalLevels: Record<string, EvalLevelV2>;
}

export interface GradesV2Data {
    periods: PeriodV2[];
    periodsByCode: Record<string, PeriodV2>;
    defaultPeriodCode: string | null;
    parametrage: GradesParametrageV2;
}

export interface SimulatedGradeV2 extends SimulatedGrade {
    subDisciplineCode?: string;
    classAverage?: number;
}

export interface AverageProjection {
    real: number | null;
    simulated: number | null;
    delta: number | null;
    simCount: number;
    simulatedClassAverage?: number | null;
}

export interface PeriodSimulationStats {
    period: AverageProjection;
    simulatedStreak: number | null;
    streakDelta: number | null;
    byGroup: Record<string, AverageProjection>;
    byDiscipline: Record<string, AverageProjection>;
    bySubDiscipline: Record<string, AverageProjection>;
}

export interface SimulationImpact {
    disciplineReal: number | null;
    disciplineSimulated: number | null;
    disciplineDelta: number | null;
    generalReal: number | null;
    generalSimulated: number | null;
    generalDelta: number | null;
}

export interface LegacyGradeParams {
    gradeData?: {
        id?: number;
        libelle?: string;
        date?: string;
        codes?: {
            period?: string;
            discipline?: string;
            subDiscipline?: string;
        };
    };
}

/* -------------------------------------------------------------------------- */
/*                                 Constants                                  */
/* -------------------------------------------------------------------------- */

const DEFAULT_EVAL_LEVELS: Record<string, EvalLevelV2> = {
    "1": { label: "Non atteints", color: "#EF4444" },
    "2": { label: "Partiellement atteints", color: "#F59E0B" },
    "3": { label: "Atteints", color: "#0070C0" },
    "4": { label: "Dépassés", color: "#10B981" },
};

const GRADE_STATUS_LABELS: Record<string, { short: string; long: string }> = {
    ABS: { short: "Abs", long: "Absent" },
    NE: { short: "NE", long: "Non évalué" },
    DISP: { short: "Disp", long: "Dispensé" },
    EA: { short: "EA", long: "En attente" },
    "N.NOT": { short: "N.Not", long: "Non noté" },
    NN: { short: "N.Not", long: "Non noté" },
    "N.RDU": { short: "N.Rdu", long: "Non rendu" },
    NR: { short: "N.Rdu", long: "Non rendu" },
};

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

/* -------------------------------------------------------------------------- */
/*                                Pure Helpers                                */
/* -------------------------------------------------------------------------- */

export function cleanRawText(value: unknown): string {
    if (value == null) return "";
    return String(value).replace(/\u00a0/g, " ").trim();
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

export function formatGradeV2(
    value: number | null | undefined,
    decimals: number | "auto" = 2
): string {
    if (value == null || !Number.isFinite(value)) return "—";
    if (decimals === "auto") {
        return String(round2(value)).replace(".", ",");
    }
    return value.toFixed(decimals).replace(".", ",");
}

export function formatDeltaV2(delta: number): string {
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
    if (noSpaces.length >= 4 && noSpaces.length % 4 === 0 && BASE64_PATTERN.test(noSpaces)) {
        const decoded = base64Handler.decode(noSpaces);
        if (typeof decoded === "string" && decoded.trim().length > 0 && !decoded.includes("\uFFFD")) {
            return decoded.replace(/<[^>]+>/g, " ").replace(/[ \t]+/g, " ").trim();
        }
    }
    return cleaned.replace(/<[^>]+>/g, " ").replace(/[ \t]+/g, " ").trim();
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

function getTodayIso(): string {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

function isDateInRange(dateIso: string, startIso: string, endIso: string): boolean {
    if (!ISO_DATE_PATTERN.test(dateIso)) return false;
    const d = dateIso.slice(0, 10);
    const s = startIso.slice(0, 10);
    const e = endIso.slice(0, 10);
    if (s && d < s) return false;
    if (e && d > e) return false;
    return true;
}

function getBasePeriodPrefix(code: string): string {
    const match = /^([A-Z]\d{3})/i.exec(code);
    return match ? match[1].toUpperCase() : code;
}

function makeSubKey(parentCode: string, subCode: string): string {
    return `${parentCode}::${subCode}`;
}

function parseGradeValue(
    rawValue: unknown,
    enLettre: boolean | undefined,
    hasSkills: boolean
): {
    numericValue: number | null;
    rawClean: string;
    statusShort: string | null;
    statusLong: string | null;
    onlySkills: boolean;
} {
    const rawClean = cleanRawText(rawValue);
    const onlySkills = rawClean === "" && hasSkills;
    if (onlySkills) {
        return {
            numericValue: null,
            rawClean,
            statusShort: "Comp.",
            statusLong: "Évaluation par compétences",
            onlySkills: true,
        };
    }

    const numeric = parseFrenchNumber(rawClean);
    if (numeric !== null && !enLettre) {
        return {
            numericValue: numeric,
            rawClean,
            statusShort: null,
            statusLong: null,
            onlySkills: false,
        };
    }

    const upper = rawClean.toUpperCase();
    const known = GRADE_STATUS_LABELS[upper];
    if (known) {
        return {
            numericValue: null,
            rawClean,
            statusShort: known.short,
            statusLong: known.long,
            onlySkills: false,
        };
    }

    if (rawClean.length > 0) {
        return {
            numericValue: numeric,
            rawClean,
            statusShort: numeric === null ? rawClean.slice(0, 6) : null,
            statusLong: numeric === null ? rawClean : null,
            onlySkills: false,
        };
    }

    return {
        numericValue: null,
        rawClean: "",
        statusShort: "—",
        statusLong: "Non renseignée",
        onlySkills: false,
    };
}

function resolveParametrage(raw?: RawApiParametrage): GradesParametrageV2 {
    const evalLevels: Record<string, EvalLevelV2> = {};
    for (const key of ["1", "2", "3", "4"] as const) {
        const fallback = DEFAULT_EVAL_LEVELS[key];
        const rawLabel = raw?.[`libelleEval${key}`];
        const rawColor = raw?.[`couleurEval${key}`];
        const decodedLabel = decodeBase64Safe(rawLabel);
        const color =
            typeof rawColor === "string" && /^#[0-9a-f]{3,8}$/i.test(rawColor.trim())
                ? rawColor.trim()
                : fallback.color;
        evalLevels[key] = {
            label: decodedLabel || fallback.label,
            color,
        };
    }

    const rawScale = parseFrenchNumber(raw?.moyenneSur);
    return {
        moyenneSur: rawScale && rawScale > 0 ? rawScale : 20,
        showGeneralAverage: raw?.moyenneGenerale === true,
        showRank: raw?.moyenneRang === true,
        showCompetencies: raw?.affichageCompetence !== false,
        evalLevels,
    };
}

/* -------------------------------------------------------------------------- */
/*                         Averages, Streaks & Badges                         */
/* -------------------------------------------------------------------------- */

interface CalculableGrade {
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

function computeWeightedField(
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

function isValidClassSpread(
    min: number | null,
    avg: number | null,
    max: number | null
): boolean {
    if (min == null || avg == null || max == null) return false;
    return min >= 0 && min <= avg && avg <= max && max > min;
}

function applyStreaksToDisciplines(
    disciplines: DisciplineV2[],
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
    const iterated: GradeV2[] = [];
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

function applyBadgesToDisciplines(disciplines: DisciplineV2[], targetScale: number): void {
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

/* -------------------------------------------------------------------------- */
/*                                  Resolver                                  */
/* -------------------------------------------------------------------------- */

function getNotesForPeriod(
    period: RawApiPeriod,
    allNotes: RawApiGrade[],
    isReleve: boolean
): RawApiGrade[] {
    if (period.annuel) return allNotes;

    if (isReleve) {
        const parentPrefix = getBasePeriodPrefix(period.codePeriode);
        const start = cleanRawText(period.dateDebut);
        const end = cleanRawText(period.dateFin);
        return allNotes.filter((n) => {
            if (n.codePeriode === period.codePeriode) return true;
            if (!n.codePeriode.startsWith(parentPrefix)) return false;
            return isDateInRange(cleanRawText(n.date), start, end);
        });
    }

    return allNotes.filter((n) => {
        const cp = n.codePeriode ?? "";
        return cp === period.codePeriode || cp.startsWith(`${period.codePeriode}X`);
    });
}

function buildAppreciations(
    rawDisc: RawApiDiscipline,
    rawParam?: RawApiParametrage
): Array<{ label: string; text: string }> {
    const list = rawDisc.appreciations;
    if (!Array.isArray(list) || list.length === 0) return [];
    const metaList = rawParam?.appreciationsParametrage ?? [];
    const labels = rawParam?.libellesAppreciations ?? [];
    const out: Array<{ label: string; text: string }> = [];

    list.forEach((rawText, idx) => {
        const text = decodeBase64Safe(rawText);
        if (!text) return;
        const label =
            cleanRawText(metaList[idx]?.libelle) ||
            cleanRawText(labels[idx]) ||
            "Appréciation";
        out.push({ label, text });
    });

    return out;
}

function buildGradeV2(
    rawNote: RawApiGrade,
    idx: number,
    parentName: string,
    subName: string,
    teachers: string[],
    color: string,
    parametrage: GradesParametrageV2
): GradeV2 {
    const rawSkills = Array.isArray(rawNote.elementsProgramme)
        ? rawNote.elementsProgramme
        : [];
    const parsedVal = parseGradeValue(
        rawNote.valeur,
        rawNote.enLettre,
        rawSkills.length > 0
    );
    const parsedOutOf = parseFrenchNumber(rawNote.noteSur);
    const outOf = parsedOutOf && parsedOutOf > 0 ? parsedOutOf : 20;
    const parsedCoef = parseFrenchNumber(rawNote.coef);
    const coef = parsedCoef !== null && parsedCoef >= 0 ? parsedCoef : 1;

    const skills: SkillV2[] = rawSkills.map((el, sIdx) => {
        const levelNum = Number(cleanRawText(el.valeur) || 0);
        const levelDef = parametrage.evalLevels[String(levelNum)];
        return {
            id: `${el.idElemProg ?? el.idCompetence ?? sIdx}-${sIdx}`,
            name: cleanRawText(el.libelleCompetence) || "Compétence",
            description: cleanRawText(el.descriptif),
            levelValue: Number.isFinite(levelNum) ? levelNum : 0,
            levelLabel: levelDef?.label ?? "Non évalué",
            levelColor: levelDef?.color ?? "#64748B",
        };
    });

    const qcmTitle =
        rawNote.qcm && typeof rawNote.qcm.titre === "string"
            ? cleanRawText(rawNote.qcm.titre) || null
            : null;

    return {
        id: typeof rawNote.id === "number" ? rawNote.id : -(idx + 1),
        libelle:
            cleanRawText(rawNote.devoir) ||
            cleanRawText(rawNote.typeDevoir) ||
            "Évaluation",
        disciplineCode: cleanRawText(rawNote.codeMatiere),
        disciplineName: parentName,
        subDisciplineCode: cleanRawText(rawNote.codeSousMatiere),
        subDisciplineName: subName,
        periodCode: cleanRawText(rawNote.codePeriode),
        date: cleanRawText(rawNote.date),
        dateSaisie: cleanRawText(rawNote.dateSaisie),
        homeworkType: cleanRawText(rawNote.typeDevoir),
        numericValue: parsedVal.numericValue,
        rawValue: parsedVal.rawClean,
        statusShort: parsedVal.statusShort,
        statusLong: parsedVal.statusLong,
        outOf,
        normalizedOutOf20:
            parsedVal.numericValue !== null && outOf > 0
                ? round2((parsedVal.numericValue / outOf) * 20)
                : null,
        coef,
        notSignificant: Boolean(rawNote.nonSignificatif),
        isBonus: Boolean(rawNote.valeurisee),
        isExam:
            cleanRawText(rawNote.codePeriode).includes("X") ||
            cleanRawText(rawNote.typeDevoir).toLowerCase().includes("examen blanc"),
        onlySkills: parsedVal.onlySkills,
        classAverage: parseFrenchNumber(rawNote.moyenneClasse),
        classMin: parseFrenchNumber(rawNote.minClasse),
        classMax: parseFrenchNumber(rawNote.maxClasse),
        comment: decodeBase64Safe(rawNote.commentaire),
        hasSubjectFile: cleanRawText(rawNote.uncSujet).length > 0,
        hasCorrectionFile: cleanRawText(rawNote.uncCorrige).length > 0,
        qcmTitle,
        skills,
        actionOnStreak: "nothing",
        badges: [],
        teachers,
        disciplineColor: color,
    };
}

function getShortPeriodTag(label?: string): string {
    if (!label) return "";
    const semMatch = /(\d+)\D*semestre/i.exec(label);
    if (semMatch) return `S${semMatch[1]}`;
    const triMatch = /(\d+)\D*trimestre/i.exec(label);
    if (triMatch) return `T${triMatch[1]}`;
    return label.slice(0, 10).trim();
}

function buildDropdownLabel(
    rawPeriod: RawApiPeriod,
    baseLabel: string,
    isReleve: boolean,
    parentLabelByCode: Record<string, string>,
    releveIndexMap: Record<string, number>
): string {
    if (!isReleve) return baseLabel;
    const prefix = getBasePeriodPrefix(rawPeriod.codePeriode);
    const parentTag = getShortPeriodTag(parentLabelByCode[prefix]);
    const index = releveIndexMap[rawPeriod.codePeriode] ?? 1;
    return parentTag ? `Relevé ${index} · ${parentTag}` : `Relevé ${index}`;
}

export function resolveGradesV2(
    raw: RawApiGradesResponse,
    getColor: (code: string) => string
): GradesV2Data {
    const parametrage = resolveParametrage(raw.parametrage);
    const allNotes = Array.isArray(raw.notes) ? raw.notes : [];
    const rawPeriods = Array.isArray(raw.periodes) ? raw.periodes : [];

    const parentLabelByCode: Record<string, string> = {};
    const releveCountByParent: Record<string, number> = {};
    const releveIndexMap: Record<string, number> = {};

    for (const p of rawPeriods) {
        const isReleve = /R\d+$/i.test(p.codePeriode);
        if (!p.annuel && !isReleve) {
            parentLabelByCode[p.codePeriode] = cleanRawText(p.periode);
        } else if (isReleve) {
            const prefix = getBasePeriodPrefix(p.codePeriode);
            releveCountByParent[prefix] = (releveCountByParent[prefix] ?? 0) + 1;
            releveIndexMap[p.codePeriode] = releveCountByParent[prefix];
        }
    }

    const periods: PeriodV2[] = [];
    const periodsByCode: Record<string, PeriodV2> = {};

    for (const rawPeriod of rawPeriods) {
        const code = cleanRawText(rawPeriod.codePeriode);
        if (!code) continue;

        const isAnnual = Boolean(rawPeriod.annuel);
        const isReleve = /R\d+$/i.test(code);
        const baseLabel = cleanRawText(rawPeriod.periode) || code;
        const periodNotes = getNotesForPeriod(rawPeriod, allNotes, isReleve);
        const rawDisciplines = rawPeriod.ensembleMatieres?.disciplines ?? [];

        const groups: DisciplineGroupV2[] = [];
        const groupById: Record<number, DisciplineGroupV2> = {};
        let currentGroup: DisciplineGroupV2 | null = null;
        let standaloneGroup: DisciplineGroupV2 | null = null;

        const disciplineByCode: Record<string, DisciplineV2> = {};
        const subMetaByKey: Record<string, RawApiDiscipline> = {};

        const ensureStandaloneGroup = () => {
            if (!standaloneGroup) {
                standaloneGroup = {
                    id: `standalone-${code}`,
                    libelle: "Enseignements",
                    isNamedGroup: false,
                    realAverage: null,
                    classAverage: null,
                    minAverage: null,
                    maxAverage: null,
                    disciplines: [],
                };
                groups.push(standaloneGroup);
            }
            return standaloneGroup;
        };

        for (let i = 0; i < rawDisciplines.length; i += 1) {
            const rawDisc = rawDisciplines[i];
            const discCode = cleanRawText(rawDisc.codeMatiere);
            const subCode = cleanRawText(rawDisc.codeSousMatiere);
            const discName = cleanRawText(rawDisc.discipline) || discCode || "Matière";

            if (rawDisc.groupeMatiere) {
                const gid = rawDisc.id ?? -(i + 1);
                const group: DisciplineGroupV2 = {
                    id: `group-${code}-${gid}`,
                    libelle: discName,
                    isNamedGroup: true,
                    realAverage: null,
                    classAverage: parseFrenchNumber(rawDisc.moyenneClasse),
                    minAverage: parseFrenchNumber(rawDisc.moyenneMin),
                    maxAverage: parseFrenchNumber(rawDisc.moyenneMax),
                    disciplines: [],
                };
                currentGroup = group;
                if (typeof rawDisc.id === "number") {
                    groupById[rawDisc.id] = group;
                }
                groups.push(group);
                continue;
            }

            if (rawDisc.sousMatiere && subCode) {
                const parent = disciplineByCode[discCode];
                if (parent) {
                    const teachers = (rawDisc.professeurs ?? [])
                        .map((t) => cleanRawText(t.nom))
                        .filter(Boolean);
                    const subEffectif = rawDisc.effectif ?? 0;
                    const subRank =
                        parametrage.showRank &&
                        typeof rawDisc.rang === "number" &&
                        rawDisc.rang > 0 &&
                        subEffectif > 0 &&
                        rawDisc.rang <= subEffectif
                            ? rawDisc.rang
                            : null;
                    const sub: SubDisciplineV2 = {
                        id: rawDisc.id ?? -(i + 1),
                        code: subCode,
                        parentCode: discCode,
                        libelle: discName,
                        realAverage: parseFrenchNumber(rawDisc.moyenne),
                        classAverage: parseFrenchNumber(rawDisc.moyenneClasse),
                        minAverage: parseFrenchNumber(rawDisc.moyenneMin),
                        maxAverage: parseFrenchNumber(rawDisc.moyenneMax),
                        workforce: subEffectif,
                        rank: subRank,
                        teachers,
                        grades: [],
                    };
                    parent.subDisciplines.push(sub);
                    subMetaByKey[makeSubKey(discCode, subCode)] = rawDisc;
                }
                continue;
            }

            const rawCoef = parseFrenchNumber(rawDisc.coef);
            const effectif = rawDisc.effectif ?? 0;
            const rank =
                parametrage.showRank &&
                typeof rawDisc.rang === "number" &&
                rawDisc.rang > 0 &&
                effectif > 0 &&
                rawDisc.rang <= effectif
                    ? rawDisc.rang
                    : null;

            const disc: DisciplineV2 = {
                id: rawDisc.id ?? -(i + 1),
                code: discCode,
                libelle: discName,
                color: getColor(discCode),
                coef: rawCoef !== null && rawCoef >= 0 ? rawCoef : 1,
                option: rawDisc.option ?? 0,
                realAverage: parseFrenchNumber(rawDisc.moyenne),
                classAverage: parseFrenchNumber(rawDisc.moyenneClasse),
                minAverage: parseFrenchNumber(rawDisc.moyenneMin),
                maxAverage: parseFrenchNumber(rawDisc.moyenneMax),
                workforce: effectif,
                rank,
                teachers: (rawDisc.professeurs ?? [])
                    .map((t) => cleanRawText(t.nom))
                    .filter(Boolean),
                appreciations: buildAppreciations(rawDisc, raw.parametrage),
                classAppreciation: decodeBase64Safe(rawDisc.appreciationClasse),
                subDisciplines: [],
                grades: [],
                streakCount: 0,
            };

            disciplineByCode[discCode] = disc;

            const explicitGroup =
                rawDisc.idGroupeMatiere && rawDisc.idGroupeMatiere > 0
                    ? groupById[rawDisc.idGroupeMatiere]
                    : undefined;
            if (explicitGroup) {
                explicitGroup.disciplines.push(disc);
            } else if (currentGroup) {
                currentGroup.disciplines.push(disc);
            } else {
                ensureStandaloneGroup().disciplines.push(disc);
            }
        }

        // Attach notes (creating fallback discipline for orphan codes)
        periodNotes.forEach((rawNote, nIdx) => {
            const discCode = cleanRawText(rawNote.codeMatiere);
            const subCode = cleanRawText(rawNote.codeSousMatiere);
            let parent = disciplineByCode[discCode];

            if (!parent) {
                parent = {
                    id: -(10000 + nIdx),
                    code: discCode,
                    libelle: cleanRawText(rawNote.libelleMatiere) || discCode || "Autre",
                    color: getColor(discCode),
                    coef: 1,
                    option: 0,
                    realAverage: null,
                    classAverage: null,
                    minAverage: null,
                    maxAverage: null,
                    workforce: 0,
                    rank: null,
                    teachers: [],
                    appreciations: [],
                    classAppreciation: "",
                    subDisciplines: [],
                    grades: [],
                    streakCount: 0,
                };
                disciplineByCode[discCode] = parent;
                ensureStandaloneGroup().disciplines.push(parent);
            }

            const sub = subCode
                ? parent.subDisciplines.find((s) => s.code === subCode)
                : undefined;
            const subName =
                sub?.libelle ||
                cleanRawText(subMetaByKey[makeSubKey(discCode, subCode)]?.discipline) ||
                subCode;
            const teachers =
                sub && sub.teachers.length > 0 ? sub.teachers : parent.teachers;

            const grade = buildGradeV2(
                rawNote,
                nIdx,
                parent.libelle,
                subName,
                teachers,
                parent.color,
                parametrage
            );

            parent.grades.push(grade);
            if (sub) {
                sub.grades.push(grade);
            }
        });

        const allDiscs = groups.flatMap((g) => g.disciplines);

        // Compute discipline & sub-discipline averages (preferring weighted calculation)
        for (const d of allDiscs) {
            d.grades.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
            const computed = computeWeightedGradesAverage(
                d.grades,
                parametrage.moyenneSur
            );
            if (computed !== null) {
                d.realAverage = computed;
            }
            for (const sub of d.subDisciplines) {
                sub.grades.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
                const subComputed = computeWeightedGradesAverage(
                    sub.grades,
                    parametrage.moyenneSur
                );
                if (subComputed !== null) {
                    sub.realAverage = subComputed;
                }
            }
        }

        // Compute group averages
        for (const g of groups) {
            g.realAverage = computeWeightedField(
                g.disciplines.map((d) => ({ value: d.realAverage, coef: d.coef }))
            );
            if (g.classAverage === null) {
                g.classAverage = computeWeightedField(
                    g.disciplines.map((d) => ({ value: d.classAverage, coef: d.coef }))
                );
            }
            if (g.minAverage === null) {
                g.minAverage = computeWeightedField(
                    g.disciplines.map((d) => ({ value: d.minAverage, coef: d.coef }))
                );
            }
            if (g.maxAverage === null) {
                g.maxAverage = computeWeightedField(
                    g.disciplines.map((d) => ({ value: d.maxAverage, coef: d.coef }))
                );
            }
        }

        // Streaks & badges on unique top-level disciplines only
        const globalStreakScore = applyStreaksToDisciplines(
            allDiscs,
            parametrage.moyenneSur
        );
        applyBadgesToDisciplines(allDiscs, parametrage.moyenneSur);

        // General average & class spread (guard against bogus ED placeholder numbers)
        const em = rawPeriod.ensembleMatieres;
        const computedGeneral = computeWeightedField(
            allDiscs.map((d) => ({ value: d.realAverage, coef: d.coef }))
        );
        const rawEmGen = parseFrenchNumber(em?.moyenneGenerale);
        const realGeneralAverage =
            computedGeneral !== null
                ? computedGeneral
                : parametrage.showGeneralAverage && rawEmGen !== null && rawEmGen > 0
                  ? rawEmGen
                  : null;

        const emMin = parseFrenchNumber(em?.moyenneMin);
        const emClass = parseFrenchNumber(em?.moyenneClasse);
        const emMax = parseFrenchNumber(em?.moyenneMax);
        const hasEvaluatedDisc = allDiscs.some((d) => d.realAverage !== null);

        const useEmSpread =
            parametrage.showGeneralAverage &&
            hasEvaluatedDisc &&
            isValidClassSpread(emMin, emClass, emMax);

        // Do not approximate period-level class stats from subjects (groups/spés differ by student)
        const classAverage = useEmSpread ? emClass : null;
        const minAverage = useEmSpread ? emMin : null;
        const maxAverage = useEmSpread ? emMax : null;

        const hasAnyAverage = allDiscs.some((d) => d.realAverage !== null);
        // Drop empty Relevé / empty Année periods from dropdown clutter
        if ((isReleve || isAnnual) && periodNotes.length === 0 && !hasAnyAverage) {
            continue;
        }

        const allGradesChronological = allDiscs
            .flatMap((d) => d.grades)
            .sort((a, b) => {
                const pubA = a.dateSaisie || a.date;
                const pubB = b.dateSaisie || b.date;
                return (
                    pubB.localeCompare(pubA) ||
                    b.date.localeCompare(a.date) ||
                    b.id - a.id
                );
            });

        const periodV2: PeriodV2 = {
            code,
            label: baseLabel,
            dropdownLabel: buildDropdownLabel(
                rawPeriod,
                baseLabel,
                isReleve,
                parentLabelByCode,
                releveIndexMap
            ),
            isAnnual,
            isReleve,
            isExamPeriod: Boolean(rawPeriod.examenBlanc),
            isClosed: Boolean(rawPeriod.cloture),
            dateDebut: cleanRawText(rawPeriod.dateDebut),
            dateFin: cleanRawText(rawPeriod.dateFin),
            dateConseil: parseIsoDateSafe(rawPeriod.dateConseil)
                ? cleanRawText(rawPeriod.dateConseil)
                : null,
            heureConseil: cleanRawText(rawPeriod.heureConseil) || null,
            dateCalcul: cleanRawText(em?.dateCalcul),
            headTeachers: splitTeachers(em?.nomPP),
            principalName: cleanRawText(em?.nomCE),
            councilDecision: decodeBase64Safe(em?.mention || em?.decisionDuConseil),
            realGeneralAverage,
            classAverage,
            minAverage,
            maxAverage,
            globalStreakScore,
            totalGradesCount: allGradesChronological.length,
            groups,
            allGradesChronological,
        };

        periods.push(periodV2);
        periodsByCode[code] = periodV2;
    }

    // Order: main periods, relevés, then annual at the end
    const orderedPeriods = [
        ...periods.filter((p) => !p.isAnnual),
        ...periods.filter((p) => p.isAnnual),
    ];

    const today = getTodayIso();
    const regularPeriods = orderedPeriods.filter((p) => !p.isAnnual && !p.isReleve);
    const inRange = regularPeriods.filter((p) =>
        isDateInRange(today, p.dateDebut, p.dateFin)
    );
    const defaultPeriod =
        inRange.find((p) => !p.isClosed) ??
        inRange[0] ??
        regularPeriods.find(
            (p) => p.totalGradesCount > 0 || p.realGeneralAverage !== null
        ) ??
        regularPeriods[0] ??
        orderedPeriods[0] ??
        null;

    return {
        periods: orderedPeriods,
        periodsByCode,
        defaultPeriodCode: defaultPeriod?.code ?? null,
        parametrage,
    };
}

/* -------------------------------------------------------------------------- */
/*                       Coexisting Simulation Engine                         */
/* -------------------------------------------------------------------------- */

function toCalculableSim(sim: SimulatedGradeV2): CalculableGrade {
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
    realGrades: ReadonlyArray<GradeV2>,
    sims: ReadonlyArray<SimulatedGradeV2>,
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
    period: PeriodV2 | null | undefined,
    periodSims: ReadonlyArray<SimulatedGradeV2>,
    targetScale: number
): PeriodSimulationStats {
    const empty: PeriodSimulationStats = {
        period: { real: period?.realGeneralAverage ?? null, simulated: null, delta: null, simCount: 0 },
        simulatedStreak: null,
        streakDelta: null,
        byGroup: {},
        byDiscipline: {},
        bySubDiscipline: {},
    };
    if (!period || periodSims.length === 0) return empty;

    const simsByDisc: Record<string, SimulatedGradeV2[]> = {};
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

    const clonedDiscs: DisciplineV2[] = period.groups.flatMap((g) =>
        g.disciplines.map((d) => {
            const discSims = simsByDisc[d.code] ?? [];
            const clonedReal: GradeV2[] = d.grades.map((gr) => ({
                ...gr,
                actionOnStreak: "nothing",
            }));
            const clonedSims: GradeV2[] = discSims.map((sim, sIdx) => ({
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

export function previewSimulationImpact(
    period: PeriodV2 | null | undefined,
    existingPeriodSims: ReadonlyArray<SimulatedGradeV2>,
    candidate: Omit<SimulatedGradeV2, "id" | "libelle" | "isSimulation"> | null,
    targetScale: number
): SimulationImpact {
    if (!period || !candidate) {
        return {
            disciplineReal: null,
            disciplineSimulated: null,
            disciplineDelta: null,
            generalReal: period?.realGeneralAverage ?? null,
            generalSimulated: null,
            generalDelta: null,
        };
    }

    const tempSim: SimulatedGradeV2 = {
        ...candidate,
        id: "__preview__",
        libelle: "__preview__",
        isSimulation: true,
    };
    const stats = computePeriodSimulationStats(
        period,
        [...existingPeriodSims, tempSim],
        targetScale
    );
    const discProj = stats.byDiscipline[candidate.disciplineCode];

    return {
        disciplineReal: discProj?.real ?? null,
        disciplineSimulated: discProj?.simulated ?? null,
        disciplineDelta: discProj?.delta ?? null,
        generalReal: stats.period.real,
        generalSimulated: stats.period.simulated,
        generalDelta: stats.period.delta,
    };
}

/* -------------------------------------------------------------------------- */
/*                       Validation, Hydration & Hook                         */
/* -------------------------------------------------------------------------- */

export const gradesV2QueryKey = (userId: string | number | undefined) =>
    [...queryKeys.gradesRoot, "v2", userId] as const;

function isValidRawGradesV2(data: unknown): data is RawApiGradesResponse {
    if (!isPlainObject(data)) return false;
    return Array.isArray(data.periodes) && Array.isArray(data.notes);
}

function isGradesV2Empty(data: RawApiGradesResponse): boolean {
    return data.periodes.length === 0 && data.notes.length === 0;
}

function registerTopLevelSubjects(raw: RawApiGradesResponse): void {
    const store = useSubjectStore.getState();
    const seen = new Set<string>();

    for (const period of raw.periodes ?? []) {
        const list = period.ensembleMatieres?.disciplines ?? [];
        for (const d of list) {
            if (d.groupeMatiere || d.sousMatiere) continue;
            const code = cleanRawText(d.codeMatiere);
            if (!code || seen.has(code)) continue;
            seen.add(code);
            const teachers = (d.professeurs ?? [])
                .map((t) => cleanRawText(t.nom))
                .filter(Boolean);
            store.registerSubject({
                code,
                name: cleanRawText(d.discipline) || code,
                teachers,
            });
        }
    }
}

export function findHydratedGradeV2(
    data: GradesV2Data | null | undefined,
    params: LegacyGradeParams | undefined
): { grade: GradeV2; discipline: DisciplineV2 } | null {
    const target = params?.gradeData;
    if (!data || !target) return null;

    const searchPeriods = data.periods.filter((p) => !p.isReleve && !p.isAnnual);
    const periodsToScan = searchPeriods.length > 0 ? searchPeriods : data.periods;

    for (const period of periodsToScan) {
        for (const group of period.groups) {
            for (const disc of group.disciplines) {
                for (const g of disc.grades) {
                    if (typeof target.id === "number" && g.id === target.id) {
                        return { grade: g, discipline: disc };
                    }
                    const sameDisc =
                        !target.codes?.discipline ||
                        g.disciplineCode === target.codes.discipline;
                    const sameTitle =
                        Boolean(target.libelle) && g.libelle === target.libelle;
                    const sameDate = !target.date || g.date === target.date;
                    if (sameDisc && sameTitle && sameDate) {
                        return { grade: g, discipline: disc };
                    }
                }
            }
        }
    }
    return null;
}

export function useGradesV2(token?: string | null) {
    const queryClient = useQueryClient();
    const {
        userId,
        token: activeToken,
        isEnabled,
        isRestoring,
        isBooting,
    } = useAccountQueryContext(token);
    const { isDark, officialVersion } = useSubjectColorDependencies();

    const query = useQuery<RawApiGradesResponse>({
        queryKey: gradesV2QueryKey(userId),
        queryFn: async ({ signal }) => {
            const raw = (await fetchGradesRaw({
                token: activeToken!,
                userId,
                signal,
            })) as RawApiGradesResponse | null;
            if (!raw) {
                return { periodes: [], notes: [] };
            }
            syncGradesBaselineFromForeground(raw.notes as never);
            registerTopLevelSubjects(raw);
            return raw;
        },
        enabled: isEnabled,
    });

    // Ensure subjects are registered on cold start from MMKV-persisted cache
    useEffect(() => {
        if (query.data && isValidRawGradesV2(query.data)) {
            registerTopLevelSubjects(query.data);
        }
    }, [query.data]);

    const state = useMemo<FeatureState<RawApiGradesResponse>>(
        () =>
            resolveFeatureState<RawApiGradesResponse>({
                feature: "grades",
                data: query.data,
                isLoading: query.isLoading,
                isPending: query.isPending,
                isFetching: query.isFetching,
                isRefetching: query.isRefetching,
                isPaused: query.fetchStatus === "paused",
                isError: query.isError,
                error: query.error,
                isRestoring,
                isBooting,
                validate: isValidRawGradesV2,
                isEmpty: isGradesV2Empty,
            }),
        [
            query.data,
            query.isLoading,
            query.isPending,
            query.isFetching,
            query.isRefetching,
            query.fetchStatus,
            query.isError,
            query.error,
            isRestoring,
            isBooting,
        ]
    );

    useEffect(() => {
        if (state.errorKind === "corrupted" && query.data !== undefined) {
            queryClient.removeQueries({
                queryKey: gradesV2QueryKey(userId),
                exact: true,
            });
        }
    }, [state.errorKind, query.data, queryClient, userId]);

    const data = useMemo<GradesV2Data | null>(() => {
        if (!state.data || !isValidRawGradesV2(state.data)) return null;
        return resolveGradesV2(state.data, getStoreSubjectColor);
        // isDark & officialVersion keep live subject colors reactive
    }, [state.data, isDark, officialVersion]);

    return {
        ...query,
        data,
        state,
        isLoading: state.status === "loading",
    };
}
