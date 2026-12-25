import { BackArrow } from "@/components/svg";
import { ExpressivePressable } from "@/components/ui";
import { useTheme } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import { useResponsive } from "@/themes/responsive";
import { getTintAlpha, iconSize, radius, spacing } from "@/themes/tokens";
import { useNavigation } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function GoBackHeader({ onPress, fallbackRoute } = {}) {
    const navigation = useNavigation();
    const { colors, isDark } = useTheme();
    const { headerBtnSize } = useResponsive();
    const tint = getTintAlpha(isDark);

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

    return (
        <SafeAreaView
            style={{
                alignItems: "center",
                flexDirection: "row",
                zIndex: 999,
            }}
        >
            <ExpressivePressable
                variant="icon"
                radiusMorph={[headerBtnSize / 2, radius.input]}
                onPress={handleGoBack}
                hitSlop={spacing.sm}
                accessibilityRole="button"
                accessibilityLabel="Retour"
                style={{
                    top: spacing.sm,
                    zIndex: 1000,
                    width: headerBtnSize,
                    height: headerBtnSize,
                    borderRadius: radius.pill,
                    backgroundColor: withAlpha(colors.text.primary, tint.medium),
                    alignItems: "center",
                    justifyContent: "center",
                }}
            >
                <BackArrow size={iconSize.lg} />
            </ExpressivePressable>
        </SafeAreaView>
    );
}

