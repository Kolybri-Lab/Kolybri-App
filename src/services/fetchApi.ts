import { API } from "@/constants/api/api";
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
}

export default async function fetchApi<T>(
    url: string,
    requestPayload?: FetchApiRequestPayload
): Promise<T> {
    const reqMethod = requestPayload?.method || "GET";
    const startTime = Date.now();
    const silent = Boolean(requestPayload?.silent);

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
            "User-Agent": `Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:159.0) Gecko/20100101 Firefox/159.0`,
        };

        const isLogin = url.includes("/login.awp");

        const buildBody = (payload: any) => {
            if (reqMethod === "GET") return null;
            if (!payload) return "data={}";

            const json = JSON.stringify(payload);

            return isLogin
                ? `data=${json.replace(/&/g, "%26")}` // idk why but work, we may need to add filters in the future.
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
        const userId =
            requestPayload?.userId ?? useUserStore.getState().profile?.id;
        url =
            url.includes("{USER_ID}") && userId != null
                ? url.replace("{USER_ID}", String(userId))
                : url;

        if (!silent) {
            logger.log(`[FETCH] ${reqMethod} ${url}`);
        }
        const apiResponse = await fetch(url, requestConfig as any);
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
                message: "Réponse invalide du serveur",
                isNetworkError: true,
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
        const duration = Date.now() - startTime;
        if (!silent) {
            logger.log(
                `[RESPONSE ERROR] ${reqMethod} ${url} (${duration}ms):`,
                error?.message || error?.code || error
            );
        }

        const normalizedTarget =
            error && typeof error === "object"
                ? error
                : { message: String(error), isNetworkError: true };

        // Si l'erreur n'est pas encore normalisée et provient d'un échec de transport/fetch ou timeout
        if (
            normalizedTarget.name === "AbortError" ||
            (!normalizedTarget.type && typeof normalizedTarget.code !== "number")
        ) {
            normalizedTarget.isNetworkError = true;
        }

        const normalizedError = normalizedTarget.type
            ? normalizedTarget
            : errorNormalizer(normalizedTarget);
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

