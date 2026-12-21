import { useHaptic } from "@/hooks/useHaptics";
import { useTheme } from "@/hooks/useThemeStore";
import { copyToClipboard } from "@/utils/clipboard";
import { Check, Copy } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { StyleProp, TouchableOpacity, ViewStyle } from "react-native";
import Text from "./Text";

export interface CopyButtonProps {
    text?: string;
    getText?: () => string;
    size?: number;
    color?: string;
    successColor?: string;
    label?: string;
    copiedLabel?: string;
    style?: StyleProp<ViewStyle>;
    hitSlop?: number;
}

export default function CopyButton({
    text,
    getText,
    size = 20,
    color,
    successColor,
    label,
    copiedLabel = "Copié",
    style,
    hitSlop = 8,
}: CopyButtonProps) {
    const { colors } = useTheme();
    const haptics = useHaptic("success");
    const [copied, setCopied] = useState(false);
    const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        return () => {
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
        };
    }, []);

    const handleCopy = () => {
        const value = getText ? getText() : (text ?? "");
        if (!value) return;

        copyToClipboard(value);
        haptics();
        setCopied(true);

        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        timeoutRef.current = setTimeout(() => setCopied(false), 1500);
    };

    const activeColor = copied
        ? (successColor ?? colors.state.success)
        : (color ?? colors.text.primary);

    return (
        <TouchableOpacity
            onPress={handleCopy}
            hitSlop={hitSlop}
            activeOpacity={0.7}
            style={[
                {
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                },
                style,
            ]}
        >
            {copied ? (
                <Check size={size} color={activeColor} />
            ) : (
                <Copy size={size} color={activeColor} />
            )}
            {label && (
                <Text preset="control.sm" weight="medium" color={activeColor}>
                    {copied ? copiedLabel : label}
                </Text>
            )}
        </TouchableOpacity>
    );
}
