import React from 'react';
import { AlertTriangle, Clock, RefreshCw, WifiOff } from 'lucide-react';
import { ApiError } from '../lib/api';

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
