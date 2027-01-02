import { ScreenStack, Selector, Text, TextInput } from "@/components";
import { BoxMascot, ErrorMascot } from "@/components/svg";
import { ContentFrame, ExpressivePressable } from "@/components/ui";
import { useMessaging } from "@/features/messaging";
import { useTheme } from "@/hooks/useThemeStore";
import { useUserStore } from "@/hooks/useUserStore";
import { routesNames } from "@/router/config/routesNames";
import { useResponsive } from "@/themes/responsive";
import { iconSize, motion, radius, spacing, touchTarget } from "@/themes/tokens";
import dynamicBorderRadius from "@/utils/borderRadius";
import { formatDate } from "@/utils/date";
import { dedupeById } from "@/utils/dedupe";

import { useNavigation } from "@react-navigation/native";
import Search from "lucide-react-native/icons/search";
import X from "lucide-react-native/icons/x";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
    ActivityIndicator,
    FlatList,
    RefreshControl,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";

import Animated, {
    Easing,
    interpolate,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withSpring,
    withTiming,
} from "react-native-reanimated";

import { SafeAreaView } from "react-native-safe-area-context";

// Constants

const FOLDER_OPTIONS = [
    { id: "received", name: "Reçus" },
    { id: "sent", name: "Envoyés" },
    { id: "draft", name: "Brouillons" },
    { id: "archived", name: "Archivés" },
];

const SEARCH_PLACEHOLDER = "Nom de prof. ou sujet...";

// Main component

export default function MessagingContent() {
    const token = useUserStore((state) => state.token);
    const navigation = useNavigation();

    const [displayGroup, setDisplayGroup] = useState(FOLDER_OPTIONS[0]);
    const [searchQuery, setSearchQuery] = useState("");

    const {
        state: messagingState,
        isLoading,
        isFetchingNextPage,
        hasNextPage,
        fetchNextPage,
        refetch,
        isRefetching,
    } = useMessaging(token, {
        typeOfRecovery: displayGroup.id,
        itemsPerPage: 20,
    });

    const { screenX, ms } = useResponsive();

    // -------------------------------------------------------------------------

    const messages = useMemo(() => {
        const items =
            messagingState.data?.flatMap((page) => page[displayGroup.id] ?? []) ??
            [];

        const query = searchQuery.trim().toLowerCase();

        return dedupeById(items).filter((item) => {
            if (!query) return true;

            const sender = item.sender?.fullName?.toLowerCase() ?? "";
            const subject = item.subject?.toLowerCase() ?? "";

            return sender.includes(query) || subject.includes(query);
        });
    }, [messagingState.data, displayGroup.id, searchQuery]);

    const handleLoadMore = useCallback(() => {
        if (!hasNextPage || isFetchingNextPage || isLoading) return;

        fetchNextPage();
    }, [hasNextPage, isFetchingNextPage, isLoading, fetchNextPage]);

    if (messagingState.status === "loading") {
        return <LoadingState />;
    }

    if (messagingState.status === "error") {
        return (
            <ErrorState
                error={messagingState.error}
                errorKind={messagingState.errorKind}
                onRetry={refetch}
            />
        );
    }

    const header = (
        <MessagingHeader
            selectedFolder={displayGroup}
            onSelectFolder={setDisplayGroup}
            searchQuery={searchQuery}
            onChangeSearch={setSearchQuery}
        />
    );

    if (messagingState.status === "empty") {
        return (
            <ScreenStack horizontalSpacing={screenX}>
                {header}

                <EmptyState onRefresh={refetch} refreshing={isRefetching} />
            </ScreenStack>
        );
    }

    return (
        <ScreenStack horizontalSpacing={0}>
            <ContentFrame style={{ flex: 1, paddingHorizontal: screenX }}>
                {header}

                <MessageList
                    messages={messages}
                    searchQuery={searchQuery}
                    displayGroup={displayGroup}
                    navigation={navigation}
                    token={token}
                    isFetchingNextPage={isFetchingNextPage}
                    isRefetching={isRefetching}
                    onRefresh={refetch}
                    onLoadMore={handleLoadMore}
                    emptyIllustrationSize={ms(200)}
                />
            </ContentFrame>
        </ScreenStack>
    );
}

