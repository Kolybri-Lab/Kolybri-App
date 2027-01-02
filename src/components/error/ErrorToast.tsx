import { Text } from "@/components/core";
import { ExpressivePressable } from "@/components/ui";
import { getApiMessage } from "@/constants/api/codes";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useErrorStore } from "@/hooks/useErrorStore";
import { useTheme } from "@/hooks/useThemeStore";
import {
    FONT_FAMILIES,
    iconSize,
    motion,
    radius,
    spacing,
    typography,
} from "@/themes/tokens";
import { AppError, EnrichedAppError } from "@/types/errors";
import { useQueryClient } from "@tanstack/react-query";
import RefreshCw from "lucide-react-native/icons/refresh-cw";
import ServerOff from "lucide-react-native/icons/server-off";
import TriangleAlert from "lucide-react-native/icons/triangle-alert";
import X from "lucide-react-native/icons/x";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { DevSettings, Dimensions, Pressable, StyleSheet, View } from "react-native";
import Animated, {
    Easing,
    FadeIn,
    FadeOut,
    LinearTransition,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withTiming,
} from "react-native-reanimated";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

const SMOOTH_LAYOUT = LinearTransition.duration(350).easing(Easing.out(Easing.quad));

export interface ErrorToastProps {
    onPressDismiss?: (id: string) => void;
}

export function ErrorToast({ onPressDismiss }: ErrorToastProps) {
    const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
    const isBooting = useAuthStore((state) => state.isBooting);
    const errors = useErrorStore((state) => state.errors);
    const dismissError = useErrorStore((state) => state.dismissError);

    const [expandedToastId, setExpandedToastId] = useState<string | null>(null);

    const toastErrors = useMemo(() => {
        return errors.filter(
            (e) =>
                e.error.type === "api-business" ||
                e.error.type === "corrupted" ||
                e.error.type === "unknown"
        );
    }, [errors]);

    const isVisible = isAuthenticated && !isBooting && toastErrors.length > 0;

    const handleDismissItem = useCallback(
        (id: string) => {
            if (expandedToastId === id) {
                setExpandedToastId(null);
            }
            dismissError(id);
            if (onPressDismiss) {
                onPressDismiss(id);
            }
        },
        [expandedToastId, dismissError, onPressDismiss]
    );

    const handleToggleExpand = useCallback((id: string) => {
        setExpandedToastId((prev) => (prev === id ? null : id));
    }, []);

    if (!isVisible) {
        return null;
    }

    return (
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
            {expandedToastId && (
                <Pressable
                    onPress={() => setExpandedToastId(null)}
                    style={{
                        position: "absolute",
                        top: -1000,
                        left: -1000,
                        right: -1000,
                        bottom: -1000,
                        // Intentional fixed dark scrim for expanded toast backdrop
                        backgroundColor: "rgba(0, 0, 0, 0.5)",
                        zIndex: 997,
                    }}
                />
            )}

            <Animated.View
                layout={SMOOTH_LAYOUT}
                style={{
                    position: "absolute",
                    bottom: 100,
                    left: spacing.mdLg,
                    right: spacing.mdLg,
                    zIndex: 999,
                    gap: spacing.sm,
                    justifyContent: "flex-end",
                }}
            >
                {toastErrors.map((enrichedError) => {
                    const isExpanded = expandedToastId === enrichedError.id;
                    const isOtherExpanded = expandedToastId !== null && !isExpanded;

                    return (
                        <ToastItem
                            key={enrichedError.id}
                            enrichedError={enrichedError}
                            isOpen={isExpanded}
                            isOtherExpanded={isOtherExpanded}
                            onToggleExpand={() =>
                                handleToggleExpand(enrichedError.id)
                            }
                            onDismiss={handleDismissItem}
                        />
                    );
                })}
            </Animated.View>
        </View>
    );
}

