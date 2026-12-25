import { useTheme } from "@/hooks/useThemeStore";
import { Text } from "../core";
import { UiStyles } from "./UiStyles";

export default function Title({ children, ...props }) {
    const theme = useTheme();
    return (
        <Text
            style={UiStyles.title}
            color={theme.colors.brand.primary}
            preset="headline.sm"
            emphasized
            {...props}
        >
            {children}
        </Text>
    );
}

