import { MorphingText, Text } from "@/components/core";
import { ExpressivePressable } from "@/components/ui";
import { useTheme } from "@/hooks/useThemeStore";
import { useResponsive } from "@/themes/responsive";
import {
    type FontWeight,
    type M3TypographyPreset,
    iconSize,
    motion,
    radius,
    spacing,
} from "@/themes/tokens";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import dayjs from "dayjs";
import ChevronDown from "lucide-react-native/icons/chevron-down";
import {
    type ComponentRef,
    type ReactElement,
    memo,
    useCallback,
    useRef,
    useState,
} from "react";
import {
    type DimensionValue,
    Dimensions,
    Modal,
    Pressable,
    ScrollView,
    type StyleProp,
    StyleSheet,
    View,
    type ViewStyle,
} from "react-native";
import Animated, {
    type AnimatedStyle,
    interpolate,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withSpring,
    withTiming,
} from "react-native-reanimated";

export type SelectorType = "dateselector" | "dropdown" | "research";
export type SelectorOptionObject = {
    id?: string | number;
    value?: string | number;
    name?: string;
    label?: string;
};
export type SelectorOption = SelectorOptionObject | string | number;
export type DateInput = string | Date | { date: string; fullDate?: string };

interface BaseSelectorProps {
    text?: string;
    placeholder?: string;
    disabled?: boolean;
    /** Optional legacy hint mapped to M3E title.sm / title.md / title.lg. */
    fontSize?: number;
    preset?: M3TypographyPreset;
    style?: StyleProp<ViewStyle>;
}

interface DateSelectorProps extends BaseSelectorProps {
    type?: "dateselector";
    date?: DateInput;
    onSelect?: (isoDate: string) => void;
}

interface DropdownSelectorProps<
    T extends SelectorOption = SelectorOption,