// MessagingHeader

const MessagingHeader = memo(
    ({ selectedFolder, onSelectFolder, searchQuery, onChangeSearch }) => {
        const { colors } = useTheme();
        const { headerBtnSize } = useResponsive();
        const reducedMotion = useReducedMotion();

        const [isSearchOpen, setIsSearchOpen] = useState(false);
        const [headerWidth, setHeaderWidth] = useState(0);

        const inputRef = useRef(null);

        const searchProgress = useSharedValue(0);
        const searchPressScale = useSharedValue(1);

        // Focus search input when the animation finishes.

        useEffect(() => {
            if (!isSearchOpen) return;

            const timer = setTimeout(
                () => inputRef.current?.focus(),
                reducedMotion ? 0 : 260
            );

            return () => clearTimeout(timer);
        }, [isSearchOpen, reducedMotion]);

        const openSearch = useCallback(() => {
            setIsSearchOpen(true);

            searchPressScale.value = reducedMotion
                ? 1
                : withSpring(1, motion.spring.spatialSettle);

            searchProgress.value = reducedMotion
                ? 1
                : withTiming(1, {
                      duration: 280,
                      easing: Easing.out(Easing.cubic),
                  });
        }, [reducedMotion, searchPressScale, searchProgress]);

        const closeSearch = useCallback(() => {
            inputRef.current?.blur();
            onChangeSearch("");
            setIsSearchOpen(false);

            searchPressScale.value = reducedMotion
                ? 1
                : withSpring(1, motion.spring.spatialSettle);

            searchProgress.value = reducedMotion
                ? 0
                : withTiming(0, {
                      duration: 240,
                      easing: Easing.out(Easing.cubic),
                  });
        }, [onChangeSearch, reducedMotion, searchPressScale, searchProgress]);

        const handleSearchPressIn = useCallback(() => {
            if (reducedMotion || isSearchOpen) return;

            searchPressScale.value = withSpring(0.94, motion.spring.spatialFast);
        }, [reducedMotion, isSearchOpen, searchPressScale]);

        const handleSearchPressOut = useCallback(() => {
            searchPressScale.value = reducedMotion
                ? 1
                : withSpring(1, motion.spring.spatialSettle);
        }, [reducedMotion, searchPressScale]);

        const handleLayout = useCallback((event) => {
            const width = event.nativeEvent.layout.width;

            if (width > 0) setHeaderWidth(width);
        }, []);

        const selectorStyle = useAnimatedStyle(() => {
            const travel = headerWidth
                ? Math.max(40, (headerWidth - headerBtnSize) * 0.35)
                : 48;

            return {
                opacity: interpolate(
                    searchProgress.value,
                    [0, 0.55],
                    [1, 0],
                    "clamp"
                ),
                transform: [
                    {
                        translateX: interpolate(
                            searchProgress.value,
                            [0, 1],
                            [0, -travel],
                            "clamp"
                        ),
                    },
                ],
            };
        });

        const searchPillStyle = useAnimatedStyle(() => ({
            width: interpolate(
                searchProgress.value,
                [0, 1],
                [headerBtnSize, headerWidth || headerBtnSize]
            ),
            height: headerBtnSize,
            borderRadius: headerBtnSize / 2,
            transform: [{ scale: searchPressScale.value }],
        }));

        const searchIconStyle = useAnimatedStyle(() => ({
            left: interpolate(
                searchProgress.value,
                [0, 1],
                [(headerBtnSize - iconSize.md) / 2, spacing.md],
                "clamp"
            ),
        }));

        const searchInputStyle = useAnimatedStyle(() => ({
            opacity: interpolate(searchProgress.value, [0.4, 1], [0, 1], "clamp"),
        }));

        const searchCloseStyle = useAnimatedStyle(() => ({
            opacity: interpolate(searchProgress.value, [0.55, 1], [0, 1], "clamp"),
        }));

        return (
            <SafeAreaView edges={["top"]}>
                <View
                    onLayout={handleLayout}
                    style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: spacing.sm,
                        marginTop: spacing.md,
                        marginBottom: spacing.lg,
                        minHeight: headerBtnSize,
                        position: "relative",
                    }}
                >
                    {/* Folder selector */}

                    <Animated.View
                        pointerEvents={isSearchOpen ? "none" : "auto"}
                        style={[
                            {
                                flex: 1,
                                minWidth: 0,
                                flexDirection: "row",
                                alignItems: "center",
                                paddingRight: headerBtnSize + spacing.sm,
                                zIndex: 10,
                            },
                            selectorStyle,
                        ]}
                    >
                        <Selector
                            type="dropdown"
                            options={FOLDER_OPTIONS}
                            value={selectedFolder}
                            onSelect={onSelectFolder}
                            minWidth={200}
                        />
                    </Animated.View>

                    {/* Animated search */}

                    <Animated.View
                        style={[
                            {
                                position: "absolute",
                                right: 0,
                                height: headerBtnSize,
                                backgroundColor: colors.surface.default,
                                overflow: "hidden",
                                justifyContent: "center",
                                zIndex: 20,
                            },
                            searchPillStyle,
                        ]}
                    >
                        {/* Search icon */}

                        <Animated.View
                            pointerEvents="none"
                            style={[
                                {
                                    position: "absolute",
                                    width: iconSize.md,
                                    height: iconSize.md,
                                    alignItems: "center",
                                    justifyContent: "center",
                                },
                                searchIconStyle,
                            ]}
                        >
                            <Search
                                size={iconSize.md}
                                strokeWidth={2.2}
                                color={
                                    isSearchOpen
                                        ? colors.text.secondary
                                        : colors.brand.primary
                                }
                            />
                        </Animated.View>

                        {/* Input */}

                        <Animated.View
                            pointerEvents={isSearchOpen ? "auto" : "none"}
                            style={[
                                {
                                    flex: 1,
                                    flexDirection: "row",
                                    alignItems: "center",
                                    paddingLeft:
                                        spacing.md + iconSize.md + spacing.sm,
                                    paddingRight: spacing.xs,
                                },
                                searchInputStyle,
                            ]}
                        >
                            <TextInput
                                ref={inputRef}
                                editable={isSearchOpen}
                                style={{
                                    flex: 1,
                                    height: headerBtnSize,
                                    paddingVertical: 0,
                                    includeFontPadding: true,
                                    textAlignVertical: "center",
                                    color: colors.text.primary,
                                }}
                                placeholder={SEARCH_PLACEHOLDER}
                                placeholderTextColor={colors.text.secondary}
                                returnKeyType="search"
                                value={searchQuery}
                                onChangeText={onChangeSearch}
                            />

                            <Animated.View style={searchCloseStyle}>
                                <ExpressivePressable
                                    variant="icon"
                                    haptic="none"
                                    radiusMorph={[headerBtnSize / 2, radius.input]}
                                    onPress={closeSearch}
                                    hitSlop={spacing.xs}
                                    accessibilityRole="button"
                                    accessibilityLabel="Fermer la recherche"
                                    style={{
                                        width: headerBtnSize - spacing.sm,
                                        height: headerBtnSize - spacing.sm,
                                        borderRadius: radius.pill,
                                        alignItems: "center",
                                        justifyContent: "center",
                                    }}
                                >
                                    <X
                                        size={iconSize.sm}
                                        color={colors.text.secondary}
                                    />
                                </ExpressivePressable>
                            </Animated.View>
                        </Animated.View>

                        {/* Open search button */}

                        {!isSearchOpen && (
                            <ExpressivePressable
                                variant="icon"
                                radiusMorph={[headerBtnSize / 2, radius.input]}
                                onPress={openSearch}
                                onPressIn={handleSearchPressIn}
                                onPressOut={handleSearchPressOut}
                                hitSlop={spacing.xs}
                                accessibilityRole="button"
                                accessibilityLabel="Rechercher dans les messages"
                                style={StyleSheet.absoluteFill}
                            />
                        )}
                    </Animated.View>
                </View>
            </SafeAreaView>
        );
    }
);

