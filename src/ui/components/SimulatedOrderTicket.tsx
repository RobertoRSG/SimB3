import type { SimulatedOrderSide } from "../../account/accountTypes";
import type { CatalogAsset } from "../../catalog/assetCatalog";
import { formatCurrency } from "../formatters";

export type SimulatedOrderKind = "market" | "limit";

interface SimulatedOrderTicketProps {
  asset: CatalogAsset;
  assets: readonly CatalogAsset[];
  orderKind: SimulatedOrderKind;
  side: SimulatedOrderSide;
  quantity: string;
  price: string;
  isConfigurationLocked?: boolean;
  isSubmitDisabled?: boolean;
  onboardingTargetId?: string;
  onTickerChange: (ticker: string) => void;
  onOrderKindChange: (kind: SimulatedOrderKind) => void;
  onSideChange: (side: SimulatedOrderSide) => void;
  onQuantityChange: (value: string) => void;
  onPriceChange: (value: string) => void;
  onSubmit: () => void;
}

export function SimulatedOrderTicket({
  asset,
  assets,
  orderKind,
  side,
  quantity,
  price,
  isConfigurationLocked = false,
  isSubmitDisabled = false,
  onboardingTargetId,
  onTickerChange,
  onOrderKindChange,
  onSideChange,
  onQuantityChange,
  onPriceChange,
  onSubmit,
}: SimulatedOrderTicketProps) {
  return (
    <section
      className="simulated-order-ticket"
      aria-labelledby="simulated-order-title"
      data-onboarding-target={onboardingTargetId}
    >
      <div>
        <p className="eyebrow">Ordem simulada</p>
        <div className="simulated-order-ticker">
          <select
            className="simulated-order-ticker-select"
            aria-label="Trocar ativo da ordem"
            disabled={isConfigurationLocked}
            value={asset.ticker}
            onChange={(event) => onTickerChange(event.currentTarget.value)}
          >
            {assets.map((item) => (
              <option key={item.ticker} value={item.ticker}>
                {item.ticker} — {formatCurrency(item.syntheticPrice)}
              </option>
            ))}
          </select>
          <h2 id="simulated-order-title" className="sr-only">{asset.ticker}</h2>
        </div>
        <p className="muted">
          Preço sintético sugerido: {formatCurrency(asset.syntheticPrice)}. Não envia ordens reais.
        </p>
      </div>

      <div className="segmented-control" aria-label="Modalidade da ordem">
        <button
          type="button"
          className={orderKind === "market" ? "active" : ""}
          disabled={isConfigurationLocked}
          onClick={() => onOrderKindChange("market")}
        >
          Mercado
        </button>
        <button
          type="button"
          className={orderKind === "limit" ? "active" : ""}
          disabled={isConfigurationLocked}
          onClick={() => onOrderKindChange("limit")}
        >
          Limitada
        </button>
      </div>

      <div className="segmented-control" aria-label="Lado da ordem">
        <button
          type="button"
          className={side === "buy" ? "active" : ""}
          disabled={isConfigurationLocked}
          onClick={() => onSideChange("buy")}
        >
          Comprar
        </button>
        <button
          type="button"
          className={side === "sell" ? "active" : ""}
          disabled={isConfigurationLocked}
          onClick={() => onSideChange("sell")}
        >
          Vender
        </button>
      </div>

      <label className="ticket-field">
        Quantidade
        <input
          value={quantity}
          disabled={isConfigurationLocked}
          inputMode="decimal"
          onChange={(event) => onQuantityChange(event.target.value)}
        />
      </label>

      <label className="ticket-field">
        {orderKind === "limit" ? "Preco limite" : "Fechamento confirmado"}
        <input
          value={price}
          inputMode="decimal"
          disabled={isConfigurationLocked}
          readOnly={orderKind === "market"}
          onChange={(event) => onPriceChange(event.target.value)}
        />
      </label>

      <button type="button" disabled={isSubmitDisabled} onClick={onSubmit}>
        {orderKind === "limit" ? "Enviar ordem limitada" : "Enviar ordem simulada"}
      </button>
    </section>
  );
}
