export function InsightSummary({
  status,
  title,
  interpretation,
}: {
  status: string;
  title: string;
  interpretation: string;
}) {
  return (
    <section className="insight-summary" data-status={status}>
      <p className="eyebrow">Leitura da simulacao</p>
      <h2>{title}</h2>
      <p>{interpretation}</p>
    </section>
  );
}
