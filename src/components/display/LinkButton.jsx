import { ExpressivePressable } from "@/components/ui";
import { openExternalUrl } from "@/utils/url";

export default function LinkButton({ url, styles, children }) {
    const openURL = () => {
        openExternalUrl(url);
    };

    return (
        <ExpressivePressable
            variant="card"
            radiusMorph={false}
            style={styles}
            onPress={openURL}
            accessibilityRole="link"
        >
            {children}
        </ExpressivePressable>
    );
}
