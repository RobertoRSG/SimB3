import type { OperationalAccountViewModel } from "../operationalAccountViewModel";
import { GuideTopicLink, type OpenGuideTopic } from "./GuideTopicLink";

export function AccountPositionsPanel({
  viewModel,
  onOpenGuideTopic,
}: {
  viewModel: OperationalAccountViewModel;
  onOpenGuideTopic?: OpenGuideTopic;
}) {
  return (
    <section className="account-positions-panel" aria-labelledby="account-positions-title">
      <div className="panel-header">
        <div>
          <p className="eyebrow">{viewModel.dayLabel}</p>
          <h2 id="account-positions-title">{viewModel.title}</h2>
        </div>
        {onOpenGuideTopic ? (
          <GuideTopicLink topicId="allocation-weight" onOpen={onOpenGuideTopic}>
            Entenda valor e peso
          </GuideTopicLink>
        ) : null}
      </div>

      {viewModel.positions.length === 0 ? (
        <p className="account-positions-empty">Nenhuma posição aberta.</p>
      ) : (
        <ul className="account-position-cards" aria-label="Posições da carteira">
          {viewModel.positions.map((position) => (
            <li className="account-position-card" key={position.id}>
              <div className="account-position-card-top">
                <strong>{position.ticker}</strong>
                <span className="account-position-card-value">{position.value}</span>
              </div>
              <div className="account-position-card-bottom">
                <span>
                  {position.quantity} × {position.averagePrice}
                </span>
                <span>{position.allocation} da carteira</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
