import type { GuideTopicId } from "../../guide/guideTypes";
import type {
  AssetSettingsDraftField,
  SettingsFieldAssessment,
  SimulationSettingsReview,
} from "../simulationSettingsDraft";
import type { AssetSettingsCardViewModel, SettingsFieldViewModel } from "../simulationSettingsViewModel";
import { formatPercentageNumber } from "../percentageNumberFormatter";

export interface SimulationAssetSettingsCardProps {
  asset: AssetSettingsCardViewModel;
  draft: {
    volatilityAnnualPercent: string;
    driftAnnualPercent: string;
  };
  review: SimulationSettingsReview;
  disabled?: boolean;
  onFieldChange: (field: AssetSettingsDraftField, value: string) => void;
  onRestoreField: (field: AssetSettingsDraftField) => void;
  onOpenTopic: (topicId: GuideTopicId) => void;
}

export function SimulationAssetSettingsCard({
  asset,
  draft,
  review,
  disabled = false,
  onFieldChange,
  onRestoreField,
  onOpenTopic,
}: SimulationAssetSettingsCardProps) {
  return (
    <article className="simulation-asset-settings-card" data-ticker={asset.ticker}>
      <header className="simulation-asset-settings-card-header">
        <div>
          <p className="eyebrow">{asset.assetClass === "etf" ? "ETF sintético" : "Ação sintética"}</p>
          <h3>{asset.ticker}</h3>
          <p>{asset.name}</p>
        </div>
        <span className="simulation-settings-usage-label">
          {asset.isUsed ? "Em uso nesta simulação" : "Ainda não usado nesta simulação"}
        </span>
      </header>

      <div className="simulation-asset-settings-fields">
        <AssetPercentField
          ticker={asset.ticker}
          field="volatilityAnnualPercent"
          label="Volatilidade anual"
          values={asset.volatilityAnnual}
          value={draft.volatilityAnnualPercent}
          assessment={findAssessment(review, `1:${asset.ticker}:volatilityAnnual`)}
          description="Controla a intensidade das oscilações futuras do ativo sintético."
          consequence="Volatilidade anual → novos preços, opções e caminhos de risco → a partir do próximo dia."
          topicId="asset-volatility-annual"
          disabled={disabled}
          onChange={(value) => onFieldChange("volatilityAnnualPercent", value)}
          onRestore={() => onRestoreField("volatilityAnnualPercent")}
          onOpenTopic={onOpenTopic}
        />
        <AssetPercentField
          ticker={asset.ticker}
          field="driftAnnualPercent"
          label="Tendência anual"
          values={asset.driftAnnual}
          value={draft.driftAnnualPercent}
          assessment={findAssessment(review, `1:${asset.ticker}:driftAnnual`)}
          description="Orienta a direção média dos próximos preços sem determinar cada resultado."
          consequence="Tendência anual → novos fechamentos e projeções → a partir do próximo dia."
          topicId="asset-drift-annual"
          disabled={disabled}
          onChange={(value) => onFieldChange("driftAnnualPercent", value)}
          onRestore={() => onRestoreField("driftAnnualPercent")}
          onOpenTopic={onOpenTopic}
        />
      </div>
    </article>
  );
}

interface AssetPercentFieldProps {
  ticker: string;
  field: AssetSettingsDraftField;
  label: string;
  values: SettingsFieldViewModel;
  value: string;
  assessment: SettingsFieldAssessment;
  description: string;
  consequence: string;
  topicId: GuideTopicId;
  disabled: boolean;
  onChange: (value: string) => void;
  onRestore: () => void;
  onOpenTopic: (topicId: GuideTopicId) => void;
}

function AssetPercentField({
  ticker,
  field,
  label,
  values,
  value,
  assessment,
  description,
  consequence,
  topicId,
  disabled,
  onChange,
  onRestore,
  onOpenTopic,
}: AssetPercentFieldProps) {
  const fieldSlug = field === "volatilityAnnualPercent" ? "volatility-annual" : "drift-annual";
  const baseId = `simulation-settings-${slugify(ticker)}-${fieldSlug}`;
  const descriptionId = `${baseId}-description`;
  const valuesId = `${baseId}-values`;
  const consequenceId = `${baseId}-consequence`;
  const assessmentId = `${baseId}-assessment`;
  const describedBy = [
    descriptionId,
    valuesId,
    consequenceId,
    assessment.kind === "valid" ? null : assessmentId,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <section className={`simulation-settings-field is-${assessment.kind}`}>
      <div className="simulation-settings-field-heading">
        <label htmlFor={`${baseId}-input`}>
          <span>{label}</span>
          <span className="simulation-settings-field-unit">%</span>
        </label>
        <button
          type="button"
          className="simulation-settings-topic-link"
          aria-label={`Entenda este valor: ${label.toLocaleLowerCase("pt-BR")}`}
          onClick={() => onOpenTopic(topicId)}
        >
          Entenda este valor
        </button>
      </div>
      <p id={descriptionId}>{description}</p>
      <dl id={valuesId} className="simulation-settings-value-context">
        <div>
          <dt>Valor vigente</dt>
          <dd>{formatPercentageNumber(values.currentPercent)}</dd>
        </div>
        <div>
          <dt>Padrão da aplicação</dt>
          <dd>{formatPercentageNumber(values.defaultPercent)}</dd>
        </div>
      </dl>
      <div className="simulation-settings-input-row">
        <span className="simulation-settings-input-label">Novo valor</span>
        <div className="simulation-settings-input-control">
          <input
            id={`${baseId}-input`}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={value}
            disabled={disabled}
            aria-invalid={assessment.kind === "error"}
            aria-describedby={describedBy}
            onChange={(event) => onChange(event.currentTarget.value)}
          />
          <span aria-hidden="true">%</span>
        </div>
      </div>
      <p id={consequenceId} className="simulation-settings-consequence">
        {consequence}
      </p>
      {assessment.kind !== "valid" ? (
        <p
          id={assessmentId}
          className={`simulation-settings-assessment is-${assessment.kind}`}
          role={assessment.kind === "error" ? "alert" : "status"}
          aria-live={assessment.kind === "warning" ? "polite" : undefined}
        >
          {assessment.kind === "warning" ? "Alerta educativo: " : "Valor bloqueado: "}
          {assessment.message}
        </p>
      ) : null}
      <button
        type="button"
        className="simulation-settings-restore-action"
        aria-label={`Restaurar padrão de ${ticker} ${label.toLocaleLowerCase("pt-BR")}`}
        disabled={disabled}
        onClick={onRestore}
      >
        Restaurar padrão
      </button>
    </section>
  );
}

function findAssessment(
  review: SimulationSettingsReview,
  key: string,
): SettingsFieldAssessment {
  return review.changes.find((change) => change.key === key)?.assessment ?? { kind: "valid" };
}

function slugify(value: string): string {
  return value.trim().toLocaleLowerCase("en-US").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}
