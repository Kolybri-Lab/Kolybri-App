import { Text } from "@/components";
import Period from "@/features/grades/models/Period";
import { formatGradeText } from "@/features/grades/utils/helpers";
import { useCurrentTime } from "@/hooks/useCurrentTime";
import { useHaptic } from "@/hooks/useHaptics";
import { useTheme } from "@/hooks/useThemeStore";
import { routesNames } from "@/router/config/routesNames";
import { useNavigation } from "@react-navigation/native";
import { useMemo } from "react";
import { TouchableOpacity, View } from "react-native";

export default function GeneralAveragePreview({ gradesData }) {
    const { colors } = useTheme();
    const navigation = useNavigation();
    const currentTime = useCurrentTime();
    const haptic = useHaptic("light");
    const activePeriodData = gradesData?.activePeriod?.periodCode
        ? gradesData[gradesData.activePeriod.periodCode]
        : null;

    const generalAverage = useMemo(() => {
        if (!activePeriodData) return null;
        try {
            return new Period(activePeriodData).makeGeneralAverage();
        } catch {
            return null;
        }
    }, [activePeriodData]);

    if (!gradesData?.activePeriod || !activePeriodData) {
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
                ...((gradesData?.lastGrades?.length ?? 0) >= 1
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
            <View style={{}}>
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
                        {gradesData.activePeriod.periodName}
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
                {formatGradeText(generalAverage)}
            </Text>
        </TouchableOpacity>
    );
}

