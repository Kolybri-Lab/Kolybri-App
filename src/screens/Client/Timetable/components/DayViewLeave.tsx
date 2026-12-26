import {
    KolybriFreeLottie,
    type AnimatedLottieHandle,
} from "@/components/lottie";
import { ExpressivePressable } from "@/components/ui";
import { useResponsive } from "@/themes/responsive";
import { spacing } from "@/themes/tokens";
import { memo, useEffect, useRef } from "react";
import { View } from "react-native";
import { useTimetablePagerStore } from "./timetablePagerStore";

interface DayViewLeaveProps {
    pageIndex?: number;
    isActive?: boolean;
    shouldAnimate?: boolean;
}

function DayViewLeaveComponent({
    pageIndex,
    isActive: propIsActive,
    shouldAnimate: propShouldAnimate,
}: DayViewLeaveProps) {
    const isStoreActive = useTimetablePagerStore(
        (s) => pageIndex !== undefined && s.animatingIndex === pageIndex
    );
    const isOriginLeave = useTimetablePagerStore((s) => s.isOriginLeave);

    const isActive =
        pageIndex !== undefined ? isStoreActive : (propIsActive ?? false);
    const shouldAnimate =
        pageIndex !== undefined ? !isOriginLeave : (propShouldAnimate ?? true);

    const animRef = useRef<AnimatedLottieHandle>(null);
    const hasStartedRef = useRef(false);
    const { ms } = useResponsive();
    const mascotSize = ms(280);

    useEffect(() => {
        if (!isActive) {
            hasStartedRef.current = false;
            return;
        }

        if (isActive && shouldAnimate && !hasStartedRef.current) {
            hasStartedRef.current = true;
            animRef.current?.reset();
            animRef.current?.play(6, 60);
        }
    }, [isActive, shouldAnimate]);

    const handlePress = () => {
        animRef.current?.play(10, 60);
    };

    return (
        <View
            style={{
                flex: 1,
                alignItems: "center",
                justifyContent: "center",
                paddingHorizontal: spacing.mdLg,
                paddingBottom: spacing.xl,
            }}
        >
            <ExpressivePressable
                variant="icon"
                disableRipple
                radiusMorph={false}
                accessibilityRole="button"
                accessibilityLabel="Mascotte Kolybri"
                onPress={handlePress}
                style={{
                    alignItems: "center",
                    justifyContent: "center",
                    width: "100%",
                }}
            >
                <KolybriFreeLottie
                    ref={animRef}
                    loop={false}
                    progress={
                        !shouldAnimate && !hasStartedRef.current ? 1 : undefined
                    }
                    speed={1.35}
                    style={{
                        width: mascotSize,
                        height: mascotSize,
                    }}
                />
            </ExpressivePressable>
            <View style={{ height: "20%" }} />
        </View>
    );
}

export const DayViewLeave = memo(DayViewLeaveComponent);

