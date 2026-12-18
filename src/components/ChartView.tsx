import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Edit3,
  Grid,
  List,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { buildGameResultRecord, exportResultsToCsv } from '../lib/csvUtils';
import { formatAppError } from '../lib/errorUtils';
import { isValidPannaString } from '../lib/references';
import { GameResultRecord } from '../types/kalyan';

type ChartViewMode = 'panel' | 'table';
type TimeScope = 'all' | 'daily' | 'weekly' | 'monthly';

function getMondayIso(isoDate: string): string {
  const dt = new Date(`${isoDate}T00:00:00Z`);
  const day = dt.getUTCDay(); // 0=Sun, 1=Mon...
  const diffToMon = day === 0 ? -6 : 1 - day;
  dt.setUTCDate(dt.getUTCDate() + diffToMon);
  return dt.toISOString().slice(0, 10);
}

function addDaysIso(isoDate: string, days: number): string {
  const dt = new Date(`${isoDate}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y.slice(2)}`;
}

export function ChartView() {
  const {
    activeGame,
    results,
    isAdmin,
    firebaseUser,
    saveResult,
    deleteResult,
    resetResultToPendingOpen,
    resetGameResults,
    refreshGameData,
    loadingResults,
    customJodiMap,
    customPannaMap,
  } = useApp();

  const [viewMode, setViewMode] = useState<ChartViewMode>('panel');
  const [scope, setScope] = useState<TimeScope>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [editingRow, setEditingRow] = useState<GameResultRecord | null>(null);
  const [editOpenPanna, setEditOpenPanna] = useState('');
  const [editClosePanna, setEditClosePanna] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [deletingRow, setDeletingRow] = useState<GameResultRecord | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [resettingCloseRow, setResettingCloseRow] = useState<GameResultRecord | null>(null);
  const [showResetChartModal, setShowResetChartModal] = useState(false);
  const [confirmClearArmed, setConfirmClearArmed] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);

  const latestCompleteRow = useMemo(
    () =>
      [...results]
        .filter((r) => r.result_stage !== 'open_declared' && r.close_number !== null)
        .sort((a, b) => b.date.localeCompare(a.date))[0] || null,
    [results]
  );

  const filtered = useMemo(() => {
    let list = [...results];
    if (scope === 'daily') {
      list = list.slice(-1);
    } else if (scope === 'weekly') {
      list = list.slice(-7);
    } else if (scope === 'monthly') {
      list = list.slice(-30);
    }

    if (dateFrom) list = list.filter((r) => r.date >= dateFrom);
    if (dateTo) list = list.filter((r) => r.date <= dateTo);

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (r) =>
          r.date.includes(q) ||
          r.open_panna.includes(q) ||
          r.close_panna.includes(q) ||
          r.jodi.includes(q) ||
          String(r.open_number) === q ||
          (r.close_number !== null && String(r.close_number) === q) ||
          r.jodi_family.toLowerCase().includes(q)
      );
    }

    return list.sort((a, b) =>
      sortOrder === 'asc' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)
    );
  }, [results, scope, dateFrom, dateTo, searchQuery, sortOrder]);

  // Weekly Panel Matrix grouping (Mon..Sun)
  const weeklyRows = useMemo(() => {
    const mapByDate = new Map<string, GameResultRecord>();
    filtered.forEach((r) => mapByDate.set(r.date, r));

    const weeksSet = new Set<string>();
    filtered.forEach((r) => weeksSet.add(getMondayIso(r.date)));

    const sortedMondays = Array.from(weeksSet).sort((a, b) =>
      sortOrder === 'asc' ? a.localeCompare(b) : b.localeCompare(a)
    );

    return sortedMondays.map((monIso) => {
      const days = Array.from({ length: 7 }, (_, i) => {
        const dIso = addDaysIso(monIso, i);
        return { date: dIso, record: mapByDate.get(dIso) || null };
      });
      return {
        monday: monIso,
        sunday: addDaysIso(monIso, 6),
        days,
      };
    });
  }, [filtered, sortOrder]);

  const startEdit = (row: GameResultRecord) => {
    setEditingRow(row);
    setEditOpenPanna(row.open_panna);
    setEditClosePanna(row.close_panna);
    setEditError(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRow || !firebaseUser) return;
    const trimmedClose = editClosePanna.trim();
    if (!isValidPannaString(editOpenPanna) || (trimmedClose !== '' && !isValidPannaString(trimmedClose))) {
      setEditError(
        'Open Panna must be 3 digits, and Close Panna must be either 3 digits or left blank (Open Declared).'
      );
      return;
    }
    setBusy(true);
    setEditError(null);
    try {
      const updated = buildGameResultRecord({
        gameId: editingRow.game_id,
        date: editingRow.date,
        openPanna: editOpenPanna,
        closePanna: trimmedClose,
        resultStage: trimmedClose === '' ? 'open_declared' : 'complete',
        source: editingRow.source,
        createdBy: firebaseUser.uid,
        customJodis: customJodiMap,
        customPannas: customPannaMap,
        existingCreatedAt: editingRow.created_at,
      });
      await saveResult(updated, true);
      setActionMsg(
        updated.result_stage === 'open_declared'
          ? `Updated ${updated.date} to Open Declared (${updated.open_panna} · Open ${updated.open_number}).`
          : `Updated result for ${updated.date}: ${updated.open_panna}-${updated.jodi}-${updated.close_panna}.`
      );
      setEditingRow(null);
    } catch (err) {
      setEditError(formatAppError(err, 'Failed to update record'));
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async (row: GameResultRecord) => {
    setBusy(true);
    setDeleteError(null);
    try {
      await deleteResult(row.result_id, row.game_id);
      setActionMsg(`Deleted result for ${row.date}. Charts and predictions refreshed.`);
      setDeletingRow(null);
      setEditingRow(null);
    } catch (err) {
      setDeleteError(formatAppError(err, 'Failed to delete record'));
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmResetClose = async (row: GameResultRecord) => {
    setBusy(true);
    setResetError(null);
    try {
      await resetResultToPendingOpen(row);
      setActionMsg(
        `Reset Close for ${row.date}. First Half Open (${row.open_panna} · ${row.open_number}) kept as Pending Close.`
      );
      setResettingCloseRow(null);
      setEditingRow(null);
      setShowResetChartModal(false);
    } catch (err) {
      setResetError(formatAppError(err, 'Failed to reset Close result'));
    } finally {
      setBusy(false);
    }
  };

  const handleRefreshChart = async () => {
    setRefreshing(true);
    try {
      await refreshGameData(activeGame?.game_id);
      setActionMsg(
        `Refreshed ${activeGame?.name || 'game'} chart records (${new Date().toLocaleTimeString()}).`
      );
    } finally {
      setRefreshing(false);
    }
  };

  const handleResetFilters = () => {
    setScope('all');
    setSearchQuery('');
    setDateFrom('');
    setDateTo('');
    setSortOrder('desc');
  };

  const handleResetGameChart = async (mode: 'clear' | 'restore_kalyan_seed') => {
    if (!activeGame) return;
    if (mode === 'clear' && !confirmClearArmed) {
      setConfirmClearArmed(true);
      setResetError(null);
      return;
    }
    setBusy(true);
    setResetError(null);
    try {
      const count = await resetGameResults(activeGame.game_id, mode);
      setActionMsg(
        mode === 'restore_kalyan_seed'
          ? `Restored Kalyan Chart to verified ${count}-record baseline.`
          : `Cleared ${count} result(s) for ${activeGame.name}.`
      );
      setShowResetChartModal(false);
      setConfirmClearArmed(false);
    } catch (err) {
      setResetError(formatAppError(err, 'Failed to reset chart data'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            {activeGame?.name || 'Kalyan'} Panel Chart
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Showing {filtered.length} of {results.length} saved records · Crimson values denote Half Red & Full Red Jodis
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* View Toggle */}
          <div className="flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setViewMode('panel')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'panel'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
              Panel Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'table'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Table View
            </button>
          </div>

          <button
            type="button"
            disabled={refreshing || loadingResults}
            onClick={() => void handleRefreshChart()}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>

          <button
            type="button"
            onClick={() => exportResultsToCsv(filtered, activeGame?.name || 'game')}
            disabled={filtered.length === 0}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setShowResetChartModal(true);
                setConfirmClearArmed(false);
                setResetError(null);
              }}
              className="px-3 py-2 text-xs font-semibold rounded-lg border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Chart
            </button>
          )}
        </div>
      </div>

      {actionMsg && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{actionMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionMsg(null)}
            className="text-[11px] font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filters Toolbar */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
        <div className="md:col-span-4 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Open, Close, Jodi, Panna, or Family..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
        </div>

        <div className="md:col-span-4 flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 overflow-x-auto">
          {(['all', 'daily', 'weekly', 'monthly'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setScope(s)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize whitespace-nowrap shrink-0 flex-1 ${
                scope === s
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {s === 'all' ? 'Full History' : s}
            </button>
          ))}
        </div>

        <div className="md:col-span-4 flex items-center gap-2">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            aria-label="From date"
            className="flex-1 px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200"
          />
          <span className="text-xs text-slate-400">to</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            aria-label="To date"
            className="flex-1 px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200"
          />
          <button
            type="button"
            onClick={() => setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
            className="px-2.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0"
          >
            {sortOrder === 'desc' ? 'Newest' : 'Oldest'}
          </button>
          {(scope !== 'all' || searchQuery.trim() !== '' || dateFrom !== '' || dateTo !== '' || sortOrder !== 'desc') && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-2.5 py-2 text-xs font-medium rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/50 whitespace-nowrap shrink-0 flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          No chart entries match your current filter criteria.
        </div>
      ) : viewMode === 'panel' ? (
        /* Classic Weekly Kalyan Panel Grid View */
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-center">
            <thead>
              <tr className="bg-amber-600 text-white text-xs font-semibold">
                <th className="py-2.5 px-3 border-r border-amber-500 w-32">Date</th>
                <th className="py-2.5 px-2 border-r border-amber-500">Mon</th>
                <th className="py-2.5 px-2 border-r border-amber-500">Tue</th>
                <th className="py-2.5 px-2 border-r border-amber-500">Wed</th>
                <th className="py-2.5 px-2 border-r border-amber-500">Thu</th>
                <th className="py-2.5 px-2 border-r border-amber-500">Fri</th>
                <th className="py-2.5 px-2 border-r border-amber-500">Sat</th>
                <th className="py-2.5 px-2">Sun</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono tabular-nums">
              {weeklyRows.map((week) => (
                <tr key={week.monday} className="hover:bg-amber-50/40 dark:hover:bg-slate-800/40">
                  <td className="py-2 px-2 text-[11px] leading-tight text-slate-600 dark:text-slate-400 border-r border-slate-200 dark:border-slate-800 bg-amber-50/50 dark:bg-slate-900/80">
                    <div>{formatShortDate(week.monday)}</div>
                    <div className="font-sans text-[10px] text-slate-400">to</div>
                    <div>{formatShortDate(week.sunday)}</div>
                  </td>
                  {week.days.map(({ date, record }) => {
                    if (!record) {
                      return (
                        <td
                          key={date}
                          className="py-2 px-1.5 border-r last:border-r-0 border-slate-200 dark:border-slate-800 text-rose-400/70 text-xs"
                        >
                          **
                        </td>
                      );
                    }
                    const isPending =
                      record.result_stage === 'open_declared' || record.close_number === null;
                    const isRed =
                      !isPending &&
                      (record.jodi_family === 'Half Red' || record.jodi_family === 'Full Red');
                    return (
                      <td
                        key={date}
                        onClick={() => isAdmin && startEdit(record)}
                        title={
                          isPending
                            ? `${record.date} · Open ${record.open_panna} (${record.open_number}) · Close Pending${isAdmin ? ' (Click to edit / delete)' : ''}`
                            : `${record.date} · ${record.jodi_family}${isAdmin ? ' (Click to edit / reset / delete)' : ''}`
                        }
                        className={`py-2 px-1.5 border-r last:border-r-0 border-slate-200 dark:border-slate-800 ${
                          isPending ? 'bg-amber-50/40 dark:bg-amber-950/20' : ''
                        } ${isAdmin ? 'cursor-pointer hover:bg-amber-100/40 dark:hover:bg-slate-800' : ''}`}
                      >
                        <div className="inline-flex items-center justify-center gap-1.5">
                          <div className="flex flex-col text-[10px] leading-[1.15] text-slate-500 dark:text-slate-400">
                            <span>{record.open_panna[0]}</span>
                            <span>{record.open_panna[1]}</span>
                            <span>{record.open_panna[2]}</span>
                          </div>
                          <div
                            className={`text-base font-bold px-0.5 ${
                              isPending
                                ? 'text-amber-600 dark:text-amber-400'
                                : isRed
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {isPending ? `${record.open_number}*` : record.jodi}
                          </div>
                          <div className="flex flex-col text-[10px] leading-[1.15] text-slate-500 dark:text-slate-400">
                            <span>{isPending ? '*' : record.close_panna[0]}</span>
                            <span>{isPending ? '*' : record.close_panna[1]}</span>
                            <span>{isPending ? '*' : record.close_panna[2]}</span>
                          </div>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        /* Detailed Table View */
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4 font-medium">Date</th>
                <th className="py-3 px-4 font-medium">Open Panna</th>
                <th className="py-3 px-4 font-medium">Open</th>
                <th className="py-3 px-4 font-medium">Jodi</th>
                <th className="py-3 px-4 font-medium">Close</th>
                <th className="py-3 px-4 font-medium">Close Panna</th>
                <th className="py-3 px-4 font-medium">Jodi Family</th>
                {isAdmin && <th className="py-3 px-4 font-medium text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
              {filtered.map((r) => {
                const isPending = r.result_stage === 'open_declared' || r.close_number === null;
                const isRed = !isPending && (r.jodi_family === 'Half Red' || r.jodi_family === 'Full Red');
                return (
                  <tr key={r.result_id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">{r.date}</td>
                    <td className="py-2.5 px-4">
                      {r.open_panna}{' '}
                      <span className="font-sans text-[11px] text-slate-400">
                        · {r.open_panna_type} (Fam {r.open_panna_family})
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-amber-600 dark:text-amber-400">
                      {r.open_number}
                    </td>
                    <td
                      className={`py-2.5 px-4 font-bold text-sm ${
                        isPending
                          ? 'text-amber-600 dark:text-amber-400'
                          : isRed
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {isPending ? `${r.open_number}*` : r.jodi}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-sky-600 dark:text-sky-400">
                      {r.close_number !== null ? r.close_number : '—'}
                    </td>
                    <td className="py-2.5 px-4">
                      {isPending ? (
                        <span className="font-sans text-xs text-amber-600 dark:text-amber-400">
                          Pending Close
                        </span>
                      ) : (
                        <>
                          {r.close_panna}{' '}
                          <span className="font-sans text-[11px] text-slate-400">
                            · {r.close_panna_type} (Fam {r.close_panna_family})
                          </span>
                        </>
                      )}
                    </td>
                    <td className="py-2.5 px-4 font-sans text-slate-600 dark:text-slate-400">
                      {r.jodi_family}
                    </td>
                    {isAdmin && (
                      <td className="py-2.5 px-4 text-right font-sans">
                        <div className="inline-flex items-center gap-1.5">
                          {isPending && (
                            <button
                              type="button"
                              onClick={() => startEdit(r)}
                              className="px-2 py-1 text-[11px] font-semibold rounded bg-amber-600 hover:bg-amber-700 text-white whitespace-nowrap"
                            >
                              Enter Close
                            </button>
                          )}
                          {!isPending && (
                            <button
                              type="button"
                              onClick={() => {
                                setResettingCloseRow(r);
                                setResetError(null);
                              }}
                              className="p-1.5 rounded-md hover:bg-amber-50 dark:hover:bg-amber-950 text-amber-600 dark:text-amber-400"
                              title="Reset Close (revert to Open Declared)"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => startEdit(r)}
                            className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                            title="Edit result"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeletingRow(r);
                              setDeleteError(null);
                            }}
                            className="p-1.5 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950 text-rose-600 dark:text-rose-400"
                            title="Delete result"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Admin Edit Modal (includes Reset Close & Delete Result actions for Panel Grid access) */}
      {editingRow && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
          >
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Edit Result · {editingRow.date}
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Open Panna (3 digits)
                </label>
                <input
                  type="text"
                  maxLength={3}
                  value={editOpenPanna}
                  onChange={(e) => setEditOpenPanna(e.target.value.replace(/\D/g, '').slice(0, 3))}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Close Panna (3 digits or blank)
                </label>
                <input
                  type="text"
                  maxLength={3}
                  value={editClosePanna}
                  onChange={(e) => setEditClosePanna(e.target.value.replace(/\D/g, '').slice(0, 3))}
                  placeholder="Pending"
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>

            {editError && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{editError}</p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                {editingRow.close_number !== null && editingRow.result_stage !== 'open_declared' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setResettingCloseRow(editingRow);
                      setResetError(null);
                    }}
                    className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset Close
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setDeletingRow(editingRow);
                    setDeleteError(null);
                  }}
                  className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" />
                  Delete
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingRow(null)}
                  className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50"
                >
                  {busy ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Reset Close Confirmation Modal */}
      {resettingCloseRow && (
        <div className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Reset Close for {resettingCloseRow.date}?
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              This clears Close Panna ({resettingCloseRow.close_panna}) and Jodi ({resettingCloseRow.jodi}), keeping First Half Open ({resettingCloseRow.open_panna} · {resettingCloseRow.open_number}) active as Pending Close.
            </p>
            {resetError && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{resetError}</p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setResettingCloseRow(null);
                  setResetError(null);
                }}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleConfirmResetClose(resettingCloseRow)}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50"
              >
                {busy ? 'Resetting...' : 'Confirm Reset Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Result Confirmation Modal */}
      {deletingRow && (
        <div className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Delete Result {deletingRow.date}?
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Record <span className="font-mono font-semibold">{deletingRow.open_panna}-{deletingRow.jodi || `${deletingRow.open_number}*`}-{deletingRow.close_panna || 'Pending'}</span> will be removed permanently and all charts, statistics, and predictions will recalculate.
            </p>
            {deleteError && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{deleteError}</p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setDeletingRow(null);
                  setDeleteError(null);
                }}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleConfirmDelete(deletingRow)}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-50"
              >
                {busy ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Chart-Level Reset Modal */}
      {showResetChartModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Reset {activeGame?.name || 'Game'} Chart Data
                </h3>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Choose whether to revert the latest draw's Close, restore the verified Kalyan baseline, or wipe all results for {activeGame?.name}.
                </p>
              </div>
            </div>

            {latestCompleteRow && (
              <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 p-3 flex items-center justify-between gap-2">
                <div className="text-xs">
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    Revert Latest Close ({latestCompleteRow.date})
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono">
                    {latestCompleteRow.open_panna}-{latestCompleteRow.jodi}-{latestCompleteRow.close_panna} → {latestCompleteRow.open_panna} (Pending)
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleConfirmResetClose(latestCompleteRow)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50 shrink-0"
                >
                  Reset Close
                </button>
              </div>
            )}

            {activeGame?.game_id === 'kalyan' && (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-2">
                <div className="text-xs">
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    Restore Verified Kalyan Chart
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Replaces Kalyan chart with the verified 338-record baseline.
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleResetGameChart('restore_kalyan_seed')}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
                >
                  Restore Seed
                </button>
              </div>
            )}

            <div className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20 p-3 space-y-2.5">
              <div className="text-xs font-semibold text-rose-800 dark:text-rose-300">
                Clear All Results for {activeGame?.name} ({results.length} records)
              </div>
              {confirmClearArmed && (
                <p className="text-[11px] text-rose-700 dark:text-rose-300">
                  Are you sure? This will permanently erase all {results.length} saved chart results for {activeGame?.name}. Click again to confirm.
                </p>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busy || results.length === 0}
                  onClick={() => void handleResetGameChart('clear')}
                  className="flex-1 py-2 px-3 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-40"
                >
                  {busy
                    ? 'Clearing...'
                    : confirmClearArmed
                      ? `Confirm Clear All (${results.length} records)`
                      : `Clear All ${results.length} Results`}
                </button>
                {confirmClearArmed && !busy && (
                  <button
                    type="button"
                    onClick={() => setConfirmClearArmed(false)}
                    className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>

            {resetError && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{resetError}</p>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setShowResetChartModal(false);
                  setConfirmClearArmed(false);
                  setResetError(null);
                }}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
