import { ScreenStack, Selector, Text, TextInput } from "@/components";
import { BoxMascot, ErrorMascot } from "@/components/svg";
import { ContentFrame, ExpressivePressable } from "@/components/ui";
import { useMessaging } from "@/features/messaging";
import { useTheme } from "@/hooks/useThemeStore";
import { useUserStore } from "@/hooks/useUserStore";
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
import dynamicBorderRadius from "@/utils/borderRadius";
import { formatDate } from "@/utils/date";
import { dedupeById } from "@/utils/dedupe";
import { useNavigation } from "@react-navigation/native";
import { Search, X } from "lucide-react-native";
import { useEffect, memo, useCallback, useMemo, useRef, useState } from "react";
import {
    ActivityIndicator,
    RefreshControl,
    ScrollView,
    SectionList,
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

function formatFolderOptionName(label, isCustomFolder = false) {
    const trimmed = String(label || "").trim();
    if (!trimmed) return "Messages";
    if (isCustomFolder) {
        return `Messages ${trimmed}`;
    }
    return `Messages ${trimmed.charAt(0).toLowerCase()}${trimmed.slice(1)}`;
}

const FOLDER_OPTIONS = [
    { id: "received", name: formatFolderOptionName("Reçus") },
    { id: "sent", name: formatFolderOptionName("Envoyés") },
    { id: "draft", name: formatFolderOptionName("Brouillons") },
    { id: "archived", name: formatFolderOptionName("Archivés") },
];

const DAY_MS = 24 * 60 * 60 * 1000;

function formatMonthBucketTitle(date, currentYear) {
    const label = date.toLocaleDateString(
        "fr-FR",
        date.getFullYear() === currentYear
            ? { month: "long" }
            : { month: "long", year: "numeric" }
    );
    return label.charAt(0).toUpperCase() + label.slice(1);
}

function groupMessagesByTime(messages) {
    const now = new Date();
    const currentYear = now.getFullYear();
    const startOfToday = new Date(
        currentYear,
        now.getMonth(),
        now.getDate()
    ).getTime();
    const startOfYesterday = startOfToday - DAY_MS;
    const weekdayOffset = (now.getDay() + 6) % 7; // Monday = 0
    const startOfThisWeek = startOfToday - weekdayOffset * DAY_MS;
    const startOfLastWeek = startOfThisWeek - 7 * DAY_MS;

    const fixedBuckets = new Map([
        ["today", { key: "today", title: "Aujourd'hui", data: [] }],
        ["yesterday", { key: "yesterday", title: "Hier", data: [] }],
        ["this-week", { key: "this-week", title: "Cette semaine", data: [] }],
        ["last-week", { key: "last-week", title: "Semaine dernière", data: [] }],
    ]);
    const monthBuckets = new Map();

    for (const item of messages) {
        const d = new Date(item.date);
        const ts = d.getTime();
        if (ts >= startOfToday) {
            fixedBuckets.get("today").data.push(item);
        } else if (ts >= startOfYesterday) {
            fixedBuckets.get("yesterday").data.push(item);
        } else if (ts >= startOfThisWeek) {
            fixedBuckets.get("this-week").data.push(item);
        } else if (ts >= startOfLastWeek) {
            fixedBuckets.get("last-week").data.push(item);
        } else {
            const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
            let bucket = monthBuckets.get(monthKey);
            if (!bucket) {
                bucket = {
                    key: `month-${monthKey}`,
                    title: formatMonthBucketTitle(d, currentYear),
                    data: [],
                };
                monthBuckets.set(monthKey, bucket);
            }
            bucket.data.push(item);
        }
    }

    const sortedMonths = Array.from(monthBuckets.entries())
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([, bucket]) => bucket);

    return [
        ...Array.from(fixedBuckets.values()).filter((b) => b.data.length > 0),
        ...sortedMonths,
    ];
}

