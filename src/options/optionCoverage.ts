import type { SimulatedAccount, SimulatedPosition } from "../account/accountTypes";
import { calculateOrderReservations } from "../account/orderReservation";
import type { SimulatedPendingOrder } from "../account/pendingOrderTypes";
import type { OptionContract } from "./optionTypes";

export type CoverageKind =
  | "underlying"
  | "cash"
  | "option"
  | "mixed"
  | "partial"
  | "uncovered";

export interface OptionCoverageSource {
  kind: "underlying" | "cash" | "option";
  quantity: number;
  referenceId: string | null;
}

export interface OptionCoverageResult {
  positionId: string;
  kind: CoverageKind;
  coveredQuantity: number;
  uncoveredQuantity: number;
  sources: OptionCoverageSource[];
  detail: string;
}

export function analyzeOptionCoverage(_input: {
  account: SimulatedAccount;
  contracts: OptionContract[];
  pendingOrders: SimulatedPendingOrder[];
}): Record<string, OptionCoverageResult> {
  const { account, contracts, pendingOrders } = _input;
  validateAccount(account);
  const reservations = calculateOrderReservations({ account, pendingOrders });

  const contractsById = validateContracts(account, contracts);
  const optionPositions: ValidatedOptionPosition[] = [];
  const spotResources: Resource[] = [];
  const positionIds = new Set<string>();

  for (const position of account.positions) {
    validatePositionOwnership(account, position, positionIds);
    if (position.assetClass === "call" || position.assetClass === "put") {
      optionPositions.push(validateOptionPosition(position, contractsById));
      continue;
    }

    requireSafeInteger(position.quantity, `Position ${position.id} quantity`);
    if ((position.assetClass === "stock" || position.assetClass === "etf") && position.quantity > 0) {
      spotResources.push({ position, remaining: position.quantity });
    }
  }

  const longResources = optionPositions
    .filter(({ position }) => position.quantity > 0)
    .map((item) => ({ ...item, remaining: item.position.quantity }));
  const shorts = optionPositions
    .filter(({ position }) => position.quantity < 0)
    .sort(compareShortPositions);
  const orderedSpotResources = spotResources.sort((left, right) => compareText(left.position.id, right.position.id));
  let availableCashCents = Math.max(0, requireSafeCents(reservations.freeCash, "Account free cash"));
  const availableUnderlyingByTicker = { ...reservations.availableQuantityByTicker };
  const results: Record<string, OptionCoverageResult> = {};

  for (const short of shorts) {
    const required = Math.abs(short.position.quantity);
    const sources: OptionCoverageSource[] = [];
    let remaining = required;

    if (short.contract.type === "call") {
      remaining = allocateUnderlying(
        orderedSpotResources,
        availableUnderlyingByTicker,
        short.contract.underlyingTicker,
        remaining,
        sources,
      );
      remaining = allocateLongOptions(longResources, short, remaining, sources);
    } else {
      remaining = allocateLongOptions(longResources, short, remaining, sources);
      if (remaining > 0 && availableCashCents > 0) {
        const strikeCents = requirePositiveSafeCents(short.contract.strike, `Contract ${short.contract.id} strike`);
        const cashQuantity = Math.min(remaining, Math.floor(availableCashCents / strikeCents));
        if (cashQuantity > 0) {
          const consumedCash = safeMultiply(
            strikeCents,
            cashQuantity,
            `Cash coverage for ${short.position.id} must have safe integer cents.`,
          );
          availableCashCents = safeSubtract(
            availableCashCents,
            consumedCash,
            `Remaining cash for ${short.position.id} must have safe integer cents.`,
          );
          sources.push({ kind: "cash", quantity: cashQuantity, referenceId: null });
          remaining -= cashQuantity;
        }
      }
    }

    const coveredQuantity = safeSubtract(required, remaining, `Covered quantity for ${short.position.id} must be safe.`);
    results[short.position.id] = {
      positionId: short.position.id,
      kind: classifyCoverage(required, coveredQuantity, sources),
      coveredQuantity,
      uncoveredQuantity: remaining,
      sources,
      detail: describeCoverage(sources, remaining),
    };
  }

  return results;
}

