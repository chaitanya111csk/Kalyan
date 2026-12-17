import {
  AgreedAnkItem,
  AnalysisMethodId,
  AnalysisPeriod,
  AnalysisSettingsRecord,
  BacktestMetrics,
  DigitCandidate,
  DigitScoreDetail,
  GameResultRecord,
  HalfPredictionComparison,
  JodiCandidate,
  Method1Analysis,
  Method2Analysis,
  Method2Signal,
  PannaCategory,
  PredictionPerformance,
  PredictionSet,
  RankWiseRow,
  ReferenceJodiEntry,
  ReferencePannaEntry,
  StatItem,
} from '../types/kalyan';
import {
  DEFAULT_JODI_FAMILIES,
  classifyPanna,
  getDefaultReferencePannas,
  getJodiFamilyName,
} from './references';

export type CompletedGameResultRecord = GameResultRecord & {
  close_number: number;
  close_panna_type: PannaCategory;
  close_panna_family: number;
};

export function isCompleteResult(r: GameResultRecord): r is CompletedGameResultRecord {
  return (
    r.result_stage !== 'open_declared' &&
    r.close_number !== null &&
    r.close_number >= 0 &&
    r.close_number <= 9 &&
    /^\d{3}$/.test(r.close_panna) &&
    /^\d{2}$/.test(r.jodi)
  );
}

export function sortResultsChronologically(results: GameResultRecord[]): GameResultRecord[] {
  return [...results].sort((a, b) => a.date.localeCompare(b.date));
}

export function getCompletedResults(results: GameResultRecord[]): CompletedGameResultRecord[] {
  return sortResultsChronologically(results).filter(isCompleteResult);
}

export function filterResultsByPeriod(
  results: GameResultRecord[],
  period: AnalysisPeriod,
  customStart?: string,
  customEnd?: string
): CompletedGameResultRecord[] {
  const sorted = getCompletedResults(results);
  if (period === 'all') return sorted;
  if (period === 'custom') {
    return sorted.filter((r) => {
      if (customStart && r.date < customStart) return false;
      if (customEnd && r.date > customEnd) return false;
      return true;
    });
  }
  const n = Number(period);
  if (!Number.isFinite(n) || n <= 0) return sorted;
  return sorted.slice(-n);
}

