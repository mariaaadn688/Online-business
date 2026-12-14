import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = error.message || 'Khalad lama filaan ah ayaa dhacay.';
    try {
      const parsed = JSON.parse(readable) as { error?: unknown };
      if (parsed && typeof parsed.error === 'string' && parsed.error.trim()) {
        readable = parsed.error;
      }
    } catch {
      // Plain error message
    }
    return {
      hasError: true,
      errorMessage: readable,
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-surface flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-surface-container-lowest border border-outline-variant rounded-xl p-8 flex flex-col gap-4">
            <h1 className="font-headline text-2xl font-bold text-on-surface">
              Khalad ayaa ka dhacay codsiga
            </h1>
            <p className="font-body text-sm text-on-surface-variant leading-relaxed">
              Waxaa dhacay cilad farsamo intii lagu jiray kaydinta ama soo akhrinta xogta. Fadlan dib u cusboonaysii bogga.
            </p>
            <div className="p-3 rounded-md bg-error-container text-on-error-container font-mono text-xs break-all">
              {this.state.errorMessage}
            </div>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: '' });
                window.location.reload();
              }}
              className="self-start px-5 py-2.5 rounded-md bg-primary text-on-primary text-sm font-semibold hover:bg-primary-container transition-colors"
            >
              Dib u bilow bogga
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
