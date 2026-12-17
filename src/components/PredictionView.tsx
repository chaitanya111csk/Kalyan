import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BookmarkCheck, CheckCircle2, Lock, RefreshCw, ShieldAlert } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  generatePostOpenPrediction,
  generatePredictions,
  runWalkForwardBacktest,
} from '../lib/analysisEngine';
import { calculatePannaSum, isValidPannaString } from '../lib/references';
import { AnalysisMethodId, AnalysisPeriod, PredictionStage } from '../types/kalyan';

export function PredictionView() {
  const {
    activeGame,
    results,
    analysisSettings,
    customJodiMap,
    customPannaMap,
    predictionsHistory,
    savePredictionSnapshot,
    isAdmin,
  } = useApp();

  const latestPendingOpen = useMemo(
    () =>
      [...results]
        .filter((r) => r.result_stage === 'open_declared' || r.close_number === null)
        .sort((a, b) => b.date.localeCompare(a.date))[0] || null,
    [results]
  );

  const [predictionStage, setPredictionStage] = useState<PredictionStage>('main');
  const [declaredOpenDigit, setDeclaredOpenDigit] = useState<number>(0);
  const [declaredOpenPanna, setDeclaredOpenPanna] = useState<string>('');
  const [autoSyncedDate, setAutoSyncedDate] = useState<string | null>(null);
  const [methodTab, setMethodTab] = useState<AnalysisMethodId>('combined');
  const [period, setPeriod] = useState<AnalysisPeriod>('all');
  const [refreshSeed, setRefreshSeed] = useState(0);
  const [targetDate, setTargetDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  useEffect(() => {
    if (latestPendingOpen && autoSyncedDate !== latestPendingOpen.date) {
      setPredictionStage('post_open');
      setDeclaredOpenDigit(latestPendingOpen.open_number);
      setDeclaredOpenPanna(latestPendingOpen.open_panna);
      setTargetDate(latestPendingOpen.date);
      setAutoSyncedDate(latestPendingOpen.date);
    }
  }, [latestPendingOpen, autoSyncedDate]);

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
            declaredOpenPanna
          )
        : generatePredictions(
            results,
            'method1',
            period,
            analysisSettings || undefined,
            customJodiMap,
            customPannaMap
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
            declaredOpenPanna
          )
        : generatePredictions(
            results,
            'method2',
            period,
            analysisSettings || undefined,
            customJodiMap,
            customPannaMap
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
            declaredOpenPanna
          )
        : generatePredictions(
            results,
            'combined',
            period,
            analysisSettings || undefined,
            customJodiMap,
            customPannaMap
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
      refreshSeed,
    ]
  );

  const activePred =
    methodTab === 'method1' ? m1Pred : methodTab === 'method2' ? m2Pred : combinedPred;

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
    try {
      await savePredictionSnapshot(targetDate, activePred);
      setSaveMessage(
        `Saved ${activePred.method.toUpperCase()} prediction snapshot for ${targetDate}. It will auto-evaluate when that result is added.`
      );
    } catch (err) {
      setSaveMessage(err instanceof Error ? err.message : 'Failed to save prediction');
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
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as AnalysisPeriod)}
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
            onClick={() => setRefreshSeed((s) => s + 1)}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Generate / Refresh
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
              onClick={() => setPredictionStage('main')}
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
              onClick={() => setPredictionStage('post_open')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 transition-colors ${
                predictionStage === 'post_open'
                  ? 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Second Prediction (Open Declared)
            </button>
          </div>

          {latestPendingOpen && (
            <button
              type="button"
              onClick={() => {
                setPredictionStage('post_open');
                setDeclaredOpenDigit(latestPendingOpen.open_number);
                setDeclaredOpenPanna(latestPendingOpen.open_panna);
                setTargetDate(latestPendingOpen.date);
              }}
              className="text-xs px-3 py-1.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 font-medium text-left"
            >
              Live First Half ({latestPendingOpen.date}): Open {latestPendingOpen.open_panna} ({latestPendingOpen.open_number})
            </button>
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
                    onClick={() => {
                      setDeclaredOpenDigit(d);
                      setDeclaredOpenPanna('');
                    }}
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
                  setDeclaredOpenPanna(val);
                  if (isValidPannaString(val)) {
                    setDeclaredOpenDigit(calculatePannaSum(val).digit);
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
              onClick={() => setMethodTab(tab.id)}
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
              onChange={(e) => setTargetDate(e.target.value)}
              aria-label="Target prediction date"
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            <button
              type="button"
              disabled={!activePred.sufficientData || saving}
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

      {/* Run Metadata Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
          <div className="text-slate-500 dark:text-slate-400">Generated At</div>
          <div className="mt-0.5 font-mono tabular-nums font-medium">
            {new Date(activePred.generatedAt).toLocaleString()}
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

      {/* Saved Prediction History & Evaluation Log */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Saved Prediction History (Immutable Post-Result)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Evaluated automatically when actual results are entered.
            </p>
          </div>
          {trackingStats && (
            <div className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
              Top-1: {trackingStats.top1Pct}% · Top-3: {trackingStats.top3Pct}% · Top-8: {trackingStats.top8Pct}% · Open: {trackingStats.openPct}% · Close: {trackingStats.closePct}%
            </div>
          )}
        </div>
        {predictionsHistory.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            No saved predictions yet for {activeGame?.name}. Click "Save to Prediction History" above to track performance forward.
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
                  <th className="py-2.5 px-4 font-medium">Predicted Jodis (≤8)</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                  <th className="py-2.5 px-4 font-medium">Actual & Matches</th>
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
                      {p.status === 'evaluated' ? (
                        <span className="text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Evaluated
                        </span>
                      ) : (
                        <span className="text-amber-600 dark:text-amber-400">Pending result</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 font-sans">
                      {p.status === 'evaluated' && p.performance ? (
                        <span>
                          Actual <strong className="font-mono">{p.actual_jodi}</strong> ({p.actual_result_date}) ·{' '}
                          {p.performance.exact_jodi_match
                            ? 'Jodi Hit'
                            : p.performance.open_match || p.performance.close_match
                              ? `${p.performance.open_match ? 'Open Hit ' : ''}${p.performance.close_match ? 'Close Hit' : ''}`
                              : 'No Hit'}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
