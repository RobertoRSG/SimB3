import { useEffect, useMemo, useRef, useState } from "react";
import { calculateAccountEquity } from "../../account/accountValuation";
import { findCatalogAsset } from "../../catalog/assetCatalog";
import {
  GUIDED_ONBOARDING_THESES,
  GUIDED_ONBOARDING_PURCHASE,
  createGuidedOnboardingSession,
  executeGuidedOnboardingPurchase,
  generateNextGuidedOnboardingSegment,
  revealGuidedOnboardingDays,
  type GuidedOnboardingSession,
  type GuidedOnboardingThesisId,
} from "../../onboarding/guidedOnboardingSession";
import { buildGuidedOnboardingReading } from "../../onboarding/guidedOnboardingReading";
import {
  advanceGuidedTutorial,
  createGuidedTutorialState,
  focusGuidedTutorialOnPlayingChart,
  isGuidedTutorialActionAllowed,
  resolveGuidedTutorialPresentation,
  retreatGuidedTutorial,
  type GuidedTutorialPresentation,
  type GuidedTutorialState,
} from "../../onboarding/guidedOnboardingTutorial";
import type { MarketSegmentStatus } from "../../simulation/marketSegmentTypes";
import { buildOperationalMarketViewModel } from "../operationalMarketViewModel";
import { formatCurrency, formatPercent } from "../formatters";
import { MarketPlaybackControls } from "./MarketPlaybackControls";
import { OperationalMarketChart } from "./OperationalMarketChart";
import { GuidedTutorialLayer } from "./GuidedTutorialLayer";
import { SimulatedOrderTicket } from "./SimulatedOrderTicket";

export interface GuidedOnboardingWorkspaceProps {
  initialThesisId?: GuidedOnboardingThesisId;
  onSkip: () => void;
  onComplete: () => void;
}

export function GuidedOnboardingWorkspace({
  initialThesisId,
  onSkip,
  onComplete,
}: GuidedOnboardingWorkspaceProps) {
  const [session, setSession] = useState<GuidedOnboardingSession | null>(() =>
    initialThesisId ? createGuidedOnboardingSession(initialThesisId) : null,
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [tutorialState, setTutorialState] = useState<GuidedTutorialState>(() =>
    createGuidedTutorialState(),
  );
  const [hasCompletedWelcome, setHasCompletedWelcome] = useState(Boolean(initialThesisId));
  const [welcomeStepIndex, setWelcomeStepIndex] = useState(0);
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (hasCompletedWelcome) titleRef.current?.focus();
  }, [hasCompletedWelcome, session?.thesis.id]);

  useEffect(() => {
    if (!isPlaying || !session) return;
    if (session.phase !== "exploring_30" && session.phase !== "exploring_150") {
      setIsPlaying(false);
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setSession((current) => {
        if (!current || (current.phase !== "exploring_30" && current.phase !== "exploring_150")) {
          return current;
        }

        const next = revealGuidedOnboardingDays(current, {
          choice: current.playbackSpeed > 1 ? "speed" : "play",
          maxDays: current.playbackSpeed,
        });
        if (next.phase !== "exploring_30" && next.phase !== "exploring_150") {
          setIsPlaying(false);
        }
        return next;
      });
    }, 450);

    return () => window.clearTimeout(timeoutId);
  }, [isPlaying, session]);

  return (
    <section
      className="guided-onboarding-shell"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guided-onboarding-title"
    >
      <header className="guided-onboarding-header">
        <div>
          <p className="eyebrow">
            {hasCompletedWelcome ? "Primeiros passos na V2" : "SimB3 · antes da sessão"}
          </p>
          <h1 id="guided-onboarding-title" ref={titleRef} tabIndex={-1}>
            {!hasCompletedWelcome
              ? "Boas-vindas"
              : session
                ? session.thesis.title
                : "Conheça o simulador"}
          </h1>
          <p>
            Esta é uma sessão temporária de estudo sintético e probabilístico. Ela não é
            recomendação de investimento e não altera seus dados.
          </p>
        </div>
        <div className="guided-onboarding-header-actions">
          <button type="button" onClick={onSkip}>
            Pular apresentação
          </button>
        </div>
      </header>

      {!hasCompletedWelcome ? (
        <WelcomePrelude
          stepIndex={welcomeStepIndex}
          onStepChange={setWelcomeStepIndex}
          onComplete={() => setHasCompletedWelcome(true)}
        />
      ) : session ? (
        <GuidedDemo
          session={session}
          tutorialState={tutorialState}
          isPlaying={isPlaying}
          onSessionChange={setSession}
          onTutorialStateChange={setTutorialState}
          onPlayingChange={setIsPlaying}
          onExploreAnother={() => {
            setIsPlaying(false);
            setSession(null);
          }}
          onComplete={onComplete}
          onSkip={onSkip}
        />
      ) : (
        <ThesisPicker
          onBack={() => {
            setWelcomeStepIndex(WELCOME_STEPS.length - 1);
            setHasCompletedWelcome(false);
          }}
          onSelect={(thesisId) => {
            setTutorialState(createGuidedTutorialState());
            setSession(createGuidedOnboardingSession(thesisId));
          }}
        />
      )}
    </section>
  );
}

