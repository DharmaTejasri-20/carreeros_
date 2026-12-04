import React, { useState } from 'react';
import { Check, ExternalLink, Info, RefreshCw, Sparkles, X } from 'lucide-react';
import type { AiGroundingMeta } from '../types/career';
import { trackEvent } from '../lib/analytics';
import { DEMO_AI_RESULT_LABEL } from '../lib/demoAi';

interface AiGroundingCardProps {
  title?: string;
  grounding?: AiGroundingMeta;
  onAccept?: () => void;
  acceptLabel?: string;
  onDismiss?: () => void;
  onRegenerate?: () => void;
  regenerating?: boolean;
  sourceModule?: string;
  isDemoResult?: boolean;
}

export function AiGroundingCard({
  title = 'Why this recommendation',
  grounding,
  onAccept,
  acceptLabel = 'Accept recommendation',
  onDismiss,
  onRegenerate,
  regenerating = false,
  sourceModule = 'module',
  isDemoResult = false,
}: AiGroundingCardProps) {
  const [status, setStatus] = useState<'idle' | 'accepted' | 'dismissed'>('idle');

  if (!grounding || status === 'dismissed') return null;

  return (
    <aside
      aria-label="AI recommendation reasoning"
      className={`rounded-xl border p-4 space-y-3 text-sm ${
        isDemoResult
          ? 'border-amber-500/30 bg-amber-950/15'
          : 'border-blue-500/25 bg-blue-950/20'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-blue-300">
          <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{title}</span>
          <span aria-hidden="true">·</span>
          <span className={isDemoResult ? 'text-amber-300 font-medium' : 'text-slate-400 font-normal'}>
            {isDemoResult ? DEMO_AI_RESULT_LABEL : 'AI-generated content — review before using'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {onRegenerate && (
            <button
              type="button"
              onClick={onRegenerate}
              disabled={regenerating}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-700 hover:border-slate-500 text-xs text-slate-300 hover:text-white disabled:opacity-50 transition-colors"
            >
              <RefreshCw className={`w-3 h-3 ${regenerating ? 'animate-spin' : ''}`} aria-hidden="true" />
              Regenerate
            </button>
          )}
          {onAccept && status !== 'accepted' && (
            <button
              type="button"
              onClick={() => {
                trackEvent('ai_recommendation_accepted', { sourceModule });
                setStatus('accepted');
                onAccept();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-600/25 hover:bg-blue-600/40 border border-blue-500/40 text-xs font-medium text-blue-200 transition-colors"
            >
              <Check className="w-3 h-3" aria-hidden="true" />
              {acceptLabel}
            </button>
          )}
          {status === 'accepted' && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-300">
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              Applied
            </span>
          )}
          {onDismiss && (
            <button
              type="button"
              aria-label="Dismiss AI explanation"
              onClick={() => {
                trackEvent('ai_recommendation_dismissed', { sourceModule });
                setStatus('dismissed');
                onDismiss();
              }}
              className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <p className="text-slate-200 text-xs sm:text-sm leading-relaxed">{grounding.whySelected}</p>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-800/80 text-xs">
        <div>
          <span className="text-slate-400 block">Time &amp; Impact</span>
          <span className="text-slate-200 font-medium">
            {grounding.estimatedTime} · {grounding.expectedImpact}
          </span>
        </div>
        <div>
          <span className="text-slate-400 block">Done When</span>
          <span className="text-slate-200">{grounding.completionCriteria}</span>
        </div>
        <div>
          <span className="text-slate-400 flex items-center gap-1">
            <Info className="w-3 h-3" aria-hidden="true" />
            Profile signals used
          </span>
          <span className="text-slate-300">{grounding.dataUsed.join(', ')}</span>
        </div>
      </div>

      {grounding.reviewWarning && (
        <p className="text-[11px] text-amber-300/90 bg-amber-950/25 border border-amber-500/25 rounded-lg px-3 py-2">
          {grounding.reviewWarning}
        </p>
      )}

      {grounding.sourceLinks && grounding.sourceLinks.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
          <span className="text-slate-400">References:</span>
          {grounding.sourceLinks.map((src) => (
            <a
              key={src.url}
              href={src.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-700 hover:border-blue-500/50 text-blue-300 hover:text-blue-200 transition-colors"
            >
              {src.label}
              <ExternalLink className="w-2.5 h-2.5" aria-hidden="true" />
            </a>
          ))}
        </div>
      )}
    </aside>
  );
}
