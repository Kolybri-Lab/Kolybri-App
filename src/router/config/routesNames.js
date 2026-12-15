import Constants from "expo-constants";

const currentScheme = Constants.expoConfig?.scheme || "kolybri";

export const routesNames = {
    auth: {
        login: "auth_login",
        privacyPolicy: "auth_privacy_policy",
        settings: "auth_varaible_settings",
    },
    client: {
        grades: {
            group: "client_grades",
            content: "client_grades_content",
            details: "client_grades_details",
        },
        homeworks: {
            group: "client_homeworks",
            content: "client_homeworks_content",
            details: "client_homeworks_details",
        },
        home: "client_home",
        timetable: {
            group: "client_timetable",
            content: "client_timetable_content",
            course_details: "client_timetable_course_details",
        },

        messaging: {
            group: "client_messaging",
            content: "client_messaging_content",
            details: "client_messaging_details",
        },
    },
    settings: {
        home: "client_settings_home",
        account_settings: {
            account: "account_setting",
            data_and_confidentiality: "data_and_confidentiality_setting",
        },
        app_settings: {
            preferences: "preferences_setting",
            customization: "customization_setting",
            notifications: "notifications_setting",
        },
        about_settings: {
            release_notes: "releaes_notes_setting",
            feedback: "feedback_setting",
            about: "about_setting",
            contributors: "contributors",
            plus: "plus",
            share: "share_setting",
        },
    },
    navigators: {
        settings: "navigators_variable_settings",
        tabs: "navigators_root",
    },
};

export const linking = {
    prefixes: [
        `${currentScheme}://`,
        "kolybri://",
        "kolybri-dev://",
        "kolybri-preview://",
    ],
    config: {
        screens: {
            [routesNames.navigators.tabs]: {
                screens: {
                    [routesNames.client.home]: "home",
                    [routesNames.client.grades.group]: {
                        screens: {
                            [routesNames.client.grades.content]: "grades",
                        },
                    },
                    [routesNames.client.homeworks.group]: {
                        screens: {
                            [routesNames.client.homeworks.content]: "homeworks",
                        },
                    },
                    [routesNames.client.timetable.group]: {
                        screens: {
                            [routesNames.client.timetable.content]: "timetable",
                        },
                    },
                    [routesNames.client.messaging.group]: {
                        screens: {
                            [routesNames.client.messaging.content]: "messaging",
                        },
                    },
                },
            },
            [routesNames.navigators.settings]: {
                screens: {
                    [routesNames.settings.home]: "settings",
                    [routesNames.settings.about_settings.release_notes]:
                        "settings/release-notes",
                    [routesNames.settings.app_settings.preferences]:
                        "settings/preferences",
                    [routesNames.settings.app_settings.customization]:
                        "settings/customization",
                    [routesNames.settings.app_settings.notifications]:
                        "settings/notifications",
                    [routesNames.settings.about_settings.about]: "settings/about",
                    [routesNames.settings.about_settings.contributors]:
                        "settings/contributors",
                    [routesNames.settings.about_settings.plus]: "settings/plus",
                    [routesNames.settings.about_settings.share]: "settings/share",
                    [routesNames.settings.about_settings.feedback]:
                        "settings/feedback",
                    [routesNames.settings.account_settings.account]:
                        "settings/account",
                    [routesNames.settings.account_settings.data_and_confidentiality]:
                        "settings/data-and-confidentiality",
                },
            },
        },
    },
};

