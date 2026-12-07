import type { OperationalAccountViewModel } from "../operationalAccountViewModel";
import { GuideTopicLink, type OpenGuideTopic } from "./GuideTopicLink";

export function AccountSummaryCard({
  viewModel,
  onOpenGuideTopic,
}: {
  viewModel: OperationalAccountViewModel;
  onOpenGuideTopic?: OpenGuideTopic;
}) {
  return (
    <section className="account-summary-card" aria-label="Resumo da carteira simulada">
      <span className="account-summary-label">Saldo disponível</span>
      <strong className="account-summary-hero">{viewModel.cashBalance}</strong>
      <dl className="account-summary-context">
        <div>
          <dt>Capital inicial</dt>
          <dd>{viewModel.initialCapital}</dd>
        </div>
        <div>
          <dt>Patrimônio</dt>
          <dd>{viewModel.equity}</dd>
        </div>
        <div>
          <dt>Resultado</dt>
          <dd
            className={
              viewModel.result.positive
                ? "account-summary-result is-positive"
                : "account-summary-result is-negative"
            }
          >
            {viewModel.result.value} · {viewModel.result.percent}
          </dd>
        </div>
      </dl>
      {onOpenGuideTopic ? (
        <GuideTopicLink topicId="account-equity-result" onOpen={onOpenGuideTopic}>
          Entenda saldo, patrimônio e resultado
        </GuideTopicLink>
      ) : null}
    </section>
  );
}
