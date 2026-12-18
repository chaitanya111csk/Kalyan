import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  AnalysisSettingsRecord,
  AuditLogRecord,
  GameRecord,
  GameResultRecord,
  PredictionSet,
  PredictionSnapshotSummary,
  ReferenceJodiEntry,
  ReferencePannaEntry,
  SavedPredictionRecord,
  UserProfileRecord,
  WorkbenchGameState,
} from '../types/kalyan';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  testConnection,
} from '../lib/firebase';
import {
  buildReferencePannaEntry,
  getDefaultReferenceJodis,
  getDefaultReferencePannas,
} from '../lib/references';
import { buildGameResultRecord } from '../lib/csvUtils';
import { KALYAN_CHART_SEED } from '../lib/kalyanChartSeed';
import {
  evaluatePredictionAgainstResult,
  generatePostOpenPrediction,
  generatePredictions,
} from '../lib/analysisEngine';
import { addDaysToIsoDate, computeWorkbenchAutoState, getLocalIsoDate } from '../lib/dateUtils';
import { formatAppError } from '../lib/errorUtils';

const BOOTSTRAP_ADMIN_EMAIL = 'chaitanya111csk@gmail.com';
const OFFLINE_CACHE_KEY = 'kalyan_offline_cache_v1';
const WORKBENCH_CACHE_KEY = 'kalyan_workbench_state_v1';

interface StoredWorkbenchBundle {
  states?: Record<string, WorkbenchGameState>;
  sigs?: Record<string, string>;
}

