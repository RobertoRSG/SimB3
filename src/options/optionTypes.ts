import type { OptionType } from "../pricing/blackScholes";

export type OptionContractSource = "automatic" | "manual";
export type OptionMoneyness = "ITM" | "ATM" | "OTM";

export interface OptionContract {
  id: string;
  code: string;
  simulationId: string;
  accountId: string;
  underlyingTicker: string;
  type: OptionType;
  strike: number;
  expirationDay: number;
  source: OptionContractSource;
  exerciseStyle: "european";
  multiplier: 1;
  createdAt: string;
}

export interface OptionQuote {
  id: string;
  contractId: string;
  simulationId: string;
  accountId: string;
  day: number;
  underlyingPrice: number;
  marketPrice: number;
  theoreticalPrice: number;
  intrinsicValue: number;
  timeValue: number;
  delta: number;
  theta: number;
  volatilityAnnual: number;
  moneyness: OptionMoneyness;
}
