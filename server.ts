import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import { extractText } from 'unpdf';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_ID = 'gemini-4-hydrogen';
const AI_REQUEST_TIMEOUT_MS = 28000;

function getCleanApiKey(): string {
  const raw = process.env.GEMINI_API_KEY ?? '';
  const trimmed = raw.trim().replace(/^["']|["']$/g, '');
  if (
    !trimmed ||
    trimmed === 'MY_GEMINI_API_KEY' ||
    trimmed === 'undefined' ||
    trimmed === 'null'
  ) {
    return '';
  }
  return trimmed;
}

export function isAiConfigured(): boolean {
  return getCleanApiKey().length > 0;
}

function getAiClient(): GoogleGenAI {
  const apiKey = getCleanApiKey();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return true;
  try {
    const parsed = new URL(origin);
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1') return true;
    if (host.endsWith('.onrender.com') || host.endsWith('.run.app') || host.endsWith('.aistudio.google.com')) {
      return true;
    }
    const appUrl = process.env.APP_URL?.trim();
    if (appUrl) {
      try {
        if (new URL(appUrl).origin === parsed.origin) return true;
      } catch {
        // Ignore invalid APP_URL
      }
    }
    const extra = (process.env.CORS_ALLOWED_ORIGINS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (extra.includes(parsed.origin)) return true;
  } catch {
    return false;
  }
  return false;
}

function formatAiError(err: unknown): { status: number; message: string; code: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('GEMINI_API_KEY is not configured')) {
    return {
      status: 503,
      code: 'not_configured',
      message: 'Gemini AI key is not configured. Add GEMINI_API_KEY in environment secrets.',
    };
  }
  if (msg.includes('timed out')) {
    return {
      status: 504,
      code: 'timeout',
      message: 'Gemini AI took too long to respond. Please retry in a moment.',
    };
  }
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      code: 'auth_expired',
      message: 'Gemini API authentication failed. Please verify GEMINI_API_KEY in secrets.',
    };
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      code: 'rate_limit',
      message: 'AI rate limit reached. Wait 20-30 seconds and retry.',
    };
  }
  return { status: 500, code: 'server', message: `AI service error: ${msg}` };
}

function summarizeProfile(profile: Record<string, unknown> | undefined): string {
  if (!profile) return 'No student profile provided.';
  const skills = Array.isArray(profile.technicalSkills) ? profile.technicalSkills.join(', ') : '';
  const softSkills = Array.isArray(profile.nonTechnicalSkills) ? profile.nonTechnicalSkills.join(', ') : '';
  const certs = Array.isArray(profile.certifications) ? profile.certifications.join(', ') : '';
  const confidence =
    profile.skillConfidence && typeof profile.skillConfidence === 'object'
      ? Object.entries(profile.skillConfidence as Record<string, number>)
          .map(([k, v]) => `${k}: ${v}/5`)
          .join(', ')
      : '';
  const interests = Array.isArray(profile.interests) ? profile.interests.join(', ') : '';
  const altRoles = Array.isArray(profile.alternativeRoles) ? profile.alternativeRoles.join(', ') : '';

  return [
    `Name: ${String(profile.name || 'Student')}`,
    `College: ${String(profile.college || 'University')}`,
    `Degree & Branch: ${String(profile.degree || '')} in ${String(profile.branch || '')}`,
    `Academic Year: ${String(profile.academicYear || '')}${profile.graduationTimeline ? ` (Graduating ${String(profile.graduationTimeline)})` : ''}`,
    profile.academicPerformance ? `Academic Performance: ${String(profile.academicPerformance)}` : '',
    profile.placementTimeline ? `Placement Timeline: ${String(profile.placementTimeline)}` : '',
    `Experience Level: ${String(profile.experienceLevel || 'Beginner')}`,
    `Target Career Goal: ${String(profile.careerGoal || 'Software / AI Engineering')}`,
    `Goal Type: ${String(profile.goalType || 'Internship')}`,
    `Alternative Roles: ${altRoles || 'None specified'}`,
    `Weekly Learning Pace: ${String(profile.weeklyLearningHours ?? 10)} hours/week`,
    `Preferred Location: ${String(profile.preferredLocation || 'Flexible / Remote')}`,
    `Preferred Learning Style: ${String(profile.learningStyle || 'Hands-on Projects')}`,
    `Current Technical Skills: ${skills || 'None listed yet'}`,
    softSkills ? `Non-Technical / Communication Skills: ${softSkills}` : '',
    certs ? `Certifications: ${certs}` : '',
    confidence ? `Self-Rated Confidence: ${confidence}` : '',
    `Interests: ${interests || 'Technology'}`,
    `Existing Projects: ${String(profile.existingProjects || 'None listed')}`,
    profile.resumeSummary ? `Resume Summary Excerpt: ${String(profile.resumeSummary).slice(0, 700)}` : '',
    `Readiness Score: ${String(profile.readinessScore ?? 0)}/100`,
  ]
    .filter(Boolean)
    .join('\n');
}

