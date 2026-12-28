import { Text } from "@/components";
import { ExpressivePressable } from "@/components/ui";
import { formatGrade } from "@/features/grades";
import { useCurrentTime } from "@/hooks/useCurrentTime";
import { useTheme } from "@/hooks/useThemeStore";
import { routesNames } from "@/router/config/routesNames";
import { useResponsive } from "@/themes/responsive";
import { radius, spacing } from "@/themes/tokens";
import { useNavigation } from "@react-navigation/native";
import { View } from "react-native";

export default function GeneralAveragePreview({ period, hasRecentGrades }) {
    const { colors } = useTheme();
    const { cardPadH, cardPadV } = useResponsive();
    const navigation = useNavigation();
    const currentTime = useCurrentTime();

    if (!period) {
        return null;
    }

    return (
        <ExpressivePressable
            variant="card"
            radiusMorph={false}
            accessibilityRole="button"
            accessibilityLabel={`Moyenne générale ${formatGrade(period.realGeneralAverage)}`}
            onPress={() => {
                navigation.navigate(routesNames.client.grades.group, {
                    screen: routesNames.client.grades.content,
                });
            }}
            style={{
                width: "100%",
                minHeight: 64,
                backgroundColor: colors.surface.default,
                ...(hasRecentGrades
                    ? {
                          borderTopLeftRadius: radius.card,
                          borderTopRightRadius: radius.card,
                          borderBottomLeftRadius: radius.sm,
                          borderBottomRightRadius: radius.sm,
                      }
                    : { borderRadius: radius.card }),
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingHorizontal: cardPadH,
                paddingVertical: cardPadV,
                gap: spacing.sm,
            }}
        >
            <View
                style={{
                    flex: 1,
                    minWidth: 0,
                    justifyContent: "center",
                    gap: spacing.xxs,
                }}
            >
                <Text preset="title.md" emphasized uppercase oneLine>
                    Moyenne générale
                </Text>
                <View
                    style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: spacing.xs,
                    }}
                >
                    <Text preset="body.sm" color={colors.text.secondary} oneLine>
                        {period.label}
                    </Text>
                    <View
                        style={{
                            width: 4,
                            height: 4,
                            borderRadius: radius.pill,
                            backgroundColor: colors.text.secondary,
                        }}
                    />
                    <Text preset="body.sm" color={colors.text.secondary} oneLine>
                        {currentTime.date.split("-")[0]}
                    </Text>
                </View>
            </View>
            <Text preset="headline.md" emphasized color={colors.brand.primary}>
                {formatGrade(period.realGeneralAverage)}
            </Text>
        </ExpressivePressable>
    );
}
