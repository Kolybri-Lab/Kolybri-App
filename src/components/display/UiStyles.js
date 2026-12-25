import { radius, spacing } from "@/themes/tokens";
import { StyleSheet } from "react-native";

export const UiStyles = StyleSheet.create({
    title: {
        marginLeft: spacing.mdLg,
    },
    scrollview: {
        paddingBottom: spacing.xl,
    },
    subtitle: {
        marginLeft: spacing.mdLg,
    },
    paragraph: {
        marginLeft: spacing.lg,
        marginRight: spacing.mdLg,
        marginVertical: spacing.xs,
    },
    separationParent: {
        alignItems: "center",
        marginVertical: spacing.smMd,
    },
    separationChildren: {
        width: "92%",
        height: 1.4,
        borderRadius: radius.pill,
        marginLeft: spacing.lg,
        marginRight: spacing.mdLg,
        opacity: 0.4,
    },
    header: {
        flexDirection: "row",
        justifyContent: "center",
        paddingVertical: spacing.sm,
        marginHorizontal: spacing.xs,
        position: "relative",
    },
});

