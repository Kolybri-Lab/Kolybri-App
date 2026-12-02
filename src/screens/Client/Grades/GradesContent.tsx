import { Selector } from "@/components";
import { API } from "@/constants/api/api";
import { useGrades } from "@/features/grades";
import DisciplineGroupItem from "@/features/grades/components/DisciplineGroupItem";
import GradeFlame from "@/features/grades/components/GradeFlame";
import AddGradeModal from "@/features/grades/components/SimulateGradeModal";
import { useGrade } from "@/features/grades/context/GradeContext";
import { useSimulation } from "@/features/grades/hooks/useSimulation";
import Period from "@/features/grades/models/Period";
import type { FormattedPeriod } from "@/features/grades/types";
import { formatGradeText } from "@/features/grades/utils/helpers";
import { useTheme } from "@/hooks/useThemeStore";
import { useUserStore } from "@/hooks/useUserStore";
import { type ComponentType, useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

const SelectorView = Selector as ComponentType<any>;
const DisciplineGroupItemView = DisciplineGroupItem as ComponentType<any>;
const GradeFlameView = GradeFlame as ComponentType<any>;
const AddGradeModalView = AddGradeModal as ComponentType<any>;

export default function GradesContent() {
    const { colors } = useTheme();

    const token = useUserStore((state) => state.token);
    const { data: gradesData, isRefetching, refetch } = useGrades(token);
    const { state, dispatch } = useGrade();
    const [periodes, setPeriodes] = useState<
        Array<{ label: string; value: string; id?: string }>
    >([]);
    const [displayPeriode, setDisplayPeriode] = useState<
        Partial<FormattedPeriod> & Record<string, any>
    >({});
    const [displayPeriodeName, setDisplayPeriodeName] = useState<string>(
        API.DEFAULT_PERIOD_KEY
    );
    const [generalAverage, setGeneralAverage] = useState<number>(0);
    const [globalStreakScore, setGlobalStreakScore] = useState<number>(0);

    const [renderDisciplinesArray, setRenderDisciplineArray] = useState<any[]>([]);
    const [expandedChain, setExpandedChain] = useState<string | null>(null);

    const [simulatedDisciplineCodes, setSimulatedDisciplineCodes] = useState<
        Record<string, any>
    >({});

    useSimulation({
        dispatch,
        displayPeriodeName,
        setSimulatedDisciplineCodes,
        state,
        setRenderDisciplineArray,
        renderDisciplinesArray,
        displayPeriode,
        setDisplayPeriode,
        setGeneralAverage,
    });

    const fetchAndProcessGrades = useCallback(() => {
        try {
            const validPeriodEntries = Object.entries(gradesData).filter(
                ([key, val]) =>
                    key !== "lastGrades" &&
                    key !== "activePeriod" &&
                    val &&
                    typeof val === "object" &&
                    "groups" in val
            ) as Array<[string, FormattedPeriod]>;

            const formattedPeriodes = validPeriodEntries.map(
                ([value, { periodName }]) => ({
                    label: periodName,
                    value,
                })
            );

            setPeriodes(formattedPeriodes);

            const initialPeriodKey =
                (gradesData.activePeriod as { periodCode?: string } | undefined)
                    ?.periodCode ||
                (gradesData[API.DEFAULT_PERIOD_KEY]
                    ? API.DEFAULT_PERIOD_KEY
                    : validPeriodEntries[0]?.[0]);

            if (initialPeriodKey && gradesData[initialPeriodKey]) {
                setDisplayPeriode(gradesData[initialPeriodKey] as FormattedPeriod);
                setDisplayPeriodeName(initialPeriodKey);
            }
        } catch (err) {
            console.error("Error while loading grades:", err);
        }
    }, [gradesData]);

    useEffect(() => {
        if (!gradesData || Object.keys(gradesData).length === 0) return;
        fetchAndProcessGrades();
    }, [gradesData, fetchAndProcessGrades]);

    useEffect(() => {
        if (!displayPeriode || Object.keys(displayPeriode).length === 0) return;

        try {
            setRenderDisciplineArray(flattenDisciplines(displayPeriode.groups));
            setGeneralAverage(
                new Period(
                    displayPeriode,
                    displayPeriodeName
                ).makeGeneralAverage() ?? 0
            );

            setGlobalStreakScore(displayPeriode.globalStreakScore ?? 0);
        } catch (error) {
            console.error("Error when try to load periods:", error);
        }
    }, [displayPeriode, displayPeriodeName]);

    const handleItemPress = useCallback((chain: string) => {
        setExpandedChain((prev) => (prev === chain ? null : chain));
    }, []);

    const styles = createStyles(colors);
    const insets = useSafeAreaInsets();

    return (
        <View style={{ flex: 1 }}>
            <ScrollView
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={isRefetching}
                        onRefresh={refetch}
                        progressViewOffset={insets.top}
                    />
                }
            >
                {periodes.length > 0 && (
                    <SafeAreaView
                        style={{
                            zIndex: 10,
                            marginTop: 20,
                            marginLeft: 20,
                            alignItems: "flex-start",
                        }}
                    >
                        <SelectorView
                            type="dropdown"
                            value={
                                periodes.find(
                                    (p) =>
                                        p.value === displayPeriodeName ||
                                        p.id === displayPeriodeName
                                ) || periodes[0]
                            }
                            onSelect={(item: any) => {
                                const value = item?.value ?? item?.id ?? item;
                                const changedPeriod = gradesData[value];
                                if (
                                    changedPeriod &&
                                    typeof changedPeriod === "object"
                                ) {
                                    setDisplayPeriode(
                                        changedPeriod as FormattedPeriod
                                    );
                                    setDisplayPeriodeName(value);
                                }
                            }}
                            options={periodes}
                            minWidth={200}
                        />
                    </SafeAreaView>
                )}
                <View style={styles.flammesContainer}>
                    <GradeFlameView
                        color="orange"
                        value={globalStreakScore}
                        label="Streak"
                        width="30%"
                    />
                    <GradeFlameView
                        color="purple"
                        value={formatGradeText(generalAverage)}
                        label="Moyenne"
                        width="30%"
                    />
                </View>

                <View
                    style={{
                        gap: 16,
                        paddingHorizontal: 18,
                        marginTop: 30,
                    }}
                >
                    {displayPeriode.groups?.map((group: any, gIndex: number) => (
                        <DisciplineGroupItemView
                            key={`group-${group.libelle || group.name || gIndex}-${gIndex}`}
                            group={group}
                            groupIndex={gIndex}
                            expandedChain={expandedChain}
                            onItemPress={handleItemPress}
                            dispatch={dispatch}
                        />
                    ))}
                </View>
                <View style={{ height: 25 }} />
            </ScrollView>

            <AddGradeModalView
                visible={state.simulation.modalOpen}
                disciplineCodes={simulatedDisciplineCodes}
            />
        </View>
    );
}

function flattenDisciplines(groups: any[] | undefined) {
    const result: any[] = [];

    groups?.forEach((group) => {
        result.push(group);

        if (Array.isArray(group.disciplines)) {
            group.disciplines.forEach((discipline: any) => {
                result.push(discipline);
            });
        }
    });

    return result;
}

const createStyles = (_colors: any) =>
    StyleSheet.create({
        flammesContainer: {
            zIndex: -1,
            marginTop: 10,
            flexDirection: "row",
            gap: "8%",
            alignSelf: "center",
        },
        canardman: {
            position: "absolute",
            top: 12,
            right: -148,
            width: 336,
            height: 336,
            transform: [{ rotate: "5deg" }, { scaleX: -1 }],
            zIndex: -1,
        },
    });

