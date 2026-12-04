import type { ReactNode } from "react";

export type DashboardTabId = "study" | "diagnostic" | "replay" | "details";

export interface DashboardTab {
  id: DashboardTabId;
  label: string;
}

interface DashboardTabsProps {
  activeTab: DashboardTabId;
  tabs: DashboardTab[];
  onChange: (tab: DashboardTabId) => void;
  children: ReactNode;
}

export function DashboardTabs({ activeTab, tabs, onChange, children }: DashboardTabsProps) {
  return (
    <section className="dashboard" aria-label="Dashboard da simulacao">
      <div className="dashboard-tabs" role="tablist" aria-label="Visualizacoes do dashboard">
        {tabs.map((tab) => {
          const tabId = `dashboard-tab-${tab.id}`;
          const panelId = `dashboard-panel-${tab.id}`;

          return (
            <button
              key={tab.id}
              id={tabId}
              className={tab.id === activeTab ? "dashboard-tab active" : "dashboard-tab"}
              type="button"
              role="tab"
              aria-selected={tab.id === activeTab}
              aria-controls={panelId}
              onClick={() => onChange(tab.id)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;

        return (
          <div
            key={tab.id}
            className="dashboard-content"
            id={`dashboard-panel-${tab.id}`}
            role="tabpanel"
            aria-labelledby={`dashboard-tab-${tab.id}`}
            hidden={!isActive}
          >
            {isActive ? children : null}
          </div>
        );
      })}
    </section>
  );
}
