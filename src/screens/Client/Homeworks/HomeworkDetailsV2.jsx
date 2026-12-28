import { GoBackHeader } from "@/components";
import { CopyButton, Text } from "@/components/core";
import {
    ContentFrame,
    ExpressivePressable,
    Pill,
    SubjectTitle,
} from "@/components/ui";
import AnimatedToggle from "@/features/homeworks/components/AnimatedToggle";
import { useHomeworks } from "@/features/homeworks";
import {
    downloadDocument,
    openDocument,
} from "@/features/homeworks/utils/documents";
import {
    assignUnit,
    createHomework,
    decodeHomeworkContent,
    extractPlainText,
    serializeHomework,
} from "@/features/homeworks/utils/homeworks";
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
import dynamicBorderRadius from "@/utils/borderRadius";
import { formatFrenchDate, formatShortDate } from "@/utils/date";
import { useNavigation } from "@react-navigation/native";
import { useQueryClient } from "@tanstack/react-query";
import { Download, FileText, Pencil, Trash2 } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, StyleSheet, View } from "react-native";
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

function normalizeDoc(doc) {
    return {
        ...doc,
        fileId: doc?.fileId ?? doc?.id,
        fileName: doc?.fileName ?? doc?.libelle ?? doc?.nom ?? "Document",
        fileType: doc?.fileType ?? doc?.type ?? "FICHIER_CDT",
    };
}

