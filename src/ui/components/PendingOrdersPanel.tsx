import type { PendingOrdersViewModel } from "../pendingOrdersViewModel";
import { GuideTopicLink, type OpenGuideTopic } from "./GuideTopicLink";

interface PendingOrdersPanelProps {
  viewModel: PendingOrdersViewModel;
  onCancel: (orderId: string) => void;
  onOpenGuideTopic?: OpenGuideTopic;
}

export function PendingOrdersPanel({
  viewModel,
  onCancel,
  onOpenGuideTopic,
}: PendingOrdersPanelProps) {
  return (
    <section className="pending-orders-panel" aria-labelledby="pending-orders-title">
      <div className="section-heading">
        <p className="eyebrow">Ordens</p>
        <h2 id="pending-orders-title">Ordens limitadas</h2>
      </div>
      {onOpenGuideTopic ? (
        <div>
          <GuideTopicLink topicId="limit-order-execution" onOpen={onOpenGuideTopic}>
            Entenda execução de ordens limitadas
          </GuideTopicLink>
          <GuideTopicLink topicId="order-reservations" onOpen={onOpenGuideTopic}>
            Entenda saldo e quantidade reservados
          </GuideTopicLink>
        </div>
      ) : null}

      {viewModel.orders.length === 0 ? (
        <p className="muted">Nenhuma ordem limitada.</p>
      ) : (
        <ul className="pending-orders-list">
          {viewModel.orders.map((order) => (
            <li key={order.id} className="pending-order-row">
              <div>
                <strong>{order.ticker}</strong>
                <span>{order.sideLabel}</span>
              </div>
              <dl>
                <div>
                  <dt>Qtd.</dt>
                  <dd>{order.quantityLabel}</dd>
                </div>
                <div>
                  <dt>Limite</dt>
                  <dd>{order.limitLabel}</dd>
                </div>
                <div>
                  <dt>Status</dt>
                  <dd>{order.statusLabel}</dd>
                </div>
                <div>
                  <dt>Reserva</dt>
                  <dd>{order.reservationLabel}</dd>
                </div>
                <div>
                  <dt>Criada</dt>
                  <dd>{order.createdDayLabel}</dd>
                </div>
                <div>
                  <dt>Execução</dt>
                  <dd>{order.filledLabel}</dd>
                </div>
              </dl>
              {order.canCancel ? (
                <button type="button" onClick={() => onCancel(order.id)}>
                  Cancelar
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