function readWorkbenchCache(): StoredWorkbenchBundle {
  try {
    const raw = localStorage.getItem(WORKBENCH_CACHE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as StoredWorkbenchBundle;
  } catch {
    return {};
  }
}

function writeWorkbenchCache(bundle: StoredWorkbenchBundle): void {
  try {
    localStorage.setItem(WORKBENCH_CACHE_KEY, JSON.stringify(bundle));
  } catch {
    // ignore storage errors
  }
}

interface OfflineCacheSnapshot {
  guestModeEnabled?: boolean;
  games?: GameRecord[];
  resultsByGame?: Record<string, GameResultRecord[]>;
  predictionsByGame?: Record<string, SavedPredictionRecord[]>;
  settingsByGame?: Record<string, AnalysisSettingsRecord>;
  customPannasList?: ReferencePannaEntry[];
  customJodisList?: ReferenceJodiEntry[];
  cachedAt?: string;
}

function readOfflineCache(): OfflineCacheSnapshot | null {
  try {
    const raw = localStorage.getItem(OFFLINE_CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as OfflineCacheSnapshot;
  } catch {
    return null;
  }
}

function writeOfflineCache(patch: Partial<OfflineCacheSnapshot>): void {
  try {
    const prev = readOfflineCache() || {};
    const next: OfflineCacheSnapshot = {
      ...prev,
      ...patch,
      resultsByGame: { ...(prev.resultsByGame || {}), ...(patch.resultsByGame || {}) },
      predictionsByGame: { ...(prev.predictionsByGame || {}), ...(patch.predictionsByGame || {}) },
      settingsByGame: { ...(prev.settingsByGame || {}), ...(patch.settingsByGame || {}) },
      cachedAt: new Date().toISOString(),
    };
    localStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota failures
  }
}

interface AppContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  userProfile: UserProfileRecord | null;
  isGuest: boolean;
  guestModeEnabled: boolean;
  isAdmin: boolean;
  isSuspended: boolean;
  authError: string | null;
  connectionOk: boolean;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  games: GameRecord[];
  activeGameId: string;
  activeGame: GameRecord | null;
  setActiveGameId: (gameId: string) => void;
  results: GameResultRecord[];
  loadingResults: boolean;
  lastUpdatedAt: string | null;
  predictionsHistory: SavedPredictionRecord[];
  analysisSettings: AnalysisSettingsRecord | null;
  referencePannas: ReferencePannaEntry[];
  referenceJodis: ReferenceJodiEntry[];
  customPannaMap: Map<string, ReferencePannaEntry>;
  customJodiMap: Map<string, ReferenceJodiEntry>;
  usersList: UserProfileRecord[];
  auditLogs: AuditLogRecord[];
  refreshGameData: (gameId?: string) => Promise<void>;
  initializeDefaultGames: () => Promise<void>;
  loadUploadedKalyanChart: () => Promise<number>;
  createOrUpdateGame: (game: Omit<GameRecord, 'created_at' | 'updated_at'>, isNew: boolean) => Promise<void>;
  saveResult: (record: GameResultRecord, isOverwrite?: boolean) => Promise<void>;
  saveBatchResults: (records: GameResultRecord[]) => Promise<number>;
  deleteResult: (resultId: string, gameId?: string) => Promise<void>;
  resetResultToPendingOpen: (record: GameResultRecord) => Promise<void>;
  resetGameResults: (gameId: string, mode: 'clear' | 'restore_kalyan_seed') => Promise<number>;
  savePredictionSnapshot: (
    predictionDate: string,
    prediction: PredictionSet
  ) => Promise<SavedPredictionRecord>;
  deletePrediction: (predictionId: string, gameId?: string) => Promise<void>;
  clearPredictionsHistory: (gameId?: string) => Promise<number>;
  workbenchState: WorkbenchGameState;
  updateWorkbenchState: (patch: Partial<WorkbenchGameState>, gameId?: string) => void;
  resetWorkbenchBlank: (gameId?: string) => Promise<void>;
  generateFreshPredictions: (overrides?: Partial<WorkbenchGameState>, gameId?: string) => Promise<void>;
  saveReferencePanna: (panna: string, number: number, group: 'main' | 'special') => Promise<void>;
  deleteReferencePanna: (panna: string) => Promise<void>;
  saveReferenceJodi: (entry: Omit<ReferenceJodiEntry, 'updated_at'>) => Promise<void>;
  saveAnalysisSettings: (settings: Omit<AnalysisSettingsRecord, 'updated_by' | 'updated_at'>) => Promise<void>;
  updateUserRoleOrStatus: (userId: string, role: 'admin' | 'user', status: 'active' | 'suspended') => Promise<void>;
  setGuestModeEnabled: (enabled: boolean) => Promise<void>;
  loadAdminData: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileRecord | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [connectionOk, setConnectionOk] = useState(true);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('kalyan_theme');
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('kalyan_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const [games, setGames] = useState<GameRecord[]>([]);
  const [activeGameId, setActiveGameIdState] = useState<string>('kalyan');
  const activeGameIdRef = useRef<string>('kalyan');
  useEffect(() => {
    activeGameIdRef.current = activeGameId;
  }, [activeGameId]);
  const [guestModeEnabled, setGuestModeEnabledState] = useState<boolean>(() => {
    const cached = readOfflineCache();
    return cached?.guestModeEnabled !== undefined ? Boolean(cached.guestModeEnabled) : true;
  });
  const [resultsByGame, setResultsByGame] = useState<Record<string, GameResultRecord[]>>({});
  const [predictionsByGame, setPredictionsByGame] = useState<Record<string, SavedPredictionRecord[]>>({});
  const [settingsByGame, setSettingsByGame] = useState<Record<string, AnalysisSettingsRecord>>({});
  const [loadingResults, setLoadingResults] = useState(false);
  const [customPannasList, setCustomPannasList] = useState<ReferencePannaEntry[]>([]);
  const [customJodisList, setCustomJodisList] = useState<ReferenceJodiEntry[]>([]);
  const [usersList, setUsersList] = useState<UserProfileRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);

  const [workbenchByGame, setWorkbenchByGame] = useState<Record<string, WorkbenchGameState>>(
    () => readWorkbenchCache().states || {}
  );
  const workbenchSyncSigRef = useRef<Record<string, string>>(readWorkbenchCache().sigs || {});
  const [calendarDay, setCalendarDay] = useState<string>(() => getLocalIsoDate());

  useEffect(() => {
    const checkRollover = () => {
      const today = getLocalIsoDate();
      setCalendarDay((prev) => (prev === today ? prev : today));
    };
    const timer = window.setInterval(checkRollover, 30_000);
    window.addEventListener('focus', checkRollover);
    document.addEventListener('visibilitychange', checkRollover);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', checkRollover);
      document.removeEventListener('visibilitychange', checkRollover);
    };
  }, []);

  useEffect(() => {
    testConnection().then((res) => setConnectionOk(res.ok));
  }, []);

  const logAudit = useCallback(
    async (action: string, recordId: string, gameId?: string, details?: string) => {
      if (!firebaseUser) return;
      const logRef = doc(collection(db, 'audit_logs'));
      try {
        await setDoc(logRef, {
          user_id: firebaseUser.uid,
          actor_name: firebaseUser.displayName || firebaseUser.email || firebaseUser.uid,
          action,
          game_id: gameId || '',
          record_id: recordId,
          details: (details || '').slice(0, 480),
          timestamp: new Date().toISOString(),
          server_ts: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Audit log write failed:', err);
      }
    },
    [firebaseUser]
  );

  // Merge canonical defaults with any Firestore overrides
  const { referencePannas, customPannaMap } = useMemo(() => {
    const map = new Map<string, ReferencePannaEntry>();
    for (const def of getDefaultReferencePannas()) {
      map.set(def.panna, def);
    }
    for (const custom of customPannasList) {
      map.set(custom.panna, custom);
    }
    return {
      referencePannas: Array.from(map.values()).sort((a, b) => a.panna.localeCompare(b.panna)),
      customPannaMap: map,
    };
  }, [customPannasList]);

  const { referenceJodis, customJodiMap } = useMemo(() => {
    const map = new Map<string, ReferenceJodiEntry>();
    for (const def of getDefaultReferenceJodis()) {
      map.set(def.jodi, def);
    }
    for (const custom of customJodisList) {
      map.set(custom.jodi, custom);
    }
    return {
      referenceJodis: Array.from(map.values()).sort((a, b) => a.jodi.localeCompare(b.jodi)),
      customJodiMap: map,
    };
  }, [customJodisList]);

  const loadReferenceOverrides = useCallback(async () => {
    try {
      const [pSnap, jSnap] = await Promise.all([
        getDocs(query(collection(db, 'reference_pannas'), limit(400))),
        getDocs(query(collection(db, 'reference_jodis'), limit(150))),
      ]);
      const pannas = pSnap.docs.map((d) => d.data() as ReferencePannaEntry);
      const jodis = jSnap.docs.map((d) => d.data() as ReferenceJodiEntry);
      setCustomPannasList(pannas);
      setCustomJodisList(jodis);
      writeOfflineCache({ customPannasList: pannas, customJodisList: jodis });
    } catch (err) {
      const cached = readOfflineCache();
      if (cached?.customPannasList) setCustomPannasList(cached.customPannasList);
      if (cached?.customJodisList) setCustomJodisList(cached.customJodisList);
      console.warn('Reference overrides load warning:', err);
    }
  }, []);

  const loadAccessConfig = useCallback(async (): Promise<boolean> => {
    try {
      const snap = await getDoc(doc(db, 'app_config', 'access'));
      const enabled = snap.exists()
        ? Boolean((snap.data() as { guest_mode_enabled?: boolean }).guest_mode_enabled)
        : true;
      setGuestModeEnabledState(enabled);
      writeOfflineCache({ guestModeEnabled: enabled });
      return enabled;
    } catch {
      const cached = readOfflineCache();
      const fallback =
        cached?.guestModeEnabled !== undefined ? Boolean(cached.guestModeEnabled) : true;
      setGuestModeEnabledState(fallback);
      return fallback;
    }
  }, []);

  const refreshGameData = useCallback(async (targetGameId?: string) => {
    const gid = targetGameId || activeGameIdRef.current;
    if (!gid) return;
    setLoadingResults(true);
    try {
      const resultsPath = `games/${gid}/results`;
      const predsPath = `games/${gid}/predictions`;
      const [resSnap, predSnap, setSnap] = await Promise.all([
        getDocs(query(collection(db, resultsPath), orderBy('date', 'desc'), limit(600))),
        getDocs(query(collection(db, predsPath), orderBy('created_at', 'desc'), limit(100))),
        getDoc(doc(db, 'analysis_settings', gid)),
      ]);

      const fetchedResults = resSnap.docs
        .map((d) => d.data() as GameResultRecord)
        .sort((a, b) => a.date.localeCompare(b.date));

      const fetchedPreds = predSnap.docs.map((d) => d.data() as SavedPredictionRecord);
      const fetchedSettings = setSnap.exists()
        ? (setSnap.data() as AnalysisSettingsRecord)
        : undefined;

      setResultsByGame((prev) => ({ ...prev, [gid]: fetchedResults }));
      setPredictionsByGame((prev) => ({ ...prev, [gid]: fetchedPreds }));
      if (fetchedSettings) {
        setSettingsByGame((prev) => ({
          ...prev,
          [gid]: fetchedSettings,
        }));
      }

      writeOfflineCache({
        resultsByGame: { [gid]: fetchedResults },
        predictionsByGame: { [gid]: fetchedPreds },
        ...(fetchedSettings ? { settingsByGame: { [gid]: fetchedSettings } } : {}),
      });
    } catch (err) {
      const cached = readOfflineCache();
      if (cached?.resultsByGame?.[gid]) {
        setResultsByGame((prev) => ({ ...prev, [gid]: cached.resultsByGame![gid] }));
        setPredictionsByGame((prev) => ({
          ...prev,
          [gid]: cached.predictionsByGame?.[gid] || [],
        }));
        if (cached.settingsByGame?.[gid]) {
          setSettingsByGame((prev) => ({ ...prev, [gid]: cached.settingsByGame![gid] }));
        }
        return;
      }
      handleFirestoreError(err, OperationType.LIST, `games/${gid}/results`);
    } finally {
      setLoadingResults(false);
    }
  }, []);

  const loadGamesList = useCallback(async () => {
    try {
      const snap = await getDocs(query(collection(db, 'games'), limit(50)));
      const list = snap.docs
        .map((d) => d.data() as GameRecord)
        .sort((a, b) => {
          if (a.game_id === 'kalyan') return -1;
          if (b.game_id === 'kalyan') return 1;
          if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
          return a.name.localeCompare(b.name);
        });
      setGames(list);
      writeOfflineCache({ games: list });
      return list;
    } catch (err) {
      const cached = readOfflineCache();
      if (cached?.games && cached.games.length > 0) {
        setGames(cached.games);
        return cached.games;
      }
      handleFirestoreError(err, OperationType.LIST, 'games');
    }
  }, []);

  // Auth listener + Guest public read + User profile bootstrap
  useEffect(() => {
    // Hydrate offline snapshot immediately for instant first paint even offline
    const cached = readOfflineCache();
    if (cached?.guestModeEnabled !== undefined) {
      setGuestModeEnabledState(Boolean(cached.guestModeEnabled));
    }
    if (cached?.games && cached.games.length > 0 && cached.guestModeEnabled !== false) {
      setGames(cached.games);
      if (cached.resultsByGame) setResultsByGame(cached.resultsByGame);
      if (cached.predictionsByGame) setPredictionsByGame(cached.predictionsByGame);
      if (cached.settingsByGame) setSettingsByGame(cached.settingsByGame);
      if (cached.customPannasList) setCustomPannasList(cached.customPannasList);
      if (cached.customJodisList) setCustomJodisList(cached.customJodisList);
    }

    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthError(null);

      const guestEnabled = await loadAccessConfig();

      if (!user) {
        setUserProfile(null);
        setIsAdmin(false);
        if (!guestEnabled) {
          // Guest Mode disabled by admin — keep workspace gated behind Sign In
          setAuthReady(true);
          return;
        }
        try {
          const loadedGames = await loadGamesList();
          await loadReferenceOverrides();
          const initialGid =
            loadedGames.find((g) => g.game_id === 'kalyan')?.game_id ||
            loadedGames[0]?.game_id ||
            '';
          if (initialGid) {
            setActiveGameIdState(initialGid);
            await refreshGameData(initialGid);
          }
        } catch (err) {
          console.warn('Guest initial load warning:', err);
        } finally {
          setAuthReady(true);
        }
        return;
      }

      try {
        const userRef = doc(db, 'users', user.uid);
        const adminRef = doc(db, 'admins', user.uid);
        const [userSnap, adminSnap] = await Promise.all([getDoc(userRef), getDoc(adminRef)]);

        const isBootstrapAdmin =
          user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL && user.emailVerified;

        let profile: UserProfileRecord;
        const now = new Date().toISOString();

        if (!userSnap.exists()) {
          profile = {
            user_id: user.uid,
            display_name: user.displayName || user.email?.split('@')[0] || 'User',
            role: isBootstrapAdmin ? 'admin' : 'user',
            status: 'active',
            created_at: now,
            updated_at: now,
          };
          await setDoc(userRef, {
            ...profile,
            created_ts: serverTimestamp(),
            updated_ts: serverTimestamp(),
          });
          await setDoc(doc(db, 'users', user.uid, 'private', 'info'), {
            email: user.email || '',
            updated_at: now,
            updated_ts: serverTimestamp(),
          });
        } else {
          profile = userSnap.data() as UserProfileRecord;
        }

        if (isBootstrapAdmin && !adminSnap.exists()) {
          await setDoc(adminRef, {
            user_id: user.uid,
            granted_by: 'system_bootstrap',
            created_at: now,
            created_ts: serverTimestamp(),
          });
        }

        const adminFlag = isBootstrapAdmin || adminSnap.exists() || profile.role === 'admin';
        setUserProfile(profile);
        setIsAdmin(adminFlag);

        if (profile.status !== 'suspended') {
          const loadedGames = await loadGamesList();
          await loadReferenceOverrides();
          const initialGid =
            loadedGames.find((g) => g.game_id === 'kalyan')?.game_id ||
            loadedGames[0]?.game_id ||
            '';
          if (initialGid) {
            setActiveGameIdState(initialGid);
            await refreshGameData(initialGid);
          }
        }
      } catch (err) {
        let msg = err instanceof Error ? err.message : String(err);
        try {
          const parsed = JSON.parse(msg) as { error?: string };
          if (parsed.error) msg = parsed.error;
        } catch {
          // non-JSON
        }
        setAuthError(msg);
      } finally {
        setAuthReady(true);
      }
    });

    return unsub;
  }, [loadAccessConfig, loadGamesList, loadReferenceOverrides, refreshGameData]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      setAuthError(formatAppError(err, 'Sign-in failed'));
    }
  }, []);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
  }, []);

  const setActiveGameId = useCallback(
    (gid: string) => {
      setActiveGameIdState(gid);
      if (!resultsByGame[gid]) {
        void refreshGameData(gid).catch((err) => {
          setAuthError(formatAppError(err, `Failed to load data for ${gid}`));
        });
      }
    },
    [refreshGameData, resultsByGame]
  );

  // Evaluate pending predictions automatically ONLY when a complete result (with close & jodi) is saved
  const autoEvaluatePendingPredictions = useCallback(
    async (savedResult: GameResultRecord) => {
      if (
        savedResult.result_stage === 'open_declared' ||
        savedResult.close_number === null ||
        !/^\d{2}$/.test(savedResult.jodi)
      ) {
        return;
      }
      const predsPath = `games/${savedResult.game_id}/predictions`;
      try {
        const snap = await getDocs(query(collection(db, predsPath), limit(100)));
        const batch = writeBatch(db);
        let modified = 0;

        for (const d of snap.docs) {
          const pred = d.data() as SavedPredictionRecord;
          if (pred.status === 'pending' && savedResult.date >= pred.prediction_date) {
            const perf = evaluatePredictionAgainstResult(
              pred.predicted_jodis,
              pred.predicted_opens,
              pred.predicted_closes,
              savedResult
            );
            batch.update(d.ref, {
              status: 'evaluated',
              actual_result_date: savedResult.date,
              actual_jodi: savedResult.jodi,
              actual_open: savedResult.open_number,
              actual_close: savedResult.close_number,
              performance: perf,
              evaluated_ts: serverTimestamp(),
            });
            modified++;
          }
        }

        if (modified > 0) {
          await batch.commit();
        }
      } catch (err) {
        console.warn('Auto-evaluate predictions warning:', err);
      }
    },
    []
  );

  const saveBatchResults = useCallback(
    async (records: GameResultRecord[]): Promise<number> => {
      if (!firebaseUser || !isAdmin) throw new Error('Admin privileges required');
      if (records.length === 0) return 0;
      const gid = records[0].game_id;
      let savedCount = 0;

      try {
        // Firestore batch limit is 500 ops; chunk by 400
        for (let i = 0; i < records.length; i += 400) {
          const chunk = records.slice(i, i + 400);
          const batch = writeBatch(db);
          for (const rec of chunk) {
            const ref = doc(db, `games/${rec.game_id}/results/${rec.result_id}`);
            batch.set(ref, {
              ...rec,
              created_ts: serverTimestamp(),
              updated_ts: serverTimestamp(),
            });
            savedCount++;
          }
          await batch.commit();
        }
        const latestRec = [...records].sort((a, b) => b.date.localeCompare(a.date))[0];
        if (latestRec) {
          await autoEvaluatePendingPredictions(latestRec);
        }
        await logAudit('BATCH_IMPORT_RESULTS', `batch_${savedCount}`, gid, `Imported ${savedCount} records`);
        await refreshGameData(gid);
        return savedCount;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `games/${gid}/results`);
      }
    },
    [autoEvaluatePendingPredictions, firebaseUser, isAdmin, logAudit, refreshGameData]
  );

  const loadUploadedKalyanChart = useCallback(async (): Promise<number> => {
    if (!firebaseUser || !isAdmin) throw new Error('Admin privileges required');
    const seedRecords: GameResultRecord[] = KALYAN_CHART_SEED.map((row) =>
      buildGameResultRecord({
        gameId: 'kalyan',
        date: row.date,
        openPanna: row.open_panna,
        closePanna: row.close_panna,
        source: 'ocr',
        createdBy: firebaseUser.uid,
        customJodis: customJodiMap,
        customPannas: customPannaMap,
      })
    );
    const savedCount = await saveBatchResults(seedRecords);
    setActiveGameIdState('kalyan');
    return savedCount;
  }, [customJodiMap, customPannaMap, firebaseUser, isAdmin, saveBatchResults]);

  const initializeDefaultGames = useCallback(async () => {
    if (!firebaseUser || !isAdmin) return;
    const now = new Date().toISOString();
    const kalyanDoc: GameRecord = {
      game_id: 'kalyan',
      name: 'Kalyan',
      status: 'active',
      rules_type: 'kalyan_standard',
      description: 'Primary Kalyan panel chart with 3-digit Open/Close Panna and 00-99 Jodi rules.',
      settings: {
        days_per_week: 7,
        default_window: 'all',
        min_records_for_ai: 15,
        ewma_alpha: 0.15,
        markov_smoothing: 1.0,
      },
      created_at: now,
      updated_at: now,
    };
    const milanDoc: GameRecord = {
      game_id: 'milan',
      name: 'Milan',
      status: 'inactive',
      rules_type: 'custom',
      description: 'Milan market slot (Inactive / Coming Soon). Isolated data & rules.',
      settings: {
        days_per_week: 7,
        default_window: 'all',
        min_records_for_ai: 15,
        ewma_alpha: 0.15,
        markov_smoothing: 1.0,
      },
      created_at: now,
      updated_at: now,
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'games', 'kalyan'), {
        ...kalyanDoc,
        created_ts: serverTimestamp(),
        updated_ts: serverTimestamp(),
      });
      batch.set(doc(db, 'games', 'milan'), {
        ...milanDoc,
        created_ts: serverTimestamp(),
        updated_ts: serverTimestamp(),
      });
      batch.set(doc(db, 'analysis_settings', 'kalyan'), {
        game_id: 'kalyan',
        default_window: 'all',
        min_records_for_ai: 15,
        ewma_alpha: 0.15,
        markov_smoothing: 1.0,
        updated_by: firebaseUser.uid,
        updated_at: now,
        updated_ts: serverTimestamp(),
      });
      batch.set(doc(db, 'analysis_settings', 'milan'), {
        game_id: 'milan',
        default_window: 'all',
        min_records_for_ai: 15,
        ewma_alpha: 0.15,
        markov_smoothing: 1.0,
        updated_by: firebaseUser.uid,
        updated_at: now,
        updated_ts: serverTimestamp(),
      });
      await batch.commit();
      await logAudit('INITIALIZE_GAMES', 'kalyan_milan', 'kalyan', 'Created initial Kalyan & Milan game configs');

      // Populate Kalyan with the verified uploaded 338-record chart if empty (Milan stays empty & isolated)
      const existingKalyanResults = await getDocs(
        query(collection(db, 'games/kalyan/results'), limit(1))
      );
      if (existingKalyanResults.empty) {
        await loadUploadedKalyanChart();
      }

      await loadGamesList();
      setActiveGameIdState('kalyan');
      await refreshGameData('kalyan');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'games');
    }
  }, [firebaseUser, isAdmin, loadGamesList, loadUploadedKalyanChart, logAudit, refreshGameData]);

  const createOrUpdateGame = useCallback(
    async (game: Omit<GameRecord, 'created_at' | 'updated_at'>, isNew: boolean) => {
      if (!firebaseUser || !isAdmin) throw new Error('Admin privileges required');
      const now = new Date().toISOString();
      const ref = doc(db, 'games', game.game_id);
      try {
        if (isNew) {
          const existing = await getDoc(ref);
          if (existing.exists()) {
            throw new Error(`Game ID "${game.game_id}" already exists.`);
          }
          await setDoc(ref, {
            ...game,
            created_at: now,
            updated_at: now,
            created_ts: serverTimestamp(),
            updated_ts: serverTimestamp(),
          });
          await setDoc(doc(db, 'analysis_settings', game.game_id), {
            game_id: game.game_id,
            default_window: game.settings.default_window || 'all',
            min_records_for_ai: game.settings.min_records_for_ai || 15,
            ewma_alpha: game.settings.ewma_alpha || 0.15,
            markov_smoothing: game.settings.markov_smoothing || 1.0,
            updated_by: firebaseUser.uid,
            updated_at: now,
            updated_ts: serverTimestamp(),
          });
          await logAudit('CREATE_GAME', game.game_id, game.game_id, `Created game ${game.name}`);
        } else {
          await updateDoc(ref, {
            name: game.name,
            status: game.status,
            rules_type: game.rules_type,
            description: game.description || '',
            settings: game.settings,
            updated_at: now,
            updated_ts: serverTimestamp(),
          });
          await logAudit('UPDATE_GAME', game.game_id, game.game_id, `Updated ${game.name} (${game.status})`);
        }
        await loadGamesList();
      } catch (err) {
        handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `games/${game.game_id}`);
      }
    },
    [firebaseUser, isAdmin, loadGamesList, logAudit]
  );

  const saveResult = useCallback(
    async (record: GameResultRecord, isOverwrite = false) => {
      if (!firebaseUser || !isAdmin) throw new Error('Admin privileges required');
      const path = `games/${record.game_id}/results/${record.result_id}`;
      try {
        const ref = doc(db, path);
        if (!isOverwrite) {
          const existing = await getDoc(ref);
          if (existing.exists()) {
            throw new Error(`A result already exists for date ${record.date}. Enable edit mode to update it.`);
          }
        }
        await setDoc(ref, {
          ...record,
          created_ts: serverTimestamp(),
          updated_ts: serverTimestamp(),
        });
        await autoEvaluatePendingPredictions(record);
        await logAudit(
          isOverwrite ? 'UPDATE_RESULT' : 'CREATE_RESULT',
          record.result_id,
          record.game_id,
          `${record.date}: ${record.open_panna}-${record.jodi}-${record.close_panna}`
        );
        await refreshGameData(record.game_id);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [autoEvaluatePendingPredictions, firebaseUser, isAdmin, logAudit, refreshGameData]
  );

  const deleteResult = useCallback(
    async (resultId: string, targetGameId?: string) => {
      if (!firebaseUser || !isAdmin) throw new Error('Admin privileges required');
      const gid = targetGameId || activeGameId;
      const path = `games/${gid}/results/${resultId}`;
      try {
        await deleteDoc(doc(db, path));
        await logAudit('DELETE_RESULT', resultId, gid, `Deleted result ${resultId}`);
        await refreshGameData(gid);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [activeGameId, firebaseUser, isAdmin, logAudit, refreshGameData]
  );

  const resetResultToPendingOpen = useCallback(
    async (record: GameResultRecord) => {
      if (!firebaseUser || !isAdmin) throw new Error('Admin privileges required');
      const updated = buildGameResultRecord({
        gameId: record.game_id,
        date: record.date,
        openPanna: record.open_panna,
        closePanna: '',
        resultStage: 'open_declared',
        source: record.source,
        createdBy: firebaseUser.uid,
        customJodis: customJodiMap,
        customPannas: customPannaMap,
        existingCreatedAt: record.created_at,
      });
      const path = `games/${record.game_id}/results/${record.result_id}`;
      try {
        await setDoc(doc(db, path), {
          ...updated,
          created_ts: serverTimestamp(),
          updated_ts: serverTimestamp(),
        });
        await logAudit(
          'RESET_RESULT_CLOSE',
          record.result_id,
          record.game_id,
          `Reset Close Panna for ${record.date} back to Pending Open (${record.open_panna})`
        );
        await refreshGameData(record.game_id);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [customJodiMap, customPannaMap, firebaseUser, isAdmin, logAudit, refreshGameData]
  );

  const resetGameResults = useCallback(
    async (gameId: string, mode: 'clear' | 'restore_kalyan_seed'): Promise<number> => {
      if (!firebaseUser || !isAdmin) throw new Error('Admin privileges required');
      const resultsPath = `games/${gameId}/results`;
      try {
        const snap = await getDocs(collection(db, resultsPath));
        for (let i = 0; i < snap.docs.length; i += 400) {
          const chunk = snap.docs.slice(i, i + 400);
          const batch = writeBatch(db);
          chunk.forEach((d) => batch.delete(d.ref));
          await batch.commit();
        }

        if (mode === 'restore_kalyan_seed' && gameId === 'kalyan') {
          const count = await loadUploadedKalyanChart();
          await logAudit(
            'RESET_RESTORE_KALYAN_SEED',
            'kalyan',
            'kalyan',
            `Reset Kalyan chart and restored ${count} verified records`
          );
          return count;
        }

        setResultsByGame((prev) => ({ ...prev, [gameId]: [] }));
        writeOfflineCache({ resultsByGame: { [gameId]: [] } });
        await logAudit(
          'RESET_CLEAR_RESULTS',
          gameId,
          gameId,
          `Cleared ${snap.docs.length} chart results for ${gameId}`
        );
        await refreshGameData(gameId);
        return snap.docs.length;
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, resultsPath);
      }
    },
    [firebaseUser, isAdmin, loadUploadedKalyanChart, logAudit, refreshGameData]
  );

  const savePredictionSnapshot = useCallback(
    async (predictionDate: string, prediction: PredictionSet): Promise<SavedPredictionRecord> => {
      if (!firebaseUser || !isAdmin) {
        throw new Error('Only administrators can save official prediction snapshots.');
      }
      const id = `${predictionDate}_${prediction.method}_${prediction.predictionStage || 'main'}_${Date.now()}`;
      // Store compact prediction summary without saving bulky historical breakdown details
      const compactJodis = prediction.jodis.slice(0, 8).map((j) => ({
        jodi: j.jodi,
        family: j.family,
        historicalCount: 0,
        recentCount: 0,
        lastOccurrence: null,
        recordsSinceLast: null,
        analyticalScore: j.analyticalScore,
        modelAgreement: j.modelAgreement,
        uncertaintyLabel: '',
        reasons: [],
      }));
      const compactOpens = prediction.opens.slice(0, 2).map((o) => ({
        digit: o.digit,
        relatedPannas: o.relatedPannas.slice(0, 2).map((p) => ({
          panna: p.panna,
          category: p.category,
          historicalCount: 0,
        })),
        pannaCategoriesCount: { Single: 0, Double: 0, Triple: 0 },
        historicalCount: 0,
        recentCount: 0,
        lastOccurrence: null,
        analyticalScore: o.analyticalScore,
        signals: [],
        uncertaintyLabel: '',
      }));
      const compactCloses = prediction.closes.slice(0, 2).map((c) => ({
        digit: c.digit,
        relatedPannas: c.relatedPannas.slice(0, 2).map((p) => ({
          panna: p.panna,
          category: p.category,
          historicalCount: 0,
        })),
        pannaCategoriesCount: { Single: 0, Double: 0, Triple: 0 },
        historicalCount: 0,
        recentCount: 0,
        lastOccurrence: null,
        analyticalScore: c.analyticalScore,
        signals: [],
        uncertaintyLabel: '',
      }));

      const record: SavedPredictionRecord = {
        prediction_id: id,
        game_id: activeGameId,
        prediction_date: predictionDate,
        method: prediction.method,
        prediction_stage: prediction.predictionStage || 'main',
        declared_open_number: prediction.declaredOpenNumber ?? null,
        declared_open_panna: prediction.declaredOpenPanna || '',
        analysis_period: prediction.analysisPeriod,
        last_record_date: '',
        records_used: prediction.recordsUsed,
        predicted_jodis: compactJodis,
        predicted_opens: compactOpens,
        predicted_closes: compactCloses,
        status: 'pending',
        created_by: firebaseUser.uid,
        created_at: new Date().toISOString(),
      };
      const path = `games/${activeGameId}/predictions/${id}`;
      try {
        await setDoc(doc(db, path), {
          ...record,
          created_ts: serverTimestamp(),
        });
        await refreshGameData(activeGameId);
        return record;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [activeGameId, firebaseUser, isAdmin, refreshGameData]
  );

  const deletePrediction = useCallback(
    async (predictionId: string, targetGameId?: string) => {
      if (!firebaseUser || !isAdmin) {
        throw new Error('Only administrators can delete prediction history.');
      }
      const gid = targetGameId || activeGameIdRef.current;
      const path = `games/${gid}/predictions/${predictionId}`;
      try {
        await deleteDoc(doc(db, path));
        setPredictionsByGame((prev) => {
          const nextList = (prev[gid] || []).filter((p) => p.prediction_id !== predictionId);
          writeOfflineCache({ predictionsByGame: { [gid]: nextList } });
          return { ...prev, [gid]: nextList };
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [firebaseUser, isAdmin]
  );

  const clearPredictionsHistory = useCallback(
    async (targetGameId?: string): Promise<number> => {
      if (!firebaseUser || !isAdmin) {
        throw new Error('Only administrators can clear prediction history.');
      }
      const gid = targetGameId || activeGameIdRef.current;
      const predsPath = `games/${gid}/predictions`;
      try {
        const snap = await getDocs(collection(db, predsPath));
        for (let i = 0; i < snap.docs.length; i += 400) {
          const chunk = snap.docs.slice(i, i + 400);
          const batch = writeBatch(db);
          chunk.forEach((d) => batch.delete(d.ref));
          await batch.commit();
        }
        setPredictionsByGame((prev) => ({ ...prev, [gid]: [] }));
        writeOfflineCache({ predictionsByGame: { [gid]: [] } });
        return snap.docs.length;
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, predsPath);
      }
    },
    [firebaseUser, isAdmin]
  );

  const saveReferencePanna = useCallback(
    async (panna: string, number: number, group: 'main' | 'special') => {
      if (!firebaseUser || !isAdmin) throw new Error('Admin privileges required');
      const entry = buildReferencePannaEntry(panna, number, group);
      const path = `reference_pannas/${panna}`;
      try {
        await setDoc(doc(db, path), { ...entry, updated_ts: serverTimestamp() });
        await logAudit('SAVE_REF_PANNA', panna, '', `Mapped ${panna} -> ${number}`);
        await loadReferenceOverrides();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [firebaseUser, isAdmin, loadReferenceOverrides, logAudit]
  );

  const deleteReferencePanna = useCallback(
    async (panna: string) => {
      if (!firebaseUser || !isAdmin) throw new Error('Admin privileges required');
      const path = `reference_pannas/${panna}`;
      try {
        await deleteDoc(doc(db, path));
        await logAudit('DELETE_REF_PANNA', panna, '', `Removed custom override for ${panna}`);
        await loadReferenceOverrides();
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [firebaseUser, isAdmin, loadReferenceOverrides, logAudit]
  );

  const saveReferenceJodi = useCallback(
    async (entry: Omit<ReferenceJodiEntry, 'updated_at'>) => {
      if (!firebaseUser || !isAdmin) throw new Error('Admin privileges required');
      const path = `reference_jodis/${entry.jodi}`;
      try {
        await setDoc(doc(db, path), {
          ...entry,
          updated_at: new Date().toISOString(),
          updated_ts: serverTimestamp(),
        });
        await logAudit('SAVE_REF_JODI', entry.jodi, '', `Updated Jodi ${entry.jodi} -> ${entry.family}`);
        await loadReferenceOverrides();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [firebaseUser, isAdmin, loadReferenceOverrides, logAudit]
  );

  const saveAnalysisSettings = useCallback(
    async (settings: Omit<AnalysisSettingsRecord, 'updated_by' | 'updated_at'>) => {
      if (!firebaseUser || !isAdmin) throw new Error('Admin privileges required');
      const path = `analysis_settings/${settings.game_id}`;
      try {
        await setDoc(doc(db, path), {
          ...settings,
          updated_by: firebaseUser.uid,
          updated_at: new Date().toISOString(),
          updated_ts: serverTimestamp(),
        });
        await logAudit('UPDATE_SETTINGS', settings.game_id, settings.game_id, 'Updated analysis parameters');
        await refreshGameData(settings.game_id);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [firebaseUser, isAdmin, logAudit, refreshGameData]
  );

  const loadAdminData = useCallback(async () => {
    if (!firebaseUser || !isAdmin) return;
    try {
      const [uSnap, aSnap] = await Promise.all([
        getDocs(query(collection(db, 'users'), limit(100))),
        getDocs(query(collection(db, 'audit_logs'), orderBy('timestamp', 'desc'), limit(100))),
      ]);
      const baseUsers = uSnap.docs.map((d) => d.data() as UserProfileRecord);
      const emailResults = await Promise.allSettled(
        baseUsers.map((u) => getDoc(doc(db, 'users', u.user_id, 'private', 'info')))
      );
      const enrichedUsers = baseUsers.map((u, idx) => {
        const res = emailResults[idx];
        if (res?.status === 'fulfilled' && res.value.exists()) {
          const email = (res.value.data() as { email?: string }).email;
          return { ...u, email };
        }
        return u;
      });
      setUsersList(enrichedUsers);
      setAuditLogs(aSnap.docs.map((d) => ({ id: d.id, ...(d.data() as AuditLogRecord) })));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'users');
    }
  }, [firebaseUser, isAdmin]);

  const setGuestModeEnabled = useCallback(
    async (enabled: boolean) => {
      if (!firebaseUser || !isAdmin) throw new Error('Admin privileges required');
      const path = 'app_config/access';
      try {
        await setDoc(doc(db, path), {
          guest_mode_enabled: enabled,
          updated_by: firebaseUser.uid,
          updated_at: new Date().toISOString(),
          updated_ts: serverTimestamp(),
        });
        setGuestModeEnabledState(enabled);
        writeOfflineCache({ guestModeEnabled: enabled });
        await logAudit(
          'UPDATE_GUEST_MODE',
          'access',
          '',
          `Guest Mode ${enabled ? 'enabled' : 'disabled'}`
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [firebaseUser, isAdmin, logAudit]
  );

  const updateUserRoleOrStatus = useCallback(
    async (userId: string, role: 'admin' | 'user', status: 'active' | 'suspended') => {
      if (!firebaseUser || !isAdmin) throw new Error('Admin privileges required');
      try {
        await updateDoc(doc(db, 'users', userId), {
          role,
          status,
          updated_at: new Date().toISOString(),
          updated_ts: serverTimestamp(),
        });
        const adminDocRef = doc(db, 'admins', userId);
        if (role === 'admin') {
          await setDoc(adminDocRef, {
            user_id: userId,
            granted_by: firebaseUser.uid,
            created_at: new Date().toISOString(),
            created_ts: serverTimestamp(),
          });
        } else {
          await deleteDoc(adminDocRef);
        }
        await logAudit('UPDATE_USER_ACCESS', userId, '', `role=${role}, status=${status}`);
        await loadAdminData();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
      }
    },
    [firebaseUser, isAdmin, loadAdminData, logAudit]
  );

  const activeGame = useMemo(
    () => games.find((g) => g.game_id === activeGameId) || null,
    [games, activeGameId]
  );

  const results = resultsByGame[activeGameId] || [];
  const predictionsHistory = predictionsByGame[activeGameId] || [];
  const analysisSettings = settingsByGame[activeGameId] || null;
  const lastUpdatedAt = useMemo(() => {
    if (results.length === 0) return null;
    return results.reduce((latest, r) => (r.updated_at > latest ? r.updated_at : latest), '');
  }, [results]);

  const buildSummarySnapshotForState = useCallback(
    (
      gid: string,
      state: Pick<
        WorkbenchGameState,
        'stage' | 'declaredOpenDigit' | 'declaredOpenPanna' | 'methodTab' | 'period' | 'targetDate' | 'generatedAt'
      >,
      overrideResults?: GameResultRecord[]
    ): PredictionSnapshotSummary | null => {
      const gameResults = overrideResults || resultsByGame[gid] || [];
      const gameSettings = settingsByGame[gid];
      const pred =
        state.stage === 'post_open'
          ? generatePostOpenPrediction(
              gameResults,
              state.declaredOpenDigit,
              state.methodTab,
              state.period,
              gameSettings,
              customJodiMap,
              customPannaMap,
              state.declaredOpenPanna,
              state.targetDate
            )
          : generatePredictions(
              gameResults,
              state.methodTab,
              state.period,
              gameSettings,
              customJodiMap,
              customPannaMap,
              state.targetDate
            );
      if (!pred.sufficientData) return null;
      return {
        targetDate: state.targetDate,
        lastRecordDate: pred.lastRecordDate,
        recordsUsed: pred.recordsUsed,
        method: pred.method,
        stage: state.stage,
        declaredOpenDigit: state.declaredOpenDigit,
        opens: pred.opens.map((o) => o.digit),
        closes: pred.closes.map((c) => c.digit),
        jodis: pred.jodis.map((j) => j.jodi),
        generatedAt: state.generatedAt || pred.generatedAt,
      };
    },
    [customJodiMap, customPannaMap, resultsByGame, settingsByGame]
  );

  // Synchronize Workbench & Homepage reset/generation state whenever a new result arrives or local day rolls over
  useEffect(() => {
    if (!authReady || loadingResults) return;
    const gid = activeGameId;
    if (!gid) return;
    const gameResults = resultsByGame[gid] || [];
    const auto = computeWorkbenchAutoState(gameResults, new Date(`${calendarDay}T12:00:00`));
    if (workbenchSyncSigRef.current[gid] !== auto.syncSignature) {
      workbenchSyncSigRef.current[gid] = auto.syncSignature;
      setWorkbenchByGame((prev) => {
        const prevState = prev[gid];
        const prevSnapshot =
          prevState && !prevState.isBlank
            ? buildSummarySnapshotForState(gid, prevState, gameResults)
            : prevState?.previousPrediction || null;
        const nextState: WorkbenchGameState = {
          isBlank: false,
          stage: auto.stage,
          declaredOpenDigit: auto.declaredOpenDigit,
          declaredOpenPanna: auto.declaredOpenPanna,
          period: prevState?.period || 'all',
          methodTab: prevState?.methodTab || 'combined',
          targetDate: auto.targetDate,
          refreshSeed: (prevState?.refreshSeed || 0) + 1,
          generatedAt: new Date().toISOString(),
          previousPrediction: prevSnapshot,
          showStatusDialog: false,
        };
        const nextMap = { ...prev, [gid]: nextState };
        writeWorkbenchCache({ states: nextMap, sigs: workbenchSyncSigRef.current });
        return nextMap;
      });
    }
  }, [authReady, loadingResults, activeGameId, resultsByGame, calendarDay, buildSummarySnapshotForState]);

  const workbenchState: WorkbenchGameState = useMemo(() => {
    const existing = workbenchByGame[activeGameId];
    if (existing) return existing;
    const auto = computeWorkbenchAutoState(results, new Date(`${calendarDay}T12:00:00`));
    return {
      isBlank: false,
      stage: auto.stage,
      declaredOpenDigit: auto.declaredOpenDigit,
      declaredOpenPanna: auto.declaredOpenPanna,
      period: 'all',
      methodTab: 'combined',
      targetDate: auto.targetDate,
      refreshSeed: 0,
      generatedAt: new Date().toISOString(),
      previousPrediction: null,
      showStatusDialog: false,
    };
  }, [workbenchByGame, activeGameId, results, calendarDay]);

  const updateWorkbenchState = useCallback(
    (patch: Partial<WorkbenchGameState>, targetGid?: string) => {
      const gid = targetGid || activeGameIdRef.current;
      const gameResults = resultsByGame[gid] || [];
      const auto = computeWorkbenchAutoState(gameResults, new Date());
      setWorkbenchByGame((prev) => {
        const base: WorkbenchGameState = prev[gid] || {
          isBlank: false,
          stage: auto.stage,
          declaredOpenDigit: auto.declaredOpenDigit,
          declaredOpenPanna: auto.declaredOpenPanna,
          period: 'all',
          methodTab: 'combined',
          targetDate: auto.targetDate,
          refreshSeed: 0,
          generatedAt: new Date().toISOString(),
          previousPrediction: null,
          showStatusDialog: false,
        };
        const nextMap = { ...prev, [gid]: { ...base, ...patch } };
        writeWorkbenchCache({ states: nextMap, sigs: workbenchSyncSigRef.current });
        return nextMap;
      });
    },
    [resultsByGame]
  );

  const resetWorkbenchBlank = useCallback(
    async (targetGid?: string) => {
      const gid = targetGid || activeGameIdRef.current;
      const today = getLocalIsoDate();
      setCalendarDay(today);
      const gameResults = resultsByGame[gid] || [];
      const auto = computeWorkbenchAutoState(gameResults, new Date(`${today}T12:00:00`));
      workbenchSyncSigRef.current[gid] = auto.syncSignature;

      const latestDate =
        gameResults.length > 0
          ? gameResults.reduce((max, r) => (r.date > max ? r.date : max), '')
          : '';
      const nextDrawDate =
        auto.stage === 'main'
          ? auto.targetDate
          : latestDate >= today
            ? addDaysToIsoDate(latestDate, 1)
            : addDaysToIsoDate(today, 1);

      setWorkbenchByGame((prev) => {
        const base = prev[gid];
        const baselineSnapshot =
          base && !base.isBlank
            ? buildSummarySnapshotForState(gid, base, gameResults)
            : base?.previousPrediction ??
              buildSummarySnapshotForState(
                gid,
                {
                  stage: auto.stage,
                  declaredOpenDigit: auto.declaredOpenDigit,
                  declaredOpenPanna: auto.declaredOpenPanna,
                  methodTab: 'combined',
                  period: 'all',
                  targetDate: auto.targetDate,
                  generatedAt: new Date().toISOString(),
                },
                gameResults
              );
        const nextState: WorkbenchGameState = {
          isBlank: true,
          stage: 'main',
          declaredOpenDigit: 0,
          declaredOpenPanna: '',
          period: 'all',
          methodTab: 'combined',
          targetDate: nextDrawDate,
          refreshSeed: (base?.refreshSeed || 0) + 1,
          generatedAt: new Date().toISOString(),
          previousPrediction: baselineSnapshot,
          showStatusDialog: false,
        };
        const nextMap = { ...prev, [gid]: nextState };
        writeWorkbenchCache({ states: nextMap, sigs: workbenchSyncSigRef.current });
        return nextMap;
      });
    },
    [buildSummarySnapshotForState, resultsByGame]
  );

  const generateFreshPredictions = useCallback(
    async (overrides?: Partial<WorkbenchGameState>, targetGid?: string) => {
      const gid = targetGid || activeGameIdRef.current;
      try {
        await refreshGameData(gid);
      } catch {
        // Offline or network transient: proceed using cached historical results
      }
      const gameResults = resultsByGame[gid] || [];
      const auto = computeWorkbenchAutoState(gameResults, new Date());
      workbenchSyncSigRef.current[gid] = auto.syncSignature;

      setWorkbenchByGame((prev) => {
        const base: WorkbenchGameState = prev[gid] || {
          isBlank: false,
          stage: auto.stage,
          declaredOpenDigit: auto.declaredOpenDigit,
          declaredOpenPanna: auto.declaredOpenPanna,
          period: 'all',
          methodTab: 'combined',
          targetDate: auto.targetDate,
          refreshSeed: 0,
          generatedAt: new Date().toISOString(),
          previousPrediction: null,
          showStatusDialog: false,
        };
        const prevBaseline =
          base.isBlank && base.previousPrediction
            ? base.previousPrediction
            : buildSummarySnapshotForState(gid, base, gameResults) || base.previousPrediction || null;

        const nextState: WorkbenchGameState = {
          ...base,
          ...overrides,
          isBlank: false,
          refreshSeed: base.refreshSeed + 1,
          generatedAt: new Date().toISOString(),
          previousPrediction: prevBaseline,
          showStatusDialog: true,
        };
        const nextMap = { ...prev, [gid]: nextState };
        writeWorkbenchCache({ states: nextMap, sigs: workbenchSyncSigRef.current });
        return nextMap;
      });
    },
    [buildSummarySnapshotForState, refreshGameData, resultsByGame]
  );

  const value: AppContextValue = {
    authReady,
    firebaseUser,
    userProfile,
    isGuest: !firebaseUser,
    guestModeEnabled,
    isAdmin,
    isSuspended: userProfile?.status === 'suspended',
    authError,
    connectionOk,
    theme,
    toggleTheme,
    signInWithGoogle,
    signOut,
    games,
    activeGameId,
    activeGame,
    setActiveGameId,
    results,
    loadingResults,
    lastUpdatedAt,
    predictionsHistory,
    analysisSettings,
    referencePannas,
    referenceJodis,
    customPannaMap,
    customJodiMap,
    usersList,
    auditLogs,
    refreshGameData,
    initializeDefaultGames,
    loadUploadedKalyanChart,
    createOrUpdateGame,
    saveResult,
    saveBatchResults,
    deleteResult,
    resetResultToPendingOpen,
    resetGameResults,
    savePredictionSnapshot,
    deletePrediction,
    clearPredictionsHistory,
    workbenchState,
    updateWorkbenchState,
    resetWorkbenchBlank,
    generateFreshPredictions,
    saveReferencePanna,
    deleteReferencePanna,
    saveReferenceJodi,
    saveAnalysisSettings,
    updateUserRoleOrStatus,
    setGuestModeEnabled,
    loadAdminData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
