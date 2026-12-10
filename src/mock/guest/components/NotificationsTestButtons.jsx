import { Text } from "@/components";
import {
    requestNotificationPermissions,
    sendLocalNotification,
} from "@/services/notifications/notificationService";
import React, { useState } from "react";
import { Alert, TouchableOpacity, View } from "react-native";

export default function NotificationsTestButtons() {
    const [statusMessage, setStatusMessage] = useState(null);

    const handleTestImmediateNotification = async () => {
        const granted = await requestNotificationPermissions();
        if (!granted) {
            setStatusMessage("Permission refusée par Android");
            Alert.alert(
                "Permission requise",
                "Activez les notifications pour Kolybri dans les paramètres Android pour tester."
            );
            return;
        }

        const id = await sendLocalNotification({
            title: "Test Kolybri",
            body: "Notification locale fonctionnelle ! Appuyez pour ouvrir vos notes.",
            data: {
                url: "kolybri://grades",
                domain: "grades",
            },
        });

        setStatusMessage(
            id
                ? "Notification envoyée (canal : Notifications Kolybri)"
                : "Échec de l'envoi"
        );
    };

    return (
        <View style={{ gap: 8, width: "100%" }}>
            <Text size={13} color="rgba(255, 255, 255, 0.5)">
                🔔 NOTIFICATIONS
            </Text>

            <TouchableOpacity
                onPress={handleTestImmediateNotification}
                style={{
                    padding: 10,
                    borderRadius: 8,
                    backgroundColor: "rgba(58, 146, 253, 0.2)",
                }}
            >
                <Text size={13} color="#60A5FA">
                    🔔 Tester une notification immédiate (→ Notes)
                </Text>
            </TouchableOpacity>

            {statusMessage && (
                <Text size={11} color="rgba(255, 255, 255, 0.6)">
                    {statusMessage}
                </Text>
            )}
        </View>
    );
}
