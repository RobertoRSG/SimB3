// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GuidedOnboardingWorkspace } from "./GuidedOnboardingWorkspace";

vi.mock("./OperationalMarketChart", () => ({
  OperationalMarketChart: ({
    viewModel,
  }: {
    viewModel: { markers: Array<{ day: number; label: string }> };
  }) => (
    <div data-testid="operational-market-chart">
      {viewModel.markers.map((marker) => `${marker.day}:${marker.label}`).join("|")}
    </div>
  ),
}));

const roots: Root[] = [];

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount());
  document.body.replaceChildren();
});

describe("GuidedOnboardingWorkspace tutorial journey", () => {
  it("presents four short welcome messages before the thesis picker", async () => {
    const { container } = await renderWelcomeWorkspace();

    expect(container.textContent).toContain("Mensagem 1 de 4");
    expect(container.textContent).toContain("Boas-vindas ao SimB3");
    expect(document.activeElement).toBe(container.querySelector("#guided-welcome-title"));

    await click(container, "Próximo");
    expect(container.textContent).toContain("Mensagem 2 de 4");
    expect(container.textContent).toContain("Tudo aqui é uma simulação");
    expect(container.textContent).toContain("preços, candles, cenários, operações, resultados e projeções");
    expect(document.activeElement).toBe(container.querySelector("#guided-welcome-title"));

    await click(container, "Voltar");
    expect(container.textContent).toContain("Mensagem 1 de 4");
    await click(container, "Próximo");
    await click(container, "Próximo");
    expect(container.textContent).toContain("Mensagem 3 de 4");
    expect(container.textContent).toContain("Confira premissas e cálculos");
    expect(container.textContent).toContain("Guia e configurações");
    expect(container.textContent).toContain("Manual do produto");

    await click(container, "Próximo");
    expect(container.textContent).toContain("Mensagem 4 de 4");
    expect(container.textContent).toContain("Sugestões são bem-vindas");
    expect(container.textContent).toContain("issues do projeto no GitHub");

    await click(container, "Escolher uma trajetória");
    expect(container.querySelector(".guided-onboarding-thesis-picker")).not.toBeNull();
    expect(container.textContent).toContain("Qual trajetória você quer observar?");

    await click(container, "Voltar às boas-vindas");
    expect(container.textContent).toContain("Mensagem 4 de 4");
  });

  it("moves the spotlight to the live chart after Play without disabling playback", async () => {
    const { container } = await renderWorkspace();

    await click(container, "Enviar ordem simulada");
    await click(container, "Próximo");
    await click(container, "Gerar segmento");
    await click(container, "Próximo");
    expect(container.querySelector('[data-onboarding-target="market-playback"].guided-tutorial-target-active')).not.toBeNull();

    await click(container, "Reproduzir");

    expect(cardText(container)).toContain("Observe o gráfico sendo preenchido");
    expect(cardText(container)).toContain("candles e dias confirmados aparecem");
    expect(container.querySelector('[data-onboarding-target="chart"].guided-tutorial-target-active')).not.toBeNull();
    expect(container.querySelector('[data-onboarding-target="market-playback"]')).not.toBeNull();
    expect(container.querySelector('.guided-tutorial-layer')?.getAttribute('data-interaction-passthrough')).toBe("true");
    expect(findButton(container, "Pausar").disabled).toBe(false);
    expect(findButton(container, "Avançar dia").disabled).toBe(false);
    expect(findButton(container, "10x").disabled).toBe(false);
    expect(findButton(container, "Final").disabled).toBe(true);

    await click(container, "Pausar");
  });

  it("moves the extension spotlight to the live chart after Play at day 30", async () => {
    const { container } = await renderWorkspace();

    await click(container, "Enviar ordem simulada");
    await click(container, "Próximo");
    await click(container, "Gerar segmento");
    await click(container, "Próximo");
    await click(container, "Avançar dia");
    await click(container, "Próximo");
    await click(container, "Final");
    await click(container, "Próximo");
    await click(container, "Próximo");
    await click(container, "Próximo");
    await click(container, "Próximo");
    await click(container, "Próximo");

    expect(cardText(container)).toContain("Passo 6 de 8");
    expect(container.textContent).toContain("Dia 30 de 30");
    await click(container, "Gerar segmento");
    await click(container, "Reproduzir");

    expect(cardText(container)).toContain("Observe o horizonte se ampliar");
    expect(cardText(container)).toContain("150 dias adicionais");
    expect(container.querySelector('[data-onboarding-target="chart"].guided-tutorial-target-active')).not.toBeNull();
    expect(container.querySelector('[data-onboarding-target="market-playback"]')).not.toBeNull();
    expect(container.querySelector(".guided-tutorial-layer")?.getAttribute("data-interaction-passthrough")).toBe("true");
    expect(findButton(container, "Pausar").disabled).toBe(false);
    expect(findButton(container, "Avançar dia").disabled).toBe(false);
    expect(findButton(container, "10x").disabled).toBe(false);
    expect(findButton(container, "Ir direto ao dia 180").disabled).toBe(false);
    expect(cardText(container)).toContain("experimente uma velocidade");

    await click(container, "Ir direto ao dia 180");
    expect(container.textContent).toContain("Dia 180 de 180");
    await act(async () => {
      await new Promise((resolve) => window.setTimeout(resolve, 500));
    });
    expect(container.textContent).toContain("Dia 180 de 180");
    expect(container.textContent).not.toContain("Dia 181");
  });

  it("enforces the eight-step gates, executes one purchase and completes at day 180", async () => {
    const onComplete = vi.fn();
    const { container } = await renderWorkspace({ onComplete });

    expect(cardText(container)).toContain("Passo 1 de 8");
    expect(findButton(container, "Enviar ordem simulada").disabled).toBe(false);
    expect(findButton(container, "Gerar segmento").disabled).toBe(true);
    expect(findButton(container, "Avançar dia").disabled).toBe(true);
    expect(findButton(container, "10x").disabled).toBe(true);
    expect(findButton(container, "PETR4").disabled).toBe(true);
    expect(findButton(container, "Próximo").disabled).toBe(true);
    expect(
      [...container.querySelectorAll("button")].some(
        (button) => button.textContent?.trim() === "Escolher outra tese",
      ),
    ).toBe(false);

    await click(container, "Enviar ordem simulada");
    expect(cardText(container)).toContain("Compra simulada concluída");
    expect(container.textContent).toContain("Compra simulada executada");
    expect(container.textContent).toContain("Resultado do ativo");
    expect(container.textContent).toContain("R$ 0,00");
    expect(findButton(container, "Enviar ordem simulada").disabled).toBe(true);
    expect(findButton(container, "Próximo").disabled).toBe(false);
    await click(container, "Próximo");
    expect(cardText(container)).toContain("Passo 2 de 8");
    expect(findButton(container, "Gerar segmento").disabled).toBe(false);

    await click(container, "Gerar segmento");
    await click(container, "Próximo");
    expect(cardText(container)).toContain("Passo 3 de 8");

    await click(container, "10x");
    await click(container, "Avançar dia");
    expect(container.textContent).toContain("Dia 1 de 30");
    await click(container, "Próximo");
    expect(cardText(container)).toContain("Passo 4 de 8");

    await click(container, "Final");
    expect(container.textContent).toContain("Dia 30 de 30");
    expect(container.querySelector('[data-testid="operational-market-chart"]')?.textContent)
      .toContain("0:Compra de ação");
    await click(container, "Próximo");
    expect(cardText(container)).toContain("Leitura 1 de 4");
    expect(cardText(container)).toContain("Timeline funciona como ledger");

    await click(container, "Voltar");
    expect(cardText(container)).toContain("Passo 4 de 8");
    expect(container.textContent).toContain("Dia 30 de 30");
    await click(container, "Próximo");
    await click(container, "Próximo");
    expect(cardText(container)).toContain("Leitura 2 de 4");
    expect(cardText(container)).toContain("Preço médio");
    expect(cardText(container)).toContain("Preço atual");
    expect(cardText(container)).toContain("Resultado:");
    expect(container.querySelector('[data-onboarding-target="position-result"]')).not.toBeNull();
    expect(container.querySelector('[data-onboarding-target="position-result"]')?.classList)
      .toContain("guided-tutorial-target-active");
    await click(container, "Próximo");
    expect(cardText(container)).toContain("Leitura 3 de 4");
    expect(cardText(container)).toContain("capital inicial");
    await click(container, "Próximo");
    expect(cardText(container)).toContain("Leitura 4 de 4");
    expect(cardText(container)).toContain("somente candles confirmados");
    expect(findButton(container, "PETR4").disabled).toBe(false);
    await click(container, "Próximo");

    expect(cardText(container)).toContain("Passo 6 de 8");
    await click(container, "Gerar segmento");
    expect(findButton(container, "Ir direto ao dia 180").disabled).toBe(false);
    await click(container, "5x");
    expect(findButton(container, "5x").getAttribute("aria-pressed")).toBe("true");
    await click(container, "Ir direto ao dia 180");
    expect(container.textContent).toContain("Dia 180 de 180");
    await click(container, "Próximo");

    expect(cardText(container)).toContain("Passo 7 de 8");
    expect(cardText(container)).toContain("dia 180");
    await click(container, "Próximo");
    expect(cardText(container)).toContain("resultado não realizado");
    await click(container, "Próximo");
    expect(cardText(container)).toContain("Dia 30:");
    expect(cardText(container)).toContain("Dia 180:");
    await click(container, "Próximo");
    await click(container, "Próximo");

    expect(cardText(container)).toContain("Passo 8 de 8");
    expect(findButton(container, "Criar minha simulação").disabled).toBe(false);
    await click(container, "Criar minha simulação");
    expect(onComplete).toHaveBeenCalledOnce();
  });

  it("returns from the first explanation to the thesis picker and keeps Skip available", async () => {
    const onSkip = vi.fn();
    const { container } = await renderWorkspace({ onSkip });

    await click(container, "Voltar");
    expect(container.querySelector(".guided-onboarding-thesis-picker")).not.toBeNull();
    expect(container.querySelector(".guided-tutorial-layer")).toBeNull();
    await click(container, "Pular apresentação");
    expect(onSkip).toHaveBeenCalledOnce();
  });
});

async function renderWorkspace(overrides: { onSkip?: () => void; onComplete?: () => void } = {}) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  roots.push(root);
  await act(async () => {
    root.render(
      <GuidedOnboardingWorkspace
        initialThesisId="stability"
        onSkip={overrides.onSkip ?? vi.fn()}
        onComplete={overrides.onComplete ?? vi.fn()}
      />,
    );
  });
  return { container };
}

async function renderWelcomeWorkspace() {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  roots.push(root);
  await act(async () => {
    root.render(<GuidedOnboardingWorkspace onSkip={vi.fn()} onComplete={vi.fn()} />);
  });
  return { container };
}

async function click(container: ParentNode, name: string) {
  const button = findButton(container, name);
  await act(async () => button.click());
}

function findButton(container: ParentNode, name: string): HTMLButtonElement {
  const candidates = [...container.querySelectorAll<HTMLButtonElement>("button")].filter(
    (button) => button.textContent?.trim() === name,
  );
  const enabled = candidates.find((button) => !button.disabled);
  const button = enabled ?? candidates[0];
  if (!button) throw new Error(`Expected button ${name}`);
  return button;
}

function cardText(container: ParentNode): string {
  return container.querySelector(".guided-tutorial-card")?.textContent ?? "";
}