const WELCOME_STEPS = [
  {
    eyebrow: "Bem-vindo",
    title: "Boas-vindas ao SimB3",
    body: "Um simulador gratuito e de código aberto para aprender opções na prática, sem arriscar dinheiro. Este briefing leva menos de um minuto.",
  },
  {
    eyebrow: "Limites do estudo",
    title: "Tudo aqui é uma simulação",
    body: "Aqui, preços, candles, cenários, operações, resultados e projeções são sintéticos e probabilísticos. Eles não usam o mercado real, não prometem resultado e não recomendam investimentos.",
  },
  {
    eyebrow: "Transparência",
    title: "Confira premissas e cálculos",
    body: "Você pode conferir valores, fórmulas, convenções e exemplos sempre que quiser. As duas referências ficam disponíveis o tempo todo.",
  },
  {
    eyebrow: "Projeto aberto",
    title: "Sugestões são bem-vindas",
    body: "Se algo gerar dúvida, parecer confuso ou não corresponder ao que você esperava, conte o ponto e o passo nas issues do projeto no GitHub.",
  },
] as const;

function WelcomePrelude({
  stepIndex,
  onStepChange,
  onComplete,
}: {
  stepIndex: number;
  onStepChange: (stepIndex: number) => void;
  onComplete: () => void;
}) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const step = WELCOME_STEPS[stepIndex] ?? WELCOME_STEPS[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === WELCOME_STEPS.length - 1;

  useEffect(() => {
    titleRef.current?.focus();
  }, [stepIndex]);

  return (
    <main className="guided-onboarding-welcome" aria-labelledby="guided-welcome-title">
      <aside className="guided-onboarding-welcome-progress" aria-label="Progresso das boas-vindas">
        <p>Mensagem {stepIndex + 1} de {WELCOME_STEPS.length}</p>
        <ol>
          {WELCOME_STEPS.map((item, index) => (
            <li
              key={item.title}
              aria-current={index === stepIndex ? "step" : undefined}
              data-completed={index < stepIndex ? "true" : undefined}
            >
              <span>{String(index + 1).padStart(2, "0")}</span>
              <span>{item.eyebrow}</span>
            </li>
          ))}
        </ol>
      </aside>

      <article className="guided-onboarding-welcome-message" aria-live="polite">
        <p className="eyebrow">{step.eyebrow}</p>
        <h2 id="guided-welcome-title" ref={titleRef} tabIndex={-1}>
          {step.title}
        </h2>
        <p>{step.body}</p>

        {stepIndex === 2 ? (
          <div className="guided-onboarding-welcome-references" aria-label="Referências do produto">
            <span>
              <strong>Guia e configurações</strong>
              <small>Premissas, fórmulas e exemplos dentro do simulador</small>
            </span>
            <span>
              <strong>Manual do produto</strong>
              <small>Regras e comportamento completo da aplicação</small>
            </span>
          </div>
        ) : null}

        <footer className="guided-onboarding-welcome-actions">
          <button
            type="button"
            disabled={isFirst}
            onClick={() => onStepChange(Math.max(0, stepIndex - 1))}
          >
            Voltar
          </button>
          <button
            type="button"
            className="primary-action"
            onClick={() => {
              if (isLast) {
                onComplete();
                return;
              }
              onStepChange(Math.min(WELCOME_STEPS.length - 1, stepIndex + 1));
            }}
          >
            {isLast ? "Escolher uma trajetória" : "Próximo"}
          </button>
        </footer>
      </article>
    </main>
  );
}

