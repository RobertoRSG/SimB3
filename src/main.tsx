import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { requestPersistentStorage } from "./storage/persistentStorage";
import { AppErrorBoundary } from "./ui/components/AppErrorBoundary";
import "./styles.css";

void requestPersistentStorage(navigator.storage);

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </React.StrictMode>,
);
