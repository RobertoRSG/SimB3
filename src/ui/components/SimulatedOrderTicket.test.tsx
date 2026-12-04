import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ASSET_CATALOG, findCatalogAsset } from "../../catalog/assetCatalog";
import { SimulatedOrderTicket } from "./SimulatedOrderTicket";

describe("SimulatedOrderTicket", () => {
  it("renders a simulated order ticket", () => {
    const asset = findCatalogAsset("PETR4");
    if (!asset) throw new Error("Missing PETR4.");

    const markup = renderToStaticMarkup(
      <SimulatedOrderTicket
        asset={asset}
        assets={ASSET_CATALOG}
        orderKind="market"
        side="buy"
        quantity="100"
        price="32"
        onTickerChange={() => {}}
        onOrderKindChange={() => {}}
        onSideChange={() => {}}
        onQuantityChange={() => {}}
        onPriceChange={() => {}}
        onSubmit={() => {}}
      />,
    );

    expect(markup).toContain("Ordem simulada");
    expect(markup).toContain("PETR4");
    expect(markup).toContain("Fechamento confirmado");
    expect(markup).toContain("readOnly");
    expect(markup).toContain("Enviar ordem simulada");
  });

  it("renders editable limit order mode", () => {
    const asset = findCatalogAsset("PETR4");
    if (!asset) throw new Error("Missing PETR4.");

    const markup = renderToStaticMarkup(
      <SimulatedOrderTicket
        asset={asset}
        assets={ASSET_CATALOG}
        orderKind="limit"
        side="buy"
        quantity="100"
        price="31"
        onTickerChange={() => {}}
        onOrderKindChange={() => {}}
        onSideChange={() => {}}
        onQuantityChange={() => {}}
        onPriceChange={() => {}}
        onSubmit={() => {}}
      />,
    );

    expect(markup).toContain("Limitada");
    expect(markup).toContain("Preco limite");
    expect(markup).not.toContain("readOnly");
    expect(markup).toContain("Enviar ordem limitada");
  });

  it("shows the ticker as a select listing every catalog asset with its synthetic price", () => {
    const asset = findCatalogAsset("PETR4");
    if (!asset) throw new Error("Missing PETR4.");

    const markup = renderToStaticMarkup(
      <SimulatedOrderTicket
        asset={asset}
        assets={ASSET_CATALOG}
        orderKind="market"
        side="buy"
        quantity="100"
        price="32"
        onTickerChange={() => {}}
        onOrderKindChange={() => {}}
        onSideChange={() => {}}
        onQuantityChange={() => {}}
        onPriceChange={() => {}}
        onSubmit={() => {}}
      />,
    );

    expect(markup).toContain("simulated-order-ticker-select");
    expect(markup).toContain('aria-label="Trocar ativo da ordem"');
    expect(markup).toContain("PETR4 — R$ 42,70");
    expect(markup.match(/<option/g) ?? []).toHaveLength(ASSET_CATALOG.length);
  });

  it("keeps the select value in sync with the current asset", () => {
    const asset = findCatalogAsset("VALE3");
    if (!asset) throw new Error("Missing VALE3.");

    const tree = SimulatedOrderTicket({
      asset,
      assets: ASSET_CATALOG,
      orderKind: "market",
      side: "buy",
      quantity: "100",
      price: "62",
      onTickerChange: () => {},
      onOrderKindChange: () => {},
      onSideChange: () => {},
      onQuantityChange: () => {},
      onPriceChange: () => {},
      onSubmit: () => {},
    });
    const select = findAllByType(tree, "select")[0];

    expect(select.props.value).toBe("VALE3");
  });

  it("invokes onTickerChange when the user picks a different asset", () => {
    const asset = findCatalogAsset("PETR4");
    if (!asset) throw new Error("Missing PETR4.");
    const onTickerChange = vi.fn();

    const tree = SimulatedOrderTicket({
      asset,
      assets: ASSET_CATALOG,
      orderKind: "market",
      side: "buy",
      quantity: "100",
      price: "32",
      onTickerChange,
      onOrderKindChange: () => {},
      onSideChange: () => {},
      onQuantityChange: () => {},
      onPriceChange: () => {},
      onSubmit: () => {},
    });
    const select = findAllByType(tree, "select")[0];

    select.props.onChange({ currentTarget: { value: "VALE3" } });

    expect(onTickerChange).toHaveBeenCalledWith("VALE3");
  });

  it("locks the guided configuration while leaving only the purchase action enabled", () => {
    const asset = findCatalogAsset("PETR4");
    if (!asset) throw new Error("Missing PETR4.");

    const markup = renderToStaticMarkup(
      <SimulatedOrderTicket
        asset={asset}
        assets={[asset]}
        orderKind="market"
        side="buy"
        quantity="100"
        price="32"
        isConfigurationLocked
        isSubmitDisabled={false}
        onboardingTargetId="order-ticket"
        onTickerChange={() => {}}
        onOrderKindChange={() => {}}
        onSideChange={() => {}}
        onQuantityChange={() => {}}
        onPriceChange={() => {}}
        onSubmit={() => {}}
      />,
    );

    expect(markup).toContain('data-onboarding-target="order-ticket"');
    expect(markup).toContain('<select class="simulated-order-ticker-select" aria-label="Trocar ativo da ordem" disabled=""');
    expect(markup.match(/<input[^>]*disabled=""/g) ?? []).toHaveLength(2);
    expect(markup).toContain('<button type="button">Enviar ordem simulada</button>');
  });
});

type TestElement = ReactElement<Record<string, any>>;

function findAllByType(node: ReactNode, type: string): TestElement[] {
  if (Array.isArray(node)) {
    return node.flatMap((child) => findAllByType(child, type));
  }
  if (!isValidElement(node)) {
    return [];
  }

  const element = node as TestElement;
  const matches = element.type === type ? [element] : [];
  return matches.concat(findAllByType(element.props.children, type));
}
