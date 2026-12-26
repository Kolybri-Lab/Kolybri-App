import { Selector, Text } from "@/components";
import { ExpressivePressable } from "@/components/ui";
import { getDefaultSubjectHue, useSubjectStore } from "@/hooks/useSubjectStore";
import { useTheme } from "@/hooks/useThemeStore";
import { generateSubjectColor, withAlpha } from "@/themes/color";
import {
    getTintAlpha,
    iconSize,
    radius,
    spacing,
    touchTarget,
} from "@/themes/tokens";
import { LinearGradient } from "expo-linear-gradient";
import { Check, Palette, RotateCcw } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PanResponder, View } from "react-native";
import SettingSectionLayout from "./components/SettingSectionLayout";

const PRESET_HUES = [0, 22, 42, 85, 130, 165, 195, 220, 255, 285, 320, 345];

const HUE_GRADIENT_COLORS = [
    "#FF0000",
    "#FFFF00",
    "#00FF00",
    "#00FFFF",
    "#0000FF",
    "#FF00FF",
    "#FF0000",
];

function extractHueFromColor(colorStr, fallbackIndex) {
    const match = colorStr?.match(/hsl\(\s*(\d+(?:\.\d+)?)/i);
    if (match) {
        return Math.round(Number(match[1])) % 360;
    }
    return getDefaultSubjectHue(fallbackIndex);
}

export default function CustomizationScreen({ route }) {
    const label = route?.params?.label || "Personnalisation";
    const { colors, isDark } = useTheme();
    const tint = getTintAlpha(isDark);

    const subjectsMap = useSubjectStore((state) => state.subjects);
    const setSubjectColor = useSubjectStore((state) => state.setSubjectColor);
    const resetSubjectColors = useSubjectStore(
        (state) => state.resetSubjectColors
    );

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

    const savedHue = useMemo(
        () =>
            selectedSubject
                ? extractHueFromColor(
                      selectedSubject.color.light,
                      selectedSubject.index
                  )
                : 0,
        [selectedSubject]
    );

    const [hue, setHue] = useState(savedHue);

    useEffect(() => {
        setHue(savedHue);
    }, [savedHue, selectedSubject?.code]);

    const hasChanged = selectedSubject ? hue !== savedHue : false;

    const subjectOptions = useMemo(
        () =>
            subjects.map((s) => ({
                id: s.code,
                name: s.name,
            })),
        [subjects]
    );

    const selectedOption = useMemo(
        () =>
            subjectOptions.find((opt) => opt.id === selectedCode) ??
            subjectOptions[0] ??
            null,
        [subjectOptions, selectedCode]
    );

    const previewPair = useMemo(() => generateSubjectColor(hue), [hue]);
    const previewColor = isDark ? previewPair.dark : previewPair.light;

    const handleValidate = useCallback(() => {
        if (!selectedSubject || !hasChanged) return;
        setSubjectColor(selectedSubject.code, hue);
    }, [selectedSubject, hasChanged, hue, setSubjectColor]);

    const handleResetCurrent = useCallback(() => {
        if (!selectedSubject) return;
        setHue(getDefaultSubjectHue(selectedSubject.index));
    }, [selectedSubject]);

    const handleResetAll = useCallback(() => {
        resetSubjectColors();
    }, [resetSubjectColors]);

    return (
        <SettingSectionLayout
            label={label}
            subtitle="Personnalisez vos matières"
        >
            <View style={{ gap: spacing.sectionGap, paddingBottom: spacing.xl }}>
                {subjects.length === 0 ? (
                    <View
                        style={{
                            backgroundColor: colors.surface.default,
                            borderRadius: radius.card,
                            padding: spacing.lg,
                            alignItems: "center",
                            gap: spacing.smMd,
                        }}
                    >
                        <Palette
                            size={iconSize.lg}
                            color={colors.text.secondary}
                        />
                        <Text
                            preset="body.md"
                            align="center"
                            color={colors.text.secondary}
                        >
                            Aucune matière enregistrée pour le moment. Ouvrez
                            l'onglet Notes pour charger vos matières.
                        </Text>
                    </View>
                ) : (
                    <>
                        {/* Sélecteur de matière */}
                        <View
                            style={{
                                gap: spacing.tileGap,
                                zIndex: 20,
                                alignItems: "flex-start",
                            }}
                        >
                            <Text
                                preset="title.sm"
                                emphasized
                                uppercase
                                color={colors.text.primary}
                                style={{ paddingHorizontal: spacing.sm }}
                            >
                                Matière
                            </Text>
                            <View style={{ marginTop: spacing.xs }}>
                                <Selector
                                    type="dropdown"
                                    options={subjectOptions}
                                    value={selectedOption}
                                    minWidth={200}
                                    onSelect={(option) => {
                                        if (option?.id) setSelectedCode(option.id);
                                    }}
                                />
                            </View>
                        </View>

                        {selectedSubject && (
                            <View
                                style={{
                                    backgroundColor: colors.surface.default,
                                    borderRadius: radius.card,
                                    padding: spacing.md,
                                    gap: spacing.sectionGap,
                                }}
                            >
                                {/* Aperçu en direct */}
                                <View
                                    style={{
                                        flexDirection: "row",
                                        alignItems: "center",
                                        justifyContent: "space-between",
                                        gap: spacing.smMd,
                                    }}
                                >
                                    <View
                                        style={{
                                            flexDirection: "row",
                                            alignItems: "center",
                                            gap: spacing.smMd,
                                            flex: 1,
                                            minWidth: 0,
                                        }}
                                    >
                                        <View
                                            style={{
                                                width: 36,
                                                height: 36,
                                                borderRadius: radius.sm,
                                                backgroundColor: previewColor,
                                            }}
                                        />
                                        <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
                                            <Text
                                                preset="title.md"
                                                emphasized
                                                oneLine
                                            >
                                                {selectedSubject.name}
                                            </Text>
                                            <Text
                                                preset="body.sm"
                                                color={colors.text.secondary}
                                                oneLine
                                            >
                                                {selectedSubject.teachers
                                                    .length > 0
                                                    ? selectedSubject.teachers.join(
                                                          ", "
                                                      )
                                                    : `Teinte ${hue}°`}
                                            </Text>
                                        </View>
                                    </View>

                                    <ExpressivePressable
                                        variant="icon"
                                        accessibilityRole="button"
                                        accessibilityLabel="Réinitialiser la couleur de cette matière"
                                        onPress={handleResetCurrent}
                                        style={{
                                            width: touchTarget.min,
                                            height: touchTarget.min,
                                            alignItems: "center",
                                            justifyContent: "center",
                                            borderRadius: radius.input,
                                            backgroundColor: withAlpha(
                                                colors.text.primary,
                                                tint.stateLayer
                                            ),
                                        }}
                                    >
                                        <RotateCcw
                                            size={iconSize.sm}
                                            color={colors.text.primary}
                                        />
                                    </ExpressivePressable>
                                </View>

                                {/* Palette de teintes rapides */}
                                <View style={{ gap: spacing.sm }}>
                                    <Text
                                        preset="title.sm"
                                        emphasized
                                        uppercase
                                        color={colors.text.primary}
                                    >
                                        Teintes rapides
                                    </Text>
                                    <View
                                        style={{
                                            flexDirection: "row",
                                            flexWrap: "wrap",
                                            gap: spacing.sm,
                                            justifyContent: "space-between",
                                        }}
                                    >
                                        {PRESET_HUES.map((presetHue) => {
                                            const pair =
                                                generateSubjectColor(presetHue);
                                            const swatchColor = isDark
                                                ? pair.dark
                                                : pair.light;
                                            const isSelected =
                                                Math.abs(hue - presetHue) <= 4;
                                            return (
                                                <ExpressivePressable
                                                    key={presetHue}
                                                    variant="icon"
                                                    radiusMorph={false}
                                                    accessibilityRole="button"
                                                    accessibilityLabel={`Teinte ${presetHue} degrés`}
                                                    accessibilityState={{
                                                        selected: isSelected,
                                                    }}
                                                    onPress={() =>
                                                        setHue(presetHue)
                                                    }
                                                    style={{
                                                        width: 40,
                                                        height: 40,
                                                        borderRadius: radius.pill,
                                                        backgroundColor:
                                                            swatchColor,
                                                        alignItems: "center",
                                                        justifyContent:
                                                            "center",
                                                        borderWidth: isSelected
                                                            ? 2.5
                                                            : 0,
                                                        borderColor:
                                                            colors.text.primary,
                                                    }}
                                                >
                                                    {isSelected && (
                                                        <Check
                                                            size={iconSize.sm}
                                                            color={
                                                                colors.text
                                                                    .onBrand
                                                            }
                                                            strokeWidth={3}
                                                        />
                                                    )}
                                                </ExpressivePressable>
                                            );
                                        })}
                                    </View>
                                </View>

                                {/* Barre de teinte continue (0-359) */}
                                <View style={{ gap: spacing.sm }}>
                                    <View
                                        style={{
                                            flexDirection: "row",
                                            justifyContent: "space-between",
                                            alignItems: "center",
                                        }}
                                    >
                                        <Text
                                            preset="title.sm"
                                            emphasized
                                            uppercase
                                            color={colors.text.primary}
                                        >
                                            Teinte personnalisée
                                        </Text>
                                        <Text
                                            preset="body.sm"
                                            color={colors.text.secondary}
                                        >
                                            {hue}°
                                        </Text>
                                    </View>
                                    <HueSlider
                                        hue={hue}
                                        thumbColor={previewColor}
                                        onChangeHue={setHue}
                                    />
                                </View>

                                <ExpressivePressable
                                    variant="button"
                                    disabled={!hasChanged}
                                    onPress={handleValidate}
                                    accessibilityRole="button"
                                    accessibilityState={{ disabled: !hasChanged }}
                                    style={{
                                        minHeight: touchTarget.min,
                                        borderRadius: radius.input,
                                        backgroundColor: hasChanged
                                            ? colors.brand.primary
                                            : withAlpha(
                                                  colors.text.primary,
                                                  tint.stateLayer
                                              ),
                                        alignItems: "center",
                                        justifyContent: "center",
                                    }}
                                >
                                    <Text
                                        preset="label.lg"
                                        emphasized
                                        color={
                                            hasChanged
                                                ? colors.text.onBrand
                                                : colors.text.secondary
                                        }
                                    >
                                        Valider
                                    </Text>
                                </ExpressivePressable>
                            </View>
                        )}

                        <ExpressivePressable
                            variant="button"
                            onPress={handleResetAll}
                            accessibilityRole="button"
                            style={{
                                flexDirection: "row",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: spacing.sm,
                                minHeight: touchTarget.min,
                                borderRadius: radius.input,
                                backgroundColor: withAlpha(
                                    colors.text.primary,
                                    tint.stateLayer
                                ),
                            }}
                        >
                            <RotateCcw
                                size={iconSize.sm}
                                color={colors.text.secondary}
                            />
                            <Text
                                preset="label.lg"
                                color={colors.text.secondary}
                            >
                                Réinitialiser toutes les couleurs
                            </Text>
                        </ExpressivePressable>
                    </>
                )}
            </View>
        </SettingSectionLayout>
    );
}

const THUMB_SIZE = 28;
const THUMB_RADIUS = THUMB_SIZE / 2;

function HueSlider({ hue, thumbColor, onChangeHue }) {
    const { colors } = useTheme();
    const widthRef = useRef(1);

    const computeHue = useCallback((x) => {
        const trackWidth = Math.max(1, widthRef.current - THUMB_SIZE);
        const clamped = Math.max(0, Math.min(x - THUMB_RADIUS, trackWidth));
        return Math.round((clamped / trackWidth) * 359);
    }, []);

    const panResponder = useMemo(
        () =>
            PanResponder.create({
                onStartShouldSetPanResponder: () => true,
                onMoveShouldSetPanResponder: () => true,
                onPanResponderGrant: (evt) => {
                    onChangeHue(computeHue(evt.nativeEvent.locationX));
                },
                onPanResponderMove: (evt) => {
                    onChangeHue(computeHue(evt.nativeEvent.locationX));
                },
            }),
        [computeHue, onChangeHue]
    );

    const [sliderWidth, setSliderWidth] = useState(0);
    const trackWidth = Math.max(0, sliderWidth - THUMB_SIZE);
    const thumbLeft = (hue / 359) * trackWidth;

    return (
        <View
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel="Curseur de teinte"
            accessibilityValue={{ min: 0, max: 359, now: hue, text: `${hue} degrés` }}
            onLayout={(e) => {
                const w = Math.max(1, e.nativeEvent.layout.width);
                widthRef.current = w;
                setSliderWidth(w);
            }}
            {...panResponder.panHandlers}
            style={{
                width: "92%",
                alignSelf: "center",
                height: 36,
                justifyContent: "center",
            }}
        >
            <LinearGradient
                pointerEvents="none"
                colors={HUE_GRADIENT_COLORS}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={{
                    height: 16,
                    marginHorizontal: THUMB_RADIUS,
                    borderRadius: radius.pill,
                }}
            />
            <View
                pointerEvents="none"
                style={{
                    position: "absolute",
                    left: thumbLeft,
                    width: THUMB_SIZE,
                    height: THUMB_SIZE,
                    borderRadius: THUMB_RADIUS,
                    backgroundColor: thumbColor,
                    borderWidth: 3,
                    borderColor: colors.text.onBrand,
                }}
            />
        </View>
    );
}
