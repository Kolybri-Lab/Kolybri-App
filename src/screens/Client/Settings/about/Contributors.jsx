import { Section, Text } from "@/components";
import { Link } from "@/components/svg";
import { useTheme } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import { iconSize, radius, spacing } from "@/themes/tokens";
import { logger } from "@/utils/logger";
import { openUrl } from "@/utils/url";
import { fetch } from "expo/fetch";
import { memo, useEffect, useState } from "react";
import { ActivityIndicator, Image, View } from "react-native";
import SettingSectionLayout from "../components/SettingSectionLayout";

export default function ContributorsScreen({ route }) {
    const label = route?.params?.label || "Contributeurs";
    const { colors } = useTheme();

    const [contributors, setContributors] = useState(null);
    const [error, setError] = useState(null);

    useEffect(() => {
        const url =
            "https://api.github.com/repos/Kolybri-Lab/EcoleDirectePlus-Mobile/contributors?per_page=100";
        logger.log(`[FETCH] GET ${url}`);
        fetch(url)
            .then((res) => {
                if (!res.ok) throw new Error("Erreur GitHub API");
                return res.json();
            })
            .then(setContributors)
            .catch((e) => setError(e.message));
    }, []);

    return (
        <SettingSectionLayout label={label}>
            {error ? (
                <View
                    style={{
                        padding: spacing.mdLg,
                        borderRadius: radius.card,
                        backgroundColor: colors.surface.default,
                        alignItems: "center",
                    }}
                >
                    <Text
                        preset="body.md"
                        color={colors.text.secondary}
                        align="center"
                    >
                        {error}
                    </Text>
                </View>
            ) : !contributors ? (
                <View style={{ paddingVertical: spacing.xxl, alignItems: "center" }}>
                    <ActivityIndicator color={colors.brand.primary} />
                </View>
            ) : (
                <View style={{ gap: spacing.tileGap, paddingBottom: spacing.xl }}>
                    {contributors.map((item, index) => (
                        <Contributor
                            key={item.id}
                            item={item}
                            index={index}
                            totalLength={contributors.length}
                        />
                    ))}
                </View>
            )}
        </SettingSectionLayout>
    );
}

const Contributor = memo(({ item, index, totalLength }) => {
    const { login, avatar_url, contributions, html_url } = item;
    const { colors } = useTheme();
    return (
        <Section
            height={64}
            icon={
                <Image
                    source={{ uri: avatar_url }}
                    style={{ width: 32, height: 32, borderRadius: radius.pill }}
                />
            }
            label={login}
            subtitle={`${contributions} contributions`}
            totalLength={totalLength}
            index={index}
            onPress={() => openUrl(html_url)}
        >
            <Link size={iconSize.md} fill={withAlpha(colors.text.primary, 0.3)} />
        </Section>
    );
});
