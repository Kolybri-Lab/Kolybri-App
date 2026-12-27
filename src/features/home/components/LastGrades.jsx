import { Text } from "@/components";
import { ExpressivePressable } from "@/components/ui";
import { formatGrade } from "@/features/grades";
import { useTheme } from "@/hooks/useThemeStore";
import { routesNames } from "@/router/config/routesNames";
import { useResponsive } from "@/themes/responsive";
import { radius, spacing } from "@/themes/tokens";
import { useNavigation } from "@react-navigation/native";
import { FlatList, StyleSheet, View } from "react-native";

export default function LastGrades({ grades }) {
    const navigation = useNavigation();

    if (!Array.isArray(grades) || grades.length === 0) {
        return null;
    }

    return (
        <FlatList
            data={grades}
            horizontal
            showsHorizontalScrollIndicator={false}
            keyExtractor={(item) => `${item.id}-${item.libelle}`}
            contentContainerStyle={styles.listContent}
            renderItem={({ item, index }) => (
                <GradeCard
                    grade={item}
                    isFirst={index === 0}
                    isLast={index === grades.length - 1}
                    onPress={() => {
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
                />
            )}
        />
    );
}

const GradeCard = ({ grade, isFirst, isLast, onPress }) => {
    const { colors } = useTheme();
    const { cardPadH, cardPadV, ms } = useResponsive();

    if (!grade?.disciplineName) return null;

    const accent = grade.disciplineColor || colors.brand.primary;
    const hasNumeric = grade.numericValue !== null;
    const showOutOf = hasNumeric && grade.outOf !== 20;

    return (
        <ExpressivePressable
            variant="card"
            radiusMorph={false}
            accessibilityRole="button"
            accessibilityLabel={`${grade.disciplineName}${hasNumeric ? `, ${formatGrade(grade.numericValue)} sur ${formatGrade(grade.outOf, "auto")}` : ""}`}
            onPress={onPress}
            style={[
                styles.card,
                {
                    width: ms(136),
                    paddingHorizontal: cardPadH,
                    paddingVertical: cardPadV,
                    backgroundColor: colors.surface.default,
                    borderBottomLeftRadius: isFirst ? radius.md : radius.sm,
                    borderBottomRightRadius: isLast ? radius.md : radius.sm,
                },
            ]}
        >
            <Text
                preset="label.md"
                emphasized
                uppercase
                color={accent}
                oneLine
            >
                {grade.disciplineName}
            </Text>

            <View style={styles.valueRow}>
                {hasNumeric ? (
                    <>
                        <Text
                            preset="title.md"
                            emphasized
                            color={accent}
                            oneLine
                        >
                            {formatGrade(grade.numericValue)}
                            {showOutOf ? (
                                <Text
                                    preset="label.sm"
                                    color={colors.text.secondary}
                                >
                                    /{formatGrade(grade.outOf, "auto")}
                                </Text>
                            ) : null}
                        </Text>
                        <Text preset="label.sm" color={colors.text.secondary}>
                            ×{formatGrade(grade.coef, "auto")}
                        </Text>
                    </>
                ) : (
                    <Text
                        preset="title.md"
                        emphasized
                        color={accent}
                        oneLine
                    >
                        {grade.statusShort ?? "—"}
                    </Text>
                )}
            </View>
        </ExpressivePressable>
    );
};

const styles = StyleSheet.create({
    listContent: {
        gap: spacing.tileGap,
    },
    card: {
        borderTopLeftRadius: radius.sm,
        borderTopRightRadius: radius.sm,
        minHeight: 64,
        justifyContent: "center",
        gap: spacing.xxs,
    },
    valueRow: {
        flexDirection: "row",
        alignItems: "baseline",
        justifyContent: "space-between",
        gap: spacing.xs,
    },
});
