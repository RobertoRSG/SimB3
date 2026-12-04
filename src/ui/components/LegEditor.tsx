import { createOptionLeg, createStockLeg } from "../../domain/factories";
import type { AssetClass, Leg, Portfolio, Side } from "../../domain/types";
import { formatCurrency } from "../formatters";

interface LegEditorProps {
  portfolio: Portfolio;
  onChange: (portfolio: Portfolio) => void;
}

const assetClassLabels: Record<AssetClass, string> = {
  stock: "Ação",
  etf: "ETF",
  call: "Call",
  put: "Put",
};

export function LegEditor({ portfolio, onChange }: LegEditorProps) {
  const updateLeg = (legId: string, patch: Partial<Leg>) => {
    onChange({
      ...portfolio,
      updatedAt: new Date().toISOString(),
      legs: portfolio.legs.map((leg) => (leg.id === legId ? { ...leg, ...patch } : leg)),
    });
  };

  const addLeg = (assetClass: "stock" | "call" | "put") => {
    const leg = assetClass === "stock" ? createStockLeg() : createOptionLeg(assetClass);

    onChange({
      ...portfolio,
      updatedAt: new Date().toISOString(),
      legs: [...portfolio.legs, leg],
    });
  };

  const removeLeg = (legId: string) => {
    onChange({
      ...portfolio,
      updatedAt: new Date().toISOString(),
      legs: portfolio.legs.filter((leg) => leg.id !== legId),
    });
  };

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Carteira</p>
          <h2>{portfolio.name}</h2>
          <p className="muted">
            Monte as pernas da operação. Para ações, o preço utilizado é o preço do ativo. Para
            opções, é o prêmio pago ou recebido.
          </p>
          <p className="field-hint">
            Strike é o preço de exercício. O preço teórico é calculado pelo modelo para calls e
            puts.
          </p>
        </div>
        <div className="button-row">
          <button
            type="button"
            aria-label="Adicionar ação"
            title="Adicionar ação"
            onClick={() => addLeg("stock")}
          >
            Ação
          </button>
          <button
            type="button"
            aria-label="Adicionar call"
            title="Adicionar call"
            onClick={() => addLeg("call")}
          >
            Call
          </button>
          <button
            type="button"
            aria-label="Adicionar put"
            title="Adicionar put"
            onClick={() => addLeg("put")}
          >
            Put
          </button>
        </div>
      </div>

      <div className="legs-table">
        <div className="leg-row leg-row-header">
          <span>Ativo</span>
          <span>Operação</span>
          <span>Quantidade</span>
          <span>Preço utilizado / Prêmio</span>
          <span>Strike</span>
          <span>Dias até venc.</span>
          <span>Volatilidade</span>
          <span>Preço teórico</span>
          <span />
        </div>

        {portfolio.legs.map((leg) => (
          <div className="leg-row" key={leg.id}>
            <label>
              <span className="sr-only">Classe do ativo</span>
              <select
                value={leg.assetClass}
                onChange={(event) => {
                  const assetClass = event.target.value as AssetClass;
                  updateLeg(leg.id, optionDefaultsForAssetClass(leg, assetClass));
                }}
              >
                {Object.entries(assetClassLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="sr-only">Operação de compra ou venda</span>
              <select
                value={leg.side}
                onChange={(event) => updateLeg(leg.id, { side: event.target.value as Side })}
              >
                <option value="buy">Compra</option>
                <option value="sell">Venda</option>
              </select>
            </label>
            <label>
              <span className="sr-only">Quantidade</span>
              <input
                min="1"
                type="number"
                value={leg.quantity}
                onChange={(event) => updateLeg(leg.id, { quantity: Number(event.target.value) })}
              />
            </label>
            <label>
              <span className="sr-only">Preço utilizado ou prêmio</span>
              <input
                min="0"
                step="0.01"
                type="number"
                value={entryPriceInputValue(leg)}
                onChange={(event) => updateLeg(leg.id, entryPricePatch(leg, event.target.value))}
              />
            </label>
            <label>
              <span className="sr-only">Strike</span>
              <input
                aria-label="Strike da opção"
                disabled={!isOptionAssetClass(leg.assetClass)}
                min="0"
                step="0.01"
                title="Preço de exercício usado para calls e puts."
                type="number"
                value={leg.strike ?? ""}
                onChange={(event) =>
                  updateLeg(leg.id, { strike: numberOrNull(event.target.value) })
                }
              />
            </label>
            <label>
              <span className="sr-only">Dias até vencimento</span>
              <input
                aria-label="Dias até o vencimento"
                disabled={!isOptionAssetClass(leg.assetClass)}
                min="0"
                title="Quantidade de dias restantes para a opção vencer."
                type="number"
                value={leg.expirationDays ?? ""}
                onChange={(event) =>
                  updateLeg(leg.id, { expirationDays: numberOrNull(event.target.value) })
                }
              />
            </label>
            <label>
              <span className="sr-only">Volatilidade</span>
              <input
                disabled={!isOptionAssetClass(leg.assetClass)}
                min="0"
                step="0.01"
                type="number"
                value={leg.volatility ?? ""}
                onChange={(event) =>
                  updateLeg(leg.id, { volatility: numberOrNull(event.target.value) })
                }
              />
            </label>
            <output
              className="readonly-value"
              title={
                leg.theoreticalPrice === null
                  ? "Preço teórico não se aplica a ações ou ETFs."
                  : "Preço teórico recalculado para esta opção."
              }
            >
              {leg.theoreticalPrice === null ? "-" : formatCurrency(leg.theoreticalPrice)}
            </output>
            <button
              aria-label="Remover perna"
              className="icon-button"
              title="Remover perna"
              type="button"
              onClick={() => removeLeg(leg.id)}
            >
              x
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

function optionDefaultsForAssetClass(leg: Leg, assetClass: AssetClass): Partial<Leg> {
  if (!isOptionAssetClass(assetClass)) {
    return {
      assetClass,
      entryPrice: leg.manualPriceOverride ?? leg.entryPrice,
      strike: null,
      expirationDays: null,
      volatility: null,
      theoreticalPrice: null,
      manualPriceOverride: null,
    };
  }

  return {
    assetClass,
    strike: leg.strike ?? (assetClass === "call" ? 34 : 30),
    expirationDays: leg.expirationDays ?? 30,
    volatility: leg.volatility ?? 0.28,
  };
}

function isOptionAssetClass(assetClass: AssetClass): assetClass is "call" | "put" {
  return assetClass === "call" || assetClass === "put";
}

function numberOrNull(value: string): number | null {
  return value === "" ? null : Number(value);
}

function entryPriceInputValue(leg: Leg): number | string {
  if (isOptionAssetClass(leg.assetClass)) {
    return leg.manualPriceOverride ?? leg.entryPrice;
  }

  return leg.entryPrice;
}

function entryPricePatch(leg: Leg, value: string): Partial<Leg> {
  const entryPrice = Number(value);

  if (isOptionAssetClass(leg.assetClass)) {
    const manualPriceOverride = numberOrNull(value);

    return {
      manualPriceOverride,
      entryPrice: manualPriceOverride ?? leg.theoreticalPrice ?? leg.entryPrice,
    };
  }

  return { entryPrice };
}
