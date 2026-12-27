import { GoBackHeader, LinkText, ScreenStack } from "@/components";
import { Text } from "@/components/core";
import { CopyLeft } from "@/components/svg";
import { ContentFrame, ExpressivePressable } from "@/components/ui";
import { DISCORD_URL, GITHUB_URL } from "@/constants/config";
import { useTheme } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import { useResponsive } from "@/themes/responsive";
import { getTintAlpha, radius, spacing } from "@/themes/tokens";
import { logger } from "@/utils/logger";
import { fetch } from "expo/fetch";
import {
    type ComponentRef,
    type ComponentType,
    type ReactNode,
    useEffect,
    useRef,
    useState,
} from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import Animated, {
    useAnimatedScrollHandler,
    useSharedValue,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import packageJson from "../../../package.json";

const GoBackHeaderView = GoBackHeader as ComponentType<any>;
const LinkTextView = LinkText as ComponentType<any>;
const ScreenStackView = ScreenStack as ComponentType<any>;

const GITHUB_REPO = "Kolybri-Lab/Kolybri-App";
const MAIN_DEVS_LOGINS = ["as2pick", "Lucilus78"];
const LAST_UPDATED = "12 septembre 2026";

type TabKey = "privacy" | "terms" | "credits" | "license";

interface TabDef {
    key: TabKey;
    label: string;
}

const TABS: readonly TabDef[] = [
    { key: "privacy", label: "Confidentialité" },
    { key: "terms", label: "CGU" },
    { key: "credits", label: "Crédits" },
    { key: "license", label: "Licence MIT" },
];

interface SectionData {
    title: string;
    paragraphs: readonly string[];
}

const PRIVACY_SECTIONS: readonly SectionData[] = [
    {
        title: "1. Présentation",
        paragraphs: [
            "Kolybri est une application développée et maintenue par les développeurs de l'organisation Kolybri Lab.",
            "L'application permet aux élèves de consulter certaines informations scolaires associées à leur compte École Directe, notamment leurs notes, devoirs, emploi du temps et messages.",
            "Kolybri Lab ne dispose d'aucun serveur ni d'aucune infrastructure destinée à recevoir, transmettre ou stocker des données. L'application fonctionne exclusivement selon un modèle de communication directe entre l'appareil de l'utilisateur et les services École Directe : à aucun moment une donnée ne transite par une infrastructure appartenant à ou exploitée par Kolybri Lab. Il n'existe donc aucun serveur intermédiaire, aucune base de données distante et aucun point de collecte central où des données personnelles ou scolaires pourraient circuler, être interceptées, consultées ou conservées par Kolybri Lab.",
            "Cette politique explique quelles données sont utilisées par l'application, comment elles sont traitées et comment elles sont stockées, en gardant à l'esprit cette caractéristique structurelle de l'application.",
        ],
    },
    {
        title: "2. Base légale du traitement",
        paragraphs: [
            "• Le traitement des données effectué par Kolybri repose sur l'exécution du service demandé par l'utilisateur : la connexion à son compte École Directe et l'accès à ses informations scolaires ne sont possibles que si ces données sont traitées, temporairement et localement, à cette fin (article 6.1.b du RGPD).",
            "• Certains traitements liés à la sécurité de l'application (par exemple le chiffrement local des identifiants) reposent sur l'intérêt légitime de Kolybri Lab et de l'utilisateur à assurer la protection des données stockées sur l'appareil.",
            "• Aucun traitement de Kolybri ne repose sur un consentement à des fins commerciales, publicitaires ou de profilage, puisqu'aucun traitement de cette nature n'est effectué.",
        ],
    },
    {
        title: "3. Informations d'authentification",
        paragraphs: [
            "• Pour permettre la connexion au compte École Directe de l'utilisateur, Kolybri utilise les informations d'authentification saisies par l'utilisateur, notamment son nom d'utilisateur et son mot de passe.",
            "• Ces informations sont transmises aux services École Directe afin de permettre l'authentification.",
            "• Kolybri Lab ne possédant aucun serveur, ces informations ne peuvent techniquement pas y être reçues.",
            "• Afin de permettre le renouvellement de la session, Kolybri conserve localement sur l'appareil les informations nécessaires à l'authentification.",
            "• Ces informations sont chiffrées avant leur stockage et conservées à l'aide du stockage sécurisé fourni par le système Android via Expo SecureStore.",
        ],
    },
    {
        title: "4. Identifiant utilisateur et token de session",
        paragraphs: [
            "• Kolybri utilise également l'identifiant associé au compte École Directe ainsi qu'un token de session fourni par les services École Directe.",
            "• Ces informations sont utilisées pour maintenir la session et permettre la synchronisation des données scolaires.",
            "• L'identifiant et le token sont stockés localement sur l'appareil dans un stockage sécurisé et sous une forme chiffrée.",
            "• Kolybri Lab ne possédant aucun serveur, ces informations ne peuvent techniquement pas y être transmises.",
        ],
    },
    {
        title: "5. Données scolaires",
        paragraphs: [
            "• Kolybri récupère depuis les services École Directe les informations nécessaires aux fonctionnalités proposées par l'application : notes, devoirs, emploi du temps et messages de la messagerie scolaire.",
            "• Ces informations sont stockées localement sur l'appareil afin de permettre leur consultation dans l'application et, lorsque cela est prévu, leur consultation sans connexion.",
            "• Kolybri Lab ne possédant aucun serveur, ces données ne peuvent techniquement pas y être stockées.",
        ],
    },
    {
        title: "6. Messagerie",
        paragraphs: [
            "• Kolybri permet de consulter les messages disponibles dans la messagerie École Directe.",
            "• L'application ne permet pas actuellement d'envoyer des messages.",
            "• Les messages récupérés sont stockés localement sur l'appareil de l'utilisateur.",
        ],
    },
    {
        title: "7. Absence de serveur Kolybri et impossibilité structurelle de circulation des données",
        paragraphs: [
            "• Kolybri Lab ne possède, n'exploite et ne loue aucun serveur, aucune base de données ni aucune infrastructure d'hébergement destinée à recevoir, transmettre, centraliser ou stocker des données personnelles ou scolaires des utilisateurs.",
            "• Cette absence de serveur constitue une caractéristique structurelle de l'architecture : les seuls échanges ont lieu directement entre l'appareil de l'utilisateur et les services École Directe.",
            "• En conséquence, Kolybri Lab ne stocke, ne collecte, ne consulte et ne peut techniquement recevoir : noms d'utilisateur, mots de passe, tokens de session, identifiants École Directe, notes, devoirs, emplois du temps ou messages scolaires.",
            "• Aucune violation de données ne peut donc survenir du côté de l'infrastructure de Kolybri Lab.",
        ],
    },
    {
        title: "8. Services École Directe",
        paragraphs: [
            "• Kolybri communique avec les services École Directe afin d'effectuer l'authentification et de récupérer les informations scolaires nécessaires.",
            "• Les données transmises ou récupérées auprès d'École Directe peuvent être soumises aux conditions d'utilisation et à la politique de confidentialité applicables à École Directe.",
            "• Kolybri Lab n'est pas responsable des pratiques de traitement des données effectuées directement par École Directe.",
        ],
    },
    {
        title: "9. Stockage et suppression",
        paragraphs: [
            "• Les données nécessaires au fonctionnement de Kolybri sont stockées localement sur l'appareil de l'utilisateur.",
            "• La déconnexion entraîne la suppression des informations locales associées à son utilisation (authentification, token, identifiant et données scolaires locales).",
            "• La désinstallation de l'application peut également entraîner la suppression des données locales conformément au fonctionnement d'Android.",
            "• Kolybri Lab ne possédant aucun serveur, aucune copie de ces données ne peut y être conservée.",
        ],
    },
    {
        title: "10. Sécurité",
        paragraphs: [
            "• Kolybri chiffre les informations sensibles stockées localement et utilise le stockage sécurisé fourni par Android via Expo SecureStore.",
            "• Les données sont utilisées uniquement dans le cadre des fonctionnalités proposées par l'application.",
            "• Kolybri Lab ne vend, ne loue et n'utilise pas les données des utilisateurs à des fins publicitaires ou commerciales.",
        ],
    },
    {
        title: "11. Création de compte",
        paragraphs: [
            "• Kolybri ne propose pas de création de compte Kolybri.",
            "• L'utilisateur utilise son compte existant auprès d'École Directe.",
        ],
    },
    {
        title: "12. Analyse, publicité et journaux techniques",
        paragraphs: [
            "• Kolybri n'utilise actuellement aucun service publicitaire ou outil d'analyse destiné à suivre le comportement des utilisateurs à des fins commerciales ou de profilage.",
            "• L'application peut toutefois générer, via les outils techniques utilisés (notamment Expo/React Native et EAS), des journaux techniques ou rapports de plantage destinés uniquement à corriger des dysfonctionnements.",
            "• Ces journaux ne contiennent pas volontairement de données scolaires, d'identifiants École Directe ou de mots de passe.",
        ],
    },
    {
        title: "13. Droits des utilisateurs",
        paragraphs: [
            "• Conformément au RGPD, tout utilisateur dispose d'un droit d'accès, de rectification, à l'effacement, à la limitation du traitement, d'opposition et à la portabilité des données lorsqu'applicable.",
            "• Les données étant exclusivement stockées localement, l'exercice de ces droits s'effectue le plus souvent via la déconnexion ou la désinstallation de l'application.",
            "• L'utilisateur dispose également du droit d'introduire une réclamation auprès de la CNIL s'il ou elle estime que ses droits ne sont pas respectés.",
        ],
    },
    {
        title: "14. Utilisateurs mineurs",
        paragraphs: [
            "• Kolybri peut être utilisée par des élèves, y compris des utilisateurs mineurs.",
            "• L'application ne collecte pas volontairement de données supplémentaires à des fins publicitaires ou commerciales.",
            "• Les informations utilisées sont limitées à celles nécessaires aux fonctionnalités scolaires.",
            "• L'utilisation de Kolybri par un mineur suppose qu'il dispose déjà d'un compte École Directe géré par son établissement et/ou ses représentants légaux.",
        ],
    },
    {
        title: "15. Indépendance vis-à-vis d'École Directe",
        paragraphs: [
            "• Kolybri est une application indépendante, développée par Kolybri Lab.",
            "• Kolybri n'est ni éditée, ni détenue, ni approuvée, ni parrainée par École Directe ou la société qui exploite ce service.",
            "• Toute référence à École Directe a pour seul objet de décrire l'interopérabilité technique entre les deux services.",
        ],
    },
    {
        title: "16. Modifications",
        paragraphs: [
            "• Cette politique peut être mise à jour en cas d'évolution des fonctionnalités de Kolybri ou de ses pratiques de traitement des données.",
            "• La date de dernière mise à jour sera alors modifiée.",
        ],
    },
    {
        title: "18. Responsable",
        paragraphs: [
            "• L'application Kolybri est développée et maintenue par les développeurs de l'organisation Kolybri Lab.",
        ],
    },
];

const TERMS_SECTIONS: readonly SectionData[] = [
    {
        title: "1. Généralités",
        paragraphs: [
            "• Les termes « Kolybri », « le service », « nous », « notre/nos » désignent l'application Kolybri, développée par l'organisation Kolybri Lab et totalement indépendante d'École Directe. Dès lors que vous consultez ou utilisez l'application, vous reconnaissez avoir pris connaissance de ces dispositions et y adhérer pleinement.",
        ],
    },
    {
        title: "2. Description du service",
        paragraphs: [
            "• Kolybri a pour vocation d'offrir à ses utilisateurs une expérience simple et agréable pour consulter leurs informations scolaires. Kolybri Lab se réserve le droit, à sa seule appréciation et à tout moment, de faire évoluer, ajuster, suspendre ou mettre fin à tout ou partie du service.",
        ],
    },
    {
        title: "3. Usage raisonnable du service",
        paragraphs: [
            "• Chaque utilisateur reste responsable de l'usage qu'il fait du service ainsi que des actions réalisées depuis son compte. Tout comportement malveillant ou irrespectueux envers d'autres utilisateurs ou l'équipe de Kolybri Lab est proscrit.",
            "• Même si Kolybri cherche constamment à gagner en fiabilité, elle ne saurait remplacer intégralement École Directe (QCM, visioconférences, vie de classe, etc.). Il est recommandé de ne pas s'appuyer exclusivement sur Kolybri.",
        ],
    },
    {
        title: "4. Connexion au compte",
        paragraphs: [
            "• En vous identifiant sur Kolybri avec votre compte École Directe, vous autorisez l'application (uniquement sur votre appareil, en local) à accéder aux informations liées à votre compte via l'API d'École Directe. Les seules données stockées le sont par Aplim (École Directe). Vous demeurez seul responsable de l'usage fait de vos informations.",
        ],
    },
    {
        title: "5. Liens et services tiers",
        paragraphs: [
            "• Le service peut renvoyer vers des sites, services ou contenus tiers qui ne sont ni la propriété ni sous le contrôle de Kolybri. Nos présentes conditions et notre politique de confidentialité ne s'y appliquent pas. Kolybri ne pourra être tenue responsable d'un préjudice découlant de l'usage d'un service tiers.",
        ],
    },
    {
        title: "6. Fin d'utilisation",
        paragraphs: [
            "• Kolybri peut mettre un terme à votre accès au service à tout moment, pour quelque motif que ce soit. La perte d'accès à Kolybri n'implique en aucune façon la résiliation de votre accès à École Directe, les deux services étant totalement indépendants.",
        ],
    },
];

interface ContributorItem {
    id: number;
    login: string;
    html_url: string;
}

function useContributors(repo: string) {
    const [contributors, setContributors] = useState<ContributorItem[] | null>(
        null
    );
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        const url = `https://api.github.com/repos/${repo}/contributors?per_page=100`;
        logger.log(`[FETCH] GET ${url}`);

        fetch(url)
            .then((res) => {
                if (!res.ok) throw new Error("Erreur GitHub API");
                return res.json() as Promise<ContributorItem[]>;
            })
            .then((data) => {
                if (!cancelled) setContributors(data);
            })
            .catch((e: Error) => {
                if (!cancelled) setError(e.message);
            });

        return () => {
            cancelled = true;
        };
    }, [repo]);

    return { contributors, error };
}

