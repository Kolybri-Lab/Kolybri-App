import { Switch } from "@/components";
import { Text, TextInput } from "@/components/core";
import { AppModalCard, ExpressivePressable } from "@/components/ui";
import type { Homework, HomeworkDiscipline } from "@/features/homeworks/types";
import { buildCustomHomework } from "@/features/homeworks/utils/homeworks";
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
import DateTimePicker, {
    type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { CalendarDays } from "lucide-react-native";
import { useMemo, useState } from "react";
import {
    KeyboardAvoidingView,
    Modal,
    Platform,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";

export interface HomeworkModalProps {
    visible: boolean;
    defaultDate?: string;
    editingHomework?: Homework | null;
    onClose: () => void;
    onSubmit?: (homework: Homework, isEditing: boolean) => void;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function resolveInitialDate(
    editingHomework?: Homework | null,
    defaultDate?: string
): string {
    if (editingHomework?.date) return editingHomework.date;
    if (defaultDate && ISO_DATE_RE.test(defaultDate)) return defaultDate;
    return formatDate(new Date(), "ed");
}

export default function HomeworkModal({
    visible,
    defaultDate,
    editingHomework = null,
    onClose,
    onSubmit,
}: HomeworkModalProps) {
    const { colors, isDark } = useTheme();
    const tint = getTintAlpha(isDark);
    const { modalMaxW } = useResponsive();

    const subjectsMap = useSubjectStore((state) => state.subjects);
    const subjects = useMemo(
        () => Object.values(subjectsMap).sort((a, b) => a.index - b.index),
        [subjectsMap]
    );

    const isEditing = Boolean(editingHomework);

    const [selectedCode, setSelectedCode] = useState<string | null>(
        () => editingHomework?.discipline?.code ?? subjects[0]?.code ?? null
    );
    const [dateIso, setDateIso] = useState<string>(() =>
        resolveInitialDate(editingHomework, defaultDate)
    );
    const [content, setContent] = useState<string>(
        () => editingHomework?.homeworksContent?.content ?? ""
    );
    const [isEvaluation, setIsEvaluation] = useState<boolean>(() =>
        Boolean(editingHomework?.isEvaluation)
    );
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [focused, setFocused] = useState(false);

    const selectedSubject = selectedCode ? subjectsMap[selectedCode] : null;
    const activeDiscipline: HomeworkDiscipline | null = selectedSubject
        ? {
              name: selectedSubject.name,
              code: selectedSubject.code,
              color: isDark
                  ? selectedSubject.color.dark
                  : selectedSubject.color.light,
          }
        : editingHomework?.discipline ?? null;

    const canSubmit =
        Boolean(activeDiscipline) &&
        Boolean(dateIso) &&
        content.trim().length > 0;

    const handleSubmit = () => {
        if (!canSubmit || !activeDiscipline) return;
        const hw = buildCustomHomework({
            existingId: editingHomework?.id,
            existingIsDone: editingHomework?.isDone,
            discipline: activeDiscipline,
            date: dateIso,
            content,
            isEvaluation,
        });
        onSubmit?.(hw, isEditing);
        onClose();
    };

    const handleDateChange = (event: DateTimePickerEvent, picked?: Date) => {
        if (Platform.OS === "android") {
            setShowDatePicker(false);
        }
        if (event.type === "set" && picked) {
            setDateIso(formatDate(picked, "ed"));
        }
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
                            Enregistré sur ton appareil.
                        </Text>
                    </View>

                    <ScrollView
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                        contentContainerStyle={styles.form}
                    >
                        <View style={styles.field}>
                            <Text
                                preset="label.lg"
                                emphasized
                                color={colors.text.secondary}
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
                                                style={[
                                                    styles.subjectChip,
                                                    {
                                                        backgroundColor:
                                                            isSelected
                                                                ? withAlpha(
                                                                      subColor,
                                                                      tint.medium
                                                                  )
                                                                : colors.surface
                                                                      .muted,
                                                        borderColor: isSelected
                                                            ? subColor
                                                            : "transparent",
                                                    },
                                                ]}
                                            >
                                                <View
                                                    style={[
                                                        styles.subjectDot,
                                                        {
                                                            backgroundColor:
                                                                subColor,
                                                        },
                                                    ]}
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
                                    Ouvre d'abord l'onglet Notes pour charger
                                    tes matières.
                                </Text>
                            )}
                        </View>

                        <View style={styles.field}>
                            <Text
                                preset="label.lg"
                                emphasized
                                color={colors.text.secondary}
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
                                style={[
                                    styles.dateButton,
                                    { backgroundColor: colors.surface.muted },
                                ]}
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
                                    onChange={handleDateChange}
                                />
                            )}
                        </View>

                        <View style={styles.field}>
                            <Text
                                preset="label.lg"
                                emphasized
                                color={colors.text.secondary}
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
                                style={[
                                    styles.contentInput,
                                    {
                                        backgroundColor: colors.surface.muted,
                                        borderColor: focused
                                            ? colors.brand.primary
                                            : "transparent",
                                        fontSize: typography["body.md"].fontSize,
                                        color: colors.text.primary,
                                    },
                                ]}
                            />
                        </View>

                        <ExpressivePressable
                            variant="card"
                            radiusMorph={false}
                            accessibilityRole="switch"
                            accessibilityState={{ checked: isEvaluation }}
                            onPress={() => setIsEvaluation((prev) => !prev)}
                            style={[
                                styles.evaluationRow,
                                {
                                    backgroundColor: isEvaluation
                                        ? withAlpha(
                                              colors.state.warning,
                                              tint.soft
                                          )
                                        : colors.surface.muted,
                                },
                            ]}
                        >
                            <Text preset="title.sm" emphasized>
                                Contrôle
                            </Text>
                            <Switch
                                value={isEvaluation}
                                onValueChange={setIsEvaluation}
                                activeColor={colors.state.warning}
                            />
                        </ExpressivePressable>
                    </ScrollView>

                    <View style={styles.footer}>
                        <ExpressivePressable
                            variant="button"
                            accessibilityRole="button"
                            onPress={onClose}
                            style={styles.cancelBtn}
                        >
                            <Text
                                preset="label.lg"
                                emphasized
                                color={colors.text.secondary}
                            >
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
                                styles.submitBtn,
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
    subjectChip: {
        paddingHorizontal: spacing.smMd,
        paddingVertical: spacing.sm,
        borderRadius: radius.pill,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.xs,
        borderWidth: 1.5,
    },
    subjectDot: {
        width: 8,
        height: 8,
        borderRadius: radius.pill,
    },
    dateButton: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.smMd,
        minHeight: touchTarget.comfortable,
        paddingHorizontal: spacing.md,
        borderRadius: radius.input,
    },
    contentInput: {
        minHeight: 96,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.smMd,
        borderRadius: radius.input,
        borderWidth: 1.5,
    },
    evaluationRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        minHeight: touchTarget.comfortable,
        paddingHorizontal: spacing.md,
        borderRadius: radius.input,
    },
    footer: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
        paddingTop: spacing.xs,
    },
    cancelBtn: {
        minHeight: touchTarget.comfortable,
        paddingHorizontal: spacing.md,
        borderRadius: radius.input,
        alignItems: "center",
        justifyContent: "center",
    },
    submitBtn: {
        flex: 1,
        minHeight: touchTarget.comfortable,
        borderRadius: radius.input,
        alignItems: "center",
        justifyContent: "center",
    },
});
