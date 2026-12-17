import { GameResultRecord, ReferenceJodiEntry, ReferencePannaEntry } from '../types/kalyan';
import {
  calculatePannaSum,
  classifyPanna,
  computeJodi,
  getJodiFamilyName,
  getPannaFamilyNumber,
  isValidPannaString,
} from './references';

export interface ParsedCsvImportRow {
  rowNumber: number;
  date: string;
  open_panna: string;
  close_panna: string;
  supplied_open?: number;
  supplied_close?: number;
  supplied_jodi?: string;
  error?: string;
  warning?: string;
}

export function normalizeDateInput(raw: string): string | null {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const dt = new Date(`${trimmed}T00:00:00Z`);
    if (!Number.isNaN(dt.getTime())) return trimmed;
  }
  const slashMatch = trimmed.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (slashMatch) {
    const day = slashMatch[1].padStart(2, '0');
    const month = slashMatch[2].padStart(2, '0');
    const year = slashMatch[3].length === 2 ? `20${slashMatch[3]}` : slashMatch[3];
    const iso = `${year}-${month}-${day}`;
    const dt = new Date(`${iso}T00:00:00Z`);
    if (!Number.isNaN(dt.getTime())) return iso;
  }
  return null;
}

export function parseCsvOrTsvText(rawText: string): ParsedCsvImportRow[] {
  const lines = rawText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const delimiter = lines[0].includes('\t') ? '\t' : ',';
  const splitLine = (line: string) =>
    line.split(delimiter).map((cell) => cell.replace(/^"(.*)"$/, '$1').trim());

  const firstCells = splitLine(lines[0]).map((c) => c.toLowerCase());
  const hasHeader =
    firstCells.some((c) => c.includes('date')) ||
    firstCells.some((c) => c.includes('open')) ||
    firstCells.some((c) => c.includes('panna'));

  const startIdx = hasHeader ? 1 : 0;
  const colIndex = (names: string[], fallback: number) => {
    if (!hasHeader) return fallback;
    const found = firstCells.findIndex((c) => names.some((n) => c === n || c.includes(n)));
    return found >= 0 ? found : fallback;
  };

  const dateCol = colIndex(['date'], 0);
  const openPannaCol = colIndex(['open_panna', 'open panna', 'openpanna'], 1);
  const closePannaCol = colIndex(['close_panna', 'close panna', 'closepanna'], hasHeader && firstCells.length >= 4 ? 3 : 2);
  const openDigitCol = hasHeader ? firstCells.findIndex((c) => c === 'open' || c === 'open_number' || c === 'open digit') : -1;
  const closeDigitCol = hasHeader ? firstCells.findIndex((c) => c === 'close' || c === 'close_number' || c === 'close digit') : -1;
  const jodiCol = hasHeader ? firstCells.findIndex((c) => c === 'jodi') : -1;

  const rows: ParsedCsvImportRow[] = [];

  for (let i = startIdx; i < lines.length; i++) {
    const cells = splitLine(lines[i]);
    const rawDate = cells[dateCol] || '';
    const rawOpenPanna = (cells[openPannaCol] || '').padStart(3, '0');
    const rawClosePanna = (cells[closePannaCol] || '').padStart(3, '0');

    const normalizedDate = normalizeDateInput(rawDate);
    if (!normalizedDate) {
      rows.push({
        rowNumber: i + 1,
        date: rawDate,
        open_panna: rawOpenPanna,
        close_panna: rawClosePanna,
        error: `Invalid date format "${rawDate}". Expected YYYY-MM-DD or DD/MM/YYYY.`,
      });
      continue;
    }

    if (!isValidPannaString(rawOpenPanna) || !isValidPannaString(rawClosePanna)) {
      rows.push({
        rowNumber: i + 1,
        date: normalizedDate,
        open_panna: rawOpenPanna,
        close_panna: rawClosePanna,
        error: 'Both Open Panna and Close Panna must be 3-digit numbers.',
      });
      continue;
    }

    const calcOpen = calculatePannaSum(rawOpenPanna).digit;
    const calcClose = calculatePannaSum(rawClosePanna).digit;
    const calcJodi = computeJodi(calcOpen, calcClose);

    let warning = '';
    if (openDigitCol >= 0 && cells[openDigitCol] !== '' && Number(cells[openDigitCol]) !== calcOpen) {
      warning += `Supplied Open (${cells[openDigitCol]}) != calculated (${calcOpen}). `;
    }
    if (closeDigitCol >= 0 && cells[closeDigitCol] !== '' && Number(cells[closeDigitCol]) !== calcClose) {
      warning += `Supplied Close (${cells[closeDigitCol]}) != calculated (${calcClose}). `;
    }
    if (jodiCol >= 0 && cells[jodiCol] !== '' && cells[jodiCol].padStart(2, '0') !== calcJodi) {
      warning += `Supplied Jodi (${cells[jodiCol]}) != calculated (${calcJodi}).`;
    }

    rows.push({
      rowNumber: i + 1,
      date: normalizedDate,
      open_panna: rawOpenPanna,
      close_panna: rawClosePanna,
      supplied_open: openDigitCol >= 0 && cells[openDigitCol] !== '' ? Number(cells[openDigitCol]) : undefined,
      supplied_close: closeDigitCol >= 0 && cells[closeDigitCol] !== '' ? Number(cells[closeDigitCol]) : undefined,
      supplied_jodi: jodiCol >= 0 && cells[jodiCol] !== '' ? cells[jodiCol].padStart(2, '0') : undefined,
      warning: warning.trim() || undefined,
    });
  }

  return rows;
}

