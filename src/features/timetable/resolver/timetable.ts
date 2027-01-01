import { sortTimetable } from "@/features/timetable/utils/sort";
import { CorruptedDataError } from "@/services/errorNormalizer";
import fetchApi from "@/services/fetchApi";
import { syncTimetableBaselineFromForeground } from "@/services/notifications/queryNotificationBridge";
import { FetchApiResponse } from "@/types";
import dayjs from "dayjs";
import isoWeek from "dayjs/plugin/isoWeek";
import { ApiTimetableEntry, TimetableResolverParams, Week } from "../types";
import { fillHolidays } from "../utils/holidays";
import { validateApiTimetable } from "../validators";

dayjs.extend(isoWeek);

export interface FetchTimetableRawParams {
    token?: string;
    dateDebut: string;
    dateFin: string;
    avecTrous?: boolean;
    userId?: string | number;
    signal?: AbortSignal;
    timeoutMs?: number;
    silent?: boolean;
    skipAuthRefresh?: boolean;
}

export async function fetchTimetableRaw({
    token,
    dateDebut,
    dateFin,
    avecTrous = true,
    userId,
    signal,
    timeoutMs,
    silent,
    skipAuthRefresh,
}: FetchTimetableRawParams): Promise<ApiTimetableEntry[] | null> {
    const timetableResponse = await fetchApi<FetchApiResponse<ApiTimetableEntry[]>>(
        `https://api.ecoledirecte.com/v3/E/{USER_ID}/emploidutemps.awp?verbe=get&{API_VERSION}`,
        {
            body: {
                dateDebut,
                dateFin,
                avecTrous,
            },
            headers: token ? { "X-Token": token } : undefined,
            method: "POST",
            userId,
            signal,
            timeoutMs,
            silent,
            skipAuthRefresh,
        }
    );

    if (!timetableResponse || timetableResponse.data === undefined) {
        throw new CorruptedDataError("timetable_missing_data", {
            feature: "timetable",
        });
    }
    validateApiTimetable(timetableResponse.data);
    if (timetableResponse.data.length === 0) {
        return null;
    }
    return timetableResponse.data;
}

export default async function timetableResolver({
    mondayDate,
    token,
    signal,
}: TimetableResolverParams): Promise<Week[]> {
    const requestedMonday = dayjs(mondayDate)
        .startOf("isoWeek")
        .format("YYYY-MM-DD");
    const requestedSunday = dayjs(requestedMonday)
        .add(6, "day")
        .format("YYYY-MM-DD");

    const rawEntries = await fetchTimetableRaw({
        token,
        dateDebut: requestedMonday,
        dateFin: requestedSunday,
        avecTrous: true,
        signal,
    });

    if (!rawEntries) {
        return [
            {
                from: { date: requestedMonday, time: "00:00" },
                to: { date: requestedSunday, time: "23:59" },
                days: fillHolidays(requestedMonday, requestedSunday),
            },
        ];
    }
    syncTimetableBaselineFromForeground(rawEntries);

    return sortTimetable(rawEntries, requestedMonday, requestedSunday);
}