function buildStatItems(
  keys: string[],
  occurrencesMap: Map<string, number[]>,
  sortedResults: GameResultRecord[],
  labelResolver?: (key: string) => string
): StatItem[] {
  const total = sortedResults.length;
  const items: StatItem[] = [];

  for (const key of keys) {
    const indices = occurrencesMap.get(key) || [];
    const count = indices.length;
    const percentage = total > 0 ? (count / total) * 100 : 0;
    const lastIdx = count > 0 ? indices[count - 1] : null;
    const lastDate = lastIdx !== null ? sortedResults[lastIdx].date : null;
    const recordsSinceLast = lastIdx !== null ? total - 1 - lastIdx : null;

    let avgGap: number | null = null;
    let maxGap: number | null = null;
    if (count >= 2) {
      const gaps: number[] = [];
      for (let i = 1; i < indices.length; i++) {
        gaps.push(indices[i] - indices[i - 1]);
      }
      const sumGaps = gaps.reduce((acc, g) => acc + g, 0);
      avgGap = Number((sumGaps / gaps.length).toFixed(2));
      maxGap = Math.max(...gaps);
    }

    items.push({
      key,
      label: labelResolver ? labelResolver(key) : key,
      count,
      percentage: Number(percentage.toFixed(2)),
      lastDate,
      recordsSinceLast,
      avgGap,
      maxGap,
    });
  }

  return items;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function computeMethod1Analysis(
  rawResults: GameResultRecord[],
  customJodis?: Map<string, ReferenceJodiEntry>
): Method1Analysis {
  const sorted = getCompletedResults(rawResults);
  const total = sorted.length;

  const openOcc = new Map<string, number[]>();
  const closeOcc = new Map<string, number[]>();
  const jodiOcc = new Map<string, number[]>();
  const pannaOcc = new Map<string, number[]>();
  const singlePannaOcc = new Map<string, number[]>();
  const doublePannaOcc = new Map<string, number[]>();
  const triplePannaOcc = new Map<string, number[]>();
  const pannaFamOcc = new Map<string, number[]>();
  const jodiFamOcc = new Map<string, number[]>();
  const halfRedIndices: number[] = [];
  const fullRedIndices: number[] = [];

  const openToCloseMatrix: Record<number, Record<number, number>> = {};
  for (let o = 0; o <= 9; o++) {
    openToCloseMatrix[o] = {};
    for (let c = 0; c <= 9; c++) {
      openToCloseMatrix[o][c] = 0;
    }
  }

  let openRepeatCount = 0;
  let closeRepeatCount = 0;
  let jodiRepeatCount = 0;
  let closeToNextOpenMatchCount = 0;
  let sameJodiFamilyStreakMax = 0;
  let currentFamStreak = 0;
  let prevFam = '';

  const dayBuckets: Record<string, CompletedGameResultRecord[]> = {
    Mon: [],
    Tue: [],
    Wed: [],
    Thu: [],
    Fri: [],
    Sat: [],
    Sun: [],
  };

  const pushOcc = (map: Map<string, number[]>, key: string, idx: number) => {
    const arr = map.get(key);
    if (arr) arr.push(idx);
    else map.set(key, [idx]);
  };

  sorted.forEach((r, idx) => {
    const openKey = String(r.open_number);
    const closeKey = String(r.close_number);
    const jFam = getJodiFamilyName(r.jodi, customJodis);

    pushOcc(openOcc, openKey, idx);
    pushOcc(closeOcc, closeKey, idx);
    pushOcc(jodiOcc, r.jodi, idx);

    pushOcc(pannaOcc, r.open_panna, idx);
    pushOcc(pannaOcc, r.close_panna, idx);

    const openCat = r.open_panna_type || classifyPanna(r.open_panna);
    const closeCat = r.close_panna_type || classifyPanna(r.close_panna);

    if (openCat === 'Single') pushOcc(singlePannaOcc, r.open_panna, idx);
    else if (openCat === 'Double') pushOcc(doublePannaOcc, r.open_panna, idx);
    else pushOcc(triplePannaOcc, r.open_panna, idx);

    if (closeCat === 'Single') pushOcc(singlePannaOcc, r.close_panna, idx);
    else if (closeCat === 'Double') pushOcc(doublePannaOcc, r.close_panna, idx);
    else pushOcc(triplePannaOcc, r.close_panna, idx);

    pushOcc(pannaFamOcc, String(r.open_panna_family), idx);
    pushOcc(pannaFamOcc, String(r.close_panna_family), idx);
    pushOcc(jodiFamOcc, jFam, idx);

    if (jFam === 'Half Red') halfRedIndices.push(idx);
    if (jFam === 'Full Red') fullRedIndices.push(idx);

    openToCloseMatrix[r.open_number][r.close_number] =
      (openToCloseMatrix[r.open_number][r.close_number] || 0) + 1;

    if (idx > 0) {
      const prev = sorted[idx - 1];
      if (prev.open_number === r.open_number) openRepeatCount++;
      if (prev.close_number === r.close_number) closeRepeatCount++;
      if (prev.jodi === r.jodi) jodiRepeatCount++;
      if (prev.close_number === r.open_number) closeToNextOpenMatchCount++;
    }

    if (jFam === prevFam) {
      currentFamStreak++;
    } else {
      currentFamStreak = 1;
      prevFam = jFam;
    }
    if (currentFamStreak > sameJodiFamilyStreakMax) {
      sameJodiFamilyStreakMax = currentFamStreak;
    }

    const dt = new Date(`${r.date}T00:00:00Z`);
    const dayName = WEEKDAYS[dt.getUTCDay()];
    if (dayBuckets[dayName]) {
      dayBuckets[dayName].push(r);
    }
  });

  const digitKeys = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
  const allJodiKeys = Array.from({ length: 100 }, (_, i) => String(i).padStart(2, '0'));
  const allJodiFamKeys = Object.keys(DEFAULT_JODI_FAMILIES);

  const openDigits = buildStatItems(digitKeys, openOcc, sorted, (k) => `Open ${k}`);
  const closeDigits = buildStatItems(digitKeys, closeOcc, sorted, (k) => `Close ${k}`);
  const jodis = buildStatItems(allJodiKeys, jodiOcc, sorted);

  const sortByCountDesc = (a: StatItem, b: StatItem) => b.count - a.count || a.key.localeCompare(b.key);
  const sortByMissingDesc = (a: StatItem, b: StatItem) => {
    const aGap = a.recordsSinceLast ?? Number.MAX_SAFE_INTEGER;
    const bGap = b.recordsSinceLast ?? Number.MAX_SAFE_INTEGER;
    return bGap - aGap || a.key.localeCompare(b.key);
  };

  const pannas = buildStatItems(Array.from(pannaOcc.keys()), pannaOcc, sorted).sort(sortByCountDesc);
  const singlePannas = buildStatItems(Array.from(singlePannaOcc.keys()), singlePannaOcc, sorted).sort(sortByCountDesc);
  const doublePannas = buildStatItems(Array.from(doublePannaOcc.keys()), doublePannaOcc, sorted).sort(sortByCountDesc);
  const triplePannas = buildStatItems(Array.from(triplePannaOcc.keys()), triplePannaOcc, sorted).sort(sortByCountDesc);
  const pannaFamilies = buildStatItems(digitKeys, pannaFamOcc, sorted, (k) => `Family ${k}`);
  const jodiFamilies = buildStatItems(allJodiFamKeys, jodiFamOcc, sorted).sort(sortByCountDesc);

  const redMap = new Map<string, number[]>([
    ['Half Red', halfRedIndices],
    ['Full Red', fullRedIndices],
  ]);
  const redStats = buildStatItems(['Half Red', 'Full Red'], redMap, sorted);

  const dayWiseStats = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => {
    const rows = dayBuckets[day];
    if (rows.length === 0) {
      return { day, total: 0, topOpen: null, topClose: null, topJodi: null };
    }
    const oCounts = new Map<number, number>();
    const cCounts = new Map<number, number>();
    const jCounts = new Map<string, number>();
    for (const row of rows) {
      oCounts.set(row.open_number, (oCounts.get(row.open_number) || 0) + 1);
      cCounts.set(row.close_number, (cCounts.get(row.close_number) || 0) + 1);
      jCounts.set(row.jodi, (jCounts.get(row.jodi) || 0) + 1);
    }
    const topOpen = Array.from(oCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    const topClose = Array.from(cCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    const topJodi = Array.from(jCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    return { day, total: rows.length, topOpen, topClose, topJodi };
  });

  return {
    sampleSize: total,
    dateRange: {
      start: total > 0 ? sorted[0].date : null,
      end: total > 0 ? sorted[total - 1].date : null,
    },
    openDigits: [...openDigits].sort(sortByCountDesc),
    closeDigits: [...closeDigits].sort(sortByCountDesc),
    jodis: [...jodis].sort(sortByCountDesc),
    pannas,
    singlePannas,
    doublePannas,
    triplePannas,
    pannaFamilies: [...pannaFamilies].sort(sortByCountDesc),
    jodiFamilies,
    redCategories: {
      halfRed: redStats[0],
      fullRed: redStats[1],
    },
    openToCloseMatrix,
    consecutivePatterns: {
      openRepeatCount,
      closeRepeatCount,
      jodiRepeatCount,
      closeToNextOpenMatchCount,
      sameJodiFamilyStreakMax,
    },
    dayWiseStats,
    missingOpenDigits: [...openDigits].sort(sortByMissingDesc),
    missingJodisTop: [...jodis].sort(sortByMissingDesc).slice(0, 20),
    recurringCombinations: jodis.filter((j) => j.count >= 2).sort(sortByCountDesc).slice(0, 20),
  };
}

export function computeMethod2Analysis(
  rawResults: GameResultRecord[],
  settings?: Partial<AnalysisSettingsRecord>,
  customJodis?: Map<string, ReferenceJodiEntry>
): Method2Analysis {
  const sorted = getCompletedResults(rawResults);
  const n = sorted.length;
  const minRequired = settings?.min_records_for_ai ?? 15;
  const ewmaAlpha = settings?.ewma_alpha ?? 0.15;
  const markovAlpha = settings?.markov_smoothing ?? 1.0;

  if (n < minRequired) {
    return {
      sufficientData: false,
      minimumRequired: minRequired,
      sampleSize: n,
      confidenceTier: 'Insufficient Data',
      modelAgreementRatio: 0,
      summary: `Insufficient historical data (${n} of minimum ${minRequired} records required) to run Markov, Bayesian, EWMA, and sequence models without fabricating signals.`,
      signals: [],
      openScores: [],
      closeScores: [],
      jodiFamilyMomentum: [],
      sequenceMatches: [],
      weekdayAnomalies: [],
    };
  }

  // 1. Markov transition matrix: prev close -> next open, and prev open -> next close
  const closeToNextOpenCounts: number[][] = Array.from({ length: 10 }, () => Array(10).fill(0));
  const openToNextCloseCounts: number[][] = Array.from({ length: 10 }, () => Array(10).fill(0));
  const prevCloseTotals = Array(10).fill(0);
  const prevOpenTotals = Array(10).fill(0);

  for (let i = 1; i < n; i++) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    closeToNextOpenCounts[prev.close_number][curr.open_number]++;
    prevCloseTotals[prev.close_number]++;
    openToNextCloseCounts[prev.open_number][curr.close_number]++;
    prevOpenTotals[prev.open_number]++;
  }

  const lastRecord = sorted[n - 1];
  const lastClose = lastRecord.close_number;
  const lastOpen = lastRecord.open_number;

  // 2. Bayesian Dirichlet-Multinomial + EWMA + Recent Drift Z-Score
  const openCounts = Array(10).fill(0);
  const closeCounts = Array(10).fill(0);
  const recentWindowSize = Math.min(15, Math.max(5, Math.floor(n * 0.3)));
  const recentStartIdx = n - recentWindowSize;
  const recentOpenCounts = Array(10).fill(0);
  const recentCloseCounts = Array(10).fill(0);

  const ewmaOpen = Array(10).fill(0.1);
  const ewmaClose = Array(10).fill(0.1);

  sorted.forEach((r, idx) => {
    openCounts[r.open_number]++;
    closeCounts[r.close_number]++;
    if (idx >= recentStartIdx) {
      recentOpenCounts[r.open_number]++;
      recentCloseCounts[r.close_number]++;
    }
    for (let d = 0; d <= 9; d++) {
      ewmaOpen[d] = ewmaAlpha * (r.open_number === d ? 1 : 0) + (1 - ewmaAlpha) * ewmaOpen[d];
      ewmaClose[d] = ewmaAlpha * (r.close_number === d ? 1 : 0) + (1 - ewmaAlpha) * ewmaClose[d];
    }
  });

  const buildDigitScores = (isOpen: boolean): DigitScoreDetail[] => {
    const counts = isOpen ? openCounts : closeCounts;
    const recentCounts = isOpen ? recentOpenCounts : recentCloseCounts;
    const ewma = isOpen ? ewmaOpen : ewmaClose;
    const transRow = isOpen ? closeToNextOpenCounts[lastClose] : openToNextCloseCounts[lastOpen];
    const transTotal = isOpen ? prevCloseTotals[lastClose] : prevOpenTotals[lastOpen];

    const scores: DigitScoreDetail[] = [];

    for (let d = 0; d <= 9; d++) {
      const markovProb = (transRow[d] + markovAlpha) / (transTotal + 10 * markovAlpha);
      const bayesianPosterior = (counts[d] + 1) / (n + 10);
      const credibleStd = Math.sqrt(
        (bayesianPosterior * (1 - bayesianPosterior)) / (n + 11)
      );
      const bayesianCredibleWidth = Number((2 * 1.96 * credibleStd).toFixed(4));

      const longTermShare = counts[d] / n;
      const recentShare = recentCounts[d] / recentWindowSize;
      const expectedStd = Math.sqrt(
        Math.max(0.01, longTermShare * (1 - longTermShare)) / recentWindowSize
      );
      const driftZScore = Number(((recentShare - longTermShare) / expectedStd).toFixed(2));

      // Normalize composite score cleanly in 0..100 scale
      const compositeScore = Number(
        (
          (markovProb * 0.35 +
            bayesianPosterior * 0.25 +
            ewma[d] * 0.25 +
            Math.max(0, 0.1 + driftZScore * 0.03) * 0.15) *
          100 *
          2.2
        ).toFixed(2)
      );

      let agreement = 0;
      const reasons: string[] = [];
      if (markovProb > 0.115) {
        agreement++;
        reasons.push(
          `Markov transition from prior ${isOpen ? `Close ${lastClose}` : `Open ${lastOpen}`} yields ${(markovProb * 100).toFixed(1)}%`
        );
      }
      if (bayesianPosterior > 0.105) {
        agreement++;
        reasons.push(
          `Bayesian posterior ${(bayesianPosterior * 100).toFixed(1)}% (±${(credibleStd * 196).toFixed(1)}%)`
        );
      }
      if (ewma[d] > 0.115) {
        agreement++;
        reasons.push(`EWMA short-term momentum ${(ewma[d] * 100).toFixed(1)}%`);
      }
      if (driftZScore >= 0.75) {
        agreement++;
        reasons.push(`Recent ${recentWindowSize}-record drift z-score +${driftZScore}`);
      }
      if (reasons.length === 0) {
        reasons.push(`Near baseline uniform prior (~${(bayesianPosterior * 100).toFixed(1)}%)`);
      }

      scores.push({
        digit: d,
        markovProb: Number(markovProb.toFixed(4)),
        bayesianPosterior: Number(bayesianPosterior.toFixed(4)),
        bayesianCredibleWidth,
        ewmaScore: Number(ewma[d].toFixed(4)),
        driftZScore,
        compositeScore,
        modelAgreementCount: agreement,
        reasons,
      });
    }

    return scores.sort((a, b) => b.compositeScore - a.compositeScore);
  };

  const openScores = buildDigitScores(true);
  const closeScores = buildDigitScores(false);

  // 3. Jodi Family Momentum
  const jodiFamilyMomentum = Object.keys(DEFAULT_JODI_FAMILIES)
    .map((family) => {
      let allCount = 0;
      let recCount = 0;
      sorted.forEach((r, idx) => {
        if (getJodiFamilyName(r.jodi, customJodis) === family) {
          allCount++;
          if (idx >= recentStartIdx) recCount++;
        }
      });
      const longTermShare = Number(((allCount / n) * 100).toFixed(2));
      const recentShare = Number(((recCount / recentWindowSize) * 100).toFixed(2));
      return {
        family,
        recentShare,
        longTermShare,
        delta: Number((recentShare - longTermShare).toFixed(2)),
      };
    })
    .sort((a, b) => b.delta - a.delta);

  // 4. Sequence Similarity (3-draw pattern matching, only when n >= 30)
  const sequenceMatches: Method2Analysis['sequenceMatches'] = [];
  if (n >= 30) {
    const targetSeq = sorted.slice(-3);
    for (let i = 0; i <= n - 5; i++) {
      let sim = 0;
      for (let k = 0; k < 3; k++) {
        const hist = sorted[i + k];
        const curr = targetSeq[k];
        if (hist.open_number === curr.open_number) sim += 0.35;
        if (hist.close_number === curr.close_number) sim += 0.35;
        if (
          getJodiFamilyName(hist.jodi, customJodis) ===
          getJodiFamilyName(curr.jodi, customJodis)
        ) {
          sim += 0.3;
        }
      }
      const normSim = Number((sim / 3).toFixed(2));
      if (normSim >= 0.45) {
        sequenceMatches.push({
          matchedAtDate: sorted[i + 2].date,
          nextDate: sorted[i + 3].date,
          nextJodi: sorted[i + 3].jodi,
          similarityScore: normSim,
        });
      }
    }
    sequenceMatches.sort((a, b) => b.similarityScore - a.similarityScore);
  }

  // 5. Day-of-week check (only when weekday sample >= 5)
  const weekdayAnomalies: Method2Analysis['weekdayAnomalies'] = [];
  const weekdayMap = new Map<string, GameResultRecord[]>();
  for (const r of sorted) {
    const day = WEEKDAYS[new Date(`${r.date}T00:00:00Z`).getUTCDay()];
    const arr = weekdayMap.get(day) || [];
    arr.push(r);
    weekdayMap.set(day, arr);
  }
  for (const [day, list] of weekdayMap.entries()) {
    if (list.length >= 5) {
      const counts = new Map<number, number>();
      list.forEach((r) => counts.set(r.open_number, (counts.get(r.open_number) || 0) + 1));
      const top = Array.from(counts.entries()).sort((a, b) => b[1] - a[1])[0];
      if (top && top[1] / list.length >= 0.25) {
        weekdayAnomalies.push({
          day,
          sampleSize: list.length,
          note: `Open ${top[0]} appeared ${top[1]}/${list.length} times (${((top[1] / list.length) * 100).toFixed(0)}%) on ${day}`,
        });
      }
    }
  }

  const signals: Method2Signal[] = [];
  const topOpen = openScores[0];
  const topClose = closeScores[0];

  if (topOpen) {
    signals.push({
      id: 'sig-open-markov',
      title: `Open ${topOpen.digit} multi-model composite`,
      category: 'markov',
      strength: topOpen.modelAgreementCount >= 3 ? 'strong' : topOpen.modelAgreementCount >= 2 ? 'moderate' : 'weak',
      reason: topOpen.reasons.join('; '),
      metric: `Score ${topOpen.compositeScore}`,
    });
  }
  if (topClose) {
    signals.push({
      id: 'sig-close-bayesian',
      title: `Close ${topClose.digit} posterior & transition signal`,
      category: 'bayesian',
      strength: topClose.modelAgreementCount >= 3 ? 'strong' : topClose.modelAgreementCount >= 2 ? 'moderate' : 'weak',
      reason: topClose.reasons.join('; '),
      metric: `Score ${topClose.compositeScore}`,
    });
  }
  if (jodiFamilyMomentum[0] && jodiFamilyMomentum[0].delta > 2) {
    signals.push({
      id: 'sig-family-drift',
      title: `${jodiFamilyMomentum[0].family} upward window shift`,
      category: 'drift',
      strength: jodiFamilyMomentum[0].delta >= 6 ? 'strong' : 'moderate',
      reason: `Recent ${recentWindowSize}-draw share (${jodiFamilyMomentum[0].recentShare}%) exceeds baseline (${jodiFamilyMomentum[0].longTermShare}%)`,
      metric: `+${jodiFamilyMomentum[0].delta}%`,
    });
  }
  if (sequenceMatches.length > 0) {
    signals.push({
      id: 'sig-seq-match',
      title: `${sequenceMatches.length} historical 3-draw sequence match(es)`,
      category: 'sequence',
      strength: sequenceMatches[0].similarityScore >= 0.65 ? 'strong' : 'moderate',
      reason: `Closest match on ${sequenceMatches[0].matchedAtDate} was followed by Jodi ${sequenceMatches[0].nextJodi}`,
      metric: `${Math.round(sequenceMatches[0].similarityScore * 100)}% sim`,
    });
  }

  const maxAgree = Math.max(topOpen?.modelAgreementCount ?? 0, topClose?.modelAgreementCount ?? 0);
  const modelAgreementRatio = Number(((maxAgree / 4) * 100).toFixed(0));
  const confidenceTier: Method2Analysis['confidenceTier'] =
    n < 25
      ? 'Low Sample Dispersion'
      : maxAgree >= 3
        ? 'High Signal Agreement'
        : 'Moderate Signal Alignment';

  return {
    sufficientData: true,
    minimumRequired: minRequired,
    sampleSize: n,
    confidenceTier,
    modelAgreementRatio,
    summary: `Analyzed ${n} chronological records across Markov transitions, Bayesian Dirichlet posteriors, EWMA (α=${ewmaAlpha}), and window drift. Top Open signal: ${topOpen?.digit ?? '—'}; Top Close signal: ${topClose?.digit ?? '—'}.`,
    signals,
    openScores,
    closeScores,
    jodiFamilyMomentum,
    sequenceMatches: sequenceMatches.slice(0, 6),
    weekdayAnomalies,
  };
}

function getRelatedPannasForDigit(
  digit: number,
  results: GameResultRecord[],
  customPannas?: Map<string, ReferencePannaEntry>
): Array<{ panna: string; category: PannaCategory; historicalCount: number }> {
  const pannaCounts = new Map<string, number>();
  for (const r of results) {
    pannaCounts.set(r.open_panna, (pannaCounts.get(r.open_panna) || 0) + 1);
    if (/^\d{3}$/.test(r.close_panna)) {
      pannaCounts.set(r.close_panna, (pannaCounts.get(r.close_panna) || 0) + 1);
    }
  }
  const refList = customPannas
    ? Array.from(customPannas.values()).filter((p) => p.number === digit)
    : getDefaultReferencePannas().filter((p) => p.number === digit);

  return refList
    .map((p) => ({
      panna: p.panna,
      category: p.category,
      historicalCount: pannaCounts.get(p.panna) || 0,
    }))
    .sort((a, b) => b.historicalCount - a.historicalCount || a.panna.localeCompare(b.panna))
    .slice(0, 6);
}

export function generatePredictions(
  allResults: GameResultRecord[],
  method: AnalysisMethodId,
  period: AnalysisPeriod,
  settings?: Partial<AnalysisSettingsRecord>,
  customJodis?: Map<string, ReferenceJodiEntry>,
  customPannas?: Map<string, ReferencePannaEntry>
): PredictionSet {
  const sorted = filterResultsByPeriod(allResults, period);
  const n = sorted.length;
  const lastRecordDate = n > 0 ? sorted[n - 1].date : null;
  const generatedAt = new Date().toISOString();

  const minForMethod1 = 5;
  const minForMethod2 = settings?.min_records_for_ai ?? 15;

  if (method === 'method1' && n < minForMethod1) {
    return {
      method,
      generatedAt,
      lastRecordDate,
      recordsUsed: n,
      analysisPeriod: period,
      sufficientData: false,
      insufficientReason: `At least ${minForMethod1} historical records are needed for Method 1 statistical frequency ranking (currently ${n}).`,
      jodis: [],
      opens: [],
      closes: [],
    };
  }

  if ((method === 'method2' || method === 'combined') && n < minForMethod2) {
    return {
      method,
      generatedAt,
      lastRecordDate,
      recordsUsed: n,
      analysisPeriod: period,
      sufficientData: false,
      insufficientReason: `Method 2 requires at least ${minForMethod2} records for Bayesian/Markov modeling (currently ${n}). Switch to Method 1 or add more historical records.`,
      jodis: [],
      opens: [],
      closes: [],
    };
  }

  const m1 = computeMethod1Analysis(sorted, customJodis);
  const recent7 = sorted.slice(-7);

  const buildMethod1Set = (): {
    jodis: JodiCandidate[];
    opens: DigitCandidate[];
    closes: DigitCandidate[];
  } => {
    const scoreDigitM1 = (s: StatItem, isOpen: boolean) => {
      const recCount = recent7.filter((r) => (isOpen ? r.open_number : r.close_number) === Number(s.key)).length;
      const baseShare = s.percentage;
      const recShare = (recCount / Math.max(1, recent7.length)) * 100;
      return Number((baseShare * 0.65 + recShare * 0.35).toFixed(2));
    };

    const opens: DigitCandidate[] = [...m1.openDigits]
      .map((s) => {
        const digit = Number(s.key);
        const rel = getRelatedPannasForDigit(digit, sorted, customPannas);
        const catCounts: Record<PannaCategory, number> = { Single: 0, Double: 0, Triple: 0 };
        rel.forEach((p) => (catCounts[p.category] += p.historicalCount));
        const recCount = recent7.filter((r) => r.open_number === digit).length;
        return {
          digit,
          relatedPannas: rel,
          pannaCategoriesCount: catCounts,
          historicalCount: s.count,
          recentCount: recCount,
          lastOccurrence: s.lastDate,
          analyticalScore: scoreDigitM1(s, true),
          signals: [
            `${s.count} historical hits (${s.percentage}%)`,
            `${recCount} hit(s) in last 7 draws`,
          ],
          uncertaintyLabel: n < 20 ? 'High Variance (Small Sample)' : 'Empirical Frequency Score',
        };
      })
      .filter((d) => d.historicalCount > 0)
      .sort((a, b) => b.analyticalScore - a.analyticalScore)
      .slice(0, 2);

    const closes: DigitCandidate[] = [...m1.closeDigits]
      .map((s) => {
        const digit = Number(s.key);
        const rel = getRelatedPannasForDigit(digit, sorted, customPannas);
        const catCounts: Record<PannaCategory, number> = { Single: 0, Double: 0, Triple: 0 };
        rel.forEach((p) => (catCounts[p.category] += p.historicalCount));
        const recCount = recent7.filter((r) => r.close_number === digit).length;
        return {
          digit,
          relatedPannas: rel,
          pannaCategoriesCount: catCounts,
          historicalCount: s.count,
          recentCount: recCount,
          lastOccurrence: s.lastDate,
          analyticalScore: scoreDigitM1(s, false),
          signals: [
            `${s.count} historical hits (${s.percentage}%)`,
            `${recCount} hit(s) in last 7 draws`,
          ],
          uncertaintyLabel: n < 20 ? 'High Variance (Small Sample)' : 'Empirical Frequency Score',
        };
      })
      .filter((d) => d.historicalCount > 0)
      .sort((a, b) => b.analyticalScore - a.analyticalScore)
      .slice(0, 2);

    const famShareMap = new Map(m1.jodiFamilies.map((f) => [f.key, f.percentage]));
    const jodis: JodiCandidate[] = m1.jodis
      .filter((j) => j.count > 0)
      .map((j) => {
        const family = getJodiFamilyName(j.key, customJodis);
        const recCount = recent7.filter((r) => r.jodi === j.key).length;
        const oDigit = Number(j.key[0]);
        const cDigit = Number(j.key[1]);
        const oToC = m1.openToCloseMatrix[oDigit]?.[cDigit] || 0;
        const famPct = famShareMap.get(family) || 0;
        const score = Number((j.percentage * 2.5 + recCount * 4 + famPct * 0.35 + oToC * 1.2).toFixed(2));
        return {
          jodi: j.key,
          family,
          historicalCount: j.count,
          recentCount: recCount,
          lastOccurrence: j.lastDate,
          recordsSinceLast: j.recordsSinceLast,
          analyticalScore: score,
          modelAgreement: 'Method 1 Only',
          uncertaintyLabel: j.count <= 1 ? 'Low Occurrence Support' : 'Historical Frequency',
          reasons: [
            `${j.count} occurrence(s) (${j.percentage}%)`,
            `${family} share ${famPct}%`,
          ],
        };
      })
      .sort((a, b) => b.analyticalScore - a.analyticalScore)
      .slice(0, 8);

    return { jodis, opens, closes };
  };

  if (method === 'method1') {
    const res = buildMethod1Set();
    return {
      method,
      generatedAt,
      lastRecordDate,
      recordsUsed: n,
      analysisPeriod: period,
      sufficientData: true,
      ...res,
    };
  }

  const m2 = computeMethod2Analysis(sorted, settings, customJodis);

  const buildMethod2Set = (): {
    jodis: JodiCandidate[];
    opens: DigitCandidate[];
    closes: DigitCandidate[];
  } => {
    const opens: DigitCandidate[] = m2.openScores.slice(0, 2).map((s) => {
      const rel = getRelatedPannasForDigit(s.digit, sorted, customPannas);
      const catCounts: Record<PannaCategory, number> = { Single: 0, Double: 0, Triple: 0 };
      rel.forEach((p) => (catCounts[p.category] += p.historicalCount));
      const histItem = m1.openDigits.find((x) => Number(x.key) === s.digit);
      const recCount = recent7.filter((r) => r.open_number === s.digit).length;
      return {
        digit: s.digit,
        relatedPannas: rel,
        pannaCategoriesCount: catCounts,
        historicalCount: histItem?.count ?? 0,
        recentCount: recCount,
        lastOccurrence: histItem?.lastDate ?? null,
        analyticalScore: s.compositeScore,
        signals: s.reasons,
        uncertaintyLabel: `CI ±${(s.bayesianCredibleWidth * 50).toFixed(1)}% · ${m2.confidenceTier}`,
      };
    });

    const closes: DigitCandidate[] = m2.closeScores.slice(0, 2).map((s) => {
      const rel = getRelatedPannasForDigit(s.digit, sorted, customPannas);
      const catCounts: Record<PannaCategory, number> = { Single: 0, Double: 0, Triple: 0 };
      rel.forEach((p) => (catCounts[p.category] += p.historicalCount));
      const histItem = m1.closeDigits.find((x) => Number(x.key) === s.digit);
      const recCount = recent7.filter((r) => r.close_number === s.digit).length;
      return {
        digit: s.digit,
        relatedPannas: rel,
        pannaCategoriesCount: catCounts,
        historicalCount: histItem?.count ?? 0,
        recentCount: recCount,
        lastOccurrence: histItem?.lastDate ?? null,
        analyticalScore: s.compositeScore,
        signals: s.reasons,
        uncertaintyLabel: `CI ±${(s.bayesianCredibleWidth * 50).toFixed(1)}% · ${m2.confidenceTier}`,
      };
    });

    const openScoreMap = new Map(m2.openScores.map((s) => [s.digit, s]));
    const closeScoreMap = new Map(m2.closeScores.map((s) => [s.digit, s]));
    const famMomentumMap = new Map(m2.jodiFamilyMomentum.map((f) => [f.family, f]));
    const seqBonusMap = new Map<string, number>();
    m2.sequenceMatches.forEach((m) => {
      seqBonusMap.set(m.nextJodi, (seqBonusMap.get(m.nextJodi) || 0) + m.similarityScore * 8);
    });

    // Score Jodis from top-4 open x top-4 close Markov/Bayesian pairs + observed Jodis
    const candidateKeys = new Set<string>();
    const top4O = m2.openScores.slice(0, 4).map((x) => x.digit);
    const top4C = m2.closeScores.slice(0, 4).map((x) => x.digit);
    for (const o of top4O) {
      for (const c of top4C) {
        candidateKeys.add(`${o}${c}`);
      }
    }
    m2.sequenceMatches.forEach((m) => candidateKeys.add(m.nextJodi));

    const jodiStatMap = new Map(m1.jodis.map((j) => [j.key, j]));
    const jodis: JodiCandidate[] = Array.from(candidateKeys)
      .map((jodi) => {
        const o = Number(jodi[0]);
        const c = Number(jodi[1]);
        const oScore = openScoreMap.get(o)!;
        const cScore = closeScoreMap.get(c)!;
        const family = getJodiFamilyName(jodi, customJodis);
        const famMom = famMomentumMap.get(family);
        const seqBonus = seqBonusMap.get(jodi) || 0;
        const stat = jodiStatMap.get(jodi);
        const recCount = recent7.filter((r) => r.jodi === jodi).length;
        const score = Number(
          (
            oScore.compositeScore * 0.42 +
            cScore.compositeScore * 0.42 +
            Math.max(0, famMom?.delta ?? 0) * 0.6 +
            seqBonus
          ).toFixed(2)
        );
        const reasons = [
          `Open ${o} Markov+Bayes (${oScore.compositeScore})`,
          `Close ${c} Markov+Bayes (${cScore.compositeScore})`,
        ];
        if (famMom && famMom.delta > 1) {
          reasons.push(`${family} momentum +${famMom.delta}%`);
        }
        if (seqBonus > 0) {
          reasons.push(`Matched prior sequence transition`);
        }
        return {
          jodi,
          family,
          historicalCount: stat?.count ?? 0,
          recentCount: recCount,
          lastOccurrence: stat?.lastDate ?? null,
          recordsSinceLast: stat?.recordsSinceLast ?? null,
          analyticalScore: score,
          modelAgreement: `${Math.min(4, Math.round((oScore.modelAgreementCount + cScore.modelAgreementCount) / 2))}/4 Models`,
          uncertaintyLabel: m2.confidenceTier,
          reasons,
        };
      })
      .sort((a, b) => b.analyticalScore - a.analyticalScore)
      .slice(0, 8);

    return { jodis, opens, closes };
  };

  if (method === 'method2') {
    const res = buildMethod2Set();
    return {
      method,
      generatedAt,
      lastRecordDate,
      recordsUsed: n,
      analysisPeriod: period,
      sufficientData: true,
      ...res,
    };
  }

  // Combined Analysis: merges independent Method 1 and Method 2 outputs strictly within limits
  const m1Set = buildMethod1Set();
  const m2Set = buildMethod2Set();

  const mergeDigits = (list1: DigitCandidate[], list2: DigitCandidate[]): DigitCandidate[] => {
    const map = new Map<number, { c1?: DigitCandidate; c2?: DigitCandidate }>();
    list1.forEach((c) => map.set(c.digit, { ...(map.get(c.digit) || {}), c1: c }));
    list2.forEach((c) => map.set(c.digit, { ...(map.get(c.digit) || {}), c2: c }));

    return Array.from(map.entries())
      .map(([digit, pair]) => {
        const base = pair.c2 || pair.c1!;
        const both = Boolean(pair.c1 && pair.c2);
        const avgScore =
          pair.c1 && pair.c2
            ? Number(((pair.c1.analyticalScore + pair.c2.analyticalScore) / 2 + 5).toFixed(2))
            : Number((base.analyticalScore * 0.9).toFixed(2));
        return {
          ...base,
          digit,
          analyticalScore: avgScore,
          signals: [
            both ? 'Consensus: Recommended by both Method 1 & Method 2' : pair.c1 ? 'Method 1 Frequency Only' : 'Method 2 Pattern Only',
            ...base.signals.slice(0, 2),
          ],
          uncertaintyLabel: both ? 'Dual-Method Agreement' : 'Single-Method Signal',
        };
      })
      .sort((a, b) => b.analyticalScore - a.analyticalScore)
      .slice(0, 2);
  };

  const jodiMap = new Map<string, { c1?: JodiCandidate; c2?: JodiCandidate }>();
  m1Set.jodis.forEach((c) => jodiMap.set(c.jodi, { ...(jodiMap.get(c.jodi) || {}), c1: c }));
  m2Set.jodis.forEach((c) => jodiMap.set(c.jodi, { ...(jodiMap.get(c.jodi) || {}), c2: c }));

  const combinedJodis: JodiCandidate[] = Array.from(jodiMap.entries())
    .map(([, pair]) => {
      const base = pair.c2 || pair.c1!;
      const both = Boolean(pair.c1 && pair.c2);
      const score =
        pair.c1 && pair.c2
          ? Number(((pair.c1.analyticalScore + pair.c2.analyticalScore) / 2 + 8).toFixed(2))
          : Number((base.analyticalScore * 0.85).toFixed(2));
      return {
        ...base,
        analyticalScore: score,
        modelAgreement: both ? 'Both Methods Agree' : pair.c1 ? 'Method 1 Only' : 'Method 2 Only',
        uncertaintyLabel: both ? 'Consensus Candidate' : 'Divergent Candidate',
        reasons: [
          ...(pair.c1 ? [`M1: ${pair.c1.reasons[0]}`] : []),
          ...(pair.c2 ? [`M2: ${pair.c2.reasons[0]}`] : []),
        ],
      };
    })
    .sort((a, b) => b.analyticalScore - a.analyticalScore)
    .slice(0, 8);

  return {
    method: 'combined',
    predictionStage: 'main',
    generatedAt,
    lastRecordDate,
    recordsUsed: n,
    analysisPeriod: period,
    sufficientData: true,
    jodis: combinedJodis,
    opens: mergeDigits(m1Set.opens, m2Set.opens),
    closes: mergeDigits(m1Set.closes, m2Set.closes),
  };
}

export function generatePostOpenPrediction(
  allResults: GameResultRecord[],
  declaredOpenNumber: number,
  method: AnalysisMethodId,
  period: AnalysisPeriod,
  settings?: Partial<AnalysisSettingsRecord>,
  customJodis?: Map<string, ReferenceJodiEntry>,
  customPannas?: Map<string, ReferencePannaEntry>,
  declaredOpenPanna?: string
): PredictionSet {
  const safeOpen = Math.max(0, Math.min(9, Math.trunc(declaredOpenNumber)));
  const sorted = filterResultsByPeriod(allResults, period);
  const n = sorted.length;
  const lastRecordDate = n > 0 ? sorted[n - 1].date : null;
  const generatedAt = new Date().toISOString();

  const minForMethod1 = 5;
  const minForMethod2 = settings?.min_records_for_ai ?? 15;

  if (method === 'method1' && n < minForMethod1) {
    return {
      method,
      predictionStage: 'post_open',
      declaredOpenNumber: safeOpen,
      declaredOpenPanna: declaredOpenPanna || '',
      generatedAt,
      lastRecordDate,
      recordsUsed: n,
      analysisPeriod: period,
      sufficientData: false,
      insufficientReason: `At least ${minForMethod1} completed historical records are needed for Method 1 post-open conditioning (currently ${n}).`,
      jodis: [],
      opens: [],
      closes: [],
    };
  }

  if ((method === 'method2' || method === 'combined') && n < minForMethod2) {
    return {
      method,
      predictionStage: 'post_open',
      declaredOpenNumber: safeOpen,
      declaredOpenPanna: declaredOpenPanna || '',
      generatedAt,
      lastRecordDate,
      recordsUsed: n,
      analysisPeriod: period,
      sufficientData: false,
      insufficientReason: `Method 2 requires at least ${minForMethod2} completed records for post-open Bayesian/Markov conditioning (currently ${n}).`,
      jodis: [],
      opens: [],
      closes: [],
    };
  }

  const m1 = computeMethod1Analysis(sorted, customJodis);
  const recent30 = sorted.slice(-30);
  const recent7 = sorted.slice(-7);

  // Build single locked Open candidate representing the declared Open digit
  const openStat = m1.openDigits.find((x) => Number(x.key) === safeOpen);
  const openRelPannas = getRelatedPannasForDigit(safeOpen, sorted, customPannas);
  const openCatCounts: Record<PannaCategory, number> = { Single: 0, Double: 0, Triple: 0 };
  openRelPannas.forEach((p) => (openCatCounts[p.category] += p.historicalCount));

  const lockedOpenCandidate: DigitCandidate = {
    digit: safeOpen,
    relatedPannas: openRelPannas,
    pannaCategoriesCount: openCatCounts,
    historicalCount: openStat?.count ?? 0,
    recentCount: recent7.filter((r) => r.open_number === safeOpen).length,
    lastOccurrence: openStat?.lastDate ?? null,
    analyticalScore: 100,
    signals: [
      declaredOpenPanna && /^\d{3}$/.test(declaredOpenPanna)
        ? `Declared Open Panna ${declaredOpenPanna} (Digit ${safeOpen})`
        : `Declared Open Digit ${safeOpen} (First Half Result)`,
      `${openStat?.count ?? 0} historical Open hits (${openStat?.percentage ?? 0}%)`,
    ],
    uncertaintyLabel: 'First Half Declared',
  };

  // Same-day conditional counts P(Close = c | Open = safeOpen)
  const condRow = m1.openToCloseMatrix[safeOpen] || {};
  const totalWithOpen = Object.values(condRow).reduce((acc, v) => acc + v, 0);
  const recentWithOpen = recent30.filter((r) => r.open_number === safeOpen);
  const closeStatMap = new Map(m1.closeDigits.map((s) => [Number(s.key), s]));

  const buildM1PostOpen = (): { closes: DigitCandidate[]; jodis: JodiCandidate[] } => {
    const closes: DigitCandidate[] = [];
    for (let c = 0; c <= 9; c++) {
      const pairCount = condRow[c] || 0;
      const condPct = totalWithOpen > 0 ? (pairCount / totalWithOpen) * 100 : 10;
      const recentPairCount = recentWithOpen.filter((r) => r.close_number === c).length;
      const cStat = closeStatMap.get(c);
      const baseClosePct = cStat?.percentage ?? 10;
      const score = Number((condPct * 1.45 + baseClosePct * 0.45 + recentPairCount * 4.5).toFixed(2));
      const rel = getRelatedPannasForDigit(c, sorted, customPannas);
      const catCounts: Record<PannaCategory, number> = { Single: 0, Double: 0, Triple: 0 };
      rel.forEach((p) => (catCounts[p.category] += p.historicalCount));

      closes.push({
        digit: c,
        relatedPannas: rel,
        pannaCategoriesCount: catCounts,
        historicalCount: cStat?.count ?? 0,
        recentCount: recent7.filter((r) => r.close_number === c).length,
        lastOccurrence: cStat?.lastDate ?? null,
        analyticalScore: score,
        signals: [
          `${pairCount}/${totalWithOpen} same-day pairs after Open ${safeOpen} (${condPct.toFixed(1)}%)`,
          `${recentPairCount} pairing(s) in last 30 draws`,
        ],
        uncertaintyLabel: totalWithOpen < 10 ? 'Sparse Open Pair Sample' : 'Conditional Frequency',
      });
    }
    closes.sort((a, b) => b.analyticalScore - a.analyticalScore);

    const famShareMap = new Map(m1.jodiFamilies.map((f) => [f.key, f.percentage]));
    const jodiStatMap = new Map(m1.jodis.map((j) => [j.key, j]));
    const jodis: JodiCandidate[] = [];

    for (let c = 0; c <= 9; c++) {
      const key = `${safeOpen}${c}`;
      const stat = jodiStatMap.get(key);
      const family = getJodiFamilyName(key, customJodis);
      const famPct = famShareMap.get(family) || 0;
      const pairCount = condRow[c] || 0;
      const condPct = totalWithOpen > 0 ? (pairCount / totalWithOpen) * 100 : 10;
      const recCount = recent7.filter((r) => r.jodi === key).length;
      const score = Number((condPct * 1.6 + (stat?.percentage ?? 0) * 2.0 + recCount * 5 + famPct * 0.3).toFixed(2));

      jodis.push({
        jodi: key,
        family,
        historicalCount: stat?.count ?? 0,
        recentCount: recCount,
        lastOccurrence: stat?.lastDate ?? null,
        recordsSinceLast: stat?.recordsSinceLast ?? null,
        analyticalScore: score,
        modelAgreement: 'Method 1 Post-Open',
        uncertaintyLabel: pairCount <= 1 ? 'Low Pair Sample' : 'Conditional Open->Close',
        reasons: [
          `Open ${safeOpen}->Close ${c}: ${pairCount}/${totalWithOpen} (${condPct.toFixed(1)}%)`,
          `${stat?.count ?? 0} Jodi hits · ${family}`,
        ],
      });
    }

    return {
      closes: closes.slice(0, 2),
      jodis: jodis.sort((a, b) => b.analyticalScore - a.analyticalScore).slice(0, 8),
    };
  };

  if (method === 'method1') {
    const res = buildM1PostOpen();
    return {
      method,
      predictionStage: 'post_open',
      declaredOpenNumber: safeOpen,
      declaredOpenPanna: declaredOpenPanna || '',
      generatedAt,
      lastRecordDate,
      recordsUsed: n,
      analysisPeriod: period,
      sufficientData: true,
      opens: [lockedOpenCandidate],
      closes: res.closes,
      jodis: res.jodis,
    };
  }

  const m2 = computeMethod2Analysis(sorted, settings, customJodis);

  const buildM2PostOpen = (): { closes: DigitCandidate[]; jodis: JodiCandidate[] } => {
    const closeM2Map = new Map(m2.closeScores.map((s) => [s.digit, s]));
    const famMomMap = new Map(m2.jodiFamilyMomentum.map((f) => [f.family, f]));
    const jodiStatMap = new Map(m1.jodis.map((j) => [j.key, j]));
    const seqBonusMap = new Map<string, number>();
    m2.sequenceMatches.forEach((m) => {
      if (m.nextJodi.startsWith(String(safeOpen))) {
        seqBonusMap.set(m.nextJodi, (seqBonusMap.get(m.nextJodi) || 0) + m.similarityScore * 8);
      }
    });

    // Previous-day Open -> Today's Close + Same-day Open(safeOpen) -> Close(c) transition conditioning
    const smooth = settings?.markov_smoothing ?? 1.0;
    const closes: DigitCandidate[] = [];

    for (let c = 0; c <= 9; c++) {
      const m2Score = closeM2Map.get(c);
      const pairCount = condRow[c] || 0;
      const condBayesProb = (pairCount + smooth) / (totalWithOpen + 10 * smooth);
      const recentPairCount = recentWithOpen.filter((r) => r.close_number === c).length;
      const baseComposite = m2Score?.compositeScore ?? 20;
      const compositeScore = Number(
        (condBayesProb * 100 * 1.55 + baseComposite * 0.55 + recentPairCount * 4).toFixed(2)
      );

      const rel = getRelatedPannasForDigit(c, sorted, customPannas);
      const catCounts: Record<PannaCategory, number> = { Single: 0, Double: 0, Triple: 0 };
      rel.forEach((p) => (catCounts[p.category] += p.historicalCount));
      const cStat = closeStatMap.get(c);

      closes.push({
        digit: c,
        relatedPannas: rel,
        pannaCategoriesCount: catCounts,
        historicalCount: cStat?.count ?? 0,
        recentCount: recent7.filter((r) => r.close_number === c).length,
        lastOccurrence: cStat?.lastDate ?? null,
        analyticalScore: compositeScore,
        signals: [
          `P(Close ${c} | Open ${safeOpen}) = ${(condBayesProb * 100).toFixed(1)}% (${pairCount}/${totalWithOpen})`,
          ...(m2Score?.reasons.slice(0, 2) || []),
        ],
        uncertaintyLabel: `${m2.confidenceTier} · Conditioned`,
      });
    }
    closes.sort((a, b) => b.analyticalScore - a.analyticalScore);
    const closeRankScoreMap = new Map(closes.map((c) => [c.digit, c.analyticalScore]));

    const jodis: JodiCandidate[] = [];
    for (let c = 0; c <= 9; c++) {
      const key = `${safeOpen}${c}`;
      const family = getJodiFamilyName(key, customJodis);
      const famMom = famMomMap.get(family);
      const seqBonus = seqBonusMap.get(key) || 0;
      const stat = jodiStatMap.get(key);
      const pairCount = condRow[c] || 0;
      const condBayesProb = (pairCount + smooth) / (totalWithOpen + 10 * smooth);
      const closeComp = closeRankScoreMap.get(c) || 0;
      const recCount = recent7.filter((r) => r.jodi === key).length;
      const score = Number(
        (closeComp * 0.8 + Math.max(0, famMom?.delta ?? 0) * 0.65 + seqBonus + recCount * 3).toFixed(2)
      );

      const reasons = [
        `Open ${safeOpen}->Close ${c} Bayes ${(condBayesProb * 100).toFixed(1)}%`,
        `Close composite ${closeComp}`,
      ];
      if (famMom && famMom.delta > 1) {
        reasons.push(`${family} momentum +${famMom.delta}%`);
      }
      if (seqBonus > 0) {
        reasons.push(`Matched historical sequence`);
      }

      jodis.push({
        jodi: key,
        family,
        historicalCount: stat?.count ?? 0,
        recentCount: recCount,
        lastOccurrence: stat?.lastDate ?? null,
        recordsSinceLast: stat?.recordsSinceLast ?? null,
        analyticalScore: score,
        modelAgreement: `${Math.min(4, (closeM2Map.get(c)?.modelAgreementCount ?? 1) + (pairCount > 0 ? 1 : 0))}/4 Models`,
        uncertaintyLabel: `${m2.confidenceTier} · Post-Open`,
        reasons,
      });
    }

    return {
      closes: closes.slice(0, 2),
      jodis: jodis.sort((a, b) => b.analyticalScore - a.analyticalScore).slice(0, 8),
    };
  };

  if (method === 'method2') {
    const res = buildM2PostOpen();
    return {
      method,
      predictionStage: 'post_open',
      declaredOpenNumber: safeOpen,
      declaredOpenPanna: declaredOpenPanna || '',
      generatedAt,
      lastRecordDate,
      recordsUsed: n,
      analysisPeriod: period,
      sufficientData: true,
      opens: [lockedOpenCandidate],
      closes: res.closes,
      jodis: res.jodis,
    };
  }

  // Combined Post-Open Prediction
  const m1Res = buildM1PostOpen();
  const m2Res = buildM2PostOpen();

  const closeMap = new Map<number, { c1?: DigitCandidate; c2?: DigitCandidate }>();
  m1Res.closes.forEach((c) => closeMap.set(c.digit, { ...(closeMap.get(c.digit) || {}), c1: c }));
  m2Res.closes.forEach((c) => closeMap.set(c.digit, { ...(closeMap.get(c.digit) || {}), c2: c }));

  const combinedCloses: DigitCandidate[] = Array.from(closeMap.entries())
    .map(([digit, pair]) => {
      const base = pair.c2 || pair.c1!;
      const both = Boolean(pair.c1 && pair.c2);
      const score =
        pair.c1 && pair.c2
          ? Number(((pair.c1.analyticalScore + pair.c2.analyticalScore) / 2 + 5).toFixed(2))
          : Number((base.analyticalScore * 0.9).toFixed(2));
      return {
        ...base,
        digit,
        analyticalScore: score,
        signals: [
          both ? 'Consensus: Recommended by both M1 & M2 Post-Open' : pair.c1 ? 'M1 Post-Open Only' : 'M2 Post-Open Only',
          ...base.signals.slice(0, 2),
        ],
        uncertaintyLabel: both ? 'Dual-Method Post-Open Consensus' : 'Single-Method Post-Open',
      };
    })
    .sort((a, b) => b.analyticalScore - a.analyticalScore)
    .slice(0, 2);

  const jodiMap = new Map<string, { c1?: JodiCandidate; c2?: JodiCandidate }>();
  m1Res.jodis.forEach((c) => jodiMap.set(c.jodi, { ...(jodiMap.get(c.jodi) || {}), c1: c }));
  m2Res.jodis.forEach((c) => jodiMap.set(c.jodi, { ...(jodiMap.get(c.jodi) || {}), c2: c }));

  const combinedJodis: JodiCandidate[] = Array.from(jodiMap.entries())
    .map(([, pair]) => {
      const base = pair.c2 || pair.c1!;
      const both = Boolean(pair.c1 && pair.c2);
      const score =
        pair.c1 && pair.c2
          ? Number(((pair.c1.analyticalScore + pair.c2.analyticalScore) / 2 + 8).toFixed(2))
          : Number((base.analyticalScore * 0.85).toFixed(2));
      return {
        ...base,
        analyticalScore: score,
        modelAgreement: both ? 'Both Methods Agree' : pair.c1 ? 'Method 1 Only' : 'Method 2 Only',
        uncertaintyLabel: both ? 'Consensus Post-Open Jodi' : 'Divergent Post-Open Jodi',
        reasons: [
          ...(pair.c1 ? [`M1: ${pair.c1.reasons[0]}`] : []),
          ...(pair.c2 ? [`M2: ${pair.c2.reasons[0]}`] : []),
        ],
      };
    })
    .sort((a, b) => b.analyticalScore - a.analyticalScore)
    .slice(0, 8);

  return {
    method: 'combined',
    predictionStage: 'post_open',
    declaredOpenNumber: safeOpen,
    declaredOpenPanna: declaredOpenPanna || '',
    generatedAt,
    lastRecordDate,
    recordsUsed: n,
    analysisPeriod: period,
    sufficientData: true,
    opens: [lockedOpenCandidate],
    closes: combinedCloses,
    jodis: combinedJodis,
  };
}

export function evaluatePredictionAgainstResult(
  predictedJodis: JodiCandidate[],
  predictedOpens: DigitCandidate[],
  predictedCloses: DigitCandidate[],
  actual: GameResultRecord
): PredictionPerformance {
  const jodiStrings = predictedJodis.map((j) => j.jodi);
  const openDigits = predictedOpens.map((o) => o.digit);
  const closeDigits = predictedCloses.map((c) => c.digit);
  const actualClose = actual.close_number ?? -1;

  return {
    exact_jodi_match: Boolean(actual.jodi) && jodiStrings.includes(actual.jodi),
    top1_match: Boolean(actual.jodi) && jodiStrings[0] === actual.jodi,
    top3_match: Boolean(actual.jodi) && jodiStrings.slice(0, 3).includes(actual.jodi),
    top8_match: Boolean(actual.jodi) && jodiStrings.slice(0, 8).includes(actual.jodi),
    open_match: openDigits.includes(actual.open_number),
    close_match: actualClose >= 0 && closeDigits.includes(actualClose),
  };
}

export function runWalkForwardBacktest(
  allResults: GameResultRecord[],
  warmupWindow = 15,
  settings?: Partial<AnalysisSettingsRecord>,
  customJodis?: Map<string, ReferenceJodiEntry>
): { method1: BacktestMetrics; method2: BacktestMetrics; insufficient: boolean; minRequired: number } {
  const sorted = getCompletedResults(allResults);
  const minRequired = warmupWindow + 5;
  if (sorted.length < minRequired) {
    const empty = (method: 'method1' | 'method2'): BacktestMetrics => ({
      method,
      sampleEvaluated: 0,
      warmupWindow,
      openTop1Accuracy: 0,
      openTop2Accuracy: 0,
      closeTop1Accuracy: 0,
      closeTop2Accuracy: 0,
      jodiTop1Accuracy: 0,
      jodiTop3Accuracy: 0,
      jodiTop8Accuracy: 0,
      pannaFamilyTop1Accuracy: 0,
      randomBaselines: {
        openTop1: 10,
        openTop2: 20,
        closeTop1: 10,
        closeTop2: 20,
        jodiTop1: 1,
        jodiTop3: 3,
        jodiTop8: 8,
      },
      frequencyBaselines: {
        openTop1: 0,
        openTop2: 0,
        closeTop1: 0,
        closeTop2: 0,
        jodiTop1: 0,
        jodiTop8: 0,
      },
      beatsRandomOpen: false,
      beatsRandomJodi: false,
      beatsFreqBaselineJodi: false,
      brierScoreOpen: null,
      brierScoreClose: null,
    });
    return {
      method1: empty('method1'),
      method2: empty('method2'),
      insufficient: true,
      minRequired,
    };
  }

  let m1Open1 = 0, m1Open2 = 0, m1Close1 = 0, m1Close2 = 0, m1Jodi1 = 0, m1Jodi3 = 0, m1Jodi8 = 0, m1Fam1 = 0;
  let m2Open1 = 0, m2Open2 = 0, m2Close1 = 0, m2Close2 = 0, m2Jodi1 = 0, m2Jodi3 = 0, m2Jodi8 = 0, m2Fam1 = 0;
  let baseOpen1 = 0, baseOpen2 = 0, baseClose1 = 0, baseClose2 = 0, baseJodi1 = 0, baseJodi8 = 0;
  let brierOpenSum = 0, brierCloseSum = 0;
  let evalCount = 0;

  for (let t = warmupWindow; t < sorted.length; t++) {
    const train = sorted.slice(0, t);
    const actual = sorted[t];

    const p1 = generatePredictions(train, 'method1', 'all', settings, customJodis);
    const p2 = generatePredictions(
      train,
      'method2',
      'all',
      { ...settings, min_records_for_ai: Math.min(warmupWindow, settings?.min_records_for_ai ?? 15) },
      customJodis
    );
    const m2Full = computeMethod2Analysis(
      train,
      { ...settings, min_records_for_ai: Math.min(warmupWindow, settings?.min_records_for_ai ?? 15) },
      customJodis
    );

    evalCount++;

    // Simple all-time frequency baseline from train[0..t-1]
    const oFreq = Array(10).fill(0);
    const cFreq = Array(10).fill(0);
    const jFreq = new Map<string, number>();
    for (const r of train) {
      oFreq[r.open_number]++;
      cFreq[r.close_number]++;
      jFreq.set(r.jodi, (jFreq.get(r.jodi) || 0) + 1);
    }
    const topOpenBase = oFreq.map((c, d) => ({ d, c })).sort((a, b) => b.c - a.c).map((x) => x.d);
    const topCloseBase = cFreq.map((c, d) => ({ d, c })).sort((a, b) => b.c - a.c).map((x) => x.d);
    const topJodiBase = Array.from(jFreq.entries()).sort((a, b) => b[1] - a[1]).map((x) => x[0]);

    if (topOpenBase[0] === actual.open_number) baseOpen1++;
    if (topOpenBase.slice(0, 2).includes(actual.open_number)) baseOpen2++;
    if (topCloseBase[0] === actual.close_number) baseClose1++;
    if (topCloseBase.slice(0, 2).includes(actual.close_number)) baseClose2++;
    if (topJodiBase[0] === actual.jodi) baseJodi1++;
    if (topJodiBase.slice(0, 8).includes(actual.jodi)) baseJodi8++;

    // Method 1 evaluation
    const m1O = p1.opens.map((x) => x.digit);
    const m1C = p1.closes.map((x) => x.digit);
    const m1J = p1.jodis.map((x) => x.jodi);
    if (m1O[0] === actual.open_number) m1Open1++;
    if (m1O.slice(0, 2).includes(actual.open_number)) m1Open2++;
    if (m1C[0] === actual.close_number) m1Close1++;
    if (m1C.slice(0, 2).includes(actual.close_number)) m1Close2++;
    if (m1J[0] === actual.jodi) m1Jodi1++;
    if (m1J.slice(0, 3).includes(actual.jodi)) m1Jodi3++;
    if (m1J.slice(0, 8).includes(actual.jodi)) m1Jodi8++;
    if (m1O[0] === actual.open_panna_family) m1Fam1++;

    // Method 2 evaluation
    const m2O = p2.opens.map((x) => x.digit);
    const m2C = p2.closes.map((x) => x.digit);
    const m2J = p2.jodis.map((x) => x.jodi);
    if (m2O[0] === actual.open_number) m2Open1++;
    if (m2O.slice(0, 2).includes(actual.open_number)) m2Open2++;
    if (m2C[0] === actual.close_number) m2Close1++;
    if (m2C.slice(0, 2).includes(actual.close_number)) m2Close2++;
    if (m2J[0] === actual.jodi) m2Jodi1++;
    if (m2J.slice(0, 3).includes(actual.jodi)) m2Jodi3++;
    if (m2J.slice(0, 8).includes(actual.jodi)) m2Jodi8++;
    if (m2O[0] === actual.open_panna_family) m2Fam1++;

    if (m2Full.sufficientData) {
      for (const s of m2Full.openScores) {
        const y = s.digit === actual.open_number ? 1 : 0;
        brierOpenSum += (s.bayesianPosterior - y) ** 2;
      }
      for (const s of m2Full.closeScores) {
        const y = s.digit === actual.close_number ? 1 : 0;
        brierCloseSum += (s.bayesianPosterior - y) ** 2;
      }
    }
  }

  const pct = (hits: number) => Number(((hits / evalCount) * 100).toFixed(2));
  const randomBaselines = {
    openTop1: 10,
    openTop2: 20,
    closeTop1: 10,
    closeTop2: 20,
    jodiTop1: 1,
    jodiTop3: 3,
    jodiTop8: 8,
  };
  const frequencyBaselines = {
    openTop1: pct(baseOpen1),
    openTop2: pct(baseOpen2),
    closeTop1: pct(baseClose1),
    closeTop2: pct(baseClose2),
    jodiTop1: pct(baseJodi1),
    jodiTop8: pct(baseJodi8),
  };

  return {
    insufficient: false,
    minRequired,
    method1: {
      method: 'method1',
      sampleEvaluated: evalCount,
      warmupWindow,
      openTop1Accuracy: pct(m1Open1),
      openTop2Accuracy: pct(m1Open2),
      closeTop1Accuracy: pct(m1Close1),
      closeTop2Accuracy: pct(m1Close2),
      jodiTop1Accuracy: pct(m1Jodi1),
      jodiTop3Accuracy: pct(m1Jodi3),
      jodiTop8Accuracy: pct(m1Jodi8),
      pannaFamilyTop1Accuracy: pct(m1Fam1),
      randomBaselines,
      frequencyBaselines,
      beatsRandomOpen: pct(m1Open2) > 20,
      beatsRandomJodi: pct(m1Jodi8) > 8,
      beatsFreqBaselineJodi: pct(m1Jodi8) > frequencyBaselines.jodiTop8,
      brierScoreOpen: null,
      brierScoreClose: null,
    },
    method2: {
      method: 'method2',
      sampleEvaluated: evalCount,
      warmupWindow,
      openTop1Accuracy: pct(m2Open1),
      openTop2Accuracy: pct(m2Open2),
      closeTop1Accuracy: pct(m2Close1),
      closeTop2Accuracy: pct(m2Close2),
      jodiTop1Accuracy: pct(m2Jodi1),
      jodiTop3Accuracy: pct(m2Jodi3),
      jodiTop8Accuracy: pct(m2Jodi8),
      pannaFamilyTop1Accuracy: pct(m2Fam1),
      randomBaselines,
      frequencyBaselines,
      beatsRandomOpen: pct(m2Open2) > 20,
      beatsRandomJodi: pct(m2Jodi8) > 8,
      beatsFreqBaselineJodi: pct(m2Jodi8) > frequencyBaselines.jodiTop8,
      brierScoreOpen: Number((brierOpenSum / evalCount).toFixed(4)),
      brierScoreClose: Number((brierCloseSum / evalCount).toFixed(4)),
    },
  };
}

export function buildRankWiseComparison(
  allResults: GameResultRecord[],
  half: 'first' | 'second',
  conditionedOpenDigit: number | null,
  settings?: Partial<AnalysisSettingsRecord>,
  customJodis?: Map<string, ReferenceJodiEntry>,
  customPannas?: Map<string, ReferencePannaEntry>
): HalfPredictionComparison {
  const sorted = getCompletedResults(allResults);
  const n = sorted.length;
  const minStats = 5;
  const minAi = settings?.min_records_for_ai ?? 15;
  const sufficientStats = n >= minStats;
  const sufficientAi = n >= minAi;

  if (!sufficientStats) {
    return {
      half,
      conditionedOnOpen: half === 'second' ? conditionedOpenDigit : null,
      sufficientStats: false,
      sufficientAi: false,
      recordsUsed: n,
      bothAgree: [],
      statsRanks: [],
      aiRanks: [],
    };
  }

  const m1 = computeMethod1Analysis(sorted, customJodis);
  const recent7 = sorted.slice(-7);
  const recent30 = sorted.slice(-30);
  const smooth = settings?.markov_smoothing ?? 1.0;

  let statsRows: RankWiseRow[] = [];
  let aiRows: RankWiseRow[] = [];

  if (half === 'first') {
    const rawStats = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => {
      const s = m1.openDigits.find((x) => Number(x.key) === digit);
      const recCount = recent7.filter((r) => r.open_number === digit).length;
      const baseShare = s?.percentage ?? 0;
      const recShare = (recCount / Math.max(1, recent7.length)) * 100;
      const score = Number((baseShare * 0.65 + recShare * 0.35).toFixed(2));
      return {
        ank: digit,
        pannas: getRelatedPannasForDigit(digit, sorted, customPannas).slice(0, 3),
        score,
        hits: s?.count ?? 0,
        recentHits: recCount,
        note: `${s?.count ?? 0} hits (${baseShare}%)`,
      };
    });
    statsRows = rawStats
      .sort((a, b) => b.score - a.score || b.hits - a.hits || a.ank - b.ank)
      .map((row, idx) => ({ rank: idx + 1, ...row }));

    if (sufficientAi) {
      const m2 = computeMethod2Analysis(sorted, settings, customJodis);
      const openMap = new Map(m1.openDigits.map((x) => [Number(x.key), x]));
      aiRows = m2.openScores.map((s, idx) => ({
        rank: idx + 1,
        ank: s.digit,
        pannas: getRelatedPannasForDigit(s.digit, sorted, customPannas).slice(0, 3),
        score: s.compositeScore,
        hits: openMap.get(s.digit)?.count ?? 0,
        recentHits: recent7.filter((r) => r.open_number === s.digit).length,
        note: `${s.modelAgreementCount}/4 signals`,
      }));
    }
  } else {
    const closeStatMap = new Map(m1.closeDigits.map((x) => [Number(x.key), x]));
    const useCond = conditionedOpenDigit !== null && conditionedOpenDigit >= 0 && conditionedOpenDigit <= 9;
    const safeOpen = useCond ? Math.trunc(conditionedOpenDigit) : 0;
    const condRow = useCond ? m1.openToCloseMatrix[safeOpen] || {} : {};
    const totalWithOpen = useCond ? Object.values(condRow).reduce((a, b) => a + b, 0) : 0;
    const recentWithOpen = useCond ? recent30.filter((r) => r.open_number === safeOpen) : [];

    const rawStats = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((c) => {
      const cStat = closeStatMap.get(c);
      const recHits = recent7.filter((r) => r.close_number === c).length;
      if (useCond) {
        const pairCount = condRow[c] || 0;
        const condPct = totalWithOpen > 0 ? (pairCount / totalWithOpen) * 100 : 10;
        const recentPair = recentWithOpen.filter((r) => r.close_number === c).length;
        const baseClosePct = cStat?.percentage ?? 10;
        const score = Number((condPct * 1.45 + baseClosePct * 0.45 + recentPair * 4.5).toFixed(2));
        return {
          ank: c,
          pannas: getRelatedPannasForDigit(c, sorted, customPannas).slice(0, 3),
          score,
          hits: pairCount,
          recentHits: recentPair,
          note: `${pairCount}/${totalWithOpen} pairs (${condPct.toFixed(1)}%)`,
        };
      }
      const baseShare = cStat?.percentage ?? 0;
      const recShare = (recHits / Math.max(1, recent7.length)) * 100;
      const score = Number((baseShare * 0.65 + recShare * 0.35).toFixed(2));
      return {
        ank: c,
        pannas: getRelatedPannasForDigit(c, sorted, customPannas).slice(0, 3),
        score,
        hits: cStat?.count ?? 0,
        recentHits: recHits,
        note: `${cStat?.count ?? 0} hits (${baseShare}%)`,
      };
    });

    statsRows = rawStats
      .sort((a, b) => b.score - a.score || b.hits - a.hits || a.ank - b.ank)
      .map((row, idx) => ({ rank: idx + 1, ...row }));

    if (sufficientAi) {
      const m2 = computeMethod2Analysis(sorted, settings, customJodis);
      const closeM2Map = new Map(m2.closeScores.map((s) => [s.digit, s]));

      const rawAi = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((c) => {
        const base = closeM2Map.get(c);
        const cStat = closeStatMap.get(c);
        if (useCond) {
          const pairCount = condRow[c] || 0;
          const condBayesProb = (pairCount + smooth) / (totalWithOpen + 10 * smooth);
          const recentPair = recentWithOpen.filter((r) => r.close_number === c).length;
          const baseComposite = base?.compositeScore ?? 20;
          const score = Number(
            (condBayesProb * 100 * 1.55 + baseComposite * 0.55 + recentPair * 4).toFixed(2)
          );
          return {
            ank: c,
            pannas: getRelatedPannasForDigit(c, sorted, customPannas).slice(0, 3),
            score,
            hits: pairCount,
            recentHits: recentPair,
            note: `Bayes ${(condBayesProb * 100).toFixed(1)}%`,
          };
        }
        return {
          ank: c,
          pannas: getRelatedPannasForDigit(c, sorted, customPannas).slice(0, 3),
          score: base?.compositeScore ?? 0,
          hits: cStat?.count ?? 0,
          recentHits: recent7.filter((r) => r.close_number === c).length,
          note: `${base?.modelAgreementCount ?? 0}/4 signals`,
        };
      });

      aiRows = rawAi
        .sort((a, b) => b.score - a.score || b.hits - a.hits || a.ank - b.ank)
        .map((row, idx) => ({ rank: idx + 1, ...row }));
    }
  }

  // Compute "Both Agree" across Top-3 (expand to Top-4 only if Top-3 has 0 overlap)
  const computeAgree = (windowSize: number): AgreedAnkItem[] => {
    if (!sufficientAi) return [];
    const topStats = new Map(statsRows.slice(0, windowSize).map((r) => [r.ank, r]));
    const topAi = new Map(aiRows.slice(0, windowSize).map((r) => [r.ank, r]));
    const agreed: AgreedAnkItem[] = [];

    for (const [ank, st] of topStats.entries()) {
      const ai = topAi.get(ank);
      if (ai) {
        agreed.push({
          ank,
          statsRank: st.rank,
          aiRank: ai.rank,
          combinedRankScore: Number(((st.score + ai.score) / 2).toFixed(2)),
          pannas: st.pannas.slice(0, 3),
          jodi:
            half === 'second' && conditionedOpenDigit !== null
              ? `${conditionedOpenDigit}${ank}`
              : undefined,
        });
      }
    }
    return agreed.sort(
      (a, b) =>
        a.statsRank + a.aiRank - (b.statsRank + b.aiRank) ||
        b.combinedRankScore - a.combinedRankScore
    );
  };

  let bothAgree = computeAgree(3);
  if (bothAgree.length === 0) {
    bothAgree = computeAgree(4);
  }

  return {
    half,
    conditionedOnOpen: half === 'second' ? conditionedOpenDigit : null,
    sufficientStats,
    sufficientAi,
    recordsUsed: n,
    bothAgree,
    statsRanks: statsRows,
    aiRanks: aiRows,
  };
}

