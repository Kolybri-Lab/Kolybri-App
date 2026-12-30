import { useTheme } from "@/hooks/useThemeStore";
import { resolveFontFamily, typography } from "@/themes/tokens";
import { ComponentRef, forwardRef, useMemo } from "react";
import {
    TextInput as RNTextInput,
    TextInputProps as RNTextInputProps,
    TextStyle,
} from "react-native";

export type TextInputProps = RNTextInputProps;

const TextInput = forwardRef<ComponentRef<typeof RNTextInput>, TextInputProps>(
    function TextInput({ style, placeholderTextColor, ...props }, ref) {
        const { colors } = useTheme();

        const baseStyle = useMemo<TextStyle>(
            () => ({
                fontFamily: resolveFontFamily("baloo", "medium"),
                fontSize: typography["body.lg"].fontSize,
                color: colors.text.primary,
                includeFontPadding: false,
            }),
            [colors.text.primary]
        );

        return (
            <RNTextInput
                ref={ref}
                placeholderTextColor={placeholderTextColor ?? colors.text.secondary}
                {...props}
                style={style ? [baseStyle, style] : baseStyle}
            />
        );
    }
);

export default TextInput;
