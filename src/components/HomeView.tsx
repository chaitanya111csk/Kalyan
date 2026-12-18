import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart2,
  CheckCircle2,
  Cpu,
  Database,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Table2,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  buildRankWiseComparison,
  generatePostOpenPrediction,
  generatePredictions,
  sortResultsChronologically,
} from '../lib/analysisEngine';
import { formatAppError } from '../lib/errorUtils';
import {
  AgreedJodiItem,
  HalfPredictionComparison,
  RankWiseJodiItem,
  RankWiseRow,
} from '../types/kalyan';

function RankWiseTable({
  title,
  subtitle,
  icon,
  rows,
  emptyText,
  accentClass,
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  rows: RankWiseRow[];
  emptyText: string;
  accentClass: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-900/80">
        <div className="flex items-center gap-2">
          {icon}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wide text-slate-900 dark:text-slate-100">
              {title}
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{subtitle}</p>
          </div>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="p-5 text-center text-xs text-slate-500 dark:text-slate-400">
          {emptyText}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50/40 dark:bg-slate-900/40">
              <tr>
                <th className="py-2 px-3 font-medium">Rank</th>
                <th className="py-2 px-3 font-medium">Ank</th>
                <th className="py-2 px-3 font-medium">Panna</th>
                <th className="py-2 px-3 font-medium">Jodi</th>
                <th className="py-2 px-3 font-medium text-right">Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
              {rows.map((r) => (
                <tr key={r.rank} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                  <td className="py-2.5 px-3 text-slate-500 font-semibold">#{r.rank}</td>
                  <td className={`py-2.5 px-3 text-base font-bold ${accentClass}`}>{r.ank}</td>
                  <td className="py-2.5 px-3 text-slate-800 dark:text-slate-200">
                    {r.pannas.length > 0 ? (
                      <span>{r.pannas.map((p) => p.panna).join(', ')}</span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 font-bold text-amber-600 dark:text-amber-400">
                    {r.jodi || '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-300">
                    {r.score}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function RankWiseJodiTable({
  title,
  subtitle,
  icon,
  rows,
  emptyText,
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  rows: RankWiseJodiItem[];
  emptyText: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 overflow-hidden">
      <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 bg-slate-50/70 dark:bg-slate-900/80">
        {icon}
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wide text-slate-900 dark:text-slate-100">
            {title}
          </h4>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{subtitle}</p>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="p-4 text-center text-xs text-slate-500 dark:text-slate-400">
          {emptyText}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50/40 dark:bg-slate-900/40">
              <tr>
                <th className="py-2 px-3 font-medium">Rank</th>
                <th className="py-2 px-3 font-medium">Jodi</th>
                <th className="py-2 px-3 font-medium">Family</th>
                <th className="py-2 px-3 font-medium text-right">Hits</th>
                <th className="py-2 px-3 font-medium text-right">Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
              {rows.map((r) => (
                <tr key={r.jodi} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                  <td className="py-2 px-3 text-slate-500 font-semibold">#{r.rank}</td>
                  <td className="py-2 px-3 text-sm font-bold text-amber-600 dark:text-amber-400">
                    {r.jodi}
                  </td>
                  <td className="py-2 px-3 font-sans text-slate-700 dark:text-slate-300">
                    {r.family}
                  </td>
                  <td className="py-2 px-3 text-right text-slate-600 dark:text-slate-300">
                    {r.hits}
                  </td>
                  <td className="py-2 px-3 text-right text-slate-600 dark:text-slate-300">
                    {r.score}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function JodiAgreeStrip({
  label,
  agreed,
  statsTop,
  aiTop,
  sufficientAi,
}: {
  label: string;
  agreed: AgreedJodiItem[];
  statsTop?: RankWiseJodiItem;
  aiTop?: RankWiseJodiItem;
  sufficientAi: boolean;
}) {
  return (
    <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-3.5 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{label}</span>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
          {agreed.length} agreed Jodi(s)
        </span>
      </div>

      {!sufficientAi ? (
        <p className="text-xs text-slate-600 dark:text-slate-400">
          AI Jodi ranking requires at least 15 completed draws. Stats rankings are shown below.
        </p>
      ) : agreed.length === 0 ? (
        <div className="text-xs text-slate-600 dark:text-slate-300">
          No direct Top-8 Jodi overlap. Top Stats Jodi:{' '}
          <strong className="font-mono">{statsTop?.jodi || '—'}</strong> · Top AI Jodi:{' '}
          <strong className="font-mono">{aiTop?.jodi || '—'}</strong>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80 border-b border-emerald-200/70 dark:border-emerald-900/50">
              <tr>
                <th className="py-1.5 px-2 font-medium">Consensus Rank</th>
                <th className="py-1.5 px-2 font-medium">Jodi</th>
                <th className="py-1.5 px-2 font-medium">Family</th>
                <th className="py-1.5 px-2 font-medium text-right">Stats / AI Rank</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-emerald-200/50 dark:divide-emerald-900/40 font-mono tabular-nums">
              {agreed.map((item, idx) => (
                <tr key={item.jodi}>
                  <td className="py-1.5 px-2 font-semibold text-emerald-800 dark:text-emerald-300">
                    #{idx + 1}
                  </td>
                  <td className="py-1.5 px-2 text-base font-bold text-amber-600 dark:text-amber-400">
                    {item.jodi}
                  </td>
                  <td className="py-1.5 px-2 font-sans text-slate-700 dark:text-slate-300">
                    {item.family}
                  </td>
                  <td className="py-1.5 px-2 text-right text-slate-600 dark:text-slate-300">
                    Stats #{item.statsRank} · AI #{item.aiRank}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function PredictionHalfBox({
  title,
  subtitle,
  comparison,
  rowLimit,
  headerRight,
  ankAccent,
  jodiHeading,
}: {
  title: string;
  subtitle: string;
  comparison: HalfPredictionComparison;
  rowLimit: number;
  headerRight?: React.ReactNode;
  ankAccent: string;
  jodiHeading: string;
}) {
  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
      {/* Box Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">{title}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {subtitle} · Based on {comparison.recordsUsed} completed draws
          </p>
        </div>
        {headerRight}
      </div>

      {!comparison.sufficientStats ? (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
          At least 5 completed historical records are needed to compute rank-wise predictions (currently{' '}
          {comparison.recordsUsed}).
        </div>
      ) : (
        <>
          {/* BOTH AGREE BOX (Ank, Panna & Paired Jodi) ABOVE the Stats & AI tables */}
          <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Both Agree (Stats + AI Consensus · Ank, Panna & Jodi)</span>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {comparison.bothAgree.length} agreed Ank(s)
              </span>
            </div>

            {!comparison.sufficientAi ? (
              <p className="text-xs text-slate-600 dark:text-slate-400">
                AI Pattern Engine requires at least 15 completed records (currently{' '}
                {comparison.recordsUsed}). Stats rankings are shown below.
              </p>
            ) : comparison.bothAgree.length === 0 ? (
              <div className="text-xs text-slate-600 dark:text-slate-300">
                No direct Top-4 Ank overlap between Stats and AI on this draw. Top Stats Ank:{' '}
                <strong className="font-mono">{comparison.statsRanks[0]?.ank}</strong> (
                <span className="font-mono">
                  {comparison.statsRanks[0]?.pannas.map((p) => p.panna).join(', ')}
                </span>
                {comparison.statsRanks[0]?.jodi ? ` · Jodi ${comparison.statsRanks[0].jodi}` : ''}) · Top AI Ank:{' '}
                <strong className="font-mono">{comparison.aiRanks[0]?.ank}</strong> (
                <span className="font-mono">
                  {comparison.aiRanks[0]?.pannas.map((p) => p.panna).join(', ')}
                </span>
                {comparison.aiRanks[0]?.jodi ? ` · Jodi ${comparison.aiRanks[0].jodi}` : ''})
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80 border-b border-emerald-200/70 dark:border-emerald-900/50">
                    <tr>
                      <th className="py-1.5 px-2 font-medium">Consensus Rank</th>
                      <th className="py-1.5 px-2 font-medium">Ank</th>
                      <th className="py-1.5 px-2 font-medium">Agreed Pannas</th>
                      <th className="py-1.5 px-2 font-medium">Paired Jodi</th>
                      <th className="py-1.5 px-2 font-medium text-right">Stats / AI Rank</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-emerald-200/50 dark:divide-emerald-900/40 font-mono tabular-nums">
                    {comparison.bothAgree.map((item, idx) => (
                      <tr key={item.ank}>
                        <td className="py-2 px-2 font-semibold text-emerald-800 dark:text-emerald-300">
                          #{idx + 1}
                        </td>
                        <td className="py-2 px-2 text-lg font-bold text-emerald-700 dark:text-emerald-400">
                          {item.ank}
                        </td>
                        <td className="py-2 px-2 font-semibold text-slate-900 dark:text-slate-100">
                          {item.pannas.map((p) => p.panna).join(', ')}
                        </td>
                        <td className="py-2 px-2 font-bold text-amber-600 dark:text-amber-400">
                          {item.jodi || '—'}
                        </td>
                        <td className="py-2 px-2 text-right text-slate-600 dark:text-slate-300">
                          Stats #{item.statsRank} · AI #{item.aiRank}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* TWO TABLES BELOW: 1st = Stats, 2nd = AI */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <RankWiseTable
              title="1. Stats (Method 1)"
              subtitle="Rank-wise frequency, Pannas & paired Jodi"
              icon={<BarChart2 className="w-4 h-4 text-amber-600 shrink-0" />}
              rows={comparison.statsRanks.slice(0, rowLimit)}
              emptyText="No statistical rankings available."
              accentClass={ankAccent}
            />
            <RankWiseTable
              title="2. AI (Method 2)"
              subtitle="Rank-wise Markov/Bayes, Pannas & paired Jodi"
              icon={<Cpu className="w-4 h-4 text-sky-600 shrink-0" />}
              rows={comparison.aiRanks.slice(0, rowLimit)}
              emptyText={`Requires at least 15 completed draws (currently ${comparison.recordsUsed}).`}
              accentClass={ankAccent}
            />
          </div>

          {/* JODI PREDICTIONS SECTION (Both Agree above Stats & AI Jodi tables) */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                {jodiHeading}
              </h3>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                Rank #1 to #{Math.min(rowLimit, Math.max(comparison.jodiStatsRanks.length, 1))}
              </span>
            </div>

            <JodiAgreeStrip
              label="Both Agree (Stats + AI Jodi Consensus)"
              agreed={comparison.jodiBothAgree}
              statsTop={comparison.jodiStatsRanks[0]}
              aiTop={comparison.jodiAiRanks[0]}
              sufficientAi={comparison.sufficientAi}
            />

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <RankWiseJodiTable
                title="1. Stats Jodi Ranks"
                subtitle="Empirical hit share & Open-to-Close pairing"
                icon={<BarChart2 className="w-4 h-4 text-amber-600 shrink-0" />}
                rows={comparison.jodiStatsRanks.slice(0, rowLimit)}
                emptyText="No statistical Jodi rankings available."
              />
              <RankWiseJodiTable
                title="2. AI Jodi Ranks"
                subtitle="Markov, Bayesian, Family momentum & Sequence"
                icon={<Cpu className="w-4 h-4 text-sky-600 shrink-0" />}
                rows={comparison.jodiAiRanks.slice(0, rowLimit)}
                emptyText={`Requires at least 15 completed draws (currently ${comparison.recordsUsed}).`}
              />
            </div>
          </div>
        </>
      )}
    </section>
  );
}

export function HomeView({ onNavigate }: { onNavigate: (tab: string) => void }) {
  const {
    games,
    activeGameId,
    activeGame,
    setActiveGameId,
    results,
    loadingResults,
    analysisSettings,
    customJodiMap,
    customPannaMap,
    predictionsHistory,
    refreshGameData,
    deletePrediction,
    clearPredictionsHistory,
    workbenchState,
    updateWorkbenchState,
    resetWorkbenchBlank,
    generateFreshPredictions,
    isAdmin,
  } = useApp();

  const [rowLimit, setRowLimit] = useState<5 | 10>(5);
  const [manualOpenCondition, setManualOpenCondition] = useState<'auto' | 'none' | number>('auto');
  const [refreshing, setRefreshing] = useState(false);
  const [deletingPredId, setDeletingPredId] = useState<string | null>(null);
  const [confirmClearSaved, setConfirmClearSaved] = useState(false);
  const [syncNote, setSyncNote] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const isBlank = workbenchState.isBlank;

  const handleRefreshHome = async () => {
    setRefreshing(true);
    setSyncNote(null);
    setSyncError(null);
    try {
      await refreshGameData(activeGameId);
      setManualOpenCondition('auto');
      setSyncNote(
        `Refreshed ${activeGame?.name || 'game'} results (${new Date().toLocaleTimeString()}).`
      );
    } catch (err) {
      setSyncError(formatAppError(err, 'Failed to refresh results'));
    } finally {
      setRefreshing(false);
    }
  };

  const handleResetHome = async () => {
    setSyncError(null);
    await resetWorkbenchBlank(activeGameId);
    setManualOpenCondition('auto');
    setSyncNote(
      'App-wide Reset complete: Homepage, Prediction Workbench, Dashboard & Analysis views cleared to blank. Click "Generate Prediction" to compute fresh picks.'
    );
  };

  const handleGenerateHome = async () => {
    setRefreshing(true);
    setSyncError(null);
    try {
      await generateFreshPredictions({}, activeGameId);
      setManualOpenCondition('auto');
      setSyncNote(
        `Generated fresh ${activeGame?.name || 'game'} prediction (${new Date().toLocaleTimeString()}) — synced with Prediction Workbench.`
      );
    } catch (err) {
      setSyncError(formatAppError(err, 'Failed to generate prediction'));
    } finally {
      setRefreshing(false);
    }
  };

  const handleDeleteSavedPred = async (predictionId: string) => {
    setDeletingPredId(predictionId);
    setSyncError(null);
    try {
      await deletePrediction(predictionId, activeGameId);
    } catch (err) {
      setSyncError(formatAppError(err, 'Failed to delete prediction'));
    } finally {
      setDeletingPredId(null);
    }
  };

  const handleClearAllSavedPreds = async () => {
    if (!confirmClearSaved) {
      setConfirmClearSaved(true);
      return;
    }
    setSyncError(null);
    try {
      await clearPredictionsHistory(activeGameId);
      setConfirmClearSaved(false);
      setSyncNote('Deleted all saved prediction snapshots.');
    } catch (err) {
      setSyncError(formatAppError(err, 'Failed to delete saved predictions'));
    }
  };

  const sorted = useMemo(() => sortResultsChronologically(results), [results]);
  const scopedResults = useMemo(() => {
    if (workbenchState.period === 'all') return sorted;
    const n = Number(workbenchState.period);
    if (!Number.isFinite(n) || n <= 0) return sorted;
    return sorted.slice(-n);
  }, [sorted, workbenchState.period]);
  const latest = sorted.length > 0 ? sorted[sorted.length - 1] : null;
  const isLatestPendingOpen = Boolean(
    latest && (latest.result_stage === 'open_declared' || latest.close_number === null)
  );

  // Exact same prediction computation as Prediction Workbench
  const workbenchPrediction = useMemo(() => {
    if (workbenchState.stage === 'post_open') {
      return generatePostOpenPrediction(
        results,
        workbenchState.declaredOpenDigit,
        workbenchState.methodTab,
        workbenchState.period,
        analysisSettings || undefined,
        customJodiMap,
        customPannaMap,
        workbenchState.declaredOpenPanna,
        workbenchState.targetDate
      );
    }
    return generatePredictions(
      results,
      workbenchState.methodTab,
      workbenchState.period,
      analysisSettings || undefined,
      customJodiMap,
      customPannaMap,
      workbenchState.targetDate
    );
  }, [
    results,
    workbenchState.stage,
    workbenchState.declaredOpenDigit,
    workbenchState.declaredOpenPanna,
    workbenchState.methodTab,
    workbenchState.period,
    workbenchState.targetDate,
    workbenchState.refreshSeed,
    analysisSettings,
    customJodiMap,
    customPannaMap,
  ]);

  const homeGenerationStatus = useMemo(() => {
    const prev = workbenchState.previousPrediction;
    if (!prev || !workbenchPrediction.sufficientData) {
      return { hasPrevious: false, isSameAsPrevious: false };
    }
    const currOpens = workbenchPrediction.opens.map((o) => o.digit);
    const currCloses = workbenchPrediction.closes.map((c) => c.digit);
    const currJodis = workbenchPrediction.jodis.map((j) => j.jodi);
    const sameOpens =
      prev.opens.length === currOpens.length && prev.opens.every((v, i) => v === currOpens[i]);
    const sameCloses =
      prev.closes.length === currCloses.length && prev.closes.every((v, i) => v === currCloses[i]);
    const sameJodis =
      prev.jodis.length === currJodis.length && prev.jodis.every((v, i) => v === currJodis[i]);
    return {
      hasPrevious: true,
      isSameAsPrevious: sameOpens && sameCloses && sameJodis,
    };
  }, [workbenchState.previousPrediction, workbenchPrediction]);

  // First Half (Open Ank + Panna + Jodi) Comparison
  const firstHalf = useMemo(
    () =>
      buildRankWiseComparison(
        scopedResults,
        'first',
        null,
        analysisSettings || undefined,
        customJodiMap,
        customPannaMap,
        workbenchState.targetDate
      ),
    [scopedResults, analysisSettings, customJodiMap, customPannaMap, workbenchState.targetDate]
  );

  // Determine which Open Ank conditions the Second Half box
  const autoOpenAnk = useMemo(() => {
    if (isLatestPendingOpen && latest) return latest.open_number;
    if (workbenchState.stage === 'post_open') return workbenchState.declaredOpenDigit;
    if (firstHalf.bothAgree[0]) return firstHalf.bothAgree[0].ank;
    if (firstHalf.statsRanks[0]) return firstHalf.statsRanks[0].ank;
    return null;
  }, [
    isLatestPendingOpen,
    latest,
    workbenchState.stage,
    workbenchState.declaredOpenDigit,
    firstHalf,
  ]);

  const effectiveSecondOpen: number | null =
    isLatestPendingOpen && latest
      ? latest.open_number
      : manualOpenCondition === 'auto'
        ? autoOpenAnk
        : manualOpenCondition === 'none'
          ? null
          : manualOpenCondition;

  // Second Half (Close Ank + Panna + Jodi) Comparison
  const secondHalf = useMemo(
    () =>
      buildRankWiseComparison(
        scopedResults,
        'second',
        effectiveSecondOpen,
        analysisSettings || undefined,
        customJodiMap,
        customPannaMap,
        workbenchState.targetDate
      ),
    [scopedResults, effectiveSecondOpen, analysisSettings, customJodiMap, customPannaMap, workbenchState.targetDate]
  );

  // Snapshot highlights for Open, Close & Jodi at a glance
  const snapshotOpenAnk = firstHalf.bothAgree[0]?.ank ?? firstHalf.statsRanks[0]?.ank ?? null;
  const snapshotOpenPannas =
    firstHalf.bothAgree[0]?.pannas ?? firstHalf.statsRanks[0]?.pannas ?? [];
  const snapshotFirstJodi =
    firstHalf.jodiBothAgree[0]?.jodi ??
    firstHalf.jodiAiRanks[0]?.jodi ??
    firstHalf.jodiStatsRanks[0]?.jodi ??
    firstHalf.statsRanks[0]?.jodi ??
    null;

  const snapshotCloseAnk = secondHalf.bothAgree[0]?.ank ?? secondHalf.statsRanks[0]?.ank ?? null;
  const snapshotClosePannas =
    secondHalf.bothAgree[0]?.pannas ?? secondHalf.statsRanks[0]?.pannas ?? [];
  const snapshotSecondJodi =
    secondHalf.jodiBothAgree[0]?.jodi ??
    secondHalf.jodiAiRanks[0]?.jodi ??
    secondHalf.jodiStatsRanks[0]?.jodi ??
    secondHalf.statsRanks[0]?.jodi ??
    null;

  if (loadingResults && results.length === 0) {
    return (
      <div className="space-y-6">
        <div className="h-32 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
        <div className="h-64 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Selected Game Selector + Rank Count Control */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {activeGame?.name || 'Kalyan'} · Latest Result & Predictions
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Rank-wise First Half (Open + Jodi) and Second Half (Close + Jodi) predictions with Stats, AI, and Dual-Method Agreement.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {games.length > 0 && (
            <select
              value={activeGameId}
              onChange={(e) => setActiveGameId(e.target.value)}
              aria-label="Select game"
              className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            >
              {games.map((g) => (
                <option key={g.game_id} value={g.game_id}>
                  {g.name} ({g.status === 'active' ? 'Active' : 'Coming Soon'})
                </option>
              ))}
            </select>
          )}

          <div className="flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            {([5, 10] as const).map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => setRowLimit(cnt)}
                className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                  rowLimit === cnt
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Top {cnt} Ranks
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={refreshing}
            onClick={() => void handleResetHome()}
            className="px-3 py-2 text-xs font-semibold rounded-lg border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>

          <button
            type="button"
            disabled={refreshing}
            onClick={() => void handleGenerateHome()}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {refreshing ? 'Generating...' : 'Generate Prediction'}
          </button>

          <button
            type="button"
            disabled={refreshing}
            onClick={() => void handleRefreshHome()}
            className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => onNavigate('chart')}
            className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Table2 className="w-3.5 h-3.5 text-amber-600" />
            {activeGame?.name || 'Kalyan'} Chart
          </button>
        </div>
      </div>

      {syncNote && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{syncNote}</span>
          </div>
          <button
            type="button"
            onClick={() => setSyncNote(null)}
            className="text-[11px] font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {syncError && (
        <div className="rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 px-4 py-2.5 text-xs text-rose-800 dark:text-rose-200">
          {syncError}
        </div>
      )}

      {/* BLANK RESET STATE OR LATEST RESULT + PREDICTIONS */}
      {isBlank ? (
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Latest Result · {activeGame?.name}
                </div>
                <div className="mt-0.5 text-sm font-mono font-semibold text-slate-400 tabular-nums">
                  {workbenchState.targetDate} (Cleared / Blank)
                </div>
              </div>
              <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                Reset for Next Draw
              </span>
            </div>

            <div className="mt-4 grid grid-cols-3 sm:grid-cols-5 gap-4 items-center text-center font-mono tabular-nums">
              {['Open Panna', 'Open Ank', 'Jodi', 'Close Ank', 'Close Panna'].map((lbl) => (
                <div
                  key={lbl}
                  className="rounded-lg border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/40 p-3"
                >
                  <div className="font-sans text-[11px] text-slate-400">{lbl}</div>
                  <div className="mt-1 text-2xl font-bold text-slate-300 dark:text-slate-700">—</div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center space-y-4">
            <Sparkles className="w-9 h-9 mx-auto text-amber-500" />
            <div className="space-y-1">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                App-Wide Reset Active (Result & Predictions Blank)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Homepage, Prediction Workbench, Dashboard, and Analysis views are synced blank. Click Generate Prediction to calculate fresh Open, Close, Panna & Jodi numbers across the entire app.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                disabled={refreshing}
                onClick={() => void handleGenerateHome()}
                className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50 inline-flex items-center gap-2"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {refreshing ? 'Generating...' : 'Generate Prediction'}
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onNavigate('entry')}
                  className="px-4 py-2.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  Add Result
                </button>
              )}
            </div>
          </section>
        </div>
      ) : !latest ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
          <Database className="w-9 h-9 mx-auto text-slate-400" />
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            No Latest Result for {activeGame?.name || 'this game'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {activeGame?.status === 'inactive'
              ? 'This game is marked Coming Soon / Inactive and maintains an isolated dataset.'
              : 'Historical chart records have not been added for this game yet.'}
          </p>
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('entry')}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white inline-flex items-center gap-1.5"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              Add Result
            </button>
          )}
        </div>
      ) : (
        <>
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Latest Declared Result · {activeGame?.name}
                </div>
                <div className="mt-0.5 text-sm font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {latest.date}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span
                  className={`text-xs font-semibold ${
                    isLatestPendingOpen
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {isLatestPendingOpen ? 'First Half Open Declared (Close Pending)' : 'Full Result Complete'}
                </span>
                {isAdmin && isLatestPendingOpen && (
                  <button
                    type="button"
                    onClick={() => onNavigate('entry')}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white"
                  >
                    Enter Close Panna
                  </button>
                )}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 sm:grid-cols-5 gap-4 items-center text-center font-mono tabular-nums">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-3">
                <div className="font-sans text-[11px] text-slate-500">Open Panna</div>
                <div className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">
                  {latest.open_panna}
                </div>
                <div className="font-sans text-[11px] text-slate-400">{latest.open_panna_type}</div>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-3">
                <div className="font-sans text-[11px] text-slate-500">Open Ank</div>
                <div className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
                  {latest.open_number}
                </div>
                <div className="font-sans text-[11px] text-slate-400">1st Half</div>
              </div>

              <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 p-3">
                <div className="font-sans text-[11px] text-amber-700 dark:text-amber-300">Jodi</div>
                <div className="mt-1 text-3xl font-bold text-amber-600 dark:text-amber-400">
                  {isLatestPendingOpen ? `${latest.open_number}*` : latest.jodi}
                </div>
                <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                  {latest.jodi_family}
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-3">
                <div className="font-sans text-[11px] text-slate-500">Close Ank</div>
                <div className="mt-1 text-2xl font-bold text-sky-600 dark:text-sky-400">
                  {latest.close_number !== null ? latest.close_number : '—'}
                </div>
                <div className="font-sans text-[11px] text-slate-400">2nd Half</div>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-3">
                <div className="font-sans text-[11px] text-slate-500">Close Panna</div>
                <div className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">
                  {latest.close_panna || 'Pending'}
                </div>
                <div className="font-sans text-[11px] text-slate-400">
                  {latest.close_panna_type || 'Awaiting'}
                </div>
              </div>
            </div>
          </section>

          {/* WORKBENCH-SYNCED GENERATED PREDICTION CARD (Matches Prediction Workbench 1:1) */}
          {workbenchPrediction.sufficientData && (
            <section className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Generated Prediction ({workbenchState.methodTab.toUpperCase()} · {workbenchState.stage === 'post_open' ? `Post-Open O:${workbenchState.declaredOpenDigit}` : 'Main Pre-Open'})
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      Target Draw: {workbenchState.targetDate} · Window: {workbenchState.period === 'all' ? 'All-Time' : `Last ${workbenchState.period}`} · Generated {new Date(workbenchState.generatedAt || workbenchPrediction.generatedAt).toLocaleTimeString()}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {homeGenerationStatus.hasPrevious && (
                    <button
                      type="button"
                      onClick={() => {
                        updateWorkbenchState({ showStatusDialog: true }, activeGameId);
                        onNavigate('prediction');
                      }}
                      className={`px-2.5 py-1 rounded text-[11px] font-semibold ${
                        homeGenerationStatus.isSameAsPrevious
                          ? 'bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                          : 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                      }`}
                    >
                      {homeGenerationStatus.isSameAsPrevious
                        ? `Fresh Run #${workbenchState.refreshSeed} · Same Picks — View Why`
                        : `Fresh Run #${workbenchState.refreshSeed} · New Picks`}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onNavigate('prediction')}
                    className="text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1"
                  >
                    Open Workbench <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-mono tabular-nums">
                <div className="rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/20 p-3.5">
                  <div className="font-sans text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Open Digits (Max 2)
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-baseline gap-3">
                    {workbenchPrediction.opens.map((o, idx) => (
                      <div key={o.digit} className="flex items-baseline gap-1.5">
                        <span className="text-[11px] text-slate-400">#{idx + 1}</span>
                        <span className="text-2xl font-bold text-amber-600 dark:text-amber-400">
                          {o.digit}
                        </span>
                        <span className="text-[11px] text-slate-600 dark:text-slate-300">
                          ({o.relatedPannas.slice(0, 2).map((p) => p.panna).join(', ')})
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg border border-sky-200 dark:border-sky-900/50 bg-sky-50/40 dark:bg-sky-950/20 p-3.5">
                  <div className="font-sans text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Close Digits (Max 2)
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-baseline gap-3">
                    {workbenchPrediction.closes.map((c, idx) => (
                      <div key={c.digit} className="flex items-baseline gap-1.5">
                        <span className="text-[11px] text-slate-400">#{idx + 1}</span>
                        <span className="text-2xl font-bold text-sky-600 dark:text-sky-400">
                          {c.digit}
                        </span>
                        <span className="text-[11px] text-slate-600 dark:text-slate-300">
                          ({c.relatedPannas.slice(0, 2).map((p) => p.panna).join(', ')})
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20 p-3.5">
                  <div className="font-sans text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Top Ranked Jodis (≤8)
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    {workbenchPrediction.jodis.map((j, idx) => (
                      <span
                        key={j.jodi}
                        className={`px-2 py-0.5 rounded text-xs font-bold ${
                          idx === 0
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {j.jodi}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* OPEN, CLOSE & JODI QUICK PREDICTION SNAPSHOT */}
          {firstHalf.sufficientStats && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-800 dark:text-slate-200">
                  <Sparkles className="w-4 h-4 text-amber-600" />
                  <span>
                    {isLatestPendingOpen
                      ? `Live Close & Jodi Outlook (Open ${latest.open_number} Declared)`
                      : 'Next Draw Consensus Snapshot (Open · Close · Jodi)'}
                  </span>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {firstHalf.recordsUsed} draws analyzed
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono tabular-nums">
                <div className="rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/20 p-3">
                  <div className="font-sans text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Open Prediction (1st Half)
                  </div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="text-2xl font-bold text-amber-600 dark:text-amber-400">
                      {isLatestPendingOpen ? latest.open_number : snapshotOpenAnk ?? '—'}
                    </span>
                    <span className="text-xs text-slate-600 dark:text-slate-300">
                      {isLatestPendingOpen
                        ? `Declared (${latest.open_panna})`
                        : snapshotOpenPannas.length > 0
                          ? `Panna: ${snapshotOpenPannas.map((p) => p.panna).join(', ')}`
                          : ''}
                    </span>
                  </div>
                </div>

                <div className="rounded-lg border border-sky-200 dark:border-sky-900/50 bg-sky-50/40 dark:bg-sky-950/20 p-3">
                  <div className="font-sans text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Close Prediction ({effectiveSecondOpen !== null ? `Given Open ${effectiveSecondOpen}` : 'Overall'})
                  </div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="text-2xl font-bold text-sky-600 dark:text-sky-400">
                      {snapshotCloseAnk ?? '—'}
                    </span>
                    <span className="text-xs text-slate-600 dark:text-slate-300">
                      {snapshotClosePannas.length > 0
                        ? `Panna: ${snapshotClosePannas.map((p) => p.panna).join(', ')}`
                        : ''}
                    </span>
                  </div>
                </div>

                <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20 p-3">
                  <div className="font-sans text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Top Jodi Picks (1st Half / 2nd Half)
                  </div>
                  <div className="mt-1 flex items-baseline gap-3">
                    <span className="text-xl font-bold text-amber-600 dark:text-amber-400">
                      {snapshotFirstJodi || '—'}
                    </span>
                    <span className="font-sans text-[11px] text-slate-400">1st</span>
                    <span className="text-xl font-bold text-emerald-700 dark:text-emerald-400">
                      {snapshotSecondJodi || '—'}
                    </span>
                    <span className="font-sans text-[11px] text-slate-400">2nd</span>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* FIRST HALF RESULT PREDICTION (Open Ank + Panna + Jodi) */}
          <PredictionHalfBox
            title="First Half Result Prediction (Open Ank, Panna & Jodi)"
            subtitle="Rank-wise Open digit, Panna, and First-Half Jodi candidates"
            comparison={firstHalf}
            rowLimit={rowLimit}
            ankAccent="text-amber-600 dark:text-amber-400"
            jodiHeading="First Half Jodi Predictions (Stats vs AI · Rank-Wise)"
          />

          {/* SECOND HALF RESULT PREDICTION (Close Ank + Panna + Jodi) */}
          <PredictionHalfBox
            title={
              effectiveSecondOpen !== null
                ? `Second Half Result Prediction (Close & Jodi Conditioned on Open ${effectiveSecondOpen})`
                : 'Second Half Result Prediction (Overall Close Ank, Panna & Jodi)'
            }
            subtitle={
              isLatestPendingOpen && latest
                ? `Locked to live declared Open ${latest.open_panna} (${latest.open_number}) on ${latest.date}`
                : effectiveSecondOpen !== null
                  ? `Rank-wise Close & Jodi candidates given Open ${effectiveSecondOpen}`
                  : 'Rank-wise overall Close digit, Panna & Jodi candidates'
            }
            comparison={secondHalf}
            rowLimit={rowLimit}
            ankAccent="text-sky-600 dark:text-sky-400"
            jodiHeading={
              effectiveSecondOpen !== null
                ? `Second Half Jodi Predictions for Open ${effectiveSecondOpen} (Stats vs AI · Rank-Wise)`
                : 'Second Half Jodi Predictions (Stats vs AI · Rank-Wise)'
            }
            headerRight={
              !isLatestPendingOpen ? (
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-slate-500 dark:text-slate-400 mr-1">Open Ank:</span>
                  <button
                    type="button"
                    onClick={() => setManualOpenCondition('auto')}
                    className={`px-2 py-1 rounded text-[11px] font-medium ${
                      manualOpenCondition === 'auto'
                        ? 'bg-sky-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    Auto ({autoOpenAnk ?? '—'})
                  </button>
                  <button
                    type="button"
                    onClick={() => setManualOpenCondition('none')}
                    className={`px-2 py-1 rounded text-[11px] font-medium ${
                      manualOpenCondition === 'none'
                        ? 'bg-sky-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    All
                  </button>
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setManualOpenCondition(d)}
                      className={`w-6 h-6 rounded font-mono text-[11px] font-bold ${
                        manualOpenCondition === d
                          ? 'bg-sky-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                  {manualOpenCondition !== 'auto' && (
                    <button
                      type="button"
                      onClick={() => setManualOpenCondition('auto')}
                      className="ml-1 px-2 py-1 rounded text-[11px] font-semibold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset
                    </button>
                  )}
                </div>
              ) : undefined
            }
          />

          {/* Admin-Saved Official Predictions Snapshot (if any saved, with Delete) */}
          {predictionsHistory.length > 0 && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Official Published Predictions ({activeGame?.name})
                </h3>
                <div className="flex items-center gap-2">
                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleClearAllSavedPreds()}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-md flex items-center gap-1 ${
                          confirmClearSaved
                            ? 'bg-rose-600 text-white'
                            : 'border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30'
                        }`}
                      >
                        <Trash2 className="w-3 h-3" />
                        {confirmClearSaved ? `Confirm Delete All (${predictionsHistory.length})` : 'Delete All'}
                      </button>
                      {confirmClearSaved && (
                        <button
                          type="button"
                          onClick={() => setConfirmClearSaved(false)}
                          className="px-2 py-1 text-[11px] rounded-md border border-slate-300 dark:border-slate-700"
                        >
                          Cancel
                        </button>
                      )}
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => onNavigate('chart')}
                    className="text-xs font-medium text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1"
                  >
                    Panel Chart <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono tabular-nums">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-sans border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-2 px-4 font-medium">Date</th>
                      <th className="py-2 px-4 font-medium">Stage</th>
                      <th className="py-2 px-4 font-medium">Opens</th>
                      <th className="py-2 px-4 font-medium">Closes</th>
                      <th className="py-2 px-4 font-medium">Jodis</th>
                      <th className="py-2 px-4 font-medium">Outcome</th>
                      {isAdmin && <th className="py-2 px-4 font-medium text-right">Delete</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {predictionsHistory.slice(0, 5).map((p) => (
                      <tr key={p.prediction_id}>
                        <td className="py-2 px-4">{p.prediction_date}</td>
                        <td className="py-2 px-4 font-sans capitalize">
                          {p.prediction_stage === 'post_open'
                            ? `2nd Half (O:${p.declared_open_number ?? '?'})`
                            : '1st Half / Main'}
                        </td>
                        <td className="py-2 px-4 font-bold text-amber-600 dark:text-amber-400">
                          {p.predicted_opens.map((o) => o.digit).join(', ')}
                        </td>
                        <td className="py-2 px-4 font-bold text-sky-600 dark:text-sky-400">
                          {p.predicted_closes.map((c) => c.digit).join(', ')}
                        </td>
                        <td className="py-2 px-4">{p.predicted_jodis.map((j) => j.jodi).join(', ')}</td>
                        <td className="py-2 px-4 font-sans">
                          {p.status === 'evaluated'
                            ? `Actual ${p.actual_jodi}`
                            : 'Pending'}
                        </td>
                        {isAdmin && (
                          <td className="py-2 px-4 text-right font-sans">
                            <button
                              type="button"
                              disabled={deletingPredId === p.prediction_id}
                              onClick={() => void handleDeleteSavedPred(p.prediction_id)}
                              className="p-1 rounded text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-40"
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
            </section>
          )}
        </>
      )}
    </div>
  );
}