// --

function LoadingState() {
    const { colors } = useTheme();
    const { screenX } = useResponsive();

    return (
        <ScreenStack horizontalSpacing={screenX}>
            <View style={styles.centeredState}>
                <ActivityIndicator size="large" color={colors.brand.primary} />

                <Text preset="body.md" color={colors.text.secondary}>
                    Chargement des messages...
                </Text>
            </View>
        </ScreenStack>
    );
}

// --

function ErrorState({ error, errorKind, onRetry }) {
    const { colors } = useTheme();
    const { screenX, ms } = useResponsive();

    const description =
        errorKind === "corrupted"
            ? "Les données reçues semblent corrompues."
            : error?.message ||
              "Une erreur est survenue lors du chargement des messages.";

    return (
        <ScreenStack horizontalSpacing={screenX}>
            <View style={styles.centeredState}>
                <ErrorMascot size={ms(240)} />

                <Text preset="title.lg" emphasized align="center">
                    Impossible de charger les messages
                </Text>

                <Text preset="body.md" align="center" color={colors.text.secondary}>
                    {description}
                </Text>

                <ExpressivePressable
                    variant="button"
                    rippleColor={colors.text.onBrand}
                    accessibilityRole="button"
                    onPress={onRetry}
                    style={[
                        styles.retryButton,
                        { backgroundColor: colors.brand.primary },
                    ]}
                >
                    <Text preset="label.lg" emphasized color={colors.text.onBrand}>
                        Réessayer
                    </Text>
                </ExpressivePressable>
            </View>
        </ScreenStack>
    );
}

