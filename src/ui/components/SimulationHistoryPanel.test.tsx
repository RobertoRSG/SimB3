// @vitest-environment happy-dom

import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import type { SimulationHistoryViewModel } from "../simulationHistoryViewModel";
import { SimulationHistoryPanel } from "./SimulationHistoryPanel";

beforeAll(() => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(() => {
  document.body.replaceChildren();
});

const baseEvent = {
  label: "Compra executada",
  detail: "Compra de 100 PETR4 a 10,00.",
  glyph: { shape: "triangle" as const, fill: "#16a34a", ring: null },
  instrument: "PETR4",
  quantityPrice: "100 x R$ 10,00",
  cashImpact: { text: "-R$ 1.000,00", tone: "neg" as const },
  realized: null,
  badge: null,
  // "Valor bruto" nao aparece em nenhum outro texto do painel; "Ativo" apareceria
  // no cabecalho da tabela e no filtro, o que quebraria o assert de expansao.
  details: [{ label: "Valor bruto", value: "R$ 1.000,00" }],
};

const viewModel: SimulationHistoryViewModel = {
  hasAccount: true,
  dayRangeLabel: "Dia 0 - Dia 30",
  highlights: [
    { label: "Resultado realizado", value: "+R$ 250,00", detail: null, tone: "pos" },
  ],
  instruments: [
    {
      code: "PETR4",
      boughtLabel: "100 · R$ 1.000,00",
      soldLabel: "50 · R$ 750,00",
      averagePriceLabel: "R$ 10,00",
      positionLabel: "50",
      realizedLabel: "+R$ 250,00",
      realizedTone: "pos",
    },
  ],
  tickerOptions: ["PETR4"],
  days: [
    {
      day: 1,
      dayLabel: "Dia 1",
      equityLabel: "R$ 50.000,00",
      variationLabel: null,
      variationTone: "neutral",
      events: [
        { ...baseEvent, id: "trade-1", category: "trades" },
        {
          ...baseEvent,
          id: "process-1",
          category: "process",
          label: "Playback iniciado",
          instrument: null,
          quantityPrice: null,
        },
      ],
    },
  ],
};

const twoTickerViewModel: SimulationHistoryViewModel = {
  ...viewModel,
  tickerOptions: ["PETR4", "VALE3"],
  days: [
    {
      day: 1,
      dayLabel: "Dia 1",
      equityLabel: "R$ 50.000,00",
      variationLabel: null,
      variationTone: "neutral",
      events: [
        { ...baseEvent, id: "trade-1", category: "trades" },
        {
          ...baseEvent,
          id: "trade-2",
          category: "trades",
          instrument: "VALE3",
          label: "Venda executada",
        },
        {
          ...baseEvent,
          id: "process-1",
          category: "process",
          label: "Playback iniciado",
          instrument: null,
          quantityPrice: null,
        },
      ],
    },
  ],
};

describe("SimulationHistoryPanel", () => {
  it("renderiza destaques, resumo e cronologia sem eventos de processo por padrão", async () => {
    const mounted = await mount(<SimulationHistoryPanel viewModel={viewModel} />);
    const text = mounted.container.textContent ?? "";
    expect(text).toContain("Resultado realizado");
    expect(text).toContain("PETR4");
    expect(text).toContain("Dia 1");
    expect(text).toContain("Compra executada");
    expect(text).not.toContain("Playback iniciado");
    await mounted.unmount();
  });

  it("liga o filtro de processo e mostra o evento", async () => {
    const mounted = await mount(<SimulationHistoryPanel viewModel={viewModel} />);
    const chip = findButton(mounted.container, "Processo");
    await click(chip);
    expect(mounted.container.textContent).toContain("Playback iniciado");
    await mounted.unmount();
  });

  it("expande os detalhes de um evento ao clicar", async () => {
    const mounted = await mount(<SimulationHistoryPanel viewModel={viewModel} />);
    expect(mounted.container.textContent).not.toContain("Valor bruto");
    const row = findButton(mounted.container, "Compra executada");
    await click(row);
    expect(row.getAttribute("aria-expanded")).toBe("true");
    expect(mounted.container.textContent).toContain("Valor bruto");
    await mounted.unmount();
  });

  it("mostra estado vazio sem conta", async () => {
    const mounted = await mount(
      <SimulationHistoryPanel
        viewModel={{ hasAccount: false, dayRangeLabel: "", highlights: [], instruments: [], tickerOptions: [], days: [] }}
      />,
    );
    expect(mounted.container.textContent).toContain("Crie uma conta");
    await mounted.unmount();
  });

  it("filtra por ticker e ignora seleção obsoleta", async () => {
    const mounted = await mount(<SimulationHistoryPanel viewModel={twoTickerViewModel} />);
    const select = mounted.container.querySelector("select");
    if (!select) throw new Error("Missing ticker select");
    expect(mounted.container.textContent).toContain("Compra executada");
    expect(mounted.container.textContent).toContain("Venda executada");
    await act(async () => {
      select.value = "VALE3";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(mounted.container.textContent).toContain("Venda executada");
    expect(mounted.container.textContent).not.toContain("Compra executada");
    await act(async () => mounted.root.render(<SimulationHistoryPanel viewModel={viewModel} />));
    expect(mounted.container.textContent).toContain("Compra executada");
    expect(mounted.container.querySelector("select")?.value).toBe("all");
    await mounted.unmount();
  });
});

async function mount(element: ReactElement): Promise<{
  container: HTMLDivElement;
  root: Root;
  unmount: () => Promise<void>;
}> {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => root.render(element));
  return { container, root, unmount: async () => act(async () => root.unmount()) };
}

function findButton(container: HTMLElement, text: string): HTMLButtonElement {
  const button = [...container.querySelectorAll<HTMLButtonElement>("button")].find((item) =>
    (item.textContent ?? "").includes(text),
  );
  if (!button) throw new Error(`Missing button with text ${text}`);
  return button;
}

async function click(element: HTMLElement): Promise<void> {
  await act(async () => {
    element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}
