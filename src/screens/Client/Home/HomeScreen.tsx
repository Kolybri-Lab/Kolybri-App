import { ScreenStack, Text } from "@/components";
import { BoxMascot, ErrorMascot } from "@/components/svg";
import { ContentFrame, ExpressivePressable } from "@/components/ui";
import { useGrades } from "@/features/grades";
import ActiveCourseCard from "@/features/home/components/ActiveCourseCard";
import GeneralAveragePreview from "@/features/home/components/GeneralAveragePreview";
import HomeMascot from "@/features/home/components/HomeMascot";
import HomeworksPreview from "@/features/home/components/HomeworksPreview";
import LastGrades from "@/features/home/components/LastGrades";
import getGreetingMessage from "@/features/home/utils/getGreetingMessage";
import { useHomeworks } from "@/features/homeworks";
import { useTimetable } from "@/features/timetable";
import { useSettingsStore } from "@/hooks/useSettingsStore";
import { useTheme } from "@/hooks/useThemeStore";
import { useUserStore } from "@/hooks/useUserStore";
import { GuestTestButtons } from "@/mock/guest/components";
import { routesNames } from "@/router/config/routesNames";
import { withAlpha } from "@/themes/color";
import { useResponsive } from "@/themes/responsive";
import { getTintAlpha, radius, spacing, touchTarget } from "@/themes/tokens";
import { useNavigation } from "@react-navigation/native";
import { useQueryClient } from "@tanstack/react-query";
import { type ComponentType, useCallback, useState } from "react";
import {
    ActivityIndicator,
    Image,
    type ImageSourcePropType,
    RefreshControl,
    ScrollView,
    View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

const ScreenStackView = ScreenStack as ComponentType<any>;
const ActiveCourseCardView = ActiveCourseCard as ComponentType<any>;
const GeneralAveragePreviewView = GeneralAveragePreview as ComponentType<any>;
const LastGradesView = LastGrades as ComponentType<any>;
const GuestTestButtonsView = GuestTestButtons as ComponentType<any>;

export default function HomeScreen() {
    const navigation = useNavigation<any>();
    const { colors, isDark } = useTheme();
    const tint = getTintAlpha(isDark);
    const { screenX, ms } = useResponsive();
    const token = useUserStore((state) => state.token);
    const profile = useUserStore((state) => state.profile);

    const [greetingMessage] = useState<string>(getGreetingMessage);

    const name = profile?.name ?? "";
    const { data: gradesData, state: gradesState } = useGrades(token);
    const activePeriod = gradesData?.defaultPeriodCode
        ? gradesData.periodsByCode[gradesData.defaultPeriodCode] ??
          gradesData.periods[0] ??
          null
        : gradesData?.periods[0] ?? null;
    const recentGrades = activePeriod
        ? activePeriod.allGradesChronological.slice(0, 10)
        : [];
    const { data: homeworksData, state: homeworksState } = useHomeworks(token);
    const { state: timetableState } = useTimetable(token);
    const queryClient = useQueryClient();
    const [isRefreshing, setIsRefreshing] = useState(false);

    const statuses = [
        timetableState.status,
        gradesState.status,
        homeworksState.status,
    ];
    const homeStatus = statuses.includes("ready")
        ? "ready"
        : statuses.includes("loading")
          ? "loading"
          : statuses.every((s) => s === "empty")
            ? "empty"
            : "error";

    const handleRefresh = useCallback(async () => {
        setIsRefreshing(true);
        try {
            await queryClient.refetchQueries({ type: "active" });
        } finally {
            setIsRefreshing(false);
        }
    }, [queryClient]);

    const localPhotoUri = profile?.localPhotoUri;
    const showProfilePhoto = useSettingsStore(
        (state) => state.display.showProfilePhoto
    );
    const showsPhoto = showProfilePhoto && localPhotoUri != undefined;
    const initials = `${profile?.name?.[0] ?? ""}${profile?.surname?.[0] ?? ""}`.toUpperCase();

    const getProfileImageSource = useCallback(
        (): ImageSourcePropType =>
            localPhotoUri
                ? { uri: localPhotoUri }
                : require("../../../../assets/custom/default-user-picture.png"),
        [localPhotoUri]
    );
    const insets = useSafeAreaInsets();
    const mascotSize = ms(370);
    const stateIllustrationSize = ms(240);

    return (
        <ScreenStackView>
            <ScrollView
                showsVerticalScrollIndicator={false}
                scrollEventThrottle={16}
                refreshControl={
                    <RefreshControl
                        progressViewOffset={insets.top}
                        refreshing={isRefreshing}
                        onRefresh={handleRefresh}
                    />
                }
            >
                <ContentFrame style={{ paddingHorizontal: screenX }}>
                    <SafeAreaView
                        edges={["top"]}
                        style={{
                            marginTop: spacing.smMd,
                        }}
                    >
                        <HomeMascot
                            size={mascotSize}
                            style={{
                                position: "absolute",
                                top: -Math.round(mascotSize * 0.16),
                                right: -Math.round(mascotSize * 0.38),
                            }}
                        />

                        <ExpressivePressable
                            variant="icon"
                            radiusMorph={[radius.md, radius.input]}
                            accessibilityRole="button"
                            accessibilityLabel="Ouvrir les paramètres"
                            style={{
                                borderRadius: radius.md,
                                marginBottom: spacing.md,
                                borderColor: withAlpha(
                                    colors.brand.primary,
                                    tint.border
                                ),
                                borderWidth: 1.5,
                                width: touchTarget.comfortable,
                                height: touchTarget.comfortable,
                                alignItems: "center",
                                justifyContent: "center",
                                backgroundColor: showsPhoto
                                    ? colors.surface.default
                                    : withAlpha(
                                          colors.brand.primary,
                                          tint.soft
                                      ),
                            }}
                            onPress={() =>
                                navigation.navigate(
                                    routesNames.navigators.settings,
                                    {
                                        screen: routesNames.settings.home,
                                    }
                                )
                            }
                        >
                            {!showsPhoto ? (
                                <Text
                                    preset="title.md"
                                    emphasized
                                    color={colors.brand.primary}
                                >
                                    {initials}
                                </Text>
                            ) : (
                                <Image
                                    source={getProfileImageSource()}
                                    style={{
                                        width: touchTarget.comfortable,
                                        height: touchTarget.comfortable,
                                        transform: [{ scale: 1.2 }],
                                    }}
                                />
                            )}
                        </ExpressivePressable>

                        <View
                            pointerEvents="none"
                            style={{
                                flexDirection: "row",
                                justifyContent: "space-between",
                                alignItems: "flex-start",
                                marginTop: spacing.sm,
                            }}
                        >
                            <View style={{ flex: 1, marginRight: spacing.sm }}>
                                <Text
                                    preset="headline.sm"
                                    color={colors.text.secondary}
                                >
                                    {greetingMessage}
                                </Text>
                                <Text
                                    preset="display.sm"
                                    family="petrona"
                                    weight="semibold"
                                >
                                    {name}
                                </Text>
                            </View>
                        </View>
                    </SafeAreaView>
                    {homeStatus === "loading" ? (
                        // Demi-screen loading placeholder (TODO: remplacer par animation dédiée)
                        <View
                            style={{
                                paddingVertical: spacing.xxl,
                                alignItems: "center",
                                justifyContent: "center",
                                gap: spacing.smMd,
                            }}
                        >
                            <ActivityIndicator
                                size="large"
                                color={colors.brand.primary}
                            />
                            <Text preset="body.md" color={colors.text.secondary}>
                                Chargement de tes données...
                            </Text>
                        </View>
                    ) : homeStatus === "error" ? (
                        // Demi-screen error placeholder (TODO: remplacer par animation dédiée)
                        <View
                            style={{
                                paddingVertical: spacing.xxl,
                                paddingHorizontal: spacing.md,
                                alignItems: "center",
                                justifyContent: "center",
                                gap: spacing.smMd,
                            }}
                        >
                            <ErrorMascot size={stateIllustrationSize} />
                            <Text
                                preset="title.lg"
                                emphasized
                                align="center"
                            >
                                Impossible de charger tes données
                            </Text>
                            <Text
                                preset="body.md"
                                align="center"
                                color={colors.text.secondary}
                            >
                                Vérifie ta connexion ou réessaie dans un instant.
                            </Text>
                            <ExpressivePressable
                                variant="button"
                                rippleColor={colors.text.onBrand}
                                accessibilityRole="button"
                                onPress={handleRefresh}
                                style={{
                                    backgroundColor: colors.brand.primary,
                                    paddingHorizontal: spacing.mdLg,
                                    paddingVertical: spacing.smMd,
                                    minHeight: touchTarget.min,
                                    borderRadius: radius.input,
                                    alignItems: "center",
                                    justifyContent: "center",
                                }}
                            >
                                <Text
                                    preset="label.lg"
                                    emphasized
                                    color={colors.text.onBrand}
                                >
                                    Réessayer
                                </Text>
                            </ExpressivePressable>
                        </View>
                    ) : homeStatus === "empty" ? (
                        // Demi-screen empty placeholder (TODO: remplacer par animation dédiée)
                        <View
                            style={{
                                paddingVertical: spacing.xxl,
                                paddingHorizontal: spacing.md,
                                alignItems: "center",
                                justifyContent: "center",
                                gap: spacing.smMd,
                            }}
                        >
                            <BoxMascot size={stateIllustrationSize} />
                            <Text
                                preset="title.lg"
                                emphasized
                                align="center"
                            >
                                Rien à afficher pour le moment
                            </Text>
                            <Text
                                preset="body.md"
                                align="center"
                                color={colors.text.secondary}
                            >
                                Aucun cours, aucune note ni aucun devoir disponible.
                            </Text>
                        </View>
                    ) : (
                        <View
                            style={{
                                gap: spacing.heroGap,
                                marginTop: spacing.heroGap,
                            }}
                        >
                            {timetableState.status === "ready" && (
                                <ActiveCourseCardView />
                            )}
                            {gradesState.status === "ready" && activePeriod && (
                                <View style={{ gap: spacing.tileGap }}>
                                    <GeneralAveragePreviewView
                                        period={activePeriod}
                                        hasRecentGrades={
                                            recentGrades.length > 0
                                        }
                                    />
                                    {recentGrades.length >= 1 && (
                                        <LastGradesView grades={recentGrades} />
                                    )}
                                </View>
                            )}
                            {homeworksState.status === "ready" && (
                                <HomeworksPreview
                                    homeworksDatas={homeworksData}
                                />
                            )}
                        </View>
                    )}
                    {token === "guest_token" && <GuestTestButtonsView />}
                    <View style={{ height: spacing.xl }} />
                </ContentFrame>
            </ScrollView>
        </ScreenStackView>
    );
}

