import React, { useEffect, useState } from 'react';
import {
  BarChart2,
  BookOpen,
  Cpu,
  Database,
  FileSpreadsheet,
  GitCompare,
  Home,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  Menu,
  Moon,
  PlusCircle,
  Settings,
  ShieldCheck,
  Sun,
  Table2,
  TrendingUp,
  X,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppProvider, useApp } from './context/AppContext';
import { HomeView } from './components/HomeView';
import { DashboardView } from './components/DashboardView';
import { ChartView } from './components/ChartView';
import { PredictionView } from './components/PredictionView';
import { AnalysisViews } from './components/AnalysisViews';
import { ReferenceDatabasesView } from './components/ReferenceDatabasesView';
import { ResultEntryAndImportView } from './components/ResultEntryAndImportView';
import { AdminAndSettingsView } from './components/AdminAndSettingsView';
import {
  ConnectionStatusBadge,
  OfflineIndicator,
  PWAInstallButton,
} from './components/PWAControls';

type NavTab =
  | 'home'
  | 'chart'
  | 'pannas'
  | 'jodis'
  | 'dashboard'
  | 'prediction'
  | 'method1'
  | 'method2'
  | 'comparison'
  | 'entry'
  | 'import'
  | 'settings'
  | 'admin';

function AppShell() {
  const {
    authReady,
    userProfile,
    isGuest,
    guestModeEnabled,
    isAdmin,
    isSuspended,
    authError,
    theme,
    toggleTheme,
    signInWithGoogle,
    signOut,
    games,
    activeGameId,
    activeGame,
    setActiveGameId,
    initializeDefaultGames,
  } = useApp();

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [initializingGames, setInitializingGames] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    adminOnly?: boolean;
  }> = [
    { id: 'home', label: 'Homepage', icon: Home },
    { id: 'chart', label: `${activeGame?.name || 'Kalyan'} Chart`, icon: Table2 },
    { id: 'pannas', label: 'Panna', icon: Database },
    { id: 'jodis', label: 'Jodi', icon: BookOpen },
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, adminOnly: true },
    { id: 'prediction', label: 'Prediction Workbench', icon: TrendingUp, adminOnly: true },
    { id: 'method1', label: 'Method 1 (Stats)', icon: BarChart2, adminOnly: true },
    { id: 'method2', label: 'Method 2 (AI)', icon: Cpu, adminOnly: true },
    { id: 'comparison', label: 'Method Comparison', icon: GitCompare, adminOnly: true },
    { id: 'entry', label: 'Result Entry', icon: PlusCircle, adminOnly: true },
    { id: 'import', label: 'Import / Export', icon: FileSpreadsheet, adminOnly: true },
    { id: 'settings', label: 'Settings', icon: Settings, adminOnly: true },
    { id: 'admin', label: 'Admin', icon: ShieldCheck, adminOnly: true },
  ];

  const visibleNav = navItems.filter((item) => !item.adminOnly || isAdmin);

  useEffect(() => {
    const allowed = navItems.some((item) => item.id === activeTab && (!item.adminOnly || isAdmin));
    if (!allowed) {
      setActiveTab('home');
    }
  }, [activeTab, isAdmin]);

  const handleNavClick = (id: string) => {
    const target = navItems.find((item) => item.id === id);
    if (!target || (target.adminOnly && !isAdmin)) {
      setActiveTab('home');
    } else {
      setActiveTab(target.id);
    }
    setMobileMenuOpen(false);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50 dark:bg-slate-950">
        <div className="text-sm text-slate-600 dark:text-slate-400">
          Initializing workspace...
        </div>
      </div>
    );
  }

  if (isSuspended) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50 dark:bg-slate-950 p-6">
        <div className="max-w-md w-full rounded-xl border border-rose-200 dark:border-rose-900 bg-white dark:bg-slate-900 p-6 text-center space-y-3">
          <h1 className="text-lg font-bold text-rose-700 dark:text-rose-400">
            Account Blocked
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Your account has been blocked by an administrator. Contact your workspace administrator to restore access.
          </p>
          <button
            type="button"
            onClick={() => void signOut()}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  if (isGuest && !guestModeEnabled) {
    return (
      <div className="min-h-screen bg-stone-50 dark:bg-slate-950 flex flex-col">
        <header className="h-14 px-4 lg:px-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-4">
          <span className="text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Kalyan AI Analyzer
          </span>
          <div className="flex items-center gap-2">
            <PWAInstallButton />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle light/dark mode"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>
        </header>
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 text-center space-y-4">
            <div className="w-10 h-10 mx-auto rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
              <Lock className="w-5 h-5 text-amber-600" />
            </div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Sign In Required
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Guest access has been disabled by the administrator. Sign in with your Google account to view game charts and predictions.
            </p>
            {authError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 dark:bg-rose-950/30 p-2.5 text-xs text-rose-700 dark:text-rose-300">
                {authError}
              </div>
            )}
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="w-full py-2.5 px-4 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white inline-flex items-center justify-center gap-2"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In with Google
            </button>
          </div>
        </div>
        <OfflineIndicator />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-slate-950 flex flex-col">
      {/* Compact Sticky Top Bar (<= 56px height) */}
      <header className="sticky top-0 z-30 h-14 px-4 lg:px-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <span className="text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
            Kalyan AI Analyzer
          </span>
        </div>

        {/* Instant Multi-Game Switcher + PWA + Theme + Account */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <ConnectionStatusBadge />
          <PWAInstallButton />

          {games.length > 0 && (
            <select
              value={activeGameId}
              onChange={(e) => setActiveGameId(e.target.value)}
              aria-label="Switch active game"
              className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-stone-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              {games.map((g) => (
                <option key={g.game_id} value={g.game_id}>
                  {g.name} ({g.status === 'active' ? 'Active' : 'Coming Soon'})
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle light/dark mode"
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>

          {isGuest ? (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
              title="Guest Mode (View Only) · Sign in for User or Admin access"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </button>
          ) : (
            <>
              <div className="hidden sm:flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 pl-2 border-l border-slate-200 dark:border-slate-800">
                <span className="max-w-[140px] truncate">{userProfile?.display_name}</span>
                <span className="text-slate-400">·</span>
                <span className="capitalize font-medium text-amber-600 dark:text-amber-400">
                  {isAdmin ? 'Admin' : 'Member'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => void signOut()}
                title="Sign Out"
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </header>

      <div className="flex-1 flex">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <nav className="space-y-1">
            {visibleNav.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-amber-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Mobile Slide-Over Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-40 flex">
            <div
              className="fixed inset-0 bg-black/40"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative z-50 w-64 max-w-[80vw] bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 p-4 overflow-y-auto">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200 dark:border-slate-800">
                <span className="text-sm font-bold">Navigation</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1 rounded-md text-slate-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <nav className="space-y-1">
                {visibleNav.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-medium rounded-lg transition-colors ${
                        active
                          ? 'bg-amber-600 text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>
        )}

        {/* Main Viewport */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-[1440px]">
          {authError && (
            <div className="mb-4 rounded-lg border border-rose-300 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-800 dark:text-rose-200">
              {authError}
            </div>
          )}
          {games.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center max-w-lg mx-auto my-8 space-y-4">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Initial Workspace Setup
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {isAdmin
                  ? 'Initialize Kalyan (Active, pre-loaded & trained with the 338-record uploaded chart) and Milan (Inactive / Coming Soon, isolated) in Firestore.'
                  : 'Waiting for an administrator to initialize the first game workspace. If you are the admin, sign in with Google below.'}
              </p>
              {initError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 dark:bg-rose-950/30 p-2.5 text-xs text-rose-700 dark:text-rose-300">
                  {initError}
                </div>
              )}
              {isAdmin ? (
                <button
                  type="button"
                  disabled={initializingGames}
                  onClick={async () => {
                    setInitializingGames(true);
                    setInitError(null);
                    try {
                      await initializeDefaultGames();
                    } catch (err) {
                      setInitError(err instanceof Error ? err.message : 'Initialization failed');
                    } finally {
                      setInitializingGames(false);
                    }
                  }}
                  className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50"
                >
                  {initializingGames
                    ? 'Initializing Games & Training 338 Records...'
                    : 'Initialize Kalyan (338 Records) & Milan'}
                </button>
              ) : isGuest ? (
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white inline-flex items-center gap-2"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Admin Sign In with Google
                </button>
              ) : null}
            </div>
          ) : (
            <>
              {activeTab === 'home' && <HomeView onNavigate={handleNavClick} />}
              {activeTab === 'chart' && <ChartView />}
              {activeTab === 'pannas' && <ReferenceDatabasesView mode="pannas" />}
              {activeTab === 'jodis' && <ReferenceDatabasesView mode="jodis" />}
              {isAdmin && activeTab === 'dashboard' && <DashboardView onNavigate={handleNavClick} />}
              {isAdmin && activeTab === 'prediction' && <PredictionView />}
              {isAdmin && activeTab === 'method1' && <AnalysisViews mode="method1" />}
              {isAdmin && activeTab === 'method2' && <AnalysisViews mode="method2" />}
              {isAdmin && activeTab === 'comparison' && <AnalysisViews mode="comparison" />}
              {isAdmin && activeTab === 'entry' && <ResultEntryAndImportView mode="entry" />}
              {isAdmin && activeTab === 'import' && <ResultEntryAndImportView mode="import" />}
              {isAdmin && activeTab === 'settings' && (
                <AdminAndSettingsView mode="settings" onNavigate={handleNavClick} />
              )}
              {isAdmin && activeTab === 'admin' && (
                <AdminAndSettingsView mode="admin" onNavigate={handleNavClick} />
              )}
            </>
          )}
        </main>
      </div>
      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
