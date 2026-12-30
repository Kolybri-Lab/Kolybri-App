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
    onLongPress,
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
    const isInteractive = Boolean(onPress || onLongPress);
    const containerStyle = {
        backgroundColor: backgroundColor ?? colors.surface.default,
        minHeight: height,
        paddingHorizontal: spacing.md,
        paddingVertical: subtitle ? spacing.smMd : 0,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: spacing.sm,
        ...dynamicBorderRadius(index, totalLength, radiusInt, radiusExt),
    };
    const content = (
        <>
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
                            preset="body.sm"
                            color={
                                textColor
                                    ? withAlpha(textColor, 0.8)
                                    : colors.text.secondary
                            }
                        >
                            {subtitle}
                        </Text>
                    ) : null}
                </View>
            </View>
            {children}
        </>
    );

    if (!isInteractive && !disabled) {
        return <View style={containerStyle}>{content}</View>;
    }

    return (
        <ExpressivePressable
            haptic="none"
            variant="card"
            radiusMorph={false}
            onPress={onPress}
            onLongPress={onLongPress}
            disabled={disabled}
            accessibilityRole="button"
            style={containerStyle}
        >
            {content}
        </ExpressivePressable>
    );
}