export const ToastItem = React.memo(function ToastItem({
    enrichedError,
    isOpen,
    isOtherExpanded,
    onToggleExpand,
    onDismiss,
}: {
    enrichedError: EnrichedAppError;
    isOpen: boolean;
    isOtherExpanded: boolean;
    onToggleExpand: () => void;
    onDismiss: (id: string) => void;
}) {
    const { colors } = useTheme();
    const reducedMotion = useReducedMotion();
    const { id, durationMs, error } = enrichedError;
    const translateY = useSharedValue(0);
    const [hasBeenOpened, setHasBeenOpened] = useState(false);
    const [toastHeight, setToastHeight] = useState(61);

    useEffect(() => {
        if (isOpen) setHasBeenOpened(true);
        const centerOffset = -(SCREEN_HEIGHT / 2 - 100 - toastHeight / 2);
        const target = isOpen ? centerOffset : 0;
        translateY.value = reducedMotion
            ? target
            : withTiming(target, {
                  duration: motion.duration.slow,
                  easing: Easing.out(Easing.quad),
              });
    }, [isOpen, toastHeight, reducedMotion]);

    const containerStyle = useAnimatedStyle(() => ({
        transform: [{ translateY: translateY.value }],
    }));

    useEffect(() => {
        if (isOpen || isOtherExpanded) return;
        const timeout = durationMs ?? 4000;
        if (timeout <= 0) return;

        const timer = setTimeout(() => onDismiss(id), timeout);
        return () => clearTimeout(timer);
    }, [id, durationMs, onDismiss, isOpen, isOtherExpanded]);

    if (isOtherExpanded) {
        return null;
    }

    const title =
        error.type === "api-business"
            ? "Erreur API Ecole Directe"
            : error.type === "corrupted"
              ? "Données reçues invalides"
              : "Erreur dans l'application";
    const indication =
        error.type === "api-business" || error.type === "corrupted"
            ? "Toucher pour en savoir plus"
            : "Un dysfonctionnement pourrait survenir";

    return (
        <Animated.View
            onLayout={(e) => setToastHeight(e.nativeEvent.layout.height)}
            layout={SMOOTH_LAYOUT}
            style={[
                {
                    borderRadius: radius.md,
                    backgroundColor: colors.surface.default,
                    marginBottom: spacing.sm,
                    zIndex: isOpen ? 1000 : 999,
                    overflow: "hidden",
                    borderColor: colors.state.warning,
                    borderWidth: 1.5,
                },
                containerStyle,
            ]}
        >
            <ExpressivePressable
                variant="card"
                radiusMorph={false}
                onPress={onToggleExpand}
                accessibilityRole="button"
                accessibilityState={{ expanded: isOpen }}
                style={{
                    flexDirection: "row",
                    alignItems: "center",
                    minHeight: 60,
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.smMd,
                }}
            >
                <ErrorIcon type={error.type} />
                <View
                    style={{
                        flex: 1,
                        marginHorizontal: spacing.smMd,
                        gap: spacing.xxs,
                    }}
                >
                    <AnimatedTitle
                        title={title}
                        isOpen={isOpen}
                        startFontSize={typography["title.sm"].fontSize}
                        endFontSize={20}
                    />
                    <AnimatedIndication
                        indication={indication}
                        isOpen={isOpen}
                        hasBeenOpened={hasBeenOpened}
                    />
                </View>
                <AnimatedButtons
                    isOpen={isOpen}
                    hasBeenOpened={hasBeenOpened}
                    id={id}
                    onDismiss={onDismiss}
                />
            </ExpressivePressable>

            <ToastExpandedContent
                isOpen={isOpen}
                error={error}
                id={id}
                onDismiss={onDismiss}
            />
        </Animated.View>
    );
});

export function ToastExpandedContent({
    isOpen,
    error,
    id,
    onDismiss,
}: {
    isOpen: boolean;
    error: AppError;
    id: string;
    onDismiss: (id: string) => void;
}) {
    const { colors } = useTheme();
    if (!isOpen) return null;

    return (
        <Animated.View
            entering={FadeIn.duration(280)}
            exiting={FadeOut.duration(180)}
            style={{
                paddingHorizontal: "7%",
                paddingBottom: 24,
                paddingTop: 10,
                borderTopWidth: 1,
                borderColor: colors.text.raised,
                gap: 6,
            }}
        >
            <ErrorDescription type={error.type} />
            <ErrorDetails error={error} />
            <ActionButton type={error.type} id={id} onDismiss={onDismiss} />
        </Animated.View>
    );
}