function inspectResumeText(rawText: string) {
  const text = rawText.trim();
  const lower = text.toLowerCase();
  const extractedSections = {
    contact: /(@|\+\d|\(\d{3}\)|\d{3}[-.\s]\d{3}[-.\s]\d{4})/.test(text),
    education: /(university|college|institute|b\.tech|b\.e\.|b\.sc|m\.tech|bachelor|master|cgpa|gpa|education)/.test(lower),
    skills: /(skills|python|typescript|javascript|react|sql|java|c\+\+|pytorch|node|git)/.test(lower),
    projects: /(project|built|engineered|developed|architected|implemented|deployed)/.test(lower),
    experience: /(experience|intern|internship|teaching assistant|research|volunteer|hackathon|led)/.test(lower),
    links: /(github\.com|linkedin\.com|https?:\/\/|portfolio)/.test(lower),
  };

  const missingSections: string[] = [];
  if (!extractedSections.contact) missingSections.push('Contact Details (email / phone)');
  if (!extractedSections.education) missingSections.push('Education & Degree Details');
  if (!extractedSections.skills) missingSections.push('Technical Skills Section');
  if (!extractedSections.projects) missingSections.push('Projects with Engineering Impact');
  if (!extractedSections.experience) missingSections.push('Experience / Internships / Activities');
  if (!extractedSections.links) missingSections.push('GitHub / LinkedIn Links');

  const wordCount = text ? text.split(/\s+/).length : 0;
  const hasMetrics = /\d+%|\d+x|\d+\+|\d+\s*(ms|s|users|pdfs|queries|requests)/i.test(text);
  const formattingChecklist = [
    {
      item: 'Readable ATS length (150–750 words ideal for 1-page resume)',
      passed: wordCount >= 100 && wordCount <= 900,
      tip: wordCount < 100 ? 'Expand project & technical bullet detail.' : wordCount > 900 ? 'Trim to 1 concise page for early-career roles.' : 'Good concise density.',
    },
    {
      item: 'Quantified outcomes & engineering metrics detected',
      passed: hasMetrics,
      tip: hasMetrics ? 'Numeric impact metrics detected.' : 'Add latency, accuracy, user, or scale numbers to bullets.',
    },
    {
      item: 'Core resume sections present (Education, Skills, Projects)',
      passed: extractedSections.education && extractedSections.skills && extractedSections.projects,
      tip: 'Use standard headings so ATS parsers map sections reliably.',
    },
    {
      item: 'Portfolio links (GitHub / LinkedIn) included',
      passed: extractedSections.links,
      tip: extractedSections.links ? 'External proof links detected.' : 'Add clickable GitHub and LinkedIn URLs.',
    },
  ];

  return { extractedSections, missingSections, formattingChecklist };
}

const groundingSchema = {
  type: Type.OBJECT,
  properties: {
    dataUsed: { type: Type.ARRAY, items: { type: Type.STRING } },
    whySelected: { type: Type.STRING },
    estimatedTime: { type: Type.STRING },
    expectedImpact: { type: Type.STRING },
    completionCriteria: { type: Type.STRING },
    reviewWarning: { type: Type.STRING },
    sourceLinks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          label: { type: Type.STRING },
          url: { type: Type.STRING },
        },
        required: ['label', 'url'],
      },
    },
  },
  required: ['dataUsed', 'whySelected', 'estimatedTime', 'expectedImpact', 'completionCriteria'],
};

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  return trimmed;
}

async function generateJson<T>(prompt: string, systemInstruction: string, schema: Record<string, unknown>): Promise<T> {
  const ai = getAiClient();
  let lastErr: unknown;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await Promise.race([
        ai.models.generateContent({
          model: MODEL_ID,
          contents: prompt,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: schema,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('AI request timed out on server.')), AI_REQUEST_TIMEOUT_MS)
        ),
      ]);

      const text = stripCodeFences(response.text ?? '{}');
      return JSON.parse(text) as T;
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const nonRetryable =
        msg.includes('GEMINI_API_KEY is not configured') ||
        msg.includes('403') ||
        msg.includes('API_KEY_INVALID') ||
        msg.includes('429') ||
        msg.includes('timed out');
      if (nonRetryable || attempt === 1) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 600));
    }
  }

  throw lastErr;
}

const app = express();
app.use('/api/resume/extract', express.json({ limit: '8mb' }));
app.use(express.json({ limit: '1mb' }));

// Explicit CORS guard (allow same-origin, localhost, Render, Cloud Run, AI Studio, and APP_URL)
app.use((req: Request, res: Response, next) => {
  const origin = req.headers.origin;
  if (origin && isAllowedOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    aiConfigured: isAiConfigured(),
    model: MODEL_ID,
    timestamp: new Date().toISOString(),
  });
});

