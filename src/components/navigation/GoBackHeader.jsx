import { Text } from "@/components/core";
import { ExpressivePressable } from "@/components/ui";
import { useTheme } from "@/hooks/useThemeStore";
import { useResponsive } from "@/themes/responsive";
import { iconSize, radius, spacing, typography } from "@/themes/tokens";
import { useNavigation } from "@react-navigation/native";
import { ArrowLeft } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import Animated, {
    Extrapolation,
    interpolate,
    useAnimatedStyle,
    useReducedMotion,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const TITLE_LINE_HEIGHT = typography["headline.sm"].lineHeight;
const SUBTITLE_LINE_HEIGHT = typography["body.sm"].lineHeight;

/**
 * @param {object} [props]
 * @param {() => void} [props.onPress]
 * @param {string} [props.fallbackRoute]
 * @param {string} [props.title]
 * @param {string} [props.subtitle]
 * @param {string} [props.buttonBackgroundColor]
 * @param {import("react-native-reanimated").SharedValue<number>} [props.scrollY]
 * @param {number} [props.contentPaddingTop]
 * @param {(overflow: number) => void} [props.onSubtitleOverflowChange]
 * @param {import("react").ReactNode} [props.rightSlot]
 */
export default function GoBackHeader({
    onPress,
    fallbackRoute,
    title,
    subtitle,
    buttonBackgroundColor,
    scrollY,
    contentPaddingTop = spacing.md,
    onSubtitleOverflowChange,
    rightSlot,
} = {}) {
    const navigation = useNavigation();
    const { colors } = useTheme();
    const { headerBtnSize } = useResponsive();
    const insets = useSafeAreaInsets();
    const reducedMotion = useReducedMotion();

    const hasSubtitle = Boolean(title && subtitle);
    const [subtitleHeight, setSubtitleHeight] = useState(
        hasSubtitle ? SUBTITLE_LINE_HEIGHT : 0
    );

    const handleGoBack = () => {
        if (onPress) {
            onPress();
            return;
        }

        if (navigation.canGoBack()) {
            navigation.goBack();
            return;
        }

        const parent = navigation.getParent();
        if (parent && parent.canGoBack && parent.canGoBack()) {
            parent.goBack();
            return;
        }

        if (fallbackRoute) {
            navigation.navigate(fallbackRoute);
            return;
        }

        try {
            navigation.goBack();
        } catch {
            // ignore
        }
    };

    const titleRestTopInRow = (headerBtnSize - TITLE_LINE_HEIGHT) / 2;
    const titleShift = hasSubtitle
        ? Math.min(10, Math.round(subtitleHeight / 2))
        : 0;
    const subtitleTopInRow = titleRestTopInRow + TITLE_LINE_HEIGHT + spacing.xxs;
    const headerBottomFromRow = headerBtnSize + spacing.md;
    const subtitleBottomInRow = subtitleTopInRow - titleShift + subtitleHeight;
    const spaceInsideHeader = headerBottomFromRow - subtitleBottomInRow;
    const fadeDistance = Math.max(
        spacing.sm,
        spaceInsideHeader + contentPaddingTop
    );

    const titleAnimatedStyle = useAnimatedStyle(() => {
        if (!hasSubtitle || !scrollY) {
            return { transform: [{ translateY: 0 }] };
        }
        const progress = interpolate(
            scrollY.value,
            [0, fadeDistance],
            [0, 1],
            Extrapolation.CLAMP
        );
        return {
            transform: [
                {
                    translateY: interpolate(progress, [0, 1], [-titleShift, 0]),
                },
            ],
        };
    });

    const subtitleAnimatedStyle = useAnimatedStyle(() => {
        if (!hasSubtitle || !scrollY) {
            return { opacity: 1, transform: [{ translateY: -titleShift }] };
        }
        const progress = interpolate(
            scrollY.value,
            [0, fadeDistance],
            [0, 1],
            Extrapolation.CLAMP
        );
        return {
            opacity: interpolate(progress, [0, 1], [1, 0]),
            transform: [
                {
                    translateY: reducedMotion
                        ? -titleShift
                        : interpolate(
                              progress,
                              [0, 1],
                              [-titleShift, -titleShift - spacing.xs]
                          ),
                },
            ],
        };
    });

    const handleSubtitleLayout = (event) => {
        const nextHeight = Math.round(event.nativeEvent.layout.height);
        if (nextHeight <= 0) return;
        if (nextHeight !== subtitleHeight) {
            setSubtitleHeight(nextHeight);
        }
        if (onSubtitleOverflowChange) {
            const nextShift = Math.min(10, Math.round(nextHeight / 2));
            const nextBottom = subtitleTopInRow - nextShift + nextHeight;
            const overflow = Math.max(0, nextBottom - headerBottomFromRow);
            onSubtitleOverflowChange(overflow);
        }
    };

    return (
        <View
            style={{
                paddingTop: insets.top + spacing.lg,
                paddingBottom: spacing.md,
                backgroundColor: title ? colors.background.app : undefined,
                zIndex: 999,
            }}
        >
            <View
                style={{
                    position: "relative",
                    flexDirection: "row",
                    alignItems: "center",
                    gap: spacing.smMd,
                    minHeight: headerBtnSize,
                }}
            >
                <ExpressivePressable
                    variant="icon"
                    radiusMorph={[headerBtnSize / 2, radius.input]}
                    onPress={handleGoBack}
                    hitSlop={4}
                    accessibilityRole="button"
                    accessibilityLabel="Retour"
                    style={{
                        zIndex: 1000,
                        width: headerBtnSize,
                        height: headerBtnSize,
                        borderRadius: radius.pill,
                        backgroundColor:
                            buttonBackgroundColor ?? colors.surface.default,
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                    }}
                >
                    <ArrowLeft
                        size={iconSize.md}
                        strokeWidth={2.5}
                        color={colors.text.primary}
                    />
                </ExpressivePressable>
                {!!title && (
                    <Animated.View
                        style={[
                            { flex: 1, minWidth: 0 },
                            hasSubtitle
                                ? scrollY
                                    ? titleAnimatedStyle
                                    : { transform: [{ translateY: -titleShift }] }
                                : null,
                        ]}
                    >
                        <Text preset="headline.sm" emphasized oneLine>
                            {title}
                        </Text>
                    </Animated.View>
                )}
                {hasSubtitle && (
                    <Animated.View
                        pointerEvents="none"
                        onLayout={handleSubtitleLayout}
                        style={[
                            {
                                position: "absolute",
                                left: headerBtnSize + spacing.smMd,
                                right: rightSlot
                                    ? headerBtnSize * 2 + spacing.md
                                    : 0,
                                top: subtitleTopInRow,
                            },
                            scrollY
                                ? subtitleAnimatedStyle
                                : { transform: [{ translateY: -titleShift }] },
                        ]}
                    >
                        <Text
                            preset="body.sm"
                            color={colors.text.secondary}
                            oneLine={Boolean(rightSlot)}
                        >
                            {subtitle}
                        </Text>
                    </Animated.View>
                )}
                {rightSlot ? (
                    <View
                        style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: spacing.xs,
                            flexShrink: 0,
                        }}
                    >
                        {rightSlot}
                    </View>
                ) : null}
            </View>
        </View>
    );
}

