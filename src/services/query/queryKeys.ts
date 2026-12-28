export type QueryUserId = number | string | undefined;

export const queryKeys = {
    gradesRoot: ["grades"] as const,
    grades: (userId: QueryUserId) => ["grades", userId] as const,

    homeworksRoot: ["homeworks"] as const,
    homeworks: (userId: QueryUserId) => ["homeworks", userId] as const,
    homeworksPastRoot: (userId: QueryUserId) =>
        ["homeworks", "past", userId] as const,
    homeworksPastDay: (userId: QueryUserId, date: string) =>
        ["homeworks", "past", userId, date] as const,

    messagingRoot: ["messaging"] as const,
    messaging: (
        userId: QueryUserId,
        typeOfRecovery: "received" | "sent" | "draft" | "archived" = "received",
        binderId = 0
    ) => ["messaging", userId, typeOfRecovery, binderId] as const,
    messageContent: (
        userId: QueryUserId,
        messageId: number | string | undefined,
        mode: "recipient" | "sender" = "recipient"
    ) => ["message", userId, messageId, mode] as const,

    timetableRoot: ["timetable"] as const,
    timetableWeek: (userId: QueryUserId, mondayDate: string) =>
        ["timetable", userId, mondayDate] as const,
} as const;
