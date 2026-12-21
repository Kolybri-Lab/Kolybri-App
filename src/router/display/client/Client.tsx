import { useWhatsNewStore } from "@/hooks/useWhatsNew";
import mapScreens from "@/router/helpers/mapScreens";
import {
    createNativeStackNavigator,
    type NativeStackNavigationOptions,
} from "@react-navigation/native-stack";
import { useEffect } from "react";
import appNavigatorOrganisation from "./indexClient";

const Stack = createNativeStackNavigator();
const STACK_SCREEN_OPTIONS: NativeStackNavigationOptions = {
    headerShown: false,
    animation: "fade",
};

export default function Client() {
    const setClientActive = useWhatsNewStore((s) => s.setClientActive);
    const screens = mapScreens({
        navMethod: Stack,
        screenArray: appNavigatorOrganisation,
    });

    useEffect(() => {
        setClientActive(true);
        return () => setClientActive(false);
    }, [setClientActive]);

    return (
        <Stack.Navigator screenOptions={STACK_SCREEN_OPTIONS}>
            {screens}
        </Stack.Navigator>
    );
}
