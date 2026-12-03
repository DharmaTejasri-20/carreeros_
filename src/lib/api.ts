import type {
  CareerDiscoveryResult,
  IdentityAuditResult,
  InterviewQuestion,
  QuizQuestion,
  RoadmapMilestone,
  DailyTask,
  SkillGapResult,
  StudentProfile,
} from '../types/career';

async function postJson<T>(url: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await response.json()) as T & { error?: string };
  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}`);
  }
  return data;
}

export async function checkApiHealth(): Promise<{ ok: boolean; aiConfigured: boolean }> {
  const res = await fetch('/api/health');
  if (!res.ok) return { ok: false, aiConfigured: false };
  return (await res.json()) as { ok: boolean; aiConfigured: boolean };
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
  projects: Array<{
    title: string;
    description: string;
    techStack: string[];
    roadmapSteps: string[];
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
  nextBestActions: Array<{
    title: string;
    targetModule: string;
    reason: string;
  }>;
}> {
  return postJson('/api/ai/agent', {
    message,
    profile,
    contextSummary,
    history,
  });
}
