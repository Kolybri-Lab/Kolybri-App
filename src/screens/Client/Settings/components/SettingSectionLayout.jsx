import { GoBackHeader, ScreenStack } from "@/components";
import { ContentFrame } from "@/components/ui";
import { useTheme } from "@/hooks/useThemeStore";
import { useResponsive } from "@/themes/responsive";
import { spacing } from "@/themes/tokens";
import { useState } from "react";
import Animated, {
    useAnimatedScrollHandler,
    useSharedValue,
} from "react-native-reanimated";

export default function SettingSectionLayout({
    label = undefined,
    subtitle = undefined,
    children,
}) {
    const { colors } = useTheme();
    const { screenX } = useResponsive();
    const scrollY = useSharedValue(0);
    const [subtitleOverflow, setSubtitleOverflow] = useState(0);

    const scrollHandler = useAnimatedScrollHandler({
        onScroll: (event) => {
            scrollY.value = event.contentOffset.y;
        },
    });

    const contentPaddingTop = spacing.md + subtitleOverflow;

    return (
        <ScreenStack
            horizontalSpacing={0}
            style={{ backgroundColor: colors.background.app }}
        >
            <ContentFrame style={{ paddingHorizontal: screenX }}>
                <GoBackHeader
                    title={label}
                    subtitle={subtitle}
                    buttonBackgroundColor={colors.surface.default}
                    scrollY={scrollY}
                    contentPaddingTop={contentPaddingTop}
                    onSubtitleOverflowChange={setSubtitleOverflow}
                />
            </ContentFrame>
            <Animated.ScrollView
                showsVerticalScrollIndicator={false}
                scrollEventThrottle={16}
                onScroll={scrollHandler}
                contentContainerStyle={{
                    flexGrow: 1,
                }}
            >
                <ContentFrame
                    style={{
                        flexGrow: 1,
                        paddingHorizontal: screenX,
                        paddingTop: contentPaddingTop,
                        paddingBottom: spacing.xl,
                    }}
                >
                    {children}
                </ContentFrame>
            </Animated.ScrollView>
        </ScreenStack>
    );
}