> extends BaseSelectorProps {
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
    DateSelectorProps | DropdownSelectorProps<T> | ResearchSelectorProps;

interface AnchorLayout {
    x: number;
    y: number;
    width: number;
    height: number;
}

const DROPDOWN_GAP = spacing.sm;
const DROPDOWN_MAX_HEIGHT = 240;
const SCREEN_MARGIN = spacing.smMd;

function resolveSelectorTypography(
    preset?: M3TypographyPreset,
    fontSize?: number
): { preset: M3TypographyPreset; weight?: FontWeight; emphasized?: boolean } {
    if (preset) return { preset };
    if (fontSize !== undefined) {
        if (fontSize <= 15) return { preset: "title.sm", weight: "medium" };
        if (fontSize <= 17) return { preset: "title.md", weight: "medium" };
    }
    return { preset: "title.md", emphasized: true };
}

const getItemId = (
    item: SelectorOption | null | undefined
): string | number | undefined =>
    item == null
        ? undefined
        : typeof item === "object"
          ? (item.id ?? item.value)
          : item;

const getItemName = (item: SelectorOption | null | undefined): string =>
    item == null
        ? ""
        : typeof item === "object"
          ? (item.name ?? item.label ?? "")
          : String(item);

function parsePickerDate(date?: DateInput): Date {
    if (!date) return new Date();
    if (date instanceof Date) return date;
    return dayjs(typeof date === "string" ? date : date.date).toDate();
}

function getDisplayedText<T extends SelectorOption>(
    props: SelectorProps<T>,
    placeholder: string
): string {
    if (props.text !== undefined) return props.text;
    if (props.type === "dropdown") {
        const active = props.value !== undefined ? props.value : props.selectedValue;
        const activeId = getItemId(active);
        const match =
            activeId !== undefined
                ? props.options.find((opt) => getItemId(opt) === activeId)
                : undefined;
        return getItemName(match ?? active) || placeholder;
    }
    if (props.type === "dateselector" || props.type === undefined) {
        const { date } = props;
        if (typeof date === "string") return date;
        if (date && !(date instanceof Date)) return date.fullDate ?? date.date;
    }
    return placeholder;
}

function getDropdownLayout(
    anchor: AnchorLayout,
    isRight: boolean,
    minWidth?: DimensionValue
) {
    const { width: winW, height: winH } = Dimensions.get("window");
    const spaceBelow =
        winH - (anchor.y + anchor.height + DROPDOWN_GAP) - SCREEN_MARGIN;
    const spaceAbove = anchor.y - DROPDOWN_GAP - SCREEN_MARGIN;
    const openUpward = spaceBelow < 160 && spaceAbove > spaceBelow;
    return {
        maxHeight: Math.max(
            120,
            Math.min(DROPDOWN_MAX_HEIGHT, openUpward ? spaceAbove : spaceBelow)
        ),
        style: {
            position: "absolute" as const,
            ...(openUpward
                ? { bottom: winH - anchor.y + DROPDOWN_GAP }
                : { top: anchor.y + anchor.height + DROPDOWN_GAP }),
            ...(isRight
                ? {
                      right: Math.max(
                          SCREEN_MARGIN,
                          winW - (anchor.x + anchor.width)
                      ),
                  }
                : { left: Math.max(SCREEN_MARGIN, anchor.x) }),
            minWidth: typeof minWidth === "number" ? minWidth : anchor.width,
            maxWidth: winW - SCREEN_MARGIN * 2,
        },
    };
}

function DropdownOptionRow<T extends SelectorOption>({
    option,
    isSelected,
    onSelect,
}: {
    option: T;
    isSelected: boolean;
    onSelect: (option: T) => void;
}) {
    const { colors } = useTheme();
    return (
        <ExpressivePressable
            variant="card"
            haptic="selection"
            radiusMorph={false}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            onPress={() => onSelect(option)}
            style={[
                styles.optionRow,
                {
                    backgroundColor: isSelected
                        ? colors.surface.raised
                        : "transparent",
                },
            ]}
        >
            <Text
                preset="body.lg"
                oneLine
                emphasized={isSelected}
                color={isSelected ? colors.brand.primary : colors.text.primary}
            >
                {getItemName(option)}
            </Text>
            <View
                style={[
                    styles.activeDot,
                    {
                        backgroundColor: colors.brand.primary,
                        opacity: isSelected ? 0.7 : 0,
                    },
                ]}
            />
        </ExpressivePressable>
    );
}

function DropdownMenu<T extends SelectorOption>({
    anchor,
    options,
    activeId,
    isRight,
    minWidth,
    animatedStyle,
    onClose,
    onSelect,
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
        <Modal
            visible
            transparent
            statusBarTranslucent
            animationType="none"
            onRequestClose={onClose}
        >
            <View style={styles.modalRoot}>
                <Pressable onPress={onClose} style={StyleSheet.absoluteFill} />
                <Animated.View style={[layout.style, animatedStyle]}>
                    <View
                        style={[
                            styles.card,
                            {
                                backgroundColor: colors.surface.default,
                                borderColor: colors.border.subtle,
                                boxShadow: [
                                    {
                                        offsetX: 0,
                                        offsetY: 4,
                                        blurRadius: 14,
                                        spreadDistance: 0,
                                        color: `hsla(0, 0%, 0%, ${isDark ? 0.35 : 0.16})`,
                                    },
                                ],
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

function Selector<T extends SelectorOption = SelectorOption>(
    props: SelectorProps<T>
) {
    const {
        type = "dateselector",
        placeholder = "Sélectionner...",
        disabled = false,
        fontSize,
        preset,
        style,
    } = props;
    const { colors } = useTheme();
    const { headerBtnSize } = useResponsive();
    const reducedMotion = useReducedMotion();
    const [isDeployed, setIsDeployed] = useState(false);
    const [anchorLayout, setAnchorLayout] = useState<AnchorLayout | null>(null);
    const triggerRef = useRef<ComponentRef<typeof View>>(null);

    const transitionProgress = useSharedValue(0);
    const chevronProgress = useSharedValue(0);
    const opacityProgress = useSharedValue(0);

    const closeDropdown = useCallback(() => {
        setIsDeployed(false);
        if (reducedMotion) {
            transitionProgress.value = 0;
            chevronProgress.value = 0;
            opacityProgress.value = 0;
            return;
        }
        chevronProgress.value = withSpring(0, motion.spring.spatialFast);
        transitionProgress.value = withSpring(0, motion.spring.spatial);
        opacityProgress.value = withTiming(0, { duration: 80 });
    }, [transitionProgress, chevronProgress, opacityProgress, reducedMotion]);

    const openDropdown = useCallback(() => {
        const show = () => {
            setIsDeployed(true);
            if (reducedMotion) {
                transitionProgress.value = 1;
                chevronProgress.value = 1;
                opacityProgress.value = 1;
                return;
            }
            chevronProgress.value = withSpring(1, motion.spring.spatialFast);
            transitionProgress.value = withSpring(1, motion.spring.spatial);
            opacityProgress.value = withTiming(1, { duration: 90 });
        };
        if (triggerRef.current) {
            triggerRef.current.measureInWindow((x, y, width, height) => {
                setAnchorLayout({ x, y, width, height });
                show();
            });
        } else {
            show();
        }
    }, [transitionProgress, chevronProgress, opacityProgress, reducedMotion]);

    const handlePress = useCallback(() => {
        if (disabled) return;
        if (type === "dateselector") {
            const isDate = props.type === "dateselector" || props.type === undefined;
            DateTimePickerAndroid.open({
                value: parsePickerDate(isDate ? props.date : undefined),
                mode: "date",
                onValueChange: (_, selected) => {
                    if (selected && isDate)
                        props.onSelect?.(dayjs(selected).format("YYYY-MM-DD"));
                },
            });
        } else if (type === "dropdown") {
            if (isDeployed) closeDropdown();
            else openDropdown();
        } else if (props.type === "research") {
            props.onPress?.();
        }
    }, [disabled, type, isDeployed, closeDropdown, openDropdown, props]);

    const handleSelectOption = useCallback(
        (item: T) => {
            closeDropdown();
            if (props.type === "dropdown") props.onSelect?.(item);
        },
        [closeDropdown, props]
    );

    const chevronStyle = useAnimatedStyle(() => ({
        transform: [
            { rotate: `${interpolate(chevronProgress.value, [0, 1], [0, 180])}deg` },
        ],
    }));
    const dropDownStyle = useAnimatedStyle(() => ({
        opacity: opacityProgress.value,
        transform: [
            { translateY: interpolate(transitionProgress.value, [0, 1], [-6, 0]) },
            { scale: interpolate(transitionProgress.value, [0, 1], [0.96, 1]) },
        ],
    }));

    const dropdownProps = props.type === "dropdown" ? props : null;
    const activeId = dropdownProps
        ? getItemId(
              dropdownProps.value !== undefined
                  ? dropdownProps.value
                  : dropdownProps.selectedValue
          )
        : undefined;
    const isRight =
        dropdownProps !== null &&
        (dropdownProps.selectorPosition === "right" ||
            dropdownProps.position === "right");
    const triggerTypography = resolveSelectorTypography(preset, fontSize);

    return (
        <View style={[styles.container, style]}>
            <View ref={triggerRef} collapsable={false} style={styles.shrinkable}>
                <ExpressivePressable
                    variant="chip"
                    radiusMorph={[headerBtnSize / 2, radius.input]}
                    hitSlop={spacing.xxs}
                    onPress={handlePress}
                    disabled={disabled}
                    accessibilityRole="button"
                    accessibilityState={
                        type === "dropdown"
                            ? { expanded: isDeployed, disabled }
                            : { disabled }
                    }
                    style={[
                        styles.trigger,
                        {
                            backgroundColor: colors.surface.default,
                            minHeight: headerBtnSize,
                        },
                    ]}
                >
                    <MorphingText
                        preset={triggerTypography.preset}
                        weight={triggerTypography.weight}
                        emphasized={triggerTypography.emphasized}
                        duration={motion.duration.normal}
                        translateDistance={spacing.xs}
                        value={getDisplayedText(props, placeholder)}
                    />
                    {type === "dropdown" && (
                        <Animated.View style={chevronStyle}>
                            <ChevronDown
                                size={iconSize.md}
                                color={colors.text.primary}
                            />
                        </Animated.View>
                    )}
                </ExpressivePressable>
            </View>

            {dropdownProps &&
                isDeployed &&
                anchorLayout &&
                dropdownProps.options.length > 0 && (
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

export default memo(Selector) as <T extends SelectorOption = SelectorOption>(
    props: SelectorProps<T>
) => ReactElement;

const styles = StyleSheet.create({
    container: { gap: spacing.xs, flexShrink: 1, minWidth: 0 },
    shrinkable: { flexShrink: 1, minWidth: 0 },
    trigger: {
        paddingHorizontal: spacing.mdLg,
        paddingVertical: spacing.xs,
        borderRadius: radius.pill,
        flexShrink: 1,
        minWidth: 0,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
    },
    modalRoot: { flex: 1 },
    card: { borderRadius: radius.md, borderWidth: 1 },
    clip: { borderRadius: radius.md - 1, overflow: "hidden" },
    optionRow: {
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.smMd,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: spacing.smMd,
    },
    activeDot: { width: 6, aspectRatio: 1, borderRadius: radius.pill },
});
