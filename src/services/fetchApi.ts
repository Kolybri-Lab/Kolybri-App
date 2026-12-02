import { API } from "@/constants/api/api";
import { useUserStore } from "@/hooks/useUserStore";
import { logger } from "@/utils/logger";
import { fetch } from "expo/fetch";
import { errorNormalizer } from "./errorNormalizer";
import { convertApiResponse } from "./responseUtils";

export default async function fetchApi<T>(
    url: string,
    requestPayload?: { headers?: any; body?: any; method?: string }
): Promise<T> {
    const reqMethod = requestPayload?.method || "GET";
    const startTime = Date.now();
    try {
        const token =
            requestPayload?.headers?.["X-Token"] || useUserStore.getState().token;
        if (token === "guest_token" && !url.includes("/login.awp")) {
            logger.log(`[FETCH GUEST] ${reqMethod} ${url}`);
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

        const buildBody = (payload) => {
            if (reqMethod === "GET") return null;
            if (!payload) return "data={}";

            const json = JSON.stringify(payload);

            return isLogin
                ? `data=${json.replace(/&/g, "%26")}` // idk why but work, we may need to add filters in the future.
                : `data=${encodeURIComponent(json)}`;
        };

        const reqBody = buildBody(requestPayload?.body);
        const requestConfig = {
            ...requestPayload,
            headers: {
                ...defaultHeaders,
                ...(requestPayload?.headers || {}),
            },
            body: reqBody,
            method: reqMethod,
        };

        url = url.includes("{API_VERSION}")
            ? url.replace("{API_VERSION}", `v=${API.API_VERSION}`)
            : url;
        const userId = useUserStore.getState().profile?.id;
        url =
            url.includes("{USER_ID}") && userId != null
                ? url.replace("{USER_ID}", String(userId))
                : url;

        logger.log(`[FETCH] ${reqMethod} ${url}`);
        logger.log(reqBody, requestConfig, requestPayload);
        const apiResponse = await fetch(url, requestConfig);
        const duration = Date.now() - startTime;
        logger.log(
            `[RESPONSE] ${reqMethod} ${url} -> ${apiResponse.status} (${duration}ms)`
        );

        if (!apiResponse.ok) {
            throw {
                code: apiResponse.status,
                message: `Erreur HTTP ${apiResponse.status}: ${apiResponse.statusText}`,
            };
        }

        const data = await convertApiResponse(apiResponse);
        logger.log("[RAW]", JSON.stringify(data));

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
        logger.log(
            `[RESPONSE ERROR] ${reqMethod} ${url} (${duration}ms):`,
            error?.message || error?.code || error
        );
        // Si l'erreur n'est pas encore normalisée et provient d'un échec de transport/fetch
        if (!error?.type && typeof error?.code !== "number") {
            error.isNetworkError = true;
        }

        const normalizedError = error?.type ? error : errorNormalizer(error);
        console.warn("Erreur capturée dans fetchApi :", normalizedError || error);
        throw normalizedError || error;
    }
}

