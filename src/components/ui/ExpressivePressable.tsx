import { useHaptic } from "@/hooks/useHaptics";
import { useTheme } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import {
    getStateLayerColor,
    getTintAlpha,
    motion,
    radius,
} from "@/themes/tokens";
import { type ReactNode, useCallback } from "react";
import {
    type GestureResponderEvent,
    Platform,
    Pressable,
    type PressableProps,
    type StyleProp,
    type ViewStyle,
} from "react-native";
import Animated, {
    interpolate,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withSpring,
} from "react-native-reanimated";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type ExpressiveVariant = "card" | "button" | "chip" | "icon";
export type ExpressiveHaptic = "light" | "selection" | "medium" | "none";

interface VariantSpec {
    pressedScale: number;
    pressedOpacity: number;
    /** [restRadius, pressedRadius] — uses real visual px so Android morphs smoothly from frame 0. */
    radiusMorph?: readonly [number, number];
}

const VARIANT_SPECS: Record<ExpressiveVariant, VariantSpec> = {
    card: {
        pressedScale: 0.985,
        pressedOpacity: 0.92,
    },
    button: {
        pressedScale: 0.96,
        pressedOpacity: 0.9,
        radiusMorph: [radius.input, radius.card],
    },
    chip: {
        pressedScale: 0.94,
        pressedOpacity: 0.88,
        radiusMorph: [18, radius.sm],
    },
    icon: {
        pressedScale: 0.9,
        pressedOpacity: 0.86,
        radiusMorph: [20, radius.input],
    },
};

export interface ExpressivePressableProps
    extends Omit<PressableProps, "style" | "children"> {
    variant?: ExpressiveVariant;
    haptic?: ExpressiveHaptic;
    /** Custom [restRadius, pressedRadius] override (e.g. [16, 8]). Pass false to disable morph. */
    radiusMorph?: readonly [number, number] | false;
    /** Ripple/state-layer base color override (defaults to text.primary / M3 onSurface). */
    rippleColor?: string;
    /** Disables the ripple / pressed opacity veil (e.g. bottom navigation tabs). */
    disableRipple?: boolean;
    style?: StyleProp<ViewStyle>;
    children?: ReactNode;
}

/**
 * Material 3 Expressive interactive surface:
 * UI-thread spatial spring scale + corner-radius morph + ripple/state layer + haptics.
 * Automatically honors OS Reduced Motion.
 */
export function ExpressivePressable({
    variant = "button",
    haptic,
    radiusMorph,
    rippleColor,
    disableRipple = false,
    disabled,
    onPress,
    onPressIn,
    onPressOut,
    style,
    children,
    ...rest
}: ExpressivePressableProps) {
    const { isDark } = useTheme();
    const tint = getTintAlpha(isDark);
    const reducedMotion = useReducedMotion();
    const spec = VARIANT_SPECS[variant];

    const resolvedHaptic =
        haptic ?? (variant === "chip" ? "selection" : "light");
    const triggerLight = useHaptic("light");
    const triggerSelection = useHaptic("selection");
    const triggerMedium = useHaptic("medium");

    const pressed = useSharedValue(0);

    const resolvedMorph =
        radiusMorph === false
            ? undefined
            : (radiusMorph ?? spec.radiusMorph);

    const handlePressIn = useCallback(
        (event: GestureResponderEvent) => {
            if (!disabled) {
                pressed.value = reducedMotion
                    ? 1
                    : withSpring(1, motion.spring.spatialFast);
            }
            onPressIn?.(event);
        },
        [disabled, pressed, reducedMotion, onPressIn]
    );

    const handlePressOut = useCallback(
        (event: GestureResponderEvent) => {
            pressed.value = reducedMotion
                ? 0
                : withSpring(0, motion.spring.spatialSettle);
            onPressOut?.(event);
        },
        [pressed, reducedMotion, onPressOut]
    );

    const handlePress = useCallback(
        (event: GestureResponderEvent) => {
            if (!disabled && resolvedHaptic !== "none") {
                if (resolvedHaptic === "selection") triggerSelection();
                else if (resolvedHaptic === "medium") triggerMedium();
                else triggerLight();
            }
            onPress?.(event);
        },
        [
            disabled,
            resolvedHaptic,
            triggerLight,
            triggerSelection,
            triggerMedium,
            onPress,
        ]
    );

    const animatedStyle = useAnimatedStyle(() => {
        if (disabled) {
            return { opacity: 0.48 };
        }
        const scale = reducedMotion
            ? 1
            : interpolate(pressed.value, [0, 1], [1, spec.pressedScale]);
        const opacity =
            Platform.OS === "ios" && !disableRipple
                ? interpolate(pressed.value, [0, 1], [1, spec.pressedOpacity])
                : 1;
        if (!reducedMotion && resolvedMorph) {
            return {
                opacity,
                transform: [{ scale }],
                borderRadius: interpolate(
                    pressed.value,
                    [0, 1],
                    [resolvedMorph[0], resolvedMorph[1]]
                ),
            };
        }
        return {
            opacity,
            transform: [{ scale }],
        };
    });

    return (
        <AnimatedPressable
            {...rest}
            disabled={disabled}
            onPress={handlePress}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            android_ripple={
                disabled || disableRipple
                    ? undefined
                    : {
                          color: rippleColor
                              ? withAlpha(rippleColor, tint.stateLayer)
                              : getStateLayerColor(isDark),
                          foreground: true,
                      }
            }
            style={[{ overflow: "hidden" }, style, animatedStyle]}
        >
            {children}
        </AnimatedPressable>
    );
}