// =========================================================================
// SOUS-COMPOSANTS D'ANIMATION ET DE RENDER EN BAS DE FICHIER
// =========================================================================

export function AnimatedTitle({
    title,
    isOpen,
    startFontSize = 14,
    endFontSize = 18,
}: {
    title: string;
    isOpen: boolean;
    startFontSize?: number;
    endFontSize?: number;
}) {
    const { colors } = useTheme();
    const fontSizeValue = useSharedValue(startFontSize);

    useEffect(() => {
        fontSizeValue.value = withTiming(isOpen ? endFontSize : startFontSize, {
            duration: 400,
            easing: Easing.out(Easing.quad),
        });
    }, [isOpen, startFontSize, endFontSize]);

    const titleStyle = useAnimatedStyle(() => ({
        transform: [{ scale: fontSizeValue.value / startFontSize }],
        transformOrigin: "left center",
    }));

    return (
        <Animated.Text
            numberOfLines={1}
            maxFontSizeMultiplier={typography["title.sm"].maxFontScale}
            style={[
                {
                    fontFamily: isOpen
                        ? FONT_FAMILIES.baloo.bold
                        : FONT_FAMILIES.baloo.medium,
                    fontSize: startFontSize,
                    lineHeight: Math.round(startFontSize * (20 / 14)),
                    color: colors.state.warning,
                    marginTop: -1,
                    includeFontPadding: false,
                },
                titleStyle,
            ]}
        >
            {title}
        </Animated.Text>
    );
}

export function AnimatedIndication({
    indication,
    isOpen,
    hasBeenOpened,
}: {
    indication: string;
    isOpen: boolean;
    hasBeenOpened: boolean;
}) {
    const { colors } = useTheme();
    if (isOpen) return null;

    return (
        <Animated.View
            entering={hasBeenOpened ? FadeIn.delay(200).duration(200) : undefined}
            exiting={FadeOut.duration(150)}
        >
            <Text preset="label.sm" color={colors.text.secondary} oneLine>
                {indication}
            </Text>
        </Animated.View>
    );
}

export function AnimatedButtons({
    isOpen,
    hasBeenOpened,
    id,
    onRefresh,
    onDismiss,
}: {
    isOpen: boolean;
    hasBeenOpened: boolean;
    id: string;
    onRefresh?: () => void;
    onDismiss?: (id: string) => void;
}) {
    const { colors } = useTheme();
    if (isOpen) return null;

    return (
        <Animated.View
            entering={hasBeenOpened ? FadeIn.delay(180).duration(200) : undefined}
            exiting={FadeOut.duration(140)}
            style={{
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.sm,
            }}
        >
            <ExpressivePressable
                variant="icon"
                radiusMorph={[radius.md, radius.sm]}
                onPress={onRefresh ?? (() => console.log("Refresh"))}
                hitSlop={spacing.sm}
                accessibilityRole="button"
                accessibilityLabel="Actualiser"
                style={{ padding: spacing.xs, borderRadius: radius.pill }}
            >
                <RefreshCw
                    size={iconSize.md}
                    color={colors.brand.primary}
                    strokeWidth={2.5}
                />
            </ExpressivePressable>
            <ExpressivePressable
                variant="icon"
                radiusMorph={[radius.md, radius.sm]}
                onPress={() => onDismiss && onDismiss(id)}
                hitSlop={spacing.sm}
                accessibilityRole="button"
                accessibilityLabel="Fermer l'erreur"
                style={{ padding: spacing.xs, borderRadius: radius.pill }}
            >
                <X
                    size={iconSize.md}
                    color={colors.text.secondary}
                    strokeWidth={2.5}
                />
            </ExpressivePressable>
        </Animated.View>
    );
}

export function ErrorIcon({ type }: { type?: string }) {
    const { colors } = useTheme();
    if (type === "api-business") {
        return (
            <ServerOff
                size={iconSize.lg}
                color={colors.state.warning}
                strokeWidth={2.5}
            />
        );
    }
    return (
        <TriangleAlert
            size={iconSize.lg}
            color={colors.state.warning}
            strokeWidth={2.5}
        />
    );
}

