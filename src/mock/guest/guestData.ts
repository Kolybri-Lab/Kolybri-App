import { useAuthStore } from "@/hooks/useAuthStore";
import { useErrorStore } from "@/hooks/useErrorStore";
import { applyAccountSession, bumpSessionEpoch } from "@/services/auth";
import { saveSession } from "@/storage";
import base64Handler from "@/utils/handleBase64";
import dayjs from "dayjs";
import isoWeek from "dayjs/plugin/isoWeek";

dayjs.extend(isoWeek);

import { GUEST_CREDENTIALS } from "@/constants/config";
import {
    mockGrades,
    mockHomeworks,
    mockLogin,
    mockMessageDetail,
    mockMessagesFolder,
    mockMessagesReceivedPage1,
    mockMessagesReceivedPage2,
    mockMessagesReceivedPage3,
    mockTimetable,
} from "./json";

interface GuestOverrides {
    timetableEmpty: boolean;
    gradesEmpty: boolean;
    homeworksEmpty: boolean;
    activeTestCourse: boolean;
    hiddenCurrentCourse: boolean;
    gradesError: boolean;
    timetableError: boolean;
    homeworksError: boolean;
    messagingError: boolean;
}

let guestOverrides: GuestOverrides = {
    timetableEmpty: false,
    gradesEmpty: false,
    homeworksEmpty: false,
    activeTestCourse: false,
    hiddenCurrentCourse: false,
    gradesError: false,
    timetableError: false,
    homeworksError: false,
    messagingError: false,
};

export const getGuestOverrides = () => guestOverrides;

export const setGuestTimetableEmpty = (empty: boolean) => {
    guestOverrides.timetableEmpty = empty;
};

export const resetGuestTimetable = () => {
    guestOverrides.timetableEmpty = false;
    guestOverrides.activeTestCourse = false;
    guestOverrides.hiddenCurrentCourse = false;
};

const isVisibleCourse = (c: any) =>
    !c.isAnnule && c.typeCours !== "CONGE" && c.typeCours !== "PERMANENCE";

const isActiveCourseAt = (c: any, nowStr: string) =>
    Boolean(
        c.start_date &&
        c.end_date &&
        c.start_date <= nowStr &&
        c.end_date >= nowStr &&
        !c.isTestCourse &&
        isVisibleCourse(c)
    );

export const toggleGuestActiveCourse = () => {
    if (guestOverrides.activeTestCourse) {
        guestOverrides.activeTestCourse = false;
        return;
    }
    if (guestOverrides.hiddenCurrentCourse) {
        guestOverrides.hiddenCurrentCourse = false;
        return;
    }

    const now = dayjs();
    const nowStr = now.format("YYYY-MM-DD HH:mm");
    const rawShifted = getShiftedTimetable();
    const courses = rawShifted.data || [];
    const hasActiveNow = courses.some((c: any) => isActiveCourseAt(c, nowStr));

    if (hasActiveNow) {
        guestOverrides.hiddenCurrentCourse = true;
    } else {
        guestOverrides.activeTestCourse = true;
    }
};

export const setGuestGradesEmpty = (empty: boolean) => {
    guestOverrides.gradesEmpty = empty;
};

export const resetGuestGrades = () => {
    guestOverrides.gradesEmpty = false;
};

export const setGuestHomeworksEmpty = (empty: boolean) => {
    guestOverrides.homeworksEmpty = empty;
};

export const resetGuestHomeworks = () => {
    guestOverrides.homeworksEmpty = false;
};

interface GuestNotificationSimulations {
    injectedGrades: any[];
    modifiedFirstGradeValue: string | null;
    injectedMessages: any[];
    injectedHomeworks: Record<string, any[]>;
    cancelledCourseIds: number[];
}

let guestNotificationSimulations: GuestNotificationSimulations = {
    injectedGrades: [],
    modifiedFirstGradeValue: null,
    injectedMessages: [],
    injectedHomeworks: {},
    cancelledCourseIds: [],
};

let simulationSeq = 1;

export const injectGuestNewGrade = () => {
    const seq = simulationSeq++;
    const today = dayjs().format("YYYY-MM-DD");
    guestNotificationSimulations.injectedGrades.push({
        id: 900000 + seq,
        devoir: `DS Test Notification #${seq}`,
        codePeriode: "A002",
        codeMatiere: "MATHS",
        libelleMatiere: "MATHEMATIQUES",
        codeSousMatiere: "",
        typeDevoir: "Devoir surveillé",
        enLettre: false,
        commentaire: "",
        uncSujet: "",
        uncCorrige: "",
        date: today,
        dateSaisie: today,
        coef: "2",
        noteSur: "20",
        valeur: "17,5",
        valeurisee: false,
        nonSignificatif: false,
        moyenneClasse: "13,20",
        minClasse: "7,00",
        maxClasse: "19,00",
        elementsProgramme: [],
    });
};

export const injectGuestModifiedGrade = () => {
    const seq = simulationSeq++;
    const score = 14 + (seq % 6);
    guestNotificationSimulations.modifiedFirstGradeValue = `${score},5`;
};

export const injectGuestNewMessage = (read = false) => {
    const seq = simulationSeq++;
    guestNotificationSimulations.injectedMessages.unshift({
        id: 800000 + seq,
        mtype: "received",
        read,
        idDossier: -1,
        idClasseur: 0,
        transferred: false,
        answered: false,
        canAnswer: true,
        to_cc_cci: "to",
        subject: `Message Test #${seq}`,
        date: dayjs().format("YYYY-MM-DD HH:mm:ss"),
        files: [],
        from: {
            id: 400 + seq,
            civilite: "M.",
            prenom: "Jean",
            nom: "Dupont",
            role: "P",
        },
    });
};

export const injectGuestNewHomework = () => {
    const seq = simulationSeq++;
    const targetDate = dayjs().add(2, "day").format("YYYY-MM-DD");
    const list = guestNotificationSimulations.injectedHomeworks[targetDate] || [];
    list.push({
        matiere: "PHYSIQUE-CHIMIE",
        codeMatiere: "PH-CH",
        aFaire: true,
        idDevoir: 700000 + seq,
        documentsAFaire: false,
        donneLe: dayjs().format("YYYY-MM-DD"),
        effectue: false,
        interrogation: seq % 2 === 0,
        rendreEnLigne: false,
    });
    guestNotificationSimulations.injectedHomeworks[targetDate] = list;
};

export const injectGuestCancelledCourse = () => {
    const courses = (mockTimetable.data || []).filter(
        (c: any) => c.id > 0 && c.typeCours !== "CONGE" && !c.isAnnule
    );
    const nextToCancel = courses.find(
        (c: any) => !guestNotificationSimulations.cancelledCourseIds.includes(c.id)
    );
    if (nextToCancel) {
        guestNotificationSimulations.cancelledCourseIds.push(nextToCancel.id);
    }
};

export const resetGuestNotificationsSimulations = () => {
    guestNotificationSimulations = {
        injectedGrades: [],
        modifiedFirstGradeValue: null,
        injectedMessages: [],
        injectedHomeworks: {},
        cancelledCourseIds: [],
    };
};

