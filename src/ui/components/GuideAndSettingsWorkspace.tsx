import { useEffect, useMemo, useRef, useState } from "react";
import type { AssumptionChangeValues } from "../../assumptions/applyAssumptionChange";
import type { SimulationAssumptionRevision } from "../../assumptions/assumptionTypes";
import { getGuideTopicsForProduct } from "../../guide/guideCatalog";
import { GUIDE_TOPIC_SECTION } from "../../guide/guideTopicRoutes";
import type { GuideTopicId } from "../../guide/guideTypes";
import {
  createSimulationSettingsDraft,
  validateSimulationSettingsDraft,
  type SimulationSettingsDraft,
} from "../simulationSettingsDraft";
import type { SimulationSettingsViewModel } from "../simulationSettingsViewModel";
import {
  resolveGuideTopicLocation,
  type GuideLocation,
  type GuideSection,
} from "../v2GuideNavigation";
import { GuideOverview } from "./GuideOverview";
import { GuideSearch } from "./GuideSearch";
import { GuideTopicReader } from "./GuideTopicReader";
import { SimulationSettingsEditor } from "./SimulationSettingsEditor";
import { SimulationSettingsReview } from "./SimulationSettingsReview";

export interface GuideAndSettingsWorkspaceProps {
  location: GuideLocation;
  settings: SimulationSettingsViewModel;
  initialRevision: SimulationAssumptionRevision;
  currentRevision: SimulationAssumptionRevision;
  isApplying: boolean;
  legacyV1Enabled?: boolean;
  onLocationChange: (location: GuideLocation) => void;
  onReturn: () => void;
  onDirtyChange: (dirty: boolean) => void;
  onStartGuidedOnboarding?: () => void;
  onApply: (
    values: AssumptionChangeValues,
    confirmedReservedFuture: boolean,
  ) => Promise<void>;
}

type SettingsStep = "edit" | "review";

const sections: Array<{ id: GuideSection; label: string }> = [
  { id: "overview", label: "Visão geral" },
  { id: "settings", label: "Configurar minha simulação" },
  { id: "understand", label: "Entender o simulador" },
  { id: "calculations", label: "Cálculos e limitações" },
];

