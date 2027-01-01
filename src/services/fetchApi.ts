import { API } from "@/constants/api/api";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useUserStore } from "@/hooks/useUserStore";
import { logger } from "@/utils/logger";
import { fetch } from "expo/fetch";
import { errorNormalizer } from "./errorNormalizer";
import { convertApiResponse } from "./responseUtils";

export interface FetchApiRequestPayload {
    headers?: Record<string, string>;
    body?: any;
    method?: string;
    signal?: AbortSignal;
    timeoutMs?: number;
    userId?: string | number;
    silent?: boolean;
    skipAuthRefresh?: boolean;
    _hasRetriedLatestToken?: boolean;
    _hasRetriedAuth?: boolean;
}

export default async function fetchApi<T>(
    url: string,
    requestPayload?: FetchApiRequestPayload
): Promise<T> {
    const originalUrl = url;
    const reqMethod = requestPayload?.method || "GET";
    const startTime = Date.now();
    const silent = Boolean(requestPayload?.silent);
    const isAuthEndpoint =
        originalUrl.includes("/login.awp") ||
        originalUrl.includes("/doubleauth.awp");

    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | undefined;
    let externalAbortHandler: (() => void) | undefined;

    try {
        const token =
            requestPayload?.headers?.["X-Token"] || useUserStore.getState().token;
        if (token === "guest_token" && !url.includes("/login.awp")) {
            if (!silent) logger.log(`[FETCH GUEST] ${reqMethod} ${url}`);
            const { getGuestData } = require("@/mock/guest/guestData");
            const response = getGuestData(url, requestPayload?.body);
            return {
                ...response,
                isDataEmpty: !response || !response.data,
                responseHeaders: {},
            } as any;
        }

        const defaultHeaders = {
            "User-Agent": API.USER_AGENT,
        };

        const isLogin = url.includes("/login.awp");

        const encodeLoginBody = (json: string) =>
            json
                .replace(/%/g, "%25")
                .replace(/&/g, "%26")
                .replace(/\+/g, "%2B")
                .replace(/=/g, "%3D")
                .replace(/#/g, "%23");

        const buildBody = (payload: any) => {
            if (reqMethod === "GET") return null;
            if (!payload) return "data={}";

            const json = JSON.stringify(payload);

            // Preserve raw JSON punctuation on /login.awp while escaping
            // form-urlencoded metacharacters (% first to avoid double-encoding).
            return isLogin
                ? `data=${encodeLoginBody(json)}`
                : `data=${encodeURIComponent(json)}`;
        };

        const reqBody = buildBody(requestPayload?.body);

        let effectiveSignal: AbortSignal | undefined = requestPayload?.signal;
        if (requestPayload?.timeoutMs && requestPayload.timeoutMs > 0) {
            controller = new AbortController();
            if (requestPayload.signal) {
                if (requestPayload.signal.aborted) {
                    controller.abort();
                } else {
                    externalAbortHandler = () => controller?.abort();
                    requestPayload.signal.addEventListener(
                        "abort",
                        externalAbortHandler,
                        { once: true }
                    );
                }
            }
            timeoutId = setTimeout(() => {
                controller?.abort();
            }, requestPayload.timeoutMs);
            effectiveSignal = controller.signal;
        }

        const requestConfig: {
            headers: Record<string, string>;
            body: string | null;
            method: string;
            signal?: AbortSignal;
        } = {
            headers: {
                ...defaultHeaders,
                ...(requestPayload?.headers || {}),
            },
            body: reqBody,
            method: reqMethod,
            ...(effectiveSignal ? { signal: effectiveSignal } : {}),
        };

        url = url.includes("{API_VERSION}")
            ? url.replace("{API_VERSION}", `v=${API.API_VERSION}`)
            : url;
        const userId = requestPayload?.userId ?? useUserStore.getState().profile?.id;
        url =
            url.includes("{USER_ID}") && userId != null
                ? url.replace("{USER_ID}", encodeURIComponent(String(userId)))
                : url;

        if (!silent) {
            logger.log(`[FETCH] ${reqMethod} ${url}`);
        }
        let apiResponse: Response;
        try {
            apiResponse = await fetch(url, requestConfig as any);
        } catch (fetchError: any) {
            if (requestPayload?.signal?.aborted) {
                throw fetchError;
            }
            throw {
                isNetworkError: true,
                message: fetchError?.message || "Connexion Internet interrompue",
                originalError: fetchError,
            };
        }
        const duration = Date.now() - startTime;
        if (!silent) {
            logger.log(
                `[RESPONSE] ${reqMethod} ${url} -> ${apiResponse.status} (${duration}ms)`
            );
        }

        if (!apiResponse.ok) {
            throw {
                code: apiResponse.status,
                message: `Erreur HTTP ${apiResponse.status}: ${apiResponse.statusText}`,
            };
        }

        const data = await convertApiResponse(apiResponse);

        if (!data) {
            throw {
                type: "corrupted",
                reason: "empty_response_body",
                message: "Réponse invalide du serveur",
            };
        }

        // Si le serveur ED renvoie un code d'erreur applicatif (différent de 200 et du 250 A2F)
        if (
            typeof data.code === "number" &&
            data.code !== 200 &&
            data.code !== 250
        ) {
            const normalized = errorNormalizer(data);
            throw normalized || data;
        }

        const isDataEmpty =
            data.data == null ||
            JSON.stringify(data.data) === "{}" ||
            JSON.stringify(data.data) === "[]";

        return {
            ...data,
            isDataEmpty,
            responseHeaders: (apiResponse.headers as any)?.map,
        } as T;
    } catch (error: any) {
        if (requestPayload?.signal?.aborted) {
            throw error;
        }
        const duration = Date.now() - startTime;
        if (!silent) {
            logger.log(
                `[RESPONSE ERROR] ${reqMethod} ${url} (${duration}ms):`,
                error?.message || error?.code || error
            );
        }

        const normalizedTarget =
            error && typeof error === "object" ? error : { message: String(error) };

        const normalizedError = normalizedTarget.type
            ? normalizedTarget
            : errorNormalizer(normalizedTarget);

        const isSessionExpired =
            normalizedError?.code === 520 || normalizedError?.code === 525;
        const currentToken =
            requestPayload?.headers?.["X-Token"] || useUserStore.getState().token;

        if (
            isSessionExpired &&
            !isAuthEndpoint &&
            !requestPayload?.skipAuthRefresh &&
            !requestPayload?._hasRetriedAuth &&
            !requestPayload?.signal?.aborted &&
            useAuthStore.getState().isAuthenticated &&
            currentToken !== "guest_token"
        ) {
            const sentToken = requestPayload?.headers?.["X-Token"];
            const latestToken = useUserStore.getState().token;
            if (
                !requestPayload?._hasRetriedLatestToken &&
                sentToken &&
                latestToken &&
                latestToken !== sentToken &&
                latestToken !== "guest_token"
            ) {
                return await fetchApi<T>(originalUrl, {
                    ...requestPayload,
                    headers: {
                        ...requestPayload?.headers,
                        "X-Token": latestToken,
                    },
                    _hasRetriedLatestToken: true,
                });
            }

            const {
                forceRefreshTokenHeadless,
                getSessionEpoch,
                softLogoutExpiredSession,
            } = require("./auth/sessionManager");
            const refreshEpoch = getSessionEpoch();
            const refreshed = await forceRefreshTokenHeadless({
                timeoutMs: requestPayload?.timeoutMs ?? 15000,
            });

            if (
                refreshed?.status === "cancelled" ||
                getSessionEpoch() !== refreshEpoch ||
                requestPayload?.signal?.aborted ||
                !useAuthStore.getState().isAuthenticated
            ) {
                throw normalizedError || normalizedTarget;
            }

            if (refreshed?.status === "ok" && refreshed.token) {
                return await fetchApi<T>(originalUrl, {
                    ...requestPayload,
                    headers: {
                        ...requestPayload?.headers,
                        "X-Token": refreshed.token,
                    },
                    _hasRetriedAuth: true,
                });
            }

            if (refreshed?.status === "network_error") {
                const refreshError =
                    (refreshed.error && errorNormalizer(refreshed.error)) ||
                    errorNormalizer({
                        isNetworkError: true,
                        message: "Connexion Internet interrompue",
                        originalError: refreshed.error,
                    });
                if (!silent) {
                    console.warn(
                        "Erreur lors du rafraîchissement de session dans fetchApi :",
                        refreshError
                    );
                }
                throw refreshError;
            }

            if (
                refreshed?.status === "auth_required" ||
                refreshed?.status === "no_credentials"
            ) {
                if (useAuthStore.getState().isAuthenticated) {
                    await softLogoutExpiredSession();
                }
                const authError = {
                    ...(normalizedError || normalizedTarget),
                    refreshStatus: refreshed.status,
                };
                if (!silent) {
                    console.warn("Erreur capturée dans fetchApi :", authError);
                }
                throw authError;
            }
        }

        if (!silent) {
            console.warn(
                "Erreur capturée dans fetchApi :",
                normalizedError || normalizedTarget
            );
        }
        throw normalizedError || normalizedTarget;
    } finally {
        if (timeoutId !== undefined) {
            clearTimeout(timeoutId);
        }
        if (externalAbortHandler && requestPayload?.signal) {
            requestPayload.signal.removeEventListener("abort", externalAbortHandler);
        }
    }
}
