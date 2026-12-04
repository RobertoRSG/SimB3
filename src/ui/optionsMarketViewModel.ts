import type { SimulatedAccount, SimulatedPosition } from "../account/accountTypes";
import type { SimulatedPendingOrder } from "../account/pendingOrderTypes";
import {
  analyzeOptionCoverage,
  type CoverageKind,
  type OptionCoverageResult,
} from "../options/optionCoverage";
import type { OptionContract, OptionQuote, OptionMoneyness } from "../options/optionTypes";
import type { OptionType } from "../pricing/blackScholes";
import { formatCurrency, formatNumber, formatPercent } from "./formatters";

export interface BuildOptionsMarketViewModelInput {
  account: SimulatedAccount;
  accountId: string;
  simulationId: string;
  underlyingTicker: string;
  expirationDay: number;
  contracts: OptionContract[];
  quotes: OptionQuote[];
  pendingOrders: SimulatedPendingOrder[];
}

export interface OptionCoverageViewModel {
  kind: CoverageKind;
  coveredQuantity: number;
  uncoveredQuantity: number;
  detail: string;
}

export interface OptionContractViewModel {
  contractId: string;
  quoteId: string | null;
  code: string;
  type: OptionType;
  marketPriceValue: number | null;
  marketPrice: string;
  theoreticalPrice: string;
  premiumDifference: string;
  intrinsicValue: string;
  timeValue: string;
  delta: string;
  theta: string;
  volatility: string;
  moneyness: OptionMoneyness | null;
  positionQuantity: number;
  position: string;
  coverage: OptionCoverageViewModel | null;
  hasUncoveredExposure: boolean;
}

export interface OptionChainRowViewModel {
  strikeValue: number;
  strike: string;
  call: OptionContractViewModel | null;
  put: OptionContractViewModel | null;
}

export interface OptionsMarketViewModel {
  underlyingTicker: string;
  underlyingPrice: string;
  expirationDay: number;
  daysToExpiration: number;
  volatility: string;
  cashBalance: string;
  uncoveredCount: number;
  netPosition: string;
  averageDelta: string;
  rows: OptionChainRowViewModel[];
}

export function buildOptionsMarketViewModel(
  input: BuildOptionsMarketViewModelInput,
): OptionsMarketViewModel {
  validateSelection(input);

  const accountContracts = input.contracts.filter(
    (contract) =>
      contract.accountId === input.accountId &&
      contract.simulationId === input.simulationId,
  );
  const selectedContracts = accountContracts
    .filter(
      (contract) =>
        contract.underlyingTicker === input.underlyingTicker &&
        contract.expirationDay === input.expirationDay,
    )
    .sort(compareContracts);
  const coverageByPosition = analyzeOptionCoverage({
    account: input.account,
    contracts: accountContracts,
    pendingOrders: input.pendingOrders,
  });
  const currentQuotes = selectCurrentQuotes(input, selectedContracts);
  const rowsByStrike = new Map<number, OptionChainRowViewModel>();

  for (const contract of selectedContracts) {
    const row = rowsByStrike.get(contract.strike) ?? {
      strikeValue: contract.strike,
      strike: formatCurrency(contract.strike),
      call: null,
      put: null,
    };
    if (row[contract.type] === null) {
      row[contract.type] = buildContractViewModel(
        contract,
        currentQuotes.get(contract.id) ?? null,
        input.account.positions,
        coverageByPosition,
      );
    }
    rowsByStrike.set(contract.strike, row);
  }

  const rows = [...rowsByStrike.values()].sort(
    (left, right) => left.strikeValue - right.strikeValue,
  );
  const representativeQuote = rows
    .flatMap((row) => [row.call, row.put])
    .find(
      (cell): cell is OptionContractViewModel =>
        cell !== null && cell.quoteId !== null,
    );
  const representativeRawQuote = representativeQuote
    ? currentQuotes.get(representativeQuote.contractId) ?? null
    : null;

  return {
    underlyingTicker: input.underlyingTicker,
    underlyingPrice: representativeRawQuote
      ? formatCurrency(representativeRawQuote.underlyingPrice)
      : "-",
    expirationDay: input.expirationDay,
    daysToExpiration: Math.max(0, input.expirationDay - input.account.currentDay),
    volatility: representativeRawQuote
      ? formatPercent(representativeRawQuote.volatilityAnnual)
      : "-",
    cashBalance: formatCurrency(input.account.cashBalance),
    uncoveredCount: rows
      .flatMap((row) => [row.call, row.put])
      .filter((cell) => cell?.hasUncoveredExposure).length,
    netPosition: formatSignedQuantity(
      rows
        .flatMap((row) => [row.call, row.put])
        .reduce((total, cell) => total + (cell?.positionQuantity ?? 0), 0),
    ),
    averageDelta: buildAverageDelta(selectedContracts, currentQuotes),
    rows,
  };
}

function buildAverageDelta(
  contracts: OptionContract[],
  quotes: Map<string, OptionQuote>,
): string {
  const deltas = contracts
    .map((contract) => quotes.get(contract.id)?.delta)
    .filter((delta): delta is number => typeof delta === "number");
  if (deltas.length === 0) {
    return "-";
  }
  const average = deltas.reduce((total, delta) => total + delta, 0) / deltas.length;
  return formatNumber(average);
}

