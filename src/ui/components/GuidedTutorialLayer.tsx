import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import type { GuidedTutorialPresentation } from "../../onboarding/guidedOnboardingTutorial";
import {
  calculateGuidedTutorialGeometry,
  type GuidedTutorialGeometry,
  type GuidedTutorialRect,
} from "../guidedTutorialGeometry";

export interface GuidedTutorialLayerProps {
  presentation: GuidedTutorialPresentation;
  canGoBack: boolean;
  focusRevision?: number;
  onNext: () => void;
  onBack: () => void;
  onSkip: () => void;
}

const FALLBACK_CARD_SIZE = { width: 360, height: 280 };

export function GuidedTutorialLayer({
  presentation,
  canGoBack,
  focusRevision = 0,
  onNext,
  onBack,
  onSkip,
}: GuidedTutorialLayerProps) {
  const cardRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const targetRef = useRef<HTMLElement | null>(null);
  const [targetFound, setTargetFound] = useState(false);
  const [geometry, setGeometry] = useState<GuidedTutorialGeometry>(() =>
    calculateGuidedTutorialGeometry({
      viewport: currentViewport(),
      target: null,
      card: FALLBACK_CARD_SIZE,
    }),
  );

  const measure = useCallback(() => {
    const viewport = currentViewport();
    const target = document.querySelector<HTMLElement>(
      `[data-onboarding-target="${presentation.targetId}"]`,
    );
    targetRef.current = target;
    setTargetFound(Boolean(target));
    const targetRect = target?.getBoundingClientRect();
    const card = cardRef.current;
    const cardRect = card?.getBoundingClientRect();
    setGeometry(
      calculateGuidedTutorialGeometry({
        viewport,
        target: targetRect
          ? {
              left: targetRect.left,
              top: targetRect.top,
              width: targetRect.width,
              height: targetRect.height,
            }
          : null,
        card: card && cardRect && cardRect.width > 0 && cardRect.height > 0
          ? measureTutorialCard(card, cardRect, viewport)
          : FALLBACK_CARD_SIZE,
      }),
    );
  }, [presentation.targetId]);

  useLayoutEffect(() => {
    const target = document.querySelector<HTMLElement>(
      `[data-onboarding-target="${presentation.targetId}"]`,
    );
    const isMobile = currentViewport().width <= 640;
    const scrollBehavior = prefersReducedMotion() ? "auto" : "smooth";
    target?.classList.add("guided-tutorial-target-active");
    target?.scrollIntoView?.({
      block: isMobile ? "start" : "center",
      inline: "nearest",
      behavior: scrollBehavior,
    });
    if (isMobile) {
      findFirstEnabledControl(target)?.scrollIntoView?.({
        block: "center",
        inline: "nearest",
        behavior: scrollBehavior,
      });
    }
    measure();
    const animationFrame = window.requestAnimationFrame(measure);
    titleRef.current?.focus();
    return () => window.cancelAnimationFrame(animationFrame);
  }, [focusRevision, measure, presentation.stepNumber, presentation.readingPosition]);

  useEffect(() => {
    const target = targetRef.current;
    target?.classList.add("guided-tutorial-target-active");
    target?.setAttribute("aria-describedby", "guided-tutorial-card-description");
    const resizeObserver = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    if (target) resizeObserver?.observe(target);
    if (cardRef.current) resizeObserver?.observe(cardRef.current);
    const mutationObserver = typeof MutationObserver === "undefined"
      ? null
      : new MutationObserver(measure);
    mutationObserver?.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      target?.classList.remove("guided-tutorial-target-active");
      if (target?.getAttribute("aria-describedby") === "guided-tutorial-card-description") {
        target.removeAttribute("aria-describedby");
      }
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [measure]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onSkip();
        return;
      }
      if (event.key === "Tab") {
        keepFocusInTutorial(
          event,
          cardRef.current,
          [
            targetRef.current,
            ...(presentation.interactiveTargetIds ?? []).map((targetId) =>
              document.querySelector<HTMLElement>(`[data-onboarding-target="${targetId}"]`),
            ),
          ],
        );
        return;
      }
      if (isFormOrControl(document.activeElement)) return;
      if (event.key === "ArrowLeft" && canGoBack) {
        event.preventDefault();
        onBack();
      }
      if (
        event.key === "ArrowRight" &&
        presentation.stepNumber < presentation.totalSteps &&
        presentation.canAdvance &&
        targetFound
      ) {
        event.preventDefault();
        onNext();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [canGoBack, onBack, onNext, onSkip, presentation, targetFound]);

  const nextDisabled = !targetFound || !presentation.canAdvance;

  return (
    <div
      className="guided-tutorial-layer"
      data-layout={geometry.mode}
      data-interaction-passthrough={presentation.interactiveTargetIds?.length ? "true" : undefined}
    >
      {geometry.mask.map((rect, index) => (
        <div
          // Geometry rectangles are positional and have no semantic identity.
          key={index}
          className="guided-tutorial-mask"
          style={rectStyle(rect)}
          aria-hidden="true"
        />
      ))}
      {geometry.spotlight ? (
        <div
          className="guided-tutorial-spotlight"
          style={rectStyle(geometry.spotlight)}
          aria-hidden="true"
        />
      ) : null}

      <aside
        ref={cardRef}
        className="guided-tutorial-card"
        role="dialog"
        aria-modal="false"
        aria-labelledby="guided-tutorial-card-title"
        aria-describedby="guided-tutorial-card-description"
        style={rectStyle(geometry.card)}
      >
        <div className="guided-tutorial-progress">
          <span>Passo {presentation.stepNumber} de {presentation.totalSteps}</span>
          {presentation.readingPosition ? (
            <span>Leitura {presentation.readingPosition} de {presentation.readingTotal}</span>
          ) : null}
        </div>
        <h2 id="guided-tutorial-card-title" ref={titleRef} tabIndex={-1}>
          {presentation.title}
        </h2>
        <p id="guided-tutorial-card-description">{presentation.body}</p>
        {!targetFound ? (
          <p className="guided-tutorial-fallback" role="status">
            Alvo temporariamente indisponível. Volte um passo ou pule a apresentação.
          </p>
        ) : presentation.blockedReason && !presentation.canAdvance ? (
          <p className="guided-tutorial-gate" role="status">{presentation.blockedReason}</p>
        ) : null}
        <div className="guided-tutorial-card-actions">
          <button type="button" onClick={onBack} disabled={!canGoBack}>
            Voltar
          </button>
          {presentation.stepNumber < presentation.totalSteps ? (
            <button type="button" className="primary-action" onClick={onNext} disabled={nextDisabled}>
              Próximo
            </button>
          ) : null}
          <button type="button" className="guided-tutorial-skip" onClick={onSkip}>
            Pular apresentação
          </button>
        </div>
      </aside>

      <p className="sr-only" aria-live="polite">
        Passo {presentation.stepNumber} de {presentation.totalSteps}. {presentation.title}. Alvo destacado: {presentation.targetId}.
      </p>
    </div>
  );
}

function currentViewport() {
  return {
    width: typeof window === "undefined" ? 1280 : window.innerWidth,
    height: typeof window === "undefined" ? 800 : window.innerHeight,
  };
}

function measureTutorialCard(
  card: HTMLElement,
  rect: DOMRect,
  viewport: { width: number; height: number },
) {
  const maximumHeight = viewport.width <= 640
    ? Math.min(viewport.height * 0.54, 420)
    : Math.max(0, viewport.height - 24);
  const borderHeight = Math.max(0, rect.height - card.clientHeight);
  return {
    width: rect.width,
    height: Math.min(
      Math.max(rect.height, card.scrollHeight + borderHeight),
      maximumHeight,
    ),
  };
}

function rectStyle(rect: GuidedTutorialRect): CSSProperties {
  return {
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
  };
}

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function isFormOrControl(element: Element | null): boolean {
  return Boolean(element?.closest("button, input, select, textarea, [role=slider]"));
}

function findFirstEnabledControl(target: HTMLElement | null): HTMLElement | null {
  if (!target) return null;
  const selector = "button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [role=slider]";
  return target.matches(selector) ? target : target.querySelector<HTMLElement>(selector);
}

function keepFocusInTutorial(
  event: KeyboardEvent,
  card: HTMLElement | null,
  targets: Array<HTMLElement | null>,
) {
  const selector = "button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex='-1'])";
  const focusable = [
    ...(card ? [...card.querySelectorAll<HTMLElement>(selector)] : []),
    ...targets.flatMap((target) => target ? [...target.querySelectorAll<HTMLElement>(selector)] : []),
  ].filter(isElementVisible);
  if (focusable.length === 0) return;
  const currentIndex = focusable.indexOf(document.activeElement as HTMLElement);
  const nextIndex = event.shiftKey
    ? currentIndex <= 0 ? focusable.length - 1 : currentIndex - 1
    : currentIndex < 0 || currentIndex === focusable.length - 1 ? 0 : currentIndex + 1;
  event.preventDefault();
  focusable[nextIndex]?.focus();
}

function isElementVisible(element: HTMLElement): boolean {
  if (element.closest("[hidden], [aria-hidden='true']")) return false;
  let current: HTMLElement | null = element;
  while (current) {
    const style = window.getComputedStyle(current);
    if (style.display === "none" || style.visibility === "hidden") return false;
    current = current.parentElement;
  }
  return true;
}
