import type {
  AiGroundingMeta,
  CareerDiagnosisReport,
  CareerDiscoveryResult,
  DailyTask,
  First7DayItem,
  IdentityAuditResult,
  InterviewQuestion,
  ProjectDoc,
  QuizQuestion,
  RoadmapMilestone,
  SkillGapResult,
  StudentProfile,
} from '../types/career';
import {
  demoAskCareerAgent,
  demoEvaluateMockAnswer,
  demoGenerateAiProjects,
  demoGenerateAiRoadmap,
  demoGenerateCareerDiagnosis,
  demoGenerateFirst7Days,
  demoGenerateInterviewQuestions,
  demoGenerateSkillQuiz,
  demoReviewProjectProof,
  demoRunCareerDiscovery,
  demoRunIdentityAudit,
  demoRunSkillGapAnalysis,
  demoTailorApplicationMaterials,
  inspectResumeStructureLocal,
} from './demoAi';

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

export interface AiCallOptions {
  isDemoMode?: boolean;
  signal?: AbortSignal;
}

const inFlightRequests = new Map<string, Promise<unknown>>();

async function postJson<T>(
  url: string,
  body: Record<string, unknown>,
  timeoutMs = 32000,
  externalSignal?: AbortSignal
): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new ApiError('You appear to be offline. Reconnect to run AI analysis.', 'offline', 0);
  }

  const dedupeKey = `${url}:${JSON.stringify(body)}`;
  const existing = inFlightRequests.get(dedupeKey) as Promise<T> | undefined;
  if (existing && !externalSignal) {
    return existing;
  }

  const requestPromise = (async () => {
    const controller = new AbortController();
    let timedOut = false;
    const onExternalAbort = () => controller.abort();
    if (externalSignal) {
      if (externalSignal.aborted) {
        controller.abort();
      } else {
        externalSignal.addEventListener('abort', onExternalAbort, { once: true });
      }
    }
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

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
        else if (response.status === 504 || response.status === 408 || data?.code === 'timeout') kind = 'timeout';
        throw new ApiError(msg, kind, response.status);
      }

      if (!data) {
        throw new ApiError('Empty response from CareerOS AI server.', 'server', response.status);
      }
      return data;
    } catch (err) {
      if (err instanceof ApiError) throw err;
      if (err instanceof Error && err.name === 'AbortError') {
        if (timedOut) {
          throw new ApiError('The AI request timed out on a slow connection. Please retry.', 'timeout', 408);
        }
        throw new ApiError('Request was cancelled.', 'timeout', 499);
      }
      throw new ApiError(
        err instanceof Error ? err.message : 'Network error reaching CareerOS server.',
        'offline',
        0
      );
    } finally {
      clearTimeout(timer);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
      inFlightRequests.delete(dedupeKey);
    }
  })();

  if (!externalSignal) {
    inFlightRequests.set(dedupeKey, requestPromise);
  }
  return requestPromise;
}

export async function checkApiHealth(timeoutMs = 6500): Promise<{
  ok: boolean;
  aiConfigured: boolean;
  model?: string;
  error?: string;
}> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch('/api/health', { signal: controller.signal });
    if (!res.ok) {
      return { ok: false, aiConfigured: false, error: `Health endpoint returned ${res.status}` };
    }
    const json = (await res.json()) as { ok: boolean; aiConfigured: boolean; model?: string };
    return { ok: Boolean(json.ok), aiConfigured: Boolean(json.aiConfigured), model: json.model };
  } catch (err) {
    const msg =
      err instanceof Error && err.name === 'AbortError'
        ? 'API health check timed out.'
        : err instanceof Error
          ? err.message
          : 'Could not reach CareerOS API server.';
    return { ok: false, aiConfigured: false, error: msg };
  } finally {
    clearTimeout(timer);
  }
}

export function generateFirst7Days(
  profile: StudentProfile,
  options?: AiCallOptions
): Promise<{
  planSummary: string;
  grounding: AiGroundingMeta;
  days: Array<Omit<First7DayItem, 'completed'>>;
  isDemoResult?: boolean;
}> {
  if (options?.isDemoMode) return demoGenerateFirst7Days(profile);
  return postJson('/api/ai/first7days', { profile }, 32000, options?.signal);
}

