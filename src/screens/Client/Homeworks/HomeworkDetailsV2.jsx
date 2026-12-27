import { GoBackHeader } from "@/components";
import { CopyButton, Text } from "@/components/core";
import {
    AppModalCard,
    ContentFrame,
    ExpressivePressable,
    Pill,
    SubjectTitle,
} from "@/components/ui";
import AnimatedToggle from "@/features/homeworks/components/AnimatedToggle";
import { useHomeworks } from "@/features/homeworks";
import {
    createHomework,
    decodeHomeworkContent,
    extractPlainText,
    serializeHomework,
} from "@/features/homeworks/utils/homeworks";
import DocumentModalV2 from "@/features/homeworks/v2/DocumentModalV2";
import HomeworkModalV2 from "@/features/homeworks/v2/HomeworkModalV2";
import { useCustomDataStore } from "@/hooks/useCustomDataStore";
import { useHaptic } from "@/hooks/useHaptics";
import { useTheme } from "@/hooks/useThemeStore";
import { useUserStore } from "@/hooks/useUserStore";
import { routesNames } from "@/router/config/routesNames";
import { useAccountQueryContext } from "@/services/query/useAccountQuery";
import { withAlpha } from "@/themes/color";
import { useResponsive } from "@/themes/responsive";
import {
    FONT_FAMILIES,
    getTintAlpha,
    iconSize,
    radius,
    spacing,
    touchTarget,
    typography,
} from "@/themes/tokens";
import { formatFrenchDate, formatShortDate } from "@/utils/date";
import { useNavigation } from "@react-navigation/native";
import { useQueryClient } from "@tanstack/react-query";
import { BookOpen, Paperclip, Pencil, Trash2 } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Modal, ScrollView, View } from "react-native";
import Animated, {
    useAnimatedScrollHandler,
    useSharedValue,
} from "react-native-reanimated";
import RenderHTML, { defaultSystemFonts } from "react-native-render-html";

const systemFonts = [
    ...defaultSystemFonts,
    ...Object.values(FONT_FAMILIES.baloo),
];
const EMPTY_SESSION_MARKER = "Vous n'avez pas de contenu de séance";

