import { useTheme } from "@/hooks/useThemeStore";
import { motion, radius, spacing } from "@/themes/tokens";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import Animated, {
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

export default function Modal({ children, visible, handleClose }) {
    const [isRendered, setIsRendered] = useState(false);
    const translateY = useSharedValue(500);
    const opacity = useSharedValue(0);
    const reducedMotion = useReducedMotion();

    const { colors } = useTheme();

    useEffect(() => {
        if (visible) {
            setIsRendered(true);
            translateY.value = reducedMotion
                ? 0
                : withTiming(0, { duration: motion.duration.slow });
            opacity.value = reducedMotion
                ? 1
                : withTiming(1, { duration: motion.duration.normal });
        } else if (reducedMotion) {
            translateY.value = 500;
            opacity.value = 0;
            setIsRendered(false);
        } else {
            translateY.value = withTiming(
                500,
                { duration: motion.duration.slow },
                () => {
                    scheduleOnRN(setIsRendered, false);
                }
            );
            opacity.value = withTiming(0, { duration: motion.duration.normal });
        }
    }, [visible, reducedMotion]);

    const modalStyle = useAnimatedStyle(() => ({
        transform: [{ translateY: translateY.value }],
    }));

    const backdropStyle = useAnimatedStyle(() => ({
        opacity: opacity.value,
    }));

    if (!isRendered) return null;

    return (
        <View
            style={{
                position: "absolute",
                width: "100%",
                height: "100%",
                zIndex: 1000,
            }}
        >
            {/* Backdrop */}
            <Animated.View
                style={[
                    {
                        flex: 1,
                        // Intentional fixed dark scrim for modal backdrop
                        backgroundColor: "rgba(0,0,0,0.7)",
                    },
                    backdropStyle,
                ]}
            >
                <Pressable onPress={handleClose} style={{ flex: 1 }} />
            </Animated.View>

            {/* Sheet */}
            <Animated.View
                style={[
                    {
                        position: "absolute",
                        bottom: 0,
                        width: "100%",
                        backgroundColor: colors.surface.raised,
                        borderTopLeftRadius: radius.modal,
                        borderTopRightRadius: radius.modal,
                        paddingHorizontal: spacing.lg,
                        paddingTop: spacing.md,
                        paddingBottom: spacing.xl,
                        minHeight: (1 / 3) * 100 + "%", // 1/3 of the screen
                        maxHeight: (4 / 6) * 100 + "%",
                    },
                    modalStyle,
                ]}
            >
                {/* Drag handle */}
                <View
                    style={{
                        width: 48,
                        height: 4,
                        backgroundColor: colors.surface.default,
                        borderRadius: radius.pill,
                        alignSelf: "center",
                        marginBottom: spacing.lg,
                    }}
                />

                {/* Content area — vide */}
                {children}
            </Animated.View>
        </View>
    );
}
