import { useEffect, useRef, useState } from "react";

interface ImportExportBarProps {
  disabled?: boolean;
  onExport: () => void;
  onImport: (file: File) => void;
  onReset?: () => Promise<void>;
}

export function ImportExportBar({
  disabled = false,
  onExport,
  onImport,
  onReset,
}: ImportExportBarProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const resetTriggerRef = useRef<HTMLButtonElement | null>(null);
  const resetDialogRef = useRef<HTMLElement | null>(null);
  const resetTitleRef = useRef<HTMLHeadingElement | null>(null);
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);
  const [isResetPending, setIsResetPending] = useState(false);
  const [resetError, setResetError] = useState("");

  useEffect(() => {
    if (!isResetDialogOpen) return;

    resetTitleRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Tab") {
        const dialog = resetDialogRef.current;
        const focusableElements = dialog
          ? [...dialog.querySelectorAll<HTMLElement>(
            'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          )]
          : [];
        const firstFocusable = focusableElements[0];
        const lastFocusable = focusableElements[focusableElements.length - 1];
        const activeElement = document.activeElement;

        if (firstFocusable && lastFocusable) {
          const focusEscapedDialog = !dialog?.contains(activeElement);
          if (event.shiftKey && (activeElement === firstFocusable || focusEscapedDialog)) {
            event.preventDefault();
            lastFocusable.focus();
          } else if (
            !event.shiftKey && (
              activeElement === lastFocusable ||
              activeElement === resetTitleRef.current ||
              focusEscapedDialog
            )
          ) {
            event.preventDefault();
            firstFocusable.focus();
          }
        }
        return;
      }

      if (event.key === "Escape" && !isResetPending) {
        setIsResetDialogOpen(false);
        window.setTimeout(() => resetTriggerRef.current?.focus(), 0);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isResetDialogOpen, isResetPending]);

  const closeResetDialog = () => {
    setIsResetDialogOpen(false);
    window.setTimeout(() => resetTriggerRef.current?.focus(), 0);
  };

  const confirmReset = async () => {
    if (!onReset || isResetPending) return;

    setIsResetPending(true);
    setResetError("");
    try {
      await onReset();
      setIsResetDialogOpen(false);
    } catch (error) {
      setResetError(
        error instanceof Error
          ? error.message
          : "Não foi possível apagar os dados locais. Tente novamente.",
      );
    } finally {
      setIsResetPending(false);
    }
  };

  return (
    <>
      <div className="import-export-bar">
        <button type="button" disabled={disabled || isResetPending} onClick={onExport}>
          Exportar
        </button>
        <button
          type="button"
          disabled={disabled || isResetPending}
          onClick={() => inputRef.current?.click()}
        >
          Importar
        </button>
        {onReset ? (
          <button
            className="local-reset-trigger"
            ref={resetTriggerRef}
            type="button"
            disabled={disabled || isResetPending}
            onClick={() => {
              setResetError("");
              setIsResetDialogOpen(true);
            }}
          >
            Recomeçar do zero
          </button>
        ) : null}
        <input
          accept="application/json"
          aria-label="Importar projeto JSON"
          className="visually-hidden-file"
          disabled={disabled || isResetPending}
          ref={inputRef}
          tabIndex={-1}
          type="file"
          onChange={(event) => {
            if (disabled || isResetPending) {
              event.currentTarget.value = "";
              return;
            }
            const file = event.target.files?.[0];
            if (file) {
              onImport(file);
            }
            event.currentTarget.value = "";
          }}
        />
      </div>

      {isResetDialogOpen ? (
        <div
          className="local-reset-dialog-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isResetPending) {
              closeResetDialog();
            }
          }}
        >
          <section
            className="local-reset-dialog"
            ref={resetDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="local-reset-title"
            aria-describedby="local-reset-description"
          >
            <p className="eyebrow">Dados deste navegador</p>
            <h2 id="local-reset-title" ref={resetTitleRef} tabIndex={-1}>
              Recomeçar do zero?
            </h2>
            <p id="local-reset-description">
              Esta ação apaga permanentemente todas as simulações, contas, históricos e
              configurações salvas neste navegador, além da preferência do onboarding.
            </p>
            <p>Se quiser guardar uma cópia, exporte o projeto antes de continuar.</p>
            {resetError ? <p className="local-reset-error" role="alert">{resetError}</p> : null}
            <div className="local-reset-dialog-actions">
              <button type="button" disabled={isResetPending} onClick={onExport}>
                Exportar antes
              </button>
              <button
                type="button"
                disabled={isResetPending}
                onClick={closeResetDialog}
              >
                Cancelar
              </button>
              <button
                className="danger-button"
                type="button"
                disabled={isResetPending}
                onClick={() => void confirmReset()}
              >
                {isResetPending ? "Apagando dados..." : "Apagar dados locais"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}
