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
        <span>Avancado</span>
        <small>Carteira, tese, cenario completo e calculos tecnicos</small>
      </summary>
      <div className="advanced-drawer-grid">
        <section>
          <h3>Posicao completa</h3>
          {strategy}
        </section>
        <section>
          <h3>Cenario completo</h3>
          {scenario}
        </section>
        <section>
          <h3>Tese e validacao</h3>
          {thesis}
        </section>
        <section>
          <h3>Detalhes tecnicos</h3>
          {details}
        </section>
      </div>
    </details>
  );
}
