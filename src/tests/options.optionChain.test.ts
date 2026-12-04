import { describe, expect, it } from "vitest";
import { generateAutomaticOptionChain } from "../options/optionChain";

const baseInput = {
  simulationId: "simulation-1",
  accountId: "account-1",
  underlyingTicker: "PETR4",
  spot: 32,
  currentDay: 12,
  createdAt: "2026-06-30T12:00:00.000Z",
} as const;

describe("generateAutomaticOptionChain", () => {
  it("generates a deterministic, sorted chain with stable ownership and identifiers", () => {
    const first = generateAutomaticOptionChain(baseInput);
    const second = generateAutomaticOptionChain(baseInput);

    expect(first).toEqual(second);
    expect(first).toHaveLength(42);
    expect([...new Set(first.map((contract) => contract.expirationDay))]).toEqual([
      42, 72, 102,
    ]);
    expect(first.slice(0, 4).map(({ strike, type }) => ({ strike, type }))).toEqual([
      { strike: 27, type: "call" },
      { strike: 27, type: "put" },
      { strike: 29, type: "call" },
      { strike: 29, type: "put" },
    ]);
    expect(first[0]).toEqual({
      id: "12:simulation-1|9:account-1|5:PETR4|call|2700|42",
      code: "PETR4-C-42-2700",
      simulationId: "simulation-1",
      accountId: "account-1",
      underlyingTicker: "PETR4",
      type: "call",
      strike: 27,
      expirationDay: 42,
      source: "automatic",
      exerciseStyle: "european",
      multiplier: 1,
      createdAt: "2026-06-30T12:00:00.000Z",
    });
    expect(new Set(first.map((contract) => contract.id)).size).toBe(first.length);
    expect(new Set(first.map((contract) => contract.code)).size).toBe(first.length);
    expect(
      first.every((contract, index) => {
        if (index === 0) return true;
        const previous = first[index - 1];
        return (
          previous.expirationDay < contract.expirationDay ||
          (previous.expirationDay === contract.expirationDay &&
            (previous.strike < contract.strike ||
              (previous.strike === contract.strike &&
                previous.type === "call" &&
                contract.type === "put")))
        );
      }),
    ).toBe(true);
  });

  it("deduplicates strikes that collapse after rounding to fifty cents", () => {
    const chain = generateAutomaticOptionChain({ ...baseInput, spot: 0.4 });

    expect(chain).toHaveLength(6);
    expect([...new Set(chain.map((contract) => contract.strike))]).toEqual([0.5]);
  });

  it("clamps rounded zero strikes to the minimum valid fifty-cent strike", () => {
    const chain = generateAutomaticOptionChain({ ...baseInput, spot: 0.1 });

    expect(chain).toHaveLength(6);
    expect(chain.every((contract) => contract.strike === 0.5)).toBe(true);
  });

  it("rejects a finite spot whose strike calculations overflow", () => {
    expect(() =>
      generateAutomaticOptionChain({ ...baseInput, spot: Number.MAX_VALUE }),
    ).toThrow("Generated strike must be finite");
  });

  it("rejects a strike whose cent identity is not a positive safe integer", () => {
    expect(() =>
      generateAutomaticOptionChain({ ...baseInput, spot: 1e307 }),
    ).toThrow("Strike in cents must be a positive safe integer");
  });

  it("keeps contract ownership tuples injective when values contain delimiters", () => {
    const first = generateAutomaticOptionChain({
      ...baseInput,
      simulationId: "a:b",
      accountId: "c",
    });
    const second = generateAutomaticOptionChain({
      ...baseInput,
      simulationId: "a",
      accountId: "b:c",
    });

    expect(first[0].id).not.toBe(second[0].id);
  });

  it.each([
    [{ ...baseInput, spot: 0 }, "Spot"],
    [{ ...baseInput, spot: Number.NaN }, "Spot"],
    [{ ...baseInput, currentDay: -1 }, "Current day"],
    [{ ...baseInput, currentDay: 1.5 }, "Current day"],
    [{ ...baseInput, currentDay: 1e20 }, "Current day"],
    [
      { ...baseInput, currentDay: Number.MAX_SAFE_INTEGER - 30 },
      "Expiration day",
    ],
    [{ ...baseInput, simulationId: "  " }, "Simulation"],
    [{ ...baseInput, accountId: "" }, "Account"],
    [{ ...baseInput, underlyingTicker: "\t" }, "Ticker"],
  ])("rejects invalid chain input %#", (input, expectedMessage) => {
    expect(() => generateAutomaticOptionChain(input)).toThrow(expectedMessage);
  });

  it("does not mutate its input", () => {
    const input = { ...baseInput };
    const snapshot = { ...input };

    generateAutomaticOptionChain(input);

    expect(input).toEqual(snapshot);
  });
});