// --

function EmptyState({ onRefresh, refreshing }) {
    const { colors } = useTheme();
    const { ms } = useResponsive();

    return (
        <ScrollView
            showsVerticalScrollIndicator={false}
            refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
            contentContainerStyle={styles.emptyState}
        >
            <BoxMascot size={ms(240)} />

            <Text preset="title.lg" emphasized align="center">
                Aucun message pour le moment
            </Text>

            <Text preset="body.md" align="center" color={colors.text.secondary}>
                Ta boîte de réception est vide.
            </Text>
        </ScrollView>
    );
}

// MessageList

const MessageList = memo(
    ({
        messages,
        searchQuery,
        displayGroup,
        navigation,
        token,
        isFetchingNextPage,
        isRefetching,
        onRefresh,
        onLoadMore,
        emptyIllustrationSize,
    }) => {
        const { colors } = useTheme();

        const renderItem = useCallback(
            ({ item, index }) => (
                <MessageItem
                    item={item}
                    index={index}
                    totalCount={messages.length}
                    navigation={navigation}
                    token={token}
                    recoveryType={displayGroup.id}
                />
            ),
            [messages.length, navigation, token, displayGroup.id]
        );

        const emptyMessage =
            {
                received: "Aucun message reçu",
                sent: "Aucun message envoyé",
                draft: "Aucun message brouillon",
                archived: "Aucun message archivé",
            }[displayGroup.id] ??
            `Aucun message dans le dossier ${displayGroup.name}`;

        return (
            <FlatList
                data={messages}
                keyExtractor={(item) => item.id.toString()}
                renderItem={renderItem}
                onEndReached={onLoadMore}
                onEndReachedThreshold={0.5}
                style={{ flex: 1 }}
                refreshControl={
                    <RefreshControl
                        refreshing={isRefetching}
                        onRefresh={onRefresh}
                    />
                }
                showsVerticalScrollIndicator={false}
                ListEmptyComponent={
                    <View style={styles.listEmpty}>
                        <BoxMascot size={emptyIllustrationSize} />

                        {searchQuery.trim() ? (
                            <>
                                <Text preset="title.md" emphasized align="center">
                                    Aucun résultat
                                </Text>

                                <Text
                                    preset="body.md"
                                    align="center"
                                    color={colors.text.secondary}
                                >
                                    Aucun message ne correspond à « {searchQuery} ».
                                </Text>
                            </>
                        ) : (
                            <Text
                                preset="title.md"
                                align="center"
                                color={colors.text.secondary}
                            >
                                {emptyMessage}
                            </Text>
                        )}
                    </View>
                }
                ListFooterComponent={
                    <View>
                        {isFetchingNextPage && <ActivityIndicator size="small" />}

                        <View style={{ height: spacing.xl }} />
                    </View>
                }
            />
        );
    }
);

