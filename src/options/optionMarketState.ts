import type { SimulatedAccount, SimulatedOrderSide, TimelineEvent } from "../account/accountTypes";
import type { SimulatedPendingOrder } from "../account/pendingOrderTypes";
import type { CatalogAsset } from "../catalog/assetCatalog";
import type { MarketCandle } from "../simulation/marketSegmentTypes";
import { analyzeOptionCoverage, type CoverageKind } from "./optionCoverage";
import { generateAutomaticOptionChain } from "./optionChain";
import { repriceOptionPositions, settleExpiredOptions } from "./optionLifecycle";
import { applyOptionMarketOrder } from "./optionOrderSimulator";
import { buildOptionQuote } from "./optionQuote";
import type { OptionContract, OptionQuote } from "./optionTypes";

export interface EnsureOptionMarketStateInput {
  account: SimulatedAccount;
  underlyingTicker: string;
  spot: number;
  volatilityAnnual: number;
  riskFreeRate: number;
  seed: number;
  contracts: OptionContract[];
  quotes: OptionQuote[];
  createdAt?: string;
}

export function ensureOptionMarketState(input: EnsureOptionMarketStateInput): {
  contracts: OptionContract[];
  quotes: OptionQuote[];
} {
  const generated = generateAutomaticOptionChain({
    simulationId: input.account.simulationId,
    accountId: input.account.id,
    underlyingTicker: input.underlyingTicker,
    spot: input.spot,
    currentDay: input.account.currentDay,
    createdAt: input.createdAt ?? new Date().toISOString(),
  });
  const contractsById = new Map(input.contracts.map((contract) => [contract.id, contract]));
  for (const contract of generated) {
    if (!contractsById.has(contract.id)) contractsById.set(contract.id, contract);
  }
  const contracts = [...contractsById.values()];
  const quoteByKey = new Map(input.quotes.map((quote) => [`${quote.contractId}:${quote.day}`, quote]));
  for (const contract of generated) {
    if (contract.expirationDay < input.account.currentDay) continue;
    const key = `${contract.id}:${input.account.currentDay}`;
    if (!quoteByKey.has(key)) {
      quoteByKey.set(key, buildOptionQuote({
        contract,
        day: input.account.currentDay,
        spot: input.spot,
        volatility: input.volatilityAnnual,
        riskFreeRate: input.riskFreeRate,
        seed: input.seed,
      }));
    }
  }
  return { contracts, quotes: [...quoteByKey.values()] };
}

export function projectOptionOrderCoverage(input: {
  account: SimulatedAccount;
  pendingOrders: SimulatedPendingOrder[];
  contract: OptionContract;
  quote: OptionQuote;
  contracts: OptionContract[];
  side: SimulatedOrderSide;
  quantity: number;
}): ProjectedOptionCoverage | null {
  if (input.side !== "sell" || !Number.isSafeInteger(input.quantity) || input.quantity <= 0) {
    return null;
  }
  let nextId = 0;
  const projected = applyOptionMarketOrder({
    ...input,
    createdAt: input.account.updatedAt,
    idFactory: (prefix) => `projected-${prefix}-${nextId++}`,
  }).account;
  const position = projected.positions.find((item) => item.optionContractId === input.contract.id);
  if (!position || position.quantity >= 0) return null;
  const coverage = analyzeOptionCoverage({
    account: projected,
    contracts: input.contracts,
    pendingOrders: input.pendingOrders,
  })[position.id];
  return coverage ? {
    kind: coverage.kind,
    coveredQuantity: coverage.coveredQuantity,
    uncoveredQuantity: coverage.uncoveredQuantity,
    detail: coverage.detail,
  } : null;
}

export interface ProjectedOptionCoverage {
  kind: CoverageKind;
  coveredQuantity: number;
  uncoveredQuantity: number;
  detail: string;
}

export function advanceOptionsForConfirmedDay(input: {
  account: SimulatedAccount;
  contracts: OptionContract[];
  quotes: OptionQuote[];
  candles: MarketCandle[];
  assets: readonly CatalogAsset[];
  day: number;
  riskFreeRate: number;
  seed: number;
  createdAt: string;
}): { account: SimulatedAccount; quotes: OptionQuote[]; events: TimelineEvent[] } {
  const prices = Object.fromEntries(input.candles.filter((candle) => candle.day === input.day)
    .map((candle) => [candle.ticker, candle.close]));
  const ownedContracts = input.contracts.filter((contract) =>
    contract.accountId === input.account.id && contract.simulationId === input.account.simulationId);
  const heldIds = new Set(input.account.positions.flatMap((position) =>
    position.optionContractId ? [position.optionContractId] : []));
  const quotable = ownedContracts.filter((contract) => contract.expirationDay >= input.day);
  const dayQuotes = quotable.map((contract) => {
    const asset = input.assets.find((item) => item.ticker === contract.underlyingTicker);
    const spot = prices[contract.underlyingTicker];
    if (!asset || !Number.isFinite(spot)) throw new Error(`Missing confirmed price for ${contract.underlyingTicker}.`);
    return buildOptionQuote({ contract, day: input.day, spot, volatility: asset.volatilityAnnual,
      riskFreeRate: input.riskFreeRate, seed: input.seed });
  });
  const quoteKeys = new Set(dayQuotes.map((quote) => `${quote.contractId}:${quote.day}`));
  const quotes = [...input.quotes.filter((quote) => !quoteKeys.has(`${quote.contractId}:${quote.day}`)), ...dayQuotes];
  const heldQuotes = dayQuotes.filter((quote) => heldIds.has(quote.contractId));
  const repriced = heldQuotes.length > 0
    ? repriceOptionPositions({ account: input.account, quotes: heldQuotes, day: input.day, updatedAt: input.createdAt })
    : { ...input.account, currentDay: input.day, updatedAt: input.createdAt };
  const settled = settleExpiredOptions({ account: repriced, contracts: ownedContracts,
    underlyingPrices: prices, underlyingAssets: [...input.assets], day: input.day, createdAt: input.createdAt });
  return { account: settled.account, quotes, events: settled.events };
}
