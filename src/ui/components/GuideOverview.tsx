import type { GuideSection } from "../v2GuideNavigation";
import type { SimulationSettingsViewModel } from "../simulationSettingsViewModel";

export interface GuideOverviewProps {
  settings: SimulationSettingsViewModel;
  onSectionChange: (section: GuideSection) => void;
  onStartGuidedOnboarding?: () => void;
}

const entries: Array<{
  section: GuideSection;
  title: string;
  description: string;
  action: string;
}> = [
  {
    section: "settings",
    title: "Configurar minha simulação",
    description: "Veja os valores vigentes e prepare alterações que começam no próximo dia.",
    action: "Abrir configurações",
  },
  {
    section: "understand",
    title: "Entender o simulador",
    description: "Conheça o mercado sintético, o tempo da simulação, as ordens e as opções.",
    action: "Explorar o simulador",
  },
  {
    section: "calculations",
    title: "Cálculos e limitações",
    description: "Leia como os resultados são calculados e quais limites cercam o estudo.",
    action: "Consultar cálculos",
  },
];

export function GuideOverview({
  settings,
  onSectionChange,
  onStartGuidedOnboarding,
}: GuideOverviewProps) {
  const customizedLabel =
    settings.customizedValueCount === 0
      ? "Valores no padrão da aplicação"
      : `${settings.customizedValueCount} ${settings.customizedValueCount === 1 ? "valor personalizado" : "valores personalizados"}`;

  return (
    <section className="guide-overview" aria-labelledby="guide-overview-title">
      <header className="guide-overview-header">
        <p className="eyebrow">Central de estudo da simulação</p>
        <h1 id="guide-overview-title">Guia e configurações</h1>
        <p>
          Entenda os valores e as regras usados nos cálculos antes de preparar o futuro da
          simulação.
        </p>
      </header>

      <dl className="guide-overview-context" aria-label="Contexto da simulação atual">
        <div>
          <dt>Simulação</dt>
          <dd>{settings.simulationName}</dd>
        </div>
        <div>
          <dt>Tempo confirmado</dt>
          <dd>Dia confirmado {settings.currentDay}</dd>
        </div>
        <div>
          <dt>Valores atuais</dt>
          <dd>{customizedLabel}</dd>
        </div>
        <div>
          <dt>Próximos dias</dt>
          <dd>
            {settings.hasReservedFuture
              ? "Existe futuro reservado"
              : "Não existe futuro reservado"}
          </dd>
        </div>
      </dl>

      <ol className="guide-consequence-line" aria-label="Linha de consequência das configurações">
        <li>O que é</li>
        <li>Onde influencia</li>
        <li>Quando começa a valer</li>
      </ol>

      {onStartGuidedOnboarding ? (
        <section className="guide-overview-onboarding" aria-labelledby="guide-onboarding-title">
          <div>
            <p className="eyebrow">Demonstração temporária</p>
            <h2 id="guide-onboarding-title">Reveja os primeiros passos quando quiser</h2>
            <p>
              Explore uma tese com dados sintéticos sem alterar, importar ou exportar sua
              simulação atual.
            </p>
          </div>
          <button type="button" onClick={onStartGuidedOnboarding}>
            Conhecer o simulador
          </button>
        </section>
      ) : null}

      <div className="guide-overview-entries">
        {entries.map((entry) => (
          <article className="guide-overview-entry" key={entry.section}>
            <h2>{entry.title}</h2>
            <p>{entry.description}</p>
            <button type="button" onClick={() => onSectionChange(entry.section)}>
              {entry.action}
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
