import { useEffect, useMemo } from "react";
import {
    onlineManager,
    useMutation,
    useQuery,
    useQueryClient,
} from "@tanstack/react-query";
import dayjs from "dayjs";
import homeworksResolver, {
    toggleHomeworkInApi,
} from "@/features/homeworks/resolver/homeworks";
import { injectHomeworksIntoModel } from "@/features/homeworks/utils/homeworks";
import { useCurrentTime } from "@/hooks/useCurrentTime";
import { useCustomDataStore } from "@/hooks/useCustomDataStore";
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
import { Homework, ResolvedHomeworks } from "../types";
import {
    isHomeworksEmpty,
    isValidResolvedHomeworks,
} from "../validators";

const CUSTOM_HOMEWORK_RETENTION_DAYS = 60;

const updateHomeworkInCache = (
    queryClient: ReturnType<typeof useQueryClient>,
    userId: number | string | undefined,
    id: number,
    updater: (hw: Homework) => Homework
) => {
    const currentData = queryClient.getQueryData<ResolvedHomeworks>(
        queryKeys.homeworks(userId)
    );
    if (currentData) {
        const updated = JSON.parse(JSON.stringify(currentData)) as ResolvedHomeworks;
        for (const date of Object.keys(updated)) {
            if (date === "formatedDates") continue;
            const dayHomeworks = updated[date];
            if (Array.isArray(dayHomeworks)) {
                updated[date] = dayHomeworks.map((hw) =>
                    hw.id === id ? updater(hw) : hw
                );
            }
        }
        queryClient.setQueryData(queryKeys.homeworks(userId), updated);
    }

    queryClient.setQueriesData<{
        homeworksByDate?: Record<string, Homework[]>;
        sessionsByDate?: Record<string, any[]>;
    }>({ queryKey: ["homeworks-v2-past", userId] }, (old) => {
        if (!old?.homeworksByDate) return old;
        let changed = false;
        const nextHomeworksByDate: Record<string, Homework[]> = {};
        for (const [date, list] of Object.entries(old.homeworksByDate)) {
            if (!Array.isArray(list)) {
                nextHomeworksByDate[date] = list;
                continue;
            }
            const nextList = list.map((hw) => {
                if (hw.id === id) {
                    changed = true;
                    return updater(hw);
                }
                return hw;
            });
            nextHomeworksByDate[date] = nextList;
        }
        return changed ? { ...old, homeworksByDate: nextHomeworksByDate } : old;
    });
};

export function useHomeworks(token?: string | null) {
    const queryClient = useQueryClient();
    const { userId, token: activeToken, isEnabled, isRestoring, isBooting } =
        useAccountQueryContext(token);
    const { isDark, officialVersion } = useSubjectColorDependencies();
    const customHomeworks = useCustomDataStore((state) => state.customHomeworks);
    const pruneExpiredHomeworks = useCustomDataStore(
        (state) => state.pruneExpiredHomeworks
    );
    const { date: currentTimeDate } = useCurrentTime();
    const today = currentTimeDate || dayjs().format("YYYY-MM-DD");
    const retentionCutoff = useMemo(
        () =>
            dayjs(today)
                .subtract(CUSTOM_HOMEWORK_RETENTION_DAYS, "day")
                .format("YYYY-MM-DD"),
        [today]
    );

    useEffect(() => {
        if (customHomeworks.some((hw) => hw.date && hw.date < retentionCutoff)) {
            pruneExpiredHomeworks(retentionCutoff);
        }
    }, [customHomeworks, retentionCutoff, pruneExpiredHomeworks]);

    const query = useQuery<ResolvedHomeworks>({
        queryKey: queryKeys.homeworks(userId),
        queryFn: () => homeworksResolver({ token: activeToken! }) as Promise<ResolvedHomeworks>,
        enabled: isEnabled,
    });

    const mutation = useMutation<
        void,
        Error,
        { id: number; state: boolean }
    >({
        mutationKey: ["toggleHomework"],
        mutationFn: ({ id, state }) =>
            toggleHomeworkInApi({ token: activeToken!, id, state }),
        onMutate: async ({ id }) => {
            await queryClient.cancelQueries({ queryKey: queryKeys.homeworks(userId) });
            await queryClient.cancelQueries({ queryKey: ["homeworks-v2-past", userId] });
            const isOnline = onlineManager.isOnline();

            updateHomeworkInCache(queryClient, userId, id, (hw) => ({
                ...hw,
                isDone: hw.isDone === "done" ? "todo" : "done",
                loadingState: isOnline ? "loading" : "idle",
            }));
        },
        onSuccess: (_data, { id }) => {
            updateHomeworkInCache(queryClient, userId, id, (hw) => ({
                ...hw,
                loadingState: "idle",
            }));
        },
        onError: (_err, { id, state }) => {
            updateHomeworkInCache(queryClient, userId, id, (hw) => ({
                ...hw,
                loadingState: "error",
            }));

            setTimeout(() => {
                updateHomeworkInCache(queryClient, userId, id, (hw) => ({
                    ...hw,
                    isDone: state ? "todo" : "done",
                    loadingState: "idle",
                }));
            }, 3000);
        },
    });

    const colorizeHomeworks = (source: ResolvedHomeworks): ResolvedHomeworks => {
        const next: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(source)) {
            if (key !== "formatedDates" && Array.isArray(value)) {
                next[key] = value.map((hw) =>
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
            } else {
                next[key] = value;
            }
        }
        return next as ResolvedHomeworks;
    };

    const serverState = useMemo<FeatureState<ResolvedHomeworks>>(
        () =>
            resolveFeatureState<ResolvedHomeworks>({
                feature: "homeworks",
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
                validate: isValidResolvedHomeworks,
                isEmpty: isHomeworksEmpty,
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
        if (serverState.errorKind === "corrupted" && query.data !== undefined) {
            queryClient.removeQueries({ queryKey: queryKeys.homeworks(userId) });
        }
    }, [serverState.errorKind, query.data, queryClient, userId]);

    const customOnlyData = useMemo(() => {
        const merged = injectHomeworksIntoModel(
            {} as ResolvedHomeworks,
            customHomeworks,
            today
        );
        return colorizeHomeworks(merged);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [customHomeworks, today, isDark, officialVersion]);

    const hasCustomHomeworks = customHomeworks.length > 0;

    const mergedData = useMemo(() => {
        if (!serverState.data) {
            return {} as ResolvedHomeworks;
        }
        const merged = injectHomeworksIntoModel(
            serverState.data,
            customHomeworks,
            today
        );
        return colorizeHomeworks(merged);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [serverState.data, customHomeworks, today, isDark, officialVersion]);

    const state = useMemo<FeatureState<ResolvedHomeworks>>(() => {
        if (serverState.status === "loading" || serverState.status === "error") {
            return serverState;
        }
        const isEmpty = isHomeworksEmpty(mergedData);
        return {
            ...serverState,
            status: isEmpty ? "empty" : "ready",
            data: mergedData,
        };
    }, [serverState, mergedData]);

    return {
        ...query,
        isLoading: state.status === "loading",
        data: state.data ?? ({} as ResolvedHomeworks),
        state,
        hasCustomHomeworks,
        customOnlyData,
        toggleHomework: mutation.mutate,
    };
}
