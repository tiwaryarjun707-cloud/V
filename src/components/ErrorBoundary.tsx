import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering issue occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('V Application Boundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#06070c] text-zinc-100 p-6">
          <div className="max-w-md w-full rounded-2xl border border-amber-500/30 bg-zinc-950/95 p-8 text-center">
            <h1 className="text-2xl font-semibold tracking-tight mb-3">Something interrupted V</h1>
            <p className="text-sm text-zinc-400 mb-6 break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="px-5 py-2.5 rounded-lg bg-amber-500 text-zinc-950 font-medium text-sm hover:bg-amber-400 transition-colors"
            >
              Reload V
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
