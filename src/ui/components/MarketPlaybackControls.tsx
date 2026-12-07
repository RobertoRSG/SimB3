import type { ChangeEvent } from "react";
import type { ScenarioKind } from "../../domain/types";
import type { MarketSegmentStatus } from "../../simulation/marketSegmentTypes";
import { SCENARIO_PRESETS } from "../../simulation/scenarioPresets";
import { GuideTopicLink, type OpenGuideTopic } from "./GuideTopicLink";

type PlaybackSpeed = 1 | 2 | 5 | 10;

interface MarketPlaybackControlsProps {
  onboardingTargetId?: string;
  scenarioKind: ScenarioKind;
  durationDays: string;
  seed: string;
  speed: PlaybackSpeed;
  segmentStatus: MarketSegmentStatus | "none";
  currentDay: number;
  endDay: number | null;
  isCommitPending?: boolean;
  isConfigurationLocked?: boolean;
  isGenerateDisabled?: boolean;
  isPlayDisabled?: boolean;
  isPauseDisabled?: boolean;
  isStepDisabled?: boolean;
  isSpeedDisabled?: boolean;
  isSkipToEndDisabled?: boolean;
  skipToEndLabel?: string;
  onScenarioKindChange: (value: ScenarioKind) => void;
  onDurationDaysChange: (value: string) => void;
  onSeedChange: (value: string) => void;
  onSpeedChange: (value: PlaybackSpeed) => void;
  onGenerate: () => void;
  onPlay: () => void;
  onPause: () => void;
  onStep: () => void;
  onSkipToEnd: () => void;
  onOpenGuideTopic?: OpenGuideTopic;
}

const PLAYBACK_SPEEDS: readonly PlaybackSpeed[] = [1, 2, 5, 10];

function findScenarioKind(value: string): ScenarioKind | null {
  return SCENARIO_PRESETS.find((preset) => preset.kind === value)?.kind ?? null;
}

export function MarketPlaybackControls({
  onboardingTargetId,
  scenarioKind,
  durationDays,
  seed,
  speed,
  segmentStatus,
  currentDay,
  endDay,
  isCommitPending = false,
  isConfigurationLocked = false,
  isGenerateDisabled = false,
  isPlayDisabled = false,
  isPauseDisabled = false,
  isStepDisabled = false,
  isSpeedDisabled = false,
  isSkipToEndDisabled = false,
  skipToEndLabel = "Final",
  onScenarioKindChange,
  onDurationDaysChange,
  onSeedChange,
  onSpeedChange,
  onGenerate,
  onPlay,
  onPause,
  onStep,
  onSkipToEnd,
  onOpenGuideTopic,
}: MarketPlaybackControlsProps) {
  const hasSegment = segmentStatus !== "none" && endDay !== null;
  const canGenerate = !isGenerateDisabled && !isCommitPending && segmentStatus !== "playing";
  const canPlay = !isPlayDisabled && !isCommitPending && (segmentStatus === "reserved" || segmentStatus === "paused");
  const isPlaying = segmentStatus === "playing";
  const canPause = !isPauseDisabled && isPlaying;
  const canNavigate = isPlaying || (!isCommitPending && (
    segmentStatus === "reserved" || segmentStatus === "paused"
  ));
  const canStep = !isStepDisabled && canNavigate;
  const primaryLabel =
    segmentStatus === "playing"
      ? "Pausar"
      : segmentStatus === "none" || segmentStatus === "completed"
        ? "Gerar segmento"
        : "Reproduzir";
  const primaryDisabled =
    segmentStatus === "playing"
      ? !canPause
      : segmentStatus === "none" || segmentStatus === "completed"
        ? !canGenerate
        : !canPlay;
  const handlePrimaryAction =
    segmentStatus === "playing"
      ? onPause
      : segmentStatus === "none" || segmentStatus === "completed"
        ? onGenerate
        : onPlay;

  return (
    <section
      className="market-playback-controls"
      aria-labelledby="market-playback-controls-title"
      {...(onboardingTargetId ? { "data-onboarding-target": onboardingTargetId } : {})}
    >
      <div className="market-playback-status">
        <div>
          <p className="eyebrow">Mercado sintético</p>
          <h2 id="market-playback-controls-title">Controles de mercado</h2>
        </div>
        {hasSegment ? <strong>Dia {currentDay} de {endDay}</strong> : <strong>Sem segmento</strong>}
      </div>
      {onOpenGuideTopic ? (
        <div>
          <GuideTopicLink topicId="playback-controls" onOpen={onOpenGuideTopic}>
            Entenda playback e velocidades
          </GuideTopicLink>
          <GuideTopicLink topicId="reserved-future" onOpen={onOpenGuideTopic}>
            Entenda o futuro reservado
          </GuideTopicLink>
        </div>
      ) : null}

      <div className="market-playback-command-row">
        <button
          type="button"
          className="market-playback-primary-action"
          onClick={handlePrimaryAction}
          disabled={primaryDisabled}
        >
          {primaryLabel}
        </button>
        <button type="button" onClick={onStep} disabled={!canStep}>
          Avançar dia
        </button>
        <button
          type="button"
          onClick={onSkipToEnd}
          disabled={!canNavigate || isSkipToEndDisabled}
        >
          {skipToEndLabel}
        </button>
      </div>

      <div className="market-playback-speed" role="group" aria-label="Velocidade">
        {PLAYBACK_SPEEDS.map((candidate) => (
          <button
            key={candidate}
            type="button"
            aria-pressed={speed === candidate}
            {...(isSpeedDisabled ? { disabled: true } : {})}
            onClick={() => onSpeedChange(candidate)}
          >
            {candidate}x
          </button>
        ))}
      </div>

      <details className="market-playback-settings">
        <summary>Configurar segmento</summary>
        <div className="market-playback-form">
          <label className="inline-control">
            Cenário
            <select
              value={scenarioKind}
              disabled={isConfigurationLocked}
              onChange={(event: ChangeEvent<HTMLSelectElement>) => {
                const nextScenarioKind = findScenarioKind(event.target.value);
                if (nextScenarioKind) {
                  onScenarioKindChange(nextScenarioKind);
                }
              }}
            >
              {SCENARIO_PRESETS.map((preset) => (
                <option key={preset.kind} value={preset.kind}>
                  {preset.name}
                </option>
              ))}
            </select>
          </label>

          <label className="inline-control">
            Duração
            <input
              inputMode="numeric"
              value={durationDays}
              disabled={isConfigurationLocked}
              onChange={(event) => onDurationDaysChange(event.target.value)}
            />
          </label>

          <label className="inline-control">
            Seed
            <input
              inputMode="numeric"
              value={seed}
              disabled={isConfigurationLocked}
              onChange={(event) => onSeedChange(event.target.value)}
            />
          </label>
        </div>
      </details>
    </section>
  );
}
