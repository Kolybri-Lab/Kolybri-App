import { createHomework, extractPlainText } from "@/features/homeworks/utils/homeworks";
import { validateApiHomeworksDetails } from "@/features/homeworks/validators";
import { useCurrentTime } from "@/hooks/useCurrentTime";
import { useCustomDataStore } from "@/hooks/useCustomDataStore";
import fetchApi from "@/services/fetchApi";
import {
    getStoreSubjectColor,
    useSubjectColorDependencies,
} from "@/services/query/subjectColors";
import { useAccountQueryContext } from "@/services/query/useAccountQuery";
import { formatFrenchDate } from "@/utils/date";
import base64Handler from "@/utils/handleBase64";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import MD5 from "crypto-js/md5";
import dayjs from "dayjs";
import { useMemo } from "react";

const DEFAULT_BASE64_EMPTY_SESSION =
    "PHA+Vm91cyBuJ2F2ZXogcGFzIGRlIGNvbnRlbnUgZGUgc8OpYW5jZTwvcD4=";

function decodeBase64Safe(raw) {
    if (typeof raw !== "string" || raw.trim() === "") return "";
    if (raw.trim() === DEFAULT_BASE64_EMPTY_SESSION) return "";
    try {
        return base64Handler.decode(raw);
    } catch {
        return "";
    }
}

export function hashToNumberInRange(min, max, hash) {
    const hashInt = parseInt(String(hash).substring(0, 8), 16);
    return min + (hashInt % (max - min + 1));
}

export function buildCustomHomeworkV2({
    existingId,
    existingIsDone,
    discipline,
    date,
    content,
    isEvaluation,
}) {
    const trimmed = content.trim();
    const md5Key = MD5(
        JSON.stringify({
            disciplineCode: discipline?.code ?? discipline?.name,
            date,
            content: trimmed,
            isEvaluation: Boolean(isEvaluation),
        })
    ).toString();
    const id = existingId ?? hashToNumberInRange(14000, 19998, md5Key);

    return createHomework({
        id,
        date,
        isCustom: true,
        isEvaluation: Boolean(isEvaluation),
        isDone: existingIsDone ?? "todo",
        discipline: {
            name: discipline.name,
            code: discipline.code,
            teacher: "Ajouté manuellement",
            color: discipline.color,
        },
        homeworksContent: {
            content: trimmed,
            joinedDocuments: [],
        },
        customHomeworkMd5Key: md5Key,
    });
}

export function getShortDateParts(isoDate) {
    const frenchDate = formatFrenchDate(isoDate); // ex: "Lundi 28 décembre"
    const parts = frenchDate.split(" ");
    const dayShort = (parts[0] ?? "").slice(0, 3).toUpperCase();
    const dayNum = parts[1] ?? "";
    return {
        long: frenchDate,
        dayShort,
        dayNum,
    };
}

export function extractPastDates(todayIso, daysBack = 14) {
    const result = [];
    const base = dayjs(todayIso || dayjs().format("YYYY-MM-DD"));
    for (let i = 1; i <= daysBack; i++) {
        result.push(base.subtract(i, "day").format("YYYY-MM-DD"));
    }
    return result;
}

/**
 * Fetches BOTH homeworks (aFaire) and session logs (contenuDeSeance)
 * for a single date from École Directe without dropping session-only subjects.
 */
