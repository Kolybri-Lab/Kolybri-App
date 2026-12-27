import { Text } from "@/components";
import { Pill } from "@/components/ui";
import { FlatDay } from "@/features/timetable";
import { useTheme } from "@/hooks/useThemeStore";
import { spacing } from "@/themes/tokens";
import { useMemo } from "react";
import { View } from "react-native";

interface DaySummaryProps {
    day: FlatDay;
}

export default function DaySummary({ day }: DaySummaryProps) {
    const { infos } = day;
    const { colors } = useTheme();

    const totalCourses = useMemo(() => {
        return (
            day.items.reduce((acc, item) => {
                if (item.kind === "course") {
                    return acc + (Array.isArray(item.data) ? item.data.length : 1);
                }
                return acc;
            }, 0) ?? 0
        );
    }, [day]);

    const isLeaveDay = useMemo(() => {
        const hasCourses = day.items.some((item) => item.kind === "course");
        return (
            !hasCourses &&
            day.items.some(
                (item) => item.kind === "break" && item.data.type === "LEAVE"
            )
        );
    }, [day]);

    if (!infos)
        return (
            <Text preset="title.sm" color={colors.text.secondary}>
                {isLeaveDay
                    ? "Aucun cours trouvé. Tu es libre !"
                    : "Aucune information sur la journée"}
            </Text>
        );

    return (
        <View
            style={{
                flexDirection: "row",
                alignItems: "center",
                flexWrap: "wrap",
                gap: spacing.sm,
            }}
        >
            <Text preset="title.sm" color={colors.text.secondary}>
                {`${totalCourses} cours · ${infos.firstHour} - ${infos.lastHour}`}
            </Text>
            <Pill
                variant={infos.totalCancelled > 0 ? "solid" : "neutral"}
                tone={colors.state.warning}
                size="sm"
            >
                <Text
                    preset="label.md"
                    emphasized
                    color={
                        infos.totalCancelled > 0
                            ? colors.text.onBrand
                            : colors.text.secondary
                    }
                >
                    {`${infos.totalCancelled} annulé${infos.totalCancelled > 1 ? "s" : ""}`}
                </Text>
            </Pill>
            <Pill
                variant={infos.totalEdited > 0 ? "solid" : "neutral"}
                tone={colors.brand.primary}
                size="sm"
            >
                <Text
                    preset="label.md"
                    emphasized
                    color={
                        infos.totalEdited > 0
                            ? colors.text.onBrand
                            : colors.text.secondary
                    }
                >
                    {`${infos.totalEdited} modifié${infos.totalEdited > 1 ? "s" : ""}`}
                </Text>
            </Pill>
        </View>
    );
}