interface ValidatedOptionPosition {
  position: SimulatedPosition;
  contract: OptionContract;
}

interface Resource {
  position: SimulatedPosition;
  remaining: number;
}

interface OptionResource extends ValidatedOptionPosition {
  remaining: number;
}

function validateAccount(account: SimulatedAccount): void {
  requireNonBlank(account.id, "Account id");
  requireNonBlank(account.simulationId, "Account simulation id");
  if (!Array.isArray(account.positions)) {
    throw new Error("Account positions must be an array.");
  }
}

function validateContracts(
  account: SimulatedAccount,
  contracts: OptionContract[],
): Map<string, OptionContract> {
  if (!Array.isArray(contracts)) {
    throw new Error("Option contracts must be an array.");
  }
  const contractsById = new Map<string, OptionContract>();
  for (const contract of contracts) {
    requireNonBlank(contract.id, "Option contract id");
    if (contractsById.has(contract.id)) {
      throw new Error(`Duplicate option contract id: ${contract.id}.`);
    }
    if (contract.accountId !== account.id || contract.simulationId !== account.simulationId) {
      throw new Error(`Option contract ${contract.id} must belong to the account and simulation.`);
    }
    if (contract.type !== "call" && contract.type !== "put") {
      throw new Error(`Option contract ${contract.id} must be a call or put.`);
    }
    requireNonBlank(contract.underlyingTicker, `Option contract ${contract.id} underlying ticker`);
    requirePositiveSafeCents(contract.strike, `Option contract ${contract.id} strike`);
    requireSafeInteger(contract.expirationDay, `Option contract ${contract.id} expiration day`);
    if (contract.expirationDay < 0) {
      throw new Error(`Option contract ${contract.id} expiration day must not be negative.`);
    }
    contractsById.set(contract.id, contract);
  }
  return contractsById;
}

function validatePositionOwnership(
  account: SimulatedAccount,
  position: SimulatedPosition,
  positionIds: Set<string>,
): void {
  requireNonBlank(position.id, "Position id");
  if (positionIds.has(position.id)) {
    throw new Error(`Duplicate position id: ${position.id}.`);
  }
  positionIds.add(position.id);
  if (position.accountId !== account.id) {
    throw new Error(`Position ${position.id} must belong to account ${account.id}.`);
  }
}

function validateOptionPosition(
  position: SimulatedPosition,
  contractsById: Map<string, OptionContract>,
): ValidatedOptionPosition {
  requireSafeInteger(position.quantity, `Option position ${position.id} quantity`);
  if (position.quantity === 0) {
    throw new Error(`Option position ${position.id} quantity must not be zero.`);
  }
  if (typeof position.optionContractId !== "string" || position.optionContractId.trim().length === 0) {
    throw new Error(`Option position ${position.id} must reference a contract.`);
  }
  const contract = contractsById.get(position.optionContractId);
  if (!contract) {
    throw new Error(`Option position ${position.id} references a missing contract.`);
  }
  if (
    position.assetClass !== contract.type ||
    position.underlyingTicker !== contract.underlyingTicker ||
    position.strike !== contract.strike ||
    position.expirationDay !== contract.expirationDay
  ) {
    throw new Error(`Option position ${position.id} metadata must match contract ${contract.id}.`);
  }
  return { position, contract };
}

function compareShortPositions(left: ValidatedOptionPosition, right: ValidatedOptionPosition): number {
  const groupOrder =
    left.contract.expirationDay - right.contract.expirationDay ||
    compareText(left.contract.underlyingTicker, right.contract.underlyingTicker) ||
    compareText(left.contract.type, right.contract.type);
  if (groupOrder !== 0) return groupOrder;

  const strikeOrder = left.contract.type === "put"
    ? right.contract.strike - left.contract.strike
    : left.contract.strike - right.contract.strike;
  return strikeOrder || compareText(left.position.id, right.position.id);
}

