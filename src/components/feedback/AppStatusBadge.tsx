import { Text } from "@/components";
import { useErrorStore } from "@/hooks/useErrorStore";
import { useNetworkStore } from "@/hooks/useNetworkStore";
import { useTheme } from "@/hooks/useThemeStore";
import {
    useIsFetching,
    useIsMutating,
} from "@tanstack/react-query";
import { AlertCircle, X } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { create } from "zustand";

export type BadgeStatus =
    | { kind: "sync"; label: string }
    | { kind: "reconnected"; label: string }
    | { kind: "offline"; label: string }
    | { kind: "error"; label: string; errorId: string };

interface AppStatusTestStore {
    override: BadgeStatus | null;
    setOverride: (override: BadgeStatus | null) => void;
}

export const useAppStatusTestStore = create<AppStatusTestStore>((set) => ({
    override: null,
    setOverride: (override) => set({ override }),
}));

const RECONNECTED_DURATION_MS = 2000;

export function AppStatusBadge() {
    const { colors } = useTheme();

    const isFetching = useIsFetching();
    const activeMutations = useIsMutating({
        predicate: (mutation) =>
            mutation.state.status === "pending" && !mutation.state.isPaused,
    });
    const isSyncing = isFetching > 0 || activeMutations > 0;

    const isOffline = useNetworkStore((state) => state.isOfflineMode);

    const errors = useErrorStore((state) => state.errors);
    const dismissError = useErrorStore((state) => state.dismissError);
    const testOverride = useAppStatusTestStore((state) => state.override);
    const setTestOverride = useAppStatusTestStore((state) => state.setOverride);

    const [showReconnected, setShowReconnected] = useState(false);
    const [dismissedKey, setDismissedKey] = useState<string | null>(null);

    const wasOfflineVisibleRef = useRef(false);
    const prevOfflineRef = useRef(isOffline);

    const isOfflineConfirmed = isOffline;

    useEffect(() => {
        if (isOfflineConfirmed) {
            wasOfflineVisibleRef.current = true;
        }
    }, [isOfflineConfirmed]);

    // Show "Connexion rétablie" for 2s when returning online after offline failure
    useEffect(() => {
        const cameBackOnline = prevOfflineRef.current && !isOffline;
        prevOfflineRef.current = isOffline;

        if (cameBackOnline) {
            setDismissedKey(null);
            if (wasOfflineVisibleRef.current) {
                setShowReconnected(true);
            }
        }
    }, [isOffline]);

    useEffect(() => {
        if (!showReconnected || isSyncing) return;
        wasOfflineVisibleRef.current = false;
        const timer = setTimeout(() => {
            setShowReconnected(false);
        }, RECONNECTED_DURATION_MS);
        return () => clearTimeout(timer);
    }, [showReconnected, isSyncing]);

    useEffect(() => {
        if (testOverride?.kind !== "reconnected") return;
        const timer = setTimeout(() => {
            setTestOverride(null);
        }, RECONNECTED_DURATION_MS);
        return () => clearTimeout(timer);
    }, [testOverride, setTestOverride]);

    const latestError = useMemo(() => {
        if (errors.length === 0) return null;
        return errors[errors.length - 1];
    }, [errors]);

    const status: BadgeStatus | null = useMemo(() => {
        if (testOverride) {
            return testOverride;
        }
        if (isSyncing) {
            return { kind: "sync", label: "Synchronisation..." };
        }
        if (showReconnected) {
            return { kind: "reconnected", label: "Connexion rétablie" };
        }
        if (isOfflineConfirmed) {
            return {
                kind: "offline",
                label: "Hors connexion",
            };
        }
        if (latestError) {
            return {
                kind: "error",
                label: latestError.error.message || "Une erreur est survenue",
                errorId: latestError.id,
            };
        }
        return null;
    }, [
        testOverride,
        isSyncing,
        showReconnected,
        isOfflineConfirmed,
        latestError,
    ]);

    const statusKey = status
        ? status.kind === "error"
            ? `error:${status.errorId}`
            : status.kind
        : null;

    if (!status || (!testOverride && status.kind !== "sync" && dismissedKey === statusKey)) {
        return null;
    }

    const handleDismiss = () => {
        if (testOverride) {
            setTestOverride(null);
            return;
        }
        if (!statusKey) return;
        setDismissedKey(statusKey);
        if (status.kind === "reconnected") {
            setShowReconnected(false);
            wasOfflineVisibleRef.current = false;
        } else if (status.kind === "error") {
            dismissError(status.errorId);
        }
    };

    return (
        <View style={styles.overlay} pointerEvents="box-none">
            <View
                style={[
                    styles.badge,
                    { backgroundColor: colors.surface.default },
                ]}
            >
                <View style={styles.leftRow}>
                    {status.kind === "sync" && (
                        <View
                            style={[
                                styles.dot,
                                { backgroundColor: colors.brand.primary },
                            ]}
                        />
                    )}
                    {status.kind === "reconnected" && (
                        <View
                            style={[
                                styles.dot,
                                { backgroundColor: colors.state.success },
                            ]}
                        />
                    )}
                    {status.kind === "offline" && (
                        <View
                            style={[
                                styles.dot,
                                { backgroundColor: colors.state.warning },
                            ]}
                        />
                    )}
                    {status.kind === "error" && (
                        <AlertCircle size={15} color={colors.state.warning} />
                    )}

                    <Text
                        preset="body.sm"
                        weight="medium"
                        color={colors.text.primary}
                        numberOfLines={1}
                        style={styles.label}
                    >
                        {status.label}
                    </Text>
                </View>

                {status.kind === "sync" ? (
                    <ActivityIndicator
                        size="small"
                        color={colors.brand.primary}
                        style={styles.rightAction}
                    />
                ) : (
                    <Pressable
                        onPress={handleDismiss}
                        hitSlop={10}
                        accessibilityRole="button"
                        accessibilityLabel="Fermer l'indicateur d'état"
                        style={({ pressed }) => [
                            styles.rightAction,
                            { opacity: pressed ? 0.5 : 1 },
                        ]}
                    >
                        <X size={15} color={colors.text.secondary} />
                    </Pressable>
                )}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    overlay: {
        position: "absolute",
        bottom: "100%",
        marginBottom: 12,
        zIndex: 998,
        justifyContent: "center",
        alignItems: "center",
        width: "100%",
        paddingHorizontal: 30,
    },
    badge: {
        minWidth: "60%",
        maxWidth: "100%",
        height: 36,
        borderRadius: 9999,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 14,
        paddingVertical: 6,
        boxShadow: "0px 0px 4px rgba(0, 0, 0, 0.1)",
    },
    leftRow: {
        flexShrink: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    dot: {
        width: 8,
        height: 8,
        borderRadius: 9999,
    },
    label: {
        flexShrink: 1,
    },
    rightAction: {
        padding: 2,
        marginLeft: 8,
    },
});

export default AppStatusBadge;
