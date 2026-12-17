import React, { useMemo, useState } from 'react';
import { ArrowRight, BarChart2, CheckCircle2, Cpu, Database, PlusCircle, Table2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  buildRankWiseComparison,
  sortResultsChronologically,
} from '../lib/analysisEngine';
import { HalfPredictionComparison, RankWiseRow } from '../types/kalyan';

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

function PredictionHalfBox({
  title,
  subtitle,
  comparison,
  rowLimit,
  headerRight,
  ankAccent,
}: {
  title: string;
  subtitle: string;
  comparison: HalfPredictionComparison;
  rowLimit: number;
  headerRight?: React.ReactNode;
  ankAccent: string;
}) {
  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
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
          At least 5 completed historical records are needed to compute rank-wise predictions (currently {comparison.recordsUsed}).
        </div>
      ) : (
        <>
          {/* BOTH AGREE BOX (Always directly ABOVE the Stats & AI tables) */}
          <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Both Agree (Stats + AI Consensus · Ank &amp; Panna)</span>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {comparison.bothAgree.length} agreed Ank(s)
              </span>
            </div>

            {!comparison.sufficientAi ? (
              <p className="text-xs text-slate-600 dark:text-slate-400">
                AI Pattern Engine requires at least 15 completed records (currently {comparison.recordsUsed}). Stats rankings are shown below.
              </p>
            ) : comparison.bothAgree.length === 0 ? (
              <div className="text-xs text-slate-600 dark:text-slate-300">
                No direct Top-4 Ank overlap between Stats and AI on this draw. Top Stats Ank:{' '}
                <strong className="font-mono">{comparison.statsRanks[0]?.ank}</strong> (
                <span className="font-mono">
                  {comparison.statsRanks[0]?.pannas.map((p) => p.panna).join(', ')}
                </span>
                ) · Top AI Ank: <strong className="font-mono">{comparison.aiRanks[0]?.ank}</strong> (
                <span className="font-mono">
                  {comparison.aiRanks[0]?.pannas.map((p) => p.panna).join(', ')}
                </span>
                )
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80 border-b border-emerald-200/70 dark:border-emerald-900/50">
                    <tr>
                      <th className="py-1.5 px-2 font-medium">Consensus Rank</th>
                      <th className="py-1.5 px-2 font-medium">Ank</th>
                      <th className="py-1.5 px-2 font-medium">Agreed Pannas</th>
                      {comparison.conditionedOnOpen !== null && (
                        <th className="py-1.5 px-2 font-medium">Jodi</th>
                      )}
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
                        {comparison.conditionedOnOpen !== null && (
                          <td className="py-2 px-2 font-bold text-amber-600 dark:text-amber-400">
                            {item.jodi}
                          </td>
                        )}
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
              subtitle="Rank-wise historical frequency & recent weight"
              icon={<BarChart2 className="w-4 h-4 text-amber-600 shrink-0" />}
              rows={comparison.statsRanks.slice(0, rowLimit)}
              emptyText="No statistical rankings available."
              accentClass={ankAccent}
            />
            <RankWiseTable
              title="2. AI (Method 2)"
              subtitle="Rank-wise Markov, Bayesian, EWMA & drift"
              icon={<Cpu className="w-4 h-4 text-sky-600 shrink-0" />}
              rows={comparison.aiRanks.slice(0, rowLimit)}
              emptyText={`Requires at least 15 completed draws (currently ${comparison.recordsUsed}).`}
              accentClass={ankAccent}
            />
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
    isAdmin,
  } = useApp();

  const [rowLimit, setRowLimit] = useState<5 | 10>(5);
  const [manualOpenCondition, setManualOpenCondition] = useState<'auto' | 'none' | number>('auto');

  const sorted = useMemo(() => sortResultsChronologically(results), [results]);
  const latest = sorted.length > 0 ? sorted[sorted.length - 1] : null;
  const isLatestPendingOpen = Boolean(
    latest && (latest.result_stage === 'open_declared' || latest.close_number === null)
  );

  // First Half (Open Ank + Panna) Comparison
  const firstHalf = useMemo(
    () =>
      buildRankWiseComparison(
        sorted,
        'first',
        null,
        analysisSettings || undefined,
        customJodiMap,
        customPannaMap
      ),
    [sorted, analysisSettings, customJodiMap, customPannaMap]
  );

  // Determine which Open Ank conditions the Second Half box
  const autoOpenAnk = useMemo(() => {
    if (isLatestPendingOpen && latest) return latest.open_number;
    if (firstHalf.bothAgree[0]) return firstHalf.bothAgree[0].ank;
    if (firstHalf.statsRanks[0]) return firstHalf.statsRanks[0].ank;
    return null;
  }, [isLatestPendingOpen, latest, firstHalf]);

  const effectiveSecondOpen: number | null = isLatestPendingOpen && latest
    ? latest.open_number
    : manualOpenCondition === 'auto'
      ? autoOpenAnk
      : manualOpenCondition === 'none'
        ? null
        : manualOpenCondition;

  // Second Half (Close Ank + Panna) Comparison
  const secondHalf = useMemo(
    () =>
      buildRankWiseComparison(
        sorted,
        'second',
        effectiveSecondOpen,
        analysisSettings || undefined,
        customJodiMap,
        customPannaMap
      ),
    [sorted, effectiveSecondOpen, analysisSettings, customJodiMap, customPannaMap]
  );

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
            {activeGame?.name || 'Kalyan'} · Latest Result &amp; Predictions
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Rank-wise First Half (Open) and Second Half (Close) tables with Stats, AI, and Dual-Method Agreement.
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
            onClick={() => onNavigate('chart')}
            className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Table2 className="w-3.5 h-3.5 text-amber-600" />
            {activeGame?.name || 'Kalyan'} Chart
          </button>
        </div>
      </div>

      {/* ONLY LATEST RESULT SECTION */}
      {!latest ? (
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

          {/* FIRST HALF RESULT PREDICTION (Open Ank + Panna) */}
          <PredictionHalfBox
            title="First Half Result Prediction (Open Ank &amp; Panna)"
            subtitle="Rank-wise Open digit and Panna candidates"
            comparison={firstHalf}
            rowLimit={rowLimit}
            ankAccent="text-amber-600 dark:text-amber-400"
          />

          {/* SECOND HALF RESULT PREDICTION (Close Ank + Panna) */}
          <PredictionHalfBox
            title={
              effectiveSecondOpen !== null
                ? `Second Half Result Prediction (Close Conditioned on Open ${effectiveSecondOpen})`
                : 'Second Half Result Prediction (Overall Close Ank & Panna)'
            }
            subtitle={
              isLatestPendingOpen && latest
                ? `Locked to live declared Open ${latest.open_panna} (${latest.open_number}) on ${latest.date}`
                : effectiveSecondOpen !== null
                  ? `Rank-wise Close & Jodi candidates given Open ${effectiveSecondOpen}`
                  : 'Rank-wise overall Close digit and Panna candidates'
            }
            comparison={secondHalf}
            rowLimit={rowLimit}
            ankAccent="text-sky-600 dark:text-sky-400"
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
                </div>
              ) : undefined
            }
          />

          {/* Admin-Saved Official Predictions Snapshot (if any saved) */}
          {predictionsHistory.length > 0 && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Official Published Predictions ({activeGame?.name})
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigate('chart')}
                  className="text-xs font-medium text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1"
                >
                  Panel Chart <ArrowRight className="w-3 h-3" />
                </button>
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
                            : 'Pending result'}
                        </td>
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