export function GuideAndSettingsWorkspace({
  location,
  settings,
  initialRevision,
  currentRevision,
  isApplying,
  legacyV1Enabled = true,
  onLocationChange,
  onReturn,
  onDirtyChange,
  onStartGuidedOnboarding,
  onApply,
}: GuideAndSettingsWorkspaceProps) {
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<SimulationSettingsDraft>(() =>
    createSimulationSettingsDraft(currentRevision),
  );
  const [draftSimulationId, setDraftSimulationId] = useState(settings.simulationId);
  const [settingsStep, setSettingsStep] = useState<SettingsStep>("edit");
  const [confirmedReservedFuture, setConfirmedReservedFuture] = useState(false);
  const [pendingBaseRevisionId, setPendingBaseRevisionId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const previousDirtyRef = useRef(false);
  const visibleGuideTopics = useMemo(
    () => getGuideTopicsForProduct(legacyV1Enabled),
    [legacyV1Enabled],
  );
  const latestCurrentRevisionIdRef = useRef(currentRevision.id);
  latestCurrentRevisionIdRef.current = currentRevision.id;

  const review = useMemo(
    () => validateSimulationSettingsDraft(draft, currentRevision),
    [currentRevision, draft],
  );
  const isDirty = review.changes.length > 0;
  const confirmedPendingApply =
    pendingBaseRevisionId !== null && currentRevision.id !== pendingBaseRevisionId;
  const revisionContextChanged =
    draft.baseRevisionId !== currentRevision.id || draftSimulationId !== settings.simulationId;
  const shouldResetDraft =
    confirmedPendingApply || (revisionContextChanged && !previousDirtyRef.current);

  useEffect(() => {
    if (shouldResetDraft) return;
    if (previousDirtyRef.current === isDirty) return;
    previousDirtyRef.current = isDirty;
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange, shouldResetDraft]);

  useEffect(() => {
    if (!shouldResetDraft) return;

    setDraft(createSimulationSettingsDraft(currentRevision));
    setDraftSimulationId(settings.simulationId);
    setSettingsStep("edit");
    setConfirmedReservedFuture(false);
    setPendingBaseRevisionId(null);
    if (confirmedPendingApply) {
      setStatusMessage("Alterações confirmadas. Os novos valores começam no próximo dia.");
    }
  }, [
    confirmedPendingApply,
    currentRevision,
    shouldResetDraft,
    settings.simulationId,
  ]);

  const openTopic = (topicId: GuideTopicId) => {
    setQuery("");
    onLocationChange(resolveGuideTopicLocation(topicId));
  };

  const openSection = (section: GuideSection) => {
    setQuery("");
    onLocationChange({ section, topicId: null });
  };

  const applyDraft = async () => {
    if (!review.values) return;
    const submittedBaseRevisionId = currentRevision.id;
    setPendingBaseRevisionId(submittedBaseRevisionId);
    setStatusMessage("Aplicando alterações.");
    try {
      await onApply(review.values, confirmedReservedFuture);
      if (latestCurrentRevisionIdRef.current === submittedBaseRevisionId) {
        setStatusMessage("Aplicação concluída. Aguardando a revisão confirmada.");
      }
    } catch (error) {
      setPendingBaseRevisionId(null);
      setStatusMessage("Não foi possível aplicar. O rascunho continua disponível.");
      throw error;
    }
  };

  return (
    <section
      className="guide-settings-workspace"
      aria-label="Guia e configurações"
      data-guide-section={location.section}
    >
      <header className="guide-settings-workspace-header">
        <div>
          <p className="eyebrow">Modo de estudo</p>
          <p className="guide-settings-workspace-name">Guia e configurações</p>
        </div>
        <button type="button" disabled={isApplying} onClick={onReturn}>
          Voltar à simulação
        </button>
        <GuideSearch
          query={query}
          topics={visibleGuideTopics}
          onQueryChange={setQuery}
          onSelectTopic={openTopic}
        />
      </header>

      <p className="guide-settings-workspace-status" role="status" aria-live="polite">
        {statusMessage}
      </p>

      <div className="guide-settings-workspace-layout">
        <aside className="guide-orientation-rail">
          <nav aria-label="Seções do guia">
            {sections.map((section) => (
              <button
                key={section.id}
                type="button"
                aria-current={location.section === section.id ? "page" : undefined}
                onClick={() => openSection(section.id)}
              >
                {section.label}
              </button>
            ))}
          </nav>
          <p className="guide-orientation-note">
            Explicação simples primeiro. Fórmulas e convenções ficam disponíveis quando você quiser
            aprofundar.
          </p>
        </aside>

        <main className="guide-reader-plane">{renderMainContent()}</main>
      </div>
    </section>
  );

  function renderMainContent() {
    if (location.section === "overview") {
      return (
        <GuideOverview
          settings={settings}
          onSectionChange={openSection}
          onStartGuidedOnboarding={onStartGuidedOnboarding}
        />
      );
    }

    if (location.section === "settings") {
      return settingsStep === "review" ? (
        <SimulationSettingsReview
          review={review}
          hasReservedFuture={settings.hasReservedFuture}
          confirmReservedFutureDiscard={confirmedReservedFuture}
          isApplying={isApplying}
          onConfirmReservedFutureDiscardChange={setConfirmedReservedFuture}
          onBack={() => setSettingsStep("edit")}
          onApply={applyDraft}
        />
      ) : (
        <SimulationSettingsEditor
          viewModel={settings}
          initialRevision={initialRevision}
          currentRevision={currentRevision}
          draft={draft}
          review={review}
          onDraftChange={setDraft}
          onOpenTopic={openTopic}
          onReview={() => setSettingsStep("review")}
        />
      );
    }

    if (location.topicId) {
      return (
        <GuideTopicReader
          topicId={location.topicId}
          legacyV1Enabled={legacyV1Enabled}
          onSelectTopic={openTopic}
        />
      );
    }

    return (
      <GuideSectionIndex
        section={location.section}
        topics={visibleGuideTopics}
        onSelectTopic={openTopic}
      />
    );
  }
}

interface GuideSectionIndexProps {
  section: "understand" | "calculations";
  topics: ReturnType<typeof getGuideTopicsForProduct>;
  onSelectTopic: (topicId: GuideTopicId) => void;
}

function GuideSectionIndex({
  section,
  topics: availableTopics,
  onSelectTopic,
}: GuideSectionIndexProps) {
  const isUnderstanding = section === "understand";
  const topics = availableTopics.filter((topic) => GUIDE_TOPIC_SECTION[topic.id] === section);

  return (
    <section className="guide-section-index" aria-labelledby="guide-section-index-title">
      <header>
        <p className="eyebrow">Mapa de assuntos</p>
        <h1 id="guide-section-index-title">
          {isUnderstanding ? "Entender o simulador" : "Cálculos e limitações"}
        </h1>
        <p>
          {isUnderstanding
            ? "Escolha um mecanismo para começar pela explicação simples."
            : "Escolha um resultado ou limite para consultar como o estudo o representa."}
        </p>
      </header>
      {topics.length > 0 ? (
        <ul className="guide-section-topic-list">
          {topics.map((topic) => (
            <li key={topic.id}>
              <button type="button" onClick={() => onSelectTopic(topic.id)}>
                <strong>{topic.title}</strong>
                <span>{topic.summary}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p role="status">Nenhum assunto está disponível nesta seção ainda.</p>
      )}
    </section>
  );
}
