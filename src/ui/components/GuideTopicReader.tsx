import { useEffect, useRef } from "react";
import { findGuideTopicForProduct } from "../../guide/guideCatalog";
import type { GuideTopicId } from "../../guide/guideTypes";

export interface GuideTopicReaderProps {
  topicId: GuideTopicId;
  legacyV1Enabled?: boolean;
  onSelectTopic: (topicId: GuideTopicId) => void;
}

export function GuideTopicReader({
  topicId,
  legacyV1Enabled = true,
  onSelectTopic,
}: GuideTopicReaderProps) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const topic = findGuideTopicForProduct(topicId, legacyV1Enabled);

  useEffect(() => {
    if (topic) titleRef.current?.focus();
  }, [topicId, topic]);

  if (!topic) {
    return (
      <section className="guide-topic-empty" aria-labelledby="guide-topic-empty-title">
        <h1 id="guide-topic-empty-title">Assunto não encontrado</h1>
        <p role="status">
          Este assunto não está disponível. Volte à visão geral ou use a busca para encontrar uma
          explicação relacionada.
        </p>
      </section>
    );
  }

  const relatedTopics = topic.relatedTopicIds
    .map((relatedId) => findGuideTopicForProduct(relatedId, legacyV1Enabled))
    .filter((related): related is NonNullable<typeof related> => related !== null);

  return (
    <article
      className="guide-topic-reader"
      aria-labelledby="guide-topic-title"
      data-guide-topic-id={topicId}
    >
      <header className="guide-topic-header">
        <p className="eyebrow">Assunto do guia</p>
        <h1 id="guide-topic-title" ref={titleRef} tabIndex={-1}>
          {topic.title}
        </h1>
        <p>{topic.summary}</p>
      </header>

      <section className="guide-topic-layer">
        <h2 className="guide-topic-layer-title">Em poucas palavras</h2>
        <p>{topic.blocks.inPlainWords}</p>
      </section>

      <section className="guide-topic-layer">
        <h2 className="guide-topic-layer-title">Por que aparece aqui</h2>
        <p>{topic.blocks.whyItAppears}</p>
      </section>

      <section className="guide-topic-layer">
        <h2 className="guide-topic-layer-title">O que acontece quando muda</h2>
        <p>{topic.blocks.whatChanges}</p>
      </section>

      <section className="guide-topic-layer guide-topic-example">
        <h2 className="guide-topic-layer-title">Exemplo simples</h2>
        <h3>{topic.blocks.example.title}</h3>
        <ol>
          {topic.blocks.example.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <p>{topic.blocks.example.conclusion}</p>
      </section>

      <details className="guide-topic-calculation" key={topic.id}>
        <summary className="guide-topic-layer-title">Ver cálculo completo</summary>
        <p className="guide-topic-formula">{topic.blocks.calculation.formula}</p>
        <dl className="guide-topic-variables">
          {topic.blocks.calculation.variables.map((variable) => (
            <div key={`${variable.symbol}:${variable.meaning}`}>
              <dt>{variable.symbol}</dt>
              <dd>
                {variable.meaning} ({variable.unit})
              </dd>
            </div>
          ))}
        </dl>
        <ul>
          {topic.blocks.calculation.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </details>

      <section className="guide-topic-layer guide-topic-limitations">
        <h2 className="guide-topic-layer-title">Limitações relacionadas</h2>
        <ul>
          {topic.blocks.limitations.map((limitation) => (
            <li key={limitation}>{limitation}</li>
          ))}
        </ul>
      </section>

      {relatedTopics.length > 0 ? (
        <nav className="guide-related-topics" aria-labelledby="guide-related-topics-title">
          <h2 id="guide-related-topics-title">Assuntos relacionados</h2>
          <ul>
            {relatedTopics.map((related) => (
              <li key={related.id}>
                <button type="button" onClick={() => onSelectTopic(related.id)}>
                  {related.title}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </article>
  );
}
