import { ScreenStack, Text } from "@/components";
import { BoxMascot, ErrorMascot } from "@/components/svg";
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
import { useNavigation } from "@react-navigation/native";
import { useQueryClient } from "@tanstack/react-query";
import { type ComponentType, useCallback, useState } from "react";
import {
    ActivityIndicator,
    Image,
    type ImageSourcePropType,
    Pressable,
    RefreshControl,
    ScrollView,
    TouchableOpacity,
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
    const { colors } = useTheme();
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

    return (
        <ScreenStackView>
            <ScrollView
                showsVerticalScrollIndicator={false}
                scrollEventThrottle={16}
                contentContainerStyle={{ paddingHorizontal: 20 }}
                refreshControl={
                    <RefreshControl
                        progressViewOffset={insets.top}
                        refreshing={isRefreshing}
                        onRefresh={handleRefresh}
                    />
                }
            >
                <SafeAreaView
                    style={{
                        marginTop: 10,
                    }}
                >
                    <HomeMascot
                        size={370}
                        style={{
                            position: "absolute",
                            top: -60,
                            right: -142,
                        }}
                    />

                    <Pressable
                        style={{
                            overflow: "hidden",
                            borderRadius: 16,
                            marginBottom: 18,
                            //opacity: showsPhoto ? 0.85 : 1,
                            borderColor: withAlpha(colors.brand.primary, 0.35),
                            borderWidth: 1.5,
                            width: 46,
                            height: 46,
                            alignItems: "center",
                            justifyContent: "center",
                            backgroundColor: showsPhoto
                                ? colors.surface.default
                                : withAlpha(colors.brand.primary, 0.14),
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
                                preset="heading.page"
                                size={17}
                                weight="bold"
                                color={colors.brand.primary}
                            >
                                {initials}
                            </Text>
                        ) : (
                            <Image
                                source={getProfileImageSource()}
                                style={{
                                    width: 46,
                                    height: 46,
                                    transform: [{ scale: 1.2 }],
                                }}
                            />
                        )}
                    </Pressable>

                    <View
                        pointerEvents="none"
                        style={{
                            flexDirection: "row",
                            justifyContent: "space-between",
                            alignItems: "flex-start",
                            marginTop: 10,
                        }}
                    >
                        <View style={{ flex: 1, marginRight: 10 }}>
                            <Text
                                preset="heading.hero"
                                size={26}
                                weight="medium"
                                color={withAlpha(colors.text.primary, 0.4)}
                                style={{ lineHeight: 25 }}
                            >
                                {greetingMessage}
                            </Text>
                            <Text
                                preset="heading.hero"
                                size={38}
                                family="petrona"
                                weight="semibold"
                                style={{ letterSpacing: 0.3 }}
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
                                paddingVertical: 64,
                                alignItems: "center",
                                justifyContent: "center",
                                gap: 12,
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
                                paddingVertical: 64,
                                paddingHorizontal: 16,
                                alignItems: "center",
                                justifyContent: "center",
                                gap: 14,
                            }}
                        >
                            <ErrorMascot size={280} />
                            <Text
                                preset="heading.section"
                                weight="bold"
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
                            <TouchableOpacity
                                onPress={handleRefresh}
                                style={{
                                    backgroundColor: colors.brand.primary,
                                    paddingHorizontal: 20,
                                    paddingVertical: 10,
                                    borderRadius: 12,
                                }}
                            >
                                <Text
                                    preset="control.sm"
                                    color={colors.text.onBrand}
                                >
                                    Réessayer
                                </Text>
                            </TouchableOpacity>
                        </View>
                    ) : homeStatus === "empty" ? (
                        // Demi-screen empty placeholder (TODO: remplacer par animation dédiée)
                        <View
                            style={{
                                paddingVertical: 64,
                                paddingHorizontal: 16,
                                alignItems: "center",
                                justifyContent: "center",
                                gap: 10,
                            }}
                        >
                            <BoxMascot size={260} />
                            <Text
                                preset="heading.section"
                                weight="bold"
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
                        <View style={{ gap: 26, marginTop: 10 }}>
                            {timetableState.status === "ready" && (
                                <ActiveCourseCardView />
                            )}
                            {gradesState.status === "ready" && activePeriod && (
                                <View style={{ gap: 3 }}>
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
                    <View style={{ height: 25 }} />
            </ScrollView>
        </ScreenStackView>
    );
}

