import { memo, useMemo, useState } from "react";
import type {
  HistoryCategory,
  SimulationHistoryViewModel,
} from "../simulationHistoryViewModel";

const CATEGORY_CHIPS: Array<{ id: HistoryCategory; label: string }> = [
  { id: "trades", label: "Negocios" },
  { id: "options", label: "Opções" },
  { id: "limitOrders", label: "Ordens limitadas" },
  { id: "process", label: "Processo" },
];

const DEFAULT_CATEGORIES: readonly HistoryCategory[] = ["trades", "options", "limitOrders"];

interface SimulationHistoryPanelProps {
  viewModel: SimulationHistoryViewModel;
}

function SimulationHistoryPanelComponent({ viewModel }: SimulationHistoryPanelProps) {
  const [activeCategories, setActiveCategories] = useState<ReadonlySet<HistoryCategory>>(
    () => new Set(DEFAULT_CATEGORIES),
  );
  const [tickerFilter, setTickerFilter] = useState("all");
  const [expandedEventId, setExpandedEventId] = useState<string | null>(null);

  const effectiveTicker =
    tickerFilter === "all" || viewModel.tickerOptions.includes(tickerFilter) ? tickerFilter : "all";

  const visibleDays = useMemo(
    () =>
      viewModel.days
        .map((group) => ({
          ...group,
          events: group.events.filter(
            (event) =>
              activeCategories.has(event.category) &&
              (effectiveTicker === "all" || event.instrument === effectiveTicker),
          ),
        }))
        .filter((group) => group.events.length > 0),
    [activeCategories, effectiveTicker, viewModel.days],
  );

  if (!viewModel.hasAccount) {
    return (
      <section className="panel simulation-history-panel" aria-labelledby="simulation-history-title">
        <header className="simulation-history-header">
          <div>
            <p className="eyebrow">Ledger</p>
            <h2 id="simulation-history-title">Histórico da simulação</h2>
          </div>
        </header>
        <p className="simulation-history-empty">
          Crie uma conta simulada para acompanhar o histórico completo das movimentações.
        </p>
      </section>
    );
  }

  const toggleCategory = (category: HistoryCategory) => {
    setActiveCategories((current) => {
      const next = new Set(current);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  };

  return (
    <section className="panel simulation-history-panel" aria-labelledby="simulation-history-title">
      <header className="simulation-history-header">
        <div>
          <p className="eyebrow">Ledger</p>
          <h2 id="simulation-history-title">Histórico da simulação</h2>
          <p className="simulation-history-range">{viewModel.dayRangeLabel}</p>
        </div>
        <div className="simulation-history-filters">
          <div className="simulation-history-chips" role="group" aria-label="Filtrar por categoria">
            {CATEGORY_CHIPS.map((chip) => (
              <button
                key={chip.id}
                type="button"
                className="history-chip"
                aria-pressed={activeCategories.has(chip.id)}
                onClick={() => toggleCategory(chip.id)}
              >
                {chip.label}
              </button>
            ))}
          </div>
          <label className="simulation-history-ticker">
            Ativo
            <select value={effectiveTicker} onChange={(event) => setTickerFilter(event.target.value)}>
              <option value="all">Todos</option>
              {viewModel.tickerOptions.map((ticker) => (
                <option key={ticker} value={ticker}>
                  {ticker}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>

      <div className="simulation-history-highlights">
        {viewModel.highlights.map((card) => (
          <div className={card.tone === "neutral" ? "metric-card" : `metric-card is-${card.tone}`} key={card.label}>
            <span>{card.label}</span>
            <strong>{card.value}</strong>
            {card.detail ? <small>{card.detail}</small> : null}
          </div>
        ))}
      </div>

      {viewModel.instruments.length > 0 ? (
        <div className="simulation-history-instruments">
          <h3>Resumo por instrumento</h3>
          <div className="simulation-history-table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">Ativo</th>
                  <th scope="col">Comprado</th>
                  <th scope="col">Vendido</th>
                  <th scope="col">Preço médio</th>
                  <th scope="col">Posição</th>
                  <th scope="col">Realizado</th>
                </tr>
              </thead>
              <tbody>
                {viewModel.instruments.map((row) => (
                  <tr key={row.code}>
                    <th scope="row">{row.code}</th>
                    <td>{row.boughtLabel}</td>
                    <td>{row.soldLabel}</td>
                    <td>{row.averagePriceLabel}</td>
                    <td>{row.positionLabel}</td>
                    <td className={`is-${row.realizedTone}`}>{row.realizedLabel}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      <div className="simulation-history-chronology" role="region" aria-label="Cronologia da simulação">
        {visibleDays.length === 0 ? (
          <p className="simulation-history-empty">Nenhum evento nas categorias selecionadas.</p>
        ) : (
          visibleDays.map((group) => (
            <section className="simulation-history-day" key={group.day}>
              <header className="simulation-history-day-header">
                <strong>{group.dayLabel}</strong>
                {group.equityLabel ? <span className="mono">{group.equityLabel}</span> : null}
                {group.variationLabel ? (
                  <span className={`mono is-${group.variationTone}`}>{group.variationLabel}</span>
                ) : null}
              </header>
              <ol>
                {group.events.map((event) => {
                  const isExpanded = expandedEventId === event.id;
                  return (
                    <li key={event.id}>
                      <button
                        type="button"
                        className="simulation-history-event"
                        aria-expanded={isExpanded}
                        aria-controls={`history-details-${event.id}`}
                        onClick={() => setExpandedEventId(isExpanded ? null : event.id)}
                      >
                        <span
                          className={`chart-marker-glyph is-${event.glyph.shape}`}
                          style={{
                            background:
                              event.glyph.shape === "triangle" || event.glyph.shape === "triangle-down"
                                ? "transparent"
                                : event.glyph.fill,
                            color: event.glyph.fill,
                            ...(event.glyph.shape === "triangle" || event.glyph.shape === "triangle-down"
                              ? {}
                              : { borderColor: event.glyph.ring ?? event.glyph.fill }),
                          }}
                          aria-hidden="true"
                        />
                        <span className="simulation-history-event-main">
                          <span className="simulation-history-event-label">
                            {event.label}
                            {event.badge ? <em className="history-badge">{event.badge}</em> : null}
                          </span>
                          <small>{event.detail}</small>
                        </span>
                        <span className="simulation-history-event-figures">
                          {event.instrument ? <span className="mono">{event.instrument}</span> : null}
                          {event.quantityPrice ? <span className="mono">{event.quantityPrice}</span> : null}
                          <span className={`mono is-${event.cashImpact.tone}`}>{event.cashImpact.text}</span>
                          {event.realized ? (
                            <span className={`mono is-${event.realized.tone}`}>{event.realized.text}</span>
                          ) : null}
                        </span>
                      </button>
                      {isExpanded ? (
                        <dl className="simulation-history-event-details" id={`history-details-${event.id}`}>
                          {event.details.map((item) => (
                            <div key={item.label}>
                              <dt>{item.label}</dt>
                              <dd className="mono">{item.value}</dd>
                            </div>
                          ))}
                        </dl>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
            </section>
          ))
        )}
      </div>
    </section>
  );
}

export const SimulationHistoryPanel = memo(SimulationHistoryPanelComponent);