export const setGuestFeatureError = (
    feature: "grades" | "timetable" | "homeworks" | "messaging" | "all",
    enabled: boolean
) => {
    if (feature === "all") {
        guestOverrides.gradesError = enabled;
        guestOverrides.timetableError = enabled;
        guestOverrides.homeworksError = enabled;
        guestOverrides.messagingError = enabled;
        return;
    }
    guestOverrides[`${feature}Error`] = enabled;
};

export const resetAllGuestTests = () => {
    guestOverrides = {
        timetableEmpty: false,
        gradesEmpty: false,
        homeworksEmpty: false,
        activeTestCourse: false,
        hiddenCurrentCourse: false,
        gradesError: false,
        timetableError: false,
        homeworksError: false,
        messagingError: false,
    };
    resetGuestNotificationsSimulations();
};

export const getGuestData = (url: string, body?: any): any => {
    const messageDetailMatch = url.match(/\/messages\/(\d+)\.awp/);
    const dateRegex = /\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])/;
    const pageMatch = url.match(/[?&]page=(\d+)/);
    const requestedPage = pageMatch ? Number(pageMatch[1]) : 0;

    if (url.includes("/notes.awp")) {
        if (guestOverrides.gradesError) {
            throw { isNetworkError: true, message: "Erreur simulée (Notes)" };
        }
        if (guestOverrides.gradesEmpty) {
            return {
                code: 200,
                token: "guest_token",
                host: "HTTP200",
                data: {
                    notes: [],
                    periodes: [],
                    parametres: {},
                },
            };
        }
        const hasSimulations =
            guestNotificationSimulations.injectedGrades.length > 0 ||
            guestNotificationSimulations.modifiedFirstGradeValue !== null;
        if (!hasSimulations) {
            return mockGrades;
        }
        const baseNotes = (mockGrades.data?.notes || []).map(
            (n: any, idx: number) =>
                idx === 0 &&
                guestNotificationSimulations.modifiedFirstGradeValue !== null
                    ? {
                          ...n,
                          valeur: guestNotificationSimulations.modifiedFirstGradeValue,
                      }
                    : n
        );
        return {
            ...mockGrades,
            data: {
                ...mockGrades.data,
                notes: [
                    ...guestNotificationSimulations.injectedGrades,
                    ...baseNotes,
                ],
            },
        };
    }

    if (url.includes("/emploidutemps.awp")) {
        if (guestOverrides.timetableError) {
            throw {
                isNetworkError: true,
                message: "Erreur simulée (Emploi du temps)",
            };
        }
        return getShiftedTimetable(body?.dateDebut);
    }

    if (url.includes("verbe=put") || url.includes("/cahierdetexte.awp?verbe=put")) {
        return handleToggleHomework(body);
    }
    const dateMatch = url.match(dateRegex);
    if (url.includes("/cahierdetexte/") && dateMatch) {
        if (guestOverrides.homeworksError) {
            throw { isNetworkError: true, message: "Erreur simulée (Devoirs)" };
        }
        return getGuestHomeworksForDate(dateMatch[0]);
    }
    if (url.includes("/cahierdetexte.awp")) {
        if (guestOverrides.homeworksError) {
            throw { isNetworkError: true, message: "Erreur simulée (Devoirs)" };
        }
        if (guestOverrides.homeworksEmpty) {
            return {
                code: 200,
                token: "guest_token",
                host: "HTTP200",
                data: {},
            };
        }
        const mergedData: Record<string, any[]> = {
            ...getShiftedMockHomeworksData(),
        };
        const injectedDates = Object.keys(
            guestNotificationSimulations.injectedHomeworks
        );
        for (const date of injectedDates) {
            mergedData[date] = [
                ...(mergedData[date] || []),
                ...guestNotificationSimulations.injectedHomeworks[date],
            ];
        }
        return {
            ...mockHomeworks,
            data: mergedData,
        };
    }

    if (url.includes("/messages.awp")) {
        if (guestOverrides.messagingError) {
            throw {
                isNetworkError: true,
                message: "Erreur simulée (Messagerie)",
            };
        }
        return getGuestMessagesResponse(url, requestedPage);
    }

    // (messages/{messageId}.awp)
    if (messageDetailMatch) {
        const messageId = messageDetailMatch[1];
        return getGenericMessageDetail(messageId);
    }

    return null;
};

const formatLocalIsoDate = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
};

const getShiftedMockHomeworksData = (): Record<string, any[]> => {
    const rawData = (mockHomeworks?.data as Record<string, any[]> | undefined) || {};
    const sortedDates = Object.keys(rawData).sort();
    const shifted: Record<string, any[]> = {};
    const baseDate = new Date();
    baseDate.setHours(12, 0, 0, 0);

    sortedDates.forEach((origDate, idx) => {
        const target = new Date(baseDate);
        target.setDate(baseDate.getDate() + idx);
        shifted[formatLocalIsoDate(target)] = rawData[origDate];
    });

    return shifted;
};

const GUEST_HOMEWORK_DETAILS: Record<
    number,
    {
        prof: string;
        contentHtml: string;
        sessionHtml: string;
        docName?: string;
        docSize?: number;
        givenOffsetDays?: number;
    }
> = {
    2266: {
        prof: "M. Moreau A.",
        contentHtml:
            "<p>Faire les exercices <strong>12, 14 et 17 p. 118</strong> sur la dérivation et la tangente.</p><p>Rédiger proprement l'étude du signe de <em>f'(x)</em> pour chaque fonction.</p>",
        sessionHtml:
            "<p>Chapitre 4 : nombre dérivé et fonction dérivée. Démonstration des dérivées usuelles et exemples d'application.</p>",
        docName: "Fiche_derivation_exercices.pdf",
        docSize: 428600,
        givenOffsetDays: 2,
    },
    2941: {
        prof: "Mme Dubois L.",
        contentHtml:
            "<p>Relire l'acte I, scène 3 et préparer <strong>3 arguments</strong> pour le commentaire linéaire de vendredi.</p>",
        sessionHtml:
            "<p>Analyse de la scène d'exposition : registre dramatique et caractérisation des personnages.</p>",
        givenOffsetDays: 3,
    },
    3812: {
        prof: "Mme Chevalier S.",
        contentHtml:
            "<p><strong>Contrôle sur les ondes mécaniques et l'optique</strong> (durée : 1 h).</p><p>Revoir le cours, la fiche de révision ci-jointe et refaire l'exercice résolu en classe. Calculatrice autorisée.</p>",
        sessionHtml:
            "<p>Correction des exercices sur la célérité et la période. Bilan avant l'évaluation.</p>",
        docName: "Revisions_ondes_optique.pdf",
        docSize: 812400,
        givenOffsetDays: 5,
    },
    1662: {
        prof: "M. Lefebvre J.",
        contentHtml:
            "<p>Rédiger un paragraphe de <strong>150 mots</strong> sur le thème <em>Cities of the future</em> et déposer le document dans l'espace prévu.</p>",
        sessionHtml:
            "<p>Compréhension orale sur l'urbanisme durable et vocabulaire de la transition énergétique.</p>",
        givenOffsetDays: 3,
    },
    6513: {
        prof: "Mme Fontaine I.",
        contentHtml:
            "<p>Compléter la légende de la carte jointe sur l'Europe en 1914 et apprendre les dates clés du chapitre.</p>",
        sessionHtml:
            "<p>Les tensions diplomatiques en Europe à la veille de la Première Guerre mondiale.</p>",
        docName: "Carte_Europe_1914.pdf",
        docSize: 645200,
        givenOffsetDays: 4,
    },
    2427: {
        prof: "M. Lambert T.",
        contentHtml:
            "<p>Apprendre la liste de vocabulaire n° 5 et faire l'exercice 4 p. 76 sur le parfait.</p>",
        sessionHtml:
            "<p>Révision de la place du verbe dans la subordonnée et expression écrite guidée.</p>",
        givenOffsetDays: 4,
    },
    9555: {
        prof: "M. Girard N.",
        contentHtml:
            "<p>Lire le protocole expérimental ci-joint et répondre aux questions 1 et 2 avant la séance de TP.</p>",
        sessionHtml:
            "<p>Introduction à la structure cristalline : mailles simples et cubiques à faces centrées.</p>",
        docName: "Protocole_cristaux.pdf",
        docSize: 518900,
        givenOffsetDays: 6,
    },
    8725: {
        prof: "M. Petit V.",
        contentHtml:
            "<p>Mettre à jour le diagramme des exigences du projet et déposer le PDF sur la plateforme avant 18 h.</p>",
        sessionHtml:
            "<p>Revue de projet n° 2 : dimensionnement du moteur et choix du capteur de distance.</p>",
        docName: "Cahier_des_charges_robot.pdf",
        docSize: 1245800,
        givenOffsetDays: 5,
    },
    9578: {
        prof: "M. Moreau A.",
        contentHtml:
            "<p><strong>Interrogation courte</strong> sur les suites arithmétiques et géométriques (20 min).</p><p>Savoir retrouver le terme général et la somme des premiers termes.</p>",
        sessionHtml:
            "<p>Exercices d'application sur la monotonie des suites et les suites récurrentes.</p>",
        givenOffsetDays: 4,
    },
    2801: {
        prof: "Mme Fontaine I.",
        contentHtml:
            "<p>Choisir un sujet de débat en binôme sur la liberté d'expression et noter la problématique retenue.</p>",
        sessionHtml:
            "<p>Présentation des règles du débat argumenté et étude de deux cas pratiques.</p>",
        givenOffsetDays: 3,
    },
};

