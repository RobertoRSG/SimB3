import type { OptionType } from "../pricing/blackScholes";
import type { OptionContract } from "./optionTypes";

const EXPIRATION_OFFSETS = [30, 60, 90] as const;
const STRIKE_RATIOS = [0.85, 0.9, 0.95, 1, 1.05, 1.1, 1.15] as const;
const OPTION_TYPES: readonly OptionType[] = ["call", "put"];

export interface AutomaticOptionChainInput {
  simulationId: string;
  accountId: string;
  underlyingTicker: string;
  spot: number;
  currentDay: number;
  createdAt: string;
}

export function generateAutomaticOptionChain(
  input: AutomaticOptionChainInput,
): OptionContract[] {
  validateInput(input);

  const strikes = [...new Set(STRIKE_RATIOS.map((ratio) => roundStrike(input.spot * ratio)))]
    .sort((left, right) => left - right);
  const expirationDays = EXPIRATION_OFFSETS.map((offset) => {
    const expirationDay = input.currentDay + offset;
    if (!Number.isSafeInteger(expirationDay)) {
      throw new Error("Expiration day must be a non-negative safe integer.");
    }
    return expirationDay;
  });

  return expirationDays.flatMap((expirationDay) => {
    return strikes.flatMap((strike) =>
      OPTION_TYPES.map((type) => createContract(input, type, strike, expirationDay)),
    );
  });
}

function createContract(
  input: AutomaticOptionChainInput,
  type: OptionType,
  strike: number,
  expirationDay: number,
): OptionContract {
  const strikeInCents = Math.round(strike * 100);
  if (!Number.isSafeInteger(strikeInCents) || strikeInCents <= 0) {
    throw new Error("Strike in cents must be a positive safe integer.");
  }
  const typeCode = type === "call" ? "C" : "P";

  return {
    id: [
      encodePart(input.simulationId),
      encodePart(input.accountId),
      encodePart(input.underlyingTicker),
      type,
      strikeInCents,
      expirationDay,
    ].join("|"),
    code: `${input.underlyingTicker}-${typeCode}-${expirationDay}-${strikeInCents}`,
    simulationId: input.simulationId,
    accountId: input.accountId,
    underlyingTicker: input.underlyingTicker,
    type,
    strike,
    expirationDay,
    source: "automatic",
    exerciseStyle: "european",
    multiplier: 1,
    createdAt: input.createdAt,
  };
}

function validateInput(input: AutomaticOptionChainInput): void {
  if (!Number.isFinite(input.spot) || input.spot <= 0) {
    throw new Error("Spot must be a finite number greater than zero.");
  }
  if (!Number.isSafeInteger(input.currentDay) || input.currentDay < 0) {
    throw new Error("Current day must be a non-negative safe integer.");
  }
  requireNonBlank(input.simulationId, "Simulation id");
  requireNonBlank(input.accountId, "Account id");
  requireNonBlank(input.underlyingTicker, "Ticker");
}

function requireNonBlank(value: string, label: string): void {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${label} must not be blank.`);
  }
}

function roundStrike(value: number): number {
  if (!Number.isFinite(value)) {
    throw new Error("Generated strike must be finite.");
  }

  const rounded = Math.round(value * 2) / 2;
  if (!Number.isFinite(rounded)) {
    throw new Error("Generated strike must be finite after rounding.");
  }

  return rounded > 0 ? rounded : 0.5;
}

function encodePart(value: string): string {
  return `${value.length}:${value}`;
}
