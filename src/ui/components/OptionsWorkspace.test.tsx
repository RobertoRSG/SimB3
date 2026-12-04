import { readFileSync } from "node:fs";
import type { ReactElement, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type {
  OptionContractViewModel,
  OptionsMarketViewModel,
} from "../optionsMarketViewModel";
import { OptionOrderTicket } from "./OptionOrderTicket";
import { OptionsChainGrid } from "./OptionsChainGrid";
import { OptionsWorkspace } from "./OptionsWorkspace";

const uncoveredCall: OptionContractViewModel = {
  contractId: "call-30",
  quoteId: "quote-call-30",
  code: "PETR4C3000",
  type: "call",
  marketPriceValue: 2.25,
  marketPrice: "R$ 2,25",
  theoreticalPrice: "R$ 2,10",
  premiumDifference: "R$ 0,15",
  intrinsicValue: "R$ 2,00",
  timeValue: "R$ 0,25",
  delta: "0,60",
  theta: "-0,03",
  volatility: "30,00%",
  moneyness: "ITM",
  positionQuantity: -3,
  position: "-3",
  coverage: {
    kind: "uncovered",
    coveredQuantity: 0,
    uncoveredQuantity: 3,
    detail: "Sem ativo-base ou opção compatível.",
  },
  hasUncoveredExposure: true,
};

const put: OptionContractViewModel = {
  ...uncoveredCall,
  contractId: "put-30",
  quoteId: "quote-put-30",
  code: "PETR4O3000",
  type: "put",
  marketPriceValue: 1.5,
  marketPrice: "R$ 1,50",
  theoreticalPrice: "R$ 1,42",
  premiumDifference: "R$ 0,08",
  intrinsicValue: "R$ 0,00",
  timeValue: "R$ 1,50",
  delta: "-0,40",
  positionQuantity: 2,
  position: "+2",
  coverage: null,
  hasUncoveredExposure: false,
};

const viewModel: OptionsMarketViewModel = {
  underlyingTicker: "PETR4",
  underlyingPrice: "R$ 32,00",
  expirationDay: 35,
  daysToExpiration: 30,
  volatility: "30,00%",
  cashBalance: "R$ 12.345,67",
  uncoveredCount: 1,
  netPosition: "-2",
  averageDelta: "0,27",
  rows: [{ strikeValue: 30, strike: "R$ 30,00", call: uncoveredCall, put }],
};

describe("OptionsWorkspace", () => {
  it("shows each contract Delta in the chain without repeating a neutral coverage badge", () => {
    const markup = renderToStaticMarkup(
      <OptionsChainGrid rows={viewModel.rows} mobileSide="call" onTrade={() => {}} />,
    );

    expect(markup).toContain("<dt>Delta</dt><dd>0,60</dd>");
    expect(markup).toContain("<dt>Delta</dt><dd>-0,40</dd>");
    expect(markup).toContain('aria-label="Posição -3"');
    expect(markup).toContain('aria-label="Posição +2"');
    expect(markup).toContain("Descoberta");
    expect(markup).not.toContain("Sem posição vendida");
  });

  it("renders a focused options home broker with mirrored chain, details, ticket and risk", () => {
    const markup = renderToStaticMarkup(
      <OptionsWorkspace
        viewModel={viewModel}
        availableUnderlyings={["PETR4", "VALE3"]}
        availableExpirations={[35, 65]}
        selectedMoneyness="all"
        selectedStrike="all"
        selectedContractId={uncoveredCall.contractId}
        orderSide="sell"
        orderQuantity="10"
        projectedOrderCoverage={uncoveredCall.coverage}
        onBackToMarket={() => {}}
        onUnderlyingChange={() => {}}
        onExpirationChange={() => {}}
        onMoneynessChange={() => {}}
        onStrikeChange={() => {}}
        onSelectContract={() => {}}
        onOrderSideChange={() => {}}
        onOrderQuantityChange={() => {}}
        onSubmitOrder={() => {}}
        onOpenGuideTopic={vi.fn()}
      />,
    );

    expect(markup).toContain("Mercado de opções");
    expect(markup).toContain("Voltar ao mercado");
    expect(markup).toContain("options-metric-strip");
    expect(markup).toContain("Vencimento");
    expect(markup).toContain("30 dias");
    expect(markup).toContain("Posição líquida");
    expect(markup).toContain("Delta médio");
    expect(markup).toContain("0,27");
    expect(markup).toContain("Saldo disponível:");
    expect(markup).toContain("R$ 12.345,67");
    expect(markup).toContain("CALLS");
    expect(markup).toContain("STRIKE");
    expect(markup).toContain("PUTS");
    expect(markup).toContain("PETR4C3000");
    expect(markup).toContain("Mercado");
    expect(markup).toContain("Teórico");
    expect(markup).toContain("Dif. p/ teórico");
    expect(markup).toContain('aria-label="Strike"');
    expect(markup).toContain("Todos os strikes");
    expect(markup).toContain("Descoberta");
    expect(markup).toContain("Valor intrínseco");
    expect(markup).toContain("Valor temporal");
    expect(markup).toContain("Delta");
    expect(markup).toContain("Theta");
    expect(markup).toContain("Total estimado");
    expect(markup).toContain("R$ 22,50");
    expect(markup).toContain("Efeito na posição");
    expect(markup).toContain("-13");
    expect(markup).toContain('role="alert"');
    expect(markup).toContain("sem margem ou garantia");
    expect(markup).toContain("Alternar lado da cadeia");
    expect(markup).not.toContain("Gráfico operacional");
    expect(markup).not.toContain("Timeline operacional");
    expect(markup).toContain(">Guia e configuracoes<");
    expect(markup).toContain("option-chain");
    expect(markup).toContain("option-theoretical-market-price");
    expect(markup).toContain("option-intrinsic-time-value");
    expect(markup).toContain("option-delta-theta");
    expect(markup).toContain("option-coverage");
    expect(markup).toContain("option-exercise-expiration");
    expect(markup).toContain("option-moneyness");
    expect(markup).not.toContain("synthetic-book-volume");
  });

  it("wires the explicit strike filter without replacing moneyness", () => {
    const source = readFileSync(new URL("./OptionsWorkspace.tsx", import.meta.url), "utf8");

    expect(source).toContain("selectedStrike");
    expect(source).toContain("onStrikeChange");
    expect(source).toMatch(/aria-label="Strike"/);
    expect(source).toMatch(/onStrikeChange\(event\.currentTarget\.value === "all"/);
    expect(source).toContain("selectedMoneyness");
    expect(source).toContain("onMoneynessChange");
  });

  it("filters moneyness per call and put cell without mutating the view model", () => {
    const callOtm = {
      ...uncoveredCall,
      contractId: "call-35-otm",
      code: "CALL35OTM",
      moneyness: "OTM" as const,
    };
    const putItm = {
      ...put,
      contractId: "put-35-itm",
      code: "PUT35ITM",
      moneyness: "ITM" as const,
    };
    const mixedViewModel: OptionsMarketViewModel = {
      ...viewModel,
      rows: [
        {
          strikeValue: 30,
          strike: "R$ 30,00",
          call: { ...uncoveredCall, code: "CALL30ITM", moneyness: "ITM" },
          put: { ...put, code: "PUT30OTM", moneyness: "OTM" },
        },
        { strikeValue: 35, strike: "R$ 35,00", call: callOtm, put: putItm },
      ],
    };
    const snapshot = structuredClone(mixedViewModel);

    const itmMarkup = renderFilteredWorkspace(mixedViewModel, "ITM");
    expect(itmMarkup).toContain("CALL30ITM");
    expect(itmMarkup).toContain("PUT35ITM");
    expect(itmMarkup).not.toContain("PUT30OTM");
    expect(itmMarkup).not.toContain("CALL35OTM");

    const otmMarkup = renderFilteredWorkspace(mixedViewModel, "OTM");
    expect(otmMarkup).toContain("PUT30OTM");
    expect(otmMarkup).toContain("CALL35OTM");
    expect(otmMarkup).not.toContain("CALL30ITM");
    expect(otmMarkup).not.toContain("PUT35ITM");
    expect(mixedViewModel).toEqual(snapshot);
  });

  it("wires trade actions and controlled ticket callbacks", () => {
    const onTrade = vi.fn();
    const chain = OptionsChainGrid({ rows: viewModel.rows, mobileSide: "call", onTrade });
    const buyButton = findElement(chain, (element) =>
      element.type === "button" && element.props["aria-label"] === "Comprar PETR4C3000",
    );
    buyButton.props.onClick();
    expect(onTrade).toHaveBeenCalledWith("call-30", "buy");

    const onSideChange = vi.fn();
    const onQuantityChange = vi.fn();
    const onSubmit = vi.fn();
    const ticket = OptionOrderTicket({
      contract: uncoveredCall,
      daysToExpiration: 30,
      side: "sell",
      quantity: "10",
      projectedOrderCoverage: uncoveredCall.coverage,
      onSideChange,
      onQuantityChange,
      onSubmit,
    });
    findElement(ticket, (element) => element.type === "select").props.onChange({
      currentTarget: { value: "buy" },
    });
    findElement(ticket, (element) => element.type === "input").props.onChange({
      currentTarget: { value: "4" },
    });
    findElement(ticket, (element) => element.type === "form").props.onSubmit({ preventDefault() {} });
    expect(onSideChange).toHaveBeenCalledWith("buy");
    expect(onQuantityChange).toHaveBeenCalledWith("4");
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it("warns for a projected uncovered sale opened from zero", () => {
    const markup = renderTicket({
      contract: { ...put, positionQuantity: 0, position: "0", coverage: null },
      side: "sell",
      quantity: "2",
      projectedCoverage: {
        kind: "uncovered",
        coveredQuantity: 0,
        uncoveredQuantity: 2,
        detail: "Sem cobertura.",
      },
    });

    expect(markup).toContain('role="alert"');
    expect(markup).toContain("exposição descoberta");
  });

  it("does not warn while a sale only consumes part of a long position", () => {
    const markup = renderTicket({
      contract: { ...put, positionQuantity: 5, position: "+5", coverage: null },
      side: "sell",
      quantity: "3",
      projectedCoverage: {
        kind: "uncovered",
        coveredQuantity: 0,
        uncoveredQuantity: 1,
        detail: "Não deve ser consultada sem posição vendida.",
      },
    });

    expect(markup).not.toContain('role="alert"');
  });

  it("warns for projected partial coverage after crossing into a short position", () => {
    const markup = renderTicket({
      contract: { ...put, positionQuantity: 1, position: "+1", coverage: null },
      side: "sell",
      quantity: "3",
      projectedCoverage: {
        kind: "partial",
        coveredQuantity: 1,
        uncoveredQuantity: 1,
        detail: "Cobertura parcial projetada.",
      },
    });

    expect(markup).toContain('role="alert"');
    expect(markup).toContain("parcialmente coberta");
  });

  it("never shows the projected sale warning for a buy", () => {
    const markup = renderTicket({
      contract: { ...uncoveredCall, positionQuantity: -3, position: "-3" },
      side: "buy",
      quantity: "1",
      projectedCoverage: {
        kind: "uncovered",
        coveredQuantity: 0,
        uncoveredQuantity: 2,
        detail: "Ainda descoberta.",
      },
    });

    expect(markup).not.toContain('role="alert"');
  });

  it("keeps the chain dense with a sticky heading, internal scroll and a side ticket rail", () => {
    const markup = renderToStaticMarkup(
      <OptionsWorkspace
        viewModel={viewModel}
        availableUnderlyings={["PETR4"]}
        availableExpirations={[35]}
        selectedMoneyness="all"
        selectedStrike="all"
        selectedContractId={null}
        orderSide="buy"
        orderQuantity="1"
        projectedOrderCoverage={null}
        onBackToMarket={() => {}}
        onUnderlyingChange={() => {}}
        onExpirationChange={() => {}}
        onMoneynessChange={() => {}}
        onStrikeChange={() => {}}
        onSelectContract={() => {}}
        onOrderSideChange={() => {}}
        onOrderQuantityChange={() => {}}
        onSubmitOrder={() => {}}
      />,
    );
    expect(markup).toContain("options-market-body");
    expect(markup).toContain("options-ticket-rail");

    const styles = readFileSync(new URL("../../styles.css", import.meta.url), "utf8");
    const headingRule = styles.match(/\.options-chain-heading \{[^}]*\}/)?.[0] ?? "";
    expect(headingRule).toContain("position: sticky");
    const panelRule = styles.match(/\.options-chain-panel \{[^}]*\}/)?.[0] ?? "";
    expect(panelRule).toContain("overflow-y: auto");
    expect(panelRule).toContain("max-height");
    expect(styles).toContain(".options-ticket-rail");
  });

  it("stacks the order ticket vertically so it fits the narrow side rail", () => {
    // Regressao: o drawer de 2 colunas (minmax(0,1.5fr) minmax(280px,...))
    // esmagava as gregas de 4 colunas dentro do rail de 300-360px,
    // quebrando o texto caractere a caractere.
    const styles = readFileSync(new URL("../../styles.css", import.meta.url), "utf8");

    const drawerRule = styles.match(/\.option-order-drawer \{[^}]*\}/)?.[0] ?? "";
    expect(drawerRule).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(drawerRule).not.toContain("minmax(280px");

    const greeksRule = styles.match(/\.option-greeks-grid \{[^}]*\}/)?.[0] ?? "";
    expect(greeksRule).toContain("auto-fit");

    const previewRule = styles.match(/\.option-order-preview \{[^}]*\}/)?.[0] ?? "";
    expect(previewRule).toContain("auto-fit");

    // Lado da ordem segue a convencao B3: comprar verde, vender vermelho.
    const buyRule = styles.match(/\.option-submit-order\.is-buy \{[^}]*\}/)?.[0] ?? "";
    expect(buyRule).toContain("var(--pos");
    const sellRule = styles.match(/\.option-submit-order\.is-sell \{[^}]*\}/)?.[0] ?? "";
    expect(sellRule).toContain("var(--neg");
  });

  it("keeps the mobile chain narrow, keyboard-visible and motion-safe", () => {
    const styles = readFileSync(new URL("../../styles.css", import.meta.url), "utf8");

    expect(styles).toContain(".options-workspace");
    expect(styles).toContain(".options-strike-ladder");
    expect(styles).toContain("grid-template-columns: minmax(0, 1fr) minmax(72px, 0.16fr) minmax(0, 1fr)");
    expect(styles).toContain("grid-template-columns: repeat(6, minmax(0, 1fr))");
    expect(styles).toContain(".options-strike-cell::before");
    expect(styles).toContain("@media (min-width: 1400px)");
    expect(styles).toContain("@media (max-width: 720px)");
    expect(styles).toContain(".options-chain-side.is-mobile-hidden");
    expect(styles).toContain("min-width: 0");
    // clip (nao hidden): hidden desativaria position: sticky nos descendentes.
    expect(styles).toContain("overflow-x: clip");
    expect(styles).toContain(":focus-visible");
    expect(styles).toContain("@media (prefers-reduced-motion: reduce)");

    const focusToken = styles.match(
      /\.options-workspace button:focus-visible,[\s\S]*?outline: 3px solid var\((--[a-z-]+)\);/i,
    )?.[1];
    expect(focusToken).toBeDefined();
    const focusColor = styles.match(
      new RegExp(`${focusToken}: (#[0-9a-f]{6});`, "i"),
    )?.[1];
    expect(focusColor).toBeDefined();
    // Tema escuro: o anel de foco precisa contrastar com as superficies escuras.
    expect(contrastRatio(focusColor!, "#0a0d13")).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(focusColor!, "#12161c")).toBeGreaterThanOrEqual(3);
  });
});

