import type { Week } from "@/features/timetable";
import timetableResolver from "@/features/timetable/resolver/timetable";
import { useCurrentTime } from "@/hooks/useCurrentTime";
import {
    getStoreSubjectColor,
    useSubjectColorDependencies,
} from "@/services/query/subjectColors";
import { useAccountQueryContext } from "@/services/query/useAccountQuery";
import { queryKeys } from "@/services/query/queryKeys";
import {
    type FeatureState,
    resolveFeatureState,
} from "@/services/query/featureState";
import { onlineManager, useQueries, useQueryClient } from "@tanstack/react-query";
import dayjs from "dayjs";
import isoWeek from "dayjs/plugin/isoWeek";
import { useCallback, useEffect, useMemo, useState } from "react";
import { isTimetableEmpty, isValidResolvedWeeks } from "../validators";

dayjs.extend(isoWeek);

const DEFAULT_RANGE = { min: -1, max: 1 };

const countCourses = (w: Week) =>
    w.days.reduce((total, d) => total + d.courses.length, 0);

export function useTimetable(token?: string | null, selectedDate?: string) {
    const queryClient = useQueryClient();
    const [range, setRange] = useState(DEFAULT_RANGE);
    const { isDark, officialVersion } = useSubjectColorDependencies();
    const {
        userId: activeUserId,
        token: activeToken,
        isEnabled,
        isRestoring,
        isBooting,
    } = useAccountQueryContext(token);

    const { date: todayDate } = useCurrentTime();

    const baseMonday = useMemo(() => {
        return dayjs(todayDate || undefined)
            .startOf("isoWeek")
            .format("YYYY-MM-DD");
    }, [todayDate]);

    // Si selectedDate pointe loin en avant ou en arrière, étendre range pour l'englober
    useEffect(() => {
        if (!selectedDate || !baseMonday) return;
        const targetMonday = dayjs(selectedDate).startOf("isoWeek");
        const diffWeeks = Math.round(
            targetMonday.diff(dayjs(baseMonday), "week", true)
        );
        setRange((r) => {
            let newMin = r.min;
            let newMax = r.max;
            if (diffWeeks < r.min) newMin = diffWeeks - 1;
            if (diffWeeks > r.max) newMax = diffWeeks + 1;
            if (newMin !== r.min || newMax !== r.max) {
                return { min: newMin, max: newMax };
            }
            return r;
        });
    }, [selectedDate, baseMonday]);

    const resetRange = useCallback(() => {
        setRange(DEFAULT_RANGE);
    }, []);

    const weekMondays = useMemo(() => {
        const arr: string[] = [];
        for (let i = range.min; i <= range.max; i++) {
            arr.push(
                dayjs(baseMonday)
                    .add(i * 7, "day")
                    .format("YYYY-MM-DD")
            );
        }
        return arr;
    }, [baseMonday, range.min, range.max]);

    const queries = useQueries({
        queries: weekMondays.map((mondayDate) => ({
            queryKey: queryKeys.timetableWeek(activeUserId, mondayDate),
            queryFn: ({ signal }) =>
                timetableResolver({
                    mondayDate,
                    token: activeToken ?? undefined,
                    signal,
                }) as Promise<Week[]>,
            enabled: isEnabled,
        })),
    });

    const firstQueryBusy = Boolean(
        !isEnabled || queries[0]?.isPending || queries[0]?.isFetching
    );
    const lastQueryBusy = Boolean(
        !isEnabled ||
        queries[queries.length - 1]?.isPending ||
        queries[queries.length - 1]?.isFetching
    );

    const extendForward = useCallback(() => {
        if (lastQueryBusy || !onlineManager.isOnline()) return;
        setRange((r) => ({ ...r, max: r.max + 1 }));
    }, [lastQueryBusy]);

    const extendBackward = useCallback(() => {
        if (firstQueryBusy || !onlineManager.isOnline()) return;
        setRange((r) => ({ ...r, min: r.min - 1 }));
    }, [firstQueryBusy]);

    const dataUpdatedAtKey = queries.map((q) => q.dataUpdatedAt).join(",");

    const hasCorruptedWeek = useMemo(() => {
        return queries.some(
            (q) => q.data !== undefined && !isValidResolvedWeeks(q.data)
        );
    }, [queries]);

    const allWeeks = useMemo(() => {
        if (hasCorruptedWeek) return [];
        const weeks = queries.flatMap((q) =>
            isValidResolvedWeeks(q.data) ? q.data : []
        );

        // Doublon de semaine (même lundi) : on garde celle qui contient le plus de cours
        const byFrom = new Map<string, Week>();
        for (const w of weeks) {
            const existing = byFrom.get(w.from.date);
            if (!existing || countCourses(w) > countCourses(existing)) {
                byFrom.set(w.from.date, w);
            }
        }

        return [...byFrom.values()]
            .sort((a, b) => a.from.date.localeCompare(b.from.date))
            .map((week) => ({
                ...week,
                days: week.days.map((day) => ({
                    ...day,
                    courses: day.courses.map((course) => ({
                        ...course,
                        color: getStoreSubjectColor(course.codeMatiere),
                    })),
                })),
            }));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [dataUpdatedAtKey, hasCorruptedWeek, isDark, officialVersion]);

    const anyLoading = queries.some((q) => q.isLoading);
    const anyPending = queries.some((q) => q.isPending);
    const anyFetching = queries.some((q) => q.isFetching);
    const anyRefetching = queries.some((q) => q.isRefetching);
    const allPaused =
        queries.length > 0 && queries.every((q) => q.fetchStatus === "paused");
    const firstErrorQuery = queries.find((q) => q.isError);
    const allError = queries.length > 0 && queries.every((q) => q.isError);

    const state = useMemo<FeatureState<Week[]>>(() => {
        if (hasCorruptedWeek) {
            return resolveFeatureState<Week[]>({
                feature: "timetable",
                data: queries.find(
                    (q) => q.data !== undefined && !isValidResolvedWeeks(q.data)
                )?.data as unknown as Week[],
                isLoading: false,
                isError: false,
                isRestoring,
                isBooting,
                validate: isValidResolvedWeeks,
                isEmpty: isTimetableEmpty,
            });
        }

        // Si on a déjà des semaines avec des cours, on est immédiatement "ready"
        const hasAnyCourses = allWeeks.some((w) => countCourses(w) > 0);
        // On n'annonce "empty" que lorsque les 3 semaines préchargées sont toutes chargées sans cours
        const canDeclareEmpty =
            allWeeks.length >= weekMondays.length && !anyLoading && !anyPending;

        const effectiveData: Week[] | undefined = hasAnyCourses
            ? allWeeks
            : canDeclareEmpty
              ? allWeeks
              : undefined;

        return resolveFeatureState<Week[]>({
            feature: "timetable",
            data: effectiveData,
            isLoading:
                anyLoading ||
                (allWeeks.length === 0 && anyPending && !allError && !allPaused),
            isPending: anyPending,
            isFetching: anyFetching,
            isRefetching: anyRefetching,
            isPaused: allPaused && allWeeks.length === 0,
            isError: Boolean(allError || (firstErrorQuery && !hasAnyCourses)),
            error: firstErrorQuery?.error,
            isRestoring,
            isBooting,
            validate: isValidResolvedWeeks,
            isEmpty: isTimetableEmpty,
        });
    }, [
        hasCorruptedWeek,
        queries,
        allWeeks,
        weekMondays.length,
        anyLoading,
        anyPending,
        anyFetching,
        anyRefetching,
        allPaused,
        allError,
        firstErrorQuery,
        isRestoring,
        isBooting,
    ]);

    useEffect(() => {
        if (hasCorruptedWeek) {
            weekMondays.forEach((mondayDate, idx) => {
                const q = queries[idx];
                if (q?.data !== undefined && !isValidResolvedWeeks(q.data)) {
                    queryClient.removeQueries({
                        queryKey: queryKeys.timetableWeek(activeUserId, mondayDate),
                    });
                }
            });
        }
    }, [hasCorruptedWeek, weekMondays, queries, queryClient, activeUserId]);

    const refetch = useCallback(async () => {
        await Promise.all(queries.map((q) => q.refetch()));
    }, [queries]);

    return {
        data: allWeeks,
        state,
        extendForward,
        extendBackward,
        resetRange,
        refetch,
        isRefetching: anyRefetching,
        isLoading: state.status === "loading",
        isError: state.status === "error",
        range,
    };
}
