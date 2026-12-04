import type { ReactNode } from "react";

export type TechnicalDetailId =
  | "validation"
  | "analysis"
  | "payoff"
  | "comparison"
  | "exercise"
  | "history"
  | "journal";

const detailLabels: Record<TechnicalDetailId, string> = {
  validation: "Validacao da operacao",
  analysis: "Analise",
  payoff: "Payoff",
  comparison: "Comparacao",
  exercise: "Leitura de vencimento",
  history: "Historico",
  journal: "Diario",
};

const detailIds = Object.keys(detailLabels) as TechnicalDetailId[];

export function TechnicalDetailsPanel({
  activeDetail,
  onDetailChange,
  sections,
  keepMountedDetails = ["validation", "history", "journal"],
}: {
  activeDetail: TechnicalDetailId;
  onDetailChange: (detail: TechnicalDetailId) => void;
  sections: Record<TechnicalDetailId, ReactNode>;
  keepMountedDetails?: TechnicalDetailId[];
}) {
  const keptDetails = new Set<TechnicalDetailId>(keepMountedDetails);

  return (
    <section className="panel technical-details-panel">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Detalhes</p>
          <h2>Calculos e registros</h2>
          <p className="muted">
            Use esta area para aprofundar a leitura depois do diagnostico.
          </p>
        </div>
      </div>

      <div className="detail-tabs" role="tablist" aria-label="Detalhes tecnicos">
        {detailIds.map((detail) => (
          <button
            key={detail}
            id={`technical-detail-tab-${detail}`}
            type="button"
            className={detail === activeDetail ? "detail-tab active" : "detail-tab"}
            role="tab"
            aria-selected={detail === activeDetail}
            aria-controls={`technical-detail-panel-${detail}`}
            onClick={() => onDetailChange(detail)}
          >
            {detailLabels[detail]}
          </button>
        ))}
      </div>

      {detailIds.map((detail) => {
        const isActive = detail === activeDetail;
        const shouldRenderContent = isActive || keptDetails.has(detail);

        return (
          <div
            key={detail}
            className="detail-content"
            role="tabpanel"
            id={`technical-detail-panel-${detail}`}
            aria-labelledby={`technical-detail-tab-${detail}`}
            hidden={!isActive}
          >
            {shouldRenderContent ? sections[detail] : null}
          </div>
        );
      })}
    </section>
  );
}
