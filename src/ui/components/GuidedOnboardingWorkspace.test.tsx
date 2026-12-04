import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { GuidedOnboardingWorkspace } from "./GuidedOnboardingWorkspace";

describe("GuidedOnboardingWorkspace", () => {
  it("starts with the welcome prelude, the synthetic-study boundary and a skip action", () => {
    const markup = renderToStaticMarkup(
      <GuidedOnboardingWorkspace onSkip={vi.fn()} onComplete={vi.fn()} />,
    );

    expect(markup).toContain('role="dialog"');
    expect(markup).toContain("Boas-vindas ao SimB3");
    expect(markup).toContain("Mensagem 1 de 4");
    expect(markup).toContain("estudo sintético e probabilístico");
    expect(markup).toContain("não é recomendação de investimento");
    expect(markup).toContain("Pular apresentação");
    expect(markup).not.toContain("Qual trajetória você quer observar?");
  });

  it("reuses the real ticket and playback controls with the approved thesis prefilled", () => {
    const markup = renderToStaticMarkup(
      <GuidedOnboardingWorkspace
        initialThesisId="growth"
        onSkip={vi.fn()}
        onComplete={vi.fn()}
      />,
    );

    expect(markup).toContain('data-onboarding-target="order-ticket"');
    expect(markup).toContain("PETR4 — R$ 42,70");
    expect(markup).toContain("Enviar ordem simulada");
    expect(markup).toContain("Passo 1 de 8");
    expect(markup).toContain("Controles de mercado");
    expect(markup).toContain("Alta gradual");
    expect(markup).toContain('value="30"');
    expect(markup).toContain('value="17061"');
    expect(markup).toContain("Gerar segmento");
    expect(markup).not.toContain("Risco da carteira");
    expect(markup).not.toContain("Opcoes");
  });
});
