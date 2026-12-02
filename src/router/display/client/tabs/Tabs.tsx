import AppStatusBadge from "@/components/feedback/AppStatusBadge";
import mapScreens from "@/router/helpers/mapScreens";
import {
    type BottomTabBarProps,
    createBottomTabNavigator,
} from "@react-navigation/bottom-tabs";
import type { ComponentType } from "react";
import { View } from "react-native";
import { FeatureGate, NavigationBottomBar } from "../../../../components";
import { routesNames } from "../../../config/routesNames";
import tabClientScreens from "./indexClientTabs";

const Tab = createBottomTabNavigator();
const NavigationBottomBarView =
    NavigationBottomBar as ComponentType<BottomTabBarProps>;

const renderTabBar = (props: BottomTabBarProps) => (
    <View>
        <FeatureGate when={(s) => s.display.showStatusBadge}>
            <AppStatusBadge />
        </FeatureGate>
        <NavigationBottomBarView {...props} />
    </View>
);

export default function Tabs() {
    const screens = mapScreens({
        navMethod: Tab,
        screenArray: tabClientScreens,
    });

    return (
        <Tab.Navigator
            tabBar={renderTabBar}
            initialRouteName={routesNames.client.home}
            backBehavior="initialRoute"
            screenOptions={{
                headerShown: false,
                animation: "fade",
                lazy: false,
                tabBarStyle: { backgroundColor: "transparent" },
            }}
        >
            {screens}
        </Tab.Navigator>
    );
}