// MessageItem

const MessageItem = memo(
    ({ item, index, totalCount, navigation, token, recoveryType }) => {
        const { colors } = useTheme();
        const { cardPadH, cardPadV } = useResponsive();

        const isUnread = !item.read;

        const handlePress = useCallback(() => {
            navigation.navigate(routesNames.client.messaging.details, {
                token,
                message: item,
                recoveryType,
            });
        }, [navigation, token, item, recoveryType]);

        return (
            <ExpressivePressable
                variant="card"
                radiusMorph={false}
                accessibilityRole="button"
                accessibilityLabel={`${isUnread ? "Non lu, " : ""}${item.sender.fullName}, ${item.subject}`}
                onPress={handlePress}
                style={{
                    backgroundColor: colors.surface.default,
                    minHeight: 64,
                    marginTop: index === 0 ? 0 : spacing.tileGap,
                    paddingVertical: cardPadV,
                    paddingHorizontal: cardPadH,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: spacing.smMd,
                    ...dynamicBorderRadius(
                        index,
                        totalCount,
                        radius.tile,
                        radius.card
                    ),
                }}
            >
                {/* Sender avatar */}

                <View
                    style={[
                        styles.avatar,
                        { backgroundColor: colors.brand.primary },
                    ]}
                >
                    <Text preset="label.lg" emphasized color={colors.text.onBrand}>
                        {item.sender.initials ?? "??"}
                    </Text>
                </View>

                {/* Message information */}

                <View style={styles.messageContent}>
                    <View style={styles.messageHeader}>
                        <Text
                            preset="title.md"
                            emphasized
                            uppercase
                            oneLine
                            style={{ flex: 1, minWidth: 0 }}
                        >
                            {item.sender.fullName}
                        </Text>

                        <View style={styles.messageMetadata}>
                            <Text
                                oneLine
                                preset="body.sm"
                                color={colors.text.secondary}
                            >
                                {formatDate(new Date(item.date), "fullDate")}
                            </Text>

                            {isUnread && (
                                <View
                                    style={[
                                        styles.unreadIndicator,
                                        { backgroundColor: colors.brand.primary },
                                    ]}
                                />
                            )}
                        </View>
                    </View>

                    <Text
                        preset="body.sm"
                        color={
                            item.read ? colors.text.secondary : colors.text.primary
                        }
                        oneLine
                    >
                        {item.subject}
                    </Text>
                </View>
            </ExpressivePressable>
        );
    }
);

// Shared styles

const styles = StyleSheet.create({
    centeredState: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: spacing.lg,
        gap: spacing.smMd,
    },

    retryButton: {
        paddingHorizontal: spacing.mdLg,
        paddingVertical: spacing.smMd,
        minHeight: touchTarget.min,
        borderRadius: radius.input,
        alignItems: "center",
        justifyContent: "center",
    },

    emptyState: {
        flexGrow: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: spacing.lg,
        gap: spacing.smMd,
    },

    listEmpty: {
        paddingVertical: spacing.xxl,
        paddingHorizontal: spacing.lg,
        alignItems: "center",
        justifyContent: "center",
        gap: spacing.sm,
    },

    avatar: {
        width: 40,
        height: 40,
        borderRadius: radius.pill,
        backgroundColor: "transparent",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
    },

    messageContent: {
        flex: 1,
        minWidth: 0,
        gap: spacing.xxs,
    },

    messageHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: spacing.sm,
    },

    messageMetadata: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.xs,
        flexShrink: 0,
    },

    unreadIndicator: {
        width: 8,
        height: 8,
        borderRadius: radius.pill,
    },
});
