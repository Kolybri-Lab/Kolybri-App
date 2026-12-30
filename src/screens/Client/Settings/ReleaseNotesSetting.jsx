import { LoadingSpinner, Text } from "@/components";
import { compareVersions } from "@/hooks/useWhatsNew";
import { useTheme } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import { radius, spacing } from "@/themes/tokens";
import { useQuery } from "@tanstack/react-query";
import { View } from "react-native";
import packageJson from "../../../../package.json";
import SettingSectionLayout from "./components/SettingSectionLayout";

const OFFICIAL_CHANGELOG_URL =
    "https://kolybri-lab.github.io/kolybri-announcements/changelog.json";

const formatDate = (isoString) => {
    if (!isoString) return "";
    try {
        const date = new Date(isoString);
        if (isNaN(date.getTime())) return isoString;
        return new Intl.DateTimeFormat("fr-FR", {
            day: "numeric",
            month: "long",
            year: "numeric",
        }).format(date);
    } catch {
        return isoString;
    }
};

const getVersionStyle = (version, index, colors) => {
    const trimmed = (version || "").trim();
    const isMajor = /^\d+\.0\.0$/.test(trimmed);

    // Latest release or major version (x.0.0)
    if (index === 0 || isMajor) {
        return {
            color: colors.brand.primary,
            textColor: colors.text.onBrand,
        };
    }

    // Minor version (x.x.0)
    const isMinor = /^\d+\.\d+\.0$/.test(trimmed);
    if (isMinor) {
        return {
            color: colors.brand.vivid,
            textColor: colors.text.onBrand,
        };
    }

    // Patch version (x.x.y)
    return {
        color: colors.brand.soft,
        textColor: colors.text.primary,
    };
};

// Intentional fixed semantic badge colors for release note categories
const getBadgeStyle = (type, colors) => {
    switch (type) {
        case "new":
            return {
                label: "Nouveau",
                bg: "rgba(16, 185, 129, 0.12)",
                text: "#10B981",
            };
        case "improved":
            return {
                label: "Amélioration",
                bg: "rgba(59, 130, 246, 0.12)",
                text: "#3B82F6",
            };
        case "fix":
            return {
                label: "Correctif",
                bg: "rgba(245, 158, 11, 0.12)",
                text: "#F59E0B",
            };
        default:
            return {
                label: type || "Autre",
                bg: colors.surface.muted,
                text: colors.text.secondary,
            };
    }
};

