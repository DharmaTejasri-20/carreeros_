export type AnalyticsEventName =
  | 'onboarding_started'
  | 'onboarding_completed'
  | 'first_task_started'
  | 'first_task_completed'
  | 'roadmap_milestone_completed'
  | 'ai_recommendation_accepted'
  | 'ai_recommendation_dismissed'
  | 'project_created'
  | 'resume_audit_completed'
  | 'application_added'
  | 'user_returned';

export interface AnalyticsRecord {
  event: AnalyticsEventName;
  timestamp: string;
  metadata?: Record<string, string | number | boolean>;
}

const STORAGE_KEY = 'careeros_product_events_v1';

export function trackEvent(
  event: AnalyticsEventName,
  metadata?: Record<string, string | number | boolean>
): void {
  try {
    // Strip any potential sensitive keys defensively
    const safeMeta: Record<string, string | number | boolean> = {};
    if (metadata) {
      for (const [key, val] of Object.entries(metadata)) {
        const lower = key.toLowerCase();
        if (lower.includes('email') || lower.includes('token') || lower.includes('secret')) continue;
        safeMeta[key] = val;
      }
    }

    const entry: AnalyticsRecord = {
      event,
      timestamp: new Date().toISOString(),
      ...(Object.keys(safeMeta).length > 0 ? { metadata: safeMeta } : {}),
    };

    const existing = getTrackedEvents();
    const updated = [...existing.slice(-99), entry];
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    }
  } catch {
    // Analytics must never break user flows
  }
}

export function getTrackedEvents(): AnalyticsRecord[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AnalyticsRecord[]) : [];
  } catch {
    return [];
  }
}
