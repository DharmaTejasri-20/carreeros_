import type {
  AiGroundingMeta,
  CareerDiscoveryResult,
  DailyTask,
  First7DayItem,
  IdentityAuditResult,
  InterviewQuestion,
  QuizQuestion,
  RoadmapMilestone,
  SkillGapResult,
  StudentProfile,
} from '../types/career';

export type ApiErrorKind = 'rate_limit' | 'auth_expired' | 'offline' | 'not_configured' | 'timeout' | 'server';

export class ApiError extends Error {
  kind: ApiErrorKind;
  retryable: boolean;
  status: number;

  constructor(message: string, kind: ApiErrorKind, status = 500) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
    this.retryable = kind === 'rate_limit' || kind === 'timeout' || kind === 'offline' || kind === 'server';
  }
}

async function postJson<T>(url: string, body: Record<string, unknown>, timeoutMs = 35000): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new ApiError('You appear to be offline. Reconnect to run AI analysis.', 'offline', 0);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    let data: (T & { error?: string; code?: string }) | null = null;
    try {
      data = (await response.json()) as T & { error?: string; code?: string };
    } catch {
      data = null;
    }

    if (!response.ok) {
      const msg = data?.error || `Request failed with status ${response.status}`;
      let kind: ApiErrorKind = 'server';
      if (response.status === 429 || data?.code === 'rate_limit') kind = 'rate_limit';
      else if (response.status === 401 || response.status === 403 || data?.code === 'auth_expired') kind = 'auth_expired';
      else if (response.status === 503 || data?.code === 'not_configured') kind = 'not_configured';
      throw new ApiError(msg, kind, response.status);
    }

    if (!data) {
      throw new ApiError('Empty response from CareerOS AI server.', 'server', response.status);
    }
    return data;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError('The AI request timed out on a slow connection. Please retry.', 'timeout', 408);
    }
    throw new ApiError(
      err instanceof Error ? err.message : 'Network error reaching CareerOS server.',
      'offline',
      0
    );
  } finally {
    clearTimeout(timer);
  }
}

export async function checkApiHealth(): Promise<{ ok: boolean; aiConfigured: boolean }> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return { ok: false, aiConfigured: false };
    return (await res.json()) as { ok: boolean; aiConfigured: boolean };
  } catch {
    return { ok: false, aiConfigured: false };
  }
}

export function generateFirst7Days(profile: StudentProfile): Promise<{
  planSummary: string;
  grounding: AiGroundingMeta;
  days: Array<Omit<First7DayItem, 'completed'>>;
}> {
  return postJson('/api/ai/first7days', { profile });
}

export function runCareerDiscovery(
  profile: StudentProfile,
  focusPrompt?: string
): Promise<CareerDiscoveryResult> {
  return postJson<CareerDiscoveryResult>('/api/ai/discover', { profile, focusPrompt });
}

export function generateAiRoadmap(
  profile: StudentProfile,
  timeframe: '3-Month' | '6-Month' | '12-Month',
  completedMilestones: string[]
): Promise<{
  grounding?: AiGroundingMeta;
  milestones: RoadmapMilestone[];
  dailyTasks: DailyTask[];
  adaptiveNotes: string[];
}> {
  return postJson('/api/ai/roadmap', { profile, timeframe, completedMilestones });
}

export function runSkillGapAnalysis(profile: StudentProfile): Promise<SkillGapResult> {
  return postJson<SkillGapResult>('/api/ai/skill-gap', { profile });
}

export function generateSkillQuiz(
  topic: string,
  level: string
): Promise<{ topic: string; questions: QuizQuestion[] }> {
  return postJson('/api/ai/quiz', { topic, level });
}

export function generateAiProjects(
  profile: StudentProfile,
  focusArea?: string
): Promise<{
  grounding?: AiGroundingMeta;
  projects: Array<{
    title: string;
    description: string;
    techStack: string[];
    roadmapSteps: string[];
    acceptanceCriteria?: string[];
    impactPitch: string;
  }>;
}> {
  return postJson('/api/ai/projects', { profile, focusArea });
}

export function runIdentityAudit(
  profile: StudentProfile,
  resumeText: string,
  githubHandle: string
): Promise<IdentityAuditResult> {
  return postJson<IdentityAuditResult>('/api/ai/identity', {
    profile,
    resumeText,
    githubHandle,
  });
}

export function tailorApplicationMaterials(
  profile: StudentProfile,
  company: string,
  targetRole: string,
  jobDescription?: string
): Promise<{
  matchScoreEstimate: number;
  tailoredResume: string;
  coverLetter: string;
  matchedKeywords: string[];
  grounding: AiGroundingMeta;
}> {
  return postJson('/api/ai/job-tailor', {
    profile,
    company,
    targetRole,
    jobDescription,
  });
}

export function generateInterviewQuestions(
  profile: StudentProfile,
  targetRole: string,
  company: string
): Promise<{ questions: InterviewQuestion[] }> {
  return postJson('/api/ai/interview', {
    mode: 'generate',
    profile,
    targetRole,
    company,
  });
}

export function evaluateMockAnswer(
  profile: StudentProfile,
  targetRole: string,
  company: string,
  question: string,
  answer: string
): Promise<{
  score: number;
  strengths: string[];
  improvements: string[];
  modelAnswerTip: string;
}> {
  return postJson('/api/ai/interview', {
    mode: 'evaluate',
    profile,
    targetRole,
    company,
    question,
    answer,
  });
}

export function askCareerAgent(
  message: string,
  profile: StudentProfile,
  contextSummary: string,
  history: Array<{ sender: string; content: string }>
): Promise<{
  reply: string;
  grounding?: AiGroundingMeta;
  nextBestActions: Array<{
    title: string;
    targetModule: string;
    reason: string;
    actionType?: string;
    estimatedMinutes?: number;
  }>;
}> {
  return postJson('/api/ai/agent', {
    message,
    profile,
    contextSummary,
    history,
  });
}
