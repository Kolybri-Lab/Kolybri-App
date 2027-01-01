const fs = require("fs");
const path = require("path");
const { withAndroidManifest, withDangerousMod } = require("expo/config-plugins");

const DATA_EXTRACTION_RULES_XML = `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
    <cloud-backup>
        <exclude domain="root" path="." />
        <exclude domain="file" path="." />
        <exclude domain="database" path="." />
        <exclude domain="sharedpref" path="." />
        <exclude domain="external" path="." />
    </cloud-backup>
    <device-transfer>
        <exclude domain="root" path="." />
        <exclude domain="file" path="." />
        <exclude domain="database" path="." />
        <exclude domain="sharedpref" path="." />
        <exclude domain="external" path="." />
    </device-transfer>
</data-extraction-rules>
`;

const NETWORK_SECURITY_CONFIG_XML = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
    <base-config cleartextTrafficPermitted="false">
        <trust-anchors>
            <certificates src="system" />
        </trust-anchors>
    </base-config>
</network-security-config>
`;

module.exports = function withAllowBackupFalse(config) {
    config = withAndroidManifest(config, (config) => {
        const application = config.modResults.manifest.application?.[0];
        if (application?.$) {
            application.$["android:allowBackup"] = "false";
            application.$["android:fullBackupContent"] = "false";
            application.$["android:dataExtractionRules"] =
                "@xml/data_extraction_rules";
            application.$["android:usesCleartextTraffic"] = "false";
            application.$["android:networkSecurityConfig"] =
                "@xml/network_security_config";
        }
        return config;
    });

    config = withDangerousMod(config, [
        "android",
        async (config) => {
            const xmlDir = path.join(
                config.modRequest.platformProjectRoot,
                "app",
                "src",
                "main",
                "res",
                "xml"
            );
            fs.mkdirSync(xmlDir, { recursive: true });
            fs.writeFileSync(
                path.join(xmlDir, "data_extraction_rules.xml"),
                DATA_EXTRACTION_RULES_XML,
                "utf8"
            );
            fs.writeFileSync(
                path.join(xmlDir, "network_security_config.xml"),
                NETWORK_SECURITY_CONFIG_XML,
                "utf8"
            );
            return config;
        },
    ]);

    return config;
};
