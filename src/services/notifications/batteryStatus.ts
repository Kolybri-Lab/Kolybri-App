import * as IntentLauncher from "expo-intent-launcher";
import { requireOptionalNativeModule } from "expo";
import { Linking, Platform } from "react-native";

export interface BatteryRestrictionStatus {
    isPowerSaveMode: boolean;
    isIgnoringBatteryOptimizations: boolean;
    isBackgroundRestricted: boolean;
    isBlocked: boolean;
}

interface NativeBatteryStatusModule {
    getBatteryRestrictionStatusAsync?: () => Promise<BatteryRestrictionStatus | null>;
}

const nativeModule = requireOptionalNativeModule<NativeBatteryStatusModule>(
    "KolybriBatteryStatus"
);

/**
 * Returns Android battery saver / background restriction status for Kolybri.
 * Returns null on iOS or when the native module is not yet compiled in the binary.
 */
export async function getBatteryRestrictionStatusAsync(): Promise<BatteryRestrictionStatus | null> {
    if (
        Platform.OS !== "android" ||
        !nativeModule?.getBatteryRestrictionStatusAsync
    ) {
        return null;
    }
    try {
        return await nativeModule.getBatteryRestrictionStatusAsync();
    } catch {
        return null;
    }
}

/**
 * Opens Android's battery optimization list so the user can set Kolybri to "Unrestricted",
 * falling back to Kolybri's App Info screen if the device blocks that intent.
 */
export async function openBatteryOptimizationSettings(): Promise<void> {
    if (Platform.OS !== "android") {
        await Linking.openSettings();
        return;
    }
    try {
        await IntentLauncher.startActivityAsync(
            IntentLauncher.ActivityAction.IGNORE_BATTERY_OPTIMIZATION_SETTINGS
        );
    } catch {
        await Linking.openSettings();
    }
}
