import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import RootProviders from "./provider";
import AuthNavigator from "./router/AuthNavigator";

import { fonts } from "assets/fonts/fonts";
import { Appearance, AppState } from "react-native";
import { useAuthStore } from "./hooks/useAuthStore";
import { useNotificationStore } from "./hooks/useNotificationStore";
import { useThemeStore } from "./hooks/useThemeStore";
import { setupDevMenu } from "./mock/guest/setupDevMenu";
import { queryClient } from "./provider/QueryProvider";
import {
    initNetworkListeners,
    teardownNetworkListeners,
} from "./services/networkListener";
import { syncBackgroundTaskRegistration } from "./services/notifications/backgroundNotificationTask";
import { initNotificationListeners } from "./services/notifications/notificationService";
import { flushDirtyDomainsToQueryClient } from "./services/notifications/queryNotificationBridge";
import { UpdateNotifier } from "./updates/components/UpdateNotifer";

SplashScreen.preventAutoHideAsync();

export default function App() {
    const [fontLoaded] = useFonts(fonts);
    const setSystemTheme = useThemeStore((s) => s.setSystemTheme);
    const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
    const notificationsEnabled = useNotificationStore((s) => s.enabled);
    const notificationInterval = useNotificationStore((s) => s.intervalMinutes);

    useEffect(() => {
        const sub = Appearance.addChangeListener(({ colorScheme }) => {
            setSystemTheme(colorScheme ?? "dark");
        });
        return () => sub.remove();
    }, [setSystemTheme]);

    useEffect(() => {
        initNetworkListeners();
        return () => teardownNetworkListeners();
    }, []);

    useEffect(() => {
        return initNotificationListeners();
    }, []);

    useEffect(() => {
        syncBackgroundTaskRegistration(isAuthenticated);
    }, [isAuthenticated, notificationsEnabled, notificationInterval]);

    useEffect(() => {
        flushDirtyDomainsToQueryClient(queryClient);
        const sub = AppState.addEventListener("change", (nextState) => {
            if (nextState === "active") {
                flushDirtyDomainsToQueryClient(queryClient);
            }
        });
        return () => sub.remove();
    }, []);

    useEffect(() => {
        if (__DEV__) {
            setupDevMenu();
        }
    }, []);

    useEffect(() => {
        if (fontLoaded) {
            SplashScreen.hideAsync();
        }
    }, [fontLoaded]);
    // const setFollowSystem = useThemeStore((state) => state.setFollowSystem);
    // setFollowSystem(true);
    if (!fontLoaded) return null;

    return (
        <RootProviders>
            <UpdateNotifier />
            <AuthNavigator />
        </RootProviders>
    );
}