export function generateCareerDiagnosis(
  profile: StudentProfile,
  options?: AiCallOptions
): Promise<CareerDiagnosisReport> {
  if (options?.isDemoMode) return demoGenerateCareerDiagnosis(profile);
  return postJson<CareerDiagnosisReport>('/api/ai/diagnosis', { profile }, 32000, options?.signal);
}

export function runCareerDiscovery(
  profile: StudentProfile,
  focusPrompt?: string,
  options?: AiCallOptions
): Promise<CareerDiscoveryResult & { isDemoResult?: boolean }> {
  if (options?.isDemoMode) return demoRunCareerDiscovery(profile, focusPrompt);
  return postJson<CareerDiscoveryResult>('/api/ai/discover', { profile, focusPrompt }, 32000, options?.signal);
}

export function generateAiRoadmap(
  profile: StudentProfile,
  timeframe: '3-Month' | '6-Month' | '12-Month',
  completedMilestones: string[],
  options?: AiCallOptions & { level?: 'Beginner' | 'Intermediate' | 'Advanced' }
): Promise<{
  grounding?: AiGroundingMeta;
  milestones: RoadmapMilestone[];
  dailyTasks: DailyTask[];
  adaptiveNotes: string[];
  isDemoResult?: boolean;
}> {
  if (options?.isDemoMode) {
    return demoGenerateAiRoadmap(profile, timeframe, completedMilestones, options?.level);
  }
  return postJson(
    '/api/ai/roadmap',
    { profile, timeframe, completedMilestones, level: options?.level },
    32000,
    options?.signal
  );
}

export function runSkillGapAnalysis(
  profile: StudentProfile,
  options?: AiCallOptions
): Promise<SkillGapResult & { isDemoResult?: boolean }> {
  if (options?.isDemoMode) return demoRunSkillGapAnalysis(profile);
  return postJson<SkillGapResult>('/api/ai/skill-gap', { profile }, 32000, options?.signal);
}

export function generateSkillQuiz(
  topic: string,
  level: string,
  options?: AiCallOptions
): Promise<{ topic: string; questions: QuizQuestion[]; isDemoResult?: boolean }> {
  if (options?.isDemoMode) return demoGenerateSkillQuiz(topic);
  return postJson('/api/ai/quiz', { topic, level }, 32000, options?.signal);
}

export function generateAiProjects(
  profile: StudentProfile,
  focusArea?: string,
  options?: AiCallOptions & { difficulty?: 'All' | 'Beginner' | 'Intermediate' | 'Advanced' }
): Promise<{
  grounding?: AiGroundingMeta;
  projects: Array<{
    title: string;
    difficulty?: 'Beginner' | 'Intermediate' | 'Advanced';
    problemStatement?: string;
    description: string;
    techStack: string[];
    skillsGained?: string[];
    expectedOutcome?: string;
    roadmapSteps: string[];
    acceptanceCriteria?: string[];
    githubDocSuggestions?: string[];
    impactPitch: string;
  }>;
  isDemoResult?: boolean;
}> {
  if (options?.isDemoMode) return demoGenerateAiProjects(profile, focusArea, options?.difficulty);
  return postJson(
    '/api/ai/projects',
    { profile, focusArea, difficulty: options?.difficulty },
    32000,
    options?.signal
  );
}

export function reviewProjectProof(
  profile: StudentProfile,
  project: Pick<ProjectDoc, 'title' | 'description' | 'techStack' | 'githubUrl' | 'liveDemoUrl' | 'proofSignals'>,
  options?: AiCallOptions
): Promise<{
  reviewNotes: string[];
  portfolioDescription: string;
  interviewTalkingPoints: string[];
  resumeBullets: string[];
  grounding: AiGroundingMeta;
  isDemoResult?: boolean;
}> {
  if (options?.isDemoMode) return demoReviewProjectProof(profile, project);
  return postJson('/api/ai/project-review', { profile, project }, 32000, options?.signal);
}

