import { Selector, Text } from "@/components";
import { getDefaultSubjectHue, useSubjectStore } from "@/hooks/useSubjectStore";
import { useTheme } from "@/hooks/useThemeStore";
import { generateSubjectColor, withAlpha } from "@/themes/color";
import { LinearGradient } from "expo-linear-gradient";
import { Check, Palette, RotateCcw } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PanResponder, Pressable, View } from "react-native";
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
            <View style={{ gap: 20, paddingBottom: 40 }}>
                {subjects.length === 0 ? (
                    <View
                        style={{
                            backgroundColor: colors.surface.default,
                            borderRadius: 18,
                            padding: 24,
                            alignItems: "center",
                            gap: 10,
                        }}
                    >
                        <Palette
                            size={26}
                            color={withAlpha(colors.text.primary, 0.5)}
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
                                gap: 8,
                                zIndex: 20,
                                alignItems: "flex-start",
                            }}
                        >
                            <Text
                                preset="label2"
                                color={withAlpha(colors.text.primary, 0.7)}
                            >
                                Matière
                            </Text>
                            <Selector
                                type="dropdown"
                                options={subjectOptions}
                                value={selectedOption}
                                minWidth={200}
                                fontSize={16}
                                onSelect={(option) => {
                                    if (option?.id) setSelectedCode(option.id);
                                }}
                            />
                        </View>

                        {selectedSubject && (
                            <View
                                style={{
                                    backgroundColor: colors.surface.default,
                                    borderRadius: 18,
                                    padding: 16,
                                    gap: 20,
                                }}
                            >
                                {/* Aperçu en direct */}
                                <View
                                    style={{
                                        flexDirection: "row",
                                        alignItems: "center",
                                        justifyContent: "space-between",
                                        gap: 12,
                                    }}
                                >
                                    <View
                                        style={{
                                            flexDirection: "row",
                                            alignItems: "center",
                                            gap: 12,
                                            flex: 1,
                                        }}
                                    >
                                        <View
                                            style={{
                                                width: 36,
                                                height: 36,
                                                borderRadius: 12,
                                                backgroundColor: previewColor,
                                            }}
                                        />
                                        <View style={{ flex: 1 }}>
                                            <Text
                                                preset="cardTitle.md"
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

                                    <Pressable
                                        onPress={handleResetCurrent}
                                        style={({ pressed }) => ({
                                            padding: 8,
                                            borderRadius: 10,
                                            backgroundColor: withAlpha(
                                                colors.text.primary,
                                                0.06
                                            ),
                                            opacity: pressed ? 0.6 : 1,
                                        })}
                                    >
                                        <RotateCcw
                                            size={16}
                                            color={colors.text.primary}
                                        />
                                    </Pressable>
                                </View>

                                {/* Palette de teintes rapides */}
                                <View style={{ gap: 10 }}>
                                    <Text
                                        preset="label2"
                                        color={withAlpha(
                                            colors.text.primary,
                                            0.7
                                        )}
                                    >
                                        Teintes rapides
                                    </Text>
                                    <View
                                        style={{
                                            flexDirection: "row",
                                            flexWrap: "wrap",
                                            gap: 10,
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
                                                <Pressable
                                                    key={presetHue}
                                                    onPress={() =>
                                                        setHue(presetHue)
                                                    }
                                                    style={{
                                                        width: 38,
                                                        height: 38,
                                                        borderRadius: 19,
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
                                                            size={16}
                                                            color={
                                                                colors.text
                                                                    .onBrand
                                                            }
                                                            strokeWidth={3}
                                                        />
                                                    )}
                                                </Pressable>
                                            );
                                        })}
                                    </View>
                                </View>

                                {/* Barre de teinte continue (0-359) */}
                                <View style={{ gap: 8 }}>
                                    <View
                                        style={{
                                            flexDirection: "row",
                                            justifyContent: "space-between",
                                            alignItems: "center",
                                        }}
                                    >
                                        <Text
                                            preset="label2"
                                            color={withAlpha(
                                                colors.text.primary,
                                                0.7
                                            )}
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

                                <Pressable
                                    disabled={!hasChanged}
                                    onPress={handleValidate}
                                    style={({ pressed }) => ({
                                        paddingVertical: 12,
                                        borderRadius: 14,
                                        backgroundColor: hasChanged
                                            ? colors.brand.primary
                                            : withAlpha(
                                                  colors.text.primary,
                                                  0.1
                                              ),
                                        alignItems: "center",
                                        justifyContent: "center",
                                        opacity: pressed ? 0.8 : 1,
                                    })}
                                >
                                    <Text
                                        preset="control.md"
                                        color={
                                            hasChanged
                                                ? colors.text.onBrand
                                                : withAlpha(
                                                      colors.text.primary,
                                                      0.4
                                                  )
                                        }
                                    >
                                        Valider
                                    </Text>
                                </Pressable>
                            </View>
                        )}

                        <Pressable
                            onPress={handleResetAll}
                            style={({ pressed }) => ({
                                flexDirection: "row",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: 8,
                                paddingVertical: 12,
                                borderRadius: 14,
                                backgroundColor: withAlpha(
                                    colors.text.primary,
                                    0.06
                                ),
                                opacity: pressed ? 0.65 : 1,
                            })}
                        >
                            <RotateCcw
                                size={15}
                                color={colors.text.secondary}
                            />
                            <Text
                                preset="control.sm"
                                color={colors.text.secondary}
                            >
                                Réinitialiser toutes les couleurs
                            </Text>
                        </Pressable>
                    </>
                )}
            </View>
        </SettingSectionLayout>
    );
}

const THUMB_SIZE = 26;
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
                    borderRadius: 99,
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
