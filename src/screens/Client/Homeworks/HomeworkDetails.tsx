import { GoBackHeader } from "@/components";
import { CopyButton, Text } from "@/components/core";
import {
    ContentFrame,
    ExpressivePressable,
    Pill,
    SubjectTitle,
} from "@/components/ui";
import {
    useHomeworks,
    type Homework,
    type RawHomeworkDocument,
} from "@/features/homeworks";
import { AnimatedToggle, HomeworkModal } from "@/features/homeworks/components";
import { fetchPastHomeworksDay } from "@/features/homeworks/hooks/usePastHomeworks";
import { downloadDocument, openDocument } from "@/helpers/documents/documentsHelper";
import {
    assignUnit,
    createHomework,
    decodeHomeworkContent,
    hasRealCourseContent,
    normalizeHomeworkDocument,
    serializeHomework,
} from "@/features/homeworks/utils/homeworks";
import { useCustomDataStore } from "@/hooks/useCustomDataStore";
import { useHaptic } from "@/hooks/useHaptics";
import { useNetworkStore } from "@/hooks/useNetworkStore";
import { useTheme } from "@/hooks/useThemeStore";
import { useUserStore } from "@/hooks/useUserStore";
import { routesNames } from "@/router/config/routesNames";
import { queryKeys } from "@/services/query/queryKeys";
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
import { htmlToPlainText } from "@/utils/clipboard";
import { formatFrenchDate, formatShortDate } from "@/utils/date";
import { openExternalUrl } from "@/utils/url";
import { useNavigation } from "@react-navigation/native";
import { useQuery } from "@tanstack/react-query";
import Download from "lucide-react-native/icons/download";
import FileText from "lucide-react-native/icons/file-text";
import Pencil from "lucide-react-native/icons/pencil";
import Trash2 from "lucide-react-native/icons/trash-2";
import { useCallback, useMemo, useState } from "react";
import { Alert, StyleSheet, View } from "react-native";
import Animated, {
    useAnimatedScrollHandler,
    useSharedValue,
} from "react-native-reanimated";
import RenderHTML, { defaultSystemFonts } from "@native-html/render";

const systemFonts = [...defaultSystemFonts, ...Object.values(FONT_FAMILIES.baloo)];

const IGNORED_DOM_TAGS = ["script", "iframe", "object"];

interface HomeworkDetailsProps {
    route?: {
        params?: {
            homeworksData?: Partial<Homework>;
        };
    };
}

interface DocumentRowProps {
    rawDoc: RawHomeworkDocument;
    index: number;
    totalCount: number;
    progress?: number;
    isOfflineMode: boolean;
    onOpen: (rawDoc: RawHomeworkDocument) => void;
    onDownload: (rawDoc: RawHomeworkDocument) => void;
}

function DocumentRow({
    rawDoc,
    index,
    totalCount,
    progress,
    isOfflineMode,
    onOpen,
    onDownload,
}: DocumentRowProps) {
    const { colors } = useTheme();
    const { cardPadH } = useResponsive();
    const doc = normalizeHomeworkDocument(rawDoc);

    const subtitle =
        progress != null && progress > 0 && progress < 100
            ? `Téléchargement : ${Math.round(progress)} %`
            : rawDoc.taille
              ? assignUnit(rawDoc.taille)
              : "Toucher pour ouvrir";

    return (
        <ExpressivePressable
            variant="card"
            radiusMorph={false}
            accessibilityRole="button"
            accessibilityLabel={`Ouvrir ${doc.fileName}`}
            onPress={() => onOpen(rawDoc)}
            onLongPress={() => onDownload(rawDoc)}
            style={[
                styles.docRow,
                {
                    paddingLeft: cardPadH,
                    backgroundColor: colors.surface.default,
                },
                dynamicBorderRadius(index, totalCount, radius.tile, radius.card),
            ]}
        >
            <FileText size={iconSize.md} color={colors.brand.primary} />
            <View style={styles.docText}>
                <Text preset="title.sm" emphasized oneLine>
                    {doc.fileName}
                </Text>
                <Text preset="body.sm" color={colors.text.secondary}>
                    {subtitle}
                </Text>
            </View>
            <ExpressivePressable
                variant="icon"
                disabled={isOfflineMode}
                accessibilityRole="button"
                accessibilityLabel="Télécharger"
                onPress={() => onDownload(rawDoc)}
                style={styles.docDownloadBtn}
            >
                <Download
                    size={iconSize.sm}
                    color={
                        isOfflineMode ? colors.text.secondary : colors.brand.primary
                    }
                />
            </ExpressivePressable>
        </ExpressivePressable>
    );
}

