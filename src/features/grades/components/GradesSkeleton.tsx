import { ContentFrame, Skeleton } from "@/components/ui";
import { useTheme } from "@/hooks/useThemeStore";
import { useResponsive } from "@/themes/responsive";
import { radius, spacing } from "@/themes/tokens";
import { StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

/**
 * First-load skeleton matching the Grades screen layout (zero layout shift).
 */
export function GradesSkeleton() {
    const { colors } = useTheme();
    const { screenX, heroCardMinH, headerBtnSize, isCompact, ms } =
        useResponsive();

    return (
        <SafeAreaView
            edges={["top"]}
            style={[styles.root, { backgroundColor: colors.background.app }]}
        >
            <ContentFrame style={{ paddingHorizontal: screenX }}>
                <View style={styles.headerRow}>
                    <Skeleton
                        width={isCompact ? 124 : 148}
                        height={headerBtnSize}
                        borderRadius={radius.pill}
                    />
                    <Skeleton
                        width={headerBtnSize}
                        height={headerBtnSize}
                        borderRadius={radius.pill}
                    />
                </View>

                <View style={styles.heroRow}>
                    <View style={styles.heroLeftCol}>
                        <Skeleton
                            height={heroCardMinH}
                            borderRadius={radius.card}
                        />
                        <Skeleton
                            height={heroCardMinH}
                            borderRadius={radius.card}
                        />
                    </View>
                    <Skeleton
                        width={isCompact ? 84 : ms(112)}
                        height={heroCardMinH * 2 + spacing.sm}
                        borderRadius={radius.card}
                    />
                </View>

                <Skeleton
                    height={56}
                    borderRadius={radius.card}
                    style={styles.councilSpacer}
                />

                <View style={styles.listHeader}>
                    <Skeleton width={116} height={14} borderRadius={radius.sm} />
                    <Skeleton width={64} height={14} borderRadius={radius.sm} />
                </View>

                <View style={styles.list}>
                    {[0, 1, 2, 3, 4].map((idx) => (
                        <Skeleton
                            key={idx}
                            height={64}
                            borderRadius={radius.card}
                        />
                    ))}
                </View>
            </ContentFrame>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1 },
    headerRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginTop: spacing.mdLg,
        marginBottom: spacing.heroGap,
    },
    heroRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.smMd,
    },
    heroLeftCol: {
        flex: 1,
        gap: spacing.sm,
    },
    councilSpacer: {
        marginTop: spacing.smMd,
        marginBottom: spacing.heroGap,
    },
    listHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        paddingHorizontal: spacing.xs,
        marginBottom: spacing.sm,
    },
    list: {
        gap: spacing.cardGap,
    },
});
