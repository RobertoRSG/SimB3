import { useEffect, useRef } from "react";
import type { SimulationAssumptionRevision } from "../../assumptions/assumptionTypes";
import type { GuideTopicId } from "../../guide/guideTypes";
import {
  discardSimulationSettingsDraft,
  restoreSimulationSettingsDraftField,
  updateSimulationSettingsDraft,
  updateSimulationSettingsDraftRiskFreeRate,
  type SettingsFieldAssessment,
  type SimulationSettingsDraft,
  type SimulationSettingsReview,
} from "../simulationSettingsDraft";
import type { SimulationSettingsViewModel } from "../simulationSettingsViewModel";
import { formatPercentageNumber } from "../percentageNumberFormatter";
import { SimulationAssetSettingsCard } from "./SimulationAssetSettingsCard";
import { SimulationSettingsPendingBar } from "./SimulationSettingsPendingBar";

export interface SimulationSettingsEditorProps {
  viewModel: SimulationSettingsViewModel;
  initialRevision: SimulationAssumptionRevision;
  currentRevision: SimulationAssumptionRevision;
  draft: SimulationSettingsDraft;
  review: SimulationSettingsReview;
  onDraftChange: (draft: SimulationSettingsDraft) => void;
  onOpenTopic: (topicId: GuideTopicId) => void;
  onReview: () => void;
}

