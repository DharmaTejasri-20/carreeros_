import React, { useState } from 'react';
import { Check, Info, RefreshCw, Sparkles, X } from 'lucide-react';
import type { AiGroundingMeta } from '../types/career';
import { trackEvent } from '../lib/analytics';

interface AiGroundingCardProps {
  title?: string;
  grounding?: AiGroundingMeta;
  onAccept?: () => void;
  acceptLabel?: string;
  onDismiss?: () => void;
  onRegenerate?: () => void;
  regenerating?: boolean;
  sourceModule?: string;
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
}: AiGroundingCardProps) {
  const [status, setStatus] = useState<'idle' | 'accepted' | 'dismissed'>('idle');

  if (!grounding || status === 'dismissed') return null;

  return (
    <aside
      aria-label="AI recommendation reasoning"
      className="rounded-xl border border-blue-500/25 bg-blue-950/20 p-4 space-y-3 text-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-medium text-blue-300">
          <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{title}</span>
          <span aria-hidden="true">·</span>
          <span className="text-slate-400 font-normal">AI-generated content — review before using</span>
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
    </aside>
  );
}
