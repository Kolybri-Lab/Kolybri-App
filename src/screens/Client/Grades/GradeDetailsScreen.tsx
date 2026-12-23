import { Text } from "@/components/core";
import GoBackHeader from "@/components/navigation/GoBackHeader";
import { GradeDetailBody } from "@/features/grades/components/GradeDetailModal";
import type { GradeDetailsRouteParams } from "@/features/grades/types";
import { findHydratedGrade, useGrades } from "@/features/grades/useGrades";
import { useTheme } from "@/hooks/useThemeStore";
import { useUserStore } from "@/hooks/useUserStore";
import { routesNames } from "@/router/config/routesNames";
import { withAlpha } from "@/themes/color";
import { type FC, useMemo } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const TypedGoBackHeader = GoBackHeader as FC<{
    onPress?: () => void;
    fallbackRoute?: string;
}>;

export function GradeDetailsScreen({
    route,
}: {
    route?: { params?: GradeDetailsRouteParams };
}) {
    const { colors } = useTheme();
    const token = useUserStore((s) => s.token);
    const { data } = useGrades(token);

    const hydrated = useMemo(
        () => findHydratedGrade(data, route?.params),
        [data, route?.params]
    );

    const subjectLabel = hydrated
        ? hydrated.grade.subDisciplineName
            ? `${hydrated.grade.disciplineName} · ${hydrated.grade.subDisciplineName}`
            : hydrated.grade.disciplineName
        : "";

    return (
        <SafeAreaView
            edges={["top"]}
            style={[
                styles.detailsScreenRoot,
                { backgroundColor: colors.background.app },
            ]}
        >
            <View style={styles.detailsScreenHeader}>
                <TypedGoBackHeader
                    fallbackRoute={routesNames.client.grades.content}
                />
            </View>
            <ScrollView
                style={styles.flexOne}
                contentContainerStyle={styles.detailsScreenContent}
                showsVerticalScrollIndicator={false}
            >
                {hydrated ? (
                    <View
                        style={[
                            styles.detailsScreenCard,
                            {
                                backgroundColor: colors.surface.default,
                                borderColor: colors.border.subtle,
                            },
                        ]}
                    >
                        <View
                            style={[
                                styles.modalSubjectPill,
                                styles.detailsPillCenter,
                                {
                                    backgroundColor: withAlpha(
                                        hydrated.grade.disciplineColor,
                                        0.14
                                    ),
                                },
                            ]}
                        >
                            <View
                                style={[
                                    styles.subjectDotSmall,
                                    {
                                        backgroundColor:
                                            hydrated.grade.disciplineColor,
                                    },
                                ]}
                            />
                            <Text
                                preset="badge.sm"
                                color={hydrated.grade.disciplineColor}
                                oneLine
                            >
                                {subjectLabel}
                            </Text>
                        </View>
                        <GradeDetailBody
                            grade={hydrated.grade}
                            disciplineAverage={hydrated.discipline.realAverage}
                        />
                    </View>
                ) : (
                    <View
                        style={[
                            styles.detailsScreenCard,
                            {
                                backgroundColor: colors.surface.default,
                                borderColor: colors.border.subtle,
                            },
                        ]}
                    >
                        <Text preset="cardTitle.md" align="center">
                            {route?.params?.gradeData?.libelle ||
                                "Détail de la note indisponible"}
                        </Text>
                        <Text
                            preset="body.sm"
                            align="center"
                            color={colors.text.secondary}
                        >
                            Les informations complètes de cette évaluation ne
                            sont pas encore chargées.
                        </Text>
                    </View>
                )}
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    flexOne: { flex: 1 },
    subjectDotSmall: { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
    modalSubjectPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 999,
        flexShrink: 1,
    },
    detailsScreenRoot: { flex: 1 },
    detailsScreenHeader: { paddingHorizontal: 22, paddingBottom: 8 },
    detailsScreenContent: { paddingHorizontal: 22, paddingBottom: 32 },
    detailsScreenCard: {
        borderRadius: 22,
        borderWidth: 1,
        padding: 20,
        gap: 14,
    },
    detailsPillCenter: { alignSelf: "center" },
});
