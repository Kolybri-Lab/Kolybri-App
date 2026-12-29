import { Text } from "@/components/core";
import GoBackHeader from "@/components/navigation/GoBackHeader";
import { ContentFrame } from "@/components/ui";
import {
    GradeDetailBody,
    SubjectPill,
} from "@/features/grades/components/GradeDetailModal";
import type { GradeDetailsRouteParams } from "@/features/grades/types";
import { findHydratedGrade, useGrades } from "@/features/grades/useGrades";
import { useTheme } from "@/hooks/useThemeStore";
import { useUserStore } from "@/hooks/useUserStore";
import { routesNames } from "@/router/config/routesNames";
import { useResponsive } from "@/themes/responsive";
import { radius, spacing } from "@/themes/tokens";
import { type FC, useMemo } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

const TypedGoBackHeader = GoBackHeader as FC<{
    onPress?: () => void;
    fallbackRoute?: string;
    title?: string;
    subtitle?: string;
    buttonBackgroundColor?: string;
}>;

export default function GradeDetails({
    route,
}: {
    route?: { params?: GradeDetailsRouteParams };
}) {
    const { colors } = useTheme();
    const { screenX, cardPadH, cardPadV } = useResponsive();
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
        <View
            style={[
                styles.detailsScreenRoot,
                { backgroundColor: colors.background.app },
            ]}
        >
            <ContentFrame style={{ paddingHorizontal: screenX }}>
                <TypedGoBackHeader
                    title="Détail de la note"
                    buttonBackgroundColor={colors.surface.default}
                    fallbackRoute={routesNames.client.grades.content}
                />
            </ContentFrame>
            <ScrollView
                style={styles.flexOne}
                contentContainerStyle={[
                    styles.detailsScreenContent,
                    { paddingHorizontal: screenX },
                ]}
                showsVerticalScrollIndicator={false}
            >
                <ContentFrame>
                    {hydrated ? (
                        <View
                            style={[
                                styles.detailsScreenCard,
                                {
                                    paddingHorizontal: cardPadH,
                                    paddingVertical: cardPadV,
                                    backgroundColor: colors.surface.default,
                                },
                            ]}
                        >
                            <SubjectPill
                                label={subjectLabel}
                                color={hydrated.grade.disciplineColor}
                                centered
                            />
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
                                },
                            ]}
                        >
                            <Text preset="title.md" emphasized align="center">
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
                </ContentFrame>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    flexOne: { flex: 1 },
    detailsScreenRoot: { flex: 1 },
    detailsScreenContent: {
        paddingTop: spacing.xs,
        paddingBottom: spacing.xl,
    },
    detailsScreenCard: {
        borderRadius: radius.card,
        padding: spacing.mdLg,
        gap: spacing.md,
    },
});
