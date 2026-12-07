import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TechnicalDetailsPanel } from "./TechnicalDetailsPanel";

describe("TechnicalDetailsPanel", () => {
  it("renders compact technical detail navigation", () => {
    const detailIds = [
      "validation",
      "analysis",
      "payoff",
      "comparison",
      "exercise",
      "history",
      "journal",
    ];
    const markup = renderToStaticMarkup(
      <TechnicalDetailsPanel
        activeDetail="validation"
        onDetailChange={() => undefined}
        sections={{
          validation: <div>Validação técnica</div>,
          analysis: <div>Analise técnica</div>,
          payoff: <div>Payoff técnico</div>,
          comparison: <div>Comparação técnica</div>,
          exercise: <div>Exercício técnico</div>,
          history: <div>Histórico técnico</div>,
          journal: <div>Diário técnico</div>,
        }}
      />,
    );

    expect(markup).toContain("Detalhes");
    expect(markup).toContain("Validação da operação");
    expect(markup).toContain("Análise");
    expect(markup).toContain("Leitura de vencimento");
    expect(markup).toContain("Validação técnica");
    expect(markup).toContain(
      'id="technical-detail-tab-validation" type="button" class="detail-tab active" role="tab" aria-selected="true" aria-controls="technical-detail-panel-validation"',
    );
    expect(markup).toContain(
      'id="technical-detail-tab-analysis" type="button" class="detail-tab" role="tab" aria-selected="false" aria-controls="technical-detail-panel-analysis"',
    );
    expect(markup).toContain(
      'class="detail-content" role="tabpanel" id="technical-detail-panel-validation" aria-labelledby="technical-detail-tab-validation"',
    );
    expect(markup).toContain(
      'class="detail-content" role="tabpanel" id="technical-detail-panel-analysis" aria-labelledby="technical-detail-tab-analysis" hidden=""',
    );
    expect(markup).toContain("Diário técnico");
    expect(markup).not.toContain("Analise técnica");

    const controlledPanelIds = [...markup.matchAll(/aria-controls="([^"]+)"/g)].map(
      ([, panelId]) => panelId,
    );

    expect(controlledPanelIds).toHaveLength(detailIds.length);
    for (const detail of detailIds) {
      const panelId = `technical-detail-panel-${detail}`;

      expect(controlledPanelIds).toContain(panelId);
      expect(markup).toContain(`id="${panelId}"`);
    }
  });

  it("keeps draft-oriented details mounted while lazy-rendering chart details", () => {
    const markup = renderToStaticMarkup(
      <TechnicalDetailsPanel
        activeDetail="analysis"
        onDetailChange={() => undefined}
        sections={{
          validation: <div>Rascunho de decisão preservado</div>,
          analysis: <div>Analise técnica ativa</div>,
          payoff: <div>Gráfico pesado de payoff</div>,
          comparison: <div>Gráfico pesado de comparação</div>,
          exercise: <div>Comparação pesada de exercício</div>,
          history: <div>Histórico preservado</div>,
          journal: <div>Rascunho de diário preservado</div>,
        }}
      />,
    );

    expect(markup).toContain("Rascunho de decisão preservado");
    expect(markup).toContain("Histórico preservado");
    expect(markup).toContain("Rascunho de diário preservado");
    expect(markup).toContain("Analise técnica ativa");
    expect(markup).not.toContain("Gráfico pesado de payoff");
    expect(markup).not.toContain("Gráfico pesado de comparação");
    expect(markup).not.toContain("Comparação pesada de exercício");
  });
});
