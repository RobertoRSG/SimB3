import { Component, createRef, type ErrorInfo, type ReactNode } from "react";

export interface AppErrorBoundaryProps {
  children: ReactNode;
  reloadPage?: () => void;
}

interface AppErrorBoundaryState {
  hasError: boolean;
}

export class AppErrorBoundary extends Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = { hasError: false };
  private readonly headingRef = createRef<HTMLHeadingElement>();

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    this.headingRef.current?.focus();
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const reloadPage = this.props.reloadPage ?? (() => window.location.reload());

    return (
      <main className="app-error-boundary-shell">
        <section
          className="app-error-boundary-card"
          role="alert"
          aria-labelledby="app-error-boundary-title"
        >
          <p className="eyebrow">Recuperação segura</p>
          <h1
            id="app-error-boundary-title"
            ref={this.headingRef}
            tabIndex={-1}
          >
            O simulador encontrou um erro inesperado
          </h1>
          <p>
            Seus dados locais não foram apagados. Recarregue a aplicação para tentar recuperar a
            tela atual.
          </p>
          <button type="button" onClick={reloadPage}>
            Recarregar aplicação
          </button>
        </section>
      </main>
    );
  }
}
