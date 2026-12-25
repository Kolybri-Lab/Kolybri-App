import { ExpressivePressable } from "@/components/ui";
import { useTheme } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import { radius, spacing } from "@/themes/tokens";
import dynamicBorderRadius from "@/utils/borderRadius";
import { View } from "react-native";
import { Text } from "../core";

export default function Section({
    disabled = false,
    onPress,
    index = 0,
    totalLength = 0,
    radiusExt = radius.input,
    backgroundColor,
    textColor,
    radiusInt = radius.tile,
    label,
    subtitle,
    icon,
    height = 54,
    children,
}) {
    const { colors } = useTheme();
    return (
        <ExpressivePressable
            variant="card"
            radiusMorph={false}
            onPress={onPress}
            disabled={disabled}
            accessibilityRole="button"
            style={{
                backgroundColor: backgroundColor ?? colors.surface.default,
                minHeight: height,
                paddingHorizontal: spacing.md,
                paddingVertical: subtitle ? spacing.smMd : 0,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: spacing.sm,
                ...dynamicBorderRadius(index, totalLength, radiusInt, radiusExt),
            }}
        >
            <View
                style={{
                    flex: 1,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: spacing.smMd,
                }}
            >
                {icon}
                <View style={{ flex: 1, gap: spacing.xxs }}>
                    <Text preset="title.md" color={textColor}>
                        {label}
                    </Text>
                    {subtitle ? (
                        <Text
                            preset="body.md"
                            color={withAlpha(
                                textColor ?? colors.text.primary,
                                textColor ? 0.75 : 0.5
                            )}
                        >
                            {subtitle}
                        </Text>
                    ) : null}
                </View>
            </View>
            {children}
        </ExpressivePressable>
    );
}

