import { GoBackHeader, ScreenStack, Text } from "@/components";
import { useTheme } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import { ScrollView, View } from "react-native";

export default function SettingSectionLayout({
    label = undefined,
    subtitle = undefined,
    children,
}) {
    const { colors } = useTheme();
    return (
        <ScreenStack
            horizontalSpacing={0}
            style={{ backgroundColor: colors.background.app }}
        >
            <View style={{ paddingHorizontal: 18 }}>
                <GoBackHeader />
                <View style={{ marginBottom: 38, marginTop: 8, gap: 6 }}>
                    <Text preset="heading.hero" family="petrona">
                        {label}
                    </Text>
                    <Text
                        preset="body.md"
                        color={withAlpha(colors.text.primary, 0.5)}
                    >
                        {subtitle}
                    </Text>
                </View>
            </View>
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{
                    flexGrow: 1,
                    paddingHorizontal: 18,
                }}
            >
                {children}
            </ScrollView>
        </ScreenStack>
    );
}

