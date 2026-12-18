import React, { useMemo, useState } from 'react';
import { AlertTriangle, Cpu, GitCompare, RefreshCw, RotateCcw, Scale, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  computeMethod1Analysis,
  computeMethod2Analysis,
  filterResultsByPeriod,
  runWalkForwardBacktest,
} from '../lib/analysisEngine';
import { auth } from '../lib/firebase';
import { AnalysisPeriod, StatItem } from '../types/kalyan';

function StatItemsTable({
  title,
  items,
  maxRows = 20,
}: {
  title: string;
  items: StatItem[];
  maxRows?: number;
}) {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
        <span className="text-xs text-slate-500 tabular-nums">{items.length} entries</span>
      </div>
      <div className="overflow-x-auto max-h-80 overflow-y-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 sticky top-0">
            <tr>
              <th className="py-2 px-3 font-medium">Item</th>
              <th className="py-2 px-3 font-medium text-right">Hits</th>
              <th className="py-2 px-3 font-medium text-right">%</th>
              <th className="py-2 px-3 font-medium">Last Seen</th>
              <th className="py-2 px-3 font-medium text-right">Since Last</th>
              <th className="py-2 px-3 font-medium text-right">Avg Gap</th>
              <th className="py-2 px-3 font-medium text-right">Max Gap</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
            {items.slice(0, maxRows).map((item) => (
              <tr key={item.key} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td className="py-2 px-3 font-semibold text-slate-900 dark:text-slate-100 font-sans">
                  {item.label}
                </td>
                <td className="py-2 px-3 text-right">{item.count}</td>
                <td className="py-2 px-3 text-right">{item.percentage}%</td>
                <td className="py-2 px-3 text-slate-500">{item.lastDate || 'Never'}</td>
                <td className="py-2 px-3 text-right">
                  {item.recordsSinceLast !== null ? item.recordsSinceLast : '—'}
                </td>
                <td className="py-2 px-3 text-right">
                  {item.avgGap !== null ? item.avgGap : '—'}
                </td>
                <td className="py-2 px-3 text-right">
                  {item.maxGap !== null ? item.maxGap : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AnalysisViews({
  mode,
}: {
  mode: 'method1' | 'method2' | 'comparison';
}) {
  const {
    activeGameId,
    activeGame,
    results,
    analysisSettings,
    customJodiMap,
    workbenchState,
    updateWorkbenchState,
    resetWorkbenchBlank,
    generateFreshPredictions,
    loadingResults,
  } = useApp();
  const period = workbenchState.period;
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [m1Category, setM1Category] = useState<
    'digits' | 'jodis' | 'pannas' | 'families' | 'patterns' | 'missing'
  >('digits');
  const [warmupWindow, setWarmupWindow] = useState(15);
  const [aiComment, setAiComment] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [generatingBusy, setGeneratingBusy] = useState(false);

  const setPeriod = (p: AnalysisPeriod) => {
    updateWorkbenchState({ period: p }, activeGameId);
  };

  const handleResetAnalysis = async () => {
    await resetWorkbenchBlank(activeGameId);
  };

  const handleGenerateAnalysis = async () => {
    setGeneratingBusy(true);
    try {
      await generateFreshPredictions({}, activeGameId);
    } finally {
      setGeneratingBusy(false);
    }
  };

  const scopedResults = useMemo(
    () => filterResultsByPeriod(results, period, customStart, customEnd),
    [results, period, customStart, customEnd]
  );

  const m1 = useMemo(
    () => computeMethod1Analysis(scopedResults, customJodiMap),
    [scopedResults, customJodiMap]
  );

  const m2 = useMemo(
    () =>
      computeMethod2Analysis(
        scopedResults,
        analysisSettings || undefined,
        customJodiMap,
        workbenchState.targetDate
      ),
    [scopedResults, analysisSettings, customJodiMap, workbenchState.targetDate]
  );

  const backtest = useMemo(
    () => runWalkForwardBacktest(scopedResults, warmupWindow, analysisSettings || undefined, customJodiMap),
    [scopedResults, warmupWindow, analysisSettings, customJodiMap]
  );

  const handleRequestAiInterpretation = async () => {
    if (!m2.sufficientData) return;
    if (!auth.currentUser) {
      setAiError('Sign in to generate AI narrative commentary; all quantitative tables above work offline in Guest mode.');
      return;
    }
    setAiLoading(true);
    setAiError(null);
    try {
      const token = await auth.currentUser.getIdToken();
      const resp = await fetch('/api/ai/interpret', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          gameName: activeGame?.name || 'Kalyan',
          sampleSize: m2.sampleSize,
          method2Summary: m2.summary,
          signals: m2.signals,
          topOpens: m2.openScores.slice(0, 3),
          topCloses: m2.closeScores.slice(0, 3),
        }),
      });
      const data = (await resp.json()) as { interpretation?: string; error?: string };
      if (!resp.ok) throw new Error(data.error || 'Request failed');
      setAiComment(data.interpretation || '');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Failed to generate commentary');
    } finally {
      setAiLoading(false);
    }
  };

  const blankPanel = (
    <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center space-y-4">
      <Sparkles className="w-9 h-9 mx-auto text-amber-500" />
      <div className="space-y-1">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          Analysis Session Cleared (Blank)
        </h2>
        <p className="max-w-md mx-auto text-xs text-slate-500 dark:text-slate-400">
          Workspace Reset is active across Dashboard, Homepage, Prediction Workbench & Method views for draw {workbenchState.targetDate}. Click Generate Prediction to calculate fresh predictions and resume analysis.
        </p>
      </div>
      <button
        type="button"
        disabled={generatingBusy || loadingResults}
        onClick={() => void handleGenerateAnalysis()}
        className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50 inline-flex items-center gap-2"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${generatingBusy ? 'animate-spin' : ''}`} />
        {generatingBusy ? 'Generating...' : 'Generate Prediction'}
      </button>
    </div>
  );

  const periodToolbar = (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 overflow-x-auto">
        {(['all', '7', '15', '30', '60', '90', 'custom'] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPeriod(p)}
            className={`px-2.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
              period === p
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {p === 'all' ? 'All-Time' : p === 'custom' ? 'Custom' : `Last ${p}`}
          </button>
        ))}
      </div>
      {period === 'custom' && (
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={customStart}
            onChange={(e) => setCustomStart(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
          <span className="text-xs text-slate-400">to</span>
          <input
            type="date"
            value={customEnd}
            onChange={(e) => setCustomEnd(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </div>
      )}
      <button
        type="button"
        disabled={generatingBusy || loadingResults}
        onClick={() => void handleResetAnalysis()}
        className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap shrink-0"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        Reset
      </button>
      <button
        type="button"
        disabled={generatingBusy || loadingResults}
        onClick={() => void handleGenerateAnalysis()}
        className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap shrink-0"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${generatingBusy ? 'animate-spin' : ''}`} />
        {generatingBusy ? 'Generating...' : 'Generate Prediction'}
      </button>
    </div>
  );

  if (mode === 'method1') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              Method 1 · Statistical History Engine
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {activeGame?.name} · Analyzing {m1.sampleSize} records ({m1.dateRange.start || '—'} to {m1.dateRange.end || '—'})
            </p>
          </div>
          {periodToolbar}
        </div>

        {workbenchState.isBlank ? (
          blankPanel
        ) : m1.sampleSize === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500">
            No historical data available in this time window.
          </div>
        ) : (
          <>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 overflow-x-auto w-fit max-w-full">
              {(
                [
                  { id: 'digits', label: 'Open & Close Digits' },
                  { id: 'jodis', label: 'Jodis & Recurring' },
                  { id: 'pannas', label: 'Pannas (S / D / T)' },
                  { id: 'families', label: 'Families & Red' },
                  { id: 'patterns', label: 'Transitions & Day-Wise' },
                  { id: 'missing', label: 'Not Seen Recently' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setM1Category(t.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                    m1Category === t.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {m1Category === 'digits' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <StatItemsTable title="Open Digit Frequency (0–9)" items={m1.openDigits} maxRows={10} />
                <StatItemsTable title="Close Digit Frequency (0–9)" items={m1.closeDigits} maxRows={10} />
              </div>
            )}

            {m1Category === 'jodis' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <StatItemsTable title="Jodi Frequency (00–99)" items={m1.jodis} maxRows={50} />
                <StatItemsTable title="Recurring Jodis (2+ Hits)" items={m1.recurringCombinations} maxRows={20} />
              </div>
            )}

            {m1Category === 'pannas' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <StatItemsTable title="All Pannas Frequency" items={m1.pannas} maxRows={40} />
                <StatItemsTable title="Single Pannas Frequency" items={m1.singlePannas} maxRows={40} />
                <StatItemsTable title="Double Pannas Frequency" items={m1.doublePannas} maxRows={40} />
                <StatItemsTable title="Triple Pannas Frequency" items={m1.triplePannas} maxRows={40} />
              </div>
            )}

            {m1Category === 'families' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <StatItemsTable title="Panna Family Frequency (0–9)" items={m1.pannaFamilies} maxRows={10} />
                  <StatItemsTable title="Jodi Family Frequency" items={m1.jodiFamilies} maxRows={12} />
                </div>
                <StatItemsTable
                  title="Half Red & Full Red Summary"
                  items={[m1.redCategories.halfRed, m1.redCategories.fullRed]}
                  maxRows={2}
                />
              </div>
            )}

            {m1Category === 'patterns' && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                    <div className="text-slate-500">Consecutive Open Repeat</div>
                    <div className="mt-1 text-xl font-bold font-mono tabular-nums">
                      {m1.consecutivePatterns.openRepeatCount}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                    <div className="text-slate-500">Consecutive Close Repeat</div>
                    <div className="mt-1 text-xl font-bold font-mono tabular-nums">
                      {m1.consecutivePatterns.closeRepeatCount}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                    <div className="text-slate-500">Consecutive Jodi Repeat</div>
                    <div className="mt-1 text-xl font-bold font-mono tabular-nums">
                      {m1.consecutivePatterns.jodiRepeatCount}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                    <div className="text-slate-500">Prev Close = Next Open</div>
                    <div className="mt-1 text-xl font-bold font-mono tabular-nums">
                      {m1.consecutivePatterns.closeToNextOpenMatchCount}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                    <div className="text-slate-500">Max Family Streak</div>
                    <div className="mt-1 text-xl font-bold font-mono tabular-nums">
                      {m1.consecutivePatterns.sameJodiFamilyStreakMax}
                    </div>
                  </div>
                </div>

                {/* Day-wise stats */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                    <h3 className="text-sm font-semibold">Day-Wise Historical Breakdown</h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs font-mono tabular-nums">
                      <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-sans border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="py-2 px-4">Day</th>
                          <th className="py-2 px-4 text-right">Records</th>
                          <th className="py-2 px-4 text-right">Most Common Open</th>
                          <th className="py-2 px-4 text-right">Most Common Close</th>
                          <th className="py-2 px-4 text-right">Most Common Jodi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {m1.dayWiseStats.map((d) => (
                          <tr key={d.day}>
                            <td className="py-2 px-4 font-sans font-medium">{d.day}</td>
                            <td className="py-2 px-4 text-right">{d.total}</td>
                            <td className="py-2 px-4 text-right">{d.topOpen ?? '—'}</td>
                            <td className="py-2 px-4 text-right">{d.topClose ?? '—'}</td>
                            <td className="py-2 px-4 text-right font-bold">{d.topJodi ?? '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Open-to-Close Matrix */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 overflow-x-auto">
                  <h3 className="text-sm font-semibold mb-3">Open-to-Close Empirical Pairing Matrix (Rows = Open, Cols = Close)</h3>
                  <table className="w-full text-center text-xs font-mono tabular-nums border-collapse">
                    <thead>
                      <tr className="text-slate-500 border-b border-slate-200 dark:border-slate-800">
                        <th className="py-1.5 px-2 text-left">O \ C</th>
                        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((c) => (
                          <th key={c} className="py-1.5 px-2">{c}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((o) => (
                        <tr key={o}>
                          <td className="py-1.5 px-2 text-left font-bold text-amber-600 dark:text-amber-400">
                            {o}
                          </td>
                          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((c) => {
                            const val = m1.openToCloseMatrix[o]?.[c] || 0;
                            return (
                              <td
                                key={c}
                                className={`py-1.5 px-2 ${
                                  val > 0
                                    ? 'font-semibold text-slate-900 dark:text-slate-100'
                                    : 'text-slate-300 dark:text-slate-700'
                                }`}
                              >
                                {val}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {m1Category === 'missing' && (
              <div className="space-y-4">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-3 text-xs text-slate-600 dark:text-slate-400">
                  Statistical Independence Note: A number or Jodi that has not appeared recently is NOT mathematically "due" to appear next. Gap metrics strictly report past intervals.
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <StatItemsTable title="Open Digits Ranked by Records Since Last" items={m1.missingOpenDigits} maxRows={10} />
                  <StatItemsTable title="Top 20 Jodis Longest Since Last Seen" items={m1.missingJodisTop} maxRows={20} />
                </div>
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  if (mode === 'method2') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Cpu className="w-6 h-6 text-amber-600" />
              Method 2 · AI Pattern Analysis Engine
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Markov transitions · Bayesian Dirichlet-Multinomial · EWMA · Window drift · Sequence similarity
            </p>
          </div>
          {periodToolbar}
        </div>

        {workbenchState.isBlank ? (
          blankPanel
        ) : !m2.sufficientData ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
            <AlertTriangle className="w-9 h-9 mx-auto text-amber-500" />
            <h2 className="mt-3 text-base font-semibold">Insufficient Data</h2>
            <p className="mt-1.5 max-w-lg mx-auto text-xs text-slate-600 dark:text-slate-400">
              {m2.summary}
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                <div className="text-slate-500">Data Quantity Used</div>
                <div className="mt-1 text-2xl font-bold font-mono tabular-nums">{m2.sampleSize}</div>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                <div className="text-slate-500">Confidence / Dispersion Tier</div>
                <div className="mt-1 text-base font-semibold">{m2.confidenceTier}</div>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                <div className="text-slate-500">Sub-Model Agreement</div>
                <div className="mt-1 text-2xl font-bold font-mono tabular-nums">
                  {m2.modelAgreementRatio}%
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">Analytical Summary & Key Signals</h2>
                <button
                  type="button"
                  onClick={handleRequestAiInterpretation}
                  disabled={aiLoading}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-50 flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {aiLoading ? 'Synthesizing...' : 'Generate AI Interpretation'}
                </button>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">{m2.summary}</p>
              {aiError && <p className="text-xs text-rose-600">{aiError}</p>}
              {aiComment && (
                <div className="rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/20 p-3 text-xs text-slate-800 dark:text-slate-200 whitespace-pre-line">
                  {aiComment}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                {m2.signals.map((sig) => (
                  <div
                    key={sig.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {sig.title}
                      </span>
                      <span className="font-mono font-semibold text-amber-600 dark:text-amber-400">
                        {sig.metric}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-600 dark:text-slate-400">{sig.reason}</p>
                    <div className="mt-1 text-[11px] text-slate-400 capitalize">
                      Model: {sig.category} · Signal strength: {sig.strength}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Open & Close Multi-Model Tables */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {[
                { title: 'Open Digit Multi-Model Scores', rows: m2.openScores },
                { title: 'Close Digit Multi-Model Scores', rows: m2.closeScores },
              ].map((panel) => (
                <div
                  key={panel.title}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
                >
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                    <h3 className="text-sm font-semibold">{panel.title}</h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs font-mono tabular-nums">
                      <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-sans border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="py-2 px-3">Digit</th>
                          <th className="py-2 px-3 text-right">Markov</th>
                          <th className="py-2 px-3 text-right">Bayes (±CI)</th>
                          <th className="py-2 px-3 text-right">EWMA</th>
                          <th className="py-2 px-3 text-right">Z-Drift</th>
                          <th className="py-2 px-3 text-right">Composite</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {panel.rows.map((r) => (
                          <tr key={r.digit}>
                            <td className="py-2 px-3 font-bold text-amber-600 dark:text-amber-400">
                              {r.digit}
                            </td>
                            <td className="py-2 px-3 text-right">{(r.markovProb * 100).toFixed(1)}%</td>
                            <td className="py-2 px-3 text-right">
                              {(r.bayesianPosterior * 100).toFixed(1)}% (±{(r.bayesianCredibleWidth * 50).toFixed(1)}%)
                            </td>
                            <td className="py-2 px-3 text-right">{(r.ewmaScore * 100).toFixed(1)}%</td>
                            <td className="py-2 px-3 text-right">{r.driftZScore > 0 ? `+${r.driftZScore}` : r.driftZScore}</td>
                            <td className="py-2 px-3 text-right font-semibold">{r.compositeScore}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    );
  }

  // Method Comparison + Walk-Forward Historical Backtesting
  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <GitCompare className="w-6 h-6 text-amber-600" />
            Method Comparison & Historical Backtesting
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Strict chronological walk-forward validation (zero future data leakage) against random & frequency baselines.
          </p>
        </div>
        {periodToolbar}
      </div>

      {workbenchState.isBlank ? (
        blankPanel
      ) : (
        <>
          {/* Capability Comparison Table */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="py-3 px-4 font-medium">Analytical Dimension</th>
              <th className="py-3 px-4 font-medium">Method 1 (Statistical History)</th>
              <th className="py-3 px-4 font-medium">Method 2 (AI Pattern Engine)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {[
              ['Historical frequency', 'Yes (Exact counts & percentages)', 'Yes (Bayesian Dirichlet smoothed)'],
              ['Family analysis', 'Yes (Panna & Jodi family distributions)', 'Yes (Recent vs baseline family drift)'],
              ['Recent trends', 'Yes (7 / 15 / 30 / 60 / 90 windows)', 'Yes (EWMA decay & Z-score drift)'],
              ['Transition analysis', 'Basic (Open-to-Close counts)', 'Advanced (First-order Markov matrices)'],
              ['Statistical modelling', 'Limited (Empirical gaps & streaks)', 'Advanced (Bayes, EWMA, 3-draw sequence matching)'],
              ['Backtesting', 'Yes (Walk-forward chronological)', 'Yes (Walk-forward + Brier calibration)'],
            ].map(([feat, m1Desc, m2Desc]) => (
              <tr key={feat}>
                <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">{feat}</td>
                <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">{m1Desc}</td>
                <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">{m2Desc}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Backtesting Controls & Results */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold flex items-center gap-2">
              <Scale className="w-4 h-4 text-amber-600" />
              Walk-Forward Backtest Results
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              At every historical point t, models observe only records [0..t-1] to evaluate record t.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span>Warmup Window:</span>
            <select
              value={warmupWindow}
              onChange={(e) => setWarmupWindow(Number(e.target.value))}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value={10}>10 records</option>
              <option value={15}>15 records</option>
              <option value={25}>25 records</option>
              <option value={40}>40 records</option>
            </select>
          </div>
        </div>

        {backtest.insufficient ? (
          <div className="p-6 text-center text-xs text-slate-500 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
            At least {backtest.minRequired} chronological records are required for backtesting with a {warmupWindow}-record warmup (currently {scopedResults.length}).
          </div>
        ) : (
          <div className="space-y-4">
            <div className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
              Evaluated <strong className="text-slate-900 dark:text-slate-100">{backtest.method1.sampleEvaluated}</strong> out-of-sample draws.
            </div>

            {(!backtest.method1.beatsRandomJodi || !backtest.method2.beatsRandomJodi) && (
              <div className="rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-xs text-amber-900 dark:text-amber-200">
                Baseline Check: {!backtest.method1.beatsRandomJodi ? 'Method 1 ' : ''}
                {!backtest.method1.beatsRandomJodi && !backtest.method2.beatsRandomJodi ? 'and ' : ''}
                {!backtest.method2.beatsRandomJodi ? 'Method 2 ' : ''}
                did not outperform the uniform 8% Top-8 Jodi random baseline on this sample—historical game draws exhibit strong stochastic variance.
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono tabular-nums">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-sans border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 px-4">Metric</th>
                    <th className="py-2.5 px-4 text-right">Method 1</th>
                    <th className="py-2.5 px-4 text-right">Method 2</th>
                    <th className="py-2.5 px-4 text-right">Freq Baseline</th>
                    <th className="py-2.5 px-4 text-right">Random Baseline</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  <tr>
                    <td className="py-2.5 px-4 font-sans">Open Top-1 Digit</td>
                    <td className="py-2.5 px-4 text-right">{backtest.method1.openTop1Accuracy}%</td>
                    <td className="py-2.5 px-4 text-right">{backtest.method2.openTop1Accuracy}%</td>
                    <td className="py-2.5 px-4 text-right">{backtest.method1.frequencyBaselines.openTop1}%</td>
                    <td className="py-2.5 px-4 text-right">10.0%</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-sans">Open Top-2 Digits</td>
                    <td className="py-2.5 px-4 text-right">{backtest.method1.openTop2Accuracy}%</td>
                    <td className="py-2.5 px-4 text-right">{backtest.method2.openTop2Accuracy}%</td>
                    <td className="py-2.5 px-4 text-right">{backtest.method1.frequencyBaselines.openTop2}%</td>
                    <td className="py-2.5 px-4 text-right">20.0%</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-sans">Close Top-1 Digit</td>
                    <td className="py-2.5 px-4 text-right">{backtest.method1.closeTop1Accuracy}%</td>
                    <td className="py-2.5 px-4 text-right">{backtest.method2.closeTop1Accuracy}%</td>
                    <td className="py-2.5 px-4 text-right">{backtest.method1.frequencyBaselines.closeTop1}%</td>
                    <td className="py-2.5 px-4 text-right">10.0%</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-sans">Close Top-2 Digits</td>
                    <td className="py-2.5 px-4 text-right">{backtest.method1.closeTop2Accuracy}%</td>
                    <td className="py-2.5 px-4 text-right">{backtest.method2.closeTop2Accuracy}%</td>
                    <td className="py-2.5 px-4 text-right">{backtest.method1.frequencyBaselines.closeTop2}%</td>
                    <td className="py-2.5 px-4 text-right">20.0%</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-sans">Jodi Top-1 Exact</td>
                    <td className="py-2.5 px-4 text-right">{backtest.method1.jodiTop1Accuracy}%</td>
                    <td className="py-2.5 px-4 text-right">{backtest.method2.jodiTop1Accuracy}%</td>
                    <td className="py-2.5 px-4 text-right">{backtest.method1.frequencyBaselines.jodiTop1}%</td>
                    <td className="py-2.5 px-4 text-right">1.0%</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-sans">Jodi Top-3</td>
                    <td className="py-2.5 px-4 text-right">{backtest.method1.jodiTop3Accuracy}%</td>
                    <td className="py-2.5 px-4 text-right">{backtest.method2.jodiTop3Accuracy}%</td>
                    <td className="py-2.5 px-4 text-right">—</td>
                    <td className="py-2.5 px-4 text-right">3.0%</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-sans">Jodi Top-8</td>
                    <td className="py-2.5 px-4 text-right font-semibold">{backtest.method1.jodiTop8Accuracy}%</td>
                    <td className="py-2.5 px-4 text-right font-semibold">{backtest.method2.jodiTop8Accuracy}%</td>
                    <td className="py-2.5 px-4 text-right">{backtest.method1.frequencyBaselines.jodiTop8}%</td>
                    <td className="py-2.5 px-4 text-right">8.0%</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-sans">Panna Family Top-1</td>
                    <td className="py-2.5 px-4 text-right">{backtest.method1.pannaFamilyTop1Accuracy}%</td>
                    <td className="py-2.5 px-4 text-right">{backtest.method2.pannaFamilyTop1Accuracy}%</td>
                    <td className="py-2.5 px-4 text-right">—</td>
                    <td className="py-2.5 px-4 text-right">10.0%</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-sans">Brier Calibration (Open / Close)</td>
                    <td className="py-2.5 px-4 text-right">N/A</td>
                    <td className="py-2.5 px-4 text-right">
                      {backtest.method2.brierScoreOpen} / {backtest.method2.brierScoreClose}
                    </td>
                    <td className="py-2.5 px-4 text-right">0.9000 (Uniform)</td>
                    <td className="py-2.5 px-4 text-right">0.9000</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
        </>
      )}
    </div>
  );
}
