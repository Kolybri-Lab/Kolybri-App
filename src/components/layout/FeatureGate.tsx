// components/FeatureGate.tsx
import { useSettingsStore } from "@/hooks/useSettingsStore";
import type { ReactNode } from "react";

type SettingsState = ReturnType<typeof useSettingsStore.getState>;

interface FeatureGateProps {
    when: (settings: SettingsState) => boolean;
    children: ReactNode;
    fallback?: ReactNode;
}

export default function FeatureGate({
    when,
    children,
    fallback = null,
}: FeatureGateProps) {
    const enabled = useSettingsStore(when);
    return enabled ? <>{children}</> : <>{fallback}</>;
}

