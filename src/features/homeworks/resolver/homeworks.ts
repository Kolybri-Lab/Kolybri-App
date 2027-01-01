import { useSubjectStore } from "@/hooks/useSubjectStore";
import { createHomework, DEFAULT_EMPTY_SESSION_BASE64 } from "../utils/homeworks";
import { extractDates } from "../utils/dates";
import { CorruptedDataError } from "@/services/errorNormalizer";
import fetchApi from "@/services/fetchApi";
import { syncHomeworksBaselineFromForeground } from "@/services/notifications/queryNotificationBridge";
import { ISO_DATE_REGEX } from "@/storage/validation";
import { FetchApiResponse } from "@/types";
import {
    validateApiHomeworksDetails,
    validateApiHomeworksOverview,
} from "../validators";
import {
    ResolvedHomeworks,
    ApiHomework,
    ApiHomeworksDetailsResponse,
    ApiHomeworksOverviewResponse,
} from "../types";

export interface FetchHomeworksRawParams {
    token: string;
    userId?: string | number;
    signal?: AbortSignal;
    timeoutMs?: number;
    silent?: boolean;
    skipAuthRefresh?: boolean;
}

export async function fetchHomeworksRaw({
    token,
    userId,
    signal,
    timeoutMs,
    silent,
    skipAuthRefresh,
}: FetchHomeworksRawParams): Promise<ApiHomeworksOverviewResponse | null> {
    const homeworksResponse = await fetchApi<
        FetchApiResponse<ApiHomeworksOverviewResponse>
    >(
        "https://api.ecoledirecte.com/v3/Eleves/{USER_ID}/cahierdetexte.awp?verbe=get&{API_VERSION}",
        {
            headers: { "X-Token": token },
            method: "POST",
            userId,
            signal,
            timeoutMs,
            silent,
            skipAuthRefresh,
        }
    );
    if (!homeworksResponse || homeworksResponse.data === undefined) {
        throw new CorruptedDataError("homeworks_missing_data", {
            feature: "homeworks",
        });
    }
    // École Directe renvoie parfois [] quand il n'y a aucun devoir
    if (
        Array.isArray(homeworksResponse.data) &&
        homeworksResponse.data.length === 0
    ) {
        return {};
    }
    validateApiHomeworksOverview(homeworksResponse.data);
    return homeworksResponse.data;
}

export default async function homeworksResolver({
    token,
    signal,
}: {
    token: string;
    signal?: AbortSignal;
}): Promise<ResolvedHomeworks | Record<string, never>> {
    const homeworks = await fetchHomeworksRaw({ token, signal });
    if (!homeworks) {
        return {};
    }
    syncHomeworksBaselineFromForeground(homeworks);
    const entries: [string, any][] = await Promise.all(
        Object.entries(homeworks).map(async ([date]) => {
            const details = await homeworksDetails({ date, token, signal });
            const homework = details.disciplines.map((hk) =>
                createHomework({ ...hk, date })
            );

            return [date, homework] as [string, any];
        })
    );
    entries.sort((a, b) => a[0].localeCompare(b[0]));

    return {
        ...Object.fromEntries(entries),
        formatedDates: extractDates(homeworks),
    } as ResolvedHomeworks;
}

export async function homeworksDetails({
    token,
    date,
    silent = false,
    signal,
}: {
    token: string;
    date: string;
    silent?: boolean;
    signal?: AbortSignal;
}): Promise<{ date: string; disciplines: any[] }> {
    if (!ISO_DATE_REGEX.test(date)) {
        throw new CorruptedDataError(`homeworks_invalid_date:${date}`, {
            feature: "homeworks",
        });
    }

    const homeworksDetailsResponse = await fetchApi<
        FetchApiResponse<ApiHomeworksDetailsResponse>
    >(
        `https://api.ecoledirecte.com/v3/Eleves/{USER_ID}/cahierdetexte/${encodeURIComponent(date)}.awp?verbe=get&{API_VERSION}`,
        { headers: { "X-Token": token }, method: "POST", silent, signal }
    );

    if (!homeworksDetailsResponse || homeworksDetailsResponse.data === undefined) {
        throw new CorruptedDataError("homeworks_details_missing_data", {
            feature: "homeworks",
        });
    }

    const homeworks = homeworksDetailsResponse.data;
    if (
        (Array.isArray(homeworks) && homeworks.length === 0) ||
        (typeof homeworks === "object" &&
            homeworks !== null &&
            !Array.isArray(homeworks) &&
            Object.keys(homeworks).length === 0)
    ) {
        return { date, disciplines: [] };
    }
    validateApiHomeworksDetails(homeworks);

    return {
        date: homeworks.date,
        disciplines: (homeworks.matieres || [])
            .filter((m) => m.aFaire !== undefined)
            .map((homework) => formatHomeworksDetails(homework)),
    };
}

function formatHomeworksDetails(grade: ApiHomework) {
    const {
        entityCode,
        entityLibelle,
        matiere,
        codeMatiere,
        nomProf,
        id,
        interrogation,
        aFaire,
        contenuDeSeance,
    } = grade;

    const hkContent = aFaire?.contenuDeSeance?.contenu;
    const seanceContent = contenuDeSeance?.contenu;

    let courseContent = DEFAULT_EMPTY_SESSION_BASE64;

    if (typeof hkContent === "string" && hkContent.trim() !== "") {
        courseContent = hkContent;
    } else if (typeof seanceContent === "string" && seanceContent.trim() !== "") {
        courseContent = seanceContent;
    }

    return {
        discipline: {
            name: matiere,
            code: codeMatiere,
            teacher: nomProf,
            color: useSubjectStore.getState().getSubjectColor(codeMatiere),
        },
        student: {
            class: entityLibelle,
            classCode: entityCode,
        },
        id,
        isEvaluation: interrogation,
        isDone: aFaire?.effectue,
        returnOnline: aFaire?.rendreEnLigne,
        givenOn: aFaire?.donneLe,
        homeworksContent: {
            content: aFaire?.contenu,
            joinedDocuments: aFaire?.documents,
        },
        courseContent: courseContent,
    };
}

export async function toggleHomeworkInApi({
    token,
    id,
    state,
}: {
    token: string;
    id: number;
    state: boolean;
}): Promise<void> {
    const numericId = Number(id);
    const body = {
        idDevoirsEffectues: state ? [numericId] : [],
        idDevoirsNonEffectues: state ? [] : [numericId],
    };
    return await fetchApi(
        `https://api.ecoledirecte.com/v3/Eleves/{USER_ID}/cahierdetexte.awp?verbe=put&{API_VERSION}`,
        {
            body,
            headers: { "X-Token": token },
            method: "POST",
        }
    );
}
