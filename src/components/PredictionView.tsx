import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  CalendarClock,
  CheckCircle2,
  Info,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  generatePostOpenPrediction,
  generatePredictions,
  runWalkForwardBacktest,
} from '../lib/analysisEngine';
import { formatAppError } from '../lib/errorUtils';
import { calculatePannaSum, isValidPannaString } from '../lib/references';
import { AnalysisMethodId, AnalysisPeriod } from '../types/kalyan';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function getFullWeekdayName(isoDate?: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return 'Scheduled Draw';
  const dt = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return 'Scheduled Draw';
  return DAY_NAMES[dt.getUTCDay()] || 'Scheduled Draw';
}

function sameNumberList(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((v, idx) => v === b[idx]);
}

function sameStringList(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((v, idx) => v === b[idx]);
}

export function PredictionView() {
  const {
    activeGame,
    results,
    analysisSettings,
    customJodiMap,
    customPannaMap,
    predictionsHistory,
    savePredictionSnapshot,
    deletePrediction,
    clearPredictionsHistory,
    workbenchState,
    updateWorkbenchState,
    resetWorkbenchBlank,
    generateFreshPredictions,
    loadingResults,
    isAdmin,
  } = useApp();

  const latestPendingOpen = useMemo(
    () =>
      [...results]
        .filter((r) => r.result_stage === 'open_declared' || r.close_number === null)
        .sort((a, b) => b.date.localeCompare(a.date))[0] || null,
    [results]
  );

  const predictionStage = workbenchState.stage;
  const declaredOpenDigit = workbenchState.declaredOpenDigit;
  const declaredOpenPanna = workbenchState.declaredOpenPanna;
  const methodTab = workbenchState.methodTab;
  const period = workbenchState.period;
  const refreshSeed = workbenchState.refreshSeed;
  const targetDate = workbenchState.targetDate;
  const isBlank = workbenchState.isBlank;

  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [deletingPredId, setDeletingPredId] = useState<string | null>(null);
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);
  const [clearingHistory, setClearingHistory] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const handleGeneratePredictions = async () => {
    setRefreshing(true);
    setSaveError(null);
    try {
      await generateFreshPredictions({}, activeGame?.game_id);
      setSaveMessage(
        `New prediction generated & synced to Homepage (${new Date().toLocaleTimeString()}).`
      );
    } catch (err) {
      setSaveError(formatAppError(err, 'Failed to generate new prediction'));
    } finally {
      setRefreshing(false);
    }
  };

  const handleManualResetBlank = async () => {
    setSaveError(null);
    await resetWorkbenchBlank(activeGame?.game_id);
    setSaveMessage(
      'Prediction Workbench & Homepage cleared to blank. Click "Generate Prediction" to generate new predictions.'
    );
  };

  const handleDeletePredictionRow = async (predictionId: string) => {
    setDeletingPredId(predictionId);
    setSaveError(null);
    try {
      await deletePrediction(predictionId, activeGame?.game_id);
      setSaveMessage('Deleted saved prediction record.');
    } catch (err) {
      setSaveError(formatAppError(err, 'Failed to delete prediction record'));
    } finally {
      setDeletingPredId(null);
    }
  };

  const handleClearAllHistory = async () => {
    if (!confirmClearHistory) {
      setConfirmClearHistory(true);
      return;
    }
    setClearingHistory(true);
    setSaveError(null);
    try {
      const removed = await clearPredictionsHistory(activeGame?.game_id);
      setConfirmClearHistory(false);
      setSaveMessage(`Deleted ${removed} saved prediction record(s).`);
    } catch (err) {
      setSaveError(formatAppError(err, 'Failed to clear prediction history'));
    } finally {
      setClearingHistory(false);
    }
  };

  const m1Pred = useMemo(
    () =>
      predictionStage === 'post_open'
        ? generatePostOpenPrediction(
            results,
            declaredOpenDigit,
            'method1',
            period,
            analysisSettings || undefined,
            customJodiMap,
            customPannaMap,
            declaredOpenPanna,
            targetDate
          )
        : generatePredictions(
            results,
            'method1',
            period,
            analysisSettings || undefined,
            customJodiMap,
            customPannaMap,
            targetDate
          ),
    [
      results,
      predictionStage,
      declaredOpenDigit,
      declaredOpenPanna,
      period,
      analysisSettings,
      customJodiMap,
      customPannaMap,
      targetDate,
      refreshSeed,
    ]
  );

  const m2Pred = useMemo(
    () =>
      predictionStage === 'post_open'
        ? generatePostOpenPrediction(
            results,
            declaredOpenDigit,
            'method2',
            period,
            analysisSettings || undefined,
            customJodiMap,
            customPannaMap,
            declaredOpenPanna,
            targetDate
          )
        : generatePredictions(
            results,
            'method2',
            period,
            analysisSettings || undefined,
            customJodiMap,
            customPannaMap,
            targetDate
          ),
    [
      results,
      predictionStage,
      declaredOpenDigit,
      declaredOpenPanna,
      period,
      analysisSettings,
      customJodiMap,
      customPannaMap,
      targetDate,
      refreshSeed,
    ]
  );

  const combinedPred = useMemo(
    () =>
      predictionStage === 'post_open'
        ? generatePostOpenPrediction(
            results,
            declaredOpenDigit,
            'combined',
            period,
            analysisSettings || undefined,
            customJodiMap,
            customPannaMap,
            declaredOpenPanna,
            targetDate
          )
        : generatePredictions(
            results,
            'combined',
            period,
            analysisSettings || undefined,
            customJodiMap,
            customPannaMap,
            targetDate
          ),
    [
      results,
      predictionStage,
      declaredOpenDigit,
      declaredOpenPanna,
      period,
      analysisSettings,
      customJodiMap,
      customPannaMap,
      targetDate,
      refreshSeed,
    ]
  );

  const activePred =
    methodTab === 'method1' ? m1Pred : methodTab === 'method2' ? m2Pred : combinedPred;

  const generationReport = useMemo(() => {
    const prev = workbenchState.previousPrediction || null;
    const currOpens = activePred.opens.map((o) => o.digit);
    const currCloses = activePred.closes.map((c) => c.digit);
    const currJodis = activePred.jodis.map((j) => j.jodi);
    const weekdayLabel = getFullWeekdayName(targetDate);

    if (!prev || !activePred.sufficientData) {
      return {
        hasPrevious: false,
        isSameAsPrevious: false,
        changedOpens: false,
        changedCloses: false,
        changedJodis: false,
        weekdayLabel,
        prev,
        currOpens,
        currCloses,
        currJodis,
        headline: `Fresh Prediction Calculated for ${targetDate} (${weekdayLabel})`,
        reasons: [
          `Newly calculated for ${targetDate} (${weekdayLabel}) at ${new Date(workbenchState.generatedAt || activePred.generatedAt).toLocaleTimeString()} using ${activePred.recordsUsed} historical records.`,
          'No earlier prediction baseline existed in this session to compare against.',
        ],
      };
    }

    const sameOpens = sameNumberList(prev.opens, currOpens);
    const sameCloses = sameNumberList(prev.closes, currCloses);
    const sameJodis = sameStringList(prev.jodis, currJodis);
    const isSameAsPrevious = sameOpens && sameCloses && sameJodis;
    const prevWeekday = getFullWeekdayName(prev.targetDate);
    const reasons: string[] = [];

    if (isSameAsPrevious) {
      reasons.push(
        `Confirmed New Calculation (Run #${refreshSeed}): The prediction model ran fresh for ${targetDate} (${weekdayLabel}) — it is NOT showing stale cached data.`
      );
      if (prev.lastRecordDate === activePred.lastRecordDate) {
        reasons.push(
          `Same Chart Input State: No new declared result was added after ${activePred.lastRecordDate || 'the latest record'} (${activePred.recordsUsed} total draws). Without new Open/Close results, baseline frequencies & Markov transitions remain steady.`
        );
      } else {
        reasons.push(
          `Even after updating to chart record ${activePred.lastRecordDate || 'latest'}, the leading digits & Jodis retained top ranking.`
        );
      }
      if (prev.targetDate === targetDate) {
        reasons.push(
          `Same Target Date & Window: Both runs targeted ${targetDate} (${weekdayLabel}) on the "${period === 'all' ? 'All-Time' : `Last ${period}`}" window.`
        );
      } else {
        reasons.push(
          `New Draw Date (${prev.targetDate} ${prevWeekday} → ${targetDate} ${weekdayLabel}) Converged on Same Top Picks: Even with ${weekdayLabel}'s weekday probabilities applied, dominant multi-lag Markov & Bayesian Jodis (${currJodis.slice(0, 4).join(', ')}) kept the #1 ranking.`
        );
      }
      reasons.push(
        'Why a Fresh Guess Can Match Previous Day Picks: Mathematical prediction models are deterministic. When the same top digits/Jodis dominate statistically, a newly computed day guess can match previous numbers. Try switching History Window (Last 15 / 30 / 60), Target Date, or Stage to test sensitivity.'
      );
    } else {
      reasons.push(
        `Fresh Updated Prediction (Run #${refreshSeed}) for ${targetDate} (${weekdayLabel}): Output values updated compared to the previous baseline (${prev.targetDate}).`
      );
      if (prev.lastRecordDate !== activePred.lastRecordDate || prev.recordsUsed !== activePred.recordsUsed) {
        reasons.push(
          `New Chart History Applied: Analyzed records changed (${prev.lastRecordDate || 'none'} / ${prev.recordsUsed} → ${activePred.lastRecordDate || 'none'} / ${activePred.recordsUsed}).`
        );
      }
      if (prev.targetDate !== targetDate) {
        reasons.push(
          `Target Draw Shifted: ${prev.targetDate} (${prevWeekday}) → ${targetDate} (${weekdayLabel}) updated weekday conditioning weights.`
        );
      }
      if (prev.stage !== predictionStage || prev.method !== activePred.method) {
        reasons.push(
          `Stage / Method Updated: ${prev.method.toUpperCase()} (${prev.stage}) → ${activePred.method.toUpperCase()} (${predictionStage}).`
        );
      }
      if (!sameOpens) reasons.push(`Open digits updated: [${prev.opens.join(', ')}] → [${currOpens.join(', ')}]`);
      if (!sameCloses) reasons.push(`Close digits updated: [${prev.closes.join(', ')}] → [${currCloses.join(', ')}]`);
      if (!sameJodis) reasons.push(`Top Jodi list re-ranked (${currJodis.slice(0, 4).join(', ')}...)`);
    }

    return {
      hasPrevious: true,
      isSameAsPrevious,
      changedOpens: !sameOpens,
      changedCloses: !sameCloses,
      changedJodis: !sameJodis,
      weekdayLabel,
      prev,
      currOpens,
      currCloses,
      currJodis,
      headline: isSameAsPrevious
        ? `New Calculation for ${targetDate} (${weekdayLabel}) · Same Numbers as Previous Prediction`
        : `New Updated Prediction Generated for ${targetDate} (${weekdayLabel})`,
      reasons,
    };
  }, [activePred, workbenchState.previousPrediction, workbenchState.generatedAt, targetDate, refreshSeed, period, predictionStage]);

  const backtest = useMemo(
    () => runWalkForwardBacktest(results, 15, analysisSettings || undefined, customJodiMap),
    [results, analysisSettings, customJodiMap]
  );

  // Combined comparison lists
  const comparison = useMemo(() => {
    const s1 = new Set(m1Pred.jodis.map((j) => j.jodi));
    const s2 = new Set(m2Pred.jodis.map((j) => j.jodi));
    const both = m1Pred.jodis.filter((j) => s2.has(j.jodi)).map((j) => j.jodi);
    const onlyM1 = m1Pred.jodis.filter((j) => !s2.has(j.jodi)).map((j) => j.jodi);
    const onlyM2 = m2Pred.jodis.filter((j) => !s1.has(j.jodi)).map((j) => j.jodi);
    return { both, onlyM1, onlyM2 };
  }, [m1Pred, m2Pred]);

  // Overall evaluated prediction tracking metrics
  const trackingStats = useMemo(() => {
    const evaluated = predictionsHistory.filter((p) => p.status === 'evaluated' && p.performance);
    if (evaluated.length === 0) return null;
    const total = evaluated.length;
    const top1 = evaluated.filter((p) => p.performance?.top1_match).length;
    const top3 = evaluated.filter((p) => p.performance?.top3_match).length;
    const top8 = evaluated.filter((p) => p.performance?.top8_match).length;
    const openHits = evaluated.filter((p) => p.performance?.open_match).length;
    const closeHits = evaluated.filter((p) => p.performance?.close_match).length;
    const pct = (n: number) => Number(((n / total) * 100).toFixed(1));
    return {
      total,
      top1Pct: pct(top1),
      top3Pct: pct(top3),
      top8Pct: pct(top8),
      openPct: pct(openHits),
      closePct: pct(closeHits),
    };
  }, [predictionsHistory]);

  const handleSaveSnapshot = async () => {
    if (!activePred.sufficientData) return;
    setSaving(true);
    setSaveMessage(null);
    setSaveError(null);
    try {
      await savePredictionSnapshot(targetDate, activePred);
      setSaveMessage(
        `Saved ${activePred.method.toUpperCase()} prediction snapshot for ${targetDate}. It will auto-evaluate when that result is added.`
      );
    } catch (err) {
      setSaveError(formatAppError(err, 'Failed to save prediction'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            NEXT RESULT PREDICTION · {activeGame?.name || 'Kalyan'}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span>Strict Caps: Max 8 Jodis · Max 2 Open · Max 2 Close</span>
            <span aria-hidden="true">·</span>
            <span>Last Record: {activePred.lastRecordDate || 'None'}</span>
            <span aria-hidden="true">·</span>
            <span>Records Analyzed: {activePred.recordsUsed}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
              <CalendarClock className="w-3.5 h-3.5" />
              Next Draw: {targetDate} (Auto-reset active)
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={period}
            onChange={(e) => updateWorkbenchState({ period: e.target.value as AnalysisPeriod })}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <option value="all">All-Time History</option>
            <option value="90">Last 90 Records</option>
            <option value="60">Last 60 Records</option>
            <option value="30">Last 30 Records</option>
            <option value="15">Last 15 Records</option>
          </select>
          <button
            type="button"
            disabled={refreshing || loadingResults}
            onClick={() => void handleManualResetBlank()}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          <button
            type="button"
            disabled={refreshing || loadingResults}
            onClick={() => void handleGeneratePredictions()}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing || loadingResults ? 'animate-spin' : ''}`} />
            {refreshing || loadingResults ? 'Generating...' : 'Generate Prediction'}
          </button>
        </div>
      </div>

      {/* Transparency Notice */}
      <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/30 p-4 flex items-start gap-3 text-xs text-amber-900 dark:text-amber-200">
        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
        <div>
          <span className="font-semibold">Experimental Analytical Scoring Only:</span> Ranked candidates reflect historical frequency or statistical transition scores from {activeGame?.name} records only—never guaranteed outcomes or calibrated win probabilities.
        </div>
      </div>

      {/* Stage Switcher: Main Prediction vs Second Prediction (When Open Declared) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 w-fit max-w-full overflow-x-auto">
            <button
              type="button"
              onClick={() => updateWorkbenchState({ stage: 'main' })}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 transition-colors ${
                predictionStage === 'main'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Main Prediction (Pre-Open)
            </button>
            <button
              type="button"
              onClick={() => updateWorkbenchState({ stage: 'post_open' })}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 transition-colors ${
                predictionStage === 'post_open'
                  ? 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Second Prediction (Open Declared)
            </button>
          </div>

          {latestPendingOpen ? (
            <button
              type="button"
              onClick={() =>
                updateWorkbenchState({
                  isBlank: false,
                  stage: 'post_open',
                  declaredOpenDigit: latestPendingOpen.open_number,
                  declaredOpenPanna: latestPendingOpen.open_panna,
                  targetDate: latestPendingOpen.date,
                })
              }
              className="text-xs px-3 py-1.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 font-medium text-left"
            >
              Live First Half ({latestPendingOpen.date}): Open {latestPendingOpen.open_panna} ({latestPendingOpen.open_number})
            </button>
          ) : (
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {isBlank ? 'Cleared for next draw' : 'Previous draw complete'} · Target Date:{' '}
              <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">{targetDate}</span>
            </div>
          )}
        </div>

        {predictionStage === 'post_open' && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Select Declared Open Digit (0–9) to Condition Close & Jodis
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() =>
                      updateWorkbenchState({
                        declaredOpenDigit: d,
                        declaredOpenPanna: '',
                      })
                    }
                    className={`w-8 h-8 rounded-md font-mono text-sm font-bold transition-colors ${
                      declaredOpenDigit === d
                        ? 'bg-amber-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                Or Open Panna:
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={3}
                value={declaredOpenPanna}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, '').slice(0, 3);
                  if (isValidPannaString(val)) {
                    updateWorkbenchState({
                      declaredOpenPanna: val,
                      declaredOpenDigit: calculatePannaSum(val).digit,
                    });
                  } else {
                    updateWorkbenchState({ declaredOpenPanna: val });
                  }
                }}
                placeholder="e.g. 128"
                className="w-24 px-2.5 py-1.5 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>
        )}
      </div>

      {/* Method Tabs + Admin-Only Save Snapshot Bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 w-fit max-w-full overflow-x-auto">
          {(
            [
              { id: 'method1', label: 'Method 1 (Statistical)' },
              { id: 'method2', label: 'Method 2 (AI Pattern)' },
              { id: 'combined', label: 'Combined Analysis' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => updateWorkbenchState({ methodTab: tab.id })}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                methodTab === tab.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {isAdmin ? (
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={targetDate}
              onChange={(e) => updateWorkbenchState({ targetDate: e.target.value })}
              aria-label="Target prediction date"
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            <button
              type="button"
              disabled={isBlank || !activePred.sufficientData || saving}
              onClick={handleSaveSnapshot}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <BookmarkCheck className="w-3.5 h-3.5 text-emerald-600" />
              {saving ? 'Saving...' : 'Save Official Prediction'}
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Lock className="w-3.5 h-3.5" />
            <span>Interactive Prediction Mode · Only Admin can publish saved predictions</span>
          </div>
        )}
      </div>

      {saveMessage && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-200">
          {saveMessage}
        </div>
      )}

      {saveError && (
        <div className="rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 px-4 py-2.5 text-xs text-rose-800 dark:text-rose-200">
          {saveError}
        </div>
      )}

      {/* Blank Reset State OR Active Predictions */}
      {isBlank ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center space-y-4">
          <Sparkles className="w-9 h-9 mx-auto text-amber-500" />
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Prediction Workbench Cleared (Blank)
            </h2>
            <p className="max-w-md mx-auto text-xs text-slate-500 dark:text-slate-400">
              Previous predictions have been cleared across the app for {targetDate}. Click Generate Prediction below to compute fresh Open, Close & Jodi predictions and mirror them to Homepage & Dashboard.
            </p>
          </div>
          <button
            type="button"
            disabled={refreshing || loadingResults}
            onClick={() => void handleGeneratePredictions()}
            className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50 inline-flex items-center gap-2"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing || loadingResults ? 'animate-spin' : ''}`} />
            {refreshing || loadingResults ? 'Generating...' : 'Generate Prediction'}
          </button>
        </div>
      ) : (
        <>
          {/* Prediction Generation Status Strip (New vs Same as Previous + Dialog Trigger) */}
          {activePred.sufficientData && (
            <div
              className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs ${
                generationReport.isSameAsPrevious
                  ? 'border-sky-200 dark:border-sky-900/70 bg-sky-50/70 dark:bg-sky-950/30 text-sky-950 dark:text-sky-100'
                  : 'border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-950 dark:text-emerald-100'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="font-bold">
                    {generationReport.headline}
                  </div>
                  <div className="text-[11px] opacity-90">
                    {generationReport.isSameAsPrevious
                      ? `New calculation executed for ${targetDate} (same picks because historical chart data & leading signals stayed steady).`
                      : generationReport.reasons[0]}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => updateWorkbenchState({ showStatusDialog: true }, activeGame?.game_id)}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-current/25 bg-white/80 dark:bg-slate-900/80 hover:bg-white dark:hover:bg-slate-900 whitespace-nowrap shrink-0"
              >
                View Status & Why
              </button>
            </div>
          )}

          {/* Run Metadata Strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
              <div className="text-slate-500 dark:text-slate-400">Generated At</div>
              <div className="mt-0.5 font-mono tabular-nums font-medium">
                {new Date(workbenchState.generatedAt || activePred.generatedAt).toLocaleString()}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
              <div className="text-slate-500 dark:text-slate-400">Method Used</div>
              <div className="mt-0.5 font-medium capitalize">{activePred.method}</div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
              <div className="text-slate-500 dark:text-slate-400">Backtested Jodi Top-8</div>
              <div className="mt-0.5 font-mono tabular-nums font-medium">
                {backtest.insufficient
                  ? 'Insufficient history'
                  : methodTab === 'method1'
                    ? `${backtest.method1.jodiTop8Accuracy}% (Rand 8%)`
                    : `${backtest.method2.jodiTop8Accuracy}% (Rand 8%)`}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
              <div className="text-slate-500 dark:text-slate-400">Evaluated Snapshot Hit Rate</div>
              <div className="mt-0.5 font-mono tabular-nums font-medium">
                {trackingStats ? `${trackingStats.top8Pct}% across ${trackingStats.total} saved` : 'No evaluated runs yet'}
              </div>
            </div>
          </div>

          {/* Insufficient Data Guard */}
          {!activePred.sufficientData ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
              <AlertTriangle className="w-9 h-9 mx-auto text-amber-500" />
              <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
                Insufficient Data for {methodTab.toUpperCase()}
              </h2>
              <p className="mt-1.5 max-w-lg mx-auto text-xs text-slate-600 dark:text-slate-400">
                {activePred.insufficientReason}
              </p>
            </div>
          ) : (
            <>
          {/* OPEN & CLOSE PREDICTIONS (Max 2 each) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* OPEN PREDICTIONS */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {predictionStage === 'post_open' ? 'DECLARED OPEN (Locked First Half)' : 'OPEN PREDICTIONS (Max 2)'}
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {activePred.opens.length} candidate(s)
                </span>
              </div>
              <div className="mt-4 space-y-4">
                {activePred.opens.map((c, idx) => (
                  <div
                    key={c.digit}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-baseline gap-3">
                        <span className="text-xs font-medium text-slate-400">#{idx + 1}</span>
                        <span className="text-3xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
                          {c.digit}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {c.uncertaintyLabel}
                        </span>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <div className="text-xs text-slate-500 dark:text-slate-400">Analytical Score</div>
                        <div className="text-base font-bold">{c.analyticalScore}</div>
                      </div>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap gap-x-3 gap-y-1 tabular-nums">
                      <span>Hits: {c.historicalCount}</span>
                      <span>·</span>
                      <span>Last 7: {c.recentCount}</span>
                      <span>·</span>
                      <span>Last: {c.lastOccurrence || 'Never'}</span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400">
                      <span className="font-medium text-slate-700 dark:text-slate-300">Signals: </span>
                      {c.signals.join(' · ')}
                    </div>
                    <div className="text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-300">Related Pannas: </span>
                      <span className="font-mono text-slate-600 dark:text-slate-400">
                        {c.relatedPannas
                          .map((p) => `${p.panna} (${p.category[0]}, ${p.historicalCount}×)`)
                          .join(', ')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* CLOSE PREDICTIONS */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {predictionStage === 'post_open'
                    ? `POST-OPEN CLOSE (Conditioned on Open ${declaredOpenDigit}, Max 2)`
                    : 'CLOSE PREDICTIONS (Max 2)'}
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {activePred.closes.length} candidate(s)
                </span>
              </div>
              <div className="mt-4 space-y-4">
                {activePred.closes.map((c, idx) => (
                  <div
                    key={c.digit}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-baseline gap-3">
                        <span className="text-xs font-medium text-slate-400">#{idx + 1}</span>
                        <span className="text-3xl font-bold font-mono tabular-nums text-sky-600 dark:text-sky-400">
                          {c.digit}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {c.uncertaintyLabel}
                        </span>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <div className="text-xs text-slate-500 dark:text-slate-400">Analytical Score</div>
                        <div className="text-base font-bold">{c.analyticalScore}</div>
                      </div>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap gap-x-3 gap-y-1 tabular-nums">
                      <span>Hits: {c.historicalCount}</span>
                      <span>·</span>
                      <span>Last 7: {c.recentCount}</span>
                      <span>·</span>
                      <span>Last: {c.lastOccurrence || 'Never'}</span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400">
                      <span className="font-medium text-slate-700 dark:text-slate-300">Signals: </span>
                      {c.signals.join(' · ')}
                    </div>
                    <div className="text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-300">Related Pannas: </span>
                      <span className="font-mono text-slate-600 dark:text-slate-400">
                        {c.relatedPannas
                          .map((p) => `${p.panna} (${p.category[0]}, ${p.historicalCount}×)`)
                          .join(', ')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* JODI PREDICTIONS (Max 8) */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {predictionStage === 'post_open'
                  ? `POST-OPEN JODI PREDICTIONS FOR OPEN ${declaredOpenDigit} (Top ${activePred.jodis.length} of Max 8)`
                  : `JODI PREDICTIONS (Ranked Top ${activePred.jodis.length} of Max 8)`}
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Ranked highest to lowest analytical score
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 px-4 font-medium">Rank</th>
                    <th className="py-2.5 px-4 font-medium">Jodi</th>
                    <th className="py-2.5 px-4 font-medium">Family</th>
                    <th className="py-2.5 px-4 font-medium">Hist. Freq</th>
                    <th className="py-2.5 px-4 font-medium">Last 7</th>
                    <th className="py-2.5 px-4 font-medium">Last Seen</th>
                    <th className="py-2.5 px-4 font-medium">Score</th>
                    <th className="py-2.5 px-4 font-medium">Agreement / Uncertainty</th>
                    <th className="py-2.5 px-4 font-medium">Reasoning</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {activePred.jodis.map((j, idx) => (
                    <tr key={j.jodi} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500">#{idx + 1}</td>
                      <td className="py-2.5 px-4 font-mono font-bold text-sm text-amber-600 dark:text-amber-400 tabular-nums">
                        {j.jodi}
                      </td>
                      <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">{j.family}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums">{j.historicalCount}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums">{j.recentCount}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500">
                        {j.lastOccurrence || 'Never'}
                      </td>
                      <td className="py-2.5 px-4 font-mono font-semibold tabular-nums">
                        {j.analyticalScore}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">
                        {j.modelAgreement} · {j.uncertaintyLabel}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">
                        {j.reasons.join('; ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Method 1 vs Method 2 Consensus Breakdown */}
          {methodTab === 'combined' && m1Pred.sufficientData && m2Pred.sufficientData && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Method 1 vs Method 2 Candidate Overlap
              </h3>
              <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/50 p-3">
                  <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                    Recommended by Both ({comparison.both.length})
                  </div>
                  <div className="mt-1.5 font-mono text-sm">
                    {comparison.both.length > 0 ? comparison.both.join(', ') : 'None in top 8'}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                  <div className="font-semibold text-slate-700 dark:text-slate-300">
                    Method 1 Only ({comparison.onlyM1.length})
                  </div>
                  <div className="mt-1.5 font-mono text-sm">
                    {comparison.onlyM1.length > 0 ? comparison.onlyM1.join(', ') : 'None'}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                  <div className="font-semibold text-slate-700 dark:text-slate-300">
                    Method 2 Only ({comparison.onlyM2.length})
                  </div>
                  <div className="mt-1.5 font-mono text-sm">
                    {comparison.onlyM2.length > 0 ? comparison.onlyM2.join(', ') : 'None'}
                  </div>
                </div>
              </div>
            </div>
          )}
            </>
          )}
        </>
      )}

      {/* Saved Prediction History (Compact + Delete Options) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Saved Predictions ({predictionsHistory.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Compact snapshots only (no past detailed logs saved).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {trackingStats && (
              <div className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
                Top-8: {trackingStats.top8Pct}% · Open: {trackingStats.openPct}% · Close: {trackingStats.closePct}%
              </div>
            )}
            {isAdmin && predictionsHistory.length > 0 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={clearingHistory}
                  onClick={() => void handleClearAllHistory()}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 ${
                    confirmClearHistory
                      ? 'bg-rose-600 hover:bg-rose-700 text-white'
                      : 'border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {clearingHistory
                    ? 'Deleting...'
                    : confirmClearHistory
                      ? `Confirm Delete All (${predictionsHistory.length})`
                      : 'Delete All History'}
                </button>
                {confirmClearHistory && !clearingHistory && (
                  <button
                    type="button"
                    onClick={() => setConfirmClearHistory(false)}
                    className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700"
                  >
                    Cancel
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
        {predictionsHistory.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            No saved predictions for {activeGame?.name}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-4 font-medium">Target Date</th>
                  <th className="py-2.5 px-4 font-medium">Stage</th>
                  <th className="py-2.5 px-4 font-medium">Method</th>
                  <th className="py-2.5 px-4 font-medium">Opens</th>
                  <th className="py-2.5 px-4 font-medium">Closes</th>
                  <th className="py-2.5 px-4 font-medium">Top Jodis</th>
                  <th className="py-2.5 px-4 font-medium">Outcome</th>
                  {isAdmin && <th className="py-2.5 px-4 font-medium text-right">Delete</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                {predictionsHistory.map((p) => (
                  <tr key={p.prediction_id}>
                    <td className="py-2.5 px-4">{p.prediction_date}</td>
                    <td className="py-2.5 px-4 font-sans">
                      {p.prediction_stage === 'post_open' ? (
                        <span className="text-amber-700 dark:text-amber-400 font-medium">
                          Post-Open (O:{p.declared_open_number ?? '?'})
                        </span>
                      ) : (
                        <span className="text-slate-600 dark:text-slate-400">Main</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 font-sans capitalize">{p.method}</td>
                    <td className="py-2.5 px-4">{p.predicted_opens.map((o) => o.digit).join(', ')}</td>
                    <td className="py-2.5 px-4">{p.predicted_closes.map((c) => c.digit).join(', ')}</td>
                    <td className="py-2.5 px-4">{p.predicted_jodis.map((j) => j.jodi).join(', ')}</td>
                    <td className="py-2.5 px-4 font-sans">
                      {p.status === 'evaluated' && p.performance ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          Actual <strong className="font-mono">{p.actual_jodi}</strong>
                        </span>
                      ) : (
                        <span className="text-amber-600 dark:text-amber-400">Pending</span>
                      )}
                    </td>
                    {isAdmin && (
                      <td className="py-2.5 px-4 text-right font-sans">
                        <button
                          type="button"
                          disabled={deletingPredId === p.prediction_id}
                          onClick={() => void handleDeletePredictionRow(p.prediction_id)}
                          className="p-1.5 rounded-md text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-40"
                          title="Delete saved prediction"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Prediction Generation Status Modal Dialog */}
      {!isBlank && activePred.sufficientData && workbenchState.showStatusDialog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]"
          onClick={() => updateWorkbenchState({ showStatusDialog: false }, activeGame?.game_id)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sparkles
                  className={`w-5 h-5 shrink-0 ${
                    generationReport.isSameAsPrevious ? 'text-sky-600' : 'text-emerald-600'
                  }`}
                />
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Prediction Generation Status ({targetDate})
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {generationReport.isSameAsPrevious
                      ? 'New calculation matched previous day/run picks'
                      : 'Fresh prediction calculation summary'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close status dialog"
                onClick={() => updateWorkbenchState({ showStatusDialog: false }, activeGame?.game_id)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs max-h-[75vh] overflow-y-auto">
              <div
                className={`rounded-lg border p-3 font-semibold ${
                  generationReport.isSameAsPrevious
                    ? 'border-sky-200 dark:border-sky-900 bg-sky-50 dark:bg-sky-950/30 text-sky-900 dark:text-sky-200'
                    : 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                }`}
              >
                {generationReport.headline}
              </div>

              {generationReport.hasPrevious && generationReport.prev && (
                <div className="grid grid-cols-2 gap-3 font-mono tabular-nums">
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 space-y-1">
                    <div className="font-sans text-[11px] font-semibold uppercase text-slate-500">
                      Previous Baseline ({generationReport.prev.targetDate})
                    </div>
                    <div>Open: {generationReport.prev.opens.join(', ') || '—'}</div>
                    <div>Close: {generationReport.prev.closes.join(', ') || '—'}</div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400">
                      Jodis: {generationReport.prev.jodis.slice(0, 6).join(', ')}
                    </div>
                  </div>
                  <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 p-3 space-y-1">
                    <div className="font-sans text-[11px] font-semibold uppercase text-amber-700 dark:text-amber-400">
                      Current ({targetDate} · Run #{refreshSeed})
                    </div>
                    <div className="font-bold">Open: {generationReport.currOpens.join(', ') || '—'}</div>
                    <div className="font-bold">Close: {generationReport.currCloses.join(', ') || '—'}</div>
                    <div className="text-[11px] text-slate-700 dark:text-slate-300">
                      Jodis: {generationReport.currJodis.slice(0, 6).join(', ')}
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  Why This Status Occurred:
                </div>
                <ul className="space-y-2 text-slate-600 dark:text-slate-300 list-disc pl-4">
                  {generationReport.reasons.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 flex justify-end">
              <button
                type="button"
                onClick={() => updateWorkbenchState({ showStatusDialog: false }, activeGame?.game_id)}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
