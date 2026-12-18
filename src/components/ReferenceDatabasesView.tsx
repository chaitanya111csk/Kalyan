import React, { useMemo, useState } from 'react';
import { AlertCircle, Plus, Search, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { computeMethod1Analysis } from '../lib/analysisEngine';
import {
  DEFAULT_JODI_FAMILIES,
  cutJodi,
  getRelatedJodiFamilies,
  isValidJodiString,
  isValidPannaString,
  reverseJodi,
} from '../lib/references';
import { PannaCategory } from '../types/kalyan';
import { formatAppError } from '../lib/errorUtils';

export function ReferenceDatabasesView({ mode }: { mode: 'pannas' | 'jodis' }) {
  const {
    referencePannas,
    referenceJodis,
    results,
    isAdmin,
    saveReferencePanna,
    deleteReferencePanna,
    saveReferenceJodi,
    customJodiMap,
  } = useApp();

  const [search, setSearch] = useState('');
  const [digitFilter, setDigitFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | PannaCategory>('all');
  const [onlyDiscrepancies, setOnlyDiscrepancies] = useState(false);

  // Admin Panna editor state
  const [newPanna, setNewPanna] = useState('');
  const [newNumber, setNewNumber] = useState(1);
  const [newGroup, setNewGroup] = useState<'main' | 'special'>('main');
  const [pannaMsg, setPannaMsg] = useState<string | null>(null);

  // Jodi Family state
  const [selectedJodi, setSelectedJodi] = useState<string>('12');
  const [familyFilter, setFamilyFilter] = useState<string>('all');
  const [editFamilyName, setEditFamilyName] = useState('');
  const [editSpecialNote, setEditSpecialNote] = useState('');
  const [jodiMsg, setJodiMsg] = useState<string | null>(null);

  const m1 = useMemo(
    () => computeMethod1Analysis(results, customJodiMap),
    [results, customJodiMap]
  );

  const filteredPannas = useMemo(() => {
    const q = search.trim();
    return referencePannas.filter((p) => {
      if (digitFilter !== 'all' && p.number !== Number(digitFilter)) return false;
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (onlyDiscrepancies && !p.has_discrepancy) return false;
      if (q && !p.panna.includes(q)) return false;
      return true;
    });
  }, [referencePannas, search, digitFilter, categoryFilter, onlyDiscrepancies]);

  const discrepancyCount = useMemo(
    () => referencePannas.filter((p) => p.has_discrepancy).length,
    [referencePannas]
  );

  const handleSavePanna = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidPannaString(newPanna)) {
      setPannaMsg('Panna must be exactly 3 digits (preserving leading zeros).');
      return;
    }
    try {
      await saveReferencePanna(newPanna, newNumber, newGroup);
      setPannaMsg(`Saved Panna ${newPanna} -> Number ${newNumber}.`);
      setNewPanna('');
    } catch (err) {
      setPannaMsg(formatAppError(err, 'Failed to save Panna'));
    }
  };

  const selectedJodiEntry = useMemo(() => {
    const found = referenceJodis.find((j) => j.jodi === selectedJodi);
    const stat = m1.jodis.find((s) => s.key === selectedJodi);
    const family = found?.family || 'Unassigned';
    const members = referenceJodis.filter((j) => j.family === family).map((j) => j.jodi);
    const related = found?.related_families || getRelatedJodiFamilies(family);
    return {
      entry: found,
      family,
      members,
      inverse: found?.inverse_jodi || reverseJodi(selectedJodi),
      cut: cutJodi(selectedJodi),
      related,
      stat,
    };
  }, [referenceJodis, selectedJodi, m1.jodis]);

  const filteredJodis = useMemo(() => {
    const q = search.trim();
    return referenceJodis.filter((j) => {
      if (familyFilter !== 'all' && j.family !== familyFilter) return false;
      if (q && !j.jodi.includes(q) && !j.family.toLowerCase().includes(q.toLowerCase())) return false;
      return true;
    });
  }, [referenceJodis, familyFilter, search]);

  const handleSaveJodiRelationship = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidJodiString(selectedJodi)) return;
    const fam = editFamilyName.trim() || selectedJodiEntry.family;
    try {
      await saveReferenceJodi({
        jodi: selectedJodi,
        family: fam,
        inverse_jodi: reverseJodi(selectedJodi),
        related_families: getRelatedJodiFamilies(fam),
        special_notes: editSpecialNote.trim(),
      });
      setJodiMsg(`Updated relationship for Jodi ${selectedJodi}.`);
    } catch (err) {
      setJodiMsg(formatAppError(err, 'Failed to update Jodi'));
    }
  };

  if (mode === 'pannas') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              Panna Family Reference Database
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {referencePannas.length} reference Pannas · Mathematical digit-sum validation enabled ({discrepancyCount} discrepancies flagged)
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Panna (e.g., 128, 777, 000)..."
              className="w-full pl-9 pr-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={digitFilter}
              onChange={(e) => setDigitFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
            >
              <option value="all">All Numbers (0–9)</option>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((d) => (
                <option key={d} value={String(d)}>
                  Number {d}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | PannaCategory)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
            >
              <option value="all">All Categories</option>
              <option value="Single">Single Panna</option>
              <option value="Double">Double Panna</option>
              <option value="Triple">Triple Panna</option>
            </select>
          </div>
          <label className="md:col-span-2 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyDiscrepancies}
              onChange={(e) => setOnlyDiscrepancies(e.target.checked)}
              className="rounded border-slate-300"
            />
            Flagged only ({discrepancyCount})
          </label>
        </div>

        {/* Admin Add/Override Form */}
        {isAdmin && (
          <form
            onSubmit={handleSavePanna}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-end gap-3"
          >
            <div>
              <label className="block text-xs text-slate-500 mb-1">Panna (3 digits)</label>
              <input
                type="text"
                maxLength={3}
                value={newPanna}
                onChange={(e) => setNewPanna(e.target.value.replace(/\D/g, '').slice(0, 3))}
                placeholder="128"
                className="w-28 px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Mapped Number</label>
              <select
                value={newNumber}
                onChange={(e) => setNewNumber(Number(e.target.value))}
                className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Group</label>
              <select
                value={newGroup}
                onChange={(e) => setNewGroup(e.target.value as 'main' | 'special')}
                className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="main">Main</option>
                <option value="special">Special / Triple</option>
              </select>
            </div>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Save Reference Panna
            </button>
            {pannaMsg && <span className="text-xs text-slate-600 dark:text-slate-300">{pannaMsg}</span>}
          </form>
        )}

        {/* Panna Table */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2.5 px-4 font-medium">Panna</th>
                <th className="py-2.5 px-4 font-medium">Number</th>
                <th className="py-2.5 px-4 font-medium">Category</th>
                <th className="py-2.5 px-4 font-medium">Group</th>
                <th className="py-2.5 px-4 font-medium">Digit Sum</th>
                <th className="py-2.5 px-4 font-medium">Validation Status</th>
                {isAdmin && <th className="py-2.5 px-4 font-medium text-right">Override</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
              {filteredPannas.map((p) => (
                <tr key={p.panna} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-2 px-4 font-bold text-sm text-slate-900 dark:text-slate-100">
                    {p.panna}
                  </td>
                  <td className="py-2 px-4 font-bold text-amber-600 dark:text-amber-400">
                    {p.number}
                  </td>
                  <td className="py-2 px-4 font-sans">{p.category} Panna</td>
                  <td className="py-2 px-4 font-sans capitalize">{p.group}</td>
                  <td className="py-2 px-4">
                    {p.digit_sum} (mod 10 = {p.calculated_number})
                  </td>
                  <td className="py-2 px-4 font-sans">
                    {p.has_discrepancy ? (
                      <span className="text-amber-600 dark:text-amber-400 inline-flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" /> {p.discrepancy_note}
                      </span>
                    ) : (
                      <span className="text-emerald-600 dark:text-emerald-400">Verified</span>
                    )}
                  </td>
                  {isAdmin && (
                    <td className="py-2 px-4 text-right font-sans">
                      <button
                        type="button"
                        onClick={async () => {
                          setPannaMsg(null);
                          try {
                            await deleteReferencePanna(p.panna);
                            setPannaMsg(`Reset override for Panna ${p.panna} (if any existed).`);
                          } catch (err) {
                            setPannaMsg(err instanceof Error ? err.message : 'Failed to reset Panna override');
                          }
                        }}
                        className="p-1 text-slate-400 hover:text-rose-600"
                        title="Reset custom override if present"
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
      </div>
    );
  }

  // JODI FAMILIES DATABASE
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Jodi Families & Relationship Explorer
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Search any Jodi (00–99) to inspect family members, reverse/inverse, cut mirrors, and historical occurrence stats.
          </p>
        </div>
      </div>

      {/* Interactive Jodi Spotlight */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-baseline gap-3">
              <span className="text-3xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
                {selectedJodi}
              </span>
              <span className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {selectedJodiEntry.family}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span>Inspect Jodi:</span>
              <input
                type="text"
                maxLength={2}
                value={selectedJodi}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, '').slice(0, 2);
                  setSelectedJodi(val);
                }}
                className="w-16 px-2.5 py-1.5 font-mono text-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-slate-500">Inverse / Reverse</div>
              <button
                type="button"
                onClick={() => setSelectedJodi(selectedJodiEntry.inverse)}
                className="mt-1 font-mono font-bold text-base text-amber-600 hover:underline"
              >
                {selectedJodiEntry.inverse}
              </button>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-slate-500">Cut / Mirror (+5)</div>
              <button
                type="button"
                onClick={() => setSelectedJodi(selectedJodiEntry.cut)}
                className="mt-1 font-mono font-bold text-base text-sky-600 hover:underline"
              >
                {selectedJodiEntry.cut}
              </button>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-slate-500">Hist. Frequency</div>
              <div className="mt-1 font-mono font-bold text-base tabular-nums">
                {selectedJodiEntry.stat?.count ?? 0} ({selectedJodiEntry.stat?.percentage ?? 0}%)
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-slate-500">Last Seen / Avg Gap</div>
              <div className="mt-1 font-mono font-semibold text-xs tabular-nums">
                {selectedJodiEntry.stat?.lastDate || 'Never'} ·{' '}
                {selectedJodiEntry.stat?.avgGap !== null && selectedJodiEntry.stat?.avgGap !== undefined
                  ? `${selectedJodiEntry.stat.avgGap}d`
                  : '—'}
              </div>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div>
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                All Family Members:{' '}
              </span>
              <span className="inline-flex flex-wrap gap-2 mt-1">
                {selectedJodiEntry.members.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setSelectedJodi(m)}
                    className={`px-2 py-1 font-mono rounded-md border ${
                      m === selectedJodi
                        ? 'border-amber-600 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 font-bold'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </span>
            </div>
            <div className="pt-1 text-slate-600 dark:text-slate-400">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Related Families:{' '}
              </span>
              {selectedJodiEntry.related.join(', ') || 'None'}
            </div>
          </div>
        </div>

        {/* Admin Editable Relationship Card */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Relationship Definition ({selectedJodi})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {selectedJodiEntry.entry?.special_notes || 'Standard family definition.'}
          </p>
          {isAdmin && (
            <form onSubmit={handleSaveJodiRelationship} className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <label className="block text-xs text-slate-500 mb-1">Family Name</label>
                <input
                  type="text"
                  value={editFamilyName}
                  onChange={(e) => setEditFamilyName(e.target.value)}
                  placeholder={selectedJodiEntry.family}
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Special Relationship Note</label>
                <input
                  type="text"
                  value={editSpecialNote}
                  onChange={(e) => setEditSpecialNote(e.target.value)}
                  placeholder="e.g., Custom mirror link..."
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white"
              >
                Update Jodi Definition
              </button>
              {jodiMsg && <p className="text-xs text-emerald-600">{jodiMsg}</p>}
            </form>
          )}
        </div>
      </div>

      {/* Searchable 00-99 Table */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Jodi 00–99 or family..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
          />
        </div>
        <select
          value={familyFilter}
          onChange={(e) => setFamilyFilter(e.target.value)}
          className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
        >
          <option value="all">All 12 Families</option>
          {Object.keys(DEFAULT_JODI_FAMILIES).map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="py-2.5 px-4 font-medium">Jodi</th>
              <th className="py-2.5 px-4 font-medium">Family</th>
              <th className="py-2.5 px-4 font-medium">Inverse</th>
              <th className="py-2.5 px-4 font-medium text-right">Hits</th>
              <th className="py-2.5 px-4 font-medium">Last Seen</th>
              <th className="py-2.5 px-4 font-medium text-right">Avg / Max Gap</th>
              <th className="py-2.5 px-4 font-medium">Notes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
            {filteredJodis.map((j) => {
              const stat = m1.jodis.find((s) => s.key === j.jodi);
              const isRed = j.family === 'Half Red' || j.family === 'Full Red';
              return (
                <tr
                  key={j.jodi}
                  onClick={() => setSelectedJodi(j.jodi)}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                >
                  <td
                    className={`py-2 px-4 font-bold text-sm ${
                      isRed ? 'text-rose-600 dark:text-rose-400' : ''
                    }`}
                  >
                    {j.jodi}
                  </td>
                  <td className="py-2 px-4 font-sans">{j.family}</td>
                  <td className="py-2 px-4">{j.inverse_jodi}</td>
                  <td className="py-2 px-4 text-right">{stat?.count ?? 0}</td>
                  <td className="py-2 px-4 text-slate-500">{stat?.lastDate || 'Never'}</td>
                  <td className="py-2 px-4 text-right">
                    {stat?.avgGap ?? '—'} / {stat?.maxGap ?? '—'}
                  </td>
                  <td className="py-2 px-4 font-sans text-slate-500">{j.special_notes || '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
