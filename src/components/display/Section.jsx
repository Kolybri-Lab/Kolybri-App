import { useTheme } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import dynamicBorderRadius from "@/utils/borderRadius";
import { Pressable, View } from "react-native";
import { Text } from "../core";

export default function Section({
    disabled = false,
    onPress,
    index = 0,
    totalLength = 0,
    radiusExt = 12,
    backgroundColor,
    textColor,
    radiusInt = 5,
    label,
    subtitle,
    icon,
    height = 54,
    children,
}) {
    const { colors } = useTheme();
    return (
        <Pressable
            onPress={onPress}
            disabled={disabled}
            style={({ pressed }) => ({
                backgroundColor:
                    backgroundColor ?? colors.surface.default,
                minHeight: height,
                paddingHorizontal: 14,
                paddingVertical: subtitle ? 8 : 0,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                opacity: pressed ? 0.6 : 1,
                ...dynamicBorderRadius(index, totalLength, radiusInt, radiusExt),
            })}
        >
            <View
                style={{
                    flex: 1,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                }}
            >
                {icon}
                <View style={{ flex: 1 }}>
                    <Text preset="cardTitle.md" color={textColor}>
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
        </Pressable>
    );
}

