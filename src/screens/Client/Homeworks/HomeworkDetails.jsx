import { CopyButton, Text } from "@/components/core";
import { htmlToPlainText } from "@/utils/clipboard";
import { useHomeworks } from "@/features/homeworks";
import DocumentModal from "@/features/homeworks/components/DocumentModal";
import HomeworkCard from "@/features/homeworks/components/HomeworkCard";
import { useHomework } from "@/features/homeworks/context/HomeworkContext";
import {
    createHomework,
    decodeHomeworkContent,
    serializeHomework,
} from "@/features/homeworks/utils/homeworks";
import { useTheme } from "@/hooks/useThemeStore";
import { useUserStore } from "@/hooks/useUserStore";
import { routesNames } from "@/router/config/routesNames";
import { FONT_FAMILIES } from "@/themes/tokens";
import { formatFrenchDate } from "@/utils/date";
import { useNavigation } from "@react-navigation/native";
import { useMemo, useState } from "react";
import {
    ScrollView,
    TouchableOpacity,
    useWindowDimensions,
    View,
} from "react-native";
import RenderHTML, { defaultSystemFonts } from "react-native-render-html";
import { GoBackHeader, Modal } from "../../../components";

const systemFonts = [...defaultSystemFonts, ...Object.values(FONT_FAMILIES.baloo)];

