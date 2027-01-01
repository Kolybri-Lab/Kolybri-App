import { CorruptedDataError } from "@/services/errorNormalizer";
import fetchApi from "@/services/fetchApi";
import type { FetchApiResponse } from "@/types";
import {
    cleanRawText,
    decodeBase64Safe,
    getBasePeriodPrefix,
    getTodayIso,
    isDateInRange,
    makeSubKey,
    parseFrenchNumber,
    parseIsoDateSafe,
    round2,
    splitTeachers,
} from "./format";
import {
    applyBadgesToDisciplines,
    applyStreaksToDisciplines,
    computeWeightedField,
    computeWeightedGradesAverage,
    isValidClassSpread,
} from "./stats";
import type {
    ApiGradesResponse,
    DisciplineGroup,
    Discipline,
    EvalLevel,
    GradesParametrage,
    GradesData,
    Grade,
    Period,
    RawApiDiscipline,
    RawApiGrade,
    RawApiGradesResponse,
    RawApiParametrage,
    RawApiPeriod,
    Skill,
    SubDiscipline,
} from "./types";
import { validateApiGrades } from "./validators";

export interface FetchGradesRawParams {
    token: string;
    userId?: string | number;
    signal?: AbortSignal;
    timeoutMs?: number;
    silent?: boolean;
    skipAuthRefresh?: boolean;
}

export async function fetchGradesRaw({
    token,
    userId,
    signal,
    timeoutMs,
    silent,
    skipAuthRefresh,
}: FetchGradesRawParams): Promise<ApiGradesResponse | null> {
    const gradesResponse = await fetchApi<FetchApiResponse<ApiGradesResponse>>(
        "https://api.ecoledirecte.com/v3/eleves/{USER_ID}/notes.awp?verbe=get&{API_VERSION}",
        {
            headers: { "X-Token": token },
            method: "POST",
            body: {
                anneeScolaire: "",
            },
            userId,
            signal,
            timeoutMs,
            silent,
            skipAuthRefresh,
        }
    );
    if (!gradesResponse || gradesResponse.data === undefined) {
        throw new CorruptedDataError("grades_missing_data", {
            feature: "grades",
        });
    }
    validateApiGrades(gradesResponse.data);
    return gradesResponse.data;
}

// Constants

const DEFAULT_EVAL_LEVELS: Record<string, EvalLevel> = {
    "1": { label: "Non atteints", color: "#EF4444" },
    "2": { label: "Partiellement atteints", color: "#F59E0B" },
    "3": { label: "Atteints", color: "#0070C0" },
    "4": { label: "Dépassés", color: "#10B981" },
};

const GRADE_STATUS_LABELS: Record<string, { short: string; long: string }> = {
    ABS: { short: "Abs", long: "Absent" },
    NE: { short: "NE", long: "Non évalué" },
    DISP: { short: "Disp", long: "Dispensé" },
    EA: { short: "EA", long: "En attente" },
    "N.NOT": { short: "N.Not", long: "Non noté" },
    NN: { short: "N.Not", long: "Non noté" },
    "N.RDU": { short: "N.Rdu", long: "Non rendu" },
    NR: { short: "N.Rdu", long: "Non rendu" },
};

function parseGradeValue(
    rawValue: unknown,
    enLettre: boolean | undefined,
    hasSkills: boolean
): {
    numericValue: number | null;
    rawClean: string;
    statusShort: string | null;
    statusLong: string | null;
    onlySkills: boolean;
} {
    const rawClean = cleanRawText(rawValue);
    const onlySkills = rawClean === "" && hasSkills;
    if (onlySkills) {
        return {
            numericValue: null,
            rawClean,
            statusShort: "Comp.",
            statusLong: "Évaluation par compétences",
            onlySkills: true,
        };
    }

    const numeric = parseFrenchNumber(rawClean);
    if (numeric !== null && !enLettre) {
        return {
            numericValue: numeric,
            rawClean,
            statusShort: null,
            statusLong: null,
            onlySkills: false,
        };
    }

    const upper = rawClean.toUpperCase();
    const known = GRADE_STATUS_LABELS[upper];
    if (known) {
        return {
            numericValue: null,
            rawClean,
            statusShort: known.short,
            statusLong: known.long,
            onlySkills: false,
        };
    }

    if (rawClean.length > 0) {
        return {
            numericValue: numeric,
            rawClean,
            statusShort: numeric === null ? rawClean.slice(0, 6) : null,
            statusLong: numeric === null ? rawClean : null,
            onlySkills: false,
        };
    }

    return {
        numericValue: null,
        rawClean: "",
        statusShort: "—",
        statusLong: "Non renseignée",
        onlySkills: false,
    };
}

