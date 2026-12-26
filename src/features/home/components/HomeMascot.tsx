import {
    KolybriInclineTier1_1Lottie,
    KolybriInclineTier1_2Lottie,
    KolybriInclineTier1_3Lottie,
    KolybriInclineTier2_1Lottie,
    type AnimatedLottieHandle,
} from "@/components/lottie";
import { ExpressivePressable } from "@/components/ui";
import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useEffect, useRef, useState } from "react";
import { type StyleProp, type ViewStyle } from "react-native";

const TIER1_MASCOTS = [
    KolybriInclineTier1_1Lottie,
    KolybriInclineTier1_2Lottie,
    KolybriInclineTier1_3Lottie,
] as const;

function pickTier1Index(): number {
    return Math.floor(Math.random() * TIER1_MASCOTS.length);
}

interface HomeMascotProps {
    size?: number;
    style?: StyleProp<ViewStyle>;
}

type MascotPhase = "idle" | "finishing_tier1" | "tier2";

export default function HomeMascot({ size = 300, style }: HomeMascotProps) {
    const [tier1Index, setTier1Index] = useState<number>(pickTier1Index);
    const [phase, setPhase] = useState<MascotPhase>("idle");
    const animRef = useRef<AnimatedLottieHandle>(null);
    const isFirstFocusRef = useRef(true);
    const tier2StartedAtRef = useRef(0);

    const isTier2 = phase === "tier2";
    const isFinishingTier1 = phase === "finishing_tier1";

    useEffect(() => {
        if (phase === "tier2") {
            tier2StartedAtRef.current = Date.now();
            animRef.current?.play();
        } else if (phase === "idle") {
            animRef.current?.play();
        }
    }, [tier1Index, phase]);

    useFocusEffect(
        useCallback(() => {
            if (isFirstFocusRef.current) {
                isFirstFocusRef.current = false;
                return;
            }
            setPhase("idle");
            setTier1Index(pickTier1Index());
        }, [])
    );

    const handlePress = useCallback(() => {
        if (phase === "idle") {
            setPhase("finishing_tier1");
            return;
        }
        if (phase === "tier2") {
            tier2StartedAtRef.current = Date.now();
            animRef.current?.reset();
            animRef.current?.play();
        }
    }, [phase]);

    const handleAnimationFinish = useCallback(
        (isCancelled: boolean) => {
            if (isCancelled) return;
            if (phase === "finishing_tier1") {
                tier2StartedAtRef.current = Date.now();
                setPhase("tier2");
                return;
            }
            if (phase === "tier2") {
                if (Date.now() - tier2StartedAtRef.current < 500) return;
                setPhase("idle");
            }
        },
        [phase]
    );

    const MascotComponent = isTier2
        ? KolybriInclineTier2_1Lottie
        : TIER1_MASCOTS[tier1Index];

    const speed = isTier2 ? 1.1 : isFinishingTier1 ? 2 : 0.35;
    const loop = phase === "idle";

    return (
        <ExpressivePressable
            variant="icon"
            disableRipple
            radiusMorph={false}
            accessibilityRole="button"
            accessibilityLabel="Mascotte Kolybri"
            onPress={handlePress}
            style={style}
        >
            <MascotComponent
                key={isTier2 ? "tier2" : `tier1-${tier1Index}`}
                ref={animRef}
                autoPlay
                loop={loop}
                speed={speed}
                onAnimationFinish={
                    phase === "idle" ? undefined : handleAnimationFinish
                }
                style={{ width: size, height: size }}
            />
        </ExpressivePressable>
    );
}
