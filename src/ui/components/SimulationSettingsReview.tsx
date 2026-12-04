import { useEffect, useRef, useState } from "react";
import type { SimulationSettingsReview as SimulationSettingsReviewModel } from "../simulationSettingsDraft";
import { formatPercentageNumber } from "../percentageNumberFormatter";

export interface SimulationSettingsReviewProps {
  review: SimulationSettingsReviewModel;
  hasReservedFuture: boolean;
  confirmReservedFutureDiscard: boolean;
  isApplying: boolean;
  onConfirmReservedFutureDiscardChange: (checked: boolean) => void;
  onBack: () => void;
  onApply: () => void | Promise<void>;
}

export function SimulationSettingsReview({
  review,
  hasReservedFuture,
  confirmReservedFutureDiscard,
  isApplying,
  onConfirmReservedFutureDiscardChange,
  onBack,
  onApply,
}: SimulationSettingsReviewProps) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [isLocallyApplying, setIsLocallyApplying] = useState(false);
  const applyInFlightRef = useRef(false);
  const isApplyPending = isApplying || isLocallyApplying;
  const canApply =
    review.changes.length > 0 &&
    review.values !== null &&
    !review.hasErrors &&
    (!hasReservedFuture || confirmReservedFutureDiscard) &&
    !isApplyPending;

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  const handleApply = async () => {
    if (applyInFlightRef.current || isApplying) return;
    applyInFlightRef.current = true;
    setIsLocallyApplying(true);
    setApplyError(null);
    try {
      await onApply();
    } catch {
      setApplyError(
        "As alterações não foram aplicadas. O rascunho foi mantido para você tentar novamente ou descartar manualmente.",
      );
    } finally {
      applyInFlightRef.current = false;
      setIsLocallyApplying(false);
    }
  };

  return (
    <section className="simulation-settings-review" aria-labelledby="simulation-settings-review-title">
      <header>
        <p className="eyebrow">Revisão</p>
        <h1 id="simulation-settings-review-title" ref={titleRef} tabIndex={-1}>
          Confira o que muda no próximo dia
        </h1>
        <p>
          As alterações abaixo formam uma única revisão. O passado confirmado permanece intacto.
        </p>
      </header>

      {review.hasErrors ? (
        <p className="simulation-settings-review-error" role="alert">
          Corrija os valores bloqueados antes de aplicar esta revisão.
        </p>
      ) : null}

      <ol className="simulation-settings-review-changes">
        {review.changes.map((change) => (
          <li key={change.key} className={`simulation-settings-review-change is-${change.assessment.kind}`}>
            <article>
              <header>
                <h2>{change.label}</h2>
                <p className="simulation-settings-before-after" aria-label={`${change.label}: antes ${formatPercentageNumber(change.beforePercent)}, depois ${formatPercentageNumber(change.afterPercent)}`}>
                  <span>{formatPercentageNumber(change.beforePercent)}</span>
                  {" "}
                  <span aria-hidden="true">→</span>
                  {" "}
                  <strong>{formatPercentageNumber(change.afterPercent)}</strong>
                </p>
              </header>
              {change.assessment.kind !== "valid" ? (
                <p role={change.assessment.kind === "error" ? "alert" : "status"}>
                  {change.assessment.kind === "warning" ? "Alerta educativo: " : "Valor bloqueado: "}
                  {change.assessment.message}
                </p>
              ) : null}
              <div className="simulation-settings-impact-columns">
                <section>
                  <h3>Será afetado</h3>
                  <ul>
                    {change.affects.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </section>
                <section>
                  <h3>Não será afetado</h3>
                  <ul>
                    {change.doesNotAffect.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </section>
              </div>
            </article>
          </li>
        ))}
      </ol>

      {hasReservedFuture ? (
        <section className="simulation-settings-reserved-future" aria-labelledby="simulation-settings-reserved-title">
          <h2 id="simulation-settings-reserved-title">Futuro reservado</h2>
          <p>
            Os dias ocultos foram calculados com os valores anteriores. Aplicar esta revisão descarta
            somente esse futuro ainda oculto; dias revelados e eventos confirmados permanecem intactos.
          </p>
          <label htmlFor="simulation-settings-confirm-reserved-future">
            <input
              id="simulation-settings-confirm-reserved-future"
              type="checkbox"
              checked={confirmReservedFutureDiscard}
              disabled={isApplyPending}
              onChange={(event) =>
                onConfirmReservedFutureDiscardChange(event.currentTarget.checked)
              }
            />
            Confirmo o descarte somente dos dias ocultos reservados.
          </label>
        </section>
      ) : (
        <p className="simulation-settings-next-day-status" role="status">
          Não existe futuro reservado. Os novos valores passam a valer a partir do próximo dia.
        </p>
      )}

      {applyError ? (
        <p className="simulation-settings-apply-error" role="alert">
          {applyError}
        </p>
      ) : null}

      <div className="simulation-settings-review-actions">
        <button type="button" disabled={isApplyPending} onClick={onBack}>
          Voltar e editar
        </button>
        <button type="button" className="primary" disabled={!canApply} onClick={handleApply}>
          {isApplyPending ? "Aplicando..." : "Aplicar alterações"}
        </button>
      </div>
    </section>
  );
}
