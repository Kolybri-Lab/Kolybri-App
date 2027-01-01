import { useSubjectStore } from "@/hooks/useSubjectStore";
import { syncGradesBaselineFromForeground } from "@/services/notifications/queryNotificationBridge";
import {
    type FeatureState,
    resolveFeatureState,
} from "@/services/query/featureState";
import { queryKeys } from "@/services/query/queryKeys";
import { fetchGradesRaw } from "@/services/query/rawFetchers";
import {
    getStoreSubjectColor,
    useSubjectColorDependencies,
} from "@/services/query/subjectColors";
import { useAccountQueryContext } from "@/services/query/useAccountQuery";
import { isPlainObject } from "@/storage/validation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import { cleanRawText } from "./format";
import { resolveGrades } from "./resolver";
import type {
    Discipline,
    GradeDetailsRouteParams,
    GradesData,
    Grade,
    RawApiGradesResponse,
} from "./types";

// Validation, hydration & hook

export const gradesQueryKey = (userId: string | number | undefined) =>
    queryKeys.grades(userId);

function isValidRawGrades(data: unknown): data is RawApiGradesResponse {
    if (!isPlainObject(data)) return false;
    return Array.isArray(data.periodes) && Array.isArray(data.notes);
}

function isRawGradesEmpty(data: RawApiGradesResponse): boolean {
    return data.periodes.length === 0 && data.notes.length === 0;
}

function registerTopLevelSubjects(raw: RawApiGradesResponse): void {
    const store = useSubjectStore.getState();
    const seen = new Set<string>();

    for (const period of raw.periodes ?? []) {
        const list = period.ensembleMatieres?.disciplines ?? [];
        for (const d of list) {
            if (d.groupeMatiere || d.sousMatiere) continue;
            const code = cleanRawText(d.codeMatiere);
            if (!code || seen.has(code)) continue;
            seen.add(code);
            const teachers = (d.professeurs ?? [])
                .map((t) => cleanRawText(t.nom))
                .filter(Boolean);
            store.registerSubject({
                code,
                name: cleanRawText(d.discipline) || code,
                teachers,
            });
        }
    }
}

export function findHydratedGrade(
    data: GradesData | null | undefined,
    params: GradeDetailsRouteParams | undefined
): { grade: Grade; discipline: Discipline } | null {
    const target = params?.gradeData;
    if (!data || !target) return null;

    const searchPeriods = data.periods.filter((p) => !p.isReleve && !p.isAnnual);
    const periodsToScan = searchPeriods.length > 0 ? searchPeriods : data.periods;

    for (const period of periodsToScan) {
        for (const group of period.groups) {
            for (const disc of group.disciplines) {
                for (const g of disc.grades) {
                    if (typeof target.id === "number" && g.id === target.id) {
                        return { grade: g, discipline: disc };
                    }
                    const sameDisc =
                        !target.codes?.discipline ||
                        g.disciplineCode === target.codes.discipline;
                    const sameTitle =
                        Boolean(target.libelle) && g.libelle === target.libelle;
                    const sameDate = !target.date || g.date === target.date;
                    if (sameDisc && sameTitle && sameDate) {
                        return { grade: g, discipline: disc };
                    }
                }
            }
        }
    }
    return null;
}

export function useGrades(token?: string | null) {
    const queryClient = useQueryClient();
    const {
        userId,
        token: activeToken,
        isEnabled,
        isRestoring,
        isBooting,
    } = useAccountQueryContext(token);
    const { isDark, officialVersion } = useSubjectColorDependencies();

    const query = useQuery<RawApiGradesResponse>({
        queryKey: gradesQueryKey(userId),
        queryFn: async ({ signal }) => {
            const raw = (await fetchGradesRaw({
                token: activeToken!,
                userId,
                signal,
            })) as RawApiGradesResponse | null;
            if (!raw) {
                return { periodes: [], notes: [] };
            }
            syncGradesBaselineFromForeground(raw.notes);
            registerTopLevelSubjects(raw);
            return raw;
        },
        enabled: isEnabled,
    });

    // Ensure subjects are registered on cold start from MMKV-persisted cache
    useEffect(() => {
        if (query.data && isValidRawGrades(query.data)) {
            registerTopLevelSubjects(query.data);
        }
    }, [query.data]);

    const state = useMemo<FeatureState<RawApiGradesResponse>>(
        () =>
            resolveFeatureState<RawApiGradesResponse>({
                feature: "grades",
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
                validate: isValidRawGrades,
                isEmpty: isRawGradesEmpty,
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
        if (state.errorKind === "corrupted" && query.data !== undefined) {
            queryClient.removeQueries({
                queryKey: gradesQueryKey(userId),
                exact: true,
            });
        }
    }, [state.errorKind, query.data, queryClient, userId]);

    const data = useMemo<GradesData | null>(() => {
        if (!state.data || !isValidRawGrades(state.data)) return null;
        return resolveGrades(state.data, getStoreSubjectColor);
        // isDark & officialVersion keep live subject colors reactive
    }, [state.data, isDark, officialVersion]);

    return {
        ...query,
        data,
        state,
        isLoading: state.status === "loading",
    };
}
