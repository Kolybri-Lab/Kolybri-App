import { Text } from "@/components/core";
import GoBackHeader from "@/components/navigation/GoBackHeader";
import {
    GradeDetailBody,
    SubjectPill,
} from "@/features/grades/components/GradeDetailModal";
import type { GradeDetailsRouteParams } from "@/features/grades/types";
import { findHydratedGrade, useGrades } from "@/features/grades/useGrades";
import { useTheme } from "@/hooks/useThemeStore";
import { useUserStore } from "@/hooks/useUserStore";
import { routesNames } from "@/router/config/routesNames";
import { ContentFrame } from "@/components/ui";
import { useResponsive } from "@/themes/responsive";
import { radius, spacing } from "@/themes/tokens";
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
        <SafeAreaView
            edges={["top"]}
            style={[
                styles.detailsScreenRoot,
                { backgroundColor: colors.background.app },
            ]}
        >
            <ContentFrame style={{ paddingHorizontal: screenX }}>
                <View style={styles.detailsScreenHeader}>
                    <TypedGoBackHeader
                        fallbackRoute={routesNames.client.grades.content}
                    />
                </View>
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
                                borderColor: colors.border.subtle,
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
                                borderColor: colors.border.subtle,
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
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    flexOne: { flex: 1 },
    detailsScreenRoot: { flex: 1 },
    detailsScreenHeader: {
        paddingBottom: spacing.sm,
    },
    detailsScreenContent: {
        paddingBottom: spacing.xl,
    },
    detailsScreenCard: {
        borderRadius: radius.card,
        borderWidth: 1,
        padding: spacing.mdLg,
        gap: spacing.md,
    },
});
