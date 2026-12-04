import { useMemo, useState } from "react";
import type { StrategyAnalysis } from "../../analysis/analysisTypes";
import { buildGuidedReviewSteps } from "../../guidance/guidedReview";

interface GuidedReviewPanelProps {
  analysis: StrategyAnalysis;
}

export function GuidedReviewPanel({ analysis }: GuidedReviewPanelProps) {
  const steps = useMemo(() => buildGuidedReviewSteps(analysis), [analysis]);
  const [stepIndex, setStepIndex] = useState(0);
  const step = steps[stepIndex];

  return (
    <section className="guided-review" aria-labelledby="guided-review-title">
      <div>
        <p className="eyebrow">Guia</p>
        <h3 id="guided-review-title">Entender carteira atual</h3>
      </div>
      <div className="guided-card">
        <span>
          Passo {stepIndex + 1} de {steps.length}
        </span>
        <h4>{step.title}</h4>
        <p>{step.body}</p>
      </div>
      <div className="button-row">
        <button type="button" disabled={stepIndex === 0} onClick={() => setStepIndex(stepIndex - 1)}>
          Anterior
        </button>
        <button
          type="button"
          disabled={stepIndex === steps.length - 1}
          onClick={() => setStepIndex(stepIndex + 1)}
        >
          Proximo
        </button>
      </div>
    </section>
  );
}
