import { GUIDE_TOPICS } from "../../guide/guideCatalog";
import { GUIDE_METRICS } from "../../guide/guideMetricInventory";
import { searchGuideTopics } from "../../guide/guideSearch";
import type { GuideTopic, GuideTopicId } from "../../guide/guideTypes";

export interface GuideSearchProps {
  query: string;
  topics?: readonly GuideTopic[];
  onQueryChange: (query: string) => void;
  onSelectTopic: (topicId: GuideTopicId) => void;
}

export function GuideSearch({
  query,
  topics = GUIDE_TOPICS,
  onQueryChange,
  onSelectTopic,
}: GuideSearchProps) {
  const results = searchGuideTopics(topics, GUIDE_METRICS, query);
  const hasQuery = query.trim().length > 0;

  return (
    <section className="guide-search" aria-labelledby="guide-search-label">
      <label id="guide-search-label" htmlFor="guide-search-input">
        Buscar no guia
      </label>
      <input
        id="guide-search-input"
        type="search"
        value={query}
        autoComplete="off"
        placeholder="Ex.: juros, volatilidade ou ordens"
        onChange={(event) => onQueryChange(event.currentTarget.value)}
      />

      <p className="guide-search-status" role="status" aria-live="polite">
        {!hasQuery
          ? "Digite um termo para consultar o guia local."
          : results.length === 0
            ? "Nenhum assunto encontrado; tente buscar por juros, volatilidade ou ordens."
            : `${results.length} ${results.length === 1 ? "assunto encontrado" : "assuntos encontrados"}.`}
      </p>

      {hasQuery && results.length > 0 ? (
        <div className="guide-search-results" aria-label="Resultados da busca">
          {results.map((topic) => (
            <article key={topic.id} className="guide-search-result">
              <button type="button" onClick={() => onSelectTopic(topic.id)}>
                {topic.title}
              </button>
              <p>{topic.summary}</p>
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}
