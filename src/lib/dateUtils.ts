import { GameResultRecord } from '../types/kalyan';

/**
 * Returns local calendar date formatted as YYYY-MM-DD without UTC rollover drift.
 */
export function getLocalIsoDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Pure calendar arithmetic on YYYY-MM-DD strings.
 */
export function addDaysToIsoDate(isoDate: string, days: number): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return getLocalIsoDate();
  }
  const dt = new Date(`${isoDate}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export interface WorkbenchAutoState {
  stage: 'main' | 'post_open';
  targetDate: string;
  declaredOpenDigit: number;
  declaredOpenPanna: string;
  syncSignature: string;
}

/**
 * Computes whether the Prediction Workbench should lock onto an active First-Half Open
 * result (post_open) or automatically reset to Main Pre-Open for the next draw day.
 */
export function computeWorkbenchAutoState(
  results: GameResultRecord[],
  now: Date = new Date()
): WorkbenchAutoState {
  const todayIso = getLocalIsoDate(now);
  const sorted = [...results].sort((a, b) => a.date.localeCompare(b.date));

  const latestPendingOpen =
    [...sorted]
      .reverse()
      .find((r) => r.result_stage === 'open_declared' || r.close_number === null) || null;

  const latestComplete =
    [...sorted]
      .reverse()
      .find(
        (r) =>
          r.result_stage !== 'open_declared' &&
          r.close_number !== null &&
          /^\d{3}$/.test(r.close_panna) &&
          /^\d{2}$/.test(r.jodi)
      ) || null;

  if (
    latestPendingOpen &&
    (!latestComplete || latestPendingOpen.date >= latestComplete.date)
  ) {
    return {
      stage: 'post_open',
      targetDate: latestPendingOpen.date,
      declaredOpenDigit: latestPendingOpen.open_number,
      declaredOpenPanna: latestPendingOpen.open_panna,
      syncSignature: `post_open:${latestPendingOpen.result_id}:${latestPendingOpen.open_panna}:${todayIso}`,
    };
  }

  // If latest complete result is today or newer, advance automatically to tomorrow
  const nextTargetDate =
    latestComplete && latestComplete.date >= todayIso
      ? addDaysToIsoDate(latestComplete.date, 1)
      : todayIso;

  return {
    stage: 'main',
    targetDate: nextTargetDate,
    declaredOpenDigit: 0,
    declaredOpenPanna: '',
    syncSignature: `main:${latestComplete?.result_id || 'empty'}:${latestComplete?.updated_at || ''}:${nextTargetDate}`,
  };
}