export function buildGameResultRecord(params: {
  gameId: string;
  date: string;
  openPanna: string;
  closePanna?: string | null;
  resultStage?: 'open_declared' | 'complete';
  source: 'manual' | 'csv' | 'ocr';
  createdBy: string;
  customJodis?: Map<string, ReferenceJodiEntry>;
  customPannas?: Map<string, ReferencePannaEntry>;
  existingCreatedAt?: string;
}): GameResultRecord {
  const { digit: openNumber } = calculatePannaSum(params.openPanna);
  const trimmedClose = (params.closePanna || '').trim();
  const isPendingClose =
    params.resultStage === 'open_declared' || !isValidPannaString(trimmedClose);
  const now = new Date().toISOString();

  if (isPendingClose) {
    return {
      result_id: params.date,
      game_id: params.gameId,
      date: params.date,
      result_stage: 'open_declared',
      open_panna: params.openPanna,
      open_number: openNumber,
      close_panna: '',
      close_number: null,
      jodi: '',
      open_panna_type: classifyPanna(params.openPanna),
      close_panna_type: null,
      open_panna_family: getPannaFamilyNumber(params.openPanna, params.customPannas),
      close_panna_family: null,
      jodi_family: 'Pending Close',
      source: params.source,
      created_by: params.createdBy,
      created_at: params.existingCreatedAt || now,
      updated_at: now,
    };
  }

  const { digit: closeNumber } = calculatePannaSum(trimmedClose);
  const jodi = computeJodi(openNumber, closeNumber);

  return {
    result_id: params.date,
    game_id: params.gameId,
    date: params.date,
    result_stage: 'complete',
    open_panna: params.openPanna,
    open_number: openNumber,
    close_panna: trimmedClose,
    close_number: closeNumber,
    jodi,
    open_panna_type: classifyPanna(params.openPanna),
    close_panna_type: classifyPanna(trimmedClose),
    open_panna_family: getPannaFamilyNumber(params.openPanna, params.customPannas),
    close_panna_family: getPannaFamilyNumber(trimmedClose, params.customPannas),
    jodi_family: getJodiFamilyName(jodi, params.customJodis),
    source: params.source,
    created_by: params.createdBy,
    created_at: params.existingCreatedAt || now,
    updated_at: now,
  };
}

export function exportResultsToCsv(results: GameResultRecord[], gameName: string): void {
  const headers = [
    'date',
    'result_stage',
    'open_panna',
    'open_number',
    'close_panna',
    'close_number',
    'jodi',
    'open_panna_type',
    'close_panna_type',
    'open_panna_family',
    'close_panna_family',
    'jodi_family',
    'source',
  ];

  const escape = (val: string | number | null | undefined) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.join(','),
    ...[...results]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((r) =>
        [
          r.date,
          r.result_stage || (r.close_number === null ? 'open_declared' : 'complete'),
          r.open_panna,
          r.open_number,
          r.close_panna,
          r.close_number,
          r.jodi,
          r.open_panna_type,
          r.close_panna_type,
          r.open_panna_family,
          r.close_panna_family,
          r.jodi_family,
          r.source,
        ]
          .map(escape)
          .join(',')
      ),
  ];

  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${gameName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_chart_export.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
