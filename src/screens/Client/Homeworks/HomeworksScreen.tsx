import { routesNames } from "@/router/config/routesNames";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import HomeworkDetails from "./HomeworkDetails";
import HomeworksContent from "./HomeworksContent";

const NativeStack = createNativeStackNavigator();

export default function HomeworksScreen() {
    const {
        client: {
            homeworks: { content, details },
        },
    } = routesNames;

    return (
        <NativeStack.Navigator
            initialRouteName={content}
            screenOptions={{
                headerShown: false,
                animation: "fade",
            }}
        >
            <NativeStack.Screen name={content} component={HomeworksContent} />
            <NativeStack.Screen name={details} component={HomeworkDetails} />
        </NativeStack.Navigator>
    );
}