export default function MessagingContent() {
    const token = useUserStore((state) => state.token);
    const navigation = useNavigation();
    const [displayGroup, setDisplayGroup] = useState(FOLDER_OPTIONS[0]);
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
    const { colors } = useTheme();
    const { screenX, headerBtnSize, ms } = useResponsive();
    const reducedMotion = useReducedMotion();
    const stateIllustrationSize = ms(240);

    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [headerWidth, setHeaderWidth] = useState(0);

    const inputRef = useRef(null);
    const searchProgress = useSharedValue(0);
    const searchPressScale = useSharedValue(1);

    useEffect(() => {
        if (!isSearchOpen) return;
        const timer = setTimeout(
            () => {
                inputRef.current?.focus();
            },
            reducedMotion ? 0 : 260
        );
        return () => clearTimeout(timer);
    }, [isSearchOpen, reducedMotion]);

    const messages = useMemo(() => {
        const flat =
            messagingState.data?.flatMap((page) => page[displayGroup.id] || []) ??
            [];
        const deduped = dedupeById(flat);

        const query = searchQuery.trim().toLowerCase();
        if (!query) return deduped;

        return deduped.filter((item) => {
            const senderName = item.sender?.fullName?.toLowerCase() ?? "";
            const subject = item.subject?.toLowerCase() ?? "";
            return senderName.includes(query) || subject.includes(query);
        });
    }, [messagingState.data, displayGroup.id, searchQuery]);

    const sections = useMemo(() => groupMessagesByTime(messages), [messages]);

    const renderMessageItem = useCallback(
        ({ item, index, section }) => (
            <MessageItem
                item={item}
                index={index}
                totalCount={section.data.length}
                navigation={navigation}
                token={token}
                recoveryType={displayGroup.id}
            />
        ),
        [navigation, token, displayGroup.id]
    );

    const renderSectionHeader = useCallback(
        ({ section }) => {
            const isFirst = sections[0]?.key === section.key;
            return (
                <Text
                    preset="title.sm"
                    emphasized
                    uppercase
                    color={colors.text.primary}
                    style={{
                        paddingHorizontal: spacing.sm,
                        marginTop: isFirst ? 0 : spacing.sectionGap,
                        marginBottom: spacing.tileGap,
                    }}
                >
                    {section.title}
                </Text>
            );
        },
        [sections, colors.text.primary]
    );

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
    }, [searchProgress, searchPressScale, reducedMotion]);

    const closeSearch = useCallback(() => {
        inputRef.current?.blur();
        setSearchQuery("");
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
    }, [searchProgress, searchPressScale, reducedMotion]);

    const handleHeaderLayout = useCallback((event) => {
        const nextWidth = event.nativeEvent.layout.width;
        if (nextWidth > 0) {
            setHeaderWidth(nextWidth);
        }
    }, []);

    const selectorWrapStyle = useAnimatedStyle(() => {
        const travel =
            headerWidth > 0
                ? Math.max(40, (headerWidth - headerBtnSize) * 0.35)
                : 48;
        return {
            opacity: interpolate(searchProgress.value, [0, 0.55], [1, 0], "clamp"),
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

    const searchPillStyle = useAnimatedStyle(() => {
        const targetWidth = headerWidth > 0 ? headerWidth : headerBtnSize;
        return {
            width: interpolate(
                searchProgress.value,
                [0, 1],
                [headerBtnSize, targetWidth]
            ),
            height: headerBtnSize,
            borderRadius: headerBtnSize / 2,
            transform: [{ scale: searchPressScale.value }],
        };
    });

    const handleSearchPressIn = useCallback(() => {
        if (reducedMotion || isSearchOpen) return;
        searchPressScale.value = withSpring(0.94, motion.spring.spatialFast);
    }, [searchPressScale, reducedMotion, isSearchOpen]);

    const handleSearchPressOut = useCallback(() => {
        searchPressScale.value = reducedMotion
            ? 1
            : withSpring(1, motion.spring.spatialSettle);
    }, [searchPressScale, reducedMotion]);

    const searchIconStyle = useAnimatedStyle(() => ({
        left: interpolate(
            searchProgress.value,
            [0, 1],
            [(headerBtnSize - iconSize.md) / 2, spacing.md],
            "clamp"
        ),
    }));

    const searchInputLayerStyle = useAnimatedStyle(() => ({
        opacity: interpolate(searchProgress.value, [0.4, 1], [0, 1], "clamp"),
    }));

    const searchCloseStyle = useAnimatedStyle(() => ({
        opacity: interpolate(searchProgress.value, [0.55, 1], [0, 1], "clamp"),
    }));

    const handleLoadMore = () => {
        if (hasNextPage && !isFetchingNextPage && !isLoading) {
            fetchNextPage();
        }
    };

    // Fullscreen loading placeholder (TODO: remplacer par animation dédiée)
    if (messagingState.status === "loading") {
        return (
            <ScreenStack horizontalSpacing={screenX}>
                <View
                    style={{
                        flex: 1,
                        alignItems: "center",
                        justifyContent: "center",
                        gap: spacing.smMd,
                    }}
                >
                    <ActivityIndicator size="large" color={colors.brand.primary} />
                    <Text preset="body.md" color={colors.text.secondary}>
                        Chargement des messages...
                    </Text>
                </View>
            </ScreenStack>
        );
    }

    // Fullscreen error placeholder (TODO: remplacer par animation dédiée)
    if (messagingState.status === "error") {
        return (
            <ScreenStack horizontalSpacing={screenX}>
                <View
                    style={{
                        flex: 1,
                        alignItems: "center",
                        justifyContent: "center",
                        paddingHorizontal: spacing.lg,
                        gap: spacing.smMd,
                    }}
                >
                    <ErrorMascot size={stateIllustrationSize} />
                    <Text preset="title.lg" emphasized align="center">
                        Impossible de charger les messages
                    </Text>
                    <Text
                        preset="body.md"
                        align="center"
                        color={colors.text.secondary}
                    >
                        {messagingState.errorKind === "corrupted"
                            ? "Les données reçues semblent corrompues."
                            : messagingState.error?.message ||
                              "Une erreur est survenue lors du chargement des messages."}
                    </Text>
                    <ExpressivePressable
                        variant="button"
                        rippleColor={colors.text.onBrand}
                        accessibilityRole="button"
                        onPress={() => refetch()}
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
            </ScreenStack>
        );
    }

    // Fullscreen empty placeholder (TODO: remplacer par animation dédiée)
    if (messagingState.status === "empty") {
        return (
            <ScreenStack horizontalSpacing={screenX}>
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    refreshControl={
                        <RefreshControl
                            refreshing={isRefetching}
                            onRefresh={refetch}
                        />
                    }
                    contentContainerStyle={{
                        flexGrow: 1,
                        alignItems: "center",
                        justifyContent: "center",
                        paddingHorizontal: spacing.lg,
                        gap: spacing.smMd,
                    }}
                >
                    <BoxMascot size={stateIllustrationSize} />
                    <Text preset="title.lg" emphasized align="center">
                        Aucun message pour le moment
                    </Text>
                    <Text
                        preset="body.md"
                        align="center"
                        color={colors.text.secondary}
                    >
                        Ta boîte de réception est vide.
                    </Text>
                </ScrollView>
            </ScreenStack>
        );
    }

    return (
        <ScreenStack horizontalSpacing={0}>
            <ContentFrame style={{ flex: 1, paddingHorizontal: screenX }}>
                <SafeAreaView edges={["top"]}>
                    <View
                        onLayout={handleHeaderLayout}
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
                                selectorWrapStyle,
                            ]}
                        >
                            <Selector
                                type="dropdown"
                                options={FOLDER_OPTIONS}
                                value={displayGroup}
                                onSelect={(item) => setDisplayGroup(item)}
                                minWidth={200}
                            />
                        </Animated.View>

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
                                    searchInputLayerStyle,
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
                                    placeholder="Nom de prof. ou sujet..."
                                    placeholderTextColor={colors.text.secondary}
                                    returnKeyType="search"
                                    onChangeText={setSearchQuery}
                                    value={searchQuery}
                                />
                                <Animated.View style={searchCloseStyle}>
                                    <ExpressivePressable
                                        variant="icon"
                                        radiusMorph={[
                                            headerBtnSize / 2,
                                            radius.input,
                                        ]}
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

                            {!isSearchOpen ? (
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
                            ) : null}
                        </Animated.View>
                    </View>
                </SafeAreaView>
                <SectionList
                    sections={sections}
                    keyExtractor={(item) => item.id.toString()}
                    stickySectionHeadersEnabled={false}
                    renderSectionHeader={renderSectionHeader}
                    renderItem={renderMessageItem}
                    onEndReached={handleLoadMore}
                    onEndReachedThreshold={0.5}
                    style={{ flex: 1 }}
                    refreshControl={
                        <RefreshControl
                            refreshing={isRefetching}
                            onRefresh={refetch}
                        />
                    }
                    showsVerticalScrollIndicator={false}
                    ListEmptyComponent={
                        // Demi-screen empty placeholder (recherche sans résultat OU dossier/catégorie vide) (TODO: animation)
                        <View
                            style={{
                                paddingVertical: spacing.xxl,
                                paddingHorizontal: spacing.lg,
                                alignItems: "center",
                                justifyContent: "center",
                                gap: spacing.sm,
                            }}
                        >
                            <BoxMascot size={ms(200)} />
                            {searchQuery.trim().length > 0 ? (
                                <>
                                    <Text
                                        preset="title.md"
                                        emphasized
                                        align="center"
                                    >
                                        Aucun résultat
                                    </Text>
                                    <Text
                                        preset="body.md"
                                        align="center"
                                        color={colors.text.secondary}
                                    >
                                        Aucun message ne correspond à « {searchQuery}{" "}
                                        ».
                                    </Text>
                                </>
                            ) : (
                                <Text
                                    preset="title.md"
                                    align="center"
                                    color={colors.text.secondary}
                                >
                                    {displayGroup.id === "received"
                                        ? "Aucun message reçu"
                                        : displayGroup.id === "sent"
                                          ? "Aucun message envoyé"
                                          : displayGroup.id === "draft"
                                            ? "Aucun message brouillon"
                                            : displayGroup.id === "archived"
                                              ? "Aucun message archivé"
                                              : `Aucun message dans le dossier ${displayGroup.name}`}
                                </Text>
                            )}
                        </View>
                    }
                    ListFooterComponent={
                        <View>
                            {isFetchingNextPage ? (
                                <ActivityIndicator size="small" />
                            ) : null}
                            <View style={{ height: spacing.xl }} />
                        </View>
                    }
                />
            </ContentFrame>
        </ScreenStack>
    );
}

