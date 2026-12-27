import { A2fSelectableModal, OverLoader } from "@/components";
import { Text, TextInput } from "@/components/core";
import { Discord, Github, Kolybri } from "@/components/svg";
import { ContentFrame, ExpressivePressable } from "@/components/ui";
import { getApiMessage } from "@/constants/api/codes";
import { DISCORD_URL, GITHUB_URL } from "@/constants/config";
import { useSignIn } from "@/hooks/useSignIn";
import { useTheme } from "@/hooks/useThemeStore";
import { routesNames } from "@/router/config/routesNames";
import { withAlpha } from "@/themes/color";
import { useResponsive } from "@/themes/responsive";
import {
    getTintAlpha,
    iconSize,
    motion,
    radius,
    spacing,
    touchTarget,
} from "@/themes/tokens";
import { openUrl } from "@/utils/url";
import { useNavigation } from "@react-navigation/native";
import { LinearGradient } from "expo-linear-gradient";
import {
    AlertCircle,
    ArrowRight,
    Check,
    Eye,
    EyeOff,
    Lock,
    User,
} from "lucide-react-native";
import {
    type ComponentRef,
    type ComponentType,
    useCallback,
    useEffect,
    useRef,
    useState,
} from "react";
import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    View,
} from "react-native";
import Animated, {
    FadeInDown,
    ReduceMotion,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withSpring,
    ZoomIn,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

const OverLoaderView = OverLoader as ComponentType<any>;

type FocusedField = "username" | "password" | null;

export default function LoginScreen() {
    const navigation = useNavigation<any>();
    const { colors, isDark } = useTheme();
    const tint = getTintAlpha(isDark);
    const { screenX, headerBtnSize } = useResponsive();
    const reducedMotion = useReducedMotion();

    const { signIn, mcqDatas, setChoice, setMcqDatas, apiError, setApiError } =
        useSignIn() as any;

    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [passwordVisible, setPasswordVisible] = useState(false);
    const [keepConnected, setKeepConnected] = useState(true);
    const [focusedField, setFocusedField] = useState<FocusedField>(null);
    const [modalVisible, setModalVisible] = useState(false);
    const [decodedChoices, setDecodedChoices] = useState<string[]>([]);
    const [decodedQuestion, setDecodedQuestion] = useState<string | null>(null);
    const [loading, setLoading] = useState<boolean>(false);
    const [showLoader, setShowLoader] = useState<boolean>(false);

    const usernameInputRef = useRef<ComponentRef<typeof TextInput>>(null);
    const passwordInputRef = useRef<ComponentRef<typeof TextInput>>(null);
    const arrowOffset = useSharedValue(0);

    const arrowAnimatedStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: arrowOffset.value }],
    }));

    const canSubmit =
        username.trim().length > 0 && password.length > 0 && !loading;

    const handleConnect = useCallback(() => {
        if (loading) return;
        const trimmedUsername = username.trim();
        if (!trimmedUsername || !password) {
            setApiError(
                "Veuillez saisir votre identifiant et votre mot de passe."
            );
            return;
        }
        setApiError(null);
        setLoading(true);
        signIn({
            username: trimmedUsername,
            password,
            keepConnected,
        });
    }, [loading, username, password, keepConnected, signIn, setApiError]);

    useEffect(() => {
        if (!apiError) return;
        setLoading(false);
    }, [apiError]);

    const toggleModal = useCallback(() => {
        setModalVisible((prev) => !prev);
    }, []);

    const handleModalSubmit = useCallback(
        async (item: string) => {
            if (!mcqDatas?.choices?.[item]) return;
            setLoading(true);
            setChoice(mcqDatas.choices[item]);
            setMcqDatas("");
        },
        [mcqDatas, setChoice, setMcqDatas]
    );

    useEffect(() => {
        if (!mcqDatas) return;
        if (
            typeof mcqDatas !== "object" ||
            !("choices" in mcqDatas) ||
            !("question" in mcqDatas) ||
            !mcqDatas.choices ||
            !mcqDatas.question
        ) {
            setLoading(false);
            setApiError(
                getApiMessage(1005) ||
                    "Impossible de vérifier la question de sécurité."
            );
            return;
        }

        setDecodedChoices(Object.keys(mcqDatas.choices));
        setDecodedQuestion(Object.keys(mcqDatas.question)[0] ?? null);
        setLoading(false);
        setModalVisible(true);
    }, [mcqDatas, setApiError]);

    const hasError = Boolean(apiError);

    const getFieldBorderColor = (field: FocusedField) => {
        if (hasError) return colors.state.warning;
        if (focusedField === field) return colors.brand.primary;
        return colors.border.subtle;
    };

    const enter = (delay: number) =>
        FadeInDown.delay(delay)
            .duration(300)
            .springify()
            .damping(24)
            .stiffness(320)
            .reduceMotion(ReduceMotion.System);

    return (
        <View style={{ flex: 1, backgroundColor: colors.background.app }}>
            {/* Ambiance douce en haut (respecte le 60-30-10) */}
            <LinearGradient
                pointerEvents="none"
                colors={[
                    withAlpha(colors.brand.primary, isDark ? 0.16 : 0.11),
                    withAlpha(colors.background.app, 0),
                ]}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
                style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    right: 0,
                    height: 300,
                }}
            />

            <OverLoaderView
                bgOpacityValue={0.54}
                loaderStyles={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    right: 0,
                    bottom: 0,
                    zIndex: 10,
                    justifyContent: "center",
                    alignItems: "center",
                    backgroundColor: colors.background.app,
                }}
                annimationStartTiming={800}
                triggerStateArr={[loading, setLoading]}
                triggerViewArr={[showLoader, setShowLoader]}
            />

            <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior={Platform.OS === "ios" ? "padding" : "height"}
            >
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={{ flexGrow: 1 }}
                >
                    <ContentFrame
                        style={{
                            flexGrow: 1,
                            paddingHorizontal: screenX,
                            justifyContent: "space-between",
                        }}
                    >
                        {/* Barre supérieure discrète (liens communauté) */}
                        <SafeAreaView
                            edges={["top"]}
                            style={{
                                flexDirection: "row",
                                alignItems: "center",
                                justifyContent: "flex-end",
                                gap: spacing.cardGap,
                                paddingTop: spacing.sm,
                            }}
                        >
                            <ExpressivePressable
                                variant="icon"
                                radiusMorph={[headerBtnSize / 2, radius.input]}
                                hitSlop={spacing.xs}
                                accessibilityRole="link"
                                accessibilityLabel="Ouvrir le serveur Discord Kolybri"
                                onPress={() => openUrl(DISCORD_URL)}
                                style={{
                                    width: headerBtnSize,
                                    height: headerBtnSize,
                                    borderRadius: radius.pill,
                                    backgroundColor: colors.surface.default,
                                    alignItems: "center",
                                    justifyContent: "center",
                                }}
                            >
                                <Discord
                                    fill={colors.brand.primary}
                                    size={iconSize.md}
                                />
                            </ExpressivePressable>

                            <ExpressivePressable
                                variant="icon"
                                radiusMorph={[headerBtnSize / 2, radius.input]}
                                hitSlop={spacing.xs}
                                accessibilityRole="link"
                                accessibilityLabel="Ouvrir le dépôt GitHub Kolybri"
                                onPress={() => openUrl(GITHUB_URL)}
                                style={{
                                    width: headerBtnSize,
                                    height: headerBtnSize,
                                    borderRadius: radius.pill,
                                    backgroundColor: colors.surface.default,
                                    alignItems: "center",
                                    justifyContent: "center",
                                }}
                            >
                                <Github
                                    fill={colors.brand.primary}
                                    size={iconSize.md}
                                />
                            </ExpressivePressable>
                        </SafeAreaView>

                        {/* Marque animée & formulaire principal */}
                        <View
                            style={{
                                flex: 1,
                                justifyContent: "center",
                                gap: spacing.mdLg,
                                paddingBottom: spacing.lg,
                            }}
                        >
                            <View
                                style={{
                                    alignItems: "center",
                                    gap: spacing.xs,
                                }}
                            >
                                <Animated.View
                                    entering={ZoomIn.duration(260)
                                        .springify()
                                        .damping(motion.spring.spatialSettle.damping)
                                        .stiffness(motion.spring.spatialSettle.stiffness)
                                        .reduceMotion(ReduceMotion.System)}
                                >
                                    <Kolybri size={96} />
                                </Animated.View>

                                <Animated.View
                                    entering={enter(60)}
                                    style={{
                                        alignItems: "center",
                                        gap: spacing.xxs,
                                    }}
                                >
                                    <Text
                                        preset="display.sm"
                                        emphasized
                                        color={colors.brand.primary}
                                        style={{ letterSpacing: 0.4 }}
                                    >
                                        Kolybri
                                    </Text>
                                    <Text
                                        preset="body.lg"
                                        align="center"
                                        color={colors.text.secondary}
                                    >
                                        Connectez-vous avec votre compte École
                                        Directe
                                    </Text>
                                </Animated.View>
                            </View>

                            <View style={{ gap: spacing.smMd }}>
                                {/* Identifiant */}
                                <Animated.View
                                    entering={enter(120)}
                                    style={{ gap: spacing.xs }}
                                >
                                    <Text
                                        preset="title.sm"
                                        emphasized
                                        uppercase
                                        color={colors.text.primary}
                                        style={{
                                            paddingHorizontal: spacing.sm,
                                        }}
                                    >
                                        Identifiant
                                    </Text>
                                    <ExpressivePressable
                                        variant="card"
                                        radiusMorph={false}
                                        disableRipple
                                        onPress={() =>
                                            usernameInputRef.current?.focus()
                                        }
                                        style={{
                                            flexDirection: "row",
                                            alignItems: "center",
                                            gap: spacing.smMd,
                                            minHeight: 52,
                                            paddingHorizontal: spacing.md,
                                            borderRadius: radius.input,
                                            backgroundColor:
                                                colors.surface.default,
                                            borderWidth: 1.5,
                                            borderColor:
                                                getFieldBorderColor("username"),
                                        }}
                                    >
                                        <User
                                            size={iconSize.md}
                                            color={
                                                focusedField === "username"
                                                    ? colors.brand.primary
                                                    : colors.text.secondary
                                            }
                                        />
                                        <TextInput
                                            key="login-username"
                                            ref={usernameInputRef}
                                            value={username}
                                            placeholder="Nom d'utilisateur"
                                            placeholderTextColor={
                                                colors.text.secondary
                                            }
                                            accessibilityLabel="Identifiant École Directe"
                                            autoComplete="username"
                                            textContentType="username"
                                            importantForAutofill="yes"
                                            autoCapitalize="none"
                                            autoCorrect={false}
                                            spellCheck={false}
                                            returnKeyType="next"
                                            submitBehavior="submit"
                                            underlineColorAndroid="transparent"
                                            textAlign="left"
                                            onFocus={() =>
                                                setFocusedField("username")
                                            }
                                            onBlur={() =>
                                                setFocusedField((prev) =>
                                                    prev === "username"
                                                        ? null
                                                        : prev
                                                )
                                            }
                                            onChangeText={(text) => {
                                                if (apiError) setApiError(null);
                                                setUsername(text);
                                            }}
                                            onSubmitEditing={() =>
                                                passwordInputRef.current?.focus()
                                            }
                                            style={{
                                                flex: 1,
                                                minWidth: 0,
                                                backgroundColor: "transparent",
                                                paddingVertical: spacing.sm,
                                                includeFontPadding: true,
                                                textAlignVertical: "center",
                                            }}
                                        />
                                    </ExpressivePressable>
                                </Animated.View>

                                {/* Mot de passe */}
                                <Animated.View
                                    entering={enter(170)}
                                    style={{ gap: spacing.xs }}
                                >
                                    <Text
                                        preset="title.sm"
                                        emphasized
                                        uppercase
                                        color={colors.text.primary}
                                        style={{
                                            paddingHorizontal: spacing.sm,
                                        }}
                                    >
                                        Mot de passe
                                    </Text>
                                    <ExpressivePressable
                                        variant="card"
                                        radiusMorph={false}
                                        disableRipple
                                        onPress={() =>
                                            passwordInputRef.current?.focus()
                                        }
                                        style={{
                                            flexDirection: "row",
                                            alignItems: "center",
                                            gap: spacing.smMd,
                                            minHeight: 52,
                                            paddingLeft: spacing.md,
                                            paddingRight: spacing.xs,
                                            borderRadius: radius.input,
                                            backgroundColor:
                                                colors.surface.default,
                                            borderWidth: 1.5,
                                            borderColor:
                                                getFieldBorderColor("password"),
                                        }}
                                    >
                                        <Lock
                                            size={iconSize.md}
                                            color={
                                                focusedField === "password"
                                                    ? colors.brand.primary
                                                    : colors.text.secondary
                                            }
                                        />
                                        <TextInput
                                            key="login-password"
                                            ref={passwordInputRef}
                                            value={password}
                                            placeholder="Mot de passe"
                                            placeholderTextColor={
                                                colors.text.secondary
                                            }
                                            accessibilityLabel="Mot de passe"
                                            autoComplete="current-password"
                                            textContentType="password"
                                            importantForAutofill="yes"
                                            secureTextEntry={!passwordVisible}
                                            autoCapitalize="none"
                                            autoCorrect={false}
                                            spellCheck={false}
                                            returnKeyType="go"
                                            underlineColorAndroid="transparent"
                                            textAlign="left"
                                            onFocus={() =>
                                                setFocusedField("password")
                                            }
                                            onBlur={() =>
                                                setFocusedField((prev) =>
                                                    prev === "password"
                                                        ? null
                                                        : prev
                                                )
                                            }
                                            onChangeText={(text) => {
                                                if (apiError) setApiError(null);
                                                setPassword(text);
                                            }}
                                            onSubmitEditing={handleConnect}
                                            style={{
                                                flex: 1,
                                                minWidth: 0,
                                                backgroundColor: "transparent",
                                                paddingVertical: spacing.sm,
                                                includeFontPadding: true,
                                                textAlignVertical: "center",
                                            }}
                                        />
                                        <ExpressivePressable
                                            variant="icon"
                                            hitSlop={spacing.xs}
                                            accessibilityRole="button"
                                            accessibilityLabel={
                                                passwordVisible
                                                    ? "Masquer le mot de passe"
                                                    : "Afficher le mot de passe"
                                            }
                                            onPress={() =>
                                                setPasswordVisible(
                                                    (prev) => !prev
                                                )
                                            }
                                            style={{
                                                width: touchTarget.min,
                                                height: touchTarget.min,
                                                borderRadius: radius.pill,
                                                alignItems: "center",
                                                justifyContent: "center",
                                            }}
                                        >
                                            {passwordVisible ? (
                                                <Eye
                                                    size={iconSize.md}
                                                    color={colors.brand.primary}
                                                />
                                            ) : (
                                                <EyeOff
                                                    size={iconSize.md}
                                                    color={
                                                        colors.text.secondary
                                                    }
                                                />
                                            )}
                                        </ExpressivePressable>
                                    </ExpressivePressable>
                                </Animated.View>

                                {/* Rester connecté (toute la ligne cliquable) */}
                                <Animated.View entering={enter(220)}>
                                    <ExpressivePressable
                                        variant="card"
                                        radiusMorph={false}
                                        disableRipple
                                        haptic="selection"
                                        accessibilityRole="checkbox"
                                        accessibilityState={{
                                            checked: keepConnected,
                                        }}
                                        accessibilityLabel="Rester connecté"
                                        onPress={() =>
                                            setKeepConnected((prev) => !prev)
                                        }
                                        style={{
                                            flexDirection: "row",
                                            alignItems: "center",
                                            gap: spacing.smMd,
                                            alignSelf: "flex-start",
                                            minHeight: touchTarget.min,
                                            paddingHorizontal: spacing.sm,
                                        }}
                                    >
                                        <View
                                            style={{
                                                width: 22,
                                                height: 22,
                                                borderRadius: radius.sm,
                                                borderWidth: 2,
                                                borderColor:
                                                    colors.brand.primary,
                                                backgroundColor: keepConnected
                                                    ? colors.brand.primary
                                                    : "transparent",
                                                alignItems: "center",
                                                justifyContent: "center",
                                            }}
                                        >
                                            {keepConnected && (
                                                <Check
                                                    size={14}
                                                    strokeWidth={3}
                                                    color={colors.text.onBrand}
                                                />
                                            )}
                                        </View>
                                        <Text
                                            preset="body.md"
                                            color={colors.text.primary}
                                        >
                                            Rester connecté
                                        </Text>
                                    </ExpressivePressable>
                                </Animated.View>

                                {/* Erreur inline */}
                                {hasError && (
                                    <Animated.View
                                        entering={FadeInDown.duration(
                                            200
                                        ).reduceMotion(ReduceMotion.System)}
                                        accessibilityLiveRegion="polite"
                                        style={{
                                            flexDirection: "row",
                                            alignItems: "center",
                                            gap: spacing.sm,
                                            paddingHorizontal: spacing.md,
                                            paddingVertical: spacing.smMd,
                                            borderRadius: radius.input,
                                            backgroundColor: withAlpha(
                                                colors.state.warning,
                                                tint.soft
                                            ),
                                            borderWidth: 1,
                                            borderColor: withAlpha(
                                                colors.state.warning,
                                                tint.border
                                            ),
                                        }}
                                    >
                                        <AlertCircle
                                            size={iconSize.sm}
                                            color={colors.state.warning}
                                            style={{ flexShrink: 0 }}
                                        />
                                        <Text
                                            preset="body.sm"
                                            color={colors.state.warning}
                                            style={{ flex: 1, minWidth: 0 }}
                                        >
                                            {apiError}
                                        </Text>
                                    </Animated.View>
                                )}

                                {/* Bouton principal pilule expressif */}
                                <Animated.View entering={enter(270)}>
                                    <ExpressivePressable
                                        variant="button"
                                        radiusMorph={[26, radius.input]}
                                        disabled={!canSubmit}
                                        onPress={handleConnect}
                                        onPressIn={() => {
                                            if (!reducedMotion && canSubmit) {
                                                arrowOffset.value = withSpring(
                                                    spacing.xs,
                                                    motion.spring.spatialFast
                                                );
                                            }
                                        }}
                                        onPressOut={() => {
                                            if (!reducedMotion) {
                                                arrowOffset.value = withSpring(
                                                    0,
                                                    motion.spring.spatialSettle
                                                );
                                            }
                                        }}
                                        accessibilityRole="button"
                                        accessibilityState={{
                                            disabled: !canSubmit,
                                            busy: loading,
                                        }}
                                        style={{
                                            marginTop: spacing.xs,
                                            minHeight: 52,
                                            borderRadius: radius.pill,
                                            paddingHorizontal: spacing.lg,
                                            flexDirection: "row",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            gap: spacing.sm,
                                            backgroundColor: canSubmit
                                                ? colors.brand.primary
                                                : withAlpha(
                                                      colors.text.primary,
                                                      tint.stateLayer
                                                  ),
                                        }}
                                    >
                                        {loading ? (
                                            <ActivityIndicator
                                                color={colors.text.secondary}
                                            />
                                        ) : (
                                            <>
                                                <Text
                                                    preset="label.lg"
                                                    emphasized
                                                    color={
                                                        canSubmit
                                                            ? colors.text
                                                                  .onBrand
                                                            : colors.text
                                                                  .secondary
                                                    }
                                                >
                                                    Se connecter
                                                </Text>
                                                <Animated.View
                                                    style={arrowAnimatedStyle}
                                                >
                                                    <ArrowRight
                                                        size={iconSize.sm}
                                                        strokeWidth={2.5}
                                                        color={
                                                            canSubmit
                                                                ? colors.text
                                                                      .onBrand
                                                                : colors.text
                                                                      .secondary
                                                        }
                                                    />
                                                </Animated.View>
                                            </>
                                        )}
                                    </ExpressivePressable>
                                </Animated.View>
                            </View>
                        </View>

                        {/* Pied de page : indépendance + confidentialité */}
                        <SafeAreaView
                            edges={["bottom"]}
                            style={{
                                alignItems: "center",
                                gap: spacing.xs,
                                paddingBottom: spacing.md,
                            }}
                        >
                            <Text
                                preset="body.sm"
                                align="center"
                                color={colors.text.secondary}
                            >
                                Client indépendant non affilié à École Directe
                            </Text>
                            <ExpressivePressable
                                variant="chip"
                                radiusMorph={false}
                                accessibilityRole="link"
                                onPress={() =>
                                    navigation.navigate(
                                        routesNames.auth.privacyPolicy
                                    )
                                }
                                style={{
                                    paddingHorizontal: spacing.smMd,
                                    paddingVertical: spacing.xs,
                                    borderRadius: radius.pill,
                                }}
                            >
                                <Text
                                    preset="label.md"
                                    emphasized
                                    color={colors.brand.primary}
                                >
                                    Politique de confidentialité et CGU
                                </Text>
                            </ExpressivePressable>
                        </SafeAreaView>
                    </ContentFrame>
                </ScrollView>
            </KeyboardAvoidingView>

            <A2fSelectableModal
                visible={modalVisible}
                onClose={toggleModal}
                items={decodedChoices}
                onSelect={handleModalSubmit}
                question={decodedQuestion}
            />
        </View>
    );
}