export function ActionButton({
    type,
    id,
    onDismiss,
}: {
    type?: string;
    id: string;
    onDismiss: (id: string) => void;
}) {
    const queryClient = useQueryClient();
    const { colors } = useTheme();

    const handleLightweightRefresh = async () => {
        onDismiss(id);
        DevSettings.reload();
    };

    const handleUniversalRefresh = () => {
        onDismiss(id);
        queryClient.invalidateQueries();
    };

    const handleRetry = () => {
        if (type === "api-business" || type === "corrupted") {
            handleUniversalRefresh();
        } else if (type === "unknown") {
            handleLightweightRefresh();
        } else {
            onDismiss(id);
        }
    };

    return (
        <View
            style={{
                flex: 1,
                flexDirection: "row",
                justifyContent: "space-between",
                gap: spacing.smMd,
                marginTop: spacing.smMd,
            }}
        >
            <ExpressivePressable
                variant="button"
                hitSlop={spacing.xs}
                accessibilityRole="button"
                onPress={() => onDismiss(id)}
                style={{
                    flex: 1,
                    minHeight: 36,
                    borderRadius: radius.input,
                    borderWidth: 1,
                    borderColor: colors.brand.primary,
                    justifyContent: "center",
                    alignItems: "center",
                    paddingHorizontal: spacing.smMd,
                }}
            >
                <Text preset="label.lg" color={colors.brand.primary} oneLine>
                    Ignorer
                </Text>
            </ExpressivePressable>
            <ExpressivePressable
                variant="button"
                rippleColor={colors.text.onBrand}
                hitSlop={spacing.xs}
                accessibilityRole="button"
                onPress={handleRetry}
                style={{
                    flex: 1,
                    minHeight: 36,
                    borderRadius: radius.input,
                    backgroundColor: colors.brand.primary,
                    justifyContent: "center",
                    alignItems: "center",
                    paddingHorizontal: spacing.smMd,
                }}
            >
                <Text
                    preset="label.lg"
                    emphasized
                    color={colors.text.onBrand}
                    oneLine
                >
                    Réessayer
                </Text>
            </ExpressivePressable>
        </View>
    );
}

export function ErrorDescription({ type }: { type: string }) {
    const { colors } = useTheme();
    const description =
        type === "api-business"
            ? "Le serveur d’école directe n’a pas répondu correctement. Les données affichées sont donc les anciennes et pourraient être légèrement obsolètes."
            : type === "corrupted"
              ? "Les données reçues ou en cache sont dans un format inattendu. Tu peux actualiser pour relancer une récupération propre."
              : "Il est conseillé de juste redémarrer l'application en cas d'anomalie.";

    return (
        <>
            <Text
                preset="title.md"
                emphasized
                style={{
                    marginBottom: spacing.sm,
                    marginTop: spacing.xs,
                }}
            >
                Ce n'est pas une erreur bloquante
            </Text>
            <Text preset="body.sm" color={colors.text.secondary}>
                Mais de multiples erreurs comme celle ci constituent un problème mais
                c'est inoffensif.
            </Text>
            {description && (
                <Text preset="body.sm" color={colors.text.secondary}>
                    {description}
                </Text>
            )}
        </>
    );
}

export function ErrorDetails({ error }: { error: AppError }) {
    const { colors } = useTheme();
    const code = "code" in error ? error.code : undefined;
    const signification = code != undefined ? getApiMessage(code) : undefined;

    return (
        <View
            style={{
                marginVertical: 5,
                marginHorizontal: 6,
                padding: 6,
                borderTopWidth: 0.5,
                borderBottomWidth: 0.5,
                borderColor: colors.text.raised,
            }}
        >
            {code != undefined && <Text preset="body.md">Code : {code}</Text>}
            {signification != undefined && (
                <Text preset="body.md">Signification : {signification}</Text>
            )}
            <Text
                preset="body.md"
                style={{
                    marginTop: code != undefined ? 10 : 0,
                }}
            >
                Message : {error.message}
            </Text>
        </View>
    );
}

export default ErrorToast;
