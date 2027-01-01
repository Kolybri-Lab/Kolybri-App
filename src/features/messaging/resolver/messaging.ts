import { CorruptedDataError } from "@/services/errorNormalizer";
import fetchApi from "@/services/fetchApi";
import { syncMessagesBaselineFromForeground } from "@/services/notifications/queryNotificationBridge";
import { FetchApiResponse } from "@/types";
import base64Handler from "@/utils/handleBase64";
import { validateApiMessaging } from "../validators";
import {
    ApiMessage,
    ApiMessageSender,
    ApiMessagingResponseData,
    FormattedMessage,
    MessageAttachment,
    MessageContent,
    MessageContentResolverParams,
    MessageSender,
    MessagingResolverParams,
    ResolvedMessaging,
} from "../types";

const DEFAULT_MESSAGING: ResolvedMessaging = {
    received: [],
    sent: [],
    draft: [],
    archived: [],
    folders: [],
    pagination: {
        receivedCount: 0,
        sentCount: 0,
        draftCount: 0,
        archivedCount: 0,
        unreadCount: 0,
    },
    settings: {
        isActive: false,
        canContactTeachers: false,
        canContactAdmin: false,
        canContactStudents: false,
        canContactFamilies: false,
        canContactCompanies: false,
    },
};

export interface FetchMessagesRawParams extends MessagingResolverParams {
    userId?: string | number;
    signal?: AbortSignal;
    timeoutMs?: number;
    silent?: boolean;
    skipAuthRefresh?: boolean;
}

export async function fetchMessagesRaw({
    token,
    page = 0,
    itemsPerPage = 20,
    typeOfRecovery = "received",
    binderId = 0,
    userId,
    signal,
    timeoutMs,
    silent,
    skipAuthRefresh,
}: FetchMessagesRawParams): Promise<ApiMessagingResponseData | null> {
    const messagingResponse = await fetchApi<
        FetchApiResponse<ApiMessagingResponseData>
    >(
        `https://api.ecoledirecte.com/v3/eleves/{USER_ID}/messages.awp?force=false&typeRecuperation=${encodeURIComponent(String(typeOfRecovery))}&idClasseur=${encodeURIComponent(String(binderId))}&orderBy=date&order=desc&query=&onlyRead=&page=${encodeURIComponent(String(page))}&itemsPerPage=${encodeURIComponent(String(itemsPerPage))}&getAll=0&verbe=get&{API_VERSION}`,
        {
            headers: { "X-Token": token },
            method: "POST",
            userId,
            signal,
            timeoutMs,
            silent,
            skipAuthRefresh,
        }
    );
    if (!messagingResponse || messagingResponse.data === undefined) {
        throw new CorruptedDataError("messaging_missing_data", {
            feature: "messaging",
        });
    }
    validateApiMessaging(messagingResponse.data);
    return messagingResponse.data;
}

export default async function messagingResolver({
    token,
    page = 0,
    itemsPerPage = 20,
    typeOfRecovery = "received",
    binderId = 0,
    signal,
}: MessagingResolverParams): Promise<ResolvedMessaging> {
    try {
        const rawData = await fetchMessagesRaw({
            token,
            page,
            itemsPerPage,
            typeOfRecovery,
            binderId,
            signal,
        });
        if (!rawData) {
            return DEFAULT_MESSAGING;
        }
        if (typeOfRecovery === "received" && binderId === 0 && page === 0) {
            syncMessagesBaselineFromForeground(rawData.messages?.received);
        }

        const {
            messages,
            pagination,
            classeurs: folders,
            parametrage: settings,
        } = rawData;

        const foldersById = (folders || []).reduce<Record<number, string>>(
            (acc, { id, libelle }) => {
                acc[id] = libelle;
                return acc;
            },
            {}
        );

        const received = (messages?.received || []).map((m) =>
            formatMessage(m, foldersById)
        );
        const sent = (messages?.sent || []).map((m) =>
            formatMessage(m, foldersById)
        );
        const draft = (messages?.draft || []).map((m) =>
            formatMessage(m, foldersById)
        );
        const archived = (messages?.archived || []).map((m) =>
            formatMessage(m, foldersById)
        );

        return {
            received,
            sent,
            draft,
            archived,
            folders: (folders || []).map(({ id, libelle }) => ({
                id,
                name: libelle,
                messages: received.filter((m) => m.folder.id === id),
            })),
            pagination: {
                receivedCount: pagination?.messagesRecusCount || 0,
                sentCount: pagination?.messagesEnvoyesCount || 0,
                draftCount: pagination?.messagesDraftCount || 0,
                archivedCount: pagination?.messagesArchivesCount || 0,
                unreadCount: pagination?.messagesRecusNotReadCount || 0,
            },
            settings: {
                isActive: settings?.isActif || false,
                canContactTeachers: settings?.destProf || false,
                canContactAdmin: settings?.destAdmin || false,
                canContactStudents: settings?.destEleve || false,
                canContactFamilies: settings?.destFamille || false,
                canContactCompanies: settings?.destEntreprise || false,
            },
        };
    } catch (e) {
        console.log("Error inside messaging resolver:", e);
        throw e;
    }
}