// Resume PDF / TXT text extraction + section structure audit
app.post('/api/resume/extract', async (req: Request, res: Response) => {
  try {
    const { filename, base64Data } = req.body as {
      filename?: string;
      base64Data?: string;
    };
    if (!filename || !base64Data || typeof base64Data !== 'string') {
      res.status(400).json({ error: 'Resume file name and content are required.' });
      return;
    }

    const lowerName = filename.toLowerCase();
    if (!lowerName.endsWith('.pdf') && !lowerName.endsWith('.txt') && !lowerName.endsWith('.md')) {
      res.status(400).json({ error: 'Unsupported resume format. Upload a .pdf, .txt, or .md file.' });
      return;
    }

    const cleanBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
    const buffer = Buffer.from(cleanBase64, 'base64');
    if (!buffer.length || buffer.length > 5 * 1024 * 1024) {
      res.status(400).json({ error: 'Resume file must be non-empty and under 5 MB.' });
      return;
    }

    let extractedText = '';
    let pageCount = 1;

    if (lowerName.endsWith('.txt') || lowerName.endsWith('.md')) {
      extractedText = buffer.toString('utf8').trim();
    } else {
      const result = await extractText(new Uint8Array(buffer), { mergePages: true });
      extractedText = typeof result.text === 'string' ? result.text.trim() : '';
      pageCount = result.totalPages || 1;
    }

    if (!extractedText) {
      res.status(400).json({
        error: 'Could not extract readable text from this PDF. If it is a scanned image PDF, export a text-selectable PDF or paste your resume text.',
      });
      return;
    }

    const structure = inspectResumeText(extractedText.slice(0, 12000));
    res.json({
      text: extractedText.slice(0, 6000),
      pageCount,
      ...structure,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to extract resume text.';
    res.status(400).json({ error: `Unable to read resume file: ${msg}` });
  }
});

// Onboarding: Personalized First 7 Days execution plan
app.post('/api/ai/first7days', async (req: Request, res: Response) => {
  try {
    const { profile } = req.body as { profile?: Record<string, unknown> };
    if (!profile || typeof profile !== 'object') {
      res.status(400).json({ error: 'Student profile is required.' });
      return;
    }

    const prompt = `Create a realistic, high-impact "First 7 Days" career launch plan tailored to this student's weekly hours, skill confidence, and goal.
${summarizeProfile(profile)}
Return exactly 7 daily items (day 1 through 7). Each item must map targetModule to one of: "discover", "roadmap", "learn", "build", "opportunities", "identity", "jobs".`;

    const result = await generateJson(
      prompt,
      'You are CareerOS Launch Planner. Produce concrete, non-overwhelming daily actions (<60 min each) that generate visible proof of ability and prepare the student for internships or jobs.',
      {
        type: Type.OBJECT,
        properties: {
          planSummary: { type: Type.STRING },
          grounding: groundingSchema,
          days: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                day: { type: Type.NUMBER },
                title: { type: Type.STRING },
                estimatedMinutes: { type: Type.NUMBER },
                reason: { type: Type.STRING },
                completionCriteria: { type: Type.STRING },
                expectedOutcome: { type: Type.STRING },
                targetModule: { type: Type.STRING },
              },
              required: [
                'day',
                'title',
                'estimatedMinutes',
                'reason',
                'completionCriteria',
                'expectedOutcome',
                'targetModule',
              ],
            },
          },
        },
        required: ['planSummary', 'grounding', 'days'],
      }
    );

    res.json(result);
  } catch (err) {
    const { status, message, code } = formatAiError(err);
    res.status(status).json({ error: message, code });
  }
});

// Onboarding & Review: Career Diagnosis Report
app.post('/api/ai/diagnosis', async (req: Request, res: Response) => {
  try {
    const { profile } = req.body as { profile?: Record<string, unknown> };
    if (!profile || typeof profile !== 'object') {
      res.status(400).json({ error: 'Student profile is required.' });
      return;
    }

    const prompt = `Generate a thorough, honest Career Diagnosis Report for this college student.
${summarizeProfile(profile)}
Do not exaggerate hiring odds or make placement guarantees. Be specific about top 3 skill gaps, recommended first project, realistic timeline to internship/job readiness based on their weekly hours, and main blockers.`;

    const result = await generateJson(
      prompt,
      'You are CareerOS Diagnostic Architect. Produce an actionable, honest career diagnosis grounded in the student profile, skill confidence, weekly hours, and experience level.',
      {
        type: Type.OBJECT,
        properties: {
          recommendedTargetRole: { type: Type.STRING },
          alternativeRoles: { type: Type.ARRAY, items: { type: Type.STRING } },
          currentReadinessScore: { type: Type.NUMBER },
          top3SkillGaps: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                skill: { type: Type.STRING },
                whyItMatters: { type: Type.STRING },
                priority: { type: Type.STRING },
              },
              required: ['skill', 'whyItMatters', 'priority'],
            },
          },
          strongestExistingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
          recommendedFirstProject: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              summary: { type: Type.STRING },
              proofCreated: { type: Type.STRING },
            },
            required: ['title', 'summary', 'proofCreated'],
          },
          recommendedFirstWeekSummary: { type: Type.STRING },
          estimatedTimeToInternshipReady: { type: Type.STRING },
          mainRisksOrBlockers: { type: Type.ARRAY, items: { type: Type.STRING } },
          whyThisRecommendation: { type: Type.STRING },
        },
        required: [
          'recommendedTargetRole',
          'alternativeRoles',
          'currentReadinessScore',
          'top3SkillGaps',
          'strongestExistingSkills',
          'recommendedFirstProject',
          'recommendedFirstWeekSummary',
          'estimatedTimeToInternshipReady',
          'mainRisksOrBlockers',
          'whyThisRecommendation',
        ],
      }
    );

    res.json({
      ...(result as Record<string, unknown>),
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    const { status, message, code } = formatAiError(err);
    res.status(status).json({ error: message, code });
  }
});