function resolveParametrage(raw?: RawApiParametrage): GradesParametrage {
    const evalLevels: Record<string, EvalLevel> = {};
    for (const key of ["1", "2", "3", "4"] as const) {
        const fallback = DEFAULT_EVAL_LEVELS[key];
        const rawLabel = raw?.[`libelleEval${key}`];
        const rawColor = raw?.[`couleurEval${key}`];
        const decodedLabel = decodeBase64Safe(rawLabel);
        const color =
            typeof rawColor === "string" && /^#[0-9a-f]{3,8}$/i.test(rawColor.trim())
                ? rawColor.trim()
                : fallback.color;
        evalLevels[key] = {
            label: decodedLabel || fallback.label,
            color,
        };
    }

    const rawScale = parseFrenchNumber(raw?.moyenneSur);
    return {
        moyenneSur: rawScale && rawScale > 0 ? rawScale : 20,
        showGeneralAverage: raw?.moyenneGenerale === true,
        showRank: raw?.moyenneRang === true,
        showCompetencies: raw?.affichageCompetence !== false,
        evalLevels,
    };
}

// Resolver

function getNotesForPeriod(
    period: RawApiPeriod,
    allNotes: RawApiGrade[],
    isReleve: boolean
): RawApiGrade[] {
    if (period.annuel) return allNotes;

    if (isReleve) {
        const parentPrefix = getBasePeriodPrefix(period.codePeriode);
        const start = cleanRawText(period.dateDebut);
        const end = cleanRawText(period.dateFin);
        return allNotes.filter((n) => {
            if (n.codePeriode === period.codePeriode) return true;
            if (!n.codePeriode.startsWith(parentPrefix)) return false;
            return isDateInRange(cleanRawText(n.date), start, end);
        });
    }

    return allNotes.filter((n) => {
        const cp = n.codePeriode ?? "";
        return cp === period.codePeriode || cp.startsWith(`${period.codePeriode}X`);
    });
}

function buildAppreciations(
    rawDisc: RawApiDiscipline,
    rawParam?: RawApiParametrage
): Array<{ label: string; text: string }> {
    const list = rawDisc.appreciations;
    if (!Array.isArray(list) || list.length === 0) return [];
    const metaList = rawParam?.appreciationsParametrage ?? [];
    const labels = rawParam?.libellesAppreciations ?? [];
    const out: Array<{ label: string; text: string }> = [];

    list.forEach((rawText, idx) => {
        const text = decodeBase64Safe(rawText);
        if (!text) return;
        const label =
            cleanRawText(metaList[idx]?.libelle) ||
            cleanRawText(labels[idx]) ||
            "Appréciation";
        out.push({ label, text });
    });

    return out;
}

