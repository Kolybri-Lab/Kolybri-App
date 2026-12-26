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
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";

const TIER1_MASCOTS = [
    KolybriInclineTier1_1Lottie,
    KolybriInclineTier1_2Lottie,
    KolybriInclineTier1_3Lottie,
] as const;

// All 4 incline Lottie compositions are 180 frames at 60 fps (3.00 s).
// Frame 0 and frame 180 are identical across every Tier 1 and Tier 2 clip.
const START_FRAME = 0;
const END_FRAME = 180;
const COMPOSITION_MS = 3000;
const TIER1_IDLE_SPEED = 0.35;
const TIER1_FINISH_SPEED = 2;
const TIER2_SPEED = 1.1;

// Generous watchdogs strictly longer than a full clip so they never cut off
// a real animation — they only rescue a dropped Android onAnimationFinish event.
const TIER1_FINISH_WATCHDOG_MS =
    Math.ceil(COMPOSITION_MS / TIER1_FINISH_SPEED) + 900;
const TIER2_WATCHDOG_MS = Math.ceil(COMPOSITION_MS / TIER2_SPEED) + 900;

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

    const phaseRef = useRef<MascotPhase>("idle");
    const wantTier2Ref = useRef(false);
    const tier1Ref = useRef<AnimatedLottieHandle>(null);
    const tier2Ref = useRef<AnimatedLottieHandle>(null);
    const isFirstFocusRef = useRef(true);
    const tier2StartedAtRef = useRef(0);
    const tier1StartedAtRef = useRef(Date.now());
    const watchdogRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    phaseRef.current = phase;

    const isTier2 = phase === "tier2";
    const isFinishingTier1 = phase === "finishing_tier1";

    const clearWatchdog = useCallback(() => {
        if (watchdogRef.current) {
            clearTimeout(watchdogRef.current);
            watchdogRef.current = null;
        }
    }, []);

    const startTier1FromStart = useCallback(() => {
        tier1StartedAtRef.current = Date.now();
        tier1Ref.current?.play(START_FRAME, END_FRAME);
    }, []);

    const enterIdle = useCallback(() => {
        clearWatchdog();
        wantTier2Ref.current = false;
        tier2Ref.current?.pause();
        phaseRef.current = "idle";
        setPhase("idle");
        startTier1FromStart();
    }, [clearWatchdog, startTier1FromStart]);

    const enterTier2 = useCallback(() => {
        clearWatchdog();
        wantTier2Ref.current = false;
        tier1Ref.current?.pause();
        tier2StartedAtRef.current = Date.now();
        phaseRef.current = "tier2";
        setPhase("tier2");
        tier2Ref.current?.play(START_FRAME, END_FRAME);
        watchdogRef.current = setTimeout(() => {
            if (phaseRef.current === "tier2") enterIdle();
        }, TIER2_WATCHDOG_MS);
    }, [clearWatchdog, enterIdle]);

    useEffect(() => {
        return () => clearWatchdog();
    }, [clearWatchdog]);

    useFocusEffect(
        useCallback(() => {
            if (isFirstFocusRef.current) {
                isFirstFocusRef.current = false;
                return;
            }
            clearWatchdog();
            wantTier2Ref.current = false;
            phaseRef.current = "idle";
            setPhase("idle");
            setTier1Index(pickTier1Index());
            tier1StartedAtRef.current = Date.now();
        }, [clearWatchdog])
    );

    const handlePress = useCallback(() => {
        if (phaseRef.current === "idle") {
            clearWatchdog();
            wantTier2Ref.current = true;
            phaseRef.current = "finishing_tier1";
            setPhase("finishing_tier1");
            watchdogRef.current = setTimeout(() => {
                if (phaseRef.current === "finishing_tier1") enterTier2();
            }, TIER1_FINISH_WATCHDOG_MS);
            return;
        }
        if (phaseRef.current === "tier2") {
            // Replay Tier 2 from start on tap while already in Tier 2
            enterTier2();
        }
    }, [clearWatchdog, enterTier2]);

    const handleTier1Finish = useCallback(
        (isCancelled: boolean) => {
            if (isCancelled) return;
            // Ignore spurious finishes right after start
            if (Date.now() - tier1StartedAtRef.current < 150) return;
            if (phaseRef.current === "tier2") return;

            if (wantTier2Ref.current || phaseRef.current === "finishing_tier1") {
                enterTier2();
                return;
            }
            startTier1FromStart();
        },
        [enterTier2, startTier1FromStart]
    );

    const handleTier2Finish = useCallback(
        (isCancelled: boolean) => {
            if (isCancelled || phaseRef.current !== "tier2") return;
            if (Date.now() - tier2StartedAtRef.current < 500) return;
            enterIdle();
        },
        [enterIdle]
    );

    const Tier1Mascot = TIER1_MASCOTS[tier1Index];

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
            <View
                pointerEvents="none"
                style={{ width: size, height: size, position: "relative" }}
            >
                <Tier1Mascot
                    key={`tier1-${tier1Index}`}
                    ref={tier1Ref}
                    autoPlay
                    loop={false}
                    speed={
                        isFinishingTier1 ? TIER1_FINISH_SPEED : TIER1_IDLE_SPEED
                    }
                    onAnimationFinish={handleTier1Finish}
                    style={[
                        StyleSheet.absoluteFill,
                        { opacity: isTier2 ? 0 : 1 },
                    ]}
                />
                <KolybriInclineTier2_1Lottie
                    ref={tier2Ref}
                    autoPlay={false}
                    loop={false}
                    speed={TIER2_SPEED}
                    onAnimationFinish={handleTier2Finish}
                    style={[
                        StyleSheet.absoluteFill,
                        { opacity: isTier2 ? 1 : 0 },
                    ]}
                />
            </View>
        </ExpressivePressable>
    );
}
