import { Text } from "@/components";
import { formatGrade } from "@/features/grades";
import { useCurrentTime } from "@/hooks/useCurrentTime";
import { useHaptic } from "@/hooks/useHaptics";
import { useTheme } from "@/hooks/useThemeStore";
import { routesNames } from "@/router/config/routesNames";
import { useNavigation } from "@react-navigation/native";
import { TouchableOpacity, View } from "react-native";

export default function GeneralAveragePreview({ period, hasRecentGrades }) {
    const { colors } = useTheme();
    const navigation = useNavigation();
    const currentTime = useCurrentTime();
    const haptic = useHaptic("light");

    if (!period) {
        return null;
    }

    return (
        <TouchableOpacity
            onPress={() => {
                haptic();
                navigation.navigate(routesNames.client.grades.group, {
                    screen: routesNames.client.grades.content,
                });
            }}
            style={{
                width: "100%",
                backgroundColor: colors.surface.default,
                ...(hasRecentGrades
                    ? {
                          borderTopLeftRadius: 16,
                          borderTopRightRadius: 16,
                          borderBottomLeftRadius: 4,
                          borderBottomRightRadius: 4,
                      }
                    : { borderRadius: 16 }),
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingHorizontal: 20,
                paddingVertical: 15,
            }}
        >
            <View>
                <Text preset="cardTitle.lg">
                    {"Moyenne Générale".toUpperCase()}
                </Text>
                <View
                    style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 8,
                    }}
                >
                    <Text preset="meta.md" color={colors.text.secondary}>
                        {period.label}
                    </Text>
                    <View
                        style={{
                            width: 4,
                            height: 4,
                            borderRadius: 10,
                            backgroundColor: colors.text.secondary,
                        }}
                    />
                    <Text preset="meta.md" color={colors.text.secondary}>
                        {currentTime.date.split("-")[0]}
                    </Text>
                </View>
            </View>
            <Text
                preset="metric.xl"
                style={{ marginTop: 3 }}
                color={colors.brand.primary}
            >
                {formatGrade(period.realGeneralAverage)}
            </Text>
        </TouchableOpacity>
    );
}