interface GuestPastDoc {
    id: number;
    libelle: string;
    type?: string;
    taille: number;
}

interface GuestPastEntry {
    id: number;
    matiere: string;
    codeMatiere: string;
    prof: string;
    interrogation?: boolean;
    homework?: {
        contentHtml: string;
        effectue: boolean;
        rendreEnLigne?: boolean;
        givenOffsetDays: number;
        documents?: GuestPastDoc[];
    };
    session?: {
        contentHtml: string;
        documents?: GuestPastDoc[];
    };
}

const GUEST_PAST_CAHIER_ENTRIES: Array<{
    daysAgo: number;
    entries: GuestPastEntry[];
}> = [
    {
        daysAgo: 1,
        entries: [
            {
                id: 91001,
                matiere: "MATHEMATIQUES",
                codeMatiere: "MATHS",
                prof: "M. Moreau A.",
                homework: {
                    contentHtml:
                        "<p>Terminer la fiche d'exercices <strong>n° 7 sur les fonctions dérivées</strong> (questions 1 à 5).</p>",
                    effectue: true,
                    givenOffsetDays: 3,
                    documents: [
                        {
                            id: 51001,
                            libelle: "Fiche_7_derivation.pdf",
                            type: "PDF",
                            taille: 384200,
                        },
                    ],
                },
                session: {
                    contentHtml:
                        "<p>Correction du problème sur les tangentes communes, puis étude de variations d'un polynôme du 3ᵉ degré. Bilan méthodologique distribué.</p>",
                    documents: [
                        {
                            id: 51002,
                            libelle: "Corrige_tangentes.pdf",
                            type: "PDF",
                            taille: 512400,
                        },
                        {
                            id: 51003,
                            libelle: "Methode_tableau_variations.pdf",
                            type: "PDF",
                            taille: 248900,
                        },
                    ],
                },
            },
            {
                id: 91002,
                matiere: "FRANCAIS",
                codeMatiere: "FRANC",
                prof: "Mme Dubois L.",
                session: {
                    contentHtml:
                        "<p>Lecture analytique de l'acte II, scène 4 : étude du quiproquo et de l'ironie dramatique. Prise de notes sur le diaporama projeté en classe.</p>",
                    documents: [
                        {
                            id: 51004,
                            libelle: "Diaporama_acte2_scene4.pdf",
                            type: "PDF",
                            taille: 1420800,
                        },
                    ],
                },
            },
            {
                id: 91003,
                matiere: "PHYSIQUE-CHIMIE",
                codeMatiere: "PH-CH",
                prof: "Mme Chevalier S.",
                interrogation: true,
                homework: {
                    contentHtml:
                        "<p><strong>Interrogation écrite</strong> sur la loi d'Ohm et les caractéristiques d'un dipôle (30 min). Revoir la fiche d'entraînement ci-jointe.</p>",
                    effectue: false,
                    givenOffsetDays: 5,
                    documents: [
                        {
                            id: 51005,
                            libelle: "Entrainement_electricite.pdf",
                            type: "PDF",
                            taille: 468300,
                        },
                    ],
                },
                session: {
                    contentHtml:
                        "<p>Rappel des lois des nœuds et des mailles, puis exercice corrigé sur le pont diviseur de tension.</p>",
                },
            },
        ],
    },
    {
        daysAgo: 2,
        entries: [
            {
                id: 91004,
                matiere: "HISTOIRE-GEOGRAPHIE",
                codeMatiere: "HI-GE",
                prof: "Mme Fontaine I.",
                homework: {
                    contentHtml:
                        "<p>Déposer le <strong>croquis légendé sur la métropolisation en France</strong> au format PDF sur l'espace de dépôt.</p>",
                    effectue: false,
                    rendreEnLigne: true,
                    givenOffsetDays: 6,
                    documents: [
                        {
                            id: 51006,
                            libelle: "Fond_carte_metropolisation.pdf",
                            type: "PDF",
                            taille: 732500,
                        },
                        {
                            id: 51007,
                            libelle: "Consignes_croquis.pdf",
                            type: "PDF",
                            taille: 194600,
                        },
                    ],
                },
                session: {
                    contentHtml:
                        "<p>Étude de cas : Lyon et l'aire urbaine métropolitaine. Hiérarchisation de la légende et choix des figurés.</p>",
                    documents: [
                        {
                            id: 51008,
                            libelle: "Exemple_legende_Lyon.pdf",
                            type: "PDF",
                            taille: 615000,
                        },
                    ],
                },
            },
            {
                id: 91005,
                matiere: "ANGLAIS LV2",
                codeMatiere: "AGL2",
                prof: "M. Lefebvre J.",
                session: {
                    contentHtml:
                        "<p>Compréhension orale sur un podcast consacré à l'intelligence artificielle dans les écoles, puis débat en binôme.</p>",
                    documents: [
                        {
                            id: 51009,
                            libelle: "Podcast_AI_in_schools.mp3",
                            type: "MP3",
                            taille: 3840000,
                        },
                        {
                            id: 51010,
                            libelle: "Worksheet_vocabulary_AI.pdf",
                            type: "PDF",
                            taille: 289400,
                        },
                    ],
                },
            },
        ],
    },
    {
        daysAgo: 4,
        entries: [
            {
                id: 91006,
                matiere: "SCIENCES INGENIEUR",
                codeMatiere: "SC-IG",
                prof: "M. Petit V.",
                homework: {
                    contentHtml:
                        "<p>Compléter la chaîne d'énergie du système étudié et rendre le fichier complété en ligne.</p>",
                    effectue: true,
                    rendreEnLigne: true,
                    givenOffsetDays: 7,
                    documents: [
                        {
                            id: 51011,
                            libelle: "Chaine_energie_template.pdf",
                            type: "PDF",
                            taille: 540100,
                        },
                        {
                            id: 51012,
                            libelle: "Datasheet_moteur_CC.pdf",
                            type: "PDF",
                            taille: 928700,
                        },
                    ],
                },
                session: {
                    contentHtml:
                        "<p>Analyse cinématique du réducteur et calcul du rapport de transmission. Mesures effectuées sur le banc d'essai.</p>",
                    documents: [
                        {
                            id: 51013,
                            libelle: "Schema_cinematique_reducteur.pdf",
                            type: "PDF",
                            taille: 412800,
                        },
                    ],
                },
            },
            {
                id: 91007,
                matiere: "ALLEMAND LV1",
                codeMatiere: "ALL1",
                prof: "M. Lambert T.",
                interrogation: true,
                homework: {
                    contentHtml:
                        "<p><strong>Contrôle de vocabulaire</strong> : thème de l'écologie et verbes à particule séparable.</p>",
                    effectue: true,
                    givenOffsetDays: 4,
                },
                session: {
                    contentHtml:
                        "<p>Correction du contrôle et exercices oraux sur la reformulation de consignes.</p>",
                },
            },
            {
                id: 91008,
                matiere: "ED.PHYSIQUE & SPORT.",
                codeMatiere: "EPS",
                prof: "M. Bernard P.",
                session: {
                    contentHtml:
                        "<p>Séance d'escalade : validation des nœuds d'encordement et travail de l'assurage en binôme sur voies 5b et 5c.</p>",
                },
            },
        ],
    },
    {
        daysAgo: 6,
        entries: [
            {
                id: 91009,
                matiere: "ENSEIGN.SCIENTIFIQUE",
                codeMatiere: "G-SCI",
                prof: "M. Girard N.",
                homework: {
                    contentHtml:
                        "<p>Répondre aux questions 1 à 4 de l'activité sur le bilan radiatif terrestre.</p>",
                    effectue: true,
                    givenOffsetDays: 5,
                    documents: [
                        {
                            id: 51014,
                            libelle: "Activite_bilan_radiatif.pdf",
                            type: "PDF",
                            taille: 612300,
                        },
                    ],
                },
                session: {
                    contentHtml:
                        "<p>Effet de serre et albédo : exploitation de graphiques satellites et synthèse du cours.</p>",
                    documents: [
                        {
                            id: 51015,
                            libelle: "Synthese_climat_albedo.pdf",
                            type: "PDF",
                            taille: 498200,
                        },
                    ],
                },
            },
            {
                id: 91010,
                matiere: "ENS. MORAL & CIVIQUE",
                codeMatiere: "EMC",
                prof: "Mme Fontaine I.",
                session: {
                    contentHtml:
                        "<p>Atelier débat sur la désinformation et la vérification des sources sur les réseaux sociaux.</p>",
                    documents: [
                        {
                            id: 51016,
                            libelle: "Grille_verification_sources.pdf",
                            type: "PDF",
                            taille: 185400,
                        },
                    ],
                },
            },
        ],
    },
    {
        daysAgo: 8,
        entries: [
            {
                id: 91011,
                matiere: "MATHEMATIQUES",
                codeMatiere: "MATHS",
                prof: "M. Moreau A.",
                interrogation: true,
                homework: {
                    contentHtml:
                        "<p><strong>Devoir surveillé n° 3</strong> : suites numériques et second degré (durée : 2 h).</p>",
                    effectue: true,
                    givenOffsetDays: 7,
                    documents: [
                        {
                            id: 51017,
                            libelle: "Corrige_DS3_maths.pdf",
                            type: "PDF",
                            taille: 842100,
                        },
                        {
                            id: 51018,
                            libelle: "Bareme_detaille_DS3.pdf",
                            type: "PDF",
                            taille: 214500,
                        },
                    ],
                },
                session: {
                    contentHtml:
                        "<p>Correction commentée de l'exercice 2 du DS n° 3 et points de vigilance pour le prochain contrôle.</p>",
                    documents: [
                        {
                            id: 51019,
                            libelle: "Fiche_remediation_suites.pdf",
                            type: "PDF",
                            taille: 326000,
                        },
                    ],
                },
            },
            {
                id: 91012,
                matiere: "FRANCAIS",
                codeMatiere: "FRANC",
                prof: "Mme Dubois L.",
                homework: {
                    contentHtml:
                        "<p>Lire le poème <em>Demain, dès l'aube</em> et relever les champs lexicaux dominants.</p>",
                    effectue: false,
                    givenOffsetDays: 4,
                },
                session: {
                    contentHtml:
                        "<p>Introduction à la poésie romantique du XIXᵉ siècle et rappel des règles de versification.</p>",
                },
            },
        ],
    },
    {
        daysAgo: 10,
        entries: [
            {
                id: 91013,
                matiere: "PHYSIQUE-CHIMIE",
                codeMatiere: "PH-CH",
                prof: "Mme Chevalier S.",
                session: {
                    contentHtml:
                        "<p>TP n° 6 : titrage colorimétrique d'une solution d'acide chlorhydrique. Détermination expérimentale de l'équivalence.</p>",
                    documents: [
                        {
                            id: 51020,
                            libelle: "Protocole_TP6_titrage.pdf",
                            type: "PDF",
                            taille: 589700,
                        },
                        {
                            id: 51021,
                            libelle: "Fiche_securite_acide.pdf",
                            type: "PDF",
                            taille: 312400,
                        },
                    ],
                },
            },
            {
                id: 91014,
                matiere: "HISTOIRE-GEOGRAPHIE",
                codeMatiere: "HI-GE",
                prof: "Mme Fontaine I.",
                homework: {
                    contentHtml:
                        "<p>Rédiger l'introduction et le plan détaillé du sujet : <em>La Révolution française et l'Empire</em>.</p>",
                    effectue: true,
                    givenOffsetDays: 6,
                },
                session: {
                    contentHtml:
                        "<p>Méthode de la question problématisée : construire une problématique et annoncer son plan.</p>",
                },
            },
        ],
    },
    {
        daysAgo: 12,
        entries: [
            {
                id: 91015,
                matiere: "ANGLAIS LV2",
                codeMatiere: "AGL2",
                prof: "M. Lefebvre J.",
                homework: {
                    contentHtml:
                        "<p>Enregistrer une capsule audio de <strong>90 secondes</strong> présentant une invention utile pour l'avenir et la déposer en ligne.</p>",
                    effectue: true,
                    rendreEnLigne: true,
                    givenOffsetDays: 5,
                    documents: [
                        {
                            id: 51022,
                            libelle: "Evaluation_grid_speaking.pdf",
                            type: "PDF",
                            taille: 245000,
                        },
                    ],
                },
                session: {
                    contentHtml:
                        "<p>Travail de prononciation et expressions utiles pour structurer une présentation orale.</p>",
                },
            },
        ],
    },
    // Au-delà de 14 jours : visibles après « Charger 7 jours de plus »
    {
        daysAgo: 15,
        entries: [
            {
                id: 91016,
                matiere: "MATHEMATIQUES",
                codeMatiere: "MATHS",
                prof: "M. Moreau A.",
                homework: {
                    contentHtml:
                        "<p>Exercices 4, 5 et 9 p. 94 sur la forme canonique et le discriminant.</p>",
                    effectue: true,
                    givenOffsetDays: 3,
                    documents: [
                        {
                            id: 51023,
                            libelle: "Formulaire_second_degre.pdf",
                            type: "PDF",
                            taille: 198400,
                        },
                    ],
                },
                session: {
                    contentHtml:
                        "<p>Factorisation d'un trinôme et résolution d'inéquations du second degré.</p>",
                },
            },
            {
                id: 91017,
                matiere: "SCIENCES INGENIEUR",
                codeMatiere: "SC-IG",
                prof: "M. Petit V.",
                session: {
                    contentHtml:
                        "<p>Initiation à la modélisation volumique : assemblage bielle-manivelle et simulation des contraintes.</p>",
                    documents: [
                        {
                            id: 51024,
                            libelle: "CAO_bielle_manivelle.pdf",
                            type: "PDF",
                            taille: 1624500,
                        },
                    ],
                },
            },
        ],
    },
    {
        daysAgo: 18,
        entries: [
            {
                id: 91018,
                matiere: "FRANCAIS",
                codeMatiere: "FRANC",
                prof: "Mme Dubois L.",
                interrogation: true,
                homework: {
                    contentHtml:
                        "<p><strong>Dissertation sur table</strong> : « Le théâtre doit-il d'abord divertir ou faire réfléchir ? »</p>",
                    effectue: true,
                    givenOffsetDays: 7,
                },
                session: {
                    contentHtml:
                        "<p>Reprise des copies de dissertation et partage d'extraits réussis.</p>",
                    documents: [
                        {
                            id: 51025,
                            libelle: "Correction_dissertation_theatre.pdf",
                            type: "PDF",
                            taille: 472300,
                        },
                    ],
                },
            },
            {
                id: 91019,
                matiere: "ALLEMAND LV1",
                codeMatiere: "ALL1",
                prof: "M. Lambert T.",
                homework: {
                    contentHtml:
                        "<p>Faire l'exercice 2 p. 62 sur les prépositions suivies du datif.</p>",
                    effectue: true,
                    givenOffsetDays: 4,
                },
                session: {
                    contentHtml:
                        "<p>Mise en situation orale : demander et indiquer son chemin dans Berlin.</p>",
                },
            },
        ],
    },
];