// 01 - DISCOVER: Career assessment, emerging roles, market overview & day-in-life
app.post('/api/ai/discover', async (req: Request, res: Response) => {
  try {
    const { profile, focusPrompt } = req.body as {
      profile?: Record<string, unknown>;
      focusPrompt?: string;
    };
    if (!profile || typeof profile !== 'object') {
      res.status(400).json({ error: 'Student profile is required.' });
      return;
    }

    const prompt = `Analyze this student profile and produce a thorough career discovery report.
${summarizeProfile(profile)}
Additional student prompt/preferences: ${String(focusPrompt || 'Recommend top matching roles and emerging paths for my profile.')}`;

    const result = await generateJson(
      prompt,
      'You are CareerOS Discover Engine, an elite university career strategist. Be specific, honest about tradeoffs, and grounded in current engineering hiring expectations. Never fabricate salary guarantees or fake statistics.',
      {
        type: Type.OBJECT,
        properties: {
          headlineSummary: { type: Type.STRING },
          marketOverview: { type: Type.STRING },
          strengthSignals: { type: Type.ARRAY, items: { type: Type.STRING } },
          growthEdges: { type: Type.ARRAY, items: { type: Type.STRING } },
          grounding: groundingSchema,
          recommendations: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                role: { type: Type.STRING },
                fitScore: { type: Type.NUMBER },
                isEmerging: { type: Type.BOOLEAN },
                whyItFits: { type: Type.STRING },
                keySkillsNeeded: { type: Type.ARRAY, items: { type: Type.STRING } },
                avgInternshipOutlook: { type: Type.STRING },
                dayInLifeSummary: { type: Type.STRING },
              },
              required: [
                'role',
                'fitScore',
                'isEmerging',
                'whyItFits',
                'keySkillsNeeded',
                'avgInternshipOutlook',
                'dayInLifeSummary',
              ],
            },
          },
        },
        required: ['headlineSummary', 'marketOverview', 'strengthSignals', 'growthEdges', 'grounding', 'recommendations'],
      }
    );

    res.json(result);
  } catch (err) {
    const { status, message, code } = formatAiError(err);
    res.status(status).json({ error: message, code });
  }
});

// 02 - ROADMAP: Personalized 3-Month, 6-Month, or 12-Month adaptive roadmap
app.post('/api/ai/roadmap', async (req: Request, res: Response) => {
  try {
    const { profile, timeframe, completedMilestones, level } = req.body as {
      profile?: Record<string, unknown>;
      timeframe?: string;
      completedMilestones?: string[];
      level?: string;
    };
    if (!profile) {
      res.status(400).json({ error: 'Student profile is required.' });
      return;
    }
    const tf = timeframe === '3-Month' || timeframe === '12-Month' ? timeframe : '6-Month';
    const pathLevel = level === 'Beginner' || level === 'Advanced' ? level : 'Intermediate';
    const doneList = Array.isArray(completedMilestones) && completedMilestones.length > 0
      ? `Already completed milestones: ${completedMilestones.join('; ')}`
      : 'No milestones completed yet.';

    const prompt = `Build a personalized ${tf} career roadmap calibrated at ${pathLevel} depth for this student.
${summarizeProfile(profile)}
${doneList}
Generate 6 structured milestones spanning the ${tf} horizon (each with definitionOfDone, expectedOutcome, and 1-2 recommended learning resources), 3 high-impact daily tasks for today (each with reason, requiredSkill, expectedOutcome, completionCriteria, targetModule), and 2 adaptive notes.`;

    const result = await generateJson(
      prompt,
      'You are CareerOS Roadmap Architect. Return realistic weekly milestones respecting the student weekly learning hours, with concrete definitions of done, recommended study resources, and grounded daily actions.',
      {
        type: Type.OBJECT,
        properties: {
          grounding: groundingSchema,
          milestones: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                weekRange: { type: Type.STRING },
                title: { type: Type.STRING },
                focusArea: { type: Type.STRING },
                deliverable: { type: Type.STRING },
                definitionOfDone: { type: Type.STRING },
                expectedOutcome: { type: Type.STRING },
                resources: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      type: { type: Type.STRING },
                    },
                    required: ['title', 'type'],
                  },
                },
                completed: { type: Type.BOOLEAN },
              },
              required: ['id', 'weekRange', 'title', 'focusArea', 'deliverable', 'definitionOfDone', 'expectedOutcome', 'completed'],
            },
          },
          dailyTasks: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                title: { type: Type.STRING },
                moduleTag: { type: Type.STRING },
                targetModule: { type: Type.STRING },
                estimatedMinutes: { type: Type.NUMBER },
                requiredSkill: { type: Type.STRING },
                reason: { type: Type.STRING },
                expectedOutcome: { type: Type.STRING },
                completionCriteria: { type: Type.STRING },
                completed: { type: Type.BOOLEAN },
              },
              required: [
                'id',
                'title',
                'moduleTag',
                'targetModule',
                'estimatedMinutes',
                'requiredSkill',
                'reason',
                'expectedOutcome',
                'completionCriteria',
                'completed',
              ],
            },
          },
          adaptiveNotes: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['grounding', 'milestones', 'dailyTasks', 'adaptiveNotes'],
      }
    );

    res.json(result);
  } catch (err) {
    const { status, message, code } = formatAiError(err);
    res.status(status).json({ error: message, code });
  }
});