function buildGrade(
    rawNote: RawApiGrade,
    idx: number,
    parentName: string,
    subName: string,
    teachers: string[],
    color: string,
    parametrage: GradesParametrage
): Grade {
    const rawSkills = Array.isArray(rawNote.elementsProgramme)
        ? rawNote.elementsProgramme
        : [];
    const parsedVal = parseGradeValue(
        rawNote.valeur,
        rawNote.enLettre,
        rawSkills.length > 0
    );
    const parsedOutOf = parseFrenchNumber(rawNote.noteSur);
    const outOf = parsedOutOf && parsedOutOf > 0 ? parsedOutOf : 20;
    const parsedCoef = parseFrenchNumber(rawNote.coef);
    const coef = parsedCoef !== null && parsedCoef >= 0 ? parsedCoef : 1;

    const skills: Skill[] = rawSkills.map((el, sIdx) => {
        const levelNum = Number(cleanRawText(el.valeur) || 0);
        const levelDef = parametrage.evalLevels[String(levelNum)];
        return {
            id: `${el.idElemProg ?? el.idCompetence ?? sIdx}-${sIdx}`,
            name: cleanRawText(el.libelleCompetence) || "Compétence",
            description: cleanRawText(el.descriptif),
            levelValue: Number.isFinite(levelNum) ? levelNum : 0,
            levelLabel: levelDef?.label ?? "Non évalué",
            levelColor: levelDef?.color ?? "#64748B",
        };
    });

    const qcmTitle =
        rawNote.qcm && typeof rawNote.qcm.titre === "string"
            ? cleanRawText(rawNote.qcm.titre) || null
            : null;

    return {
        id: typeof rawNote.id === "number" ? rawNote.id : -(idx + 1),
        libelle:
            cleanRawText(rawNote.devoir) ||
            cleanRawText(rawNote.typeDevoir) ||
            "Évaluation",
        disciplineCode: cleanRawText(rawNote.codeMatiere),
        disciplineName: parentName,
        subDisciplineCode: cleanRawText(rawNote.codeSousMatiere),
        subDisciplineName: subName,
        periodCode: cleanRawText(rawNote.codePeriode),
        date: cleanRawText(rawNote.date),
        dateSaisie: cleanRawText(rawNote.dateSaisie),
        homeworkType: cleanRawText(rawNote.typeDevoir),
        numericValue: parsedVal.numericValue,
        rawValue: parsedVal.rawClean,
        statusShort: parsedVal.statusShort,
        statusLong: parsedVal.statusLong,
        outOf,
        normalizedOutOf20:
            parsedVal.numericValue !== null && outOf > 0
                ? round2((parsedVal.numericValue / outOf) * 20)
                : null,
        coef,
        notSignificant: Boolean(rawNote.nonSignificatif),
        isBonus: Boolean(rawNote.valeurisee),
        isExam:
            cleanRawText(rawNote.codePeriode).includes("X") ||
            cleanRawText(rawNote.typeDevoir).toLowerCase().includes("examen blanc"),
        onlySkills: parsedVal.onlySkills,
        classAverage: parseFrenchNumber(rawNote.moyenneClasse),
        classMin: parseFrenchNumber(rawNote.minClasse),
        classMax: parseFrenchNumber(rawNote.maxClasse),
        comment: decodeBase64Safe(rawNote.commentaire),
        hasSubjectFile: cleanRawText(rawNote.uncSujet).length > 0,
        hasCorrectionFile: cleanRawText(rawNote.uncCorrige).length > 0,
        qcmTitle,
        skills,
        actionOnStreak: "nothing",
        badges: [],
        teachers,
        disciplineColor: color,
    };
}

function getShortPeriodTag(label?: string): string {
    if (!label) return "";
    const semMatch = /(\d+)\D*semestre/i.exec(label);
    if (semMatch) return `S${semMatch[1]}`;
    const triMatch = /(\d+)\D*trimestre/i.exec(label);
    if (triMatch) return `T${triMatch[1]}`;
    return label.slice(0, 10).trim();
}

function buildDropdownLabel(
    rawPeriod: RawApiPeriod,
    baseLabel: string,
    isReleve: boolean,
    parentLabelByCode: Record<string, string>,
    releveIndexMap: Record<string, number>
): string {
    if (!isReleve) return baseLabel;
    const prefix = getBasePeriodPrefix(rawPeriod.codePeriode);
    const parentTag = getShortPeriodTag(parentLabelByCode[prefix]);
    const index = releveIndexMap[rawPeriod.codePeriode] ?? 1;
    return parentTag ? `Relevé ${index} · ${parentTag}` : `Relevé ${index}`;
}

