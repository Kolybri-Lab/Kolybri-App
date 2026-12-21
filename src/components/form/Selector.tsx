import { MorphingText, Text } from "@/components/core";
import { useTheme } from "@/hooks/useThemeStore";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import dayjs from "dayjs";
import { ChevronDown } from "lucide-react-native";
import { type ComponentRef, type ReactElement, memo, useCallback, useRef, useState } from "react";
import {
    type DimensionValue, Dimensions, Modal, Pressable, ScrollView,
    type StyleProp, StyleSheet, View, type ViewStyle,
} from "react-native";
import Animated, {
    type AnimatedStyle, interpolate, useAnimatedStyle,
    useSharedValue, withSpring, withTiming,
} from "react-native-reanimated";

export type SelectorType = "dateselector" | "dropdown" | "research";
export type SelectorOptionObject = { id?: string | number; value?: string | number; name?: string; label?: string };
export type SelectorOption = SelectorOptionObject | string | number;
export type DateInput = string | Date | { date: string; fullDate?: string };

interface BaseSelectorProps {
    text?: string;
    placeholder?: string;
    disabled?: boolean;
    fontSize?: number;
    style?: StyleProp<ViewStyle>;
}

interface DateSelectorProps extends BaseSelectorProps {
    type?: "dateselector";
    date?: DateInput;
    onSelect?: (isoDate: string) => void;
}

interface DropdownSelectorProps<T extends SelectorOption = SelectorOption> extends BaseSelectorProps {
    type: "dropdown";
    options: readonly T[];
    value?: T | string | number | null;
    selectedValue?: T | string | number | null;
    minWidth?: DimensionValue;
    selectorPosition?: "left" | "right" | "center";
    position?: "left" | "right";
    onSelect?: (option: T) => void;
}

interface ResearchSelectorProps extends BaseSelectorProps {
    type: "research";
    onPress?: () => void;
}

export type SelectorProps<T extends SelectorOption = SelectorOption> =
    | DateSelectorProps
    | DropdownSelectorProps<T>
    | ResearchSelectorProps;

interface AnchorLayout {
    x: number;
    y: number;
    width: number;
    height: number;
}

const DROPDOWN_GAP = 8;
const DROPDOWN_MAX_HEIGHT = 240;
const DROPDOWN_RADIUS = 14;
const SCREEN_MARGIN = 12;

const getItemId = (item: SelectorOption | null | undefined): string | number | undefined =>
    item == null ? undefined : typeof item === "object" ? (item.id ?? item.value) : item;

const getItemName = (item: SelectorOption | null | undefined): string =>
    item == null ? "" : typeof item === "object" ? (item.name ?? item.label ?? "") : String(item);

function parsePickerDate(date?: DateInput): Date {
    if (!date) return new Date();
    if (date instanceof Date) return date;
    return dayjs(typeof date === "string" ? date : date.date).toDate();
}

function getDisplayedText<T extends SelectorOption>(props: SelectorProps<T>, placeholder: string): string {
    if (props.text !== undefined) return props.text;
    if (props.type === "dropdown") {
        const active = props.value !== undefined ? props.value : props.selectedValue;
        const activeId = getItemId(active);
        const match = activeId !== undefined ? props.options.find((opt) => getItemId(opt) === activeId) : undefined;
        return getItemName(match ?? active) || placeholder;
    }
    if (props.type === "dateselector" || props.type === undefined) {
        const { date } = props;
        if (typeof date === "string") return date;
        if (date && !(date instanceof Date)) return date.fullDate ?? date.date;
    }
    return placeholder;
}

function getDropdownLayout(anchor: AnchorLayout, isRight: boolean, minWidth?: DimensionValue) {
    const { width: winW, height: winH } = Dimensions.get("window");
    const spaceBelow = winH - (anchor.y + anchor.height + DROPDOWN_GAP) - SCREEN_MARGIN;
    const spaceAbove = anchor.y - DROPDOWN_GAP - SCREEN_MARGIN;
    const openUpward = spaceBelow < 160 && spaceAbove > spaceBelow;
    return {
        maxHeight: Math.max(120, Math.min(DROPDOWN_MAX_HEIGHT, openUpward ? spaceAbove : spaceBelow)),
        style: {
            position: "absolute" as const,
            ...(openUpward
                ? { bottom: winH - anchor.y + DROPDOWN_GAP }
                : { top: anchor.y + anchor.height + DROPDOWN_GAP }),
            ...(isRight
                ? { right: Math.max(SCREEN_MARGIN, winW - (anchor.x + anchor.width)) }
                : { left: Math.max(SCREEN_MARGIN, anchor.x) }),
            minWidth: typeof minWidth === "number" ? minWidth : anchor.width,
            maxWidth: winW - SCREEN_MARGIN * 2,
        },
    };
}

