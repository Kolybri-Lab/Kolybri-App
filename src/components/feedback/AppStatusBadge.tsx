import { Text } from "@/components";
import { ExpressivePressable } from "@/components/ui";
import { useErrorStore } from "@/hooks/useErrorStore";
import { useNetworkStore } from "@/hooks/useNetworkStore";
import { useTheme } from "@/hooks/useThemeStore";
import { iconSize, radius, spacing } from "@/themes/tokens";
import { useIsFetching, useIsMutating } from "@tanstack/react-query";
import AlertCircle from "lucide-react-native/icons/alert-circle";
import X from "lucide-react-native/icons/x";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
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
    }, [testOverride, isSyncing, showReconnected, isOfflineConfirmed, latestError]);

    const statusKey = status
        ? status.kind === "error"
            ? `error:${status.errorId}`
            : status.kind
        : null;

    if (
        !status ||
        (!testOverride && status.kind !== "sync" && dismissedKey === statusKey)
    ) {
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

    const DOT_COLORS: Partial<Record<BadgeStatus["kind"], string>> = {
        sync: colors.brand.primary,
        reconnected: colors.state.success,
        offline: colors.state.warning,
    };

    const StatusIndicator = ({ status }: { status: BadgeStatus }) => {
        if (status.kind === "error") {
            return <AlertCircle size={iconSize.sm} color={colors.state.warning} />;
        }

        const color = DOT_COLORS[status.kind];
        return color ? (
            <View style={[styles.dot, { backgroundColor: color }]} />
        ) : null;
    };

    return (
        <View style={styles.overlay} pointerEvents="box-none">
            <View
                style={[styles.badge, { backgroundColor: colors.surface.default }]}
            >
                <View style={styles.leftRow}>
                    {StatusIndicator({ status })}

                    <Text
                        preset="body.sm"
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
                    <ExpressivePressable
                        variant="icon"
                        radiusMorph={[12, radius.tile]}
                        onPress={handleDismiss}
                        hitSlop={spacing.smMd}
                        accessibilityRole="button"
                        accessibilityLabel="Fermer l'indicateur d'état"
                        style={styles.rightAction}
                    >
                        <X size={iconSize.sm} color={colors.text.secondary} />
                    </ExpressivePressable>
                )}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    overlay: {
        position: "absolute",
        bottom: "100%",
        marginBottom: spacing.smMd,
        zIndex: 998,
        justifyContent: "center",
        alignItems: "center",
        width: "100%",
        paddingHorizontal: spacing.xl,
    },
    badge: {
        minWidth: "60%",
        maxWidth: "100%",
        minHeight: 36,
        borderRadius: radius.pill,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs,
        boxShadow: "0px 0px 4px rgba(0, 0, 0, 0.1)",
    },
    leftRow: {
        flexShrink: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
    },
    dot: {
        width: 8,
        height: 8,
        borderRadius: radius.pill,
    },
    label: {
        flexShrink: 1,
    },
    rightAction: {
        padding: spacing.xxs,
        marginLeft: spacing.sm,
        borderRadius: radius.pill,
    },
});

export default AppStatusBadge;