export default function HomeworkDetailsV2({ route }) {
    const { homeworksData = {} } = route?.params || {};
    const navigation = useNavigation();
    const { colors, isDark } = useTheme();
    const tint = getTintAlpha(isDark);
    const { width, screenX, cardPadH, cardPadV, headerBtnSize } =
        useResponsive();
    const haptic = useHaptic("success");
    const token = useUserStore((state) => state.token);
    const isOfflineMode = useUserStore((state) => state.isOfflineMode);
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

    const [editVisible, setEditVisible] = useState(false);
    const [progressById, setProgressById] = useState({});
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

    const handleOpenDoc = useCallback(
        (rawDoc) => {
            if (isOfflineMode) return;
            const doc = normalizeDoc(rawDoc);
            if (!doc.fileId) return;
            openDocument(doc, token, setProgressById);
        },
        [isOfflineMode, token]
    );

    const handleDownloadDoc = useCallback(
        (rawDoc) => {
            if (isOfflineMode) return;
            const doc = normalizeDoc(rawDoc);
            if (!doc.fileId) return;
            downloadDocument(doc, token, setProgressById);
        },
        [isOfflineMode, token]
    );

    const contentPaddingTop = spacing.lg + subtitleOverflow;
    const isDone = homework.isDone === "done";

    const headerActions = homework.isCustom ? (
        <>
            <ExpressivePressable
                variant="icon"
                radiusMorph={[headerBtnSize / 2, radius.input]}
                hitSlop={4}
                accessibilityRole="button"
                accessibilityLabel="Modifier ce devoir"
                onPress={() => setEditVisible(true)}
                style={{
                    width: headerBtnSize,
                    height: headerBtnSize,
                    borderRadius: radius.pill,
                    backgroundColor: colors.surface.default,
                    alignItems: "center",
                    justifyContent: "center",
                }}
            >
                <Pencil size={iconSize.sm} color={colors.text.primary} />
            </ExpressivePressable>
            <ExpressivePressable
                variant="icon"
                radiusMorph={[headerBtnSize / 2, radius.input]}
                hitSlop={4}
                accessibilityRole="button"
                accessibilityLabel="Supprimer ce devoir"
                onPress={handleDelete}
                style={{
                    width: headerBtnSize,
                    height: headerBtnSize,
                    borderRadius: radius.pill,
                    backgroundColor: withAlpha(colors.state.warning, tint.soft),
                    alignItems: "center",
                    justifyContent: "center",
                }}
            >
                <Trash2 size={iconSize.sm} color={colors.state.warning} />
            </ExpressivePressable>
        </>
    ) : null;

    return (
        <View style={{ flex: 1, backgroundColor: colors.background.app }}>
            <HomeworkModalV2
                visible={editVisible}
                editingHomework={homework}
                onClose={() => setEditVisible(false)}
                onSubmit={(updated) => {
                    updateCustomHomework(homework.id, updated);
                }}
            />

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
                    rightSlot={headerActions}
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
                        gap: spacing.md,
                    }}
                >
                    {/* Carte unique récap + consigne */}
                    <View
                        style={{
                            backgroundColor: colors.surface.default,
                            borderRadius: radius.card,
                            paddingHorizontal: spacing.mdLg,
                            paddingVertical: spacing.mdLg,
                            gap: spacing.lg,
                        }}
                    >
                        <View
                            style={{
                                flexDirection: "row",
                                alignItems: "center",
                                gap: spacing.smMd,
                            }}
                        >
                            <View
                                style={{
                                    flex: 1,
                                    minWidth: 0,
                                    gap: spacing.xxs,
                                }}
                            >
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
                                            variant="tinted"
                                            tone={colors.brand.primary}
                                            size="xs"
                                        >
                                            <Text
                                                preset="label.sm"
                                                emphasized
                                                color={colors.brand.primary}
                                            >
                                                Perso
                                            </Text>
                                        </Pill>
                                    )}
                                    {homework.isEvaluation && (
                                        <Pill
                                            variant="tinted"
                                            tone={colors.state.warning}
                                            size="xs"
                                        >
                                            <Text
                                                preset="label.sm"
                                                emphasized
                                                color={colors.state.warning}
                                            >
                                                Contrôle
                                            </Text>
                                        </Pill>
                                    )}
                                </View>
                                <Text
                                    preset="body.sm"
                                    color={colors.text.secondary}
                                >
                                    {[
                                        homework.givenOn
                                            ? `Donné le ${formatShortDate(homework.givenOn)}`
                                            : null,
                                        homework.isCustom
                                            ? "Ajouté manuellement"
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

                        <View
                            style={{
                                borderTopWidth: StyleSheet.hairlineWidth,
                                borderTopColor: colors.border.subtle,
                                paddingTop: spacing.md,
                                gap: spacing.smMd,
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
                                    preset="label.lg"
                                    emphasized
                                    color={colors.text.secondary}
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
                                <Text
                                    preset="body.lg"
                                    color={colors.text.primary}
                                >
                                    {htmlContent}
                                </Text>
                            ) : (
                                <RenderHTML
                                    contentWidth={htmlWidth}
                                    source={{ html: htmlContent }}
                                    ignoredDomTags={[
                                        "script",
                                        "iframe",
                                        "object",
                                    ]}
                                    systemFonts={systemFonts}
                                    baseStyle={baseStyle}
                                    tagsStyles={tagsStyles}
                                />
                            )}
                        </View>
                    </View>

                    {/* Documents inline */}
                    {docs.length > 0 && (
                        <View style={{ gap: spacing.xs }}>
                            <Text
                                preset="title.sm"
                                emphasized
                                uppercase
                                color={colors.text.primary}
                                style={{
                                    paddingHorizontal: spacing.sm,
                                }}
                            >
                                Documents ({docs.length})
                            </Text>
                            {isOfflineMode && (
                                <Text
                                    preset="body.sm"
                                    color={colors.text.secondary}
                                    style={{ paddingHorizontal: spacing.sm }}
                                >
                                    Connexion requise pour télécharger.
                                </Text>
                            )}
                            <View style={{ gap: spacing.tileGap }}>
                            {docs.map((rawDoc, idx) => {
                                const doc = normalizeDoc(rawDoc);
                                const progress = progressById[doc.fileId];
                                return (
                                    <ExpressivePressable
                                        key={String(
                                            doc.fileId ?? `doc-${idx}`
                                        )}
                                        variant="card"
                                        radiusMorph={false}
                                        accessibilityRole="button"
                                        accessibilityLabel={`Ouvrir ${doc.fileName}`}
                                        onPress={() => handleOpenDoc(rawDoc)}
                                        onLongPress={() =>
                                            handleDownloadDoc(rawDoc)
                                        }
                                        style={[
                                            {
                                                flexDirection: "row",
                                                alignItems: "center",
                                                minHeight: 56,
                                                paddingLeft: cardPadH,
                                                paddingRight: spacing.xs,
                                                paddingVertical: spacing.sm,
                                                gap: spacing.smMd,
                                                backgroundColor:
                                                    colors.surface.default,
                                            },
                                            dynamicBorderRadius(
                                                idx,
                                                docs.length,
                                                radius.tile,
                                                radius.card
                                            ),
                                        ]}
                                    >
                                        <FileText
                                            size={iconSize.md}
                                            color={colors.brand.primary}
                                        />
                                        <View
                                            style={{
                                                flex: 1,
                                                minWidth: 0,
                                                gap: spacing.xxs,
                                            }}
                                        >
                                            <Text
                                                preset="title.sm"
                                                emphasized
                                                oneLine
                                            >
                                                {doc.fileName}
                                            </Text>
                                            <Text
                                                preset="body.sm"
                                                color={colors.text.secondary}
                                            >
                                                {progress != null &&
                                                progress > 0 &&
                                                progress < 100
                                                    ? `Téléchargement : ${Math.round(progress)} %`
                                                    : rawDoc?.taille
                                                      ? assignUnit(
                                                            rawDoc.taille
                                                        )
                                                      : "Toucher pour ouvrir"}
                                            </Text>
                                        </View>
                                        <ExpressivePressable
                                            variant="icon"
                                            disabled={isOfflineMode}
                                            accessibilityRole="button"
                                            accessibilityLabel="Télécharger"
                                            onPress={() =>
                                                handleDownloadDoc(rawDoc)
                                            }
                                            style={{
                                                width: touchTarget.min,
                                                height: touchTarget.min,
                                                borderRadius: radius.pill,
                                                alignItems: "center",
                                                justifyContent: "center",
                                            }}
                                        >
                                            <Download
                                                size={iconSize.sm}
                                                color={
                                                    isOfflineMode
                                                        ? colors.text.secondary
                                                        : colors.brand.primary
                                                }
                                            />
                                        </ExpressivePressable>
                                    </ExpressivePressable>
                                );
                            })}
                            </View>
                        </View>
                    )}

                    {/* Contenu de séance inline */}
                    {homework.hasCourseContent && (
                        <View style={{ gap: spacing.xs }}>
                            <Text
                                preset="title.sm"
                                emphasized
                                uppercase
                                color={colors.text.primary}
                                style={{
                                    paddingHorizontal: spacing.sm,
                                }}
                            >
                                Contenu de séance
                            </Text>
                            <View
                                style={{
                                    backgroundColor: colors.surface.default,
                                    borderRadius: radius.card,
                                    paddingHorizontal: cardPadH,
                                    paddingVertical: cardPadV,
                                }}
                            >
                                <RenderHTML
                                    contentWidth={htmlWidth}
                                    source={{
                                        html: homework.decodedHTMLCourseContent,
                                    }}
                                    ignoredDomTags={[
                                        "script",
                                        "iframe",
                                        "object",
                                    ]}
                                    systemFonts={systemFonts}
                                    baseStyle={baseStyle}
                                    tagsStyles={tagsStyles}
                                />
                            </View>
                        </View>
                    )}
                </ContentFrame>
            </Animated.ScrollView>
        </View>
    );
}
