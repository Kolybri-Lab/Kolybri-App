import WhatsNewModal from "@/components/modal/WhatsNewModal";
import { useWhatsNew } from "@/hooks/useWhatsNew";
import mapScreens from "@/router/helpers/mapScreens";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import type { ComponentType } from "react";
import appNavigatorOrganisation from "./indexClient";

const Stack = createNativeStackNavigator();
const WhatsNewModalView = WhatsNewModal as ComponentType<any>;

export default function Client() {
    const screens = mapScreens({
        navMethod: Stack,
        screenArray: appNavigatorOrganisation,
    });

    const { item: whatsNewItem, dismiss: dismissWhatsNew } = useWhatsNew();

    return (
        <>
            <Stack.Navigator
                screenOptions={{ headerShown: false, animation: "fade" }}
            >
                {screens}
            </Stack.Navigator>

            <WhatsNewModalView item={whatsNewItem} dismiss={dismissWhatsNew} />
        </>
    );
}
