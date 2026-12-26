import LoginScreen from "@/screens/Auth/Login/LoginScreen";
import PrivacyPolicyScreen from "@/screens/Auth/PrivacyPolicyScreen";
import { routesNames } from "../../config/routesNames";
import createScreen from "@/router/helpers/createScreen.jsx";

const {
    auth: { login, privacyPolicy },
} = routesNames;

const authScreens = [
    createScreen(login, LoginScreen),
    createScreen(privacyPolicy, PrivacyPolicyScreen),
];

export default authScreens;