// 03A - LEARN & UPSKILL: Career Gap Detector & Course Recommendations
app.post('/api/ai/skill-gap', async (req: Request, res: Response) => {
  try {
    const { profile } = req.body as { profile?: Record<string, unknown> };
    if (!profile) {
      res.status(400).json({ error: 'Student profile is required.' });
      return;
    }

    const prompt = `Perform a Career Gap Analysis comparing this student's current technical skills against industry requirements for their target role.
${summarizeProfile(profile)}
Identify 5 missing or weak high-priority skills (with estimatedHours to reach interview readiness) and 4 recommended courses/learning paths.`;

    const result = await generateJson(
      prompt,
      'You are CareerOS Skill Gap Detector. Compare current student skills with target role hiring bar and output concrete missing skills, why they matter in interviews, and high-signal courses.',
      {
        type: Type.OBJECT,
        properties: {
          gapSummary: { type: Type.STRING },
          roleCoveragePercent: { type: Type.NUMBER },
          grounding: groundingSchema,
          missingSkills: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                category: { type: Type.STRING },
                priority: { type: Type.STRING },
                reason: { type: Type.STRING },
                estimatedHours: { type: Type.NUMBER },
              },
              required: ['name', 'category', 'priority', 'reason', 'estimatedHours'],
            },
          },
          recommendedCourses: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                provider: { type: Type.STRING },
                skillTarget: { type: Type.STRING },
                duration: { type: Type.STRING },
              },
              required: ['title', 'provider', 'skillTarget', 'duration'],
            },
          },
        },
        required: ['gapSummary', 'roleCoveragePercent', 'grounding', 'missingSkills', 'recommendedCourses'],
      }
    );

    res.json(result);
  } catch (err) {
    const { status, message, code } = formatAiError(err);
    res.status(status).json({ error: message, code });
  }
});

// 03B - LEARN & UPSKILL: AI Quiz Generator
app.post('/api/ai/quiz', async (req: Request, res: Response) => {
  try {
    const { topic, level } = req.body as { topic?: string; level?: string };
    if (!topic || typeof topic !== 'string' || topic.trim().length < 2) {
      res.status(400).json({ error: 'Skill or topic is required.' });
      return;
    }

    const prompt = `Create a 4-question multiple-choice technical assessment quiz on "${topic.trim()}" calibrated for an ${String(level || 'Intermediate')} college student.`;

    const result = await generateJson(
      prompt,
      'You are CareerOS Technical Examiner. Create crisp, practical multiple-choice questions with 4 options, zero-indexed correctIndex (0-3), and a brief explanation.',
      {
        type: Type.OBJECT,
        properties: {
          topic: { type: Type.STRING },
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                options: { type: Type.ARRAY, items: { type: Type.STRING } },
                correctIndex: { type: Type.NUMBER },
                explanation: { type: Type.STRING },
              },
              required: ['question', 'options', 'correctIndex', 'explanation'],
            },
          },
        },
        required: ['topic', 'questions'],
      }
    );

    res.json(result);
  } catch (err) {
    const { status, message, code } = formatAiError(err);
    res.status(status).json({ error: message, code });
  }
});

