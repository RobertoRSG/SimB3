import { useEffect, useState } from "react";
import type { Portfolio } from "../../domain/types";

interface PortfolioManagerProps {
  portfolios: Portfolio[];
  selectedPortfolioId: string;
  onSelectPortfolio: (portfolioId: string) => void;
  onCreatePortfolio: () => void;
  onDuplicatePortfolio: (portfolioId: string) => void;
  onRenamePortfolio: (portfolioId: string, name: string) => void;
  onDeletePortfolio: (portfolioId: string) => void;
  onTogglePresetPicker: () => void;
}

export function PortfolioManager({
  portfolios,
  selectedPortfolioId,
  onSelectPortfolio,
  onCreatePortfolio,
  onDuplicatePortfolio,
  onRenamePortfolio,
  onDeletePortfolio,
  onTogglePresetPicker,
}: PortfolioManagerProps) {
  const selectedPortfolio =
    portfolios.find((portfolio) => portfolio.id === selectedPortfolioId) ?? portfolios[0];
  const [draftName, setDraftName] = useState(selectedPortfolio?.name ?? "");
  const canDelete = portfolios.length > 1 && Boolean(selectedPortfolio);

  useEffect(() => {
    setDraftName(selectedPortfolio?.name ?? "");
  }, [selectedPortfolio?.id, selectedPortfolio?.name]);

  return (
    <section className="panel portfolio-manager">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Carteiras</p>
          <h2>Gerenciador</h2>
        </div>
        <button type="button" onClick={onCreatePortfolio}>
          Nova carteira
        </button>
      </div>

      <div className="portfolio-manager-grid">
        <div className="portfolio-tabs" aria-label="Carteiras da simulação">
          {portfolios.map((portfolio) => (
            <button
              className={
                portfolio.id === selectedPortfolio?.id
                  ? "portfolio-tab active"
                  : "portfolio-tab"
              }
              key={portfolio.id}
              type="button"
              onClick={() => onSelectPortfolio(portfolio.id)}
            >
              {portfolio.name}
            </button>
          ))}
        </div>

        <div className="portfolio-actions">
          <label>
            Nome da carteira
            <input
              value={draftName}
              onChange={(event) => setDraftName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && selectedPortfolio) {
                  onRenamePortfolio(selectedPortfolio.id, draftName);
                }
              }}
            />
          </label>
          <div className="button-row portfolio-command-row">
            <button
              type="button"
              disabled={!selectedPortfolio || draftName.trim() === selectedPortfolio.name}
              onClick={() => {
                if (selectedPortfolio) {
                  onRenamePortfolio(selectedPortfolio.id, draftName);
                }
              }}
            >
              Renomear
            </button>
            <button
              type="button"
              disabled={!selectedPortfolio}
              onClick={() => {
                if (selectedPortfolio) {
                  onDuplicatePortfolio(selectedPortfolio.id);
                }
              }}
            >
              Duplicar
            </button>
            <button
              type="button"
              disabled={!canDelete}
              onClick={() => {
                if (selectedPortfolio) {
                  onDeletePortfolio(selectedPortfolio.id);
                }
              }}
            >
              Excluir
            </button>
            <button type="button" onClick={onTogglePresetPicker}>
              Aplicar estratégia
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
