import {
    BestGrade,
    EqualToDisciplineAverage,
    MaxGrade,
    UpTheStreak,
    UpperThanClassAverage,
    UpperThanDisciplineAverage,
} from "@/components/svg";
import type { GradeBadgeId } from "@/features/grades/types";
import type { FC } from "react";

const BADGE_SVGS: Record<GradeBadgeId, FC<{ size?: number }>> = {
    max_grade: MaxGrade,
    best_grade: BestGrade,
    upper_than_class_average: UpperThanClassAverage,
    upper_than_discipline_average: UpperThanDisciplineAverage,
    equal_to_discipline_average: EqualToDisciplineAverage,
    up_the_streak: UpTheStreak,
};


export function renderGradeBadgeIcon(badge: GradeBadgeId, size = 16) {
    const Comp = BADGE_SVGS[badge];
    return Comp ? <Comp size={size} /> : null;
}
