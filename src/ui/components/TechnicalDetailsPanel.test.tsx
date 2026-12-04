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
          validation: <div>Validacao tecnica</div>,
          analysis: <div>Analise tecnica</div>,
          payoff: <div>Payoff tecnico</div>,
          comparison: <div>Comparacao tecnica</div>,
          exercise: <div>Exercicio tecnico</div>,
          history: <div>Historico tecnico</div>,
          journal: <div>Diario tecnico</div>,
        }}
      />,
    );

    expect(markup).toContain("Detalhes");
    expect(markup).toContain("Validacao da operacao");
    expect(markup).toContain("Analise");
    expect(markup).toContain("Leitura de vencimento");
    expect(markup).toContain("Validacao tecnica");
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
    expect(markup).toContain("Diario tecnico");
    expect(markup).not.toContain("Analise tecnica");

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
          validation: <div>Rascunho de decisao preservado</div>,
          analysis: <div>Analise tecnica ativa</div>,
          payoff: <div>Grafico pesado de payoff</div>,
          comparison: <div>Grafico pesado de comparacao</div>,
          exercise: <div>Comparacao pesada de exercicio</div>,
          history: <div>Historico preservado</div>,
          journal: <div>Rascunho de diario preservado</div>,
        }}
      />,
    );

    expect(markup).toContain("Rascunho de decisao preservado");
    expect(markup).toContain("Historico preservado");
    expect(markup).toContain("Rascunho de diario preservado");
    expect(markup).toContain("Analise tecnica ativa");
    expect(markup).not.toContain("Grafico pesado de payoff");
    expect(markup).not.toContain("Grafico pesado de comparacao");
    expect(markup).not.toContain("Comparacao pesada de exercicio");
  });
});
