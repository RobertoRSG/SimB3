import type { OperationalMarkerViewModel } from "../operationalMarketViewModel";

export interface ChartMarkerLegendProps {
  markers: readonly OperationalMarkerViewModel[];
}

export function ChartMarkerLegend({ markers }: ChartMarkerLegendProps) {
  const seen = new Map<string, OperationalMarkerViewModel>();
  for (const marker of markers) {
    if (!seen.has(marker.label)) {
      seen.set(marker.label, marker);
    }
  }
  const entries = [...seen.values()];

  if (entries.length === 0) {
    return null;
  }

  return (
    <ul className="chart-marker-legend" aria-label="Legenda dos marcadores do gráfico">
      {entries.map((entry) => {
        const isTriangle = entry.shape === "triangle" || entry.shape === "triangle-down";
        return (
          <li key={entry.label}>
            <span
              className={`chart-marker-glyph is-${entry.shape}`}
              style={{
                background: isTriangle ? "transparent" : entry.fill,
                color: entry.fill,
                ...(isTriangle ? {} : { borderColor: entry.ring ?? entry.fill }),
              }}
              aria-hidden="true"
            />
            {entry.label}
          </li>
        );
      })}
    </ul>
  );
}