function SectionCard({
    title,
    children,
}: {
    title: string;
    children: ReactNode;
}) {
    const { colors } = useTheme();
    return (
        <View
            style={{
                backgroundColor: colors.surface.default,
                borderRadius: radius.card,
                padding: spacing.md,
                gap: spacing.sm,
            }}
        >
            <Text preset="title.md" emphasized>
                {title}
            </Text>
            {children}
        </View>
    );
}

function InlineLink({
    href,
    underline = false,
    children,
}: {
    href: string;
    underline?: boolean;
    children: ReactNode;
}) {
    const { colors } = useTheme();
    return (
        <LinkTextView
            href={href}
            preset="body.md"
            emphasized
            color={colors.brand.primary}
            underline={underline}
        >
            {children}
        </LinkTextView>
    );
}

export default function PrivacyPolicyScreen() {
    const { colors, isDark } = useTheme();
    const tint = getTintAlpha(isDark);
    const { screenX } = useResponsive();
    const [activeTab, setActiveTab] = useState<TabKey>("privacy");
    const [subtitleOverflow, setSubtitleOverflow] = useState(0);
    const scrollY = useSharedValue(0);
    const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

    const { contributors, error } = useContributors(GITHUB_REPO);

    const mainDevs =
        contributors?.filter((c) => MAIN_DEVS_LOGINS.includes(c.login)) ?? [];
    const otherContributors =
        contributors?.filter((c) => !MAIN_DEVS_LOGINS.includes(c.login)) ?? [];
    const dependenciesList = Object.keys(packageJson.dependencies);

    const scrollHandler = useAnimatedScrollHandler({
        onScroll: (event) => {
            scrollY.value = event.contentOffset.y;
        },
    });

    const contentPaddingTop = spacing.sm + subtitleOverflow;

    const handleSelectTab = (key: TabKey) => {
        setActiveTab(key);
        scrollY.value = 0;
        scrollRef.current?.scrollTo({ y: 0, animated: false });
    };

    return (
        <ScreenStackView
            horizontalSpacing={0}
            style={{ flex: 1, backgroundColor: colors.background.app }}
        >
            <ContentFrame style={{ paddingHorizontal: screenX }}>
                <GoBackHeaderView
                    title="Confidentialité & CGU"
                    subtitle={`Dernière mise à jour : ${LAST_UPDATED}`}
                    buttonBackgroundColor={colors.surface.default}
                    scrollY={scrollY}
                    contentPaddingTop={contentPaddingTop}
                    onSubtitleOverflowChange={setSubtitleOverflow}
                />
            </ContentFrame>

            <Animated.ScrollView
                ref={scrollRef as any}
                showsVerticalScrollIndicator={false}
                scrollEventThrottle={16}
                onScroll={scrollHandler}
                contentContainerStyle={{ flexGrow: 1 }}
            >
                <ContentFrame
                    style={{
                        flexGrow: 1,
                        paddingHorizontal: screenX,
                        paddingTop: contentPaddingTop,
                        gap: spacing.cardGap,
                    }}
                >
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        style={{ flexGrow: 0, flexShrink: 0 }}
                        contentContainerStyle={{
                            gap: spacing.cardGap,
                            paddingBottom: spacing.xs,
                            alignItems: "center",
                        }}
                    >
                        {TABS.map((tab) => {
                            const isActive = activeTab === tab.key;
                            return (
                                <ExpressivePressable
                                    key={tab.key}
                                    variant="chip"
                                    radiusMorph={false}
                                    accessibilityRole="tab"
                                    accessibilityState={{ selected: isActive }}
                                    onPress={() => handleSelectTab(tab.key)}
                                    style={{
                                        paddingHorizontal: spacing.md,
                                        paddingVertical: spacing.sm,
                                        borderRadius: radius.pill,
                                        borderWidth: 1.5,
                                        borderColor: isActive
                                            ? colors.brand.primary
                                            : colors.border.subtle,
                                        backgroundColor: isActive
                                            ? withAlpha(
                                                  colors.brand.primary,
                                                  tint.soft
                                              )
                                            : colors.surface.default,
                                    }}
                                >
                                    <Text
                                        preset="label.lg"
                                        emphasized={isActive}
                                        color={
                                            isActive
                                                ? colors.brand.primary
                                                : colors.text.secondary
                                        }
                                    >
                                        {tab.label}
                                    </Text>
                                </ExpressivePressable>
                            );
                        })}
                    </ScrollView>

                    {activeTab === "privacy" && (
                        <View style={{ gap: spacing.cardGap }}>
                            {PRIVACY_SECTIONS.slice(0, 16).map((section) => (
                                <SectionCard
                                    key={section.title}
                                    title={section.title}
                                >
                                    {section.paragraphs.map((text, idx) => (
                                        <Text
                                            key={idx}
                                            preset="body.md"
                                            color={colors.text.secondary}
                                        >
                                            {text}
                                        </Text>
                                    ))}
                                </SectionCard>
                            ))}

                            <SectionCard title="17. Contact">
                                <Text
                                    preset="body.md"
                                    color={colors.text.secondary}
                                >
                                    Pour toute question concernant la
                                    confidentialité ou le traitement des
                                    données, vous pouvez contacter Kolybri Lab :
                                </Text>
                                <View style={{ gap: spacing.xs }}>
                                    <InlineLink
                                        href="mailto:as2pick.card@outlook.fr"
                                        underline
                                    >
                                        as2pick.card@outlook.fr
                                    </InlineLink>
                                    <InlineLink
                                        href="mailto:lucas.mage@proton.me"
                                        underline
                                    >
                                        lucas.mage@proton.me
                                    </InlineLink>
                                </View>
                            </SectionCard>

                            <SectionCard title={PRIVACY_SECTIONS[16].title}>
                                {PRIVACY_SECTIONS[16].paragraphs.map(
                                    (text, idx) => (
                                        <Text
                                            key={idx}
                                            preset="body.md"
                                            color={colors.text.secondary}
                                        >
                                            {text}
                                        </Text>
                                    )
                                )}
                            </SectionCard>
                        </View>
                    )}

                    {activeTab === "terms" && (
                        <View style={{ gap: spacing.cardGap }}>
                            {TERMS_SECTIONS.map((section) => (
                                <SectionCard
                                    key={section.title}
                                    title={section.title}
                                >
                                    {section.paragraphs.map((text, idx) => (
                                        <Text
                                            key={idx}
                                            preset="body.md"
                                            color={colors.text.secondary}
                                        >
                                            {text}
                                        </Text>
                                    ))}
                                </SectionCard>
                            ))}
                        </View>
                    )}

                    {activeTab === "credits" && (
                        <View style={{ gap: spacing.cardGap }}>
                            <SectionCard title="Contributeurs">
                                {error ? (
                                    <Text
                                        preset="body.md"
                                        color={colors.text.secondary}
                                    >
                                        Impossible de charger la liste des
                                        contributeurs pour le moment.
                                    </Text>
                                ) : !contributors ? (
                                    <View
                                        style={{
                                            paddingVertical: spacing.md,
                                            alignItems: "center",
                                        }}
                                    >
                                        <ActivityIndicator
                                            color={colors.brand.primary}
                                        />
                                    </View>
                                ) : (
                                    <View style={{ gap: spacing.smMd }}>
                                        {mainDevs.length > 0 && (
                                            <View style={{ gap: spacing.xs }}>
                                                <Text
                                                    preset="title.sm"
                                                    emphasized
                                                    uppercase
                                                    color={colors.text.primary}
                                                >
                                                    Développeurs principaux
                                                </Text>
                                                {mainDevs.map((dev) => (
                                                    <InlineLink
                                                        key={dev.id}
                                                        href={dev.html_url}
                                                        underline
                                                    >
                                                        • {dev.login}
                                                    </InlineLink>
                                                ))}
                                            </View>
                                        )}
                                        {otherContributors.length > 0 && (
                                            <View style={{ gap: spacing.xs }}>
                                                <Text
                                                    preset="title.sm"
                                                    emphasized
                                                    uppercase
                                                    color={colors.text.primary}
                                                >
                                                    Autres contributeurs
                                                </Text>
                                                {otherContributors.map(
                                                    (dev) => (
                                                        <InlineLink
                                                            key={dev.id}
                                                            href={dev.html_url}
                                                            underline
                                                        >
                                                            • {dev.login}
                                                        </InlineLink>
                                                    )
                                                )}
                                            </View>
                                        )}
                                    </View>
                                )}
                            </SectionCard>

                            <SectionCard title="APIs et services tiers">
                                <Text
                                    preset="body.md"
                                    color={colors.text.secondary}
                                >
                                    • École Directe
                                </Text>
                            </SectionCard>

                            <SectionCard title="Dépendances">
                                <View style={{ gap: spacing.xxs }}>
                                    {dependenciesList.map((name) => (
                                        <Text
                                            key={name}
                                            preset="body.sm"
                                            color={colors.text.secondary}
                                        >
                                            • {name}
                                        </Text>
                                    ))}
                                </View>
                            </SectionCard>

                            <SectionCard title="Communauté & remerciements">
                                <Text
                                    preset="body.md"
                                    color={colors.text.secondary}
                                >
                                    Remerciements spéciaux :{" "}
                                    <Text
                                        preset="body.md"
                                        emphasized
                                        color={colors.text.primary}
                                    >
                                        Internet
                                    </Text>
                                </Text>
                                <Text
                                    preset="body.md"
                                    color={colors.text.secondary}
                                >
                                    Curieux et motivé ? Rejoignez-nous et
                                    participez au développement de Kolybri sur
                                    le{" "}
                                    <InlineLink href={GITHUB_URL}>
                                        dépôt GitHub
                                    </InlineLink>{" "}
                                    ou sur le{" "}
                                    <InlineLink href={DISCORD_URL}>
                                        serveur Discord
                                    </InlineLink>
                                    .
                                </Text>
                            </SectionCard>
                        </View>
                    )}

                    {activeTab === "license" && (
                        <View style={{ gap: spacing.cardGap }}>
                            <SectionCard title="Licence (MIT)">
                                <Text
                                    preset="body.sm"
                                    color={colors.text.secondary}
                                >
                                    Permission is hereby granted, free of
                                    charge, to any person obtaining a copy of
                                    this software and associated documentation
                                    files (the "Software"), to deal in the
                                    Software without restriction, including
                                    without limitation the rights to use, copy,
                                    modify, merge, publish, distribute,
                                    sublicense, and/or sell copies of the
                                    Software, and to permit persons to whom the
                                    Software is furnished to do so, subject to
                                    the following conditions: The above
                                    copyright notice and this permission notice
                                    shall be included in all copies or
                                    substantial portions of the Software.
                                </Text>
                                <Text
                                    preset="body.sm"
                                    color={colors.text.secondary}
                                >
                                    THE SOFTWARE IS PROVIDED "AS IS", WITHOUT
                                    WARRANTY OF ANY KIND, EXPRESS OR IMPLIED,
                                    INCLUDING BUT NOT LIMITED TO THE WARRANTIES
                                    OF MERCHANTABILITY, FITNESS FOR A PARTICULAR
                                    PURPOSE AND NONINFRINGEMENT. IN NO EVENT
                                    SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
                                    LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
                                    LIABILITY, WHETHER IN AN ACTION OF CONTRACT,
                                    TORT OR OTHERWISE, ARISING FROM, OUT OF OR
                                    IN CONNECTION WITH THE SOFTWARE OR THE USE
                                    OR OTHER DEALINGS IN THE SOFTWARE.
                                </Text>
                            </SectionCard>

                            <SectionCard title="Révision & contact">
                                <Text
                                    preset="body.md"
                                    color={colors.text.secondary}
                                >
                                    Dernière révision le {LAST_UPDATED}
                                </Text>
                                <Text
                                    preset="body.md"
                                    color={colors.text.secondary}
                                >
                                    Nous contacter :{" "}
                                    <InlineLink
                                        href="mailto:as2pick.card@outlook.fr"
                                        underline
                                    >
                                        as2pick.card@outlook.fr
                                    </InlineLink>
                                </Text>
                            </SectionCard>
                        </View>
                    )}

                    <SafeAreaView
                        edges={["bottom"]}
                        style={{
                            flexDirection: "row",
                            justifyContent: "center",
                            gap: spacing.xs,
                            alignItems: "center",
                            paddingTop: spacing.md,
                            paddingBottom: spacing.lg,
                        }}
                    >
                        <Text preset="body.sm" color={colors.text.secondary}>
                            Copyleft 2026
                        </Text>
                        <CopyLeft size={16} />
                        <Text preset="body.sm" color={colors.text.secondary}>
                            Kolybri
                        </Text>
                    </SafeAreaView>
                </ContentFrame>
            </Animated.ScrollView>
        </ScreenStackView>
    );
}
