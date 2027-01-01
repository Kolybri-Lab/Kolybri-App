import messagingResolver, {
    messageContentResolver,
} from "@/features/messaging/resolver/messaging";
import { useAccountQueryContext } from "@/services/query/useAccountQuery";
import { queryKeys } from "@/services/query/queryKeys";
import {
    type FeatureState,
    resolveFeatureState,
} from "@/services/query/featureState";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import { MessageContent, ResolvedMessaging } from "../types";
import { isValidMessageContent, isValidResolvedMessaging } from "../validators";

export interface UseMessagingOptions {
    typeOfRecovery?: "received" | "sent" | "draft" | "archived";
    binderId?: number;
    itemsPerPage?: number;
}

const PAGINATION_KEY_MAP = {
    received: "receivedCount",
    sent: "sentCount",
    draft: "draftCount",
    archived: "archivedCount",
} as const;

export function useMessaging(
    token?: string | null,
    options: UseMessagingOptions = {}
) {
    const queryClient = useQueryClient();
    const { typeOfRecovery = "received", binderId = 0, itemsPerPage = 20 } = options;
    const {
        userId,
        token: activeToken,
        isEnabled,
        isRestoring,
        isBooting,
    } = useAccountQueryContext(token);

    const query = useInfiniteQuery<ResolvedMessaging>({
        queryKey: queryKeys.messaging(userId, typeOfRecovery, binderId),
        queryFn: ({ pageParam = 0, signal }) =>
            messagingResolver({
                token: activeToken!,
                page: pageParam as number,
                itemsPerPage,
                typeOfRecovery,
                binderId,
                signal,
            }) as Promise<ResolvedMessaging>,
        initialPageParam: 0,
        getNextPageParam: (lastPage, allPages) => {
            if (!lastPage) return undefined;

            const lastPageMessages = lastPage[typeOfRecovery] || [];
            if (lastPageMessages.length === 0) return undefined;

            const paginationKey = PAGINATION_KEY_MAP[typeOfRecovery];
            const totalAvailable = lastPage.pagination?.[paginationKey] ?? Infinity;
            const totalFetchedIds = new Set(
                allPages.flatMap((page) =>
                    (page[typeOfRecovery] || []).map((m) => m.id)
                )
            );
            if (totalFetchedIds.size >= totalAvailable) {
                return undefined;
            }
            if (allPages.length > 1) {
                const previousPage = allPages[allPages.length - 2];
                const previousIds = new Set(
                    (previousPage[typeOfRecovery] || []).map((m) => m.id)
                );
                const hasAnyNewId = lastPageMessages.some(
                    (m) => !previousIds.has(m.id)
                );
                if (!hasAnyNewId) {
                    return undefined;
                }
            }

            return allPages.length;
        },
        enabled: isEnabled,
    });

    const state = useMemo<FeatureState<ResolvedMessaging[]>>(
        () =>
            resolveFeatureState<ResolvedMessaging[]>({
                feature: "messaging",
                data: query.data?.pages,
                isLoading: query.isLoading,
                isPending: query.isPending,
                isFetching: query.isFetching,
                isRefetching: query.isRefetching,
                isPaused: query.fetchStatus === "paused",
                isError: query.isError,
                error: query.error,
                isRestoring,
                isBooting,
                validate: (pages): pages is ResolvedMessaging[] =>
                    Array.isArray(pages) &&
                    pages.length > 0 &&
                    pages.every(isValidResolvedMessaging),
                isEmpty: (pages) =>
                    !pages.some((page) => {
                        const p = page.pagination;
                        const paginationHasAny =
                            (p?.receivedCount ?? 0) > 0 ||
                            (p?.sentCount ?? 0) > 0 ||
                            (p?.draftCount ?? 0) > 0 ||
                            (p?.archivedCount ?? 0) > 0;
                        const arraysHaveAny =
                            (page.received?.length ?? 0) > 0 ||
                            (page.sent?.length ?? 0) > 0 ||
                            (page.draft?.length ?? 0) > 0 ||
                            (page.archived?.length ?? 0) > 0 ||
                            (page.folders || []).some(
                                (f) => (f.messages?.length ?? 0) > 0
                            );
                        return paginationHasAny || arraysHaveAny;
                    }),
            }),
        [
            query.data?.pages,
            query.isLoading,
            query.isPending,
            query.isFetching,
            query.isRefetching,
            query.fetchStatus,
            query.isError,
            query.error,
            isRestoring,
            isBooting,
            typeOfRecovery,
        ]
    );

    useEffect(() => {
        if (state.errorKind === "corrupted" && query.data !== undefined) {
            queryClient.removeQueries({
                queryKey: queryKeys.messaging(userId, typeOfRecovery, binderId),
            });
        }
    }, [state.errorKind, query.data, queryClient, userId, typeOfRecovery, binderId]);

    return {
        ...query,
        isLoading: state.status === "loading",
        state,
    };
}

export function useMessageContent(
    token: string | null | undefined,
    messageId: number | string | undefined,
    mode: "recipient" | "sender" = "recipient"
) {
    const queryClient = useQueryClient();
    const {
        userId,
        token: activeToken,
        isEnabled,
        isRestoring,
        isBooting,
    } = useAccountQueryContext(token);

    const query = useQuery<MessageContent>({
        queryKey: queryKeys.messageContent(userId, messageId, mode),
        queryFn: ({ signal }) =>
            messageContentResolver({
                token: activeToken!,
                messageId: messageId!,
                mode,
                signal,
            }) as Promise<MessageContent>,
        enabled: isEnabled && messageId !== undefined,
    });

    const state = useMemo<FeatureState<MessageContent>>(
        () =>
            resolveFeatureState<MessageContent>({
                feature: "messageContent",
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
                validate: isValidMessageContent,
                isEmpty: () => false,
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
                queryKey: queryKeys.messageContent(userId, messageId, mode),
            });
        }
    }, [state.errorKind, query.data, queryClient, userId, messageId, mode]);

    return {
        ...query,
        isLoading: state.status === "loading",
        state,
    };
}