function DropdownOptionRow<T extends SelectorOption>({
    option, isSelected, onSelect,
}: {
    option: T; isSelected: boolean; onSelect: (option: T) => void;
}) {
    const { colors } = useTheme();
    return (
        <Pressable
            onPress={() => onSelect(option)}
            style={({ pressed }) => [
                styles.optionRow,
                { backgroundColor: isSelected ? colors.surface.raised : pressed ? colors.surface.muted : "transparent" },
            ]}
        >
            <Text
                preset="control.md"
                oneLine
                weight={isSelected ? "semibold" : "medium"}
                color={isSelected ? colors.brand.primary : colors.text.primary}
            >
                {getItemName(option)}
            </Text>
            <View style={[styles.activeDot, { backgroundColor: colors.brand.primary, opacity: isSelected ? 0.7 : 0 }]} />
        </Pressable>
    );
}

function DropdownMenu<T extends SelectorOption>({
    anchor, options, activeId, isRight, minWidth, animatedStyle, onClose, onSelect,
}: {
    anchor: AnchorLayout;
    options: readonly T[];
    activeId: string | number | undefined;
    isRight: boolean;
    minWidth?: DimensionValue;
    animatedStyle: AnimatedStyle<ViewStyle>;
    onClose: () => void;
    onSelect: (option: T) => void;
}) {
    const { colors, isDark } = useTheme();
    const layout = getDropdownLayout(anchor, isRight, minWidth);
    return (
        <Modal visible transparent statusBarTranslucent animationType="none" onRequestClose={onClose}>
            <View style={styles.modalRoot}>
                <Pressable onPress={onClose} style={StyleSheet.absoluteFill} />
                <Animated.View style={[layout.style, animatedStyle]}>
                    <View
                        style={[
                            styles.card,
                            {
                                backgroundColor: colors.surface.default,
                                borderColor: colors.border.subtle,
                                boxShadow: [{
                                    offsetX: 0, offsetY: 4, blurRadius: 14, spreadDistance: 0,
                                    color: `hsla(0, 0%, 0%, ${isDark ? 0.35 : 0.16})`,
                                }],
                            },
                        ]}
                    >
                        <View style={styles.clip}>
                            <ScrollView
                                nestedScrollEnabled
                                showsVerticalScrollIndicator={false}
                                keyboardShouldPersistTaps="handled"
                                style={{ maxHeight: layout.maxHeight }}
                            >
                                {options.map((option, index) => {
                                    const optId = getItemId(option) ?? index;
                                    return (
                                        <DropdownOptionRow
                                            key={`opt-${optId}-${index}`}
                                            option={option}
                                            isSelected={activeId === optId}
                                            onSelect={onSelect}
                                        />
                                    );
                                })}
                            </ScrollView>
                        </View>
                    </View>
                </Animated.View>
            </View>
        </Modal>
    );
}