export function SimulationSettingsEditor({
  viewModel,
  initialRevision,
  currentRevision,
  draft,
  review,
  onDraftChange,
  onOpenTopic,
  onReview,
}: SimulationSettingsEditorProps) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const rateAssessment = findAssessment(review, "0:riskFreeRate");
  const rateBaseId = "simulation-settings-risk-free-rate";
  const rateDescribedBy = [
    `${rateBaseId}-description`,
    `${rateBaseId}-values`,
    `${rateBaseId}-consequence`,
    rateAssessment.kind === "valid" ? null : `${rateBaseId}-assessment`,
  ]
    .filter(Boolean)
    .join(" ");
  const disabled = !viewModel.canEdit;

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  const renderAssetCard = (asset: SimulationSettingsViewModel["usedAssets"][number]) => {
    const assetDraft = draft.assets[asset.ticker];
    if (!assetDraft) return null;
    return (
      <SimulationAssetSettingsCard
        key={asset.ticker}
        asset={asset}
        draft={assetDraft}
        review={review}
        disabled={disabled}
        onFieldChange={(field, value) =>
          onDraftChange(updateSimulationSettingsDraft(draft, asset.ticker, field, value))
        }
        onRestoreField={(field) =>
          onDraftChange(
            restoreSimulationSettingsDraftField(draft, initialRevision, asset.ticker, field),
          )
        }
        onOpenTopic={onOpenTopic}
      />
    );
  };

  return (
    <section className="simulation-settings-editor" aria-labelledby="simulation-settings-editor-title">
      <header className="simulation-settings-editor-header">
        <p className="eyebrow">Configurar minha simulação</p>
        <h1 id="simulation-settings-editor-title" ref={titleRef} tabIndex={-1}>
          Valores usados nos próximos cálculos
        </h1>
        <p>
          Simulação {viewModel.simulationName} · dia confirmado {viewModel.currentDay}
        </p>
      </header>

      <aside className="simulation-settings-scope-notice" role="note">
        Estas configurações pertencem somente a esta simulação. As alterações não
        modificam outras simulações e não recalculam dias já confirmados.
      </aside>

      {!viewModel.canEdit ? (
        <p className="simulation-settings-edit-lock" role="status">
          Pause o playback para editar estes valores.
        </p>
      ) : null}

      <section className={`simulation-settings-rate-card is-${rateAssessment.kind}`}>
        <div className="simulation-settings-field-heading">
          <div>
            <p className="eyebrow">Primeiro valor</p>
            <label htmlFor={`${rateBaseId}-input`}>
              <span>Taxa de juros</span>
              <span className="simulation-settings-field-unit">%</span>
            </label>
          </div>
          <button
            type="button"
            className="simulation-settings-topic-link"
            aria-label="Entenda este valor: taxa de juros"
            onClick={() => onOpenTopic("risk-free-rate")}
          >
            Entenda este valor
          </button>
        </div>
        <p id={`${rateBaseId}-description`}>
          Taxa anual informada manualmente. Ela participa principalmente da precificação teórica
          de opções e não é atualizada automaticamente pela Selic.
        </p>
        <dl id={`${rateBaseId}-values`} className="simulation-settings-value-context">
          <div>
            <dt>Valor vigente</dt>
            <dd>{formatPercentageNumber(viewModel.riskFreeRate.currentPercent)}</dd>
          </div>
          <div>
            <dt>Padrão da aplicação</dt>
            <dd>{formatPercentageNumber(viewModel.riskFreeRate.defaultPercent)}</dd>
          </div>
        </dl>
        <div className="simulation-settings-input-row">
          <span className="simulation-settings-input-label">Novo valor</span>
          <div className="simulation-settings-input-control">
            <input
              id={`${rateBaseId}-input`}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={draft.riskFreeRatePercent}
              disabled={disabled}
              aria-invalid={rateAssessment.kind === "error"}
              aria-describedby={rateDescribedBy}
              onChange={(event) =>
                onDraftChange(
                  updateSimulationSettingsDraftRiskFreeRate(draft, event.currentTarget.value),
                )
              }
            />
            <span aria-hidden="true">%</span>
          </div>
        </div>
        <p id={`${rateBaseId}-consequence`} className="simulation-settings-consequence">
          Taxa de juros → novas cotações teóricas de opções e projeções de risco → a partir
          do próximo dia.
        </p>
        {rateAssessment.kind !== "valid" ? (
          <p
            id={`${rateBaseId}-assessment`}
            className={`simulation-settings-assessment is-${rateAssessment.kind}`}
            role={rateAssessment.kind === "error" ? "alert" : "status"}
            aria-live={rateAssessment.kind === "warning" ? "polite" : undefined}
          >
            {rateAssessment.kind === "warning" ? "Alerta educativo: " : "Valor bloqueado: "}
            {rateAssessment.message}
          </p>
        ) : null}
        <button
          type="button"
          className="simulation-settings-restore-action"
          aria-label="Restaurar padrão da taxa de juros"
          disabled={disabled}
          onClick={() =>
            onDraftChange(
              restoreSimulationSettingsDraftField(
                draft,
                initialRevision,
                null,
                "riskFreeRatePercent",
              ),
            )
          }
        >
          Restaurar padrão
        </button>
      </section>

      <section className="simulation-settings-used-assets" aria-labelledby="simulation-settings-used-title">
        <div className="simulation-settings-section-heading">
          <p className="eyebrow">Ativos usados</p>
          <h2 id="simulation-settings-used-title">Ativos presentes nesta simulação</h2>
        </div>
        {viewModel.usedAssets.length > 0 ? (
          <div className="simulation-settings-asset-cards">
            {viewModel.usedAssets.map(renderAssetCard)}
          </div>
        ) : (
          <p>Nenhum ativo foi usado nesta simulação ainda.</p>
        )}
      </section>

      <details className="simulation-settings-all-assets">
        <summary>Ver todos os ativos sintéticos</summary>
        <p>
          Estes ativos ainda não aparecem no estudo atual, mas podem ser preparados para usos futuros.
        </p>
        <div className="simulation-settings-asset-cards">
          {viewModel.otherAssets.map(renderAssetCard)}
        </div>
      </details>

      <SimulationSettingsPendingBar
        pendingCount={review.changes.length}
        hasErrors={review.hasErrors}
        canEdit={viewModel.canEdit}
        onDiscard={() =>
          onDraftChange(discardSimulationSettingsDraft(draft, currentRevision))
        }
        onReview={onReview}
      />
    </section>
  );
}

function findAssessment(
  review: SimulationSettingsReview,
  key: string,
): SettingsFieldAssessment {
  return review.changes.find((change) => change.key === key)?.assessment ?? { kind: "valid" };
}
