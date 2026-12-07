// @vitest-environment happy-dom

import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { OperationalTimelinePanel } from "./OperationalTimelinePanel";

beforeAll(() => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(() => {
  document.body.replaceChildren();
});

describe("OperationalTimelinePanel", () => {
  it("renders timeline events without time controls", () => {
    const markup = renderToStaticMarkup(
      <OperationalTimelinePanel
        viewModel={{
          events: [
            {
              id: "event-1",
              dayLabel: "Dia 0",
              label: "Capital inicial definido",
              detail: "Saldo inicial.",
              cashImpact: "R$ 50.000,00",
              portfolioValueAfter: "R$ 50.000,00",
            },
          ],
        }}
      />,
    );

    expect(markup).toContain("Timeline operacional");
    expect(markup).not.toContain("Avançar tempo");
    expect(markup).not.toContain("<input");
    expect(markup).not.toContain("Avançar</button>");
    expect(markup).toContain("Capital inicial definido");
  });

  it("mostra o botão Expandir quando onExpand e informado e dispara o callback", async () => {
    let expanded = 0;
    const mounted = await mount(
      <OperationalTimelinePanel
        viewModel={{ events: [] }}
        onExpand={() => {
          expanded += 1;
        }}
      />,
    );
    const button = [...mounted.container.querySelectorAll("button")].find(
      (item) => item.textContent === "Expandir",
    );
    expect(button).toBeDefined();
    await act(async () => {
      button?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(expanded).toBe(1);
    await mounted.unmount();
  });

  it("não mostra o botão Expandir sem onExpand", async () => {
    const mounted = await mount(<OperationalTimelinePanel viewModel={{ events: [] }} />);
    const button = [...mounted.container.querySelectorAll("button")].find(
      (item) => item.textContent === "Expandir",
    );
    expect(button).toBeUndefined();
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
  return {
    container,
    root,
    unmount: async () => act(async () => root.unmount()),
  };
}
