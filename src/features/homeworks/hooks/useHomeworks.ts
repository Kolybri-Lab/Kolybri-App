import homeworksResolver, {
    toggleHomeworkInApi,
} from "@/features/homeworks/resolver/homeworks";
import { injectHomeworksIntoModel } from "@/features/homeworks/utils/homeworks";
import { useCurrentTime } from "@/hooks/useCurrentTime";
import { useCustomDataStore } from "@/hooks/useCustomDataStore";
import {
    type FeatureState,
    resolveFeatureState,
} from "@/services/query/featureState";
import { queryKeys } from "@/services/query/queryKeys";
import {
    getStoreSubjectColor,
    useSubjectColorDependencies,
} from "@/services/query/subjectColors";
import { useAccountQueryContext } from "@/services/query/useAccountQuery";
import {
    onlineManager,
    useMutation,
    useQuery,
    useQueryClient,
} from "@tanstack/react-query";
import dayjs from "dayjs";
import { useEffect, useMemo } from "react";
import { Homework, ResolvedHomeworks } from "../types";
import { isHomeworksEmpty, isValidResolvedHomeworks } from "../validators";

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
        let changed = false;
        const updated: ResolvedHomeworks = { ...currentData };
        for (const date of Object.keys(currentData)) {
            if (date === "formatedDates") continue;
            const dayHomeworks = currentData[date];
            if (
                Array.isArray(dayHomeworks) &&
                dayHomeworks.some((hw) => hw.id === id)
            ) {
                changed = true;
                updated[date] = dayHomeworks.map((hw) =>
                    hw.id === id ? updater(hw) : hw
                );
            }
        }
        if (changed) {
            queryClient.setQueryData(queryKeys.homeworks(userId), updated);
        }
    }

    queryClient.setQueriesData<Homework[]>(
        { queryKey: queryKeys.homeworksPastRoot(userId) },
        (old) => {
            if (!Array.isArray(old)) return old;
            let changed = false;
            const next = old.map((hw) => {
                if (hw.id === id) {
                    changed = true;
                    return updater(hw);
                }
                return hw;
            });
            return changed ? next : old;
        }
    );
};

export function useHomeworks(token?: string | null) {
    const queryClient = useQueryClient();
    const {
        userId,
        token: activeToken,
        isEnabled,
        isRestoring,
        isBooting,
    } = useAccountQueryContext(token);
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
        queryFn: ({ signal }) =>
            homeworksResolver({
                token: activeToken!,
                signal,
            }) as Promise<ResolvedHomeworks>,
        enabled: isEnabled,
    });

    const mutation = useMutation<void, Error, { id: number; state: boolean }>({
        mutationKey: ["toggleHomework"],
        mutationFn: ({ id, state }) =>
            toggleHomeworkInApi({ token: activeToken!, id, state }),
        onMutate: async ({ id }) => {
            await queryClient.cancelQueries({
                queryKey: queryKeys.homeworks(userId),
            });
            await queryClient.cancelQueries({
                queryKey: queryKeys.homeworksPastRoot(userId),
            });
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