const pastHomeworkDoneOverrides: Record<number, boolean> = {};

const getGuestPastMatieresForDate = (date: string) => {
    const today = dayjs().startOf("day");
    const target = dayjs(date).startOf("day");
    const daysAgo = today.diff(target, "day");
    if (daysAgo <= 0) return [];

    const dayBucket = GUEST_PAST_CAHIER_ENTRIES.find(
        (item) => item.daysAgo === daysAgo
    );
    if (!dayBucket) return [];

    return dayBucket.entries.map((entry) => {
        const sessionObj = entry.session
            ? {
                  contenu: base64Handler.encode(entry.session.contentHtml),
                  documents: (entry.session.documents || []).map((doc) => ({
                      id: doc.id,
                      libelle: doc.libelle,
                      type: doc.type || "PDF",
                      taille: doc.taille,
                  })),
                  commentaires: [],
              }
            : undefined;

        const base: any = {
            entityCode: "1",
            entityLibelle: "1ère G1",
            entityType: "C",
            matiere: entry.matiere,
            codeMatiere: entry.codeMatiere,
            nomProf: entry.prof,
            id: entry.id,
            interrogation: entry.interrogation ?? false,
            blogActif: false,
            nbJourMaxRenduDevoir: 0,
        };

        if (sessionObj) {
            base.contenuDeSeance = sessionObj;
        }

        if (entry.homework) {
            const givenOn = dayjs(date)
                .subtract(entry.homework.givenOffsetDays, "day")
                .format("YYYY-MM-DD");
            const effectue =
                pastHomeworkDoneOverrides[entry.id] ?? entry.homework.effectue;
            base.aFaire = {
                idDevoir: entry.id,
                contenu: base64Handler.encode(entry.homework.contentHtml),
                rendreEnLigne: entry.homework.rendreEnLigne ?? false,
                donneLe: givenOn,
                effectue,
                ressource: "",
                documentsRendusDeposes: false,
                ressourceDocuments: [],
                documents: (entry.homework.documents || []).map((doc) => ({
                    id: doc.id,
                    libelle: doc.libelle,
                    type: doc.type || "PDF",
                    taille: doc.taille,
                })),
                commentaires: [],
                elementsProg: [],
                liensManuel: [],
                documentsRendus: [],
                ...(sessionObj ? { contenuDeSeance: sessionObj } : {}),
            };
        }

        return base;
    });
};

