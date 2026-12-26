import { Section, Text } from "@/components";
import { useHaptic } from "@/hooks/useHaptics";
import { useTheme } from "@/hooks/useThemeStore";
import { radius, spacing } from "@/themes/tokens";
import { copyToClipboard } from "@/utils/clipboard";
import * as Application from "expo-application";
import Constants from "expo-constants";
import { useRef, useState } from "react";
import { Platform, View } from "react-native";
import Animated, {
    cancelAnimation,
    runOnJS,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withDelay,
    withSequence,
    withTiming,
} from "react-native-reanimated";
import SettingSectionLayout from "../components/SettingSectionLayout";

const TAP_THRESHOLD = 5;
const TAP_TIMEOUT = 250;

export default function PlusScreen({ route }) {
    const label = route?.params?.label || "Plus";
    const { colors } = useTheme();
    const reduceMotion = useReducedMotion();
    const haptics = useHaptic("success");

    const { major, minor, patch } = Platform.constants.reactNativeVersion;
    const rnVersion = `${major}.${minor}.${patch}`; // ex: "0.74.5"

    const commitHash =
        Constants?.expoConfig?.extra?.commitHash ??
        Constants?.manifest2?.extra?.expoClient?.extra?.commitHash ??
        "Inconnu";

    const infos = {
        "Nom de l'application": Application.applicationName,
        Version: Constants.expoConfig?.version,
        Commit: commitHash,
        "Numéro de build": Application.nativeBuildVersion,
    };

    const debug = {
        "React Native": rnVersion,
        Expo: Constants?.expoConfig?.sdkVersion,
    };

    const infosEntries = Object.entries(infos);
    const debugEntries = Object.entries(debug);

    const tapCount = useRef(0);
    const lastTapTime = useRef(0);
    const [toastMessage, setToastMessage] = useState(null);
    const toastOpacity = useSharedValue(0);

    const toastStyle = useAnimatedStyle(() => ({
        opacity: toastOpacity.value,
    }));

    const handleBuildNumberPress = () => {
        const now = Date.now();
        if (now - lastTapTime.current > TAP_TIMEOUT) {
            tapCount.current = 0;
        }
        tapCount.current += 1;
        lastTapTime.current = now;

        if (tapCount.current >= TAP_THRESHOLD) {
            tapCount.current = 0;
            triggerToast("🫣 Hey petit malin 🫣");
        }
    };

    const handleCopyEntry = (key, value) => {
        const formatted = `${key} : ${String(value)}`;
        copyToClipboard(formatted);
        haptics();
        triggerToast(`Copié : ${formatted}`);
    };

    const triggerToast = (message) => {
        cancelAnimation(toastOpacity);
        setToastMessage(message);
        const fadeIn = reduceMotion ? 0 : 200;
        const fadeOut = reduceMotion ? 0 : 300;
        toastOpacity.value = withSequence(
            withTiming(1, { duration: fadeIn }),
            withDelay(
                1800,
                withTiming(0, { duration: fadeOut }, (finished) => {
                    if (finished) runOnJS(setToastMessage)(null);
                })
            )
        );
    };

    return (
        <SettingSectionLayout label={label}>
            <View style={{ gap: spacing.tileGap }}>
                <Text
                    style={{ paddingHorizontal: spacing.sm }}
                    preset="title.sm"
                    emphasized
                    uppercase
                    color={colors.text.primary}
                >
                    Informations
                </Text>
                {infosEntries.map(([key, value], index) => {
                    const isBuildNumber = key === "Numéro de build";
                    return (
                        <Section
                            key={key}
                            label={key}
                            subtitle={String(value)}
                            index={index}
                            totalLength={infosEntries.length}
                            onPress={
                                isBuildNumber ? handleBuildNumberPress : undefined
                            }
                            onLongPress={() => handleCopyEntry(key, value)}
                        />
                    );
                })}
            </View>
            <View style={{ gap: spacing.tileGap, marginTop: spacing.sectionGap }}>
                <Text
                    style={{ paddingHorizontal: spacing.sm }}
                    color={colors.text.primary}
                    preset="title.sm"
                    emphasized
                    uppercase
                >
                    Debug
                </Text>
                {debugEntries.map(([key, value], index) => (
                    <Section
                        key={key}
                        label={key}
                        subtitle={String(value)}
                        index={index}
                        totalLength={debugEntries.length}
                        onLongPress={() => handleCopyEntry(key, value)}
                    />
                ))}
            </View>

            {toastMessage && (
                <Animated.View
                    pointerEvents="none"
                    style={[
                        {
                            position: "absolute",
                            bottom: spacing.xxl,
                            alignSelf: "center",
                            backgroundColor: colors.surface.raised,
                            paddingVertical: spacing.smMd,
                            paddingHorizontal: spacing.mdLg,
                            borderRadius: radius.pill,
                        },
                        toastStyle,
                    ]}
                >
                    <Text preset="label.lg" emphasized>
                        {toastMessage}
                    </Text>
                </Animated.View>
            )}
        </SettingSectionLayout>
    );
}