function allocateUnderlying(
  resources: Resource[],
  availableQuantityByTicker: Record<string, number>,
  ticker: string,
  requested: number,
  sources: OptionCoverageSource[],
): number {
  let remaining = requested;
  let available = availableQuantityByTicker[ticker] ?? 0;
  for (const resource of resources) {
    if (remaining === 0 || available === 0) break;
    if (resource.remaining === 0 || resource.position.ticker !== ticker) continue;
    const quantity = Math.min(remaining, resource.remaining, available);
    resource.remaining -= quantity;
    remaining -= quantity;
    available -= quantity;
    sources.push({ kind: "underlying", quantity, referenceId: resource.position.id });
  }
  availableQuantityByTicker[ticker] = available;
  return remaining;
}

function allocateLongOptions(
  resources: OptionResource[],
  short: ValidatedOptionPosition,
  requested: number,
  sources: OptionCoverageSource[],
): number {
  const compatible = resources
    .filter((resource) => isCompatibleLong(resource, short))
    .sort((left, right) => {
      const strikeOrder = left.contract.strike - right.contract.strike;
      return strikeOrder || compareText(left.position.id, right.position.id);
    });
  let remaining = requested;
  for (const resource of compatible) {
    if (remaining === 0) break;
    if (resource.remaining === 0) continue;
    const quantity = Math.min(remaining, resource.remaining);
    resource.remaining -= quantity;
    remaining -= quantity;
    sources.push({ kind: "option", quantity, referenceId: resource.position.id });
  }
  return remaining;
}

function isCompatibleLong(resource: OptionResource, short: ValidatedOptionPosition): boolean {
  if (
    resource.remaining <= 0 ||
    resource.contract.type !== short.contract.type ||
    resource.contract.underlyingTicker !== short.contract.underlyingTicker ||
    resource.contract.expirationDay !== short.contract.expirationDay
  ) {
    return false;
  }
  return short.contract.type === "call"
    ? resource.contract.strike <= short.contract.strike
    : resource.contract.strike >= short.contract.strike;
}

function classifyCoverage(
  required: number,
  covered: number,
  sources: OptionCoverageSource[],
): CoverageKind {
  if (covered === 0) return "uncovered";
  if (covered < required) return "partial";
  const kinds = new Set(sources.map((source) => source.kind));
  return kinds.size > 1 ? "mixed" : sources[0].kind;
}

function describeCoverage(sources: OptionCoverageSource[], uncovered: number): string {
  const labels: Record<OptionCoverageSource["kind"], string> = {
    underlying: "Ativo-base",
    option: "Opção",
    cash: "Caixa",
  };
  const parts = sources.map((source) => {
    const reference = source.referenceId === null ? "" : ` (${source.referenceId})`;
    return `${labels[source.kind]}: ${source.quantity}${reference}`;
  });
  if (uncovered > 0) parts.push(`Descoberta: ${uncovered}`);
  return `${parts.join("; ")}.`;
}

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function requireNonBlank(value: string, label: string): void {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${label} must not be blank.`);
  }
}

function requireSafeInteger(value: number, label: string): void {
  if (!Number.isSafeInteger(value)) {
    throw new Error(`${label} must be a safe integer.`);
  }
}

function requirePositiveSafeCents(value: number, label: string): number {
  const cents = requireSafeCents(value, label);
  if (cents <= 0) throw new Error(`${label} must be positive.`);
  return cents;
}

function requireSafeCents(value: number, label: string): number {
  if (!Number.isFinite(value)) throw new Error(`${label} must be finite.`);
  const sign = value < 0 ? -1 : 1;
  const shifted = shiftDecimal(Math.abs(value), 2);
  if (!Number.isSafeInteger(shifted)) {
    throw new Error(`${label} must have safe integer cents.`);
  }
  return sign * shifted;
}

function shiftDecimal(value: number, places: number): number {
  const [coefficient, exponent = "0"] = value.toString().split("e");
  return Number(`${coefficient}e${Number(exponent) + places}`);
}

function safeMultiply(left: number, right: number, message: string): number {
  const result = left * right;
  if (!Number.isSafeInteger(result)) throw new Error(message);
  return result;
}

function safeSubtract(left: number, right: number, message: string): number {
  const result = left - right;
  if (!Number.isSafeInteger(result)) throw new Error(message);
  return result;
}