const getGuestHomeworksForDate = (date: string) => {
    if (guestOverrides.homeworksEmpty) {
        return {
            code: 200,
            token: "guest_token",
            host: "HTTP200",
            data: { date, matieres: [] },
        };
    }

    const dayHomeworks = getShiftedMockHomeworksData()[date] || [];
    if (dayHomeworks.length === 0) {
        return {
            code: 200,
            token: "guest_token",
            host: "HTTP200",
            data: {
                date,
                matieres: getGuestPastMatieresForDate(date),
            },
        };
    }

    const matieres = dayHomeworks.map((hw: any) => {
        const meta = GUEST_HOMEWORK_DETAILS[hw.idDevoir];
        const givenOn = meta?.givenOffsetDays
            ? dayjs(date).subtract(meta.givenOffsetDays, "day").format("YYYY-MM-DD")
            : hw.donneLe || date;
        const contentHtml =
            meta?.contentHtml ||
            "<p>Consulter la fiche distribuée en classe et préparer les exercices pour la prochaine séance.</p>";
        const sessionHtml =
            meta?.sessionHtml ||
            "<p>Avancement du chapitre en cours et correction des exercices précédents.</p>";

        return {
            entityCode: "1",
            entityLibelle: "1ère G1",
            entityType: "C",
            matiere: hw.matiere,
            codeMatiere: hw.codeMatiere,
            nomProf: meta?.prof || "M. Professeur",
            id: hw.idDevoir,
            interrogation: hw.interrogation ?? false,
            blogActif: false,
            nbJourMaxRenduDevoir: 0,
            aFaire: {
                idDevoir: hw.idDevoir,
                contenu: base64Handler.encode(contentHtml),
                rendreEnLigne: hw.rendreEnLigne ?? false,
                donneLe: givenOn,
                effectue: hw.effectue ?? false,
                ressource: "",
                documentsRendusDeposes: false,
                ressourceDocuments: [],
                documents: hw.documentsAFaire
                    ? [
                          {
                              id: 1000 + hw.idDevoir,
                              libelle:
                                  meta?.docName || `Consignes_${hw.codeMatiere}.pdf`,
                              type: "PDF",
                              taille: meta?.docSize || 512000,
                          },
                      ]
                    : [],
                commentaires: [],
                elementsProg: [],
                liensManuel: [],
                documentsRendus: [],
                contenuDeSeance: {
                    contenu: base64Handler.encode(sessionHtml),
                    documents: [],
                    commentaires: [],
                },
            },
        };
    });

    return {
        code: 200,
        token: "guest_token",
        host: "HTTP200",
        data: {
            date,
            matieres,
        },
    };
};

