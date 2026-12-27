import { Switch } from "@/components";
import { Text, TextInput } from "@/components/core";
import { AppModalCard, ExpressivePressable } from "@/components/ui";
import { useSubjectStore } from "@/hooks/useSubjectStore";
import { useTheme } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import { useResponsive } from "@/themes/responsive";
import {
    getTintAlpha,
    iconSize,
    radius,
    spacing,
    touchTarget,
    typography,
} from "@/themes/tokens";
import { formatDate, formatFrenchDate } from "@/utils/date";
import DateTimePicker from "@react-native-community/datetimepicker";
import { CalendarDays, Flag } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import {
    KeyboardAvoidingView,
    Modal,
    Platform,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";
import { buildCustomHomeworkV2 } from "./homeworksV2";

export default function HomeworkModalV2({
    visible,
    defaultDate,
    editingHomework = null,
    onClose,
    onSubmit,
}) {
    const { colors, isDark } = useTheme();
    const tint = getTintAlpha(isDark);
    const { modalMaxW } = useResponsive();

    const subjectsMap = useSubjectStore((state) => state.subjects);
    const subjects = useMemo(
        () => Object.values(subjectsMap).sort((a, b) => a.index - b.index),
        [subjectsMap]
    );

    const isEditing = Boolean(editingHomework);

    const [selectedCode, setSelectedCode] = useState(null);
    const [dateIso, setDateIso] = useState(formatDate(new Date(), "ed"));
    const [content, setContent] = useState("");
    const [isEvaluation, setIsEvaluation] = useState(false);
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [focused, setFocused] = useState(false);

    useEffect(() => {
        if (!visible) {
            setShowDatePicker(false);
            return;
        }
        if (editingHomework) {
            setSelectedCode(
                editingHomework.discipline?.code ?? subjects[0]?.code ?? null
            );
            setDateIso(editingHomework.date || formatDate(new Date(), "ed"));
            setContent(editingHomework.homeworksContent?.content ?? "");
            setIsEvaluation(Boolean(editingHomework.isEvaluation));
        } else {
            const initialDate =
                defaultDate && /^\d{4}-\d{2}-\d{2}$/.test(defaultDate)
                    ? defaultDate
                    : formatDate(new Date(), "ed");
            setSelectedCode(subjects[0]?.code ?? null);
            setDateIso(initialDate);
            setContent("");
            setIsEvaluation(false);
        }
    }, [visible, editingHomework, defaultDate, subjects]);

    const selectedSubject = selectedCode ? subjectsMap[selectedCode] : null;
    const activeDiscipline = selectedSubject
        ? {
              name: selectedSubject.name,
              code: selectedSubject.code,
              color: isDark
                  ? selectedSubject.color.dark
                  : selectedSubject.color.light,
          }
        : editingHomework?.discipline
          ? editingHomework.discipline
          : null;

    const canSubmit =
        Boolean(activeDiscipline) &&
        Boolean(dateIso) &&
        content.trim().length > 0;

    const handleSubmit = () => {
        if (!canSubmit || !activeDiscipline) return;
        const hw = buildCustomHomeworkV2({
            existingId: editingHomework?.id,
            existingIsDone: editingHomework?.isDone,
            discipline: activeDiscipline,
            date: dateIso,
            content,
            isEvaluation,
        });
        onSubmit?.(hw, isEditing);
        onClose?.();
    };

    const pickerDateObj = useMemo(() => {
        const parsed = new Date(`${dateIso}T12:00:00`);
        return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
    }, [dateIso]);

    return (
        <Modal
            visible={visible}
            animationType="fade"
            transparent
            onRequestClose={onClose}
        >
            <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : "height"}
                style={[
                    styles.overlay,
                    { backgroundColor: colors.background.modal },
                ]}
            >
                <AppModalCard style={[styles.card, { maxWidth: modalMaxW }]}>
                    <View style={styles.header}>
                        <Text preset="title.lg" emphasized>
                            {isEditing
                                ? "Modifier le devoir"
                                : "Nouveau devoir"}
                        </Text>
                        <Text preset="body.sm" color={colors.text.secondary}>
                            Ajouté localement sur votre appareil.
                        </Text>
                    </View>

                    <ScrollView
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                        contentContainerStyle={styles.form}
                    >
                        {/* Matière */}
                        <View style={styles.field}>
                            <Text
                                preset="title.sm"
                                emphasized
                                uppercase
                                color={colors.text.primary}
                            >
                                Matière
                            </Text>
                            {subjects.length > 0 ? (
                                <ScrollView
                                    horizontal
                                    showsHorizontalScrollIndicator={false}
                                    contentContainerStyle={styles.chipRow}
                                >
                                    {subjects.map((sub) => {
                                        const isSelected =
                                            sub.code === selectedCode;
                                        const subColor = isDark
                                            ? sub.color.dark
                                            : sub.color.light;
                                        return (
                                            <ExpressivePressable
                                                key={sub.code}
                                                variant="chip"
                                                radiusMorph={false}
                                                accessibilityRole="button"
                                                accessibilityState={{
                                                    selected: isSelected,
                                                }}
                                                onPress={() =>
                                                    setSelectedCode(sub.code)
                                                }
                                                style={{
                                                    paddingHorizontal:
                                                        spacing.smMd,
                                                    paddingVertical: spacing.sm,
                                                    borderRadius: radius.pill,
                                                    flexDirection: "row",
                                                    alignItems: "center",
                                                    gap: spacing.xs,
                                                    backgroundColor: isSelected
                                                        ? withAlpha(
                                                              subColor,
                                                              tint.medium
                                                          )
                                                        : colors.surface.muted,
                                                    borderWidth: 1.5,
                                                    borderColor: isSelected
                                                        ? subColor
                                                        : "transparent",
                                                }}
                                            >
                                                <View
                                                    style={{
                                                        width: 8,
                                                        height: 8,
                                                        borderRadius:
                                                            radius.pill,
                                                        backgroundColor:
                                                            subColor,
                                                    }}
                                                />
                                                <Text
                                                    preset="label.md"
                                                    emphasized={isSelected}
                                                    color={colors.text.primary}
                                                    oneLine
                                                >
                                                    {sub.name}
                                                </Text>
                                            </ExpressivePressable>
                                        );
                                    })}
                                </ScrollView>
                            ) : (
                                <Text
                                    preset="body.sm"
                                    color={colors.text.secondary}
                                >
                                    Ouvrez d'abord l'onglet Notes pour charger
                                    vos matières.
                                </Text>
                            )}
                        </View>

                        {/* Date */}
                        <View style={styles.field}>
                            <Text
                                preset="title.sm"
                                emphasized
                                uppercase
                                color={colors.text.primary}
                            >
                                Pour le
                            </Text>
                            <ExpressivePressable
                                variant="card"
                                radiusMorph={false}
                                accessibilityRole="button"
                                onPress={() =>
                                    setShowDatePicker((prev) => !prev)
                                }
                                style={{
                                    flexDirection: "row",
                                    alignItems: "center",
                                    gap: spacing.smMd,
                                    minHeight: touchTarget.comfortable,
                                    paddingHorizontal: spacing.md,
                                    borderRadius: radius.input,
                                    backgroundColor: colors.surface.muted,
                                }}
                            >
                                <CalendarDays
                                    size={iconSize.md}
                                    color={colors.brand.primary}
                                />
                                <Text preset="body.md" emphasized>
                                    {formatFrenchDate(dateIso)}
                                </Text>
                            </ExpressivePressable>

                            {showDatePicker && (
                                <DateTimePicker
                                    value={pickerDateObj}
                                    mode="date"
                                    display={
                                        Platform.OS === "ios"
                                            ? "spinner"
                                            : "default"
                                    }
                                    onChange={(event, picked) => {
                                        if (Platform.OS === "android") {
                                            setShowDatePicker(false);
                                        }
                                        if (event.type === "set" && picked) {
                                            setDateIso(
                                                formatDate(picked, "ed")
                                            );
                                        }
                                    }}
                                />
                            )}
                        </View>

                        {/* Contenu */}
                        <View style={styles.field}>
                            <Text
                                preset="title.sm"
                                emphasized
                                uppercase
                                color={colors.text.primary}
                            >
                                Contenu
                            </Text>
                            <TextInput
                                value={content}
                                onChangeText={setContent}
                                placeholder="Ex : Exercices 4 et 5 p. 112"
                                placeholderTextColor={colors.text.secondary}
                                multiline
                                textAlignVertical="top"
                                onFocus={() => setFocused(true)}
                                onBlur={() => setFocused(false)}
                                style={{
                                    minHeight: 96,
                                    paddingHorizontal: spacing.md,
                                    paddingVertical: spacing.smMd,
                                    borderRadius: radius.input,
                                    backgroundColor: colors.surface.muted,
                                    borderWidth: 1.5,
                                    borderColor: focused
                                        ? colors.brand.primary
                                        : "transparent",
                                    fontSize: typography["body.md"].fontSize,
                                    color: colors.text.primary,
                                }}
                            />
                        </View>

                        {/* Contrôle toggle pleine ligne */}
                        <ExpressivePressable
                            variant="card"
                            radiusMorph={false}
                            accessibilityRole="switch"
                            accessibilityState={{ checked: isEvaluation }}
                            onPress={() => setIsEvaluation((prev) => !prev)}
                            style={{
                                flexDirection: "row",
                                alignItems: "center",
                                justifyContent: "space-between",
                                minHeight: touchTarget.comfortable,
                                paddingHorizontal: spacing.md,
                                borderRadius: radius.input,
                                backgroundColor: isEvaluation
                                    ? withAlpha(colors.state.warning, tint.soft)
                                    : colors.surface.muted,
                            }}
                        >
                            <View
                                style={{
                                    flexDirection: "row",
                                    alignItems: "center",
                                    gap: spacing.smMd,
                                }}
                            >
                                <Flag
                                    size={iconSize.sm}
                                    color={
                                        isEvaluation
                                            ? colors.state.warning
                                            : colors.text.secondary
                                    }
                                />
                                <Text preset="title.sm" emphasized>
                                    Évaluation / Contrôle
                                </Text>
                            </View>
                            <Switch
                                value={isEvaluation}
                                onValueChange={setIsEvaluation}
                            />
                        </ExpressivePressable>
                    </ScrollView>

                    <View style={styles.footer}>
                        <ExpressivePressable
                            variant="button"
                            accessibilityRole="button"
                            onPress={onClose}
                            style={[
                                styles.btn,
                                { backgroundColor: colors.surface.muted },
                            ]}
                        >
                            <Text preset="label.lg" emphasized>
                                Annuler
                            </Text>
                        </ExpressivePressable>
                        <ExpressivePressable
                            variant="button"
                            disabled={!canSubmit}
                            rippleColor={colors.text.onBrand}
                            accessibilityRole="button"
                            accessibilityState={{ disabled: !canSubmit }}
                            onPress={handleSubmit}
                            style={[
                                styles.btn,
                                { backgroundColor: colors.brand.primary },
                            ]}
                        >
                            <Text
                                preset="label.lg"
                                emphasized
                                color={colors.text.onBrand}
                            >
                                {isEditing ? "Enregistrer" : "Ajouter"}
                            </Text>
                        </ExpressivePressable>
                    </View>
                </AppModalCard>
            </KeyboardAvoidingView>
        </Modal>
    );
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        padding: spacing.mdLg,
    },
    card: {
        width: "100%",
        maxHeight: "88%",
        padding: spacing.lg,
        gap: spacing.md,
    },
    header: {
        gap: spacing.xxs,
    },
    form: {
        gap: spacing.md,
    },
    field: {
        gap: spacing.xs,
    },
    chipRow: {
        gap: spacing.sm,
        paddingVertical: spacing.xxs,
    },
    footer: {
        flexDirection: "row",
        gap: spacing.smMd,
        paddingTop: spacing.xs,
    },
    btn: {
        flex: 1,
        minHeight: touchTarget.comfortable,
        borderRadius: radius.input,
        alignItems: "center",
        justifyContent: "center",
    },
});