export async function fetchHomeworksDayV2({ token, date }) {
    const response = await fetchApi(
        `https://api.ecoledirecte.com/v3/Eleves/{USER_ID}/cahierdetexte/${date}.awp?verbe=get&{API_VERSION}`,
        {
            headers: { "X-Token": token },
            method: "POST",
            silent: true,
        }
    );

    if (!response || response.data === undefined) {
        return { date, homeworks: [], sessions: [] };
    }

    const payload = response.data;
    validateApiHomeworksDetails(payload);

    const matieres = Array.isArray(payload.matieres) ? payload.matieres : [];
    const homeworks = [];

    for (const m of matieres) {
        if (m.aFaire === undefined) continue;

        const subjectColor = getStoreSubjectColor(m.codeMatiere);
        const discipline = {
            name: m.matiere,
            code: m.codeMatiere,
            teacher: m.nomProf,
            color: subjectColor,
        };

        const rawSessionHtml =
            m.contenuDeSeance?.contenu || m.aFaire?.contenuDeSeance?.contenu || "";
        const decodedSessionHtml = decodeBase64Safe(rawSessionHtml);
        const sessionPlainText = extractPlainText(decodedSessionHtml, true);
        const sessionDocs = Array.isArray(m.contenuDeSeance?.documents)
            ? m.contenuDeSeance.documents
            : [];
        const hasCourseContent =
            sessionPlainText.length > 0 || sessionDocs.length > 0;

        const hw = createHomework({
            id: m.id,
            date,
            discipline,
            student: {
                class: m.entityLibelle,
                classCode: m.entityCode,
            },
            isEvaluation: m.interrogation,
            isDone: m.aFaire?.effectue,
            returnOnline: m.aFaire?.rendreEnLigne,
            givenOn: m.aFaire?.donneLe,
            homeworksContent: {
                content: m.aFaire?.contenu,
                joinedDocuments: m.aFaire?.documents || [],
            },
            courseContent: hasCourseContent ? rawSessionHtml : null,
        });
        hw.hasCourseContent = hasCourseContent;
        hw.decodedHTMLCourseContent = decodedSessionHtml;
        homeworks.push(hw);
    }

    return { date, homeworks };
}

/**
 * Fetches past dates lazily (default: last 14 days = 2 weeks).
 * Skips days that fail or have no homework/session content.
 */
export function usePastHomeworksV2(token, daysBack = 14, enabled = true) {
    const { userId, token: activeToken, isEnabled } = useAccountQueryContext(token);
    const { isDark, officialVersion } = useSubjectColorDependencies();
    const customHomeworks = useCustomDataStore((state) => state.customHomeworks);
    const { date: currentTimeDate } = useCurrentTime();
    const today = currentTimeDate || dayjs().format("YYYY-MM-DD");

    const datesToFetch = useMemo(
        () => extractPastDates(today, daysBack),
        [today, daysBack]
    );

    const query = useQuery({
        queryKey: ["homeworks-v2-past", userId, today, daysBack],
        enabled: isEnabled && enabled,
        staleTime: 1000 * 60 * 10,
        placeholderData: keepPreviousData,
        queryFn: async () => {
            const settled = await Promise.allSettled(
                datesToFetch.map((date) =>
                    fetchHomeworksDayV2({ token: activeToken, date })
                )
            );
            const homeworksByDate = {};

            for (const item of settled) {
                if (item.status !== "fulfilled") continue;
                const { date, homeworks } = item.value;
                if (homeworks.length > 0) {
                    homeworksByDate[date] = homeworks;
                }
            }

            return { homeworksByDate };
        },
    });

    const colorized = useMemo(() => {
        const hwMap = {};

        const rawHw = query.data?.homeworksByDate ?? {};
        for (const [date, list] of Object.entries(rawHw)) {
            hwMap[date] = list.map((hw) =>
                hw.discipline
                    ? {
                          ...hw,
                          discipline: {
                              ...hw.discipline,
                              color: getStoreSubjectColor(hw.discipline.code),
                          },
                      }
                    : hw
            );
        }

        // Also include any custom homeworks falling inside the past window
        const minPastDate = datesToFetch[datesToFetch.length - 1];
        for (const custom of customHomeworks) {
            if (!custom.date || custom.date >= today) continue;
            if (minPastDate && custom.date < minPastDate) continue;
            const colored = custom.discipline
                ? {
                      ...custom,
                      discipline: {
                          ...custom.discipline,
                          color: getStoreSubjectColor(custom.discipline.code),
                      },
                  }
                : custom;
            hwMap[custom.date] = [...(hwMap[custom.date] ?? []), colored];
        }

        const sortedHwDates = Object.keys(hwMap).sort((a, b) =>
            b.localeCompare(a)
        );

        return {
            homeworksByDate: hwMap,
            sortedHwDates,
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [query.data, customHomeworks, datesToFetch, today, isDark, officialVersion]);

    return {
        ...query,
        ...colorized,
        today,
    };
}
