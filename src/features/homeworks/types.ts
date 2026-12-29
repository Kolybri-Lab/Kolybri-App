export interface HomeworkDiscipline {
    name: string;
    code?: string;
    teacher?: string;
    color?: string;
    textColor?: string;
}

export interface HomeworkDocument {
    fileId: number | string;
    fileName: string;
    fileType: string;
    taille?: number;
}

export interface RawHomeworkDocument {
    id?: number | string;
    fileId?: number | string;
    libelle?: string;
    nom?: string;
    fileName?: string;
    type?: string;
    fileType?: string;
    taille?: number;
}

export interface HomeworkContent {
    content: string | null;
    renderHtml?: string;
    joinedDocuments: RawHomeworkDocument[];
}

export interface Homework {
    id: number;
    date: string;
    discipline: HomeworkDiscipline;
    homeworksContent: HomeworkContent;
    plainText: string;
    isDone: "done" | "todo";
    loadingState?: "idle" | "loading" | "error";
    isEvaluation: boolean;
    isCustom: boolean;
    givenOn: string;
    returnOnline: boolean | null;
    student: { class: string; classCode: string } | null;
    courseContent: string | null;
    decodedHTMLCourseContent: string;
    decodedHTMLHomework: string;
    customHomeworkMd5Key: string | null;
}

export interface FormattedDate {
    long: string;
    contracted: [string, string];
    isEvaluation: boolean;
    totalEvaluations?: number;
    allTasksCompleted: boolean;
}

export interface ShortDateParts {
    long: string;
    dayShort: string;
    dayNum: string;
}

export type ResolvedHomeworks = Record<string, Homework[]> & {
    formatedDates: Record<string, FormattedDate>;
};

export interface ApiHomework {
    entityCode: string;
    entityLibelle: string;
    entityType: string;
    matiere: string;
    codeMatiere: string;
    nomProf: string;
    id: number;
    interrogation: boolean;
    blogActif?: boolean;
    nbJourMaxRenduDevoir?: number;
    aFaire?: {
        contenu?: string;
        documents?: any[];
        effectue: boolean;
        rendreEnLigne: boolean | null;
        donneLe: string;
        contenuDeSeance?: {
            contenu?: string;
        };
    };
    contenuDeSeance?: {
        contenu?: string;
    };
}

export interface ApiHomeworkSummary {
    matiere: string;
    codeMatiere: string;
    aFaire: boolean;
    idDevoir: number;
    documentsAFaire: boolean;
    donneLe: string;
    effectue: boolean;
    interrogation: boolean;
    rendreEnLigne: boolean;
}

export type ApiHomeworksOverviewResponse = Record<string, ApiHomeworkSummary[]>;

export interface ApiHomeworksDetailsResponse {
    date: string;
    matieres: ApiHomework[];
}