const handleToggleHomework = (body?: any) => {
    const doneIds = (body?.idDevoirsEffectues || []).map(Number);
    const notDoneIds = (body?.idDevoirsNonEffectues || []).map(Number);

    if (doneIds.length > 0 || notDoneIds.length > 0) {
        for (const id of doneIds) {
            pastHomeworkDoneOverrides[id] = true;
        }
        for (const id of notDoneIds) {
            pastHomeworkDoneOverrides[id] = false;
        }
        // Mettre à jour la liste globale (mockHomeworks)
        if (mockHomeworks?.data) {
            Object.values(mockHomeworks.data).forEach((dayHomeworks: any) => {
                if (Array.isArray(dayHomeworks)) {
                    dayHomeworks.forEach((hk: any) => {
                        const ids = [hk.id, hk.idDevoir]
                            .filter((x) => x != null)
                            .map(Number);
                        if (ids.some((id) => doneIds.includes(id))) {
                            hk.effectue = true;
                        }
                        if (ids.some((id) => notDoneIds.includes(id))) {
                            hk.effectue = false;
                        }
                    });
                }
            });
        }
    }

    return {
        code: 200,
        token: "guest_token",
        host: "HTTP200",
        message: "",
        data: {},
    };
};

const formatEdDateTime = (date: dayjs.Dayjs): string =>
    date.format("YYYY-MM-DD HH:mm:ss");

const makeGuestAttachment = (
    id: number,
    libelle: string,
    type = "PDF",
    taille = 428610
) => ({
    id,
    libelle,
    type,
    taille,
    date: dayjs().format("YYYY-MM-DD"),
    idDossier: 0,
    unc: "",
});

const getGuestDynamicReceivedDates = (count: number, page: number): string[] => {
    const now = dayjs();
    const startOfToday = now.startOf("day");
    const weekdayOffset = (now.day() + 6) % 7; // Monday = 0
    const startOfThisWeek = startOfToday.subtract(weekdayOffset, "day");
    const startOfLastWeek = startOfThisWeek.subtract(7, "day");

    const dates: string[] = [];

    if (page === 0) {
        // Aujourd'hui (always strictly >= startOfToday and <= now)
        const todayFirst = now.subtract(
            Math.min(45, Math.max(5, now.diff(startOfToday, "minute") / 3)),
            "minute"
        );
        const todaySecond = startOfToday.add(
            Math.max(
                1,
                Math.min(
                    todayFirst.diff(startOfToday, "minute") - 5,
                    now.diff(startOfToday, "minute") / 2
                )
            ),
            "minute"
        );
        dates.push(formatEdDateTime(todayFirst));
        dates.push(formatEdDateTime(todaySecond));

        // Hier
        dates.push(
            formatEdDateTime(startOfToday.subtract(1, "day").hour(17).minute(24))
        );
        dates.push(
            formatEdDateTime(startOfToday.subtract(1, "day").hour(10).minute(12))
        );

        // Cette semaine (between startOfThisWeek and yesterday)
        if (weekdayOffset >= 2) {
            dates.push(formatEdDateTime(startOfThisWeek.hour(16).minute(40)));
            if (weekdayOffset >= 3) {
                dates.push(
                    formatEdDateTime(
                        startOfThisWeek.add(1, "day").hour(9).minute(18)
                    )
                );
            }
        }

        // Semaine dernière
        dates.push(
            formatEdDateTime(startOfLastWeek.add(4, "day").hour(18).minute(5))
        );
        dates.push(
            formatEdDateTime(startOfLastWeek.add(2, "day").hour(14).minute(32))
        );
        dates.push(formatEdDateTime(startOfLastWeek.hour(8).minute(50)));

        // Mois précédents (-1 à -3 mois)
        let cursor = startOfLastWeek.subtract(4, "day");
        while (dates.length < count) {
            const idx = dates.length;
            const monthStep = idx < 13 ? 1 : idx < 17 ? 2 : 3;
            const dayInBucket = 25 - ((idx * 4) % 20);
            const monthTarget = now
                .startOf("month")
                .subtract(monthStep, "month")
                .date(Math.max(2, Math.min(dayInBucket, 27)))
                .hour(9 + (idx % 9))
                .minute((idx * 13) % 55);
            const safeDate = monthTarget.isBefore(cursor) ? monthTarget : cursor;
            dates.push(formatEdDateTime(safeDate));
            cursor = safeDate.subtract(1, "day");
        }
        return dates.slice(0, count);
    }

    const baseMonthOffset = page === 1 ? 4 : 7;
    for (let i = 0; i < count; i++) {
        const monthOffset = baseMonthOffset + Math.floor(i / 6);
        const dayOfMonth = Math.max(2, 26 - (i % 6) * 4);
        const target = now
            .startOf("month")
            .subtract(monthOffset, "month")
            .date(dayOfMonth)
            .hour(10 + (i % 8))
            .minute((i * 11) % 55);
        dates.push(formatEdDateTime(target));
    }
    return dates;
};

const getShiftedReceivedMessages = (page: number): any[] => {
    const source =
        page === 0
            ? mockMessagesReceivedPage1
            : page === 1
              ? mockMessagesReceivedPage2
              : mockMessagesReceivedPage3;
    const rawList = source?.data?.messages?.received || [];
    const dynamicDates = getGuestDynamicReceivedDates(rawList.length, page);

    return rawList.map((msg: any, idx: number) => {
        const enriched: any = {
            ...msg,
            date: dynamicDates[idx] || msg.date,
        };
        if (page === 0) {
            if (idx === 0) {
                enriched.read = false;
                enriched.files = [
                    makeGuestAttachment(
                        91001,
                        "Programme_sortie_Paris.pdf",
                        "PDF",
                        684200
                    ),
                ];
            } else if (idx === 1 || idx === 2 || idx === 6) {
                enriched.read = false;
            }
            if (idx === 3) {
                enriched.files = [
                    makeGuestAttachment(
                        91002,
                        "Fiche_exercices_CH4.pdf",
                        "PDF",
                        312450
                    ),
                ];
            }
            if (idx === 7) {
                enriched.files = [
                    makeGuestAttachment(
                        91003,
                        "Emploi_du_temps_examens.pdf",
                        "PDF",
                        198120
                    ),
                    makeGuestAttachment(91004, "Plan_salle_B12.jpg", "JPG", 524800),
                ];
            }
        }
        return enriched;
    });
};

