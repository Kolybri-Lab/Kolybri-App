import { openExternalUrl } from "@/utils/url";
import { Text } from "../core";

export default function LinkText({
    href,
    color,
    underline = false,
    preset = "label.lg",
    emphasized = true,
    children,
    ...props
}) {
    const openURL = () => {
        openExternalUrl(href);
    };

    return (
        <Text
            color={color}
            onPress={openURL}
            preset={preset}
            emphasized={emphasized}
            decoration={underline ? "underline" : undefined}
            {...props}
        >
            {children}
        </Text>
    );
}
