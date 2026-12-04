import type {
  AccountCheckpoint,
  DailyAccountSnapshot,
  SimulatedAccount,
  SimulatedOrder,
  TimelineEvent,
} from "../account/accountTypes";
import type { SimulatedPendingOrder } from "../account/pendingOrderTypes";
import type { MarketCandle, MarketSegment } from "../simulation/marketSegmentTypes";
import type { OptionContract, OptionQuote } from "../options/optionTypes";
import type { SimulationAssumptionRevision } from "../assumptions/assumptionTypes";

export type AssetClass = "stock" | "etf" | "call" | "put";
export type Side = "buy" | "sell";
export type RunType = "payoff" | "temporal" | "monteCarlo";
export type JournalKind = "note" | "system" | "decision" | "exercise" | "close";
export type ThesisDirection = "bullish" | "bearish" | "sideways";
export type ThesisIntensity = "mild" | "moderate" | "strong";
export type ScenarioKind =
  | "gradual_up"
  | "explosive_up"
  | "gradual_down"
  | "sharp_drop"
  | "calm_sideways"
  | "volatile_sideways"
  | "crisis_recovery"
  | "vol_crush";

export interface UnderlyingAsset {
  ticker: string;
  name: string;
  initialPrice: number;
}

export interface Leg {
  id: string;
  assetClass: AssetClass;
  side: Side;
  quantity: number;
  entryPrice: number;
  theoreticalPrice: number | null;
  manualPriceOverride: number | null;
  strike: number | null;
  expirationDays: number | null;
  volatility: number | null;
}

export interface Portfolio {
  id: string;
  simulationId: string;
  name: string;
  legs: Leg[];
  createdAt: string;
  updatedAt: string;
}

export interface ScenarioConfig {
  id: string;
  name: string;
  kind: ScenarioKind;
  driftAnnual: number;
  volatilityAnnual: number;
  durationDays: number;
  shockDay: number | null;
  shockPercent: number | null;
  volatilityShiftPercent: number | null;
}

export interface PricePoint {
  day: number;
  underlyingPrice: number;
  volatilityAnnual: number;
}

export interface LegValuationPoint {
  legId: string;
  day: number;
  value: number;
  pnl: number;
}

export interface PortfolioValuationPoint {
  portfolioId: string;
  day: number;
  value: number;
  pnl: number;
}

export interface Simulation {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  baseAsset: UnderlyingAsset;
  /**
   * Precos D0 por ticker. Opcional somente para aceitar objetos legados antes
   * da normalizacao do projeto.
   */
  initialAssetPrices?: Record<string, number>;
  durationDays: number;
  riskFreeRate: number;
  defaultVolatility: number;
  scenarioId: string | null;
  portfolioIds: string[];
  runIds: string[];
  journalEntryIds: string[];
}

export interface TemporalRunResults {
  pricePath: PricePoint[];
  portfolioValuations: PortfolioValuationPoint[];
  legValuations: LegValuationPoint[];
}

export type SimulationRunResults = Record<string, unknown> & {
  temporal?: TemporalRunResults;
};

export interface SimulationRun {
  id: string;
  simulationId: string;
  portfolioIds: string[];
  type: RunType;
  createdAt: string;
  parameters: Record<string, unknown>;
  results: SimulationRunResults;
}

export interface JournalEntry {
  id: string;
  simulationId: string;
  createdAt: string;
  kind: JournalKind;
  content: string;
}

export interface TradeThesis {
  id: string;
  simulationId: string;
  direction: ThesisDirection;
  intensity: ThesisIntensity;
  horizonDays: number;
  targetPrice: number;
  invalidationPrice: number;
  availableCapital: number;
  maxAcceptableLoss: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectState {
  simulations: Simulation[];
  assumptionRevisions: SimulationAssumptionRevision[];
  portfolios: Portfolio[];
  runs: SimulationRun[];
  journalEntries: JournalEntry[];
  tradeTheses: TradeThesis[];
  simulatedAccounts: SimulatedAccount[];
  simulatedOrders: SimulatedOrder[];
  pendingOrders: SimulatedPendingOrder[];
  timelineEvents: TimelineEvent[];
  accountCheckpoints: AccountCheckpoint[];
  marketSegments: MarketSegment[];
  marketCandles: MarketCandle[];
  dailyAccountSnapshots: DailyAccountSnapshot[];
  optionContracts: OptionContract[];
  optionQuotes: OptionQuote[];
}
