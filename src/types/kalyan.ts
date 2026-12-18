export type PannaCategory = 'Single' | 'Double' | 'Triple';

export type GameStatus = 'active' | 'inactive';

export type GameRulesType = 'kalyan_standard' | 'custom';

export type AnalysisPeriod = 'all' | '7' | '15' | '30' | '60' | '90' | 'custom';

export type AnalysisMethodId = 'method1' | 'method2' | 'combined';

export type UserRole = 'admin' | 'user';

export type UserStatus = 'active' | 'suspended';

export interface GameSettings {
  days_per_week: number;
  default_window: AnalysisPeriod;
  min_records_for_ai: number;
  ewma_alpha: number;
  markov_smoothing: number;
}

export interface GameRecord {
  game_id: string;
  name: string;
  status: GameStatus;
  rules_type: GameRulesType;
  description?: string;
  settings: GameSettings;
  created_at: string;
  updated_at: string;
}

export type ResultStage = 'open_declared' | 'complete';

export type PredictionStage = 'main' | 'post_open';

export interface GameResultRecord {
  result_id: string;
  game_id: string;
  date: string; // YYYY-MM-DD
  result_stage?: ResultStage;
  open_panna: string; // 3 digits
  open_number: number; // 0-9
  close_panna: string; // 3 digits, or "" while open_declared
  close_number: number | null; // 0-9, or null while open_declared
  jodi: string; // 2 digits "00"-"99", or "" while open_declared
  open_panna_type: PannaCategory;
  close_panna_type: PannaCategory | null;
  open_panna_family: number; // 0-9
  close_panna_family: number | null; // 0-9 or null while pending
  jodi_family: string;
  source: 'manual' | 'csv' | 'ocr';
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface ReferencePannaEntry {
  panna: string;
  number: number;
  category: PannaCategory;
  group: 'main' | 'special';
  digit_sum: number;
  calculated_number: number;
  has_discrepancy: boolean;
  discrepancy_note?: string;
  updated_at: string;
}

export interface ReferenceJodiEntry {
  jodi: string;
  family: string;
  inverse_jodi: string;
  related_families: string[];
  special_notes?: string;
  updated_at: string;
}

export interface AnalysisSettingsRecord {
  game_id: string;
  default_window: 'all' | '7' | '15' | '30' | '60' | '90';
  min_records_for_ai: number;
  ewma_alpha: number;
  markov_smoothing: number;
  updated_by: string;
  updated_at: string;
}

export interface UserProfileRecord {
  user_id: string;
  display_name: string;
  email?: string;
  role: UserRole;
  status: UserStatus;
  created_at: string;
  updated_at: string;
}

export interface AuditLogRecord {
  id?: string;
  user_id: string;
  actor_name: string;
  action: string;
  game_id?: string;
  record_id: string;
  details?: string;
  timestamp: string;
}

export interface StatItem {
  key: string;
  label: string;
  count: number;
  percentage: number;
  lastDate: string | null;
  recordsSinceLast: number | null;
  avgGap: number | null;
  maxGap: number | null;
}

export interface Method1Analysis {
  sampleSize: number;
  dateRange: { start: string | null; end: string | null };
  openDigits: StatItem[];
  closeDigits: StatItem[];
  jodis: StatItem[];
  pannas: StatItem[];
  singlePannas: StatItem[];
  doublePannas: StatItem[];
  triplePannas: StatItem[];
  pannaFamilies: StatItem[];
  jodiFamilies: StatItem[];
  redCategories: {
    halfRed: StatItem;
    fullRed: StatItem;
  };
  openToCloseMatrix: Record<number, Record<number, number>>;
  consecutivePatterns: {
    openRepeatCount: number;
    closeRepeatCount: number;
    jodiRepeatCount: number;
    closeToNextOpenMatchCount: number;
    sameJodiFamilyStreakMax: number;
  };
  dayWiseStats: Array<{
    day: string;
    total: number;
    topOpen: number | null;
    topClose: number | null;
    topJodi: string | null;
  }>;
  missingOpenDigits: StatItem[];
  missingJodisTop: StatItem[];
  recurringCombinations: StatItem[];
}

export interface Method2Signal {
  id: string;
  title: string;
  category: 'markov' | 'bayesian' | 'ewma' | 'drift' | 'sequence' | 'weekday';
  strength: 'strong' | 'moderate' | 'weak';
  reason: string;
  metric: string;
}

export interface DigitScoreDetail {
  digit: number;
  markovProb: number;
  bayesianPosterior: number;
  bayesianCredibleWidth: number;
  ewmaScore: number;
  driftZScore: number;
  compositeScore: number;
  modelAgreementCount: number;
  reasons: string[];
}

export interface Method2Analysis {
  sufficientData: boolean;
  minimumRequired: number;
  sampleSize: number;
  confidenceTier: 'Insufficient Data' | 'Low Sample Dispersion' | 'Moderate Signal Alignment' | 'High Signal Agreement';
  modelAgreementRatio: number;
  summary: string;
  signals: Method2Signal[];
  openScores: DigitScoreDetail[];
  closeScores: DigitScoreDetail[];
  jodiFamilyMomentum: Array<{
    family: string;
    recentShare: number;
    longTermShare: number;
    delta: number;
  }>;
  sequenceMatches: Array<{
    matchedAtDate: string;
    nextDate: string;
    nextJodi: string;
    similarityScore: number;
  }>;
  weekdayAnomalies: Array<{
    day: string;
    sampleSize: number;
    note: string;
  }>;
}

export interface JodiCandidate {
  jodi: string;
  family: string;
  historicalCount: number;
  recentCount: number;
  lastOccurrence: string | null;
  recordsSinceLast: number | null;
  analyticalScore: number;
  modelAgreement: string;
  uncertaintyLabel: string;
  reasons: string[];
}

export interface DigitCandidate {
  digit: number;
  relatedPannas: Array<{ panna: string; category: PannaCategory; historicalCount: number }>;
  pannaCategoriesCount: Record<PannaCategory, number>;
  historicalCount: number;
  recentCount: number;
  lastOccurrence: string | null;
  analyticalScore: number;
  signals: string[];
  uncertaintyLabel: string;
}

export interface PredictionSet {
  method: AnalysisMethodId;
  predictionStage?: PredictionStage;
  declaredOpenNumber?: number | null;
  declaredOpenPanna?: string;
  generatedAt: string;
  lastRecordDate: string | null;
  recordsUsed: number;
  analysisPeriod: AnalysisPeriod;
  sufficientData: boolean;
  insufficientReason?: string;
  jodis: JodiCandidate[]; // strict max 8
  opens: DigitCandidate[]; // strict max 2
  closes: DigitCandidate[]; // strict max 2
}

export interface PredictionPerformance {
  exact_jodi_match: boolean;
  top1_match: boolean;
  top3_match: boolean;
  top8_match: boolean;
  open_match: boolean;
  close_match: boolean;
}

export interface SavedPredictionRecord {
  prediction_id: string;
  game_id: string;
  prediction_date: string;
  method: AnalysisMethodId;
  prediction_stage?: PredictionStage;
  declared_open_number?: number | null;
  declared_open_panna?: string;
  analysis_period: string;
  last_record_date: string;
  records_used: number;
  predicted_jodis: JodiCandidate[];
  predicted_opens: DigitCandidate[];
  predicted_closes: DigitCandidate[];
  status: 'pending' | 'evaluated';
  actual_result_date?: string;
  actual_jodi?: string;
  actual_open?: number;
  actual_close?: number;
  performance?: PredictionPerformance;
  created_by: string;
  created_at: string;
}

export interface BacktestMetrics {
  method: 'method1' | 'method2';
  sampleEvaluated: number;
  warmupWindow: number;
  openTop1Accuracy: number;
  openTop2Accuracy: number;
  closeTop1Accuracy: number;
  closeTop2Accuracy: number;
  jodiTop1Accuracy: number;
  jodiTop3Accuracy: number;
  jodiTop8Accuracy: number;
  pannaFamilyTop1Accuracy: number;
  randomBaselines: {
    openTop1: number;
    openTop2: number;
    closeTop1: number;
    closeTop2: number;
    jodiTop1: number;
    jodiTop3: number;
    jodiTop8: number;
  };
  frequencyBaselines: {
    openTop1: number;
    openTop2: number;
    closeTop1: number;
    closeTop2: number;
    jodiTop1: number;
    jodiTop8: number;
  };
  beatsRandomOpen: boolean;
  beatsRandomJodi: boolean;
  beatsFreqBaselineJodi: boolean;
  brierScoreOpen: number | null;
  brierScoreClose: number | null;
}

export interface OcrExtractedRow {
  rowId: string;
  date: string;
  open_panna: string;
  open_number_ocr: string;
  close_panna: string;
  close_number_ocr: string;
  jodi_ocr: string;
  uncertain: boolean;
  uncertaintyReason: string;
  skip: boolean;
}

export interface RankWisePannaItem {
  panna: string;
  category: PannaCategory;
  historicalCount: number;
}

export interface RankWiseRow {
  rank: number;
  ank: number;
  pannas: RankWisePannaItem[];
  jodi?: string;
  score: number;
  hits: number;
  recentHits: number;
  note: string;
}

export interface AgreedAnkItem {
  ank: number;
  statsRank: number;
  aiRank: number;
  combinedRankScore: number;
  pannas: RankWisePannaItem[];
  jodi?: string;
}

export interface RankWiseJodiItem {
  rank: number;
  jodi: string;
  family: string;
  score: number;
  hits: number;
  recentHits: number;
}

export interface AgreedJodiItem {
  jodi: string;
  family: string;
  statsRank: number;
  aiRank: number;
  combinedRankScore: number;
}

export interface HalfPredictionComparison {
  half: 'first' | 'second';
  conditionedOnOpen: number | null;
  sufficientStats: boolean;
  sufficientAi: boolean;
  recordsUsed: number;
  bothAgree: AgreedAnkItem[];
  statsRanks: RankWiseRow[];
  aiRanks: RankWiseRow[];
  jodiBothAgree: AgreedJodiItem[];
  jodiStatsRanks: RankWiseJodiItem[];
  jodiAiRanks: RankWiseJodiItem[];
}

export interface PredictionSnapshotSummary {
  targetDate: string;
  lastRecordDate: string | null;
  recordsUsed: number;
  method: AnalysisMethodId;
  stage: PredictionStage;
  declaredOpenDigit: number;
  opens: number[];
  closes: number[];
  jodis: string[];
  generatedAt: string;
}

export interface WorkbenchGameState {
  isBlank: boolean;
  stage: PredictionStage;
  declaredOpenDigit: number;
  declaredOpenPanna: string;
  period: AnalysisPeriod;
  methodTab: AnalysisMethodId;
  targetDate: string;
  refreshSeed: number;
  generatedAt: string;
  previousPrediction?: PredictionSnapshotSummary | null;
  showStatusDialog?: boolean;
}
