import type { StudyViewModel } from "../studyViewModel";
import { formatCurrency, formatPercent } from "../formatters";

export function GuidedStudyPanel({ study }: { study: StudyViewModel }) {
  return (
    <section className="panel guided-study-panel">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Estudo</p>
          <h2>{study.studyName}</h2>
          <p className="analysis-summary">{study.diagnostic.conclusion.interpretation}</p>
        </div>
        <strong className={`diagnostic-status ${study.diagnostic.conclusion.status}`}>
          {study.diagnostic.conclusion.title}
        </strong>
      </div>

      <div className="study-summary-grid">
        <div className="study-summary-card">
          <span>Estrategia</span>
          <strong>{study.strategyName}</strong>
        </div>
        <div className="study-summary-card">
          <span>Cenario</span>
          <strong>{study.scenario.title}</strong>
        </div>
        <div className="study-summary-card">
          <span>Resultado</span>
          <strong>{formatCurrency(study.diagnostic.totalResult)}</strong>
        </div>
        <div className="study-summary-card">
          <span>Rentabilidade</span>
          <strong>
            {study.diagnostic.returnPercent === null
              ? "-"
              : formatPercent(study.diagnostic.returnPercent)}
          </strong>
        </div>
      </div>

      <section className="analysis-section">
        <h3>Contexto do cenario</h3>
        <p>{study.scenario.context}</p>
        <p>{study.scenario.marketBehavior}</p>
        <p className="muted">{study.syntheticWarning}</p>
      </section>
    </section>
  );
}