const getGuestFolderMessages = (type: "sent" | "draft" | "archived"): any[] => {
    const now = dayjs();
    const startOfToday = now.startOf("day");
    const weekdayOffset = (now.day() + 6) % 7;
    const startOfLastWeek = startOfToday.subtract(weekdayOffset + 7, "day");

    if (type === "sent") {
        return [
            {
                id: 950001,
                mtype: "send",
                read: true,
                idDossier: -2,
                idClasseur: 0,
                transferred: false,
                answered: false,
                to_cc_cci: "to",
                brouillon: false,
                canAnswer: false,
                subject: "Question sur l'exercice 4 page 112",
                content: "",
                date: formatEdDateTime(
                    startOfToday.hour(Math.max(1, now.hour() - 1)).minute(12)
                ),
                to: [
                    {
                        nom: "Martin",
                        prenom: "B.",
                        civilite: "Mme",
                        role: "P",
                        id: 574,
                    },
                ],
                files: [],
                from: {
                    nom: "Démo",
                    prenom: "Invité",
                    civilite: "",
                    role: "E",
                    id: 7875,
                },
            },
            {
                id: 950002,
                mtype: "send",
                read: true,
                idDossier: -2,
                idClasseur: 0,
                transferred: false,
                answered: false,
                to_cc_cci: "to",
                brouillon: false,
                canAnswer: false,
                subject: "Rendu exposé d'Histoire",
                content: "",
                date: formatEdDateTime(
                    startOfLastWeek.add(3, "day").hour(19).minute(30)
                ),
                to: [
                    {
                        nom: "Lefèvre",
                        prenom: "C.",
                        civilite: "M.",
                        role: "P",
                        id: 612,
                    },
                ],
                files: [
                    makeGuestAttachment(
                        91010,
                        "Expose_Histoire_Final.pdf",
                        "PDF",
                        1420500
                    ),
                ],
                from: {
                    nom: "Démo",
                    prenom: "Invité",
                    civilite: "",
                    role: "E",
                    id: 7875,
                },
            },
            {
                id: 950003,
                mtype: "send",
                read: true,
                idDossier: -2,
                idClasseur: 0,
                transferred: false,
                answered: false,
                to_cc_cci: "to",
                brouillon: false,
                canAnswer: false,
                subject: "Justification absence mardi matin",
                content: "",
                date: formatEdDateTime(
                    now
                        .startOf("month")
                        .subtract(1, "month")
                        .date(14)
                        .hour(11)
                        .minute(15)
                ),
                to: [
                    {
                        nom: "Vie Scolaire",
                        prenom: "",
                        civilite: "",
                        role: "A",
                        id: 300,
                    },
                ],
                files: [],
                from: {
                    nom: "Démo",
                    prenom: "Invité",
                    civilite: "",
                    role: "E",
                    id: 7875,
                },
            },
        ];
    }

    if (type === "draft") {
        return [
            {
                id: 960001,
                mtype: "draft",
                read: true,
                idDossier: -3,
                idClasseur: 0,
                transferred: false,
                answered: false,
                to_cc_cci: "to",
                brouillon: true,
                canAnswer: true,
                subject: "Inscription au club informatique",
                content: "",
                date: formatEdDateTime(
                    startOfToday.subtract(1, "day").hour(18).minute(42)
                ),
                to: [
                    {
                        nom: "Bernard",
                        prenom: "L.",
                        civilite: "M.",
                        role: "P",
                        id: 519,
                    },
                ],
                files: [],
                from: {
                    nom: "Démo",
                    prenom: "Invité",
                    civilite: "",
                    role: "E",
                    id: 7875,
                },
            },
        ];
    }

    return [
        {
            id: 970001,
            mtype: "received",
            read: true,
            idDossier: -4,
            idClasseur: 0,
            transferred: false,
            answered: false,
            to_cc_cci: "to",
            brouillon: false,
            canAnswer: false,
            subject: "Rappel photo de classe",
            content: "",
            date: formatEdDateTime(
                now
                    .startOf("month")
                    .subtract(2, "month")
                    .date(18)
                    .hour(15)
                    .minute(20)
            ),
            to: [],
            files: [
                makeGuestAttachment(91020, "Bon_commande_photo.pdf", "PDF", 245000),
            ],
            from: {
                nom: "Administration",
                prenom: "Lycée",
                civilite: "",
                role: "A",
                id: 210,
            },
        },
        {
            id: 970002,
            mtype: "received",
            read: true,
            idDossier: -4,
            idClasseur: 0,
            transferred: false,
            answered: false,
            to_cc_cci: "cci",
            brouillon: false,
            canAnswer: false,
            subject: "Réunion parents-professeurs du 1er trimestre",
            content: "",
            date: formatEdDateTime(
                now.startOf("month").subtract(3, "month").date(9).hour(10).minute(5)
            ),
            to: [],
            files: [],
            from: {
                nom: "Direction",
                prenom: "",
                civilite: "",
                role: "A",
                id: 201,
            },
        },
    ];
};

const getGuestMessagesResponse = (url: string, requestedPage: number) => {
    if (
        url.includes("typeRecuperation=classeur") &&
        url.includes("idClasseur=564")
    ) {
        const rawFolder = mockMessagesFolder?.data?.messages?.received || [];
        const dynamicDates = getGuestDynamicReceivedDates(rawFolder.length, 0);
        return {
            ...mockMessagesFolder,
            data: {
                ...mockMessagesFolder.data,
                messages: {
                    ...mockMessagesFolder.data.messages,
                    received: rawFolder.map((msg: any, idx: number) => ({
                        ...msg,
                        date: dynamicDates[idx] || msg.date,
                    })),
                },
            },
        };
    }

    const sentItems = getGuestFolderMessages("sent");
    const draftItems = getGuestFolderMessages("draft");
    const archivedItems = getGuestFolderMessages("archived");

    const basePagination = {
        messagesRecusCount:
            (mockMessagesReceivedPage1.data.pagination?.messagesRecusCount || 0) +
            guestNotificationSimulations.injectedMessages.length,
        messagesEnvoyesCount: sentItems.length,
        messagesDraftCount: draftItems.length,
        messagesArchivesCount: archivedItems.length,
        messagesRecusNotReadCount:
            4 +
            guestNotificationSimulations.injectedMessages.filter((m) => !m.read)
                .length,
    };

    if (url.includes("typeRecuperation=sent")) {
        return {
            ...mockMessagesReceivedPage1,
            data: {
                ...mockMessagesReceivedPage1.data,
                messages: { received: [], sent: sentItems, draft: [], archived: [] },
                pagination: basePagination,
            },
        };
    }

    if (url.includes("typeRecuperation=draft")) {
        return {
            ...mockMessagesReceivedPage1,
            data: {
                ...mockMessagesReceivedPage1.data,
                messages: {
                    received: [],
                    sent: [],
                    draft: draftItems,
                    archived: [],
                },
                pagination: basePagination,
            },
        };
    }

    if (url.includes("typeRecuperation=archived")) {
        return {
            ...mockMessagesReceivedPage1,
            data: {
                ...mockMessagesReceivedPage1.data,
                messages: {
                    received: [],
                    sent: [],
                    draft: [],
                    archived: archivedItems,
                },
                pagination: basePagination,
            },
        };
    }

    const source =
        requestedPage === 1
            ? mockMessagesReceivedPage2
            : requestedPage >= 2
              ? mockMessagesReceivedPage3
              : mockMessagesReceivedPage1;
    const shiftedReceived = getShiftedReceivedMessages(requestedPage);
    const finalReceived =
        requestedPage === 0
            ? [...guestNotificationSimulations.injectedMessages, ...shiftedReceived]
            : shiftedReceived;

    return {
        ...source,
        data: {
            ...source.data,
            messages: {
                ...source.data.messages,
                received: finalReceived,
            },
            pagination: basePagination,
        },
    };
};