export async function extractResumeFile(
  file: File,
  options?: { signal?: AbortSignal }
): Promise<{
  text: string;
  pageCount: number;
  extractedSections: NonNullable<IdentityAuditResult['extractedSections']>;
  missingSections: string[];
  formattingChecklist: NonNullable<IdentityAuditResult['formattingChecklist']>;
}> {
  const lower = file.name.toLowerCase();
  if (!lower.endsWith('.pdf') && !lower.endsWith('.txt') && !lower.endsWith('.md')) {
    throw new ApiError('Please upload a .pdf, .txt, or .md resume file.', 'server', 400);
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new ApiError('Resume file must be under 5 MB.', 'server', 400);
  }

  if (lower.endsWith('.txt') || lower.endsWith('.md')) {
    const text = (await file.text()).trim().slice(0, 6000);
    if (!text) {
      throw new ApiError('Uploaded text file appears empty.', 'server', 400);
    }
    return {
      text,
      pageCount: 1,
      ...inspectResumeStructureLocal(text),
    };
  }

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64Data = btoa(binary);
  return postJson(
    '/api/resume/extract',
    { filename: file.name, base64Data },
    32000,
    options?.signal
  );
}

export function runIdentityAudit(
  profile: StudentProfile,
  resumeText: string,
  githubHandle: string,
  options?: AiCallOptions & { roleTrack?: string; jobDescription?: string }
): Promise<IdentityAuditResult & { isDemoResult?: boolean }> {
  if (options?.isDemoMode) {
    return demoRunIdentityAudit(profile, resumeText, githubHandle, options?.roleTrack, options?.jobDescription);
  }
  return postJson<IdentityAuditResult>(
    '/api/ai/identity',
    {
      profile,
      resumeText,
      githubHandle,
      roleTrack: options?.roleTrack,
      jobDescription: options?.jobDescription,
    },
    32000,
    options?.signal
  );
}

export function tailorApplicationMaterials(
  profile: StudentProfile,
  company: string,
  targetRole: string,
  jobDescription?: string,
  options?: AiCallOptions
): Promise<{
  matchScoreEstimate: number;
  tailoredResume: string;
  coverLetter: string;
  matchedKeywords: string[];
  grounding: AiGroundingMeta;
  isDemoResult?: boolean;
}> {
  if (options?.isDemoMode) return demoTailorApplicationMaterials(profile, company, targetRole);
  return postJson(
    '/api/ai/job-tailor',
    {
      profile,
      company,
      targetRole,
      jobDescription,
    },
    32000,
    options?.signal
  );
}

export function generateInterviewQuestions(
  profile: StudentProfile,
  targetRole: string,
  company: string,
  options?: AiCallOptions & { focusCategory?: 'Mix' | 'Technical' | 'HR' | 'Role-Specific' | 'Coding' }
): Promise<{ questions: InterviewQuestion[]; isDemoResult?: boolean }> {
  if (options?.isDemoMode) {
    return demoGenerateInterviewQuestions(profile, targetRole, company, options?.focusCategory);
  }
  return postJson(
    '/api/ai/interview',
    {
      mode: 'generate',
      profile,
      targetRole,
      company,
      focusCategory: options?.focusCategory,
    },
    32000,
    options?.signal
  );
}

export function evaluateMockAnswer(
  profile: StudentProfile,
  targetRole: string,
  company: string,
  question: string,
  answer: string,
  options?: AiCallOptions
): Promise<{
  score: number;
  strengths: string[];
  improvements: string[];
  modelAnswerTip: string;
  isDemoResult?: boolean;
}> {
  if (options?.isDemoMode) return demoEvaluateMockAnswer(profile, targetRole, question, answer);
  return postJson(
    '/api/ai/interview',
    {
      mode: 'evaluate',
      profile,
      targetRole,
      company,
      question,
      answer,
    },
    32000,
    options?.signal
  );
}

export function askCareerAgent(
  message: string,
  profile: StudentProfile,
  contextSummary: string,
  history: Array<{ sender: string; content: string }>,
  options?: AiCallOptions
): Promise<{
  reply: string;
  grounding?: AiGroundingMeta;
  nextBestActions: Array<{
    title: string;
    targetModule: string;
    reason: string;
    actionType?: string;
    skillTarget?: string;
    estimatedMinutes?: number;
  }>;
  isDemoResult?: boolean;
}> {
  if (options?.isDemoMode) return demoAskCareerAgent(message, profile, contextSummary);
  return postJson(
    '/api/ai/agent',
    {
      message,
      profile,
      contextSummary,
      history,
    },
    32000,
    options?.signal
  );
}
