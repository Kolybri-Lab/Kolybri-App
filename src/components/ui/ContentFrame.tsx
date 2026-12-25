import { useResponsive } from "@/themes/responsive";
import type { ReactNode } from "react";
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";

export interface ContentFrameProps {
    children: ReactNode;
    style?: StyleProp<ViewStyle>;
}

/**
 * Centers screen content, caps width on tablets/foldables (680dp),
 * and constrains width in DEV when simulating smaller viewports.
 */
export function ContentFrame({ children, style }: ContentFrameProps) {
    const { contentMaxWidth, isSimulatedWidth, width, realWidth } =
        useResponsive();
    const devConstrainedWidth =
        __DEV__ && isSimulatedWidth && width < realWidth ? width : undefined;
    const effectiveMaxWidth = devConstrainedWidth ?? contentMaxWidth;

    return (
        <View
            style={[
                styles.base,
                effectiveMaxWidth !== undefined && {
                    maxWidth: effectiveMaxWidth,
                },
                style,
            ]}
        >
            {children}
        </View>
    );
}

const styles = StyleSheet.create({
    base: {
        width: "100%",
        alignSelf: "center",
    },
});
