// Raw API types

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

// Resolved types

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
    up_the_streak: { label: "Fait grimper ta streak" },
};

export interface EvalLevel {
    label: string;
    color: string;
}

export interface Skill {
    id: string;
    name: string;
    description: string;
    levelValue: number;
    levelLabel: string;
    levelColor: string;
}

export interface Grade {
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
    skills: Skill[];
    actionOnStreak: "up" | "previous_up" | "nothing";
    badges: GradeBadgeId[];
    teachers: string[];
    disciplineColor: string;
}

export interface SubDiscipline {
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
    grades: Grade[];
}

export interface Discipline {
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
    subDisciplines: SubDiscipline[];
    grades: Grade[];
    streakCount: number;
}

export interface DisciplineGroup {
    id: string;
    libelle: string;
    isNamedGroup: boolean;
    realAverage: number | null;
    classAverage: number | null;
    minAverage: number | null;
    maxAverage: number | null;
    disciplines: Discipline[];
}

export interface Period {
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
    groups: DisciplineGroup[];
    allGradesChronological: Grade[];
}

export interface GradesParametrage {
    moyenneSur: number;
    showGeneralAverage: boolean;
    showRank: boolean;
    showCompetencies: boolean;
    evalLevels: Record<string, EvalLevel>;
}

export interface GradesData {
    periods: Period[];
    periodsByCode: Record<string, Period>;
    defaultPeriodCode: string | null;
    parametrage: GradesParametrage;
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

export interface GradeDetailsRouteParams {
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

// Legacy API & validation types (notifications / raw fetchers / tests)

export interface ApiGrade {
    id?: number;
    codeMatiere: string;
    codePeriode: string;
    devoir: string;
    libelleMatiere: string;
    date: string;
    dateSaisie?: string;
    coef: string;
    noteSur: string;
    valeur: string;
    nonSignificatif: boolean;
    moyenneClasse: string;
    minClasse: string;
    maxClasse: string;
    elementsProgramme: Array<{
        descriptif: string;
        valeur: number;
        libelleCompetence: string;
    }>;
    typeDevoir: string;
}

export interface ApiDiscipline {
    codeMatiere: string;
    discipline: string;
    moyenneClasse: string;
    moyenneMin: string;
    moyenneMax: string;
    coef: number;
    groupeMatiere: boolean;
    sousMatiere: boolean;
    effectif: number;
    rang: number;
    professeurs?: Array<{ nom: string }>;
    appreciationClasse?: string;
    appreciations?: string[];
}

export interface ApiPeriod {
    annuel: boolean;
    codePeriode: string;
    periode: string;
    ensembleMatieres: { disciplines: ApiDiscipline[] };
    dateDebut: string;
    dateFin: string;
    cloture: boolean;
}

export interface ApiGradesResponse {
    periodes: ApiPeriod[];
    notes: ApiGrade[];
}

export interface GradeAverageDatas {
    classAverage: number | null;
    minAverage: number | null;
    maxAverage: number | null;
    userAverage: number | null;
}

export interface FormattedGrade {
    libelle: string;
    notSignificant: boolean;
    date: string;
    isExam: boolean;
    homeworkType: string;
    disciplineName: string;
    codes: { period: string; discipline: string };
    data: {
        coef: number;
        classAverage: number | null;
        outOf: number | null;
        classMax: number | null;
        classMin: number | null;
        grade: number | null;
    };
    skills: Array<{ name: string; description: string; value: SkillLevel | null }>;
    onlySkills: boolean;
    actionOnStreak?: "up" | "down" | "equal" | "nothing" | "previous up";
    badges: string[];
    isSimulation?: boolean;
}
export type SkillLevel = { label: string; color: string };

export interface FormattedDiscipline {
    code: string;
    libelle: string;
    color?: string;
    averageDatas: GradeAverageDatas;
    coef: number;
    isDisciplineGroup: boolean;
    isSubDisciplines: boolean;
    workforce: number;
    rank: number;
    teachers?: string[][];
    grades: FormattedGrade[];
    streakCount?: number;
}

export interface FormattedDisciplineGroup extends FormattedDiscipline {
    disciplines: FormattedDiscipline[];
    disciplineCodes: string[];
}

export interface FormattedPeriod {
    periodName: string;
    globalStreakScore?: number;
    groups: (FormattedDiscipline | FormattedDisciplineGroup)[];
}
export interface PeriodInfos {
    periodName: "string";
    periodCode: "string";
}

export interface LastGrade {
    libelle: string;
    date: string;
    disciplineName: string;
    disciplineColor?: string;
    codes: { period: string; discipline: string };
    data: {
        coef: number;
        outOf: number | null;
        grade: number | null;
    };
}

export type ResolvedGrades = Record<string, FormattedPeriod> & {
    lastGrades?: LastGrade[];
};

export interface SimulatedGrade {
    id: string;
    disciplineCode: string;
    periodCode: string;
    libelle: string;
    grade: number;
    outOf: number;
    coef: number;
    isSimulation: true;
    subDisciplineCode?: string;
    classAverage?: number;
}

export interface BestGradeProps {
    size?: number;
    width?: number | string;
    height?: number | string;
    color?: string;
    fill?: string;
}

export type SimpleFlammeProps = BestGradeProps;
