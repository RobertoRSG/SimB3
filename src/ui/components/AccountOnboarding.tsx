import type { CatalogAsset } from "../../catalog/assetCatalog";
import { ASSET_REFERENCE_PRICE_DATE } from "../../catalog/initialAssetPrices";
import { formatCurrency } from "../formatters";
import { GuideTopicLink, type OpenGuideTopic } from "./GuideTopicLink";

interface AccountOnboardingProps {
  initialCapital: string;
  assets: readonly CatalogAsset[];
  selectedTicker: string;
  initialAssetPriceInputs: Readonly<Record<string, string>>;
  onInitialCapitalChange: (value: string) => void;
  onTickerChange: (ticker: string) => void;
  onInitialAssetPriceChange: (ticker: string, value: string) => void;
  onRestoreReferencePrice: (ticker: string) => void;
  onStart: () => void;
  onOpenGuideTopic?: OpenGuideTopic;
}

export function AccountOnboarding({
  initialCapital,
  assets,
  selectedTicker,
  initialAssetPriceInputs,
  onInitialCapitalChange,
  onTickerChange,
  onInitialAssetPriceChange,
  onRestoreReferencePrice,
  onStart,
  onOpenGuideTopic,
}: AccountOnboardingProps) {
  return (
    <section className="account-onboarding" aria-labelledby="account-onboarding-title">
      <div>
        <p className="eyebrow">Simulador operacional</p>
        <h2 id="account-onboarding-title">Quanto voce quer simular?</h2>
        <p className="muted">
          Defina um capital ficticio para montar uma carteira e testar decisoes sem ordens reais.
        </p>
      </div>

      <div className="account-onboarding-config-grid">
        <label className="account-onboarding-field">
          Capital inicial
          <input
            inputMode="decimal"
            value={initialCapital}
            onChange={(event) => onInitialCapitalChange(event.target.value)}
          />
        </label>

        <fieldset className="account-onboarding-price-editor">
          <legend>Preço inicial de cada ativo</legend>
          <div className="account-onboarding-price-controls">
            <label>
              Ativo
              <select
                aria-label="Ativo para configurar"
                value={selectedTicker}
                onChange={(event) => onTickerChange(event.currentTarget.value)}
              >
                {assets.map((asset) => (
                  <option value={asset.ticker} key={asset.ticker}>
                    {asset.ticker}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Preço inicial
              <input
                aria-label={`Preço inicial de ${selectedTicker}`}
                inputMode="decimal"
                value={initialAssetPriceInputs[selectedTicker] ?? ""}
                onChange={(event) =>
                  onInitialAssetPriceChange(selectedTicker, event.currentTarget.value)
                }
              />
            </label>
          </div>
          <div className="account-onboarding-reference-row">
            <small>
              Referência de fechamento: {formatReferenceDate(ASSET_REFERENCE_PRICE_DATE)}
            </small>
            <button
              type="button"
              className="secondary-button"
              onClick={() => onRestoreReferencePrice(selectedTicker)}
            >
              Restaurar referência de {selectedTicker}
            </button>
          </div>
        </fieldset>
      </div>

      <div className="account-onboarding-price-ribbon" aria-label="Preços iniciais configurados">
        {assets.map((asset) => (
          <button
            type="button"
            key={asset.ticker}
            aria-pressed={asset.ticker === selectedTicker}
            onClick={() => onTickerChange(asset.ticker)}
          >
            <strong>{asset.ticker}</strong>
            <span>{formatInputPrice(initialAssetPriceInputs[asset.ticker])}</span>
          </button>
        ))}
      </div>

      <p className="account-onboarding-price-note">
        Estes valores são apenas o ponto de partida do estudo. Depois de iniciar, o mercado
        segue uma trajetória sintética e os preços iniciais ficam congelados nesta simulação.
      </p>

      <button type="button" onClick={onStart}>
        Iniciar carteira simulada
      </button>
      {onOpenGuideTopic ? (
        <GuideTopicLink topicId="synthetic-market" onOpen={onOpenGuideTopic}>
          Guia e configurações
        </GuideTopicLink>
      ) : null}
    </section>
  );
}

function formatInputPrice(value: string | undefined): string {
  if (!value) return "—";
  const parsed = Number(value.replace(",", "."));
  return Number.isFinite(parsed) && parsed > 0 ? formatCurrency(parsed) : "Valor inválido";
}

function formatReferenceDate(value: string): string {
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}