const getGenericMessageDetail = (messageId: string | number) => {
    const allGuestMessages = [
        ...guestNotificationSimulations.injectedMessages,
        ...getShiftedReceivedMessages(0),
        ...getShiftedReceivedMessages(1),
        ...getShiftedReceivedMessages(2),
        ...getGuestFolderMessages("sent"),
        ...getGuestFolderMessages("draft"),
        ...getGuestFolderMessages("archived"),
        ...(mockMessagesFolder?.data?.messages?.received || []),
    ];
    const foundMsg = allGuestMessages.find(
        (m: any) => String(m.id) === String(messageId)
    );

    if (String(messageId) === "103040" && mockMessageDetail?.data) {
        return {
            ...mockMessageDetail,
            data: {
                ...mockMessageDetail.data,
                date: foundMsg?.date || mockMessageDetail.data.date,
                read: true,
                files: foundMsg?.files || mockMessageDetail.data.files || [],
            },
        };
    }

    return {
        code: 200,
        token: "guest_token",
        host: "HTTP200",
        message: "",
        data: {
            id: Number(messageId),
            mtype: foundMsg?.mtype || "received",
            read: true,
            idDossier: foundMsg?.idDossier ?? -1,
            idClasseur: foundMsg?.idClasseur ?? 0,
            transferred: foundMsg?.transferred ?? false,
            answered: foundMsg?.answered ?? false,
            to_cc_cci: foundMsg?.to_cc_cci || "to",
            brouillon: foundMsg?.brouillon ?? false,
            subject: foundMsg?.subject || "Message de test",
            // Base64-encoded: "Bonjour,\n\nCeci est un message de démonstration pour le mode invité de Kolybri.\nVous y retrouvez la date dynamique, l'expéditeur ainsi que d'éventuelles pièces jointes.\n\nCordialement."
            content:
                "Qm9uam91ciwKCkNlY2kgZXN0IHVuIG1lc3NhZ2UgZGUgZMOpbW9uc3RyYXRpb24gcG91ciBsZSBtb2RlIGludml0w6kgZGUgS29seWJyaS4KVm91cyB5IHJldHJvdXZleiBsYSBkYXRlIGR5bmFtaXF1ZSwgbCdleHDDqWRpdGV1ciBhaW5zaSBxdWUgZCfDqXZlbnR1ZWxsZXMgcGnDqGNlcyBqb2ludGVzLgoKQ29yZGlhbGVtZW50Lg==",
            date: foundMsg?.date || formatEdDateTime(dayjs()),
            to: foundMsg?.to || [],
            files: foundMsg?.files || [],
            from: foundMsg?.from || {
                nom: "Kolybri",
                prenom: "Support",
                civilite: "",
                role: "A",
                id: 999,
            },
        },
    };
};

const getShiftedTimetable = (requestedMonday?: string) => {
    if (guestOverrides.timetableEmpty) {
        return {
            ...mockTimetable,
            data: [],
        };
    }

    const courses = mockTimetable.data || [];
    const firstCourse = courses.find((c: any) => c.start_date);
    if (!firstCourse) return mockTimetable;

    const mockFirstDate = dayjs(firstCourse.start_date.split(" ")[0]);
    const mockDayOfWeek = mockFirstDate.day();
    const daysToSubtract = mockDayOfWeek === 0 ? 6 : mockDayOfWeek - 1;
    const mockMonday = mockFirstDate.subtract(daysToSubtract, "day");

    const reqMonday = requestedMonday
        ? dayjs(requestedMonday).startOf("isoWeek")
        : dayjs().startOf("isoWeek");
    const diffInDays = reqMonday.diff(mockMonday, "day");

    let shiftedCourses = courses.map((course: any) => {
        if (!course.start_date || !course.end_date) return course;

        const start = dayjs(course.start_date);
        const end = dayjs(course.end_date);

        return {
            ...course,
            start_date: start.add(diffInDays, "day").format("YYYY-MM-DD HH:mm"),
            end_date: end.add(diffInDays, "day").format("YYYY-MM-DD HH:mm"),
            ...(guestNotificationSimulations.cancelledCourseIds.includes(course.id)
                ? { isAnnule: true }
                : {}),
        };
    });

    const todayStr = dayjs().format("YYYY-MM-DD");
    const now = dayjs();
    const nowTimeStr = now.format("YYYY-MM-DD HH:mm");

    if (guestOverrides.hiddenCurrentCourse) {
        shiftedCourses = shiftedCourses.map((c: any) => {
            if (isActiveCourseAt(c, nowTimeStr)) {
                return {
                    ...c,
                    end_date: now.subtract(1, "minute").format("YYYY-MM-DD HH:mm"),
                };
            }
            return c;
        });
    }

    if (guestOverrides.activeTestCourse) {
        const todayNextCourses = shiftedCourses
            .filter(
                (c: any) =>
                    c.start_date &&
                    c.start_date.startsWith(todayStr) &&
                    c.start_date > nowTimeStr &&
                    isVisibleCourse(c)
            )
            .sort((a: any, b: any) => a.start_date.localeCompare(b.start_date));

        const nextCourse = todayNextCourses[0];
        const testStartTime = now.subtract(15, "minute").format("YYYY-MM-DD HH:mm");
        const testEndTime = nextCourse
            ? nextCourse.start_date
            : now.add(45, "minute").format("YYYY-MM-DD HH:mm");

        const testCourse = {
            id: 99999,
            text: "TEST",
            matiere: "TEST",
            codeMatiere: "TEST",
            typeCours: "COURS",
            start_date: testStartTime,
            end_date: testEndTime,
            // Mock guest course color
            color: "#3b82f6",
            dispensable: false,
            dispense: 0,
            prof: "M. TEST",
            salle: "Salle TEST",
            classe: "TEST",
            classeId: 999,
            classeCode: "TEST",
            evenementId: 0,
            groupe: " ",
            groupeCode: "",
            isFlexible: false,
            groupeId: 0,
            icone: "",
            isModifie: false,
            contenuDeSeance: false,
            devoirAFaire: false,
            isAnnule: false,
            isTestCourse: true,
        };

        shiftedCourses = [...shiftedCourses, testCourse];
    }

    return {
        ...mockTimetable,
        data: shiftedCourses,
    };
};

export const loginAsGuest = async (keepConnected: boolean = true) => {
    bumpSessionEpoch();
    useErrorStore.getState().clearAll();
    const accountData = mockLogin?.data?.accounts?.[0] || {
        id: 7875,
        typeCompte: "E",
        prenom: "Invité",
        nom: "Démo",
        email: "guest@ecoledirecteplus.fr",
        nomEtablissement: "Établissement Invité",
        profile: {
            sexe: "M",
            telPortable: "0600000000",
            classe: {
                libelle: "Classe Invité",
                code: "GUEST",
            },
        },
    };

    console.log("Bienvenue dans le compte développeur");

    if (keepConnected) {
        await saveSession({
            token: "guest_token",
            userId: accountData.id,
            credentials: {
                identifiant: GUEST_CREDENTIALS.username,
                motdepasse: GUEST_CREDENTIALS.password,
            },
        });
    }

    applyAccountSession({ data: accountData, token: "guest_token" });
    useAuthStore.getState().setAuthenticated(true);
    useAuthStore.getState().setBooting(false);
};