export default function HomeworkDetails({ route }: HomeworkDetailsProps) {
    const homeworksData = useMemo(
        () => route?.params?.homeworksData ?? {},
        [route?.params?.homeworksData]
    );
    const navigation = useNavigation();
    const { colors, isDark } = useTheme();
    const tint = getTintAlpha(isDark);
    const { width, screenX, cardPadH, cardPadV, headerBtnSize } = useResponsive();
    const haptic = useHaptic("success");
    const token = useUserStore((state) => state.token);
    const isOfflineMode = useNetworkStore((state) => state.isOfflineMode);
    const { userId, token: activeToken, isEnabled } = useAccountQueryContext(token);

    const { data: homeworksQueryData, toggleHomework } = useHomeworks(token);
    const customHomeworks = useCustomDataStore((state) => state.customHomeworks);
    const toggleCustomHomeworkDone = useCustomDataStore(
        (state) => state.toggleCustomHomeworkDone
    );
    const updateCustomHomework = useCustomDataStore(
        (state) => state.updateCustomHomework
    );
    const removeCustomHomework = useCustomDataStore(
        (state) => state.removeCustomHomework
    );

    const upcomingMatch = useMemo(() => {
        if (homeworksData.isCustom || !homeworksData.date) return undefined;
        return homeworksQueryData?.[homeworksData.date]?.find(
            (hw) => hw.id === homeworksData.id
        );
    }, [homeworksData, homeworksQueryData]);

    const { data: pastDayData } = useQuery({
        queryKey: queryKeys.homeworksPastDay(userId, homeworksData.date ?? ""),
        enabled:
            isEnabled &&
            !homeworksData.isCustom &&
            !upcomingMatch &&
            Boolean(homeworksData.date) &&
            Boolean(activeToken),
        staleTime: 1000 * 60 * 10,
        meta: { silent: true },
        queryFn: ({ signal }) =>
            fetchPastHomeworksDay({
                token: activeToken!,
                date: homeworksData.date!,
                signal,
            }),
    });

    const [editVisible, setEditVisible] = useState(false);
    const [progressById, setProgressById] = useState<
        Record<string | number, number>
    >({});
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
        const pastMatch =
            !customMatch && !upcomingMatch
                ? pastDayData?.find((hw) => hw.id === homeworksData.id)
                : undefined;

        const current = customMatch ?? upcomingMatch ?? pastMatch ?? homeworksData;
        const hw = createHomework(current);
        return hw.isCustom ? serializeHomework(hw) : decodeHomeworkContent(hw);
    }, [customHomeworks, upcomingMatch, pastDayData, homeworksData]);

    const showCourseContent = useMemo(
        () => hasRealCourseContent(homework),
        [homework]
    );

    const docs = Array.isArray(homework.homeworksContent?.joinedDocuments)
        ? homework.homeworksContent.joinedDocuments
        : [];
    const htmlContent = homework.isCustom
        ? (homework.homeworksContent?.content ?? "")
        : homework.homeworksContent?.renderHtml ||
          homework.decodedHTMLHomework ||
          "";
    const copyText = useMemo(
        () =>
            (homework.isCustom ? htmlContent : htmlToPlainText(htmlContent)).trim(),
        [homework.isCustom, htmlContent]
    );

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
            u: { textDecorationLine: "underline" as const },
            i: { fontStyle: "italic" as const },
            strong: {
                fontFamily: FONT_FAMILIES.baloo.bold,
                fontWeight: "normal" as const,
            },
            b: {
                fontFamily: FONT_FAMILIES.baloo.bold,
                fontWeight: "normal" as const,
            },
        }),
        []
    );

    const renderersProps = useMemo(
        () => ({
            a: {
                onPress: (_event: unknown, href: string) => {
                    openExternalUrl(href);
                },
            },
        }),
        []
    );

    const handleToggle = useCallback(() => {
        if (
            homework.loadingState === "loading" ||
            homework.loadingState === "error"
        ) {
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
        (rawDoc: RawHomeworkDocument) => {
            if (isOfflineMode || !token) return;
            const doc = normalizeHomeworkDocument(rawDoc);
            if (!doc.fileId) return;
            void openDocument(doc, token, setProgressById);
        },
        [isOfflineMode, token]
    );

    const handleDownloadDoc = useCallback(
        (rawDoc: RawHomeworkDocument) => {
            if (isOfflineMode || !token) return;
            const doc = normalizeHomeworkDocument(rawDoc);
            if (!doc.fileId) return;
            void downloadDocument(doc, token, setProgressById);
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
                style={[
                    styles.headerActionBtn,
                    {
                        width: headerBtnSize,
                        height: headerBtnSize,
                        backgroundColor: colors.surface.default,
                    },
                ]}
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
                style={[
                    styles.headerActionBtn,
                    {
                        width: headerBtnSize,
                        height: headerBtnSize,
                        backgroundColor: withAlpha(colors.state.warning, tint.soft),
                    },
                ]}
            >
                <Trash2 size={iconSize.sm} color={colors.state.warning} />
            </ExpressivePressable>
        </>
    ) : null;

    return (
        <View style={[styles.root, { backgroundColor: colors.background.app }]}>
            {editVisible && (
                <HomeworkModal
                    visible={editVisible}
                    editingHomework={homework}
                    onClose={() => setEditVisible(false)}
                    onSubmit={(updated) => {
                        updateCustomHomework(homework.id, updated);
                    }}
                />
            )}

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
                contentContainerStyle={[
                    styles.scrollContent,
                    { paddingTop: contentPaddingTop },
                ]}
            >
                <ContentFrame
                    style={[styles.contentFrame, { paddingHorizontal: screenX }]}
                >
                    <View
                        style={[
                            styles.mainCard,
                            { backgroundColor: colors.surface.default },
                        ]}
                    >
                        <View style={styles.mainHeader}>
                            <View style={styles.mainHeaderText}>
                                <View style={styles.titleRow}>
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
                                <Text preset="body.sm" color={colors.text.secondary}>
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
                            style={[
                                styles.consigneSection,
                                { borderTopColor: colors.border.subtle },
                            ]}
                        >
                            <View style={styles.consigneHeader}>
                                <Text
                                    preset="label.lg"
                                    emphasized
                                    color={colors.text.secondary}
                                >
                                    Consigne
                                </Text>
                                {!!copyText && (
                                    <CopyButton
                                        text={copyText}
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
                                    ignoredDomTags={IGNORED_DOM_TAGS}
                                    systemFonts={systemFonts}
                                    baseStyle={baseStyle}
                                    tagsStyles={tagsStyles}
                                    renderersProps={renderersProps}
                                />
                            )}
                        </View>
                    </View>

                    {docs.length > 0 && (
                        <View style={styles.section}>
                            <Text
                                preset="title.sm"
                                emphasized
                                uppercase
                                color={colors.text.primary}
                                style={styles.sectionLabel}
                            >
                                Documents ({docs.length})
                            </Text>
                            {isOfflineMode && (
                                <Text
                                    preset="body.sm"
                                    color={colors.text.secondary}
                                    style={styles.sectionLabel}
                                >
                                    Connexion requise pour télécharger.
                                </Text>
                            )}
                            <View style={styles.docsList}>
                                {docs.map((rawDoc, idx) => {
                                    const doc = normalizeHomeworkDocument(rawDoc);
                                    return (
                                        <DocumentRow
                                            key={String(doc.fileId || `doc-${idx}`)}
                                            rawDoc={rawDoc}
                                            index={idx}
                                            totalCount={docs.length}
                                            progress={progressById[doc.fileId]}
                                            isOfflineMode={isOfflineMode}
                                            onOpen={handleOpenDoc}
                                            onDownload={handleDownloadDoc}
                                        />
                                    );
                                })}
                            </View>
                        </View>
                    )}

                    {showCourseContent && (
                        <View style={styles.section}>
                            <Text
                                preset="title.sm"
                                emphasized
                                uppercase
                                color={colors.text.primary}
                                style={styles.sectionLabel}
                            >
                                Contenu de séance
                            </Text>
                            <View
                                style={[
                                    styles.courseCard,
                                    {
                                        backgroundColor: colors.surface.default,
                                        paddingHorizontal: cardPadH,
                                        paddingVertical: cardPadV,
                                    },
                                ]}
                            >
                                <RenderHTML
                                    contentWidth={htmlWidth}
                                    source={{
                                        html: homework.decodedHTMLCourseContent,
                                    }}
                                    ignoredDomTags={IGNORED_DOM_TAGS}
                                    systemFonts={systemFonts}
                                    baseStyle={baseStyle}
                                    tagsStyles={tagsStyles}
                                    renderersProps={renderersProps}
                                />
                            </View>
                        </View>
                    )}
                </ContentFrame>
            </Animated.ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
    },
    headerActionBtn: {
        borderRadius: radius.pill,
        alignItems: "center",
        justifyContent: "center",
    },
    scrollContent: {
        paddingBottom: spacing.xxl,
    },
    contentFrame: {
        gap: spacing.md,
    },
    mainCard: {
        borderRadius: radius.card,
        paddingHorizontal: spacing.mdLg,
        paddingVertical: spacing.mdLg,
        gap: spacing.lg,
    },
    mainHeader: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.smMd,
    },
    mainHeaderText: {
        flex: 1,
        minWidth: 0,
        gap: spacing.xxs,
    },
    titleRow: {
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: spacing.xs,
    },
    consigneSection: {
        borderTopWidth: StyleSheet.hairlineWidth,
        paddingTop: spacing.md,
        gap: spacing.smMd,
    },
    consigneHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    section: {
        gap: spacing.xs,
    },
    sectionLabel: {
        paddingHorizontal: spacing.sm,
    },
    docsList: {
        gap: spacing.tileGap,
    },
    docRow: {
        flexDirection: "row",
        alignItems: "center",
        minHeight: 56,
        paddingRight: spacing.xs,
        paddingVertical: spacing.sm,
        gap: spacing.smMd,
    },
    docText: {
        flex: 1,
        minWidth: 0,
        gap: spacing.xxs,
    },
    docDownloadBtn: {
        width: touchTarget.min,
        height: touchTarget.min,
        borderRadius: radius.pill,
        alignItems: "center",
        justifyContent: "center",
    },
    courseCard: {
        borderRadius: radius.card,
    },
});
