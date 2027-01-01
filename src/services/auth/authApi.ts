import type { StoredCredentials } from "@/storage";
import base64Handler from "@/utils/handleBase64";
import fetchApi from "../fetchApi";
import { getCookieFromResponse } from "../responseUtils";

export interface AuthRequestOptions {
    timeoutMs?: number;
    silent?: boolean;
}

export interface LoginParams extends AuthRequestOptions {
    username?: string;
    password?: string;
    authConnectionDatas?: StoredCredentials | null;
    headers: Record<string, string>;
}

export const authApi = {
    async generateGTK(options: AuthRequestOptions = {}): Promise<string> {
        const res = await fetchApi<any>(
            "https://api.ecoledirecte.com/v3/login.awp?gtk=1&{API_VERSION}",
            { method: "GET", ...options, skipAuthRefresh: true }
        );
        return getCookieFromResponse(res);
    },

    login({
        username = "",
        password = "",
        authConnectionDatas = null,
        headers,
        timeoutMs,
        silent = false,
    }: LoginParams): Promise<any> {
        const body = authConnectionDatas
            ? { ...authConnectionDatas }
            : {
                  identifiant: username,
                  motdepasse: password,
                  isReLogin: false,
                  uuid: "",
                  fa: [],
              };
        return fetchApi<any>(
            "https://api.ecoledirecte.com/v3/login.awp?{API_VERSION}",
            {
                body,
                method: "POST",
                headers,
                timeoutMs,
                silent,
                skipAuthRefresh: true,
            }
        );
    },

    async getA2fChoices(token: string) {
        const { data } = await fetchApi<any>(
            "https://api.ecoledirecte.com/v3/connexion/doubleauth.awp?verbe=get&{API_VERSION}",
            {
                headers: { "2FA-Token": token },
                method: "POST",
                skipAuthRefresh: true,
            }
        );
        const choices: Record<string, string> = {};
        for (const encoded of (data.propositions ?? []) as string[]) {
            choices[base64Handler.decode(encoded)] = encoded;
        }
        return {
            choices,
            question: { [base64Handler.decode(data.question)]: data.question },
        };
    },

    submitA2fChoice(token: string, choice: string): Promise<any> {
        return fetchApi<any>(
            "https://api.ecoledirecte.com/v3/connexion/doubleauth.awp?verbe=post&{API_VERSION}",
            {
                body: { choix: choice },
                headers: { "2FA-Token": token },
                method: "POST",
                skipAuthRefresh: true,
            }
        );
    },
};
