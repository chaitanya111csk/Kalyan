import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Download,
  Gamepad2,
  Globe,
  Lock,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { exportResultsToCsv } from '../lib/csvUtils';
import { AnalysisPeriod, GameRulesType, GameStatus } from '../types/kalyan';

function extractFriendlyError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed.error) return parsed.error;
  } catch {
    // non-JSON
  }
  return raw || fallback;
}

export function AdminAndSettingsView({
  mode,
  onNavigate,
}: {
  mode: 'settings' | 'admin';
  onNavigate: (tab: string) => void;
}) {
  const {
    games,
    activeGameId,
    activeGame,
    setActiveGameId,
    results,
    analysisSettings,
    isAdmin,
    firebaseUser,
    guestModeEnabled,
    setGuestModeEnabled,
    usersList,
    auditLogs,
    loadAdminData,
    initializeDefaultGames,
    createOrUpdateGame,
    saveAnalysisSettings,
    updateUserRoleOrStatus,
  } = useApp();

  // New / Edit Game State
  const [newGameId, setNewGameId] = useState('');
  const [newGameName, setNewGameName] = useState('');
  const [newGameStatus, setNewGameStatus] = useState<GameStatus>('active');
  const [newGameRules, setNewGameRules] = useState<GameRulesType>('kalyan_standard');
  const [gameMsg, setGameMsg] = useState<string | null>(null);
  const [gameBusy, setGameBusy] = useState(false);
  const [editingGameId, setEditingGameId] = useState<string | null>(null);
  const [editGameName, setEditGameName] = useState('');

  // Guest Mode Toggle State
  const [guestToggleBusy, setGuestToggleBusy] = useState(false);
  const [guestToggleMsg, setGuestToggleMsg] = useState<string | null>(null);

  // User Management State
  const [userSearch, setUserSearch] = useState('');
  const [userBusyId, setUserBusyId] = useState<string | null>(null);
  const [userMsg, setUserMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Settings State
  const [defaultWindow, setDefaultWindow] = useState<'all' | '7' | '15' | '30' | '60' | '90'>(
    analysisSettings?.default_window || 'all'
  );
  const [minAiRecords, setMinAiRecords] = useState(analysisSettings?.min_records_for_ai ?? 15);
  const [ewmaAlpha, setEwmaAlpha] = useState(analysisSettings?.ewma_alpha ?? 0.15);
  const [markovSmooth, setMarkovSmooth] = useState(analysisSettings?.markov_smoothing ?? 1.0);
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);

  useEffect(() => {
    if (analysisSettings) {
      setDefaultWindow(analysisSettings.default_window);
      setMinAiRecords(analysisSettings.min_records_for_ai);
      setEwmaAlpha(analysisSettings.ewma_alpha);
      setMarkovSmooth(analysisSettings.markov_smoothing);
    }
  }, [analysisSettings]);

  useEffect(() => {
    if (mode === 'admin' && isAdmin) {
      void loadAdminData().catch((err) => {
        setUserMsg({
          type: 'err',
          text: extractFriendlyError(err, 'Failed to load admin users and logs'),
        });
      });
    }
  }, [mode, isAdmin, loadAdminData]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    const list = [...usersList].sort((a, b) => a.display_name.localeCompare(b.display_name));
    if (!q) return list;
    return list.filter(
      (u) =>
        u.display_name.toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        u.user_id.toLowerCase().includes(q) ||
        u.status.toLowerCase().includes(q)
    );
  }, [usersList, userSearch]);

  const handleToggleGuestMode = async (nextEnabled: boolean) => {
    setGuestToggleBusy(true);
    setGuestToggleMsg(null);
    try {
      await setGuestModeEnabled(nextEnabled);
      setGuestToggleMsg(
        nextEnabled
          ? 'Guest Mode is now ENABLED. Unauthenticated visitors can view charts and predictions.'
          : 'Guest Mode is now DISABLED. Visitors must sign in with an active Google account.'
      );
    } catch (err) {
      setGuestToggleMsg(extractFriendlyError(err, 'Failed to update Guest Mode setting'));
    } finally {
      setGuestToggleBusy(false);
    }
  };

  const handleUserUpdate = async (
    userId: string,
    nextRole: 'admin' | 'user',
    nextStatus: 'active' | 'suspended',
    actionLabel: string
  ) => {
    setUserBusyId(userId);
    setUserMsg(null);
    try {
      await updateUserRoleOrStatus(userId, nextRole, nextStatus);
      setUserMsg({ type: 'ok', text: `${actionLabel} completed.` });
    } catch (err) {
      setUserMsg({
        type: 'err',
        text: extractFriendlyError(err, 'Failed to update user access'),
      });
    } finally {
      setUserBusyId(null);
    }
  };

  const handleAddGame = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = newGameId
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '_');
    if (!cleanId || !newGameName.trim()) {
      setGameMsg('Game ID and Name are required.');
      return;
    }
    setGameBusy(true);
    setGameMsg(null);
    try {
      await createOrUpdateGame(
        {
          game_id: cleanId,
          name: newGameName.trim(),
          status: newGameStatus,
          rules_type: newGameRules,
          description: `${newGameName.trim()} market with isolated historical chart and analysis.`,
          settings: {
            days_per_week: 7,
            default_window: 'all',
            min_records_for_ai: 15,
            ewma_alpha: 0.15,
            markov_smoothing: 1.0,
          },
        },
        true
      );
      setGameMsg(`Created game "${newGameName.trim()}" (${cleanId}).`);
      setNewGameId('');
      setNewGameName('');
    } catch (err) {
      setGameMsg(extractFriendlyError(err, 'Failed to add game'));
    } finally {
      setGameBusy(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveAnalysisSettings({
        game_id: activeGameId,
        default_window: defaultWindow,
        min_records_for_ai: Number(minAiRecords),
        ewma_alpha: Number(ewmaAlpha),
        markov_smoothing: Number(markovSmooth),
      });
      setSettingsMsg(`Saved analysis settings for ${activeGame?.name || activeGameId}.`);
    } catch (err) {
      setSettingsMsg(extractFriendlyError(err, 'Failed to save settings'));
    }
  };

  if (mode === 'settings') {
    return (
      <div className="max-w-3xl space-y-6">
        <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Settings className="w-6 h-6 text-amber-600" />
            Analysis Settings · {activeGame?.name || activeGameId}
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Independent per-game statistical and AI model thresholds. Changes for {activeGame?.name} never affect other games.
          </p>
        </div>

        <form
          onSubmit={handleSaveSettings}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                Default Statistical Window
              </label>
              <select
                value={defaultWindow}
                onChange={(e) =>
                  setDefaultWindow(e.target.value as Exclude<AnalysisPeriod, 'custom'>)
                }
                disabled={!isAdmin}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="all">All-Time History</option>
                <option value="7">Last 7 Records</option>
                <option value="15">Last 15 Records</option>
                <option value="30">Last 30 Records</option>
                <option value="60">Last 60 Records</option>
                <option value="90">Last 90 Records</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                Minimum Records for Method 2 AI Engine
              </label>
              <input
                type="number"
                min={5}
                max={100}
                value={minAiRecords}
                disabled={!isAdmin}
                onChange={(e) => setMinAiRecords(Number(e.target.value))}
                className="w-full px-3 py-2 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                EWMA Decay Factor (α: 0.05 – 0.50)
              </label>
              <input
                type="number"
                step="0.01"
                min={0.05}
                max={0.5}
                value={ewmaAlpha}
                disabled={!isAdmin}
                onChange={(e) => setEwmaAlpha(Number(e.target.value))}
                className="w-full px-3 py-2 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                Markov Laplace Smoothing (0.1 – 5.0)
              </label>
              <input
                type="number"
                step="0.1"
                min={0.1}
                max={5}
                value={markovSmooth}
                disabled={!isAdmin}
                onChange={(e) => setMarkovSmooth(Number(e.target.value))}
                className="w-full px-3 py-2 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          {settingsMsg && <p className="text-emerald-600">{settingsMsg}</p>}
          {isAdmin ? (
            <button
              type="submit"
              className="px-5 py-2 font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white"
            >
              Save Settings
            </button>
          ) : (
            <p className="text-slate-500">Read-only view (Admin access required to edit settings).</p>
          )}
        </form>
      </div>
    );
  }

  // ADMIN VIEW (Guest Mode Access Control + Games Management + User View/Block + Audit Logs)
  if (!isAdmin) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500">
        Admin privileges are required to manage games, guest access, users, and audit logs.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <ShieldCheck className="w-6 h-6 text-amber-600" />
          Admin Control Center & Games Management
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Control Guest Mode access, view and block registered users, manage multi-game isolation, and inspect audit logs.
        </p>
      </div>

      {/* Guest Mode Access Control */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold flex items-center gap-2 text-slate-900 dark:text-slate-100">
              {guestModeEnabled ? (
                <Globe className="w-4 h-4 text-emerald-600" />
              ) : (
                <Lock className="w-4 h-4 text-rose-600" />
              )}
              Public Guest Mode Access
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              When enabled, unauthenticated guests can view Homepage predictions, Panel Charts, Panna, and Jodi databases without signing in. When disabled, login is required for everyone.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`text-xs font-mono font-semibold ${
                guestModeEnabled
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {guestModeEnabled ? 'ENABLED' : 'DISABLED'}
            </span>
            <button
              type="button"
              disabled={guestToggleBusy}
              onClick={() => void handleToggleGuestMode(!guestModeEnabled)}
              className={`px-4 py-2 text-xs font-semibold rounded-lg text-white disabled:opacity-50 whitespace-nowrap ${
                guestModeEnabled
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {guestToggleBusy
                ? 'Updating...'
                : guestModeEnabled
                  ? 'Disable Guest Mode'
                  : 'Enable Guest Mode'}
            </button>
          </div>
        </div>

        {guestToggleMsg && (
          <div className="text-xs text-slate-700 dark:text-slate-300 pt-2 border-t border-slate-100 dark:border-slate-800">
            {guestToggleMsg}
          </div>
        )}
      </div>

      {/* Games Management */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold flex items-center gap-2">
            <Gamepad2 className="w-4 h-4 text-amber-600" />
            Games Management (Isolated Storage Per Game)
          </h2>
          {games.length === 0 && (
            <button
              type="button"
              disabled={gameBusy}
              onClick={async () => {
                setGameBusy(true);
                setGameMsg(null);
                try {
                  await initializeDefaultGames();
                  setGameMsg('Initialized Kalyan (Active) & Milan (Inactive).');
                } catch (err) {
                  setGameMsg(extractFriendlyError(err, 'Failed to initialize games'));
                } finally {
                  setGameBusy(false);
                }
              }}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50"
            >
              Initialize Kalyan (Active) & Milan (Inactive)
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2.5 px-3">Game ID</th>
                <th className="py-2.5 px-3">Name</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Rules</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {games.map((g) => (
                <tr key={g.game_id}>
                  <td className="py-2.5 px-3 font-mono">{g.game_id}</td>
                  <td className="py-2.5 px-3 font-semibold">
                    {editingGameId === g.game_id ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editGameName}
                          onChange={(e) => setEditGameName(e.target.value)}
                          className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                        <button
                          type="button"
                          disabled={gameBusy}
                          onClick={async () => {
                            setGameBusy(true);
                            setGameMsg(null);
                            try {
                              await createOrUpdateGame(
                                {
                                  ...g,
                                  name: editGameName.trim() || g.name,
                                },
                                false
                              );
                              setEditingGameId(null);
                              setGameMsg(`Renamed game ${g.game_id}.`);
                            } catch (err) {
                              setGameMsg(extractFriendlyError(err, 'Failed to rename game'));
                            } finally {
                              setGameBusy(false);
                            }
                          }}
                          className="px-2 py-1 rounded bg-emerald-600 text-white"
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      g.name
                    )}
                  </td>
                  <td className="py-2.5 px-3">
                    <span
                      className={
                        g.status === 'active'
                          ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                          : 'text-slate-500'
                      }
                    >
                      {g.status === 'active' ? 'Active' : 'Inactive / Coming Soon'}
                    </span>
                  </td>
                  <td className="py-2.5 px-3">
                    {g.rules_type === 'kalyan_standard' ? 'Kalyan Standard' : 'Custom'}
                  </td>
                  <td className="py-2.5 px-3 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveGameId(g.game_id);
                        onNavigate('home');
                      }}
                      className="text-amber-600 hover:underline"
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingGameId(g.game_id);
                        setEditGameName(g.name);
                      }}
                      className="text-slate-600 dark:text-slate-300 hover:underline"
                    >
                      Rename
                    </button>
                    <button
                      type="button"
                      disabled={gameBusy}
                      onClick={async () => {
                        setGameBusy(true);
                        setGameMsg(null);
                        try {
                          await createOrUpdateGame(
                            {
                              ...g,
                              status: g.status === 'active' ? 'inactive' : 'active',
                            },
                            false
                          );
                          setGameMsg(
                            `${g.name} is now ${g.status === 'active' ? 'Inactive' : 'Active'}.`
                          );
                        } catch (err) {
                          setGameMsg(extractFriendlyError(err, 'Failed to update game status'));
                        } finally {
                          setGameBusy(false);
                        }
                      }}
                      className="text-sky-600 hover:underline disabled:opacity-50"
                    >
                      {g.status === 'active' ? 'Deactivate' : 'Activate'}
                    </button>
                    {g.game_id === activeGameId && (
                      <button
                        type="button"
                        onClick={() => exportResultsToCsv(results, g.name)}
                        className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:underline"
                      >
                        <Download className="w-3 h-3" /> Export
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Add Unlimited New Game Form */}
        <form
          onSubmit={handleAddGame}
          className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-end gap-3 text-xs"
        >
          <div>
            <label className="block text-slate-500 mb-1">Game ID (slug)</label>
            <input
              type="text"
              value={newGameId}
              onChange={(e) => setNewGameId(e.target.value)}
              placeholder="e.g. main_bazar"
              className="px-3 py-2 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Display Name</label>
            <input
              type="text"
              value={newGameName}
              onChange={(e) => setNewGameName(e.target.value)}
              placeholder="e.g. Main Bazar"
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Initial Status</label>
            <select
              value={newGameStatus}
              onChange={(e) => setNewGameStatus(e.target.value as GameStatus)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive / Coming Soon</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Rule System</label>
            <select
              value={newGameRules}
              onChange={(e) => setNewGameRules(e.target.value as GameRulesType)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="kalyan_standard">Kalyan Standard</option>
              <option value="custom">Custom / Pending Confirmation</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={gameBusy}
            className="px-4 py-2 font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50 flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Add Game
          </button>
          {gameMsg && <span className="text-slate-600 dark:text-slate-300">{gameMsg}</span>}
        </form>
      </div>

      {/* User Access Management (View & Block Users) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold flex items-center gap-2">
              <Users className="w-4 h-4 text-sky-600" />
              Users Management ({usersList.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              View registered user accounts, verify emails, and block or unblock access.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search name, email, UID..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
        </div>

        {userMsg && (
          <div
            className={`rounded-lg p-2.5 text-xs ${
              userMsg.type === 'ok'
                ? 'border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200'
                : 'border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200'
            }`}
          >
            {userMsg.text}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2 px-3">User</th>
                <th className="py-2 px-3">Email</th>
                <th className="py-2 px-3">UID</th>
                <th className="py-2 px-3">Role</th>
                <th className="py-2 px-3">Access Status</th>
                <th className="py-2 px-3 text-right">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    No matching user accounts found.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const isSelf = firebaseUser?.uid === u.user_id;
                  const isBlocked = u.status === 'suspended';
                  const isBusy = userBusyId === u.user_id;
                  return (
                    <tr key={u.user_id}>
                      <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-slate-100">
                        {u.display_name}
                        {isSelf && (
                          <span className="ml-1.5 text-[11px] text-amber-600 dark:text-amber-400">
                            (You)
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                        {u.email || '—'}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-500">{u.user_id}</td>
                      <td className="py-2.5 px-3 capitalize">{u.role}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            isBlocked
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {isBlocked ? (
                            <>
                              <Ban className="w-3 h-3" /> Blocked
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3 h-3" /> Active
                            </>
                          )}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right space-x-3 whitespace-nowrap">
                        <button
                          type="button"
                          disabled={isBusy || isSelf}
                          onClick={() =>
                            void handleUserUpdate(
                              u.user_id,
                              u.role === 'admin' ? 'user' : 'admin',
                              u.status,
                              `${u.role === 'admin' ? 'Demoted' : 'Promoted'} ${u.display_name}`
                            )
                          }
                          className="text-amber-600 hover:underline disabled:opacity-40 disabled:no-underline"
                        >
                          {u.role === 'admin' ? 'Set User' : 'Make Admin'}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy || isSelf}
                          onClick={() =>
                            void handleUserUpdate(
                              u.user_id,
                              u.role,
                              isBlocked ? 'active' : 'suspended',
                              `${isBlocked ? 'Unblocked' : 'Blocked'} ${u.display_name}`
                            )
                          }
                          className={`font-semibold hover:underline disabled:opacity-40 disabled:no-underline ${
                            isBlocked
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {isBusy ? 'Saving...' : isBlocked ? 'Unblock User' : 'Block User'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Logs */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <h2 className="text-base font-semibold">Recent Admin Audit Logs</h2>
        <div className="max-h-64 overflow-y-auto overflow-x-auto">
          <table className="w-full text-left text-xs font-mono tabular-nums">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-sans border-b border-slate-200 dark:border-slate-800 sticky top-0">
              <tr>
                <th className="py-2 px-3">Timestamp</th>
                <th className="py-2 px-3">Actor</th>
                <th className="py-2 px-3">Action</th>
                <th className="py-2 px-3">Game</th>
                <th className="py-2 px-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {auditLogs.map((log, i) => (
                <tr key={log.id || i}>
                  <td className="py-1.5 px-3 text-slate-500">
                    {new Date(log.timestamp).toLocaleString()}
                  </td>
                  <td className="py-1.5 px-3 font-sans">{log.actor_name}</td>
                  <td className="py-1.5 px-3">{log.action}</td>
                  <td className="py-1.5 px-3">{log.game_id || '—'}</td>
                  <td className="py-1.5 px-3 font-sans text-slate-600 dark:text-slate-400">
                    {log.details}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
