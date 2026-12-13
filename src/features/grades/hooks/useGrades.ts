import { useEffect, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import gradesResolver from "@/features/grades/resolver/grades";
import {
    resolveStoreColorForTheme,
    useSubjectColorDependencies,
} from "@/services/query/subjectColors";
import { useAccountQueryContext } from "@/services/query/useAccountQuery";
import { queryKeys } from "@/services/query/queryKeys";
import {
    type FeatureState,
    resolveFeatureState,
} from "@/services/query/featureState";
import {
    FormattedDiscipline,
    FormattedDisciplineGroup,
    FormattedPeriod,
    ResolvedGrades,
} from "../types";
import { isGradesEmpty, isValidResolvedGrades } from "../validators";

const remapGroup = (
    group: FormattedDiscipline | FormattedDisciplineGroup,
    isDark: boolean
): FormattedDiscipline | FormattedDisciplineGroup => {
    const nextColor = resolveStoreColorForTheme(group.color, isDark);
    if ("disciplines" in group && Array.isArray(group.disciplines)) {
        return {
            ...group,
            color: nextColor,
            disciplines: group.disciplines.map((d) => ({
                ...d,
                color: resolveStoreColorForTheme(d.color, isDark),
            })),
        };
    }
    return { ...group, color: nextColor };
};

export function useGrades(token?: string | null) {
    const queryClient = useQueryClient();
    const { userId, token: activeToken, isEnabled, isRestoring, isBooting } =
        useAccountQueryContext(token);
    const { isDark, officialVersion } = useSubjectColorDependencies();

    const query = useQuery<ResolvedGrades>({
        queryKey: queryKeys.grades(userId),
        queryFn: () => gradesResolver(activeToken!) as Promise<ResolvedGrades>,
        enabled: isEnabled,
    });

    const remappedData = useMemo<ResolvedGrades | undefined>(() => {
        if (!query.data || !isValidResolvedGrades(query.data)) {
            return query.data;
        }
        const next: Record<string, unknown> = {};

        for (const [key, value] of Object.entries(query.data)) {
            if (key === "lastGrades" && Array.isArray(value)) {
                next.lastGrades = value.map((item) => ({
                    ...item,
                    disciplineColor: resolveStoreColorForTheme(
                        item.disciplineColor,
                        isDark
                    ),
                }));
            } else if (value && typeof value === "object" && "groups" in value) {
                const period = value as FormattedPeriod;
                next[key] = {
                    ...period,
                    groups: period.groups.map((g) => remapGroup(g, isDark)),
                };
            } else {
                next[key] = value;
            }
        }

        return next as ResolvedGrades;
    }, [query.data, isDark, officialVersion]);

    const state = useMemo<FeatureState<ResolvedGrades>>(
        () =>
            resolveFeatureState<ResolvedGrades>({
                feature: "grades",
                data: remappedData,
                isLoading: query.isLoading,
                isPending: query.isPending,
                isFetching: query.isFetching,
                isRefetching: query.isRefetching,
                isPaused: query.fetchStatus === "paused",
                isError: query.isError,
                error: query.error,
                isRestoring,
                isBooting,
                validate: isValidResolvedGrades,
                isEmpty: isGradesEmpty,
            }),
        [
            remappedData,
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
        if (state.errorKind === "corrupted" && query.data !== undefined) {
            queryClient.removeQueries({ queryKey: queryKeys.grades(userId) });
        }
    }, [state.errorKind, query.data, queryClient, userId]);

    return {
        ...query,
        isLoading: state.status === "loading",
        data: state.data ?? ({} as ResolvedGrades),
        state,
    };
}