function Selector<T extends SelectorOption = SelectorOption>(props: SelectorProps<T>) {
    const { type = "dateselector", placeholder = "Sélectionner...", disabled = false, fontSize = 20, style } = props;
    const { colors } = useTheme();
    const [isDeployed, setIsDeployed] = useState(false);
    const [anchorLayout, setAnchorLayout] = useState<AnchorLayout | null>(null);
    const triggerRef = useRef<ComponentRef<typeof View>>(null);

    const transitionProgress = useSharedValue(0);
    const opacityProgress = useSharedValue(0);
    const pressScale = useSharedValue(1);

    const closeDropdown = useCallback(() => {
        setIsDeployed(false);
        transitionProgress.value = withSpring(0, { damping: 47, stiffness: 600 });
        opacityProgress.value = withTiming(0, { duration: 150 });
    }, [transitionProgress, opacityProgress]);

    const openDropdown = useCallback(() => {
        const show = () => {
            setIsDeployed(true);
            transitionProgress.value = withSpring(1, { damping: 47, stiffness: 600 });
            opacityProgress.value = withTiming(1, { duration: 180 });
        };
        if (triggerRef.current) {
            triggerRef.current.measureInWindow((x, y, width, height) => {
                setAnchorLayout({ x, y, width, height });
                show();
            });
        } else {
            show();
        }
    }, [transitionProgress, opacityProgress]);

    const handlePress = useCallback(() => {
        if (disabled) return;
        if (type === "dateselector") {
            const isDate = props.type === "dateselector" || props.type === undefined;
            DateTimePickerAndroid.open({
                value: parsePickerDate(isDate ? props.date : undefined),
                mode: "date",
                onValueChange: (_, selected) => {
                    if (selected && isDate) props.onSelect?.(dayjs(selected).format("YYYY-MM-DD"));
                },
            });
        } else if (type === "dropdown") {
            isDeployed ? closeDropdown() : openDropdown();
        } else if (props.type === "research") {
            props.onPress?.();
        }
    }, [disabled, type, isDeployed, closeDropdown, openDropdown, props]);

    const handleSelectOption = useCallback((item: T) => {
        closeDropdown();
        if (props.type === "dropdown") props.onSelect?.(item);
    }, [closeDropdown, props]);

    const chevronStyle = useAnimatedStyle(() => ({
        transform: [{ rotate: `${interpolate(transitionProgress.value, [0, 1], [0, 180])}deg` }],
    }));
    const dropDownStyle = useAnimatedStyle(() => ({
        opacity: opacityProgress.value,
        transform: [
            { translateY: interpolate(transitionProgress.value, [0, 1], [-6, 0]) },
            { scale: interpolate(transitionProgress.value, [0, 1], [0.96, 1]) },
        ],
    }));
    const buttonStyle = useAnimatedStyle(() => ({ transform: [{ scale: pressScale.value }] }));

    const dropdownProps = props.type === "dropdown" ? props : null;
    const activeId = dropdownProps
        ? getItemId(dropdownProps.value !== undefined ? dropdownProps.value : dropdownProps.selectedValue)
        : undefined;
    const isRight = dropdownProps !== null && (dropdownProps.selectorPosition === "right" || dropdownProps.position === "right");

    return (
        <View style={[styles.container, style]}>
            <View ref={triggerRef} collapsable={false} style={styles.shrinkable}>
                <Animated.View style={[buttonStyle, styles.shrinkable]}>
                    <Pressable
                        onPress={handlePress}
                        disabled={disabled}
                        onPressIn={() => { pressScale.value = withSpring(0.94, { damping: 10, stiffness: 140, mass: 0.7 }); }}
                        onPressOut={() => { pressScale.value = withSpring(1, { damping: 12, stiffness: 170, mass: 1.1 }); }}
                        style={({ pressed }) => [
                            styles.trigger,
                            {
                                backgroundColor: colors.surface.default,
                                borderRadius: type === "dropdown" ? DROPDOWN_RADIUS : 50,
                                opacity: pressed ? 0.7 : 1,
                            },
                        ]}
                    >
                        <MorphingText preset="control.lg" size={fontSize} duration={250} translateDistance={4} value={getDisplayedText(props, placeholder)} />
                        {type === "dropdown" && (
                            <Animated.View style={chevronStyle}>
                                <ChevronDown size={18} color={colors.text.primary} />
                            </Animated.View>
                        )}
                    </Pressable>
                </Animated.View>
            </View>

            {dropdownProps && isDeployed && anchorLayout && dropdownProps.options.length > 0 && (
                <DropdownMenu
                    anchor={anchorLayout}
                    options={dropdownProps.options}
                    activeId={activeId}
                    isRight={isRight}
                    minWidth={dropdownProps.minWidth}
                    animatedStyle={dropDownStyle}
                    onClose={closeDropdown}
                    onSelect={handleSelectOption}
                />
            )}
        </View>
    );
}

export default memo(Selector) as <T extends SelectorOption = SelectorOption>(props: SelectorProps<T>) => ReactElement;

const styles = StyleSheet.create({
    container: { gap: 4, flexShrink: 1, minWidth: 0 },
    shrinkable: { flexShrink: 1, minWidth: 0 },
    trigger: { paddingHorizontal: 20, paddingVertical: 7, minHeight: 40, flexShrink: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 8 },
    modalRoot: { flex: 1 },
    card: { borderRadius: DROPDOWN_RADIUS, borderWidth: 1 },
    clip: { borderRadius: DROPDOWN_RADIUS - 1, overflow: "hidden" },
    optionRow: { paddingHorizontal: 16, paddingVertical: 10, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
    activeDot: { width: 6, aspectRatio: 1, borderRadius: 50 },
});