// 04 - BUILD & SHOWCASE: AI Project Idea Generator
app.post('/api/ai/projects', async (req: Request, res: Response) => {
  try {
    const { profile, focusArea, difficulty } = req.body as {
      profile?: Record<string, unknown>;
      focusArea?: string;
      difficulty?: string;
    };
    if (!profile) {
      res.status(400).json({ error: 'Student profile is required.' });
      return;
    }

    const diffLabel =
      difficulty === 'Beginner' || difficulty === 'Intermediate' || difficulty === 'Advanced'
        ? difficulty
        : 'Beginner, Intermediate, or Advanced mix';

    const prompt = `Generate 3 standout, portfolio-worthy engineering project ideas tailored to this student.
${summarizeProfile(profile)}
Target Difficulty: ${diffLabel}
Focus / theme requested: ${String(focusArea || 'High-impact portfolio projects that bridge current skill gaps')}`;

    const result = await generateJson(
      prompt,
      'You are CareerOS Project Architect. Suggest realistic, resume-differentiating projects (avoid cliché todo apps) with explicit difficulty (Beginner, Intermediate, or Advanced), problemStatement, techStack, skillsGained, expectedOutcome, 4-step roadmapSteps, 3 measurable acceptanceCriteria, and 3 githubDocSuggestions.',
      {
        type: Type.OBJECT,
        properties: {
          grounding: groundingSchema,
          projects: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                difficulty: { type: Type.STRING },
                problemStatement: { type: Type.STRING },
                description: { type: Type.STRING },
                techStack: { type: Type.ARRAY, items: { type: Type.STRING } },
                skillsGained: { type: Type.ARRAY, items: { type: Type.STRING } },
                expectedOutcome: { type: Type.STRING },
                roadmapSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
                acceptanceCriteria: { type: Type.ARRAY, items: { type: Type.STRING } },
                githubDocSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
                impactPitch: { type: Type.STRING },
              },
              required: [
                'title',
                'difficulty',
                'problemStatement',
                'description',
                'techStack',
                'skillsGained',
                'expectedOutcome',
                'roadmapSteps',
                'acceptanceCriteria',
                'githubDocSuggestions',
                'impactPitch',
              ],
            },
          },
        },
        required: ['grounding', 'projects'],
      }
    );

    res.json(result);
  } catch (err) {
    const { status, message, code } = formatAiError(err);
    res.status(status).json({ error: message, code });
  }
});

// 04B - BUILD & SHOWCASE: AI Project Proof Review & Portfolio Bullets
app.post('/api/ai/project-review', async (req: Request, res: Response) => {
  try {
    const { profile, project } = req.body as {
      profile?: Record<string, unknown>;
      project?: Record<string, unknown>;
    };
    if (!profile || !project) {
      res.status(400).json({ error: 'Student profile and project are required.' });
      return;
    }

    const prompt = `Review this student project for portfolio and recruiter credibility.
${summarizeProfile(profile)}
Project Title: ${String(project.title || '')}
Description: ${String(project.description || '')}
Tech Stack: ${Array.isArray(project.techStack) ? project.techStack.join(', ') : ''}
GitHub URL: ${String(project.githubUrl || 'Not linked')}
Live Demo URL: ${String(project.liveDemoUrl || 'Not linked')}
Proof Signals: ${JSON.stringify(project.proofSignals || {})}
Output honest reviewNotes (what is missing before marking Showcased), a recruiter-ready portfolioDescription, 3 interviewTalkingPoints, 3 quantified resumeBullets (without inventing fake metrics), and grounding.`;

    const result = await generateJson(
      prompt,
      'You are CareerOS Engineering Portfolio Reviewer. Be constructive and strict about verifiable evidence (README, tests, deployment, measurable benchmarks). Never fabricate numbers.',
      {
        type: Type.OBJECT,
        properties: {
          reviewNotes: { type: Type.ARRAY, items: { type: Type.STRING } },
          portfolioDescription: { type: Type.STRING },
          interviewTalkingPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
          resumeBullets: { type: Type.ARRAY, items: { type: Type.STRING } },
          grounding: groundingSchema,
        },
        required: [
          'reviewNotes',
          'portfolioDescription',
          'interviewTalkingPoints',
          'resumeBullets',
          'grounding',
        ],
      }
    );

    res.json(result);
  } catch (err) {
    const { status, message, code } = formatAiError(err);
    res.status(status).json({ error: message, code });
  }
});

