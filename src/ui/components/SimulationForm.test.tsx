// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import type { Simulation } from "../../domain/types";
import { SimulationForm } from "./SimulationForm";

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const simulation: Simulation = {
  id: "simulation-1",
  name: "Estudo PETR4",
  createdAt: "2026-07-21T12:00:00.000Z",
  updatedAt: "2026-07-21T12:00:00.000Z",
  baseAsset: { ticker: "PETR4", name: "PETR4 sintetica", initialPrice: 32 },
  durationDays: 30,
  riskFreeRate: 0.105,
  defaultVolatility: 0.28,
  scenarioId: "scenario-gradual_up",
  portfolioIds: [],
  runIds: [],
  journalEntryIds: [],
};

describe("SimulationForm", () => {
  it("shows the inherited risk-free rate as read-only and routes its adjustment to the guide", () => {
    const onChange = vi.fn();
    const onOpenGuideTopic = vi.fn();
    const container = document.createElement("div");
    const root = createRoot(container);

    act(() => {
      root.render(
        <SimulationForm
          simulation={simulation}
          onChange={onChange}
          onOpenGuideTopic={onOpenGuideTopic}
        />,
      );
    });

    const riskFreeRateOutput = container.querySelector<HTMLSpanElement>(
      '[data-testid="simulation-risk-free-rate"]',
    );
    const guideAction = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "Ajustar em Guia e configuracoes",
    );

    expect(riskFreeRateOutput?.textContent).toBe("10,5%");
    expect(container.querySelector('input[value="0.105"]')).toBeNull();
    expect(guideAction).toBeDefined();

    act(() => {
      guideAction?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(onOpenGuideTopic).toHaveBeenCalledOnce();
    expect(onOpenGuideTopic).toHaveBeenCalledWith("risk-free-rate");
    expect(onChange).not.toHaveBeenCalled();

    act(() => root.unmount());
  });

  it("keeps the inherited default volatility editable", () => {
    const onChange = vi.fn();
    const container = document.createElement("div");
    const root = createRoot(container);

    act(() => {
      root.render(<SimulationForm simulation={simulation} onChange={onChange} />);
    });

    const inputs = Array.from(container.querySelectorAll("input"));
    const defaultVolatilityInput = inputs.find((input) => input.value === "0.28");

    expect(defaultVolatilityInput?.readOnly).toBe(false);

    const setInputValue = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )?.set;
    setInputValue?.call(defaultVolatilityInput, "0.35");

    act(() => {
      defaultVolatilityInput?.dispatchEvent(new Event("input", { bubbles: true }));
    });

    expect(onChange).toHaveBeenCalledWith({ ...simulation, defaultVolatility: 0.35 });

    act(() => root.unmount());
  });
});
