import { ExpressivePressable } from "@/components/ui/ExpressivePressable";
import { useHaptic } from "@/hooks/useHaptics";
import { useTheme } from "@/hooks/useThemeStore";
import { iconSize, radius, spacing } from "@/themes/tokens";
import { copyToClipboard } from "@/utils/clipboard";
import Check from "lucide-react-native/icons/check";
import Copy from "lucide-react-native/icons/copy";
import { useEffect, useRef, useState } from "react";
import { type StyleProp, type ViewStyle } from "react-native";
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
    size = iconSize.md,
    color,
    successColor,
    label,
    copiedLabel = "Copié",
    style,
    hitSlop = spacing.sm,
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
        <ExpressivePressable
            variant="icon"
            haptic="none"
            radiusMorph={[radius.sm, radius.tile]}
            onPress={handleCopy}
            hitSlop={hitSlop}
            accessibilityRole="button"
            accessibilityLabel={copied ? copiedLabel : (label ?? "Copier")}
            style={[
                {
                    flexDirection: "row",
                    alignItems: "center",
                    gap: spacing.xs,
                    padding: spacing.xs,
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
                <Text preset="label.lg" color={activeColor}>
                    {copied ? copiedLabel : label}
                </Text>
            )}
        </ExpressivePressable>
    );
}
