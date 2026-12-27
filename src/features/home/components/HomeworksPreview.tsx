import { Text } from "@/components";
import { ProgressBar } from "@/components/progression/ProgressBar";
import { ExpressivePressable, Pill } from "@/components/ui";
import type {
    FormattedDate,
    Homework as HomeworkModel,
    ResolvedHomeworks,
} from "@/features/homeworks/types";
import { useTheme } from "@/hooks/useThemeStore";
import { routesNames } from "@/router/config/routesNames";
import { withAlpha } from "@/themes/color";
import { useResponsive } from "@/themes/responsive";
import { getTintAlpha, radius, spacing } from "@/themes/tokens";
import dynamicBorderRadius from "@/utils/borderRadius";
import { formatFrenchDate } from "@/utils/date";
import { useNavigation } from "@react-navigation/native";
import { useMemo } from "react";
import { View } from "react-native";

interface HomeworksPreviewProps {
    homeworksDatas?: Partial<ResolvedHomeworks>;
}

interface GroupedDateHomeworks {
    date: string;
    homeworks: HomeworkModel[];
    meta?: FormattedDate;
    total: number;
    progress: number;
}

export default function HomeworksPreview({ homeworksDatas }: HomeworksPreviewProps) {
    const navigation = useNavigation<any>();

    const groupedHomeworks = useMemo<GroupedDateHomeworks[]>(() => {
        if (!homeworksDatas) return [];
        const { formatedDates = {}, ...dateGroups } = homeworksDatas;

        return Object.entries(dateGroups)
            .sort(([a], [b]) => new Date(a).getTime() - new Date(b).getTime())
            .map(([date, all]) => {
                const list = Array.isArray(all) ? all : [];
                const todo = list.filter((item) => item.isDone === "todo");
                return {
                    date,
                    homeworks: todo,
                    meta: formatedDates[date],
                    total: list.length,
                    progress: list.length
                        ? (list.length - todo.length) / list.length
                        : 0,
                };
            })
            .filter(({ total }) => total > 0);
    }, [homeworksDatas]);

    if (groupedHomeworks.length === 0) {
        return null;
    }

    return (
        <View style={{ width: "100%", flex: 1, gap: spacing.sectionGap }}>
            {groupedHomeworks.map(({ date, homeworks, meta, total }) => (
                <View key={date} style={{ gap: spacing.tileGap }}>
                    <DateHeader
                        date={date}
                        meta={meta}
                        progress={total > 0 ? 1 - homeworks.length / total : 0}
                    />

                    {homeworks.map((item, index) => (
                        <HomeworkItem
                            key={item.customHomeworkMd5Key ?? `${date}-${item.id}`}
                            homework={item}
                            index={index}
                            countForDate={homeworks.length}
                            onPress={() => {
                                navigation.navigate(
                                    routesNames.client.homeworks.group,
                                    {
                                        screen: routesNames.client.homeworks.details,
                                        params: { homeworksData: item },
                                    }
                                );
                            }}
                        />
                    ))}
                </View>
            ))}
        </View>
    );
}

const DateHeader = ({
    date,
    meta,
    progress,
}: {
    date: string;
    meta?: FormattedDate;
    progress: number;
}) => {
    const { colors, components } = useTheme();
    return (
        <View
            style={{
                paddingHorizontal: spacing.sm,
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                gap: spacing.sm,
            }}
        >
            <Text preset="title.sm" emphasized uppercase oneLine style={{ flex: 1 }}>
                {meta?.long ?? `Pour ${formatFrenchDate(date)}`}
            </Text>
            <ProgressBar
                progression={progress}
                delay={700}
                color={
                    progress === 1
                        ? colors.state.success
                        : components.progressBar.progress
                }
                style={{
                    backgroundColor: components.progressBar.track,
                    width: 64,
                    height: 8,
                }}
            />
        </View>
    );
};

const BORDER_RADIUS_EXT = radius.card;
const BORDER_RADIUS_INT = radius.tile;

const HomeworkItem = ({
    homework,
    index,
    countForDate,
    onPress,
}: {
    homework: HomeworkModel;
    index: number;
    countForDate: number;
    onPress: () => void;
}) => {
    const { colors, isDark } = useTheme();
    const { cardPadH, cardPadV } = useResponsive();
    const tint = getTintAlpha(isDark);
    const accent = homework.discipline.color || colors.brand.primary;
    const previewText = (
        homework.isCustom
            ? homework.homeworksContent.content
            : homework.plainText
    )?.trim();
    const hasPreview = Boolean(previewText);

    return (
        <ExpressivePressable
            variant="card"
            radiusMorph={false}
            accessibilityRole="button"
            onPress={onPress}
            style={[
                {
                    flex: 1,
                    minHeight: hasPreview ? 64 : 48,
                    justifyContent: "center",
                    backgroundColor: homework.isCustom
                        ? withAlpha(colors.brand.primary, tint.soft)
                        : colors.surface.default,
                    borderWidth: homework.isCustom ? 1.5 : 0,
                    borderStyle: homework.isCustom ? "dashed" : "solid",
                    borderColor: homework.isCustom
                        ? withAlpha(colors.brand.primary, tint.border)
                        : "transparent",
                    paddingVertical: cardPadV,
                    paddingHorizontal: cardPadH,
                    gap: hasPreview ? spacing.xxs : 0,
                    ...dynamicBorderRadius(
                        index,
                        countForDate,
                        BORDER_RADIUS_INT,
                        BORDER_RADIUS_EXT
                    ),
                },
            ]}
        >
            <View
                style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: spacing.sm,
                    minWidth: 0,
                }}
            >
                <Text
                    preset="title.md"
                    emphasized
                    uppercase
                    color={accent}
                    style={{ flex: 1, minWidth: 0 }}
                    oneLine
                >
                    {homework.discipline.name}
                </Text>

                {homework.isCustom && (
                    <Pill variant="solid" tone={colors.brand.primary} size="xs">
                        <Text
                            preset="label.sm"
                            emphasized
                            color={colors.text.onBrand}
                        >
                            PERSO
                        </Text>
                    </Pill>
                )}

                {homework.isEvaluation && (
                    <Pill variant="solid" tone={colors.brand.primary} size="xs">
                        <Text
                            preset="label.sm"
                            emphasized
                            color={colors.text.onBrand}
                        >
                            Contrôle
                        </Text>
                    </Pill>
                )}
            </View>

            {hasPreview ? (
                <Text preset="body.sm" oneLine color={colors.text.secondary}>
                    {previewText}
                </Text>
            ) : null}
        </ExpressivePressable>
    );
};