export default function HomeworkDetailsV2({ route }) {
    const { homeworksData = {} } = route?.params || {};
    const navigation = useNavigation();
    const { colors, isDark } = useTheme();
    const tint = getTintAlpha(isDark);
    const { width, screenX, cardPadH, cardPadV, modalMaxW } = useResponsive();
    const haptic = useHaptic("success");
    const token = useUserStore((state) => state.token);
    const { userId } = useAccountQueryContext(token);
    const queryClient = useQueryClient();

    const { data: homeworksQueryData, toggleHomework } = useHomeworks(token);
    const [pastCacheVersion, setPastCacheVersion] = useState(0);

    useEffect(() => {
        return queryClient.getQueryCache().subscribe((event) => {
            const key = event?.query?.queryKey;
            if (
                Array.isArray(key) &&
                key[0] === "homeworks-v2-past" &&
                key[1] === userId
            ) {
                setPastCacheVersion((v) => v + 1);
            }
        });
    }, [queryClient, userId]);
    const customHomeworks = useCustomDataStore(
        (state) => state.customHomeworks
    );
    const toggleCustomHomeworkDone = useCustomDataStore(
        (state) => state.toggleCustomHomeworkDone
    );
    const updateCustomHomework = useCustomDataStore(
        (state) => state.updateCustomHomework
    );
    const removeCustomHomework = useCustomDataStore(
        (state) => state.removeCustomHomework
    );

    const [docsVisible, setDocsVisible] = useState(false);
    const [courseVisible, setCourseVisible] = useState(false);
    const [editVisible, setEditVisible] = useState(false);
    const [subtitleOverflow, setSubtitleOverflow] = useState(0);
    const scrollY = useSharedValue(0);

    const scrollHandler = useAnimatedScrollHandler({
        onScroll: (event) => {
            scrollY.value = event.contentOffset.y;
        },
    });

    const homework = useMemo(() => {
        const customMatch = homeworksData.isCustom
            ? customHomeworks.find((hw) => hw.id === homeworksData.id)
            : undefined;
        const upcomingMatch = customMatch
            ? undefined
            : homeworksQueryData?.[homeworksData.date]?.find(
                  (hw) => hw.id === homeworksData.id
              );
        let pastMatch;
        if (!customMatch && !upcomingMatch && homeworksData.date) {
            const pastQueries = queryClient.getQueriesData({
                queryKey: ["homeworks-v2-past", userId],
            });
            for (const [, cached] of pastQueries) {
                const match = cached?.homeworksByDate?.[homeworksData.date]?.find(
                    (hw) => hw.id === homeworksData.id
                );
                if (match) {
                    pastMatch = match;
                    break;
                }
            }
        }
        const current = customMatch ?? upcomingMatch ?? pastMatch ?? homeworksData;
        const hw = createHomework(current);
        const decoded = hw.isCustom
            ? serializeHomework(hw)
            : decodeHomeworkContent(hw);
        const courseText = extractPlainText(
            decoded.decodedHTMLCourseContent,
            true
        );
        const hasRealCourse =
            current?.hasCourseContent === true ||
            (courseText.length > 0 && !courseText.includes(EMPTY_SESSION_MARKER));
        return {
            ...decoded,
            hasCourseContent: hasRealCourse,
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [customHomeworks, homeworksQueryData, homeworksData, queryClient, userId, pastCacheVersion]);

    const docs = Array.isArray(homework.homeworksContent?.joinedDocuments)
        ? homework.homeworksContent.joinedDocuments
        : [];
    const htmlContent = homework.isCustom
        ? homework.homeworksContent?.content || ""
        : homework.homeworksContent?.renderHtml ||
          homework.decodedHTMLHomework ||
          "";
    const plainText = (
        homework.isCustom
            ? homework.homeworksContent?.content
            : homework.plainText
    )?.trim();

    const htmlWidth = Math.max(
        200,
        Math.min(width, 680) - screenX * 2 - cardPadH * 2
    );

    const baseStyle = useMemo(
        () => ({
            color: colors.text.primary,
            fontFamily: FONT_FAMILIES.baloo.medium,
            fontSize: typography["body.lg"].fontSize,
            lineHeight: typography["body.lg"].lineHeight,
        }),
        [colors.text.primary]
    );

    const tagsStyles = useMemo(
        () => ({
            u: { textDecorationLine: "underline" },
            i: { fontStyle: "italic" },
            strong: {
                fontFamily: FONT_FAMILIES.baloo.bold,
                fontWeight: "normal",
            },
            b: { fontFamily: FONT_FAMILIES.baloo.bold, fontWeight: "normal" },
        }),
        []
    );

    const handleToggle = useCallback(() => {
        if (homework.loadingState === "loading" || homework.loadingState === "error") {
            return;
        }
        haptic();
        if (homework.isCustom) {
            toggleCustomHomeworkDone(homework.id);
        } else {
            toggleHomework({
                id: homework.id,
                state: homework.isDone !== "done",
            });
        }
    }, [homework, haptic, toggleCustomHomeworkDone, toggleHomework]);

    const handleDelete = useCallback(() => {
        Alert.alert(
            "Supprimer ce devoir ?",
            `Le devoir personnalisé de ${homework.discipline?.name ?? "cette matière"} sera supprimé.`,
            [
                { text: "Annuler", style: "cancel" },
                {
                    text: "Supprimer",
                    style: "destructive",
                    onPress: () => {
                        removeCustomHomework(homework.id);
                        navigation.goBack();
                    },
                },
            ]
        );
    }, [homework, removeCustomHomework, navigation]);

    const contentPaddingTop = spacing.sm + subtitleOverflow;
    const isDone = homework.isDone === "done";

    return (
        <View style={{ flex: 1, backgroundColor: colors.background.app }}>
            <DocumentModalV2
                visible={docsVisible}
                documents={docs}
                onClose={() => setDocsVisible(false)}
            />

            <HomeworkModalV2
                visible={editVisible}
                editingHomework={homework}
                onClose={() => setEditVisible(false)}
                onSubmit={(updated) => {
                    updateCustomHomework(homework.id, updated);
                }}
            />

            <Modal
                visible={courseVisible}
                animationType="fade"
                transparent
                onRequestClose={() => setCourseVisible(false)}
            >
                <View
                    style={{
                        flex: 1,
                        justifyContent: "center",
                        alignItems: "center",
                        padding: spacing.mdLg,
                        backgroundColor: colors.background.modal,
                    }}
                >
                    <AppModalCard
                        style={{
                            width: "100%",
                            maxWidth: modalMaxW,
                            maxHeight: "82%",
                            padding: spacing.lg,
                            gap: spacing.md,
                        }}
                    >
                        <Text preset="title.lg" emphasized>
                            Contenu de séance
                        </Text>
                        <ScrollView showsVerticalScrollIndicator={false}>
                            <RenderHTML
                                contentWidth={htmlWidth}
                                source={{
                                    html: homework.decodedHTMLCourseContent,
                                }}
                                ignoredDomTags={["script", "iframe", "object"]}
                                systemFonts={systemFonts}
                                baseStyle={baseStyle}
                                tagsStyles={tagsStyles}
                            />
                        </ScrollView>
                        <ExpressivePressable
                            variant="button"
                            onPress={() => setCourseVisible(false)}
                            style={{
                                minHeight: touchTarget.comfortable,
                                borderRadius: radius.input,
                                backgroundColor: colors.surface.muted,
                                alignItems: "center",
                                justifyContent: "center",
                            }}
                        >
                            <Text preset="label.lg" emphasized>
                                Fermer
                            </Text>
                        </ExpressivePressable>
                    </AppModalCard>
                </View>
            </Modal>

            <ContentFrame style={{ paddingHorizontal: screenX }}>
                <GoBackHeader
                    title="Détail du devoir"
                    subtitle={
                        homework.date
                            ? `Pour le ${formatFrenchDate(homework.date)}`
                            : undefined
                    }
                    buttonBackgroundColor={colors.surface.default}
                    fallbackRoute={routesNames.client.homeworks.content}
                    scrollY={scrollY}
                    contentPaddingTop={contentPaddingTop}
                    onSubtitleOverflowChange={setSubtitleOverflow}
                />
            </ContentFrame>

            <Animated.ScrollView
                showsVerticalScrollIndicator={false}
                scrollEventThrottle={16}
                onScroll={scrollHandler}
                contentContainerStyle={{
                    paddingTop: contentPaddingTop,
                    paddingBottom: spacing.xxl,
                }}
            >
                <ContentFrame
                    style={{
                        paddingHorizontal: screenX,
                        gap: spacing.cardGap,
                    }}
                >
                    {/* Carte récap matière + toggle */}
                    <View
                        style={[
                            {
                                backgroundColor: homework.isCustom
                                    ? withAlpha(colors.brand.primary, tint.soft)
                                    : colors.surface.default,
                                borderRadius: radius.card,
                                paddingHorizontal: cardPadH,
                                paddingVertical: cardPadV,
                                flexDirection: "row",
                                alignItems: "center",
                                gap: spacing.smMd,
                            },
                            homework.isCustom && {
                                borderWidth: 1.5,
                                borderStyle: "dashed",
                                borderColor: withAlpha(
                                    colors.brand.primary,
                                    tint.border
                                ),
                            },
                        ]}
                    >
                        <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
                            <View
                                style={{
                                    flexDirection: "row",
                                    alignItems: "center",
                                    flexWrap: "wrap",
                                    gap: spacing.xs,
                                }}
                            >
                                <SubjectTitle
                                    color={
                                        homework.discipline?.color ??
                                        colors.brand.primary
                                    }
                                    size="md"
                                    lineThrough={isDone}
                                >
                                    {homework.discipline?.name ?? "Matière"}
                                </SubjectTitle>
                                {homework.isCustom && (
                                    <Pill
                                        variant="solid"
                                        tone={colors.brand.primary}
                                        size="xs"
                                    >
                                        <Text
                                            preset="label.sm"
                                            emphasized
                                            color={colors.text.onBrand}
                                        >
                                            PERSO
                                        </Text>
                                    </Pill>
                                )}
                                {homework.isEvaluation && (
                                    <Pill
                                        variant="solid"
                                        tone={colors.state.warning}
                                        size="xs"
                                    >
                                        <Text
                                            preset="label.sm"
                                            emphasized
                                            color={colors.text.onBrand}
                                        >
                                            Contrôle
                                        </Text>
                                    </Pill>
                                )}
                            </View>
                            <Text preset="body.sm" color={colors.text.secondary}>
                                {[
                                    homework.givenOn
                                        ? `Donné le ${formatShortDate(homework.givenOn)}`
                                        : null,
                                    homework.isCustom
                                        ? "Ajouté par vous"
                                        : homework.discipline?.teacher,
                                ]
                                    .filter(Boolean)
                                    .join(" · ")}
                            </Text>
                        </View>

                        <AnimatedToggle
                            isDone={homework.isDone}
                            loadingState={homework.loadingState}
                            onToggle={handleToggle}
                            size={34}
                        />
                    </View>

                    {/* Consigne */}
                    <View
                        style={{
                            backgroundColor: colors.surface.default,
                            borderRadius: radius.card,
                            paddingHorizontal: cardPadH,
                            paddingVertical: cardPadV,
                            gap: spacing.sm,
                        }}
                    >
                        <View
                            style={{
                                flexDirection: "row",
                                alignItems: "center",
                                justifyContent: "space-between",
                            }}
                        >
                            <Text
                                preset="title.sm"
                                emphasized
                                uppercase
                                color={colors.text.primary}
                            >
                                Consigne
                            </Text>
                            {!!plainText && (
                                <CopyButton
                                    text={plainText}
                                    size={iconSize.sm}
                                    color={colors.text.secondary}
                                />
                            )}
                        </View>

                        {homework.isCustom ? (
                            <Text preset="body.lg" color={colors.text.primary}>
                                {htmlContent}
                            </Text>
                        ) : (
                            <RenderHTML
                                contentWidth={htmlWidth}
                                source={{ html: htmlContent }}
                                ignoredDomTags={["script", "iframe", "object"]}
                                systemFonts={systemFonts}
                                baseStyle={baseStyle}
                                tagsStyles={tagsStyles}
                            />
                        )}
                    </View>

                    {/* Actions */}
                    {(docs.length > 0 || homework.hasCourseContent) && (
                        <View
                            style={{
                                flexDirection: "row",
                                gap: spacing.cardGap,
                            }}
                        >
                            {docs.length > 0 && (
                                <ExpressivePressable
                                    variant="button"
                                    accessibilityRole="button"
                                    onPress={() => setDocsVisible(true)}
                                    style={{
                                        flex: 1,
                                        minHeight: touchTarget.comfortable,
                                        borderRadius: radius.input,
                                        backgroundColor: colors.surface.default,
                                        flexDirection: "row",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        gap: spacing.sm,
                                    }}
                                >
                                    <Paperclip
                                        size={iconSize.sm}
                                        color={colors.brand.primary}
                                    />
                                    <Text preset="label.lg" emphasized>
                                        Documents ({docs.length})
                                    </Text>
                                </ExpressivePressable>
                            )}

                            {homework.hasCourseContent && (
                                <ExpressivePressable
                                    variant="button"
                                    accessibilityRole="button"
                                    onPress={() => setCourseVisible(true)}
                                    style={{
                                        flex: 1,
                                        minHeight: touchTarget.comfortable,
                                        borderRadius: radius.input,
                                        backgroundColor: colors.brand.primary,
                                        flexDirection: "row",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        gap: spacing.sm,
                                    }}
                                >
                                    <BookOpen
                                        size={iconSize.sm}
                                        color={colors.text.onBrand}
                                    />
                                    <Text
                                        preset="label.lg"
                                        emphasized
                                        color={colors.text.onBrand}
                                    >
                                        Séance
                                    </Text>
                                </ExpressivePressable>
                            )}
                        </View>
                    )}

                    {/* Actions devoir personnalisé */}
                    {homework.isCustom && (
                        <View
                            style={{
                                flexDirection: "row",
                                gap: spacing.cardGap,
                                marginTop: spacing.xs,
                            }}
                        >
                            <ExpressivePressable
                                variant="button"
                                accessibilityRole="button"
                                onPress={() => setEditVisible(true)}
                                style={{
                                    flex: 1,
                                    minHeight: touchTarget.comfortable,
                                    borderRadius: radius.input,
                                    backgroundColor: colors.surface.default,
                                    flexDirection: "row",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    gap: spacing.sm,
                                }}
                            >
                                <Pencil
                                    size={iconSize.sm}
                                    color={colors.text.primary}
                                />
                                <Text preset="label.lg" emphasized>
                                    Modifier
                                </Text>
                            </ExpressivePressable>

                            <ExpressivePressable
                                variant="button"
                                accessibilityRole="button"
                                onPress={handleDelete}
                                style={{
                                    flex: 1,
                                    minHeight: touchTarget.comfortable,
                                    borderRadius: radius.input,
                                    backgroundColor: withAlpha(
                                        colors.state.warning,
                                        tint.soft
                                    ),
                                    flexDirection: "row",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    gap: spacing.sm,
                                }}
                            >
                                <Trash2
                                    size={iconSize.sm}
                                    color={colors.state.warning}
                                />
                                <Text
                                    preset="label.lg"
                                    emphasized
                                    color={colors.state.warning}
                                >
                                    Supprimer
                                </Text>
                            </ExpressivePressable>
                        </View>
                    )}
                </ContentFrame>
            </Animated.ScrollView>
        </View>
    );
}
