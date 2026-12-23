import { useAuthStore } from "@/hooks/useAuthStore";
import { useErrorStore } from "@/hooks/useErrorStore";
import authService from "@/services/login/authService";
import storeDatas from "@/services/login/tools/storeLoginDatas";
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
        const baseNotes = (mockGrades.data?.notes || []).map((n: any, idx: number) =>
            idx === 0 && guestNotificationSimulations.modifiedFirstGradeValue !== null
                ? { ...n, valeur: guestNotificationSimulations.modifiedFirstGradeValue }
                : n
        );
        return {
            ...mockGrades,
            data: {
                ...mockGrades.data,
                notes: [...guestNotificationSimulations.injectedGrades, ...baseNotes],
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
        if (
            url.includes("typeRecuperation=classeur") &&
            url.includes("idClasseur=564")
        ) {
            return mockMessagesFolder;
        }
        if (requestedPage === 1) {
            return mockMessagesReceivedPage2;
        }
        if (requestedPage >= 2) {
            return mockMessagesReceivedPage3;
        }
        if (guestNotificationSimulations.injectedMessages.length === 0) {
            return mockMessagesReceivedPage1;
        }
        const injectedUnreadCount =
            guestNotificationSimulations.injectedMessages.filter(
                (m) => !m.read
            ).length;
        return {
            ...mockMessagesReceivedPage1,
            data: {
                ...mockMessagesReceivedPage1.data,
                messages: {
                    ...mockMessagesReceivedPage1.data.messages,
                    received: [
                        ...guestNotificationSimulations.injectedMessages,
                        ...(mockMessagesReceivedPage1.data.messages?.received || []),
                    ],
                },
                pagination: {
                    ...mockMessagesReceivedPage1.data.pagination,
                    messagesRecusCount:
                        (mockMessagesReceivedPage1.data.pagination?.messagesRecusCount || 0) +
                        guestNotificationSimulations.injectedMessages.length,
                    messagesRecusNotReadCount:
                        (mockMessagesReceivedPage1.data.pagination
                            ?.messagesRecusNotReadCount || 0) + injectedUnreadCount,
                },
            },
        };
    }

    // (messages/{messageId}.awp)
    if (messageDetailMatch) {
        const messageId = messageDetailMatch[1];
        if (messageId === "103040") {
            return mockMessageDetail;
        }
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

    const matieres = dayHomeworks.map((hw: any) => ({
        entityCode: "1",
        entityLibelle: "Classe Invité",
        entityType: "C",
        matiere: hw.matiere,
        codeMatiere: hw.codeMatiere,
        nomProf: "M. Professeur",
        id: hw.idDevoir,
        interrogation: hw.interrogation ?? false,
        blogActif: false,
        nbJourMaxRenduDevoir: 0,
        aFaire: {
            idDevoir: hw.idDevoir,
            contenu:
                "Vm9pY2kgbGUgdHJhdmFpbCDDoCBmYWlyZSwgaWwgZXN0IHRyw6hzIGRyw7RsZQ==",
            rendreEnLigne: hw.rendreEnLigne ?? false,
            donneLe: hw.donneLe || date,
            effectue: hw.effectue ?? false,
            ressource: "",
            documentsRendusDeposes: false,
            ressourceDocuments: [],
            documents: hw.documentsAFaire
                ? [
                      {
                          id: 1000 + hw.idDevoir,
                          libelle: `Consignes_${hw.matiere}.pdf`,
                          type: "PDF",
                          taille: 1048576,
                      },
                  ]
                : [],
            commentaires: [],
            elementsProg: [],
            liensManuel: [],
            documentsRendus: [],
            contenuDeSeance: {
                contenu: "Vm9pY2kgbGUgdHJhdmFpbCBlZmZlY3R1w6kgYXVqb3VyZCdodWk=",
                documents: [],
                commentaires: [],
            },
        },
    }));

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

const getGenericMessageDetail = (messageId: string | number) => {
    const foundMsg =
        mockMessagesReceivedPage1?.data?.messages?.received?.find(
            (m: any) => String(m.id) === String(messageId)
        ) ||
        mockMessagesFolder?.data?.messages?.received?.find(
            (m: any) => String(m.id) === String(messageId)
        ) ||
        mockMessagesReceivedPage2?.data?.messages?.received?.find(
            (m: any) => String(m.id) === String(messageId)
        ) ||
        mockMessagesReceivedPage3?.data?.messages?.received?.find(
            (m: any) => String(m.id) === String(messageId)
        );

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
            // Base64-encoded: "Bonjour,\n\nCeci est un message de test générique pour le mode invité.\n\nCordialement."
            content:
                "Qm9uam91ciwKCkNlY2kgZXN0IHVuIG1lc3NhZ2UgZGUgdGVzdCBnw6luw6lyaXF1ZSBwb3VyIGxlIG1vZGUgaW52aXTDqS4KCkNvcmRpYWxlbWVudC4=",
            date: foundMsg?.date || "2026-06-22 10:00:00",
            to: [],
            files: [],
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
        await authService.saveCredentials("guest_token", accountData.id, {
            identifiant: GUEST_CREDENTIALS.username,
            motdepasse: GUEST_CREDENTIALS.password,
        });
    }

    storeDatas({ data: accountData, token: "guest_token" });
    useAuthStore.getState().setAuthenticated(true);
    useAuthStore.getState().setBooting(false);
};

