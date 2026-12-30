import { ExpressivePressable } from "@/components/ui";
import { useHaptic } from "@/hooks/useHaptics";
import { useTheme } from "@/hooks/useThemeStore";
import { iconSize, motion, radius, spacing, touchTarget } from "@/themes/tokens";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { type ComponentType, memo, useCallback, useEffect, useRef } from "react";
import { type LayoutChangeEvent, View } from "react-native";
import Animated, {
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withSpring,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { MorphingText } from "../core";

const MorphingTextView = MorphingText as ComponentType<any>;

const ROUTES_NAMES: Record<string, string> = {
    client_grades: "Notes",
    client_homeworks: "Tâches",
    client_home: "Accueil",
    client_timetable: "Cours",
    client_messaging: "Messages",
};
const BAR_WIDTH = 36;
const SPRING_CONFIG = {
    damping: 18,
    stiffness: 150,
    mass: 1,
    overshootClamping: false,
};

type TabLayout = { x: number; width: number };

const NavigationBottomBar = ({
    state,
    descriptors,
    navigation,
}: BottomTabBarProps) => {
    const tabLayouts = useRef<Record<number, TabLayout>>({});
    const hasMeasuredActive = useRef(false);
    const indicatorX = useSharedValue(0);
    const haptics = useHaptic("medium");
    const reducedMotion = useReducedMotion();
    const { components } = useTheme();
    const animatedIndicatorStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: indicatorX.value }],
    }));

    const moveIndicatorTo = useCallback(
        (index: number, animated = true) => {
            const layout = tabLayouts.current[index];
            if (!layout) return;
            const centeredX = layout.x + layout.width / 2 - BAR_WIDTH / 2;

            if (animated && !reducedMotion) {
                indicatorX.value = withSpring(centeredX, SPRING_CONFIG);
            } else {
                indicatorX.value = centeredX;
            }
        },
        [indicatorX, reducedMotion]
    );

    const onTabLayout = useCallback(
        (index: number, event: LayoutChangeEvent) => {
            const { x, width } = event.nativeEvent.layout;
            tabLayouts.current[index] = { x, width };

            if (index === state.index && !hasMeasuredActive.current) {
                hasMeasuredActive.current = true;
                moveIndicatorTo(index, false);
            }
        },
        [state.index, moveIndicatorTo]
    );

    const handleTabPress = useCallback(
        (routeKey: string, routeName: string, isFocused: boolean) => {
            haptics();
            const event = navigation.emit({
                type: "tabPress",
                target: routeKey,
                canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
                navigation.navigate(routeName);
            }
        },
        [navigation, haptics]
    );

    useEffect(() => {
        moveIndicatorTo(state.index, true);
    }, [state.index, moveIndicatorTo]);

    return (
        <SafeAreaView
            edges={["bottom"]}
            style={{ backgroundColor: components.tabBar.background }}
        >
            <View
                style={{
                    width: "100%",
                    height: 3,
                    backgroundColor: components.tabBar.border,
                }}
            />
            <Animated.View
                style={[
                    {
                        position: "absolute",
                        width: BAR_WIDTH,
                        height: 3,
                        borderRadius: radius.pill,
                        backgroundColor: components.tabBar.active,
                    },
                    animatedIndicatorStyle,
                ]}
            />
            <View style={{ flexDirection: "row" }}>
                <View style={{ flex: 0.25 }} />
                {state.routes.map((route, index) => {
                    const { options } = descriptors[route.key] as {
                        options: Record<string, any>;
                    };
                    if (!options.inNavbar) return null;
                    const isFocused = state.index === index;
                    const IconComponent = options.icon;

                    return (
                        <TabButton
                            key={route.key}
                            index={index}
                            route={route}
                            options={options}
                            isFocused={isFocused}
                            onPress={handleTabPress}
                            onLayout={onTabLayout}
                            IconComponent={IconComponent}
                        />
                    );
                })}
                <View style={{ flex: 0.25 }} />
            </View>
        </SafeAreaView>
    );
};

interface TabButtonProps {
    index: number;
    route: BottomTabBarProps["state"]["routes"][number];
    options: Record<string, any>;
    isFocused: boolean;
    onPress: (routeKey: string, routeName: string, isFocused: boolean) => void;
    onLayout: (index: number, event: LayoutChangeEvent) => void;
    IconComponent: ComponentType<{
        width: number;
        height: number;
        color: string;
    }>;
}

const TabButton = memo(
    ({
        index,
        route,
        options,
        isFocused,
        onPress,
        onLayout,
        IconComponent,
    }: TabButtonProps) => {
        const BASE_ICON_SIZE = iconSize.lg;
        const FOCUSED_SCALE = 1;
        const UNFOCUSED_SCALE = 1.25;

        const { components } = useTheme();
        const reducedMotion = useReducedMotion();

        const iconScale = useSharedValue(
            isFocused ? FOCUSED_SCALE : UNFOCUSED_SCALE
        );

        const haptics = useHaptic("success");

        useEffect(() => {
            const target = isFocused ? FOCUSED_SCALE : UNFOCUSED_SCALE;
            iconScale.value = reducedMotion
                ? target
                : withSpring(target, motion.spring.spatialSettle);
        }, [isFocused, iconScale, reducedMotion]);

        const animatedIconStyle = useAnimatedStyle(() => ({
            transform: [{ scale: iconScale.value }],
        }));

        const handlePress = useCallback(() => {
            onPress(route.key, route.name, isFocused);
        }, [onPress, route.key, route.name, isFocused]);

        const handleLayout = useCallback(
            (e: LayoutChangeEvent) => {
                onLayout(index, e);
            },
            [onLayout, index]
        );

        return (
            <ExpressivePressable
                variant="card"
                haptic="none"
                radiusMorph={false}
                disableRipple
                accessibilityRole="tab"
                accessibilityState={isFocused ? { selected: true } : {}}
                accessibilityLabel={options.tabBarAccessibilityLabel}
                testID={options.tabBarTestID}
                onPress={handlePress}
                onLongPress={() => {
                    haptics();
                }}
                onLayout={handleLayout}
                style={{
                    flex: 1,
                    alignItems: "center",
                    borderRadius: radius.md,
                    minHeight: touchTarget.comfortable,
                }}
            >
                <View
                    style={{
                        paddingVertical: spacing.smMd,
                        paddingHorizontal: spacing.xs,
                        alignItems: "center",
                        justifyContent: "center",
                        overflow: "visible",
                    }}
                >
                    <Animated.View style={animatedIconStyle}>
                        <IconComponent
                            width={BASE_ICON_SIZE}
                            height={BASE_ICON_SIZE}
                            color={
                                isFocused
                                    ? components.tabBar.active
                                    : components.tabBar.inactive
                            }
                        />
                    </Animated.View>
                    <MorphingTextView
                        preset="label.md"
                        emphasized={isFocused}
                        color={components.tabBar.active}
                        adjustsFontSizeToFit
                        minimumFontScale={0.85}
                        value={isFocused ? (ROUTES_NAMES[route.name] ?? "N/A") : ""}
                    />
                </View>
            </ExpressivePressable>
        );
    }
);

export default NavigationBottomBar;
