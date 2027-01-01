import { homeworksDetails } from "@/features/homeworks/resolver/homeworks";
import type { Homework } from "@/features/homeworks/types";
import { extractPastDates } from "@/features/homeworks/utils/dates";
import { createHomework } from "@/features/homeworks/utils/homeworks";
import { useCurrentTime } from "@/hooks/useCurrentTime";
import { useCustomDataStore } from "@/hooks/useCustomDataStore";
import { queryKeys } from "@/services/query/queryKeys";
import {
    getStoreSubjectColor,
    useSubjectColorDependencies,
} from "@/services/query/subjectColors";
import { useAccountQueryContext } from "@/services/query/useAccountQuery";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import dayjs from "dayjs";
import { useCallback, useMemo } from "react";

const PAST_DAY_STALE_TIME = 1000 * 60 * 10;

function colorizeHomework(hw: Homework): Homework {
    if (!hw.discipline) return hw;
    return {
        ...hw,
        discipline: {
            ...hw.discipline,
            color: getStoreSubjectColor(hw.discipline.code),
        },
    };
}

export async function fetchPastHomeworksDay({
    token,
    date,
    signal,
}: {
    token: string;
    date: string;
    signal?: AbortSignal;
}): Promise<Homework[]> {
    const details = await homeworksDetails({ token, date, silent: true, signal });
    return details.disciplines.map((hk) => createHomework({ ...hk, date }));
}

export function usePastHomeworks(
    token: string | null | undefined,
    daysBack = 14,
    enabled = true
) {
    const queryClient = useQueryClient();
    const { userId, token: activeToken, isEnabled } = useAccountQueryContext(token);
    const { isDark, officialVersion } = useSubjectColorDependencies();
    const customHomeworks = useCustomDataStore((state) => state.customHomeworks);
    const { date: currentTimeDate } = useCurrentTime();
    const today = currentTimeDate || dayjs().format("YYYY-MM-DD");

    const datesToFetch = useMemo(
        () => extractPastDates(today, daysBack),
        [today, daysBack]
    );

    const queries = useQueries({
        queries: datesToFetch.map((date) => ({
            queryKey: queryKeys.homeworksPastDay(userId, date),
            enabled: isEnabled && enabled && Boolean(activeToken),
            staleTime: PAST_DAY_STALE_TIME,
            meta: { silent: true },
            queryFn: ({ signal }) =>
                fetchPastHomeworksDay({ token: activeToken!, date, signal }),
        })),
    });

    const dataUpdatedKey = queries
        .map((q) => `${q.dataUpdatedAt}:${q.data?.length ?? 0}`)
        .join("|");

    const { homeworksByDate, sortedHwDates } = useMemo(() => {
        const map: Record<string, Homework[]> = {};

        datesToFetch.forEach((date, idx) => {
            const list = queries[idx]?.data;
            if (Array.isArray(list) && list.length > 0) {
                map[date] = list.map(colorizeHomework);
            }
        });

        const minPastDate = datesToFetch[datesToFetch.length - 1];
        for (const custom of customHomeworks) {
            if (!custom.date || custom.date >= today) continue;
            if (minPastDate && custom.date < minPastDate) continue;
            const colored = colorizeHomework(custom);
            map[custom.date] = [...(map[custom.date] ?? []), colored];
        }

        const sorted = Object.keys(map).sort((a, b) => b.localeCompare(a));
        return { homeworksByDate: map, sortedHwDates: sorted };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- tracked via dataUpdatedKey to avoid recomputing on unstable queries array
    }, [
        dataUpdatedKey,
        datesToFetch,
        customHomeworks,
        today,
        isDark,
        officialVersion,
    ]);

    const hasAnyData = sortedHwDates.length > 0;
    const isFetching = enabled && queries.some((q) => q.isFetching);
    const isLoading =
        enabled &&
        queries.length > 0 &&
        !hasAnyData &&
        queries.some((q) => q.data === undefined && q.isLoading);
    const hasError = enabled && queries.some((q) => q.isError);
    const isError = hasError && !hasAnyData && !isLoading;
    const hasPartialError = hasError && hasAnyData;
    const error = hasError
        ? ((queries.find((q) => q.isError && q.error)?.error as {
              message?: string;
          } | null) ?? null)
        : null;

    const refetch = useCallback(async () => {
        await queryClient.refetchQueries({
            queryKey: queryKeys.homeworksPastRoot(userId),
            type: "active",
        });
    }, [queryClient, userId]);

    const refetchFailed = useCallback(async () => {
        await queryClient.refetchQueries({
            queryKey: queryKeys.homeworksPastRoot(userId),
            type: "active",
            predicate: (query) => query.state.status === "error",
        });
    }, [queryClient, userId]);

    return {
        homeworksByDate,
        sortedHwDates,
        today,
        isLoading,
        isFetching,
        isError,
        hasPartialError,
        error,
        refetch,
        refetchFailed,
    };
}