function buildContractViewModel(
  contract: OptionContract,
  quote: OptionQuote | null,
  positions: SimulatedPosition[],
  coverageByPosition: Record<string, OptionCoverageResult>,
): OptionContractViewModel {
  const contractPositions = positions
    .filter(
      (position) =>
        position.optionContractId === contract.id &&
        position.accountId === contract.accountId,
    )
    .sort((left, right) => compareText(left.id, right.id));
  const positionQuantity = contractPositions.reduce(
    (total, position) => total + position.quantity,
    0,
  );
  const coverage = positionQuantity < 0
    ? aggregateCoverage(contractPositions, coverageByPosition)
    : null;

  return {
    contractId: contract.id,
    quoteId: quote?.id ?? null,
    code: contract.code,
    type: contract.type,
    marketPriceValue: quote?.marketPrice ?? null,
    marketPrice: quote ? formatCurrency(quote.marketPrice) : "-",
    theoreticalPrice: quote ? formatCurrency(quote.theoreticalPrice) : "-",
    premiumDifference: quote
      ? formatCurrency(quote.marketPrice - quote.theoreticalPrice)
      : "-",
    intrinsicValue: quote ? formatCurrency(quote.intrinsicValue) : "-",
    timeValue: quote ? formatCurrency(quote.timeValue) : "-",
    delta: quote ? formatNumber(quote.delta) : "-",
    theta: quote ? formatNumber(quote.theta) : "-",
    volatility: quote ? formatPercent(quote.volatilityAnnual) : "-",
    moneyness: quote?.moneyness ?? null,
    positionQuantity,
    position: formatSignedQuantity(positionQuantity),
    coverage,
    hasUncoveredExposure: (coverage?.uncoveredQuantity ?? 0) > 0,
  };
}

function aggregateCoverage(
  positions: SimulatedPosition[],
  coverageByPosition: Record<string, OptionCoverageResult>,
): OptionCoverageViewModel | null {
  const results = positions
    .filter((position) => position.quantity < 0)
    .map((position) => coverageByPosition[position.id])
    .filter((coverage): coverage is OptionCoverageResult => coverage !== undefined);
  if (results.length === 0) return null;

  const coveredQuantity = results.reduce((total, result) => total + result.coveredQuantity, 0);
  const uncoveredQuantity = results.reduce((total, result) => total + result.uncoveredQuantity, 0);
  const requiredQuantity = coveredQuantity + uncoveredQuantity;
  let kind: CoverageKind;
  if (coveredQuantity === 0) {
    kind = "uncovered";
  } else if (coveredQuantity < requiredQuantity) {
    kind = "partial";
  } else {
    const kinds = new Set(results.map((result) => result.kind));
    kind = kinds.size === 1 ? results[0].kind : "mixed";
  }

  return {
    kind,
    coveredQuantity,
    uncoveredQuantity,
    detail: results.map((result) => result.detail).join(" "),
  };
}

function selectCurrentQuotes(
  input: BuildOptionsMarketViewModelInput,
  selectedContracts: OptionContract[],
): Map<string, OptionQuote> {
  const selectedIds = new Set(selectedContracts.map((contract) => contract.id));
  const orderedQuotes = input.quotes
    .filter(
      (quote) =>
        quote.accountId === input.accountId &&
        quote.simulationId === input.simulationId &&
        quote.day === input.account.currentDay &&
        selectedIds.has(quote.contractId),
    )
    .sort((left, right) => compareText(left.id, right.id));
  const byContract = new Map<string, OptionQuote>();
  for (const quote of orderedQuotes) {
    if (!byContract.has(quote.contractId)) byContract.set(quote.contractId, quote);
  }
  return byContract;
}

function validateSelection(input: BuildOptionsMarketViewModelInput): void {
  if (input.account.id !== input.accountId) {
    throw new Error("Selected account must match the supplied account.");
  }
  if (input.account.simulationId !== input.simulationId) {
    throw new Error("Selected simulation must match the supplied account.");
  }
  if (!Number.isSafeInteger(input.expirationDay) || input.expirationDay < 0) {
    throw new Error("Expiration day must be a non-negative safe integer.");
  }
  if (typeof input.underlyingTicker !== "string" || input.underlyingTicker.trim() === "") {
    throw new Error("Underlying ticker must not be blank.");
  }
  if (!Array.isArray(input.contracts) || !Array.isArray(input.quotes)) {
    throw new Error("Contracts and quotes must be arrays.");
  }
}

function compareContracts(left: OptionContract, right: OptionContract): number {
  return left.strike - right.strike ||
    compareText(left.type, right.type) ||
    compareText(left.id, right.id);
}

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function formatSignedQuantity(quantity: number): string {
  if (quantity === 0) return "0";
  const formatted = Math.abs(quantity).toLocaleString("pt-BR");
  return quantity > 0 ? `+${formatted}` : `-${formatted}`;
}
