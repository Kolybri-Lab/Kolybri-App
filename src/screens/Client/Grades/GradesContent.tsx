import { Selector, Text } from "@/components";
import { BoxMascot, ErrorMascot } from "@/components/svg";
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
import {
    ActivityIndicator,
    RefreshControl,
    ScrollView,
    StyleSheet,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

const SelectorView = Selector as ComponentType<any>;
const DisciplineGroupItemView = DisciplineGroupItem as ComponentType<any>;
const GradeFlameView = GradeFlame as ComponentType<any>;
const AddGradeModalView = AddGradeModal as ComponentType<any>;

export default function GradesContent() {
    const { colors } = useTheme();

    const token = useUserStore((state) => state.token);
    const {
        data: gradesData,
        state: gradesState,
        isRefetching,
        refetch,
    } = useGrades(token);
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

    // Fullscreen loading placeholder (TODO: remplacer par animation dédiée)
    if (gradesState.status === "loading") {
        return (
            <View
                style={{
                    flex: 1,
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 12,
                }}
            >
                <ActivityIndicator size="large" color={colors.brand.primary} />
                <Text preset="body.md" color={colors.text.secondary}>
                    Chargement des notes...
                </Text>
            </View>
        );
    }

    // Fullscreen error placeholder (TODO: remplacer par animation dédiée)
    if (gradesState.status === "error") {
        return (
            <View
                style={{
                    flex: 1,
                    alignItems: "center",
                    justifyContent: "center",
                    paddingHorizontal: 24,
                    gap: 14,
                }}
            >
                <ErrorMascot size={280} />
                <Text preset="heading.section" weight="bold" align="center">
                    Impossible de charger les notes
                </Text>
                <Text preset="body.md" align="center" color={colors.text.secondary}>
                    {gradesState.errorKind === "corrupted"
                        ? "Les données reçues semblent corrompues."
                        : gradesState.error?.message ||
                          "Une erreur est survenue lors du chargement des notes."}
                </Text>
                <TouchableOpacity
                    onPress={() => refetch()}
                    style={{
                        backgroundColor: colors.brand.primary,
                        paddingHorizontal: 20,
                        paddingVertical: 10,
                        borderRadius: 12,
                    }}
                >
                    <Text preset="control.sm" color={colors.text.onBrand}>
                        Réessayer
                    </Text>
                </TouchableOpacity>
            </View>
        );
    }

    // Fullscreen empty placeholder (TODO: remplacer par animation dédiée)
    if (gradesState.status === "empty") {
        return (
            <ScrollView
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={isRefetching}
                        onRefresh={() => {
                            void refetch();
                        }}
                        progressViewOffset={insets.top}
                    />
                }
                contentContainerStyle={{
                    flexGrow: 1,
                    alignItems: "center",
                    justifyContent: "center",
                    paddingHorizontal: 24,
                    gap: 12,
                }}
            >
                <BoxMascot size={280} />
                <Text preset="heading.section" weight="bold" align="center">
                    Aucune note pour le moment
                </Text>
                <Text preset="body.md" align="center" color={colors.text.secondary}>
                    Tes notes apparaîtront ici dès qu'elles seront publiées.
                </Text>
            </ScrollView>
        );
    }

    return (
        <View style={{ flex: 1 }}>
            <ScrollView
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={isRefetching}
                        onRefresh={() => {
                            void refetch();
                        }}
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
                    {Boolean(displayPeriode.periodName) &&
                    (!displayPeriode.groups ||
                        displayPeriode.groups.length === 0) ? (
                        // Demi-screen empty placeholder pour période sans matière/note (TODO: animation)
                        <View
                            style={{
                                paddingVertical: 40,
                                paddingHorizontal: 24,
                                alignItems: "center",
                                justifyContent: "center",
                                gap: 8,
                            }}
                        >
                            <BoxMascot size={220} />
                            <Text preset="cardTitle.md" align="center">
                                Aucune note sur cette période
                            </Text>
                            <Text
                                preset="body.md"
                                align="center"
                                color={colors.text.secondary}
                            >
                                Sélectionne une autre période pour voir tes résultats.
                            </Text>
                        </View>
                    ) : (
                        displayPeriode.groups?.map((group: any, gIndex: number) => (
                            <DisciplineGroupItemView
                                key={`group-${group.libelle || group.name || gIndex}-${gIndex}`}
                                group={group}
                                groupIndex={gIndex}
                                expandedChain={expandedChain}
                                onItemPress={handleItemPress}
                                dispatch={dispatch}
                            />
                        ))
                    )}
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

