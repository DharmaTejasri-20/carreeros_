import React, { useEffect } from 'react';
import {
  AlertTriangle,
  Clock,
  KeyRound,
  RefreshCw,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import { ApiError } from '../lib/api';
import { DEMO_AI_RESULT_LABEL } from '../lib/demoAi';

export function ModuleSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true" aria-label="Loading module content">
      <div className="h-24 rounded-xl bg-slate-900/70 border border-slate-800/80" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="h-32 rounded-xl bg-slate-900/60 border border-slate-800/70" />
        ))}
      </div>
    </div>
  );
}

export function DemoAiBanner({ className = '' }: { className?: string }) {
  return (
    <div
      role="note"
      className={`rounded-lg border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 flex items-center gap-2 text-xs text-amber-200 ${className}`}
    >
      <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
      <span>{DEMO_AI_RESULT_LABEL}</span>
    </div>
  );
}

export function AiSetupNotice({
  aiConfigured,
  checking = false,
  isDemoMode = false,
  onRecheck,
  onTryDemo,
  errorDetail,
  compact = false,
}: {
  aiConfigured: boolean;
  checking?: boolean;
  isDemoMode?: boolean;
  onRecheck?: () => void;
  onTryDemo?: () => void;
  errorDetail?: string;
  compact?: boolean;
}) {
  if (isDemoMode || checking || aiConfigured) return null;

  return (
    <div
      role="alert"
      className={`rounded-xl border border-amber-500/40 bg-amber-950/35 ${
        compact ? 'px-4 py-2.5' : 'p-4'
      } flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
    >
      <div className="flex items-start gap-2.5">
        <KeyRound className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1">
          <p className="text-xs font-semibold text-amber-100">
            Live Gemini AI requires GEMINI_API_KEY configuration
          </p>
          <p className="text-xs text-amber-200/90 leading-relaxed">
            Add <code className="px-1 py-0.5 rounded bg-slate-900 text-amber-100">GEMINI_API_KEY</code>{' '}
            in Render Environment Variables (or environment secrets) and restart the service to enable live AI generation.
            {errorDetail ? ` (${errorDetail})` : ''}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {onRecheck && (
          <button
            type="button"
            onClick={onRecheck}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-xs font-medium text-amber-100 whitespace-nowrap transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Re-check API Status
          </button>
        )}
        {onTryDemo && (
          <button
            type="button"
            onClick={onTryDemo}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 hover:border-blue-500/50 bg-slate-900/70 text-xs font-medium text-slate-200 whitespace-nowrap transition-colors"
          >
            Try Demo Mode
          </button>
        )}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div className="fixed inset-0 bg-black/75 backdrop-blur-xs" onClick={onCancel} />
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-slate-700/80 bg-[#0D1528] p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <h2 id="confirm-dialog-title" className="font-display text-base font-semibold text-white">
            {title}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{description}</p>
        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-medium text-slate-200 transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2 rounded-lg text-xs font-semibold text-white transition-colors ${
              tone === 'danger'
                ? 'bg-rose-600 hover:bg-rose-500'
                : 'bg-blue-600 hover:bg-blue-500'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function WorkspaceInitSkeleton({
  timedOut = false,
  error = null,
  onRetry,
  onTryDemo,
  onBackToLanding,
}: {
  timedOut?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onTryDemo?: () => void;
  onBackToLanding?: () => void;
}) {
  const showRecovery = timedOut || Boolean(error);

  return (
    <div
      role={showRecovery ? 'alert' : 'status'}
      aria-live="polite"
      className="min-h-screen bg-[#080D1A] text-slate-100 flex flex-col"
    >
      <header className="border-b border-slate-800/80 bg-[#0A1020]/90 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="font-display text-xl font-bold text-white tracking-tight">CareerOS</span>
          <span className="text-xs text-slate-400">
            {showRecovery ? 'Initialization paused' : 'Loading your career workspace...'}
          </span>
        </div>
        {onBackToLanding && (
          <button
            type="button"
            onClick={onBackToLanding}
            className="text-xs text-slate-400 hover:text-white border border-slate-800 px-3 py-1.5 rounded-lg"
          >
            Back to Landing
          </button>
        )}
      </header>

      <div className="flex-1 max-w-6xl w-full mx-auto p-6 space-y-6">
        {showRecovery ? (
          <div className="rounded-2xl border border-amber-500/40 bg-amber-950/30 p-6 space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <h1 className="font-display text-lg font-semibold text-white">
                  {timedOut
                    ? 'Workspace initialization took longer than expected'
                    : 'Unable to initialize your workspace'}
                </h1>
                <p className="text-xs sm:text-sm text-amber-200/90 leading-relaxed">
                  {error ||
                    'Firebase authentication or cloud profile sync did not respond within 9 seconds. Check your network connection or try the interactive demo.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  Retry Initialization
                </button>
              )}
              {onTryDemo && (
                <button
                  type="button"
                  onClick={onTryDemo}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-700 hover:border-blue-500/50 bg-slate-900/70 text-xs font-medium text-slate-200 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
                  Try Interactive Demo
                </button>
              )}
            </div>
          </div>
        ) : null}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-pulse" aria-hidden="true">
          <div className="hidden lg:block lg:col-span-3 space-y-3">
            <div className="h-10 rounded-lg bg-slate-900/80 border border-slate-800/80" />
            <div className="h-64 rounded-xl bg-slate-900/70 border border-slate-800/80" />
          </div>
          <div className="lg:col-span-9 space-y-5">
            <div className="h-36 rounded-2xl bg-slate-900/80 border border-blue-500/20" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="h-32 rounded-xl bg-slate-900/70 border border-slate-800/80" />
              <div className="h-32 rounded-xl bg-slate-900/70 border border-slate-800/80" />
              <div className="h-32 rounded-xl bg-slate-900/70 border border-slate-800/80" />
            </div>
            <div className="h-44 rounded-xl bg-slate-900/60 border border-slate-800/80" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function ErrorRetryCard({
  error,
  onRetry,
  title,
}: {
  error: unknown;
  onRetry?: () => void;
  title?: string;
}) {
  const isApi = error instanceof ApiError;
  const kind = isApi ? error.kind : 'server';
  const message =
    error instanceof Error ? error.message : typeof error === 'string' ? error : 'Something went wrong.';

  const Icon = kind === 'offline' || kind === 'timeout' ? WifiOff : kind === 'rate_limit' ? Clock : AlertTriangle;

  return (
    <div
      role="alert"
      className="rounded-xl border border-amber-500/40 bg-amber-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
    >
      <div className="flex items-start gap-3">
        <Icon className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1">
          <p className="text-sm font-medium text-amber-100">
            {title ||
              (kind === 'rate_limit'
                ? 'AI rate limit reached'
                : kind === 'offline'
                  ? 'Connection unavailable'
                  : kind === 'timeout'
                    ? 'Request timed out'
                    : kind === 'not_configured'
                      ? 'AI key not configured'
                      : 'AI request failed')}
          </p>
          <p className="text-xs text-amber-200/90 leading-relaxed">{message}</p>
        </div>
      </div>

      {onRetry && (!isApi || error.retryable) && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-xs font-medium text-amber-100 whitespace-nowrap shrink-0 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          Retry
        </button>
      )}
    </div>
  );
}

export function EmptyStateCard({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="glass-surface rounded-xl p-6 text-center space-y-3">
      <p className="font-display text-base font-semibold text-white">{title}</p>
      <p className="text-sm text-slate-300 max-w-lg mx-auto">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white transition-colors"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
