import Text from "@/components/core/Text";
import { type StyleProp, type TextStyle } from "react-native";

export interface SubjectTitleProps {
    children: string;
    color: string;
    size?: "md" | "sm";
    lineThrough?: boolean;
    oneLine?: boolean;
    style?: StyleProp<TextStyle>;
}

/**
 * Signature subject title shared across screens (M3E Title Emphasized in Baloo 2).
 */
export function SubjectTitle({
    children,
    color,
    size = "md",
    lineThrough = false,
    oneLine = true,
    style,
}: SubjectTitleProps) {
    return (
        <Text
            preset={size === "sm" ? "title.sm" : "title.md"}
            emphasized
            color={color}
            decoration={lineThrough ? "line-through" : "none"}
            oneLine={oneLine}
            style={[{ flexShrink: 1 }, style]}
        >
            {children}
        </Text>
    );
}