const MessageItem = memo(
    ({ item, index, totalCount, navigation, token, recoveryType }) => {
        const { colors, isDark } = useTheme();
        const tint = getTintAlpha(isDark);
        const { cardPadH, cardPadV } = useResponsive();
        const isUnread = !item.read;

        return (
            <ExpressivePressable
                variant="card"
                radiusMorph={false}
                accessibilityRole="button"
                accessibilityLabel={`${isUnread ? "Non lu, " : ""}${item.sender.fullName}, ${item.subject}`}
                onPress={() =>
                    navigation.navigate(routesNames.client.messaging.details, {
                        token: token,
                        message: item,
                        recoveryType,
                    })
                }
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
                <View
                    style={{
                        width: 40,
                        height: 40,
                        borderRadius: radius.pill,
                        backgroundColor: isUnread
                            ? colors.brand.primary
                            : withAlpha(colors.brand.primary, tint.soft),
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                    }}
                >
                    <Text
                        preset="label.lg"
                        emphasized
                        color={isUnread ? colors.text.onBrand : colors.brand.primary}
                    >
                        {item.sender.initials ?? "??"}
                    </Text>
                </View>

                <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
                    <View
                        style={{
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: spacing.sm,
                        }}
                    >
                        <Text
                            preset="title.md"
                            emphasized
                            uppercase
                            oneLine
                            style={{ flex: 1, minWidth: 0 }}
                        >
                            {item.sender.fullName}
                        </Text>
                        <View
                            style={{
                                flexDirection: "row",
                                alignItems: "center",
                                gap: spacing.xs,
                                flexShrink: 0,
                            }}
                        >
                            <Text
                                oneLine
                                preset="body.sm"
                                color={colors.text.secondary}
                            >
                                {formatDate(new Date(item.date), "fullDate")}
                            </Text>
                            {!item.read && (
                                <View
                                    style={{
                                        width: 8,
                                        height: 8,
                                        backgroundColor: colors.brand.primary,
                                        borderRadius: radius.pill,
                                    }}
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
