import { Text } from "@/components";
import { formatGrade } from "@/features/grades";
import { useHaptic } from "@/hooks/useHaptics";
import { useTheme } from "@/hooks/useThemeStore";
import { routesNames } from "@/router/config/routesNames";
import { withAlpha } from "@/themes/color";
import { useNavigation } from "@react-navigation/native";
import { FlatList, TouchableOpacity, View } from "react-native";

const RADIUS_IN = 4;
const RADIUS_OUT = 16;

export default function LastGrades({ grades }) {
    const navigation = useNavigation();
    const haptic = useHaptic("light");

    const count = Array.isArray(grades) ? grades.length : 0;
    if (count === 0) {
        return null;
    }

    return (
        <FlatList
            data={grades}
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ height: 70 }}
            keyExtractor={(item) => `${item.id}-${item.libelle}`}
            contentContainerStyle={{ gap: 3 }}
            renderItem={({ item, index }) => (
                <TouchableOpacity
                    onPress={() => {
                        haptic();
                        navigation.navigate(routesNames.client.grades.group, {
                            screen: routesNames.client.grades.details,
                            params: {
                                gradeData: {
                                    id: item.id,
                                    libelle: item.libelle,
                                    date: item.date,
                                    codes: {
                                        period: item.periodCode,
                                        discipline: item.disciplineCode,
                                    },
                                },
                            },
                        });
                    }}
                >
                    <GradeCard grade={item} index={index} count={count} />
                </TouchableOpacity>
            )}
        />
    );
}

const GradeCard = ({ grade, index, count }) => {
    const { colors } = useTheme();

    if (!grade?.disciplineName) return null;

    let borderBottomRadius = {};
    if (index === 0 && count > 1) {
        borderBottomRadius = {
            borderBottomLeftRadius: RADIUS_OUT,
            borderBottomRightRadius: RADIUS_IN,
        };
    } else if (count === 1) {
        borderBottomRadius = {
            borderBottomLeftRadius: RADIUS_OUT,
            borderBottomRightRadius: RADIUS_OUT,
        };
    } else if (index === count - 1 && count > 1) {
        borderBottomRadius = {
            borderBottomLeftRadius: RADIUS_IN,
            borderBottomRightRadius: RADIUS_OUT,
        };
    } else if (count > 1) {
        borderBottomRadius = {
            borderBottomLeftRadius: RADIUS_IN,
            borderBottomRightRadius: RADIUS_IN,
        };
    }

    const accent = grade.disciplineColor || colors.brand.primary;
    const hasNumeric = grade.numericValue !== null;

    return (
        <View
            style={[
                {
                    backgroundColor: colors.surface.default,
                    borderTopRightRadius: RADIUS_IN,
                    borderTopLeftRadius: RADIUS_IN,
                    width: 120,
                    height: 70,
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                    justifyContent: "space-between",
                },
                borderBottomRadius,
            ]}
        >
            <Text
                preset="cardTitle.sm"
                align="left"
                oneLine
                color={accent}
                maxFontSizeMultiplier={1.15}
            >
                {grade.disciplineName.toUpperCase()}
            </Text>

            <View
                style={{
                    flexDirection: "row",
                    alignItems: "flex-start",
                    justifyContent: "center",
                    marginTop: -5,
                    marginLeft: 5,
                }}
            >
                {hasNumeric ? (
                    <>
                        <Text
                            preset="metric.md"
                            color={withAlpha(accent, 0.9)}
                            maxFontSizeMultiplier={1.15}
                        >
                            {formatGrade(grade.numericValue)}
                            <Text
                                preset="meta.sm"
                                color={colors.text.secondary}
                                maxFontSizeMultiplier={1.15}
                            >
                                /{formatGrade(grade.outOf, "auto")}
                            </Text>
                        </Text>
                        <Text
                            preset="meta.sm"
                            color={colors.text.secondary}
                            maxFontSizeMultiplier={1.15}
                        >
                            ({formatGrade(grade.coef, "auto")})
                        </Text>
                    </>
                ) : (
                    <Text
                        preset="badge.sm"
                        color={colors.text.secondary}
                        maxFontSizeMultiplier={1.15}
                    >
                        {grade.statusShort ?? "—"}
                    </Text>
                )}
            </View>
        </View>
    );
};
