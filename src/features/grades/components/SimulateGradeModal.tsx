import { Text, TextInput } from "@/components/core";
import { AppModalCard, ExpressivePressable } from "@/components/ui";
import { formatGrade } from "@/features/grades/format";
import type {
    Discipline,
    Period,
    SimulatedGrade,
} from "@/features/grades/types";
import { useCustomDataStore } from "@/hooks/useCustomDataStore";
import { useHaptic } from "@/hooks/useHaptics";
import { useTheme } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import {
    getTintAlpha,
    iconSize,
    radius,
    spacing,
    touchTarget,
    typography,
} from "@/themes/tokens";
import { Trash2 } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import {
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";

const OUT_OF_PRESETS = [20, 10, 5, 40] as const;
const COEF_PRESETS = [0.5, 1, 2, 3, 4] as const;

function sanitizeDecimalInput(raw: string): string {
    return raw.replace(/[^0-9.,]/g, "");
}

function parseInputDecimal(raw: string): number | null {
    const cleaned = raw.trim().replace(",", ".");
    if (!cleaned || !/^\d+(?:\.\d+)?$/.test(cleaned)) return null;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
}

export interface SimulateGradeModalProps {
    visible: boolean;
    period: Period;
    targetScale: number;
    existingPeriodSims: SimulatedGrade[];
    initialDisciplineCode?: string | null;
    initialSubDisciplineCode?: string;
    editingSim?: SimulatedGrade | null;
    onClose: () => void;
}

export function SimulateGradeModal({
    visible,
    period,
    targetScale,
    existingPeriodSims,
    initialDisciplineCode,
    initialSubDisciplineCode = "",
    editingSim = null,
    onClose,
}: SimulateGradeModalProps) {
    const { colors, isDark } = useTheme();
    const tint = getTintAlpha(isDark);
    const hapticSuccess = useHaptic("success");
    const hapticMedium = useHaptic("medium");
    const addSimulatedGrade = useCustomDataStore((s) => s.addSimulatedGrade);
    const removeSimulatedGrade = useCustomDataStore(
        (s) => s.removeSimulatedGrade
    );

    const isEditing = Boolean(editingSim);

    const otherPeriodSims = useMemo(
        () =>
            editingSim
                ? existingPeriodSims.filter((s) => s.id !== editingSim.id)
                : existingPeriodSims,
        [existingPeriodSims, editingSim]
    );

    const disciplines = useMemo<Discipline[]>(
        () => period.groups.flatMap((g) => g.disciplines),
        [period]
    );

    const [discCode, setDiscCode] = useState<string>("");
    const [subCode, setSubCode] = useState<string>("");
    const [gradeText, setGradeText] = useState("15");
    const [outOfText, setOutOfText] = useState(String(targetScale || 20));
    const [coefText, setCoefText] = useState("1");
    const [classAvgText, setClassAvgText] = useState("");
    const [titleText, setTitleText] = useState("");

    useEffect(() => {
        if (!visible) return;
        if (editingSim) {
            setDiscCode(editingSim.disciplineCode);
            setSubCode(editingSim.subDisciplineCode ?? "");
            setGradeText(String(editingSim.grade).replace(".", ","));
            setOutOfText(String(editingSim.outOf).replace(".", ","));
            setCoefText(String(editingSim.coef).replace(".", ","));
            setClassAvgText(
                editingSim.classAverage !== undefined
                    ? String(editingSim.classAverage).replace(".", ",")
                    : ""
            );
            setTitleText(editingSim.libelle);
            return;
        }
        const fallbackCode = disciplines[0]?.code ?? "";
        const nextCode =
            initialDisciplineCode &&
            disciplines.some((d) => d.code === initialDisciplineCode)
                ? initialDisciplineCode
                : fallbackCode;
        setDiscCode(nextCode);
        setSubCode(initialSubDisciplineCode);
        setGradeText("15");
        setOutOfText(String(targetScale || 20));
        setCoefText("1");
        setClassAvgText("");
        setTitleText("");
    }, [
        visible,
        editingSim,
        initialDisciplineCode,
        initialSubDisciplineCode,
        disciplines,
        targetScale,
    ]);

    const selectedDiscipline = useMemo(
        () => disciplines.find((d) => d.code === discCode) ?? null,
        [disciplines, discCode]
    );

    const parsedGrade = parseInputDecimal(gradeText);
    const parsedOutOf = parseInputDecimal(outOfText);
    const parsedCoef = parseInputDecimal(coefText);
    const hasClassAvgInput = classAvgText.trim().length > 0;
    const parsedClassAvg = hasClassAvgInput
        ? parseInputDecimal(classAvgText)
        : null;

    const validationError = useMemo<string | null>(() => {
        if (!selectedDiscipline) return "Choisis une matière.";
        if (parsedGrade === null || parsedGrade < 0)
            return "Saisis une note valide (≥ 0).";
        if (parsedOutOf === null || parsedOutOf <= 0)
            return "Le barème doit être supérieur à 0.";
        if (parsedGrade > parsedOutOf)
            return "La note ne peut pas dépasser le barème.";
        if (parsedCoef === null || parsedCoef <= 0)
            return "Le coefficient doit être supérieur à 0.";
        if (hasClassAvgInput && (parsedClassAvg === null || parsedClassAvg < 0))
            return "Saisis une moyenne de classe valide (≥ 0).";
        if (
            parsedClassAvg !== null &&
            parsedOutOf !== null &&
            parsedClassAvg > parsedOutOf
        )
            return "La moyenne de classe ne peut pas dépasser le barème.";
        return null;
    }, [
        selectedDiscipline,
        parsedGrade,
        parsedOutOf,
        parsedCoef,
        hasClassAvgInput,
        parsedClassAvg,
    ]);

    const canSubmit = validationError === null;

    const handleSubmit = () => {
        if (!canSubmit || !selectedDiscipline) return;
        const simCount = otherPeriodSims.length + 1;
        const sim: SimulatedGrade = {
            id:
                editingSim?.id ??
                `sim_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            disciplineCode: selectedDiscipline.code,
            subDisciplineCode: subCode || undefined,
            periodCode: period.code,
            libelle: titleText.trim() || `Simulation #${simCount}`,
            grade: parsedGrade!,
            outOf: parsedOutOf!,
            coef: parsedCoef!,
            classAverage: parsedClassAvg !== null ? parsedClassAvg : undefined,
            isSimulation: true,
        };
        if (editingSim) {
            removeSimulatedGrade(editingSim.id);
        }
        addSimulatedGrade(sim);
        hapticSuccess();
        onClose();
    };

    const handleDelete = () => {
        if (!editingSim) return;
        hapticMedium();
        removeSimulatedGrade(editingSim.id);
        onClose();
    };

    if (!visible) return null;

    return (
        <Modal
            visible
            transparent
            animationType="fade"
            statusBarTranslucent
            onRequestClose={onClose}
        >
            <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : "height"}
                style={[
                    styles.modalBackdrop,
                    { backgroundColor: colors.background.modal },
                ]}
            >
                <Pressable onPress={onClose} style={StyleSheet.absoluteFill} />
                <AppModalCard style={styles.simCard}>
                    {/* Header */}
                    <View style={styles.simHeader}>
                        <Text preset="title.lg" emphasized>
                            {isEditing
                                ? "Modifier la simulation"
                                : "Simuler une note"}
                        </Text>
                        {isEditing ? (
                            <ExpressivePressable
                                variant="icon"
                                haptic="none"
                                radiusMorph={[16, radius.sm]}
                                onPress={handleDelete}
                                hitSlop={8}
                                accessibilityRole="button"
                                accessibilityLabel={`Supprimer la simulation ${editingSim?.libelle ?? ""}`}
                                style={[
                                    styles.modalCloseBtn,
                                    {
                                        backgroundColor: withAlpha(
                                            colors.state.warning,
                                            tint.soft
                                        ),
                                    },
                                ]}
                            >
                                <Trash2
                                    size={iconSize.sm}
                                    color={colors.state.warning}
                                />
                            </ExpressivePressable>
                        ) : null}
                    </View>

                    {/* Form */}
                    <ScrollView
                        style={styles.simScroll}
                        contentContainerStyle={styles.simScrollContent}
                        keyboardShouldPersistTaps="handled"
                        showsVerticalScrollIndicator={false}
                    >
                        {/* Inline Discipline Chips (never nested Modal!) */}
                        <View style={styles.fieldGroup}>
                            <Text preset="label.lg" emphasized>
                                Matière
                            </Text>
                            <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={styles.chipsRow}
                            >
                                {disciplines.map((d) => {
                                    const active = d.code === discCode;
                                    return (
                                        <ExpressivePressable
                                            key={d.code}
                                            variant="chip"
                                            hitSlop={4}
                                            accessibilityRole="button"
                                            accessibilityState={{
                                                selected: active,
                                            }}
                                            onPress={() => {
                                                setDiscCode(d.code);
                                                setSubCode("");
                                            }}
                                            style={[
                                                styles.pickerChip,
                                                {
                                                    backgroundColor: active
                                                        ? withAlpha(
                                                              d.color,
                                                              tint.medium
                                                          )
                                                        : colors.surface.muted,
                                                    borderColor: active
                                                        ? d.color
                                                        : colors.border.subtle,
                                                },
                                            ]}
                                        >
                                            <View
                                                style={[
                                                    styles.subjectDotSmall,
                                                    { backgroundColor: d.color },
                                                ]}
                                            />
                                            <Text
                                                preset="label.md"
                                                emphasized
                                                color={
                                                    active
                                                        ? d.color
                                                        : colors.text.primary
                                                }
                                                oneLine
                                            >
                                                {d.libelle}
                                            </Text>
                                        </ExpressivePressable>
                                    );
                                })}
                            </ScrollView>
                        </View>

                        {/* Sub-discipline Chips */}
                        {selectedDiscipline &&
                        selectedDiscipline.subDisciplines.length > 0 ? (
                            <View style={styles.fieldGroup}>
                                <Text preset="label.lg" emphasized>
                                    Sous-matière
                                </Text>
                                <View style={styles.chipsRowWrap}>
                                    {[
                                        { code: "", label: "Général" },
                                        ...selectedDiscipline.subDisciplines.map(
                                            (s) => ({
                                                code: s.code,
                                                label: s.libelle,
                                            })
                                        ),
                                    ].map((opt) => {
                                        const active = opt.code === subCode;
                                        return (
                                            <ExpressivePressable
                                                key={opt.code || "general"}
                                                variant="chip"
                                                hitSlop={4}
                                                accessibilityRole="button"
                                                accessibilityState={{
                                                    selected: active,
                                                }}
                                                onPress={() =>
                                                    setSubCode(opt.code)
                                                }
                                                style={[
                                                    styles.pickerChip,
                                                    {
                                                        backgroundColor: active
                                                            ? withAlpha(
                                                                  selectedDiscipline.color,
                                                                  tint.medium
                                                              )
                                                            : colors.surface
                                                                  .muted,
                                                        borderColor: active
                                                            ? selectedDiscipline.color
                                                            : colors.border
                                                                  .subtle,
                                                    },
                                                ]}
                                            >
                                                <Text
                                                    preset="label.md"
                                                    emphasized
                                                    color={
                                                        active
                                                            ? selectedDiscipline.color
                                                            : colors.text
                                                                  .secondary
                                                    }
                                                >
                                                    {opt.label}
                                                </Text>
                                            </ExpressivePressable>
                                        );
                                    })}
                                </View>
                            </View>
                        ) : null}

                        {/* Grade / Scale */}
                        <View style={styles.fieldGroup}>
                            <Text preset="label.lg" emphasized>
                                Note et barème
                            </Text>
                            <View style={styles.scoreInputRow}>
                                <TextInput
                                    value={gradeText}
                                    onChangeText={(t) =>
                                        setGradeText(sanitizeDecimalInput(t))
                                    }
                                    keyboardType="decimal-pad"
                                    placeholder="15"
                                    style={[
                                        styles.simInput,
                                        styles.flexOne,
                                        {
                                            backgroundColor:
                                                colors.surface.muted,
                                            borderColor:
                                                parsedGrade !== null &&
                                                parsedOutOf !== null &&
                                                parsedGrade > parsedOutOf
                                                    ? colors.state.warning
                                                    : colors.border.subtle,
                                        },
                                    ]}
                                />
                                <Text
                                    preset="title.lg"
                                    color={colors.text.secondary}
                                >
                                    /
                                </Text>
                                <TextInput
                                    value={outOfText}
                                    onChangeText={(t) =>
                                        setOutOfText(sanitizeDecimalInput(t))
                                    }
                                    keyboardType="decimal-pad"
                                    placeholder="20"
                                    style={[
                                        styles.simInput,
                                        styles.flexOne,
                                        {
                                            backgroundColor:
                                                colors.surface.muted,
                                            borderColor: colors.border.subtle,
                                        },
                                    ]}
                                />
                            </View>
                            <View style={styles.presetRow}>
                                {OUT_OF_PRESETS.map((preset) => {
                                    const active = parsedOutOf === preset;
                                    return (
                                        <ExpressivePressable
                                            key={preset}
                                            variant="chip"
                                            radiusMorph={[16, radius.sm]}
                                            hitSlop={4}
                                            accessibilityRole="button"
                                            accessibilityState={{
                                                selected: active,
                                            }}
                                            onPress={() =>
                                                setOutOfText(String(preset))
                                            }
                                            style={[
                                                styles.presetChip,
                                                {
                                                    backgroundColor: active
                                                        ? colors.brand.primary
                                                        : colors.surface.muted,
                                                },
                                            ]}
                                        >
                                            <Text
                                                preset="label.md"
                                                emphasized
                                                color={
                                                    active
                                                        ? colors.text.onBrand
                                                        : colors.text.secondary
                                                }
                                            >
                                                /{preset}
                                            </Text>
                                        </ExpressivePressable>
                                    );
                                })}
                            </View>
                        </View>

                        {/* Coef */}
                        <View style={styles.fieldGroup}>
                            <Text preset="label.lg" emphasized>
                                Coefficient
                            </Text>
                            <TextInput
                                value={coefText}
                                onChangeText={(t) =>
                                    setCoefText(sanitizeDecimalInput(t))
                                }
                                keyboardType="decimal-pad"
                                placeholder="1"
                                style={[
                                    styles.simInput,
                                    {
                                        backgroundColor: colors.surface.muted,
                                        borderColor: colors.border.subtle,
                                    },
                                ]}
                            />
                            <View style={styles.presetRow}>
                                {COEF_PRESETS.map((preset) => {
                                    const active = parsedCoef === preset;
                                    return (
                                        <ExpressivePressable
                                            key={preset}
                                            variant="chip"
                                            radiusMorph={[16, radius.sm]}
                                            hitSlop={4}
                                            accessibilityRole="button"
                                            accessibilityState={{
                                                selected: active,
                                            }}
                                            onPress={() =>
                                                setCoefText(
                                                    String(preset).replace(
                                                        ".",
                                                        ","
                                                    )
                                                )
                                            }
                                            style={[
                                                styles.presetChip,
                                                {
                                                    backgroundColor: active
                                                        ? colors.brand.primary
                                                        : colors.surface.muted,
                                                },
                                            ]}
                                        >
                                            <Text
                                                preset="label.md"
                                                emphasized
                                                color={
                                                    active
                                                        ? colors.text.onBrand
                                                        : colors.text.secondary
                                                }
                                            >
                                                ×{String(preset).replace(".", ",")}
                                            </Text>
                                        </ExpressivePressable>
                                    );
                                })}
                            </View>
                        </View>

                        {/* Optional Estimated Class Average */}
                        <View style={styles.fieldGroup}>
                            <Text preset="label.lg" emphasized>
                                Moyenne de classe (optionnel)
                            </Text>
                            <View style={styles.scoreInputRow}>
                                <TextInput
                                    value={classAvgText}
                                    onChangeText={(t) =>
                                        setClassAvgText(sanitizeDecimalInput(t))
                                    }
                                    keyboardType="decimal-pad"
                                    placeholder={
                                        selectedDiscipline?.classAverage !==
                                            null &&
                                        selectedDiscipline?.classAverage !==
                                            undefined
                                            ? formatGrade(
                                                  selectedDiscipline.classAverage
                                              )
                                            : "12"
                                    }
                                    style={[
                                        styles.simInput,
                                        styles.flexOne,
                                        {
                                            backgroundColor:
                                                colors.surface.muted,
                                            borderColor:
                                                hasClassAvgInput &&
                                                (parsedClassAvg === null ||
                                                    (parsedOutOf !== null &&
                                                        parsedClassAvg >
                                                            parsedOutOf))
                                                    ? colors.state.warning
                                                    : colors.border.subtle,
                                        },
                                    ]}
                                />
                                <Text
                                    preset="title.lg"
                                    color={colors.text.secondary}
                                >
                                    /
                                    {parsedOutOf !== null
                                        ? formatGrade(parsedOutOf, "auto")
                                        : outOfText || "20"}
                                </Text>
                            </View>
                        </View>

                        {/* Optional Title */}
                        <View style={styles.fieldGroup}>
                            <Text preset="label.lg" emphasized>
                                Titre (optionnel)
                            </Text>
                            <TextInput
                                value={titleText}
                                onChangeText={setTitleText}
                                placeholder={`Simulation #${existingPeriodSims.length + 1}`}
                                maxLength={40}
                                returnKeyType="done"
                                style={[
                                    styles.simInput,
                                    {
                                        backgroundColor: colors.surface.muted,
                                        borderColor: colors.border.subtle,
                                    },
                                ]}
                            />
                        </View>

                        {validationError ? (
                            <Text
                                preset="body.sm"
                                color={colors.state.warning}
                            >
                                {validationError}
                            </Text>
                        ) : null}
                    </ScrollView>

                    {/* Footer Buttons */}
                    <View style={styles.simFooter}>
                        <ExpressivePressable
                            variant="button"
                            accessibilityRole="button"
                            onPress={onClose}
                            style={styles.simBtnCancel}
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
                            haptic="none"
                            rippleColor={colors.text.onBrand}
                            accessibilityRole="button"
                            disabled={!canSubmit}
                            onPress={handleSubmit}
                            style={[
                                styles.simBtnSubmit,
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
    flexOne: { flex: 1 },
    subjectDotSmall: {
        width: 8,
        height: 8,
        borderRadius: radius.pill,
        flexShrink: 0,
    },
    modalBackdrop: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        padding: spacing.mdLg,
    },
    modalCloseBtn: {
        width: 32,
        height: 32,
        borderRadius: radius.pill,
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
    },
    simCard: {
        padding: spacing.mdLg,
        gap: spacing.smMd,
    },
    simHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    simScroll: { flexShrink: 1 },
    simScrollContent: { gap: spacing.smMd, paddingBottom: spacing.xs },
    fieldGroup: { gap: spacing.sm },
    chipsRow: { flexDirection: "row", gap: spacing.sm, paddingRight: spacing.sm },
    chipsRowWrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
    pickerChip: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
        paddingHorizontal: spacing.smMd,
        paddingVertical: spacing.sm,
        borderRadius: radius.pill,
        borderWidth: 1,
    },
    scoreInputRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.smMd,
    },
    simInput: {
        minHeight: touchTarget.min,
        borderRadius: radius.input,
        borderWidth: 1,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.smMd,
        fontSize: typography["body.lg"].fontSize,
    },
    presetRow: { flexDirection: "row", gap: spacing.sm },
    presetChip: {
        minHeight: 36,
        justifyContent: "center",
        paddingHorizontal: spacing.smMd,
        paddingVertical: spacing.sm,
        borderRadius: radius.pill,
    },
    simFooter: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
        marginTop: spacing.xs,
    },
    simBtnCancel: {
        minHeight: touchTarget.comfortable,
        borderRadius: radius.input,
        paddingHorizontal: spacing.md,
        alignItems: "center",
        justifyContent: "center",
    },
    simBtnSubmit: {
        flex: 1,
        minHeight: touchTarget.comfortable,
        borderRadius: radius.input,
        paddingVertical: spacing.smMd,
        alignItems: "center",
        justifyContent: "center",
    },
});