export function resolveGrades(
    raw: RawApiGradesResponse,
    getColor: (code: string) => string
): GradesData {
    const parametrage = resolveParametrage(raw.parametrage);
    const allNotes = Array.isArray(raw.notes) ? raw.notes : [];
    const rawPeriods = Array.isArray(raw.periodes) ? raw.periodes : [];

    const parentLabelByCode: Record<string, string> = {};
    const releveCountByParent: Record<string, number> = {};
    const releveIndexMap: Record<string, number> = {};

    for (const p of rawPeriods) {
        const isReleve = /R\d+$/i.test(p.codePeriode);
        if (!p.annuel && !isReleve) {
            parentLabelByCode[p.codePeriode] = cleanRawText(p.periode);
        } else if (isReleve) {
            const prefix = getBasePeriodPrefix(p.codePeriode);
            releveCountByParent[prefix] = (releveCountByParent[prefix] ?? 0) + 1;
            releveIndexMap[p.codePeriode] = releveCountByParent[prefix];
        }
    }

    const periods: Period[] = [];
    const periodsByCode: Record<string, Period> = {};

    for (const rawPeriod of rawPeriods) {
        const code = cleanRawText(rawPeriod.codePeriode);
        if (!code) continue;

        const isAnnual = Boolean(rawPeriod.annuel);
        const isReleve = /R\d+$/i.test(code);
        const baseLabel = cleanRawText(rawPeriod.periode) || code;
        const periodNotes = getNotesForPeriod(rawPeriod, allNotes, isReleve);
        const rawDisciplines = rawPeriod.ensembleMatieres?.disciplines ?? [];

        const groups: DisciplineGroup[] = [];
        const groupById: Record<number, DisciplineGroup> = {};
        let currentGroup: DisciplineGroup | null = null;
        let standaloneGroup: DisciplineGroup | null = null;

        const disciplineByCode: Record<string, Discipline> = {};
        const subMetaByKey: Record<string, RawApiDiscipline> = {};

        const ensureStandaloneGroup = () => {
            if (!standaloneGroup) {
                standaloneGroup = {
                    id: `standalone-${code}`,
                    libelle: "Enseignements",
                    isNamedGroup: false,
                    realAverage: null,
                    classAverage: null,
                    minAverage: null,
                    maxAverage: null,
                    disciplines: [],
                };
                groups.push(standaloneGroup);
            }
            return standaloneGroup;
        };

        for (let i = 0; i < rawDisciplines.length; i += 1) {
            const rawDisc = rawDisciplines[i];
            const discCode = cleanRawText(rawDisc.codeMatiere);
            const subCode = cleanRawText(rawDisc.codeSousMatiere);
            const discName =
                cleanRawText(rawDisc.discipline) || discCode || "Matière";

            if (rawDisc.groupeMatiere) {
                const gid = rawDisc.id ?? -(i + 1);
                const group: DisciplineGroup = {
                    id: `group-${code}-${gid}`,
                    libelle: discName,
                    isNamedGroup: true,
                    realAverage: null,
                    classAverage: parseFrenchNumber(rawDisc.moyenneClasse),
                    minAverage: parseFrenchNumber(rawDisc.moyenneMin),
                    maxAverage: parseFrenchNumber(rawDisc.moyenneMax),
                    disciplines: [],
                };
                currentGroup = group;
                if (typeof rawDisc.id === "number") {
                    groupById[rawDisc.id] = group;
                }
                groups.push(group);
                continue;
            }

            if (rawDisc.sousMatiere && subCode) {
                const parent = disciplineByCode[discCode];
                if (parent) {
                    const teachers = (rawDisc.professeurs ?? [])
                        .map((t) => cleanRawText(t.nom))
                        .filter(Boolean);
                    const subEffectif = rawDisc.effectif ?? 0;
                    const subRank =
                        parametrage.showRank &&
                        typeof rawDisc.rang === "number" &&
                        rawDisc.rang > 0 &&
                        subEffectif > 0 &&
                        rawDisc.rang <= subEffectif
                            ? rawDisc.rang
                            : null;
                    const sub: SubDiscipline = {
                        id: rawDisc.id ?? -(i + 1),
                        code: subCode,
                        parentCode: discCode,
                        libelle: discName,
                        realAverage: parseFrenchNumber(rawDisc.moyenne),
                        classAverage: parseFrenchNumber(rawDisc.moyenneClasse),
                        minAverage: parseFrenchNumber(rawDisc.moyenneMin),
                        maxAverage: parseFrenchNumber(rawDisc.moyenneMax),
                        workforce: subEffectif,
                        rank: subRank,
                        teachers,
                        grades: [],
                    };
                    parent.subDisciplines.push(sub);
                    subMetaByKey[makeSubKey(discCode, subCode)] = rawDisc;
                }
                continue;
            }

            const rawCoef = parseFrenchNumber(rawDisc.coef);
            const effectif = rawDisc.effectif ?? 0;
            const rank =
                parametrage.showRank &&
                typeof rawDisc.rang === "number" &&
                rawDisc.rang > 0 &&
                effectif > 0 &&
                rawDisc.rang <= effectif
                    ? rawDisc.rang
                    : null;

            const disc: Discipline = {
                id: rawDisc.id ?? -(i + 1),
                code: discCode,
                libelle: discName,
                color: getColor(discCode),
                coef: rawCoef !== null && rawCoef >= 0 ? rawCoef : 1,
                option: rawDisc.option ?? 0,
                realAverage: parseFrenchNumber(rawDisc.moyenne),
                classAverage: parseFrenchNumber(rawDisc.moyenneClasse),
                minAverage: parseFrenchNumber(rawDisc.moyenneMin),
                maxAverage: parseFrenchNumber(rawDisc.moyenneMax),
                workforce: effectif,
                rank,
                teachers: (rawDisc.professeurs ?? [])
                    .map((t) => cleanRawText(t.nom))
                    .filter(Boolean),
                appreciations: buildAppreciations(rawDisc, raw.parametrage),
                classAppreciation: decodeBase64Safe(rawDisc.appreciationClasse),
                subDisciplines: [],
                grades: [],
                streakCount: 0,
            };

            disciplineByCode[discCode] = disc;

            const explicitGroup =
                rawDisc.idGroupeMatiere && rawDisc.idGroupeMatiere > 0
                    ? groupById[rawDisc.idGroupeMatiere]
                    : undefined;
            if (explicitGroup) {
                explicitGroup.disciplines.push(disc);
            } else if (currentGroup) {
                currentGroup.disciplines.push(disc);
            } else {
                ensureStandaloneGroup().disciplines.push(disc);
            }
        }

        // Attach notes (creating fallback discipline for orphan codes)
        periodNotes.forEach((rawNote, nIdx) => {
            const discCode = cleanRawText(rawNote.codeMatiere);
            const subCode = cleanRawText(rawNote.codeSousMatiere);
            let parent = disciplineByCode[discCode];

            if (!parent) {
                parent = {
                    id: -(10000 + nIdx),
                    code: discCode,
                    libelle:
                        cleanRawText(rawNote.libelleMatiere) || discCode || "Autre",
                    color: getColor(discCode),
                    coef: 1,
                    option: 0,
                    realAverage: null,
                    classAverage: null,
                    minAverage: null,
                    maxAverage: null,
                    workforce: 0,
                    rank: null,
                    teachers: [],
                    appreciations: [],
                    classAppreciation: "",
                    subDisciplines: [],
                    grades: [],
                    streakCount: 0,
                };
                disciplineByCode[discCode] = parent;
                ensureStandaloneGroup().disciplines.push(parent);
            }

            const sub = subCode
                ? parent.subDisciplines.find((s) => s.code === subCode)
                : undefined;
            const subName =
                sub?.libelle ||
                cleanRawText(
                    subMetaByKey[makeSubKey(discCode, subCode)]?.discipline
                ) ||
                subCode;
            const teachers =
                sub && sub.teachers.length > 0 ? sub.teachers : parent.teachers;

            const grade = buildGrade(
                rawNote,
                nIdx,
                parent.libelle,
                subName,
                teachers,
                parent.color,
                parametrage
            );

            parent.grades.push(grade);
            if (sub) {
                sub.grades.push(grade);
            }
        });

        const allDiscs = groups.flatMap((g) => g.disciplines);

        // Compute discipline & sub-discipline averages (preferring weighted calculation)
        for (const d of allDiscs) {
            d.grades.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
            const computed = computeWeightedGradesAverage(
                d.grades,
                parametrage.moyenneSur
            );
            if (computed !== null) {
                d.realAverage = computed;
            }
            for (const sub of d.subDisciplines) {
                sub.grades.sort(
                    (a, b) => b.date.localeCompare(a.date) || b.id - a.id
                );
                const subComputed = computeWeightedGradesAverage(
                    sub.grades,
                    parametrage.moyenneSur
                );
                if (subComputed !== null) {
                    sub.realAverage = subComputed;
                }
            }
        }

        // Compute group averages
        for (const g of groups) {
            g.realAverage = computeWeightedField(
                g.disciplines.map((d) => ({ value: d.realAverage, coef: d.coef }))
            );
            if (g.classAverage === null) {
                g.classAverage = computeWeightedField(
                    g.disciplines.map((d) => ({
                        value: d.classAverage,
                        coef: d.coef,
                    }))
                );
            }
            if (g.minAverage === null) {
                g.minAverage = computeWeightedField(
                    g.disciplines.map((d) => ({ value: d.minAverage, coef: d.coef }))
                );
            }
            if (g.maxAverage === null) {
                g.maxAverage = computeWeightedField(
                    g.disciplines.map((d) => ({ value: d.maxAverage, coef: d.coef }))
                );
            }
        }

        // Streaks & badges on unique top-level disciplines only
        const globalStreakScore = applyStreaksToDisciplines(
            allDiscs,
            parametrage.moyenneSur
        );
        applyBadgesToDisciplines(allDiscs, parametrage.moyenneSur);

        // General average & class spread (guard against bogus ED placeholder numbers)
        const em = rawPeriod.ensembleMatieres;
        const computedGeneral = computeWeightedField(
            allDiscs.map((d) => ({ value: d.realAverage, coef: d.coef }))
        );
        const rawEmGen = parseFrenchNumber(em?.moyenneGenerale);
        const realGeneralAverage =
            computedGeneral !== null
                ? computedGeneral
                : parametrage.showGeneralAverage && rawEmGen !== null && rawEmGen > 0
                  ? rawEmGen
                  : null;

        const emMin = parseFrenchNumber(em?.moyenneMin);
        const emClass = parseFrenchNumber(em?.moyenneClasse);
        const emMax = parseFrenchNumber(em?.moyenneMax);
        const hasEvaluatedDisc = allDiscs.some((d) => d.realAverage !== null);

        const useEmSpread =
            parametrage.showGeneralAverage &&
            hasEvaluatedDisc &&
            isValidClassSpread(emMin, emClass, emMax);

        // Do not approximate period-level class stats from subjects (groups/spés differ by student)
        const classAverage = useEmSpread ? emClass : null;
        const minAverage = useEmSpread ? emMin : null;
        const maxAverage = useEmSpread ? emMax : null;

        const hasAnyAverage = allDiscs.some((d) => d.realAverage !== null);
        // Drop empty Relevé / empty Année periods from dropdown clutter
        if ((isReleve || isAnnual) && periodNotes.length === 0 && !hasAnyAverage) {
            continue;
        }

        const allGradesChronological = allDiscs
            .flatMap((d) => d.grades)
            .sort((a, b) => {
                const pubA = a.dateSaisie || a.date;
                const pubB = b.dateSaisie || b.date;
                return (
                    pubB.localeCompare(pubA) ||
                    b.date.localeCompare(a.date) ||
                    b.id - a.id
                );
            });

        const period: Period = {
            code,
            label: baseLabel,
            dropdownLabel: buildDropdownLabel(
                rawPeriod,
                baseLabel,
                isReleve,
                parentLabelByCode,
                releveIndexMap
            ),
            isAnnual,
            isReleve,
            isExamPeriod: Boolean(rawPeriod.examenBlanc),
            isClosed: Boolean(rawPeriod.cloture),
            dateDebut: cleanRawText(rawPeriod.dateDebut),
            dateFin: cleanRawText(rawPeriod.dateFin),
            dateConseil: parseIsoDateSafe(rawPeriod.dateConseil)
                ? cleanRawText(rawPeriod.dateConseil)
                : null,
            heureConseil: cleanRawText(rawPeriod.heureConseil) || null,
            dateCalcul: cleanRawText(em?.dateCalcul),
            headTeachers: splitTeachers(em?.nomPP),
            principalName: cleanRawText(em?.nomCE),
            councilDecision: decodeBase64Safe(em?.mention || em?.decisionDuConseil),
            realGeneralAverage,
            classAverage,
            minAverage,
            maxAverage,
            globalStreakScore,
            totalGradesCount: allGradesChronological.length,
            groups,
            allGradesChronological,
        };

        periods.push(period);
        periodsByCode[code] = period;
    }

    // Order: main periods, relevés, then annual at the end
    const orderedPeriods = [
        ...periods.filter((p) => !p.isAnnual),
        ...periods.filter((p) => p.isAnnual),
    ];

    const today = getTodayIso();
    const regularPeriods = orderedPeriods.filter((p) => !p.isAnnual && !p.isReleve);
    const inRange = regularPeriods.filter((p) =>
        isDateInRange(today, p.dateDebut, p.dateFin)
    );
    const defaultPeriod =
        inRange.find((p) => !p.isClosed) ??
        inRange[0] ??
        regularPeriods.find(
            (p) => p.totalGradesCount > 0 || p.realGeneralAverage !== null
        ) ??
        regularPeriods[0] ??
        orderedPeriods[0] ??
        null;

    return {
        periods: orderedPeriods,
        periodsByCode,
        defaultPeriodCode: defaultPeriod?.code ?? null,
        parametrage,
    };
}
