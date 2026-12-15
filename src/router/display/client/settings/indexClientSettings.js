import { SharePopup } from "@/components";
import createScreen from "@/router/helpers/createScreen";
import ContributorsScreen from "@/screens/Client/Settings/about/Contributors";
import PlusScreen from "@/screens/Client/Settings/about/Plus";
import AboutScreen from "@/screens/Client/Settings/AboutSetting";
import AccountScreen from "@/screens/Client/Settings/AccountSetting";
import CustomizationScreen from "@/screens/Client/Settings/CustomizationSetting";
import DataAndConfidentialityScreen from "@/screens/Client/Settings/DataAndConfidentialitySetting";
import FeedbackScreen from "@/screens/Client/Settings/FeedbackSetting";
import NotificationsScreen from "@/screens/Client/Settings/NotificationsSetting";
import PreferencesScreen from "@/screens/Client/Settings/PreferencesSetting";
import ReleaseInfosScreen from "@/screens/Client/Settings/ReleaseNotesSetting";
import SettingsScreen from "@/screens/Client/Settings/SettingsScreen";
import { routesNames } from "../../../config/routesNames";

const {
    settings: {
        home,
        account_settings: { account, data_and_confidentiality },
        app_settings: { preferences, customization, notifications },
        about_settings: {
            release_notes,
            about,
            contributors,
            plus,
            feedback,
            share,
        },
    },
} = routesNames;

const settingsClientScreen = [
    createScreen(home, SettingsScreen),
    createScreen(account, AccountScreen),
    createScreen(data_and_confidentiality, DataAndConfidentialityScreen),
    createScreen(preferences, PreferencesScreen),
    createScreen(customization, CustomizationScreen),
    createScreen(notifications, NotificationsScreen),
    createScreen(release_notes, ReleaseInfosScreen),
    createScreen(feedback, FeedbackScreen),
    createScreen(about, AboutScreen),
    createScreen(contributors, ContributorsScreen),
    createScreen(plus, PlusScreen),
    createScreen(share, SharePopup, {
        presentation: "transparentModal",
        animation: "fade",
    }),
];

export default settingsClientScreen;

