import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ModuleErrorBoundary extends React.Component<
  { children: React.ReactNode; moduleName: string },
  State
> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Module failed to render.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="glass-surface rounded-xl p-6 border border-rose-500/35 space-y-3"
        >
          <div className="flex items-center gap-2 text-rose-300 text-sm font-semibold">
            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            <span>{this.props.moduleName} hit an unexpected display error</span>
          </div>
          <p className="text-xs text-slate-300">{this.state.message}</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Reload Module
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