export default function HomeworkDetails({ route }) {
    const { homeworksData = {} } = route?.params || {};

    const { width } = useWindowDimensions();
    const navigation = useNavigation();

    const { dispatch } = useHomework();
    const { colors } = useTheme();
    const userAccesToken = useUserStore((state) => state.token);
    const { data: homeworksQueryData } = useHomeworks(userAccesToken);

    const modalsHander = {
        document: useState(false),
        courseContent: useState(false),
    };

    const homework = useMemo(() => {
        const current =
            homeworksQueryData?.[homeworksData.date]?.find(
                (hw) => hw.id === homeworksData.id
            ) ?? homeworksData;

        const hw = createHomework(current);
        return hw.isCustom ? serializeHomework(hw) : decodeHomeworkContent(hw);
    }, [homeworksQueryData, homeworksData]);

    const homeworkContent = homework.isCustom
        ? homework.homeworksContent.content
        : homework.homeworksContent.renderHtml || homework.decodedHTMLHomework;

    const tagsStyles = useMemo(
        () => ({
            u: { textDecorationLine: "underline" },
            i: { fontStyle: "italic" },
            strong: { fontFamily: FONT_FAMILIES.baloo.bold, fontWeight: "normal" },
            b: { fontFamily: FONT_FAMILIES.baloo.bold, fontWeight: "normal" },
        }),
        []
    );

    const baseStyle = useMemo(
        () => ({
            color: colors.text.primary,
            fontFamily: FONT_FAMILIES.baloo.medium,
            fontSize: 16,
            lineHeight: 22,
        }),
        [colors.text.primary]
    );

    const HomeworkHTML = useMemo(
        () => (
            <RenderHTML
                contentWidth={width}
                source={{ html: homeworkContent }}
                ignoredDomTags={["script", "iframe", "object"]}
                systemFonts={systemFonts}
                baseStyle={baseStyle}
                tagsStyles={tagsStyles}
            />
        ),
        [homeworkContent, baseStyle, tagsStyles, width]
    );

    const CourseHTML = useMemo(
        () => (
            <RenderHTML
                contentWidth={width}
                source={{ html: homework.decodedHTMLCourseContent }}
                ignoredDomTags={["script", "iframe", "object"]}
                systemFonts={systemFonts}
                baseStyle={baseStyle}
                tagsStyles={tagsStyles}
            />
        ),
        [homework.decodedHTMLCourseContent, baseStyle, tagsStyles, width]
    );

    return (
        <View style={{ flex: 1 }}>
            <DocumentModal
                visible={modalsHander.document[0]}
                setVisible={modalsHander.document[1]}
                documents={homework.homeworksContent?.joinedDocuments}
            />

            <CourseContentModal
                visible={modalsHander.courseContent[0]}
                setVisible={modalsHander.courseContent[1]}
                courseHTML={CourseHTML}
                rawCourseHTML={homework.decodedHTMLCourseContent}
            />

            <View
                style={{
                    flex: 1,
                    marginHorizontal: 20,
                    marginBottom: 110,
                }}
            >
                <GoBackHeader fallbackRoute={routesNames.client.homeworks.content} />
                <View style={{ flex: 1, gap: 18 }}>
                    <TouchableOpacity
                        activeOpacity={1}
                        style={{ width: "100%" }}
                        onLongPress={() => {
                            if (homework.isCustom) {
                                dispatch({
                                    type: "REMOVE_CUSTOM_HOMEWORK",
                                    payload: serializeHomework(homework),
                                });
                                navigation.goBack();
                            }
                        }}
                    >
                        <HomeworkCard
                            dispatch={dispatch}
                            enabled={false}
                            homework={homework}
                            onOpenDocuments={() => modalsHander.document[1](true)}
                        />
                    </TouchableOpacity>

                    <View
                        style={{
                            backgroundColor: colors.surface.default,
                            flex: 1,
                            padding: 25,
                            borderRadius: 21,
                        }}
                    >
                        <View
                            style={{
                                flexDirection: "row",
                                alignItems: "center",
                                justifyContent: "space-between",
                                marginBottom: 20,
                                gap: 12,
                            }}
                        >
                            <Text
                                preset="heading.section"
                                size={18}
                                weight="bold"
                                decoration="underline"
                                style={{ flex: 1 }}
                            >
                                Pour le{" "}
                                {formatFrenchDate(homeworksData.date).replace(
                                    /^[A-Z]/,
                                    (match) => match.toLowerCase()
                                )}
                            </Text>
                            <CopyButton
                                getText={() =>
                                    homework.isCustom
                                        ? homeworkContent
                                        : htmlToPlainText(homeworkContent)
                                }
                            />
                        </View>
                        <ScrollView style={{ flex: 1 }}>
                            {homework.isCustom ? (
                                <Text>{homeworkContent}</Text>
                            ) : (
                                HomeworkHTML
                            )}
                        </ScrollView>
                    </View>

                    <View
                        style={{
                            flexDirection: "row",
                            gap: 10,
                            marginHorizontal: 15,
                            minHeight: "6%",
                        }}
                    >
                        {homeworksData.isCustom ? (
                            <View
                                style={{
                                    alignItems: "center",
                                    justifyContent: "center",
                                    flex: 1,
                                }}
                            >
                                <Text preset="body.md">
                                    Vous êtes dans un devoir personnalisé
                                </Text>
                            </View>
                        ) : (
                            <>
                                {homework.homeworksContent?.joinedDocuments?.length >
                                    0 && (
                                    <TouchableOpacity
                                        style={{
                                            flex: 1,
                                            backgroundColor: colors.surface.default,
                                            borderRadius: 12,
                                            justifyContent: "center",
                                        }}
                                        onPress={() =>
                                            modalsHander.document[1](true)
                                        }
                                    >
                                        <Text
                                            align="center"
                                            preset="control.sm"
                                            weight="medium"
                                            color={colors.brand.primary}
                                        >
                                            Documents (
                                            {
                                                homework.homeworksContent
                                                    .joinedDocuments.length
                                            }
                                            )
                                        </Text>
                                    </TouchableOpacity>
                                )}
                                <TouchableOpacity
                                    style={{
                                        flex: 1,
                                        backgroundColor: colors.surface.default,
                                        borderRadius: 12,
                                        justifyContent: "center",
                                    }}
                                    onPress={() =>
                                        modalsHander.courseContent[1](true)
                                    }
                                >
                                    <Text
                                        align="center"
                                        preset="control.sm"
                                        weight="medium"
                                        color={colors.brand.primary}
                                    >
                                        Contenu séance
                                    </Text>
                                </TouchableOpacity>
                            </>
                        )}
                    </View>
                </View>
            </View>
        </View>
    );
}

const CourseContentModal = ({ visible, setVisible, courseHTML, rawCourseHTML }) => {
    return (
        <Modal visible={visible} handleClose={() => setVisible((prev) => !prev)}>
            <View
                style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: 12,
                }}
            >
                <Text preset="heading.section" size={18} weight="bold">
                    Contenu de séance
                </Text>
                <CopyButton getText={() => htmlToPlainText(rawCourseHTML)} />
            </View>
            <ScrollView style={{ flex: 1 }}>{courseHTML}</ScrollView>
        </Modal>
    );
};