function renderFilteredWorkspace(
  filteredViewModel: OptionsMarketViewModel,
  selectedMoneyness: "ITM" | "OTM",
) {
  return renderToStaticMarkup(
    <OptionsWorkspace
      viewModel={filteredViewModel}
      availableUnderlyings={[filteredViewModel.underlyingTicker]}
      availableExpirations={[filteredViewModel.expirationDay]}
      selectedMoneyness={selectedMoneyness}
      selectedStrike="all"
      selectedContractId={null}
      orderSide="buy"
      orderQuantity="1"
      projectedOrderCoverage={null}
      onBackToMarket={() => {}}
      onUnderlyingChange={() => {}}
      onExpirationChange={() => {}}
      onMoneynessChange={() => {}}
      onStrikeChange={() => {}}
      onSelectContract={() => {}}
      onOrderSideChange={() => {}}
      onOrderQuantityChange={() => {}}
      onSubmitOrder={() => {}}
    />,
  );
}

function contrastRatio(foreground: string, background: string): number {
  const lighter = Math.max(relativeLuminance(foreground), relativeLuminance(background));
  const darker = Math.min(relativeLuminance(foreground), relativeLuminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

function relativeLuminance(hex: string): number {
  const channels = [1, 3, 5].map((index) => Number.parseInt(hex.slice(index, index + 2), 16) / 255);
  const [red, green, blue] = channels.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function renderTicket({
  contract,
  side,
  quantity,
  projectedCoverage,
}: {
  contract: OptionContractViewModel;
  side: "buy" | "sell";
  quantity: string;
  projectedCoverage: NonNullable<OptionContractViewModel["coverage"]> | null;
}) {
  return renderToStaticMarkup(
    <OptionOrderTicket
      contract={contract}
      daysToExpiration={30}
      side={side}
      quantity={quantity}
      projectedOrderCoverage={projectedCoverage}
      onSideChange={() => {}}
      onQuantityChange={() => {}}
      onSubmit={() => {}}
    />,
  );
}

function findElement(
  node: ReactNode,
  predicate: (element: ReactElement<Record<string, unknown>>) => boolean,
): ReactElement<Record<string, any>> {
  if (node && typeof node === "object" && "type" in node && "props" in node) {
    const element = node as ReactElement<Record<string, unknown>>;
    if (predicate(element)) return element as ReactElement<Record<string, any>>;
    if (typeof element.type === "function") {
      try {
        return findElement(
          (element.type as (props: Record<string, unknown>) => ReactNode)(element.props),
          predicate,
        );
      } catch {
        // Continue with already-materialized children when this is not a plain component.
      }
    }
    const children = element.props.children;
    for (const child of Array.isArray(children) ? children : [children]) {
      try {
        return findElement(child, predicate);
      } catch {
        // Continue through siblings until the requested interactive element is found.
      }
    }
  }
  throw new Error("Expected React element was not found.");
}