function ThesisPicker({
  onBack,
  onSelect,
}: {
  onBack: () => void;
  onSelect: (thesisId: GuidedOnboardingThesisId) => void;
}) {
  return (
    <main className="guided-onboarding-thesis-picker" aria-labelledby="guided-theses-title">
      <div>
        <p className="eyebrow">Escolha uma pergunta para explorar</p>
        <h2 id="guided-theses-title">Qual trajetória você quer observar?</h2>
        <p>
          As três opções usam cenários já existentes, seeds fixas e a mesma primeira compra
          temporária de PETR4.
        </p>
        <button type="button" className="guided-onboarding-thesis-back" onClick={onBack}>
          Voltar às boas-vindas
        </button>
      </div>
      <div className="guided-onboarding-thesis-grid">
        {GUIDED_ONBOARDING_THESES.map((thesis) => (
          <article key={thesis.id}>
            <h3>{thesis.title}</h3>
            <p>{thesis.description}</p>
            <button type="button" onClick={() => onSelect(thesis.id)}>
              Explorar esta tese
            </button>
          </article>
        ))}
      </div>
    </main>
  );
}

function GuidedDemo({
  session,
  tutorialState,
  isPlaying,
  onSessionChange,
  onTutorialStateChange,
  onPlayingChange,
  onExploreAnother,
  onComplete,
  onSkip,
}: {
  session: GuidedOnboardingSession;
  tutorialState: GuidedTutorialState;
  isPlaying: boolean;
  onSessionChange: (session: GuidedOnboardingSession) => void;
  onTutorialStateChange: (state: GuidedTutorialState) => void;
  onPlayingChange: (playing: boolean) => void;
  onExploreAnother: () => void;
  onComplete: () => void;
  onSkip: () => void;
}) {
  const [purchaseError, setPurchaseError] = useState("");
  const [tutorialFocusRevision, setTutorialFocusRevision] = useState(0);
  const activeSegment =
    session.marketSegments[session.marketSegments.length - 1] ?? null;
  const segmentStatus: MarketSegmentStatus | "none" = isPlaying
    ? "playing"
    : activeSegment?.status ?? "none";
  const isInitialStage =
    session.phase === "ready_for_purchase" ||
    session.phase === "ready_for_30" ||
    session.phase === "exploring_30";
  const durationDays = isInitialStage ? "30" : "150";
  const seed = isInitialStage ? session.thesis.seed : session.thesis.seed + 150;
  const viewModel = useMemo(
    () =>
      buildOperationalMarketViewModel({
        account: session.account,
        segments: session.marketSegments,
        candles: session.marketCandles,
        snapshots: session.dailyAccountSnapshots,
        events: session.timelineEvents,
        selectedTicker: session.selectedTicker,
        selectedDay: session.account.currentDay,
        catalogTickers: [
          session.selectedTicker,
          ...session.account.positions.map((position) => position.ticker),
        ],
      }),
    [session],
  );
  const purchaseAsset = findCatalogAsset(GUIDED_ONBOARDING_PURCHASE.ticker);
  if (!purchaseAsset) {
    throw new Error(`Ativo demonstrativo ausente no catálogo: ${GUIDED_ONBOARDING_PURCHASE.ticker}.`);
  }
  const positionReading = session.account.positions.length > 0
    ? buildGuidedOnboardingReading(
        session,
        session.account.currentDay > 30 ? 180 : 30,
      ).position
    : null;
  const timelineRows = session.timelineEvents
    .filter(
      (event) =>
        event.kind === "order_executed" ||
        event.kind === "segment_generated" ||
        event.kind === "time_advanced",
    )
    .slice(-6)
    .reverse();
  const basePresentation = resolveGuidedTutorialPresentation(tutorialState, session);
  const presentation = buildTutorialPresentation(basePresentation, tutorialState, session);
  const allows = (action: Parameters<typeof isGuidedTutorialActionAllowed>[2]) =>
    isGuidedTutorialActionAllowed(tutorialState, session, action);

  const updateSession = (next: GuidedOnboardingSession) => {
    onSessionChange(next);
  };
  const revealOneDay = () => {
    if (!allows("step")) return;
    onPlayingChange(false);
    updateSession(revealGuidedOnboardingDays(session, { choice: "step", maxDays: 1 }));
  };
  const finishCurrentSegment = () => {
    const canFinishImmediately = session.phase === "exploring_150";
    if (
      !allows("finish") ||
      (!canFinishImmediately && session.confirmedDaysInStage < 1) ||
      !activeSegment
    ) return;
    onPlayingChange(false);
    setTutorialFocusRevision((current) => current + 1);
    updateSession(
      revealGuidedOnboardingDays(session, {
        choice: session.playbackChoice ?? (session.playbackSpeed > 1 ? "speed" : "play"),
        maxDays: activeSegment.endDay - activeSegment.revealedThroughDay,
      }),
    );
  };

  return (
    <main className="guided-onboarding-demo">
      {tutorialState.stepId === "finish" ? (
        <section
          className="guided-onboarding-finish"
          aria-labelledby="guided-finish-title"
          data-onboarding-target="finish"
        >
          <p className="eyebrow">180 dias confirmados</p>
          <h2 id="guided-finish-title">
            Agora o terminal está aberto para sua exploração
          </h2>
          <p>
            A demonstração termina aqui. Nenhuma conta, ordem ou configuração pessoal foi criada
            ou alterada.
          </p>
          <div>
            <button type="button" onClick={() => allows("explore-another") && onExploreAnother()}>
              Explorar outra tese
            </button>
            <button
              type="button"
              className="primary-action"
              onClick={() => allows("complete") && onComplete()}
            >
              Criar minha simulação
            </button>
          </div>
        </section>
      ) : (
        <div className="guided-onboarding-grid">
          <div className="guided-onboarding-market-column">
            <MarketPlaybackControls
              onboardingTargetId={
                presentation.targetId === "market-generate" || presentation.targetId === "market-playback"
                  ? presentation.targetId
                  : presentation.interactiveTargetIds?.includes("market-playback")
                    ? "market-playback"
                  : undefined
              }
              scenarioKind={session.thesis.scenarioKind}
              durationDays={durationDays}
              seed={String(seed)}
              speed={session.playbackSpeed}
              segmentStatus={segmentStatus}
              currentDay={session.account.currentDay}
              endDay={activeSegment?.endDay ?? null}
              isConfigurationLocked
              isGenerateDisabled={!allows("generate")}
              isPlayDisabled={!allows("play")}
              isPauseDisabled={!allows("pause")}
              isStepDisabled={!allows("step")}
              isSpeedDisabled={!allows("speed")}
              isSkipToEndDisabled={
                !allows("finish") ||
                (session.phase !== "exploring_150" && session.confirmedDaysInStage < 1)
              }
              skipToEndLabel={
                tutorialState.stepId === "extend-180" ? "Ir direto ao dia 180" : undefined
              }
              onScenarioKindChange={() => {}}
              onDurationDaysChange={() => {}}
              onSeedChange={() => {}}
              onSpeedChange={(playbackSpeed) => {
                if (allows("speed")) updateSession({ ...session, playbackSpeed });
              }}
              onGenerate={() => {
                if (allows("generate")) updateSession(generateNextGuidedOnboardingSegment(session));
              }}
              onPlay={() => {
                if (allows("play")) {
                  onTutorialStateChange(focusGuidedTutorialOnPlayingChart(tutorialState, session));
                  onPlayingChange(true);
                }
              }}
              onPause={() => {
                if (allows("pause")) onPlayingChange(false);
              }}
              onStep={revealOneDay}
              onSkipToEnd={finishCurrentSegment}
            />

            <section
              className="guided-onboarding-chart"
              aria-labelledby="guided-chart-title"
              data-onboarding-target="chart"
            >
              <header>
                <div>
                  <p className="eyebrow">Gráfico do ativo selecionado</p>
                  <h2 id="guided-chart-title">{session.selectedTicker}</h2>
                </div>
                <div role="group" aria-label="Ativo do gráfico demonstrativo">
                  {[...new Set([
                    session.selectedTicker,
                    ...session.account.positions.map((position) => position.ticker),
                  ])].map((ticker) => (
                    <button
                      key={ticker}
                      type="button"
                      aria-pressed={session.selectedTicker === ticker}
                      disabled={!allows("select-ticker")}
                      onClick={() => {
                        if (allows("select-ticker")) {
                          updateSession({ ...session, selectedTicker: ticker });
                        }
                      }}
                    >
                      {ticker}
                    </button>
                  ))}
                </div>
              </header>
              {session.account.currentDay > 0 ? (
                <OperationalMarketChart
                  viewModel={viewModel}
                  followsOrderTicket
                  isTickerSelectionDisabled={!allows("select-ticker")}
                  onTickerChange={(selectedTicker) => {
                    if (allows("select-ticker")) updateSession({ ...session, selectedTicker });
                  }}
                  onDaySelect={() => {}}
                  onSyncWithOrderTicket={() => {}}
                  onResumeFromDay={() => {}}
                />
              ) : (
                <p className="guided-onboarding-empty-chart">
                  Gere o segmento e confirme um dia para revelar o gráfico.
                </p>
              )}
            </section>
          </div>

          <aside className="guided-onboarding-reading-column">
            <SimulatedOrderTicket
              asset={purchaseAsset}
              assets={[purchaseAsset]}
              orderKind="market"
              side="buy"
              quantity={String(GUIDED_ONBOARDING_PURCHASE.quantity)}
              price={String(purchaseAsset.syntheticPrice)}
              isConfigurationLocked
              isSubmitDisabled={!allows("submit-purchase")}
              onboardingTargetId="order-ticket"
              onTickerChange={() => {}}
              onOrderKindChange={() => {}}
              onSideChange={() => {}}
              onQuantityChange={() => {}}
              onPriceChange={() => {}}
              onSubmit={() => {
                if (!allows("submit-purchase")) return;
                try {
                  setPurchaseError("");
                  updateSession(executeGuidedOnboardingPurchase(session));
                } catch (error) {
                  setPurchaseError(
                    error instanceof Error
                      ? error.message
                      : "Não foi possível concluir a compra demonstrativa.",
                  );
                }
              }}
            />
            {purchaseError ? (
              <p className="guided-onboarding-purchase-error" role="alert">{purchaseError}</p>
            ) : null}

            {positionReading ? <GuidedPositionResult position={positionReading} /> : null}

            <section
              className="guided-onboarding-equity"
              aria-labelledby="guided-equity-title"
              data-onboarding-target="equity"
            >
              <p className="eyebrow">Patrimônio demonstrativo</p>
              <h2 id="guided-equity-title">{formatCurrency(calculateAccountEquity(session.account))}</h2>
              <p>Caixa e posição apenas desta sessão temporária, sem qualquer ordem pessoal.</p>
            </section>

            <section
              className="guided-onboarding-timeline"
              aria-labelledby="guided-timeline-title"
              data-onboarding-target="timeline"
            >
              <p className="eyebrow">Timeline</p>
              <h2 id="guided-timeline-title">Dias confirmados</h2>
              {timelineRows.length > 0 ? (
                <ol>
                  {timelineRows.map((event) => (
                    <li key={event.id}>
                      <strong>Dia {event.day}</strong>
                      <span>{event.label}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p>A Timeline aparecerá quando o segmento for gerado.</p>
              )}
            </section>
          </aside>
        </div>
      )}

      <GuidedTutorialLayer
        presentation={presentation}
        canGoBack
        focusRevision={tutorialFocusRevision}
        onNext={() => onTutorialStateChange(advanceGuidedTutorial(tutorialState, session))}
        onBack={() => {
          onPlayingChange(false);
          if (tutorialState.stepId === "buy-first-asset") {
            onExploreAnother();
            return;
          }
          onTutorialStateChange(retreatGuidedTutorial(tutorialState));
        }}
        onSkip={onSkip}
      />
    </main>
  );
}

function buildTutorialPresentation(
  presentation: GuidedTutorialPresentation,
  tutorialState: GuidedTutorialState,
  session: GuidedOnboardingSession,
): GuidedTutorialPresentation {
  if (tutorialState.stepId !== "read-30" && tutorialState.stepId !== "read-180") {
    return presentation;
  }
  const checkpoint = tutorialState.stepId === "read-30" ? 30 : 180;
  const reading = buildGuidedOnboardingReading(session, checkpoint);
  if (tutorialState.readingTarget === "position") {
    return {
      ...presentation,
      body: `${reading.position.body} Preço médio: ${formatCurrency(reading.position.averagePrice)}. Preço atual: ${formatCurrency(reading.position.currentPrice)}. Resultado: ${formatSignedCurrency(reading.position.unrealizedResult)} (${formatSignedPercent(reading.position.unrealizedResultPercent)}).`,
    };
  }
  if (tutorialState.readingTarget === "equity") {
    return {
      ...presentation,
      body: checkpoint === 180
        ? `${reading.equity.body} Capital inicial: ${formatCurrency(reading.equity.initial)}. Dia 30: ${formatCurrency(reading.equity.day30)}. Dia 180: ${formatCurrency(reading.equity.current)}.`
        : `${reading.equity.body} Capital inicial: ${formatCurrency(reading.equity.initial)}. Dia 30: ${formatCurrency(reading.equity.current)}.`,
    };
  }
  if (tutorialState.readingTarget === "chart") {
    return {
      ...presentation,
      body: `${reading.chart.body} São ${reading.chart.confirmedCandles} candles confirmados, do dia ${reading.chart.firstDay ?? 0} ao ${reading.chart.lastDay ?? 0}.`,
    };
  }
  return {
    ...presentation,
    body: `${reading.timeline.body} Há ${reading.timeline.confirmedEvents} avanços confirmados em ${reading.timeline.segmentCount} segmento(s) concluído(s).`,
  };
}

function GuidedPositionResult({
  position,
}: {
  position: ReturnType<typeof buildGuidedOnboardingReading>["position"];
}) {
  const tone = position.unrealizedResult > 0
    ? "positive"
    : position.unrealizedResult < 0
      ? "negative"
      : "neutral";

  return (
    <section
      className="guided-onboarding-position-result"
      aria-labelledby="guided-position-result-title"
      data-onboarding-target="position-result"
      data-tone={tone}
    >
      <div className="guided-onboarding-position-heading">
        <div>
          <p className="eyebrow">Resultado do ativo</p>
          <h2 id="guided-position-result-title">{position.ticker}</h2>
        </div>
        <strong>{formatSignedCurrency(position.unrealizedResult)}</strong>
      </div>
      <div className="guided-onboarding-price-rail" aria-label="Preço médio comparado ao preço atual">
        <span>
          <small>Preço médio</small>
          <strong>{formatCurrency(position.averagePrice)}</strong>
        </span>
        <i aria-hidden="true" />
        <span>
          <small>Preço atual</small>
          <strong>{formatCurrency(position.currentPrice)}</strong>
        </span>
      </div>
      <dl>
        <div><dt>Quantidade</dt><dd>{position.quantity}</dd></div>
        <div><dt>Custo</dt><dd>{formatCurrency(position.costBasis)}</dd></div>
        <div><dt>Valor atual</dt><dd>{formatCurrency(position.currentValue)}</dd></div>
        <div><dt>Resultado</dt><dd>{formatSignedPercent(position.unrealizedResultPercent)}</dd></div>
      </dl>
      <p>Resultado não realizado desta trajetória sintética; não é previsão de retorno.</p>
    </section>
  );
}

function formatSignedCurrency(value: number): string {
  if (value === 0) return formatCurrency(0);
  return `${value > 0 ? "+" : "−"}${formatCurrency(Math.abs(value))}`;
}

function formatSignedPercent(value: number): string {
  if (value === 0) return formatPercent(0);
  return `${value > 0 ? "+" : "−"}${formatPercent(Math.abs(value) / 100)}`;
}
