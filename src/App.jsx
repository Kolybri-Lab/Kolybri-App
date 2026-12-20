import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import RootProviders from "./provider";
import AuthNavigator from "./router/AuthNavigator";

import { fonts } from "assets/fonts/fonts";
import { Appearance } from "react-native";
import { useThemeStore } from "./hooks/useThemeStore";
import {
    initNetworkListeners,
    teardownNetworkListeners,
} from "./services/networkListener";
import { useNotificationLifecycle } from "./services/notifications/useNotificationLifecycle";
import WhatsNewModal from "./components/modal/WhatsNewModal";
import { useWhatsNew } from "./hooks/useWhatsNew";
import { UpdateNotifier } from "./updates/components/UpdateNotifer";

SplashScreen.preventAutoHideAsync();

function WhatsNewHost() {
    const { item, dismiss } = useWhatsNew();
    return <WhatsNewModal item={item} dismiss={dismiss} />;
}

export default function App() {
    const [fontLoaded] = useFonts(fonts);
    const setSystemTheme = useThemeStore((s) => s.setSystemTheme);

    useNotificationLifecycle();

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
        if (__DEV__) {
            const { setupDevMenu } = require("./mock/guest/setupDevMenu");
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
            <WhatsNewHost />
            <AuthNavigator />
        </RootProviders>
    );
}
