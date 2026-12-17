import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  FileSpreadsheet,
  Image as ImageIcon,
  PlusCircle,
  ScanText,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { auth } from '../lib/firebase';
import { KALYAN_CHART_SEED } from '../lib/kalyanChartSeed';
import {
  ParsedCsvImportRow,
  buildGameResultRecord,
  exportResultsToCsv,
  parseCsvOrTsvText,
} from '../lib/csvUtils';
import {
  calculatePannaSum,
  classifyPanna,
  computeJodi,
  getJodiFamilyName,
  getPannaFamilyNumber,
  isValidPannaString,
} from '../lib/references';
import { GameResultRecord, OcrExtractedRow } from '../types/kalyan';

export function ResultEntryAndImportView({ mode }: { mode: 'entry' | 'import' }) {
  const {
    games,
    activeGameId,
    activeGame,
    setActiveGameId,
    results,
    isAdmin,
    firebaseUser,
    customJodiMap,
    customPannaMap,
    saveResult,
    saveBatchResults,
    loadUploadedKalyanChart,
  } = useApp();

  // Manual Entry State
  const [entryDate, setEntryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [entryStage, setEntryStage] = useState<'open_declared' | 'complete'>('complete');
  const [openPanna, setOpenPanna] = useState('');
  const [closePanna, setClosePanna] = useState('');
  const [suppliedOpenDigit, setSuppliedOpenDigit] = useState('');
  const [suppliedCloseDigit, setSuppliedCloseDigit] = useState('');
  const [allowOverwrite, setAllowOverwrite] = useState(false);
  const [entryBusy, setEntryBusy] = useState(false);
  const [entryMsg, setEntryMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // CSV Import State
  const [csvText, setCsvText] = useState('');
  const [parsedCsv, setParsedCsv] = useState<ParsedCsvImportRow[]>([]);
  const [importBusy, setImportBusy] = useState(false);
  const [importMsg, setImportMsg] = useState<string | null>(null);

  // OCR State
  const [ocrImagePreview, setOcrImagePreview] = useState<string | null>(null);
  const [ocrRows, setOcrRows] = useState<OcrExtractedRow[]>([]);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [ocrCommitMsg, setOcrCommitMsg] = useState<string | null>(null);
  const [seedBusy, setSeedBusy] = useState(false);
  const [seedMsg, setSeedMsg] = useState<string | null>(null);

  const handleLoadVerifiedKalyanChart = async () => {
    setSeedBusy(true);
    setSeedMsg(null);
    setOcrError(null);
    try {
      const count = await loadUploadedKalyanChart();
      setSeedMsg(
        `Loaded ${count} mathematically verified records (2026-01-01 to 2026-12-16) into Kalyan and trained Statistical, AI Pattern, and Walk-Forward Backtest models.`
      );
    } catch (err) {
      setOcrError(err instanceof Error ? err.message : 'Failed to load verified Kalyan chart');
    } finally {
      setSeedBusy(false);
    }
  };

  const pendingOpenResults = useMemo(
    () =>
      results
        .filter((r) => r.result_stage === 'open_declared' || r.close_number === null)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [results]
  );

  const existingDateMatch = useMemo(
    () => results.find((r) => r.date === entryDate) || null,
    [results, entryDate]
  );

  const handleSelectPendingOpen = (row: GameResultRecord) => {
    setEntryDate(row.date);
    setOpenPanna(row.open_panna);
    setClosePanna('');
    setSuppliedOpenDigit('');
    setSuppliedCloseDigit('');
    setEntryStage('complete');
    setAllowOverwrite(true);
    setEntryMsg(null);
  };

  const liveCalc = useMemo(() => {
    const validOpen = isValidPannaString(openPanna);
    const validClose = isValidPannaString(closePanna);
    if (!validOpen && !validClose) return null;

    const openInfo = validOpen ? calculatePannaSum(openPanna) : null;
    const closeInfo = validClose ? calculatePannaSum(closePanna) : null;
    const jodi =
      openInfo && closeInfo ? computeJodi(openInfo.digit, closeInfo.digit) : null;

    const openMismatch =
      openInfo &&
      suppliedOpenDigit !== '' &&
      Number(suppliedOpenDigit) !== openInfo.digit;
    const closeMismatch =
      closeInfo &&
      suppliedCloseDigit !== '' &&
      Number(suppliedCloseDigit) !== closeInfo.digit;

    return {
      openNumber: openInfo?.digit ?? null,
      openSum: openInfo?.digitSum ?? null,
      openType: validOpen ? classifyPanna(openPanna) : null,
      openFamily: validOpen ? getPannaFamilyNumber(openPanna, customPannaMap) : null,
      closeNumber: closeInfo?.digit ?? null,
      closeSum: closeInfo?.digitSum ?? null,
      closeType: validClose ? classifyPanna(closePanna) : null,
      closeFamily: validClose ? getPannaFamilyNumber(closePanna, customPannaMap) : null,
      jodi,
      jodiFamily: jodi ? getJodiFamilyName(jodi, customJodiMap) : null,
      openMismatch,
      closeMismatch,
    };
  }, [
    openPanna,
    closePanna,
    suppliedOpenDigit,
    suppliedCloseDigit,
    customPannaMap,
    customJodiMap,
  ]);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !firebaseUser) return;
    setEntryMsg(null);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(entryDate)) {
      setEntryMsg({ type: 'err', text: 'Please select a valid date.' });
      return;
    }
    if (!isValidPannaString(openPanna)) {
      setEntryMsg({
        type: 'err',
        text: 'Open Panna must contain exactly 3 digits (leading zeros preserved).',
      });
      return;
    }
    if (entryStage === 'complete' && !isValidPannaString(closePanna)) {
      setEntryMsg({
        type: 'err',
        text: 'Close Panna must contain exactly 3 digits (or switch Entry Stage to First Half: Open Only).',
      });
      return;
    }
    if (liveCalc?.openMismatch || (entryStage === 'complete' && liveCalc?.closeMismatch)) {
      setEntryMsg({
        type: 'err',
        text: 'Supplied Open/Close digit does not match the mathematical Panna digit sum. Verify inputs before saving.',
      });
      return;
    }

    const isCompletingPending =
      existingDateMatch?.result_stage === 'open_declared' || existingDateMatch?.close_number === null;
    const effectiveOverwrite = Boolean(existingDateMatch && (allowOverwrite || (isCompletingPending && entryStage === 'complete')));

    if (existingDateMatch && !effectiveOverwrite) {
      setEntryMsg({
        type: 'err',
        text: `A result already exists for ${entryDate}. Check "Allow overwrite" to update it.`,
      });
      return;
    }

    setEntryBusy(true);
    try {
      const record = buildGameResultRecord({
        gameId: activeGameId,
        date: entryDate,
        openPanna,
        closePanna: entryStage === 'complete' ? closePanna : '',
        resultStage: entryStage,
        source: 'manual',
        createdBy: firebaseUser.uid,
        customJodis: customJodiMap,
        customPannas: customPannaMap,
        existingCreatedAt: existingDateMatch?.created_at,
      });
      await saveResult(record, effectiveOverwrite);
      setEntryMsg({
        type: 'ok',
        text:
          record.result_stage === 'open_declared'
            ? `Saved First-Half Open (${record.date}): ${record.open_panna} (Open ${record.open_number}). Post-Open Close/Jodi prediction is ready; enter Close Panna later to complete the chart.`
            : `Saved Complete Result (${record.date}): ${record.open_panna}-${record.jodi}-${record.close_panna}. Charts and analysis updated.`,
      });
      setOpenPanna('');
      setClosePanna('');
      setSuppliedOpenDigit('');
      setSuppliedCloseDigit('');
      setAllowOverwrite(false);
    } catch (err) {
      setEntryMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save result',
      });
    } finally {
      setEntryBusy(false);
    }
  };

  const handleCsvFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
    setParsedCsv(parseCsvOrTsvText(text));
    setImportMsg(null);
  };

  const handleCommitCsv = async () => {
    if (!firebaseUser || !isAdmin) return;
    const validRows = parsedCsv.filter((r) => !r.error);
    if (validRows.length === 0) return;

    setImportBusy(true);
    setImportMsg(null);
    try {
      const records: GameResultRecord[] = validRows.map((row) =>
        buildGameResultRecord({
          gameId: activeGameId,
          date: row.date,
          openPanna: row.open_panna,
          closePanna: row.close_panna,
          source: 'csv',
          createdBy: firebaseUser.uid,
          customJodis: customJodiMap,
          customPannas: customPannaMap,
        })
      );
      const count = await saveBatchResults(records);
      setImportMsg(`Imported ${count} validated records into ${activeGame?.name}.`);
      setParsedCsv([]);
      setCsvText('');
    } catch (err) {
      setImportMsg(err instanceof Error ? err.message : 'CSV import failed');
    } finally {
      setImportBusy(false);
    }
  };

  const runOcrExtraction = async (payload: {
    useReferenceChart?: boolean;
    imageBase64?: string;
    mimeType?: string;
  }) => {
    setOcrLoading(true);
    setOcrError(null);
    setOcrCommitMsg(null);
    try {
      const token = await auth.currentUser?.getIdToken();
      const resp = await fetch('/api/ocr/extract', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = (await resp.json()) as { rows?: OcrExtractedRow[]; error?: string };
      if (!resp.ok) throw new Error(data.error || 'OCR request failed');
      setOcrRows(data.rows || []);
    } catch (err) {
      setOcrError(err instanceof Error ? err.message : 'OCR extraction failed');
    } finally {
      setOcrLoading(false);
    }
  };

  const handleOcrFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      setOcrImagePreview(dataUrl);
      void runOcrExtraction({
        imageBase64: dataUrl,
        mimeType: file.type || 'image/jpeg',
      });
    };
    reader.readAsDataURL(file);
  };

  const updateOcrRow = (rowId: string, patch: Partial<OcrExtractedRow>) => {
    setOcrRows((prev) =>
      prev.map((row) => {
        if (row.rowId !== rowId) return row;
        const next = { ...row, ...patch };
        // Re-check math when admin edits
        const validO = isValidPannaString(next.open_panna);
        const validC = isValidPannaString(next.close_panna);
        const validD = /^\d{4}-\d{2}-\d{2}$/.test(next.date);
        if (validO && validC && validD) {
          const calcO = calculatePannaSum(next.open_panna).digit;
          const calcC = calculatePannaSum(next.close_panna).digit;
          const calcJ = computeJodi(calcO, calcC);
          next.uncertain = false;
          next.uncertaintyReason = `Verified (${calcO}/${calcC} -> ${calcJ})`;
        } else {
          next.uncertain = true;
          next.uncertaintyReason = 'Requires valid YYYY-MM-DD date and 3-digit Pannas';
        }
        return next;
      })
    );
  };

  const handleCommitOcrRows = async () => {
    if (!firebaseUser || !isAdmin) return;
    const approved = ocrRows.filter(
      (r) =>
        !r.skip &&
        /^\d{4}-\d{2}-\d{2}$/.test(r.date) &&
        isValidPannaString(r.open_panna) &&
        isValidPannaString(r.close_panna)
    );
    if (approved.length === 0) {
      setOcrError('No valid approved rows to save.');
      return;
    }
    setImportBusy(true);
    setOcrError(null);
    try {
      const records = approved.map((r) =>
        buildGameResultRecord({
          gameId: activeGameId,
          date: r.date,
          openPanna: r.open_panna,
          closePanna: r.close_panna,
          source: 'ocr',
          createdBy: firebaseUser.uid,
          customJodis: customJodiMap,
          customPannas: customPannaMap,
        })
      );
      const count = await saveBatchResults(records);
      setOcrCommitMsg(
        `Saved ${count} admin-confirmed OCR records into ${activeGame?.name}. Charts and models refreshed.`
      );
      setOcrRows([]);
    } catch (err) {
      setOcrError(err instanceof Error ? err.message : 'Failed to save OCR records');
    } finally {
      setImportBusy(false);
    }
  };

  if (!isAdmin) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-600 dark:text-slate-400">
        Admin permissions are required to enter, edit, or import historical records.
      </div>
    );
  }

  if (mode === 'entry') {
    return (
      <div className="max-w-3xl space-y-6">
        <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <PlusCircle className="w-6 h-6 text-amber-600" />
            Result Entry System
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Two-stage daily workflow: record First Half (Open Panna) as soon as Open is declared, then enter Close Panna later to finalize Jodi & chart.
          </p>
        </div>

        {pendingOpenResults.length > 0 && (
          <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-4 space-y-2.5">
            <div className="text-xs font-semibold text-amber-900 dark:text-amber-200">
              Pending Second Half (Open Declared, Awaiting Close Panna)
            </div>
            <div className="space-y-2">
              {pendingOpenResults.map((row) => (
                <div
                  key={row.result_id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-amber-200 dark:border-amber-900 px-3 py-2 text-xs"
                >
                  <div className="font-mono tabular-nums">
                    <span className="font-semibold">{row.date}</span> · Open{' '}
                    <span className="font-bold text-amber-600 dark:text-amber-400">
                      {row.open_panna} ({row.open_number})
                    </span>{' '}
                    · Close Pending
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectPendingOpen(row)}
                    className="px-3 py-1.5 text-xs font-semibold rounded-md bg-amber-600 hover:bg-amber-700 text-white"
                  >
                    Enter Close Panna
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <form
          onSubmit={handleManualSubmit}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5"
        >
          {/* Stage Toggle */}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Entry Stage
            </label>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setEntryStage('open_declared')}
                className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors ${
                  entryStage === 'open_declared'
                    ? 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                First Half: Open Only
              </button>
              <button
                type="button"
                onClick={() => setEntryStage('complete')}
                className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors ${
                  entryStage === 'complete'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Full / Second Half (Open + Close)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Target Game
              </label>
              <select
                value={activeGameId}
                onChange={(e) => setActiveGameId(e.target.value)}
                className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {games.map((g) => (
                  <option key={g.game_id} value={g.game_id}>
                    {g.name} ({g.status})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Result Date
              </label>
              <input
                type="date"
                required
                value={entryDate}
                onChange={(e) => {
                  const nextDate = e.target.value;
                  setEntryDate(nextDate);
                  const match = results.find((r) => r.date === nextDate);
                  if (match && (match.result_stage === 'open_declared' || match.close_number === null)) {
                    setOpenPanna(match.open_panna);
                    setEntryStage('complete');
                    setAllowOverwrite(true);
                  }
                }}
                className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          {existingDateMatch && (
            <div className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-900 dark:text-amber-200 space-y-2">
              {existingDateMatch.result_stage === 'open_declared' || existingDateMatch.close_number === null ? (
                <div className="flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0" />
                  First Half Open Recorded ({existingDateMatch.open_panna} · Open {existingDateMatch.open_number}) — enter Close Panna below to complete {entryDate}.
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2 font-semibold">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    Duplicate Date Warning: Complete record exists for {entryDate} ({existingDateMatch.open_panna}-{existingDateMatch.jodi}-{existingDateMatch.close_panna})
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allowOverwrite}
                      onChange={(e) => setAllowOverwrite(e.target.checked)}
                    />
                    Allow admin correction (overwrite existing record for {entryDate})
                  </label>
                </>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Open Panna (3 digits, leading zeros kept)
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={3}
                required
                value={openPanna}
                onChange={(e) => setOpenPanna(e.target.value.replace(/\D/g, '').slice(0, 3))}
                placeholder="e.g. 012 or 128"
                className="w-full px-3.5 py-3 text-lg font-mono tracking-widest rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <input
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={suppliedOpenDigit}
                onChange={(e) => setSuppliedOpenDigit(e.target.value.replace(/\D/g, '').slice(0, 1))}
                placeholder="Optional verify Open digit (0-9)"
                className="mt-2 w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
              />
            </div>

            <div className={entryStage === 'open_declared' ? 'opacity-50' : ''}>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Close Panna {entryStage === 'open_declared' ? '(Skipped — enter later)' : '(3 digits, leading zeros kept)'}
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={3}
                required={entryStage === 'complete'}
                disabled={entryStage === 'open_declared'}
                value={entryStage === 'open_declared' ? '' : closePanna}
                onChange={(e) => setClosePanna(e.target.value.replace(/\D/g, '').slice(0, 3))}
                placeholder={entryStage === 'open_declared' ? 'Pending second half' : 'e.g. 000 or 777'}
                className="w-full px-3.5 py-3 text-lg font-mono tracking-widest rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 disabled:cursor-not-allowed"
              />
              <input
                type="text"
                inputMode="numeric"
                maxLength={1}
                disabled={entryStage === 'open_declared'}
                value={entryStage === 'open_declared' ? '' : suppliedCloseDigit}
                onChange={(e) => setSuppliedCloseDigit(e.target.value.replace(/\D/g, '').slice(0, 1))}
                placeholder="Optional verify Close digit (0-9)"
                className="mt-2 w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 disabled:cursor-not-allowed"
              />
            </div>
          </div>

          {/* Live Calculated Preview */}
          {liveCalc && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <div className="text-slate-500">Open Calc</div>
                <div className="mt-0.5 font-mono font-bold text-base">
                  {liveCalc.openNumber !== null ? `${liveCalc.openNumber} (sum ${liveCalc.openSum})` : '—'}
                </div>
                <div className="text-slate-500">
                  {liveCalc.openType ? `${liveCalc.openType} · Fam ${liveCalc.openFamily}` : ''}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Close Calc</div>
                <div className="mt-0.5 font-mono font-bold text-base">
                  {entryStage === 'open_declared'
                    ? 'Pending'
                    : liveCalc.closeNumber !== null
                      ? `${liveCalc.closeNumber} (sum ${liveCalc.closeSum})`
                      : '—'}
                </div>
                <div className="text-slate-500">
                  {entryStage === 'complete' && liveCalc.closeType ? `${liveCalc.closeType} · Fam ${liveCalc.closeFamily}` : ''}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Jodi</div>
                <div className="mt-0.5 font-mono font-bold text-2xl text-amber-600 dark:text-amber-400">
                  {entryStage === 'open_declared' ? `${liveCalc.openNumber ?? ''}*` : liveCalc.jodi || '—'}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Jodi Family</div>
                <div className="mt-0.5 font-semibold">
                  {entryStage === 'open_declared' ? 'Pending Close' : liveCalc.jodiFamily || '—'}
                </div>
              </div>
            </div>
          )}

          {entryMsg && (
            <div
              className={`rounded-lg p-3 text-xs flex items-center gap-2 ${
                entryMsg.type === 'ok'
                  ? 'border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200'
                  : 'border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200'
              }`}
            >
              {entryMsg.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <span>{entryMsg.text}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={entryBusy}
            className="w-full sm:w-auto px-6 py-2.5 text-sm font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50"
          >
            {entryBusy
              ? 'Saving...'
              : entryStage === 'open_declared'
                ? 'Save First-Half Open Result'
                : existingDateMatch?.result_stage === 'open_declared'
                  ? 'Complete Result with Close & Update Chart'
                  : 'Save Result & Update Analytics'}
          </button>
        </form>
      </div>
    );
  }

  // IMPORT / EXPORT & OCR WORKFLOW
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Import, Export & OCR Chart Extraction
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Active Game: {activeGame?.name} ({results.length} records) · All uncertain OCR readings require manual verification before saving.
          </p>
        </div>
        <button
          type="button"
          onClick={() => exportResultsToCsv(results, activeGame?.name || 'game')}
          disabled={results.length === 0}
          className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Export Full Chart (CSV / Excel)
        </button>
      </div>

      {/* Verified Uploaded Kalyan Panel Chart Quick Import & Train */}
      {activeGameId === 'kalyan' && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/20 p-5 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Cpu className="w-4 h-4 text-amber-600" />
                Uploaded Kalyan Panel Chart ({KALYAN_CHART_SEED.length} Verified Records)
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Complete 51-week Kalyan panel chart (2026-01-01 to 2026-12-16) verified with zero Open/Close Panna checksum mismatches. Loads directly into Kalyan without affecting Milan.
              </p>
            </div>
            <button
              type="button"
              disabled={seedBusy}
              onClick={() => void handleLoadVerifiedKalyanChart()}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50 whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <Cpu className="w-3.5 h-3.5" />
              {seedBusy ? 'Loading & Training...' : `Load & Train ${KALYAN_CHART_SEED.length} Kalyan Records`}
            </button>
          </div>
          {seedMsg && (
            <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 p-3 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{seedMsg}</span>
            </div>
          )}
        </div>
      )}

      {/* OCR Chart Image Extraction Section */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold flex items-center gap-2">
              <ScanText className="w-4 h-4 text-amber-600" />
              Assisted OCR / Chart Image Extraction
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Upload any panel chart image or extract directly from the attached Kalyan Panel Chart reference image.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={ocrLoading}
              onClick={() => {
                setOcrImagePreview(
                  '/assets/aistudio/WhatsApp_Image_2026-12-17_at_3.10.08_PM_3aa26297.jpeg'
                );
                void runOcrExtraction({ useReferenceChart: true });
              }}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              {ocrLoading ? 'Extracting...' : 'Extract Attached Kalyan Chart'}
            </button>
            <label className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0">
              <Upload className="w-3.5 h-3.5" />
              Upload Chart Image
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleOcrFileChange}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {ocrError && (
          <div className="rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-800 dark:text-rose-200">
            {ocrError}
          </div>
        )}

        {ocrCommitMsg && (
          <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 p-3 text-xs text-emerald-800 dark:text-emerald-200">
            {ocrCommitMsg}
          </div>
        )}

        {ocrImagePreview && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-4 rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50 dark:bg-slate-950">
              <img
                src={ocrImagePreview}
                alt="Uploaded Kalyan Panel Chart reference"
                referrerPolicy="no-referrer"
                className="w-full max-h-96 object-contain"
              />
            </div>

            <div className="lg:col-span-8 space-y-3">
              {ocrLoading ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  Analyzing chart columns, dates, Pannas, and Jodis...
                </div>
              ) : ocrRows.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No extracted rows yet. Click Extract or upload an image.
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span>
                      Review {ocrRows.length} extracted entries (
                      {ocrRows.filter((r) => r.uncertain && !r.skip).length} flagged uncertain).
                    </span>
                    <button
                      type="button"
                      disabled={importBusy}
                      onClick={handleCommitOcrRows}
                      className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
                    >
                      {importBusy ? 'Saving...' : 'Confirm & Save Approved Rows'}
                    </button>
                  </div>
                  <div className="max-h-96 overflow-auto rounded-lg border border-slate-200 dark:border-slate-800">
                    <table className="w-full text-left text-xs font-mono tabular-nums">
                      <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-sans sticky top-0 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="py-2 px-2">Skip</th>
                          <th className="py-2 px-2">Date</th>
                          <th className="py-2 px-2">Open Panna</th>
                          <th className="py-2 px-2">Close Panna</th>
                          <th className="py-2 px-2">OCR Jodi</th>
                          <th className="py-2 px-2 font-sans">Verification Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {ocrRows.map((row) => (
                          <tr
                            key={row.rowId}
                            className={
                              row.skip
                                ? 'opacity-40'
                                : row.uncertain
                                  ? 'bg-amber-50/70 dark:bg-amber-950/30'
                                  : ''
                            }
                          >
                            <td className="py-1.5 px-2">
                              <input
                                type="checkbox"
                                checked={row.skip}
                                onChange={(e) =>
                                  updateOcrRow(row.rowId, { skip: e.target.checked })
                                }
                              />
                            </td>
                            <td className="py-1.5 px-2">
                              <input
                                type="text"
                                value={row.date}
                                onChange={(e) =>
                                  updateOcrRow(row.rowId, { date: e.target.value })
                                }
                                className="w-28 px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                              />
                            </td>
                            <td className="py-1.5 px-2">
                              <input
                                type="text"
                                maxLength={3}
                                value={row.open_panna}
                                onChange={(e) =>
                                  updateOcrRow(row.rowId, {
                                    open_panna: e.target.value.replace(/\D/g, '').slice(0, 3),
                                  })
                                }
                                className="w-16 px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                              />
                            </td>
                            <td className="py-1.5 px-2">
                              <input
                                type="text"
                                maxLength={3}
                                value={row.close_panna}
                                onChange={(e) =>
                                  updateOcrRow(row.rowId, {
                                    close_panna: e.target.value.replace(/\D/g, '').slice(0, 3),
                                  })
                                }
                                className="w-16 px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                              />
                            </td>
                            <td className="py-1.5 px-2">{row.jodi_ocr}</td>
                            <td className="py-1.5 px-2 font-sans">
                              {row.uncertain ? (
                                <span className="text-amber-700 dark:text-amber-400">
                                  {row.uncertaintyReason}
                                </span>
                              ) : (
                                <span className="text-emerald-600 dark:text-emerald-400">
                                  Verified
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* CSV / Excel Import Section */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              CSV / Excel Import
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Columns: date, open_panna, close_panna (or date, open_panna, open, close_panna, close, jodi). Supports YYYY-MM-DD and DD/MM/YYYY.
            </p>
          </div>
          <label className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer flex items-center gap-1.5">
            <Upload className="w-3.5 h-3.5" />
            Choose CSV / TSV File
            <input
              type="file"
              accept=".csv,.tsv,.txt"
              onChange={handleCsvFileUpload}
              className="hidden"
            />
          </label>
        </div>

        <textarea
          rows={5}
          value={csvText}
          onChange={(e) => {
            setCsvText(e.target.value);
            setParsedCsv(parseCsvOrTsvText(e.target.value));
          }}
          placeholder="date,open_panna,close_panna&#10;2026-01-01,556,667&#10;2026-01-02,156,267"
          className="w-full p-3 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
        />

        {importMsg && (
          <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 p-3 text-xs text-emerald-800 dark:text-emerald-200">
            {importMsg}
          </div>
        )}

        {parsedCsv.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span>
                Parsed {parsedCsv.length} row(s): {parsedCsv.filter((r) => !r.error).length} valid,{' '}
                {parsedCsv.filter((r) => r.error).length} errors
              </span>
              <button
                type="button"
                disabled={importBusy || parsedCsv.filter((r) => !r.error).length === 0}
                onClick={handleCommitCsv}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50"
              >
                {importBusy ? 'Importing...' : 'Commit Valid Rows to Database'}
              </button>
            </div>
            <div className="max-h-60 overflow-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs font-mono tabular-nums">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-sans border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2 px-3">Row</th>
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3">Open Panna</th>
                    <th className="py-2 px-3">Close Panna</th>
                    <th className="py-2 px-3 font-sans">Validation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {parsedCsv.map((r) => (
                    <tr key={r.rowNumber}>
                      <td className="py-1.5 px-3">{r.rowNumber}</td>
                      <td className="py-1.5 px-3">{r.date}</td>
                      <td className="py-1.5 px-3">{r.open_panna}</td>
                      <td className="py-1.5 px-3">{r.close_panna}</td>
                      <td className="py-1.5 px-3 font-sans">
                        {r.error ? (
                          <span className="text-rose-600">{r.error}</span>
                        ) : r.warning ? (
                          <span className="text-amber-600">{r.warning}</span>
                        ) : (
                          <span className="text-emerald-600">Valid</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
