import type { ReactNode } from "react";

export function AdvancedDrawer({
  strategy,
  scenario,
  thesis,
  details,
}: {
  strategy: ReactNode;
  scenario: ReactNode;
  thesis: ReactNode;
  details: ReactNode;
}) {
  return (
    <details className="advanced-drawer">
      <summary>
        <span>Avançado</span>
        <small>Carteira, tese, cenário completo e cálculos técnicos</small>
      </summary>
      <div className="advanced-drawer-grid">
        <section>
          <h3>Posição completa</h3>
          {strategy}
        </section>
        <section>
          <h3>Cenário completo</h3>
          {scenario}
        </section>
        <section>
          <h3>Tese e validação</h3>
          {thesis}
        </section>
        <section>
          <h3>Detalhes técnicos</h3>
          {details}
        </section>
      </div>
    </details>
  );
}
