import { Directory } from "expo-file-system";
import { Alert } from "react-native";
import { DocumentActionResult } from "../../types/types";

export const downloadCustomData = async (
    data: unknown,
    fileName: string
): Promise<DocumentActionResult | undefined> => {
    try {
        if (
            !data ||
            (Array.isArray(data) && data.length === 0) ||
            (typeof data === "object" && Object.keys(data).length === 0)
        ) {
            Alert.alert("Aucune donnée", "Il n'y a rien à exporter pour le moment.");
            return { sucess: false, message: "Aucune donnée à exporter" };
        }

        const jsonString = JSON.stringify(data, null, 2);
        const fullFileName = fileName.endsWith(".json")
            ? fileName
            : `${fileName}.json`;

        const directory = await Directory.pickDirectoryAsync(
            "content://com.android.externalstorage.documents/tree/primary%3ADownload"
        );

        const destFile = directory.createFile(fullFileName, "application/json");
        await destFile.write(jsonString, { encoding: "utf8" });

        return { sucess: true, message: "" };
    } catch (error) {
        console.error("Erreur lors de l'export :", error);
        Alert.alert("Erreur", "Impossible d'exporter les données.");
        return { sucess: false, message: error };
    }
};
