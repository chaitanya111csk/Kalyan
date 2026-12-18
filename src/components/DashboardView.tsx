import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Calendar,
  Cpu,
  Database,
  Layers,
  RefreshCw,
  RotateCcw,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { computeMethod1Analysis, sortResultsChronologically } from '../lib/analysisEngine';
import { KALYAN_CHART_SEED } from '../lib/kalyanChartSeed';

interface DashboardViewProps {
  onNavigate: (tab: string) => void;
}

export function DashboardView({ onNavigate }: DashboardViewProps) {
  const {
    activeGameId,
    activeGame,
    results,
    loadingResults,
    lastUpdatedAt,
    customJodiMap,
    isAdmin,
    loadUploadedKalyanChart,
    workbenchState,
    resetWorkbenchBlank,
    generateFreshPredictions,
  } = useApp();
  const [seedingBusy, setSeedingBusy] = useState(false);
  const [generatingBusy, setGeneratingBusy] = useState(false);
  const [seedFeedback, setSeedFeedback] = useState<string | null>(null);

  const handleResetDashboard = async () => {
    setSeedFeedback(null);
    await resetWorkbenchBlank(activeGameId);
    setSeedFeedback(
      'App workspace reset to blank across Dashboard, Homepage, Prediction Workbench & Analysis views.'
    );
  };

  const handleGenerateDashboard = async () => {
    setGeneratingBusy(true);
    setSeedFeedback(null);
    try {
      await generateFreshPredictions({}, activeGameId);
      setSeedFeedback(
        `Fresh predictions generated for ${workbenchState.targetDate} and synced across Dashboard, Homepage & Workbench.`
      );
    } catch (err) {
      setSeedFeedback(err instanceof Error ? err.message : 'Failed to generate predictions');
    } finally {
      setGeneratingBusy(false);
    }
  };

  const handleLoadKalyanChart = async () => {
    setSeedingBusy(true);
    setSeedFeedback(null);
    try {
      const count = await loadUploadedKalyanChart();
      setSeedFeedback(
        `Loaded ${count} verified Kalyan records and trained Method 1, Method 2, and Walk-Forward Backtest engines.`
      );
    } catch (err) {
      setSeedFeedback(err instanceof Error ? err.message : 'Failed to load Kalyan chart');
    } finally {
      setSeedingBusy(false);
    }
  };

  const sorted = useMemo(() => sortResultsChronologically(results), [results]);
  const latest = sorted.length > 0 ? sorted[sorted.length - 1] : null;
  const stats = useMemo(
    () => computeMethod1Analysis(sorted, customJodiMap),
    [sorted, customJodiMap]
  );

  const recentTen = useMemo(() => [...sorted].reverse().slice(0, 10), [sorted]);

  const completeness = useMemo(() => {
    if (sorted.length === 0) return { pct: 0, spanDays: 0, missingDays: 0 };
    const start = new Date(`${sorted[0].date}T00:00:00Z`).getTime();
    const end = new Date(`${sorted[sorted.length - 1].date}T00:00:00Z`).getTime();
    const spanDays = Math.max(1, Math.round((end - start) / 86400000) + 1);
    const pct = Math.min(100, Number(((sorted.length / spanDays) * 100).toFixed(1)));
    return { pct, spanDays, missingDays: Math.max(0, spanDays - sorted.length) };
  }, [sorted]);

  const pannaCategoryCounts = useMemo(() => {
    const counts = { Single: 0, Double: 0, Triple: 0 };
    let totalPannas = 0;
    for (const r of sorted) {
      counts[r.open_panna_type] = (counts[r.open_panna_type] || 0) + 1;
      totalPannas++;
      if (r.close_panna_type) {
        counts[r.close_panna_type] = (counts[r.close_panna_type] || 0) + 1;
        totalPannas++;
      }
    }
    return { counts, totalPannas };
  }, [sorted]);

  if (loadingResults && results.length === 0) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Summary Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {activeGame?.name || 'Game'} Analytics Dashboard
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>Status: {activeGame?.status === 'active' ? 'Active' : 'Inactive / Coming Soon'}</span>
            <span aria-hidden="true">·</span>
            <span>Rules: {activeGame?.rules_type === 'kalyan_standard' ? 'Kalyan Standard' : 'Custom'}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Last DB Update: {lastUpdatedAt ? new Date(lastUpdatedAt).toLocaleString() : 'No records yet'}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={generatingBusy || loadingResults}
            onClick={() => void handleResetDashboard()}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          <button
            type="button"
            disabled={generatingBusy || loadingResults}
            onClick={() => void handleGenerateDashboard()}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${generatingBusy ? 'animate-spin' : ''}`} />
            {generatingBusy ? 'Generating...' : 'Generate Prediction'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('prediction')}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
          >
            <TrendingUp className="w-3.5 h-3.5 text-amber-600" />
            Workbench
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('entry')}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              Add / Import Results
            </button>
          )}
        </div>
      </div>

      {seedFeedback && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 p-4 text-xs text-emerald-800 dark:text-emerald-200 flex flex-wrap items-center justify-between gap-2">
          <span>{seedFeedback}</span>
          <button
            type="button"
            onClick={() => onNavigate('prediction')}
            className="font-semibold underline text-emerald-900 dark:text-emerald-100"
          >
            View Next Result Prediction
          </button>
        </div>
      )}

      {isAdmin && activeGameId === 'kalyan' && sorted.length > 0 && sorted.length < KALYAN_CHART_SEED.length && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/20 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
          <span className="text-slate-700 dark:text-slate-300">
            Uploaded Kalyan Panel Chart contains {KALYAN_CHART_SEED.length} verified records (2026-01-01 to 2026-12-16); currently {sorted.length} loaded.
          </span>
          <button
            type="button"
            disabled={seedingBusy}
            onClick={() => void handleLoadKalyanChart()}
            className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50 whitespace-nowrap shrink-0 flex items-center gap-1.5"
          >
            <Cpu className="w-3.5 h-3.5" />
            {seedingBusy ? 'Loading & Training...' : `Sync All ${KALYAN_CHART_SEED.length} Records & Train`}
          </button>
        </div>
      )}

      {/* Synced Blank Reset State OR Active Dashboard */}
      {workbenchState.isBlank ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center space-y-4">
          <Sparkles className="w-9 h-9 mx-auto text-amber-500" />
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Dashboard & Prediction Session Cleared (Blank)
            </h2>
            <p className="max-w-md mx-auto text-xs text-slate-500 dark:text-slate-400">
              Reset is synced across Dashboard, Homepage, Prediction Workbench & Analysis views for target draw {workbenchState.targetDate}. Click Generate Prediction to calculate fresh predictions and restore live analytics.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              disabled={generatingBusy || loadingResults}
              onClick={() => void handleGenerateDashboard()}
              className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50 inline-flex items-center gap-2"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${generatingBusy ? 'animate-spin' : ''}`} />
              {generatingBusy ? 'Generating...' : 'Generate Prediction'}
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigate('entry')}
                className="px-4 py-2.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Add / Import Results
              </button>
            )}
          </div>
        </div>
      ) : sorted.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
          <Database className="w-10 h-10 mx-auto text-slate-400" />
          <h2 className="mt-3 text-lg font-semibold text-slate-900 dark:text-slate-100">
            No Historical Records for {activeGame?.name || 'this game'}
          </h2>
          <p className="mt-1.5 max-w-md mx-auto text-sm text-slate-600 dark:text-slate-400">
            {activeGame?.status === 'inactive'
              ? 'This game slot is currently marked Inactive / Coming Soon and has completely isolated storage.'
              : 'Add results manually, upload a CSV/Excel file, or load all 338 verified entries from the uploaded Kalyan Panel Chart.'}
          </p>
          {isAdmin && (
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {activeGameId === 'kalyan' && (
                <button
                  type="button"
                  disabled={seedingBusy}
                  onClick={() => void handleLoadKalyanChart()}
                  className="px-4 py-2 text-sm font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50 transition-colors flex items-center gap-1.5"
                >
                  <Cpu className="w-4 h-4" />
                  {seedingBusy
                    ? 'Loading & Training...'
                    : `Load Uploaded Kalyan Chart (${KALYAN_CHART_SEED.length} Records) & Train`}
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('import')}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                Import Chart / OCR Image
              </button>
              <button
                type="button"
                onClick={() => onNavigate('entry')}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                Manual Entry
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Primary KPI Strip (Widgets 1-6, 13, 14) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {/* Latest Result & Jodi */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Latest Result · {latest?.date}
              </div>
              <div className="mt-2 flex items-baseline gap-2 font-mono tabular-nums">
                <span className="text-lg font-medium text-slate-600 dark:text-slate-300">
                  {latest?.open_panna}
                </span>
                <span className="text-slate-400">-</span>
                <span className="text-3xl font-bold text-amber-600 dark:text-amber-400">
                  {latest?.result_stage === 'open_declared' || latest?.close_number === null
                    ? `${latest?.open_number}*`
                    : latest?.jodi}
                </span>
                <span className="text-slate-400">-</span>
                <span className="text-lg font-medium text-slate-600 dark:text-slate-300">
                  {latest?.close_panna || 'Pending'}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  {latest?.result_stage === 'open_declared' || latest?.close_number === null
                    ? 'First Half Open Declared'
                    : latest?.jodi_family}
                </span>
                {(latest?.result_stage === 'open_declared' || latest?.close_number === null) && (
                  <button
                    type="button"
                    onClick={() => onNavigate(isAdmin ? 'entry' : 'prediction')}
                    className="font-semibold text-amber-600 dark:text-amber-400 hover:underline"
                  >
                    {isAdmin ? 'Enter Close' : '2nd Prediction'}
                  </button>
                )}
              </div>
            </div>

            {/* Latest Open & Close Panna Breakdown */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Latest Open / Close Pannas
              </div>
              <div className="mt-2 grid grid-cols-2 gap-3 font-mono tabular-nums">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Open ({latest?.open_number})</div>
                  <div className="text-xl font-bold text-slate-900 dark:text-slate-100">
                    {latest?.open_panna}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {latest?.open_panna_type}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Close ({latest?.close_number !== null ? latest?.close_number : 'Pending'})
                  </div>
                  <div className="text-xl font-bold text-slate-900 dark:text-slate-100">
                    {latest?.close_panna || '—'}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {latest?.close_panna_type || 'Awaiting 2nd half'}
                  </div>
                </div>
              </div>
            </div>

            {/* Total Records & Date Span */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total Historical Records
              </div>
              <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {sorted.length}
              </div>
              <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {stats.dateRange.start} to {stats.dateRange.end}
              </div>
            </div>

            {/* Data Completeness */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Calendar Span Coverage
              </div>
              <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {completeness.pct}%
              </div>
              <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {sorted.length} entries across {completeness.spanDays} days
              </div>
            </div>
          </div>

          {/* Open & Close Digit Distribution Bars (Widgets 7 & 8) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-amber-600" />
                  Open Digit Distribution (0–9)
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('method1')}
                  className="text-xs text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1"
                >
                  Full Stats <ArrowRight className="w-3 h-3" />
                </button>
              </div>
              <div className="mt-4 space-y-2.5">
                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => {
                  const item = stats.openDigits.find((x) => Number(x.key) === d);
                  const count = item?.count || 0;
                  const pct = item?.percentage || 0;
                  const maxPct = Math.max(15, ...stats.openDigits.map((x) => x.percentage));
                  const barW = Math.min(100, (pct / maxPct) * 100);
                  return (
                    <div key={d} className="flex items-center gap-3 text-xs">
                      <span className="w-6 font-mono font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                        {d}
                      </span>
                      <div className="flex-1 h-2.5 rounded-sm bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-amber-600 dark:bg-amber-500 transition-all"
                          style={{ width: `${barW}%` }}
                        />
                      </div>
                      <span className="w-20 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {count} ({pct}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-sky-600" />
                  Close Digit Distribution (0–9)
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('method1')}
                  className="text-xs text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-1"
                >
                  Full Stats <ArrowRight className="w-3 h-3" />
                </button>
              </div>
              <div className="mt-4 space-y-2.5">
                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => {
                  const item = stats.closeDigits.find((x) => Number(x.key) === d);
                  const count = item?.count || 0;
                  const pct = item?.percentage || 0;
                  const maxPct = Math.max(15, ...stats.closeDigits.map((x) => x.percentage));
                  const barW = Math.min(100, (pct / maxPct) * 100);
                  return (
                    <div key={d} className="flex items-center gap-3 text-xs">
                      <span className="w-6 font-mono font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                        {d}
                      </span>
                      <div className="flex-1 h-2.5 rounded-sm bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-sky-600 dark:bg-sky-500 transition-all"
                          style={{ width: `${barW}%` }}
                        />
                      </div>
                      <span className="w-20 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {count} ({pct}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Most Frequent Jodis, Panna Category Dist, Jodi Family Dist (Widgets 9, 10, 11) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Most Frequent Jodis */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Most Frequent Jodis
              </h2>
              <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                {stats.jodis
                  .filter((j) => j.count > 0)
                  .slice(0, 8)
                  .map((j) => (
                    <div key={j.key} className="py-2 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-sm text-slate-900 dark:text-slate-100 tabular-nums">
                          {j.key}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {customJodiMap.get(j.key)?.family || 'Family'}
                        </span>
                      </div>
                      <div className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {j.count}× · {j.percentage}%
                      </div>
                    </div>
                  ))}
              </div>
            </div>

            {/* Panna Category Distribution */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Layers className="w-4 h-4 text-emerald-600" />
                Panna Category Split
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Across {pannaCategoryCounts.totalPannas} Open & Close Pannas
              </p>
              <div className="mt-4 space-y-4">
                {(['Single', 'Double', 'Triple'] as const).map((cat) => {
                  const count = pannaCategoryCounts.counts[cat];
                  const pct =
                    pannaCategoryCounts.totalPannas > 0
                      ? Number(((count / pannaCategoryCounts.totalPannas) * 100).toFixed(1))
                      : 0;
                  return (
                    <div key={cat}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {cat} Panna
                        </span>
                        <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                          {count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2.5 rounded-sm bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full ${
                            cat === 'Single'
                              ? 'bg-emerald-600'
                              : cat === 'Double'
                                ? 'bg-amber-500'
                                : 'bg-rose-600'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Half Red</div>
                  <div className="font-mono font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                    {stats.redCategories.halfRed.count} ({stats.redCategories.halfRed.percentage}%)
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Full Red</div>
                  <div className="font-mono font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                    {stats.redCategories.fullRed.count} ({stats.redCategories.fullRed.percentage}%)
                  </div>
                </div>
              </div>
            </div>

            {/* Jodi Family Distribution */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Jodi Family Distribution
              </h2>
              <div className="mt-3 space-y-2 max-h-64 overflow-y-auto pr-1">
                {stats.jodiFamilies.map((f) => (
                  <div key={f.key} className="flex items-center justify-between text-xs py-1">
                    <span className="text-slate-700 dark:text-slate-300 font-medium">{f.key}</span>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {f.count} ({f.percentage}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Recent Results Table (Widget 12) */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-slate-500" />
                Recent Results
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('chart')}
                className="text-xs font-medium text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1"
              >
                Open Full Chart <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 px-4 font-medium">Date</th>
                    <th className="py-2.5 px-4 font-medium">Open Panna</th>
                    <th className="py-2.5 px-4 font-medium">Open</th>
                    <th className="py-2.5 px-4 font-medium">Jodi</th>
                    <th className="py-2.5 px-4 font-medium">Close</th>
                    <th className="py-2.5 px-4 font-medium">Close Panna</th>
                    <th className="py-2.5 px-4 font-medium">Family</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                  {recentTen.map((r) => {
                    const isPending = r.result_stage === 'open_declared' || r.close_number === null;
                    const isRed = !isPending && (r.jodi_family === 'Half Red' || r.jodi_family === 'Full Red');
                    return (
                      <tr key={r.result_id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">{r.date}</td>
                        <td className="py-2.5 px-4">
                          {r.open_panna}{' '}
                          <span className="font-sans text-[11px] text-slate-400">
                            ({r.open_panna_type[0]})
                          </span>
                        </td>
                        <td className="py-2.5 px-4 font-semibold">{r.open_number}</td>
                        <td
                          className={`py-2.5 px-4 font-bold ${
                            isPending
                              ? 'text-amber-600 dark:text-amber-400'
                              : isRed
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {isPending ? `${r.open_number}*` : r.jodi}
                        </td>
                        <td className="py-2.5 px-4 font-semibold">
                          {r.close_number !== null ? r.close_number : '—'}
                        </td>
                        <td className="py-2.5 px-4">
                          {isPending ? (
                            <span className="font-sans text-xs text-amber-600 dark:text-amber-400">Pending</span>
                          ) : (
                            <>
                              {r.close_panna}{' '}
                              <span className="font-sans text-[11px] text-slate-400">
                                {r.close_panna_type ? `(${r.close_panna_type[0]})` : ''}
                              </span>
                            </>
                          )}
                        </td>
                        <td className="py-2.5 px-4 font-sans text-slate-600 dark:text-slate-400">
                          {r.jodi_family}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
