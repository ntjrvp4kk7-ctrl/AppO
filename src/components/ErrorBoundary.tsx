import React from 'react';
import { AlertTriangle, RotateCcw, Trash2 } from 'lucide-react';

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

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const message =
      error instanceof Error
        ? error.message
        : typeof error === 'string'
        ? error
        : 'Unexpected application error';
    return { hasError: true, errorMessage: message };
  }

  componentDidCatch(error: unknown, errorInfo: React.ErrorInfo): void {
    console.error('FieldLog ErrorBoundary caught an error:', error, errorInfo);
  }

  handleReload = () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('reload', String(Date.now()));
      window.location.replace(url.toString());
    } catch {
      window.location.reload();
    }
  };

  handleResetCacheAndReload = () => {
    try {
      localStorage.removeItem('paint_patch_worklog_v3');
      localStorage.removeItem('paint_patch_auth_v3');
      localStorage.removeItem('paint_patch_snapshots_v1');
    } catch {
      // ignore storage errors
    }
    this.handleReload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-fl-bg text-fl-text flex items-center justify-center p-6 font-sans">
          <div className="w-full max-w-sm bg-fl-surface border border-fl-border rounded-2xl p-6 space-y-5 shadow-2xl text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-fl-danger-soft flex items-center justify-center text-fl-danger">
              <AlertTriangle className="w-7 h-7" />
            </div>

            <div className="space-y-1.5">
              <h1 className="text-xl font-bold text-fl-text tracking-tight">
                FieldLog Needed a Restart
              </h1>
              <p className="text-xs text-fl-muted leading-relaxed">
                A display error prevented the screen from loading. Tap Reload below to get right back to your work logs.
              </p>
              {this.state.errorMessage && (
                <p className="text-[11px] font-mono text-fl-muted bg-fl-surface-2 rounded-xl p-2.5 mt-2 break-words">
                  {this.state.errorMessage}
                </p>
              )}
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={this.handleReload}
                className="w-full min-h-[44px] py-2.5 bg-fl-accent hover:bg-fl-accent-hover text-fl-accent-fg font-semibold rounded-xl text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reload App</span>
              </button>

              <button
                type="button"
                onClick={this.handleResetCacheAndReload}
                className="w-full min-h-[42px] py-2.5 bg-fl-surface-2 hover:bg-fl-danger-soft text-fl-danger font-semibold rounded-xl text-xs flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Corrupted Cache & Reload</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