// 06 - PROFESSIONAL IDENTITY: ATS Resume Analysis, Role-Track Diffs, LinkedIn, GitHub & Bio Generator
app.post('/api/ai/identity', async (req: Request, res: Response) => {
  try {
    const { profile, resumeText, githubHandle, roleTrack, jobDescription } = req.body as {
      profile?: Record<string, unknown>;
      resumeText?: string;
      githubHandle?: string;
      roleTrack?: string;
      jobDescription?: string;
    };
    if (!profile) {
      res.status(400).json({ error: 'Student profile is required.' });
      return;
    }

    const prompt = `Audit and upgrade this student's professional identity for role track "${String(roleTrack || profile.careerGoal || 'Target Role')}".
${summarizeProfile(profile)}
Resume Draft / Summary: ${String(resumeText || 'No resume draft provided yet; draft from profile.')}
Target Role Job Description (optional): ${String(jobDescription || 'Standard undergraduate internship/entry-level requirements for this track.')}
GitHub URL/Handle: ${String(githubHandle || profile.githubUrl || 'Not provided')}
Return bulletDiffs showing originalText from their draft vs suggestedText, whyChanged, and supportedRequirement so the student can review and accept/reject each change explicitly.`;

    const structure = inspectResumeText(String(resumeText || ''));

    const result = await generateJson(
      prompt,
      'You are CareerOS Executive Identity Coach and ATS Recruiter. Provide an objective estimated resume compatibility score (0-100), clear atsScoreExplanation, missing keywords, weakBullets, improvedBullets, explicit bulletDiffs (id, originalText, suggestedText, whyChanged, supportedRequirement), LinkedIn headline & About summary, GitHub recommendations, a 3-sentence bio, and a 30-second interviewIntro.',
      {
        type: Type.OBJECT,
        properties: {
          atsScore: { type: Type.NUMBER },
          atsScoreExplanation: { type: Type.STRING },
          atsFeedback: { type: Type.STRING },
          missingKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
          weakBullets: { type: Type.ARRAY, items: { type: Type.STRING } },
          improvedBullets: { type: Type.ARRAY, items: { type: Type.STRING } },
          bulletDiffs: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                originalText: { type: Type.STRING },
                suggestedText: { type: Type.STRING },
                whyChanged: { type: Type.STRING },
                supportedRequirement: { type: Type.STRING },
              },
              required: ['id', 'originalText', 'suggestedText', 'whyChanged', 'supportedRequirement'],
            },
          },
          linkedinHeadline: { type: Type.STRING },
          linkedinSummary: { type: Type.STRING },
          linkedinTips: { type: Type.ARRAY, items: { type: Type.STRING } },
          githubInsights: { type: Type.ARRAY, items: { type: Type.STRING } },
          professionalBio: { type: Type.STRING },
          interviewIntro: { type: Type.STRING },
          grounding: groundingSchema,
        },
        required: [
          'atsScore',
          'atsScoreExplanation',
          'atsFeedback',
          'missingKeywords',
          'weakBullets',
          'improvedBullets',
          'bulletDiffs',
          'linkedinHeadline',
          'linkedinSummary',
          'linkedinTips',
          'githubInsights',
          'professionalBio',
          'interviewIntro',
          'grounding',
        ],
      }
    );

    res.json({
      ...(result as Record<string, unknown>),
      ...structure,
      scoreDisclaimer:
        'Estimated CareerOS resume compatibility indicator based on keyword, structure, and impact-bullet checks — not an official employer ATS score.',
    });
  } catch (err) {
    const { status, message, code } = formatAiError(err);
    res.status(status).json({ error: message, code });
  }
});

// 07A - INTERNSHIPS & JOBS: Role-Specific Resume & Cover Letter Tailoring
app.post('/api/ai/job-tailor', async (req: Request, res: Response) => {
  try {
    const { profile, company, targetRole, jobDescription } = req.body as {
      profile?: Record<string, unknown>;
      company?: string;
      targetRole?: string;
      jobDescription?: string;
    };
    if (!profile || !targetRole) {
      res.status(400).json({ error: 'Student profile and target role are required.' });
      return;
    }

    const prompt = `Tailor application materials for ${String(targetRole)} at ${String(company || 'Target Company')}.
${summarizeProfile(profile)}
Job Description / Key Requirements: ${String(jobDescription || 'Standard undergraduate internship/entry-level requirements for this role.')}`;

    const result = await generateJson(
      prompt,
      'You are CareerOS Application Strategist. Output a tailored resume summary + quantified bullets, a concise 3-paragraph cover letter, key keyword matches, and grounding explanation. Never invent fake credentials or unverified experience.',
      {
        type: Type.OBJECT,
        properties: {
          matchScoreEstimate: { type: Type.NUMBER },
          tailoredResume: { type: Type.STRING },
          coverLetter: { type: Type.STRING },
          matchedKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
          grounding: groundingSchema,
        },
        required: ['matchScoreEstimate', 'tailoredResume', 'coverLetter', 'matchedKeywords', 'grounding'],
      }
    );

    res.json(result);
  } catch (err) {
    const { status, message, code } = formatAiError(err);
    res.status(status).json({ error: message, code });
  }
});

