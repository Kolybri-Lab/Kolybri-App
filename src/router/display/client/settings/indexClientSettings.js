import { SharePopup } from "@/components";
import createScreen from "@/router/helpers/createScreen";
import ContributorsScreen from "@/screens/Client/Settings/about/Contributors";
import PlusScreen from "@/screens/Client/Settings/about/Plus";
import AboutScreen from "@/screens/Client/Settings/AboutSetting";
import AccountScreen from "@/screens/Client/Settings/AccountSetting";
import AppearanceScreen from "@/screens/Client/Settings/AppearanceSetting";
import DataAndConfidentialityScreen from "@/screens/Client/Settings/DataAndConfidentialitySetting";
import DisplayScreen from "@/screens/Client/Settings/DisplaySetting";
import FeedbackScreen from "@/screens/Client/Settings/FeedbackSetting";
import InteractionsScreen from "@/screens/Client/Settings/InteractionsSetting";
import NotificationsScreen from "@/screens/Client/Settings/NotificationsSetting";
import ReleaseInfosScreen from "@/screens/Client/Settings/ReleaseNotesSetting";
import SettingsScreen from "@/screens/Client/Settings/SettingsScreen";
import { routesNames } from "../../../config/routesNames";

const {
    settings: {
        home,
        account_settings: { account, data_and_confidentiality },
        app_settings: { appearance: theme, interactions, display, notifications },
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
    createScreen(theme, AppearanceScreen),
    createScreen(interactions, InteractionsScreen),
    createScreen(display, DisplayScreen),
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