export default function ReleaseNotesScreen({ route }) {
    const label = route?.params?.label || "Notes de version";
    const { colors } = useTheme();

    const {
        data: releases,
        isLoading,
        isError,
    } = useQuery({
        queryKey: ["app-changelog", packageJson.version],
        queryFn: async () => {
            const res = await fetch(`${OFFICIAL_CHANGELOG_URL}?t=${Date.now()}`, {
                headers: {
                    "Cache-Control": "no-cache",
                    Pragma: "no-cache",
                },
            });
            if (!res.ok) throw new Error("Erreur de chargement du changelog");
            const text = await res.text();
            if (!text || !text.trim()) return [];
            const json = JSON.parse(text);
            const allReleases = Array.isArray(json) ? json : (json.changelog ?? []);
            return allReleases.filter(
                (release) =>
                    release?.version &&
                    compareVersions(release.version, packageJson.version) <= 0
            );
        },
        staleTime: 1000 * 60 * 5,
    });

    return (
        <SettingSectionLayout
            label={label}
            subtitle="Historique des mises à jour et nouveautés"
        >
            <View style={{ paddingBottom: spacing.xl, paddingTop: spacing.xs }}>
                {isLoading && (
                    <View
                        style={{
                            paddingVertical: spacing.xxl,
                            alignItems: "center",
                        }}
                    >
                        <LoadingSpinner size={32} />
                    </View>
                )}

                {isError && (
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
                            Impossible de charger les notes de version pour le
                            moment.
                        </Text>
                    </View>
                )}

                {!isLoading && !isError && (!releases || releases.length === 0) && (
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
                            Aucune note de version disponible.
                        </Text>
                    </View>
                )}

                {releases &&
                    releases.map((release, index) => {
                        const isLatest = index === 0;
                        const isLast = index === releases.length - 1;
                        const isPatch =
                            release.version && !release.version.endsWith(".0");
                        const showTitle = !isPatch && Boolean(release.title);
                        const versionStyle = getVersionStyle(
                            release.version,
                            index,
                            colors
                        );

                        return (
                            <View
                                key={release.version || index}
                                style={{
                                    flexDirection: "row",
                                    position: "relative",
                                }}
                            >
                                {/* Timeline axis */}
                                <View
                                    style={{
                                        width: 22,
                                        alignItems: "center",
                                        marginRight: spacing.sm,
                                    }}
                                >
                                    {!isLast && (
                                        <View
                                            style={{
                                                position: "absolute",
                                                top: spacing.md,
                                                bottom: -spacing.md,
                                                width: 2,
                                                backgroundColor: withAlpha(
                                                    colors.text.primary,
                                                    0.08
                                                ),
                                                borderRadius: radius.pill,
                                            }}
                                        />
                                    )}

                                    <View
                                        style={{
                                            width: isLatest ? 14 : 10,
                                            height: isLatest ? 14 : 10,
                                            borderRadius: radius.pill,
                                            backgroundColor: versionStyle.color,
                                            marginTop: spacing.md,
                                            alignItems: "center",
                                            justifyContent: "center",
                                        }}
                                    >
                                        {isLatest && (
                                            <View
                                                style={{
                                                    width: 6,
                                                    height: 6,
                                                    borderRadius: radius.pill,
                                                    backgroundColor:
                                                        colors.text.onBrand,
                                                }}
                                            />
                                        )}
                                    </View>
                                </View>

                                {/* Release card */}
                                <View
                                    style={{
                                        flex: 1,
                                        backgroundColor: colors.surface.default,
                                        borderRadius: radius.card,
                                        padding: spacing.md,
                                        marginBottom: spacing.md,
                                        gap: spacing.sm,
                                    }}
                                >
                                    <View
                                        style={{
                                            flexDirection: "row",
                                            justifyContent: "space-between",
                                            alignItems: "center",
                                        }}
                                    >
                                        <View
                                            style={{
                                                backgroundColor: versionStyle.color,
                                                paddingVertical: spacing.xxs,
                                                paddingHorizontal: spacing.sm,
                                                borderRadius: radius.pill,
                                            }}
                                        >
                                            <Text
                                                preset="label.sm"
                                                emphasized
                                                color={versionStyle.textColor}
                                            >
                                                v{release.version}
                                            </Text>
                                        </View>

                                        {release.date && (
                                            <Text
                                                preset="body.sm"
                                                color={colors.text.secondary}
                                            >
                                                {formatDate(release.date)}
                                            </Text>
                                        )}
                                    </View>

                                    {showTitle && (
                                        <Text
                                            preset="title.md"
                                            emphasized
                                            style={{ marginTop: spacing.xxs }}
                                        >
                                            {release.title}
                                        </Text>
                                    )}

                                    {release.changes &&
                                        release.changes.length > 0 && (
                                            <View
                                                style={{
                                                    gap: spacing.sm,
                                                    marginTop: spacing.xxs,
                                                }}
                                            >
                                                {release.changes.map(
                                                    (change, cIdx) => {
                                                        const badge = getBadgeStyle(
                                                            change.type,
                                                            colors
                                                        );
                                                        return (
                                                            <View
                                                                key={cIdx}
                                                                style={{
                                                                    flexDirection:
                                                                        "row",
                                                                    alignItems:
                                                                        "flex-start",
                                                                    gap: spacing.sm,
                                                                }}
                                                            >
                                                                <View
                                                                    style={{
                                                                        backgroundColor:
                                                                            badge.bg,
                                                                        paddingVertical:
                                                                            spacing.xxs,
                                                                        paddingHorizontal:
                                                                            spacing.xs +
                                                                            spacing.xxs,
                                                                        borderRadius:
                                                                            radius.sm,
                                                                        marginTop:
                                                                            spacing.xxs,
                                                                    }}
                                                                >
                                                                    <Text
                                                                        preset="label.sm"
                                                                        emphasized
                                                                        color={
                                                                            badge.text
                                                                        }
                                                                    >
                                                                        {badge.label}
                                                                    </Text>
                                                                </View>

                                                                <Text
                                                                    preset="body.sm"
                                                                    color={
                                                                        colors.text
                                                                            .secondary
                                                                    }
                                                                    style={{
                                                                        flex: 1,
                                                                    }}
                                                                >
                                                                    {change.text}
                                                                </Text>
                                                            </View>
                                                        );
                                                    }
                                                )}
                                            </View>
                                        )}
                                </View>
                            </View>
                        );
                    })}
            </View>
        </SettingSectionLayout>
    );
}