// 07B - INTERNSHIPS & JOBS: Resume-based interview questions & Mock Interview evaluation
app.post('/api/ai/interview', async (req: Request, res: Response) => {
  try {
    const { mode, profile, targetRole, company, question, answer, focusCategory } = req.body as {
      mode?: 'generate' | 'evaluate';
      profile?: Record<string, unknown>;
      targetRole?: string;
      company?: string;
      question?: string;
      answer?: string;
      focusCategory?: string;
    };
    if (!profile) {
      res.status(400).json({ error: 'Student profile is required.' });
      return;
    }

    if (mode === 'evaluate') {
      if (!question || !answer) {
        res.status(400).json({ error: 'Both question and answer are required for evaluation.' });
        return;
      }
      const prompt = `Evaluate this student's mock interview response for ${String(targetRole || profile.careerGoal)} at ${String(company || 'a top tech team')}.
${summarizeProfile(profile)}
Question asked: ${question}
Student's Answer: ${answer}`;

      const evaluation = await generateJson(
        prompt,
        'You are CareerOS Technical Interviewer. Grade the answer fairly (0-100), highlight strengths, pinpoint gaps, and provide a concise model answer upgrade.',
        {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.NUMBER },
            strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
            improvements: { type: Type.ARRAY, items: { type: Type.STRING } },
            modelAnswerTip: { type: Type.STRING },
          },
          required: ['score', 'strengths', 'improvements', 'modelAnswerTip'],
        }
      );
      res.json(evaluation);
      return;
    }

    const focusNote =
      focusCategory && focusCategory !== 'Mix'
        ? `Focus specifically on "${focusCategory}" questions (set type to "${focusCategory}").`
        : 'Include a balanced mix covering Technical, Coding, Role-Specific, HR, and Project Deep-Dive types.';

    const prompt = `Generate 5 tailored interview questions for ${String(targetRole || profile.careerGoal)} at ${String(company || 'a technology company')}. ${focusNote}
${summarizeProfile(profile)}`;

    const generated = await generateJson(
      prompt,
      'You are CareerOS Interview Prep Architect. Ground questions directly in the student skills, projects, and target role. Set question.type to one of: "Technical", "HR", "Role-Specific", "Coding", or "Project Deep-Dive".',
      {
        type: Type.OBJECT,
        properties: {
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                type: { type: Type.STRING },
                question: { type: Type.STRING },
                focusHint: { type: Type.STRING },
              },
              required: ['id', 'type', 'question', 'focusHint'],
            },
          },
        },
        required: ['questions'],
      }
    );

    res.json(generated);
  } catch (err) {
    const { status, message, code } = formatAiError(err);
    res.status(status).json({ error: message, code });
  }
});

// 08 - AI CAREER AGENT: Cross-module conversational assistant grounded in full student state
app.post('/api/ai/agent', async (req: Request, res: Response) => {
  try {
    const { message, profile, contextSummary, history } = req.body as {
      message?: string;
      profile?: Record<string, unknown>;
      contextSummary?: string;
      history?: Array<{ sender: string; content: string }>;
    };

    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      res.status(400).json({ error: 'Message is required.' });
      return;
    }

    const recentHistory = Array.isArray(history)
      ? history
          .slice(-8)
          .map((h) => `${h.sender === 'user' ? 'Student' : 'CareerOS Agent'}: ${h.content}`)
          .join('\n')
      : '';

    const prompt = `STUDENT PROFILE:
${summarizeProfile(profile)}

LIVE ECOSYSTEM STATE (Roadmaps, Skills, Courses, Projects, Opportunities, Applications):
${String(contextSummary || 'No additional workspace records loaded.')}

RECENT CONVERSATION:
${recentHistory || 'None'}

STUDENT REQUEST:
${message.trim()}`;

    const result = await generateJson(
      prompt,
      `You are the CareerOS Central AI Career Agent. You connect all 8 CareerOS modules (Discover, Roadmap, Learn & Upskill, Build & Showcase, Opportunities, Professional Identity, Internships & Jobs, and Agent).
Always ground advice in the student's actual profile, skills, projects, and roadmap progress. Use plain, clear language and explain which signals triggered your recommendation. Include grounding.reviewWarning whenever the student should verify live job links or tailor drafts manually.
Return a clear reply, explicit grounding metadata, and up to 3 executable recommended actions linked to specific module keys ("discover", "roadmap", "learn", "build", "opportunities", "identity", "jobs") with actionType chosen from:
- "daily_task" (create an action in Today's Tasks)
- "roadmap_milestone" (add a milestone to the roadmap)
- "project" (create a starter project blueprint in Build)
- "update_skill" (boost/track a skill in Skill Tracker; set skillTarget)
- "start_resume_audit" (open Identity Studio & launch audit)
- "generate_interview" (open Interview Prep for target role)
- "add_opportunity" (save a recommended opportunity track)`,
      {
        type: Type.OBJECT,
        properties: {
          reply: { type: Type.STRING },
          grounding: groundingSchema,
          nextBestActions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                targetModule: { type: Type.STRING },
                reason: { type: Type.STRING },
                actionType: { type: Type.STRING },
                skillTarget: { type: Type.STRING },
                estimatedMinutes: { type: Type.NUMBER },
              },
              required: ['title', 'targetModule', 'reason', 'actionType', 'estimatedMinutes'],
            },
          },
        },
        required: ['reply', 'grounding', 'nextBestActions'],
      }
    );

    res.json(result);
  } catch (err) {
    const { status, message, code } = formatAiError(err);
    res.status(status).json({ error: message, code });
  }
});

async function startServer() {
  app.use('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.', code: 'not_found' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `CareerOS server running on http://0.0.0.0:${PORT} (Gemini AI configured: ${isAiConfigured()})`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start CareerOS server:', err);
  process.exit(1);
});
