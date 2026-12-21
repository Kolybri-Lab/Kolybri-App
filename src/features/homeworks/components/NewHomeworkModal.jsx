import { Selector, Switch } from "@/components";
import { Text, TextInput } from "@/components/core";
import { useSubjectStore } from "@/hooks/useSubjectStore";
import { useTheme } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import { formatDate, formatFrenchDate } from "@/utils/date";
import MD5 from "crypto-js/md5";
import { CalendarDays, Flag, Plus, X } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import {
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    TouchableOpacity,
    View,
} from "react-native";
import Animated, {
    useAnimatedStyle,
    useSharedValue,
    withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { useHomework } from "../context/HomeworkContext";

export default function NewHomeworkModal({ visible, defaultDate }) {
    const { dispatch } = useHomework();
    const { colors, isDark } = useTheme();
    const insets = useSafeAreaInsets();
    const [isRendered, setIsRendered] = useState(false);
    const [error, setError] = useState(null);
    const translateY = useSharedValue(500);
    const opacity = useSharedValue(0);

    const subjectsMap = useSubjectStore((state) => state.subjects);
    const subjects = useMemo(
        () => Object.values(subjectsMap).sort((a, b) => a.index - b.index),
        [subjectsMap]
    );

    const [selectedCode, setSelectedCode] = useState(
        () => subjects[0]?.code ?? null
    );

    useEffect(() => {
        if (subjects.length === 0) {
            setSelectedCode(null);
            return;
        }
        if (!selectedCode || !subjectsMap[selectedCode]) {
            setSelectedCode(subjects[0].code);
        }
    }, [subjects, subjectsMap, selectedCode]);

    const selectedSubject = selectedCode ? subjectsMap[selectedCode] : null;

    const subjectColor = selectedSubject
        ? isDark
            ? selectedSubject.color.dark
            : selectedSubject.color.light
        : colors.brand.primary;

    const [homeworkDatas, setHomeworkDatas] = useState({
        discipline: "Mathématiques",
        date: formatDate(new Date(), "ed"),
        content: "",
        id: 1,
        isEvaluation: false,
    });

    useEffect(() => {
        if (visible) {
            const initialDate = defaultDate
                ? new Date(`${defaultDate}T12:00:00`)
                : new Date();
            setError(null);
            setHomeworkDatas({
                discipline: "Mathématiques",
                date: formatDate(initialDate, "ed"),
                content: "",
                id: 1,
                isEvaluation: false,
            });

            setIsRendered(true);
            translateY.value = withTiming(0, { duration: 380 });
            opacity.value = withTiming(1, { duration: 240 });
        } else if (isRendered) {
            translateY.value = withTiming(500, { duration: 280 }, () => {
                scheduleOnRN(setIsRendered, false);
            });
            opacity.value = withTiming(0, { duration: 200 });
        }
    }, [visible, defaultDate]);

    const modalStyle = useAnimatedStyle(() => ({
        transform: [{ translateY: translateY.value }],
    }));

    const backdropStyle = useAnimatedStyle(() => ({
        opacity: opacity.value,
    }));

    const handleDateSelect = (isoDate) => {
        if (!isoDate) return;
        setHomeworkDatas((prev) => ({
            ...prev,
            date: isoDate,
        }));
    };

    const handleClose = () => {
        dispatch({ type: "CLOSE_NEW_HOMEWORK_MODAL" });
    };

    const isReady =
        Boolean(homeworkDatas.content?.trim()) &&
        Boolean(homeworkDatas.date) &&
        Boolean(selectedSubject || homeworkDatas.discipline?.trim());

    const handleCreate = () => {
        const disciplinePayload = selectedSubject
            ? { name: selectedSubject.name, code: selectedSubject.code }
            : homeworkDatas.discipline?.trim()
              ? { name: homeworkDatas.discipline.trim() }
              : null;

        if (
            !homeworkDatas.content?.trim() ||
            !homeworkDatas.date ||
            !disciplinePayload ||
            !homeworkDatas.id
        ) {
            return setError("Veuillez décrire la tâche à faire.");
        }

        const updatedHomework = {
            ...homeworkDatas,
            content: homeworkDatas.content.trim(),
            discipline: disciplinePayload,
        };
        updatedHomework["md5Key"] = MD5(
            JSON.stringify(updatedHomework)
        ).toString();
        dispatch({ type: "CREATE_NEW_HOMEWORK", payload: updatedHomework });
    };

    useEffect(() => {
        if (!error) return;
        const timer = setTimeout(() => {
            setError(null);
        }, 3000);
        return () => clearTimeout(timer);
    }, [error]);

    if (!isRendered) return null;

    return (
        <View
            style={{
                position: "absolute",
                width: "100%",
                height: "100%",
                zIndex: 1000,
            }}
        >
            <Animated.View
                style={[
                    {
                        flex: 1,
                        // Intentional fixed dark scrim for modal backdrop
                        backgroundColor: "rgba(0,0,0,0.7)",
                    },
                    backdropStyle,
                ]}
            >
                <TouchableOpacity
                    activeOpacity={1}
                    onPress={handleClose}
                    style={{ flex: 1 }}
                />
            </Animated.View>

            <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : undefined}
                pointerEvents="box-none"
                style={{
                    position: "absolute",
                    bottom: 0,
                    left: 0,
                    right: 0,
                    maxHeight: "88%",
                }}
            >
                <Animated.View
                    style={[
                        {
                            backgroundColor: colors.surface.raised,
                            borderTopLeftRadius: 32,
                            borderTopRightRadius: 32,
                            paddingHorizontal: 20,
                            paddingTop: 20,
                            paddingBottom: Math.max(insets.bottom, 20),
                            gap: 16,
                        },
                        modalStyle,
                    ]}
                >
                    {/* En-tête */}
                    <View
                        style={{
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                        }}
                    >
                        <Text preset="heading.page">Ajouter un devoir</Text>
                        <Pressable
                            onPress={handleClose}
                            style={({ pressed }) => ({
                                width: 34,
                                height: 34,
                                borderRadius: 17,
                                backgroundColor: withAlpha(
                                    colors.text.primary,
                                    0.07
                                ),
                                alignItems: "center",
                                justifyContent: "center",
                                opacity: pressed ? 0.6 : 1,
                            })}
                        >
                            <X size={18} color={colors.text.secondary} />
                        </Pressable>
                    </View>

                    {error && (
                        <View
                            style={{
                                backgroundColor: withAlpha(
                                    colors.state.warning,
                                    0.15
                                ),
                                paddingVertical: 10,
                                paddingHorizontal: 14,
                                borderRadius: 14,
                            }}
                        >
                            <Text
                                align="center"
                                preset="body.md"
                                color={colors.state.warning}
                            >
                                {error}
                            </Text>
                        </View>
                    )}

                    {/* Date */}
                    <View
                        style={{
                            backgroundColor: colors.surface.default,
                            borderRadius: 18,
                            paddingHorizontal: 16,
                            minHeight: 50,
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 8,
                        }}
                    >
                        <CalendarDays
                            size={18}
                            color={colors.text.secondary}
                        />
                        <View style={{ flex: 1, alignItems: "flex-start" }}>
                            <Selector
                                type="dateselector"
                                text={formatFrenchDate(homeworkDatas.date)}
                                date={homeworkDatas.date}
                                fontSize={15}
                                onSelect={handleDateSelect}
                            />
                        </View>
                    </View>

                    {/* Matière (pilules colorées en scroll horizontal) */}
                    {subjects.length > 0 ? (
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            keyboardShouldPersistTaps="handled"
                            contentContainerStyle={{ gap: 8 }}
                        >
                            {subjects.map((subject) => {
                                const isSelected =
                                    subject.code === selectedCode;
                                const dotColor = isDark
                                    ? subject.color.dark
                                    : subject.color.light;

                                return (
                                    <Pressable
                                        key={subject.code}
                                        onPress={() =>
                                            setSelectedCode(subject.code)
                                        }
                                        style={({ pressed }) => ({
                                            flexDirection: "row",
                                            alignItems: "center",
                                            gap: 8,
                                            paddingHorizontal: 14,
                                            paddingVertical: 10,
                                            borderRadius: 50,
                                            backgroundColor: isSelected
                                                ? dotColor
                                                : colors.surface.default,
                                            opacity: pressed ? 0.75 : 1,
                                        })}
                                    >
                                        {!isSelected && (
                                            <View
                                                style={{
                                                    width: 8,
                                                    height: 8,
                                                    borderRadius: 4,
                                                    backgroundColor: dotColor,
                                                }}
                                            />
                                        )}
                                        <Text
                                            preset="control.sm"
                                            weight={
                                                isSelected
                                                    ? "bold"
                                                    : "medium"
                                            }
                                            color={
                                                isSelected
                                                    ? colors.text.onBrand
                                                    : colors.text.primary
                                            }
                                        >
                                            {subject.name}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </ScrollView>
                    ) : (
                        <View
                            style={{
                                backgroundColor: colors.surface.default,
                                borderRadius: 18,
                                paddingHorizontal: 16,
                                minHeight: 50,
                                flexDirection: "row",
                                alignItems: "center",
                                gap: 12,
                            }}
                        >
                            <View
                                style={{
                                    width: 10,
                                    height: 10,
                                    borderRadius: 5,
                                    backgroundColor: subjectColor,
                                }}
                            />
                            <TextInput
                                value={homeworkDatas.discipline}
                                placeholder="Mathématiques"
                                placeholderTextColor={withAlpha(
                                    colors.text.primary,
                                    0.4
                                )}
                                keyboardType="default"
                                style={{
                                    flex: 1,
                                    fontSize: 15,
                                    color: colors.text.primary,
                                }}
                                onChangeText={(text) =>
                                    setHomeworkDatas((prev) => ({
                                        ...prev,
                                        discipline: text,
                                    }))
                                }
                            />
                        </View>
                    )}

                    {/* Carte unifiée : Saisie + Contrôle */}
                    <View
                        style={{
                            backgroundColor: colors.surface.default,
                            borderRadius: 22,
                            overflow: "hidden",
                            borderWidth: 1,
                            borderColor: homeworkDatas.isEvaluation
                                ? withAlpha(colors.state.warning, 0.45)
                                : "transparent",
                        }}
                    >
                        <ScrollView
                            showsVerticalScrollIndicator={false}
                            keyboardShouldPersistTaps="handled"
                            style={{ maxHeight: 180 }}
                        >
                            <TextInput
                                value={homeworkDatas.content}
                                placeholder="Décris la tâche à faire..."
                                placeholderTextColor={withAlpha(
                                    colors.text.primary,
                                    0.38
                                )}
                                keyboardType="default"
                                multiline
                                textAlignVertical="top"
                                style={{
                                    fontSize: 16,
                                    color: colors.text.primary,
                                    paddingHorizontal: 16,
                                    paddingTop: 14,
                                    paddingBottom: 14,
                                    minHeight: 112,
                                }}
                                onChangeText={(text) =>
                                    setHomeworkDatas((prev) => ({
                                        ...prev,
                                        content: text,
                                    }))
                                }
                            />
                        </ScrollView>

                        <View
                            style={{
                                height: 1,
                                backgroundColor: colors.border.subtle,
                                marginHorizontal: 14,
                            }}
                        />

                        <Pressable
                            onPress={() =>
                                setHomeworkDatas((prev) => ({
                                    ...prev,
                                    isEvaluation: !prev.isEvaluation,
                                }))
                            }
                            style={{
                                flexDirection: "row",
                                alignItems: "center",
                                justifyContent: "space-between",
                                paddingHorizontal: 16,
                                paddingVertical: 12,
                                backgroundColor: homeworkDatas.isEvaluation
                                    ? withAlpha(colors.state.warning, 0.08)
                                    : "transparent",
                            }}
                        >
                            <View
                                style={{
                                    flexDirection: "row",
                                    alignItems: "center",
                                    gap: 10,
                                }}
                            >
                                <Flag
                                    size={16}
                                    color={
                                        homeworkDatas.isEvaluation
                                            ? colors.state.warning
                                            : colors.text.secondary
                                    }
                                />
                                <Text
                                    preset="control.md"
                                    color={
                                        homeworkDatas.isEvaluation
                                            ? colors.state.warning
                                            : colors.text.primary
                                    }
                                >
                                    Marquer comme contrôle
                                </Text>
                            </View>
                            <Switch
                                value={homeworkDatas.isEvaluation}
                                onValueChange={(nextValue) =>
                                    setHomeworkDatas((prev) => ({
                                        ...prev,
                                        isEvaluation: nextValue,
                                    }))
                                }
                            />
                        </Pressable>
                    </View>

                    {/* Bouton principal */}
                    <Pressable
                        onPress={handleCreate}
                        style={({ pressed }) => ({
                            flexDirection: "row",
                            gap: 8,
                            backgroundColor: isReady
                                ? colors.brand.primary
                                : withAlpha(colors.text.primary, 0.1),
                            paddingVertical: 15,
                            borderRadius: 18,
                            alignItems: "center",
                            justifyContent: "center",
                            opacity: pressed ? 0.85 : 1,
                        })}
                    >
                        <Plus
                            size={18}
                            color={
                                isReady
                                    ? colors.text.onBrand
                                    : withAlpha(colors.text.primary, 0.45)
                            }
                        />
                        <Text
                            preset="control.md"
                            weight="bold"
                            color={
                                isReady
                                    ? colors.text.onBrand
                                    : withAlpha(colors.text.primary, 0.45)
                            }
                        >
                            Ajouter le devoir
                        </Text>
                    </Pressable>
                </Animated.View>
            </KeyboardAvoidingView>
        </View>
    );
}