function formatSender(from?: ApiMessageSender): MessageSender {
    if (!from) {
        return {
            id: null,
            fullName: "Inconnu",
            firstName: "",
            lastName: "",
            initials: "?",
            role: null,
        };
    }

    const fullName =
        [from.civilite, from.prenom, from.particule, from.nom]
            .filter(Boolean)
            .join(" ")
            .trim() || "Inconnu";

    return {
        id: from.id || null,
        fullName,
        firstName: from.prenom || "",
        lastName: from.nom || "",
        initials: getInitials(from),
        role: from.role || null,
    };
}

function getInitials(from?: ApiMessageSender): string {
    if (!from) return "?";
    const first = from.prenom?.[0] || "";
    const last = from.nom?.[0] || "";
    return `${first}${last}`.toUpperCase() || "?";
}

function formatMessage(
    msg: ApiMessage,
    foldersById: Record<number, string> = {}
): FormattedMessage {
    return {
        id: msg.id,
        subject: msg.subject || "(Sans objet)",
        date: msg.date.replace(" ", "T"),
        read: msg.read,
        answered: msg.answered,
        transferred: msg.transferred,
        canAnswer: msg.canAnswer,
        type: msg.mtype,
        folder: {
            id: msg.idClasseur || null,
            name: foldersById[msg.idClasseur] || null,
        },
        files: (msg.files || []).map((f) => ({
            id: f.id,
            libelle: f.libelle || "",
            type: f.type || "",
        })) as MessageAttachment[],
        recipientType: msg.to_cc_cci || null,
        sender: formatSender(msg.from),
    };
}
const formatMode = {
    recipient: "destinataire",
    sender: "expediteur",
};

function getCurrentSchoolYear(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth(); // 0-indexed: 8 = September
    return month >= 8 ? `${year}-${year + 1}` : `${year - 1}-${year}`;
}

async function fetchMessageContentRaw(
    token: string,
    messageId: number | string,
    mode: "recipient" | "sender",
    signal?: AbortSignal
) {
    return await fetchApi<FetchApiResponse<any>>(
        `https://api.ecoledirecte.com/v3/eleves/{USER_ID}/messages/${encodeURIComponent(String(messageId))}.awp?verbe=get&mode=${encodeURIComponent(formatMode[mode])}&{API_VERSION}`,
        {
            headers: { "X-Token": token },
            method: "POST",
            body: {
                anneeMessages: getCurrentSchoolYear(),
            },
            signal,
        }
    );
}

export async function messageContentResolver({
    token,
    messageId,
    mode = "recipient",
    signal,
}: MessageContentResolverParams): Promise<MessageContent | null> {
    try {
        let response: FetchApiResponse<any>;
        try {
            response = await fetchMessageContentRaw(token, messageId, mode, signal);
        } catch (err: any) {
            if (err?.code !== 550) throw err;
            const fallbackMode = mode === "sender" ? "recipient" : "sender";
            response = await fetchMessageContentRaw(
                token,
                messageId,
                fallbackMode,
                signal
            );
        }
        if (
            !response ||
            !response.data ||
            typeof response.data !== "object" ||
            response.data.id === undefined
        ) {
            throw new CorruptedDataError("message_content_missing_or_invalid", {
                feature: "messageContent",
            });
        }

        const msg = response.data;
        return {
            id: msg.id,
            content: base64Handler.decode(msg.content || ""),
            files: (msg.files || []).map((f: any) => ({
                id: f.id,
                libelle: f.libelle || "",
                type: f.type || "",
                ...f,
            })) as MessageAttachment[],
        };
    } catch (e) {
        console.log("Error fetching message content:", e);
        throw e;
    }
}
