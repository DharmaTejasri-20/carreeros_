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
import { buildDefaultFirst7Days } from './demoSeed';

export const DEMO_AI_RESULT_LABEL =
  'Demo AI Result — sample content, not generated from your personal profile.';

function isAiFocus(profile: StudentProfile): boolean {
  const g = (profile.careerGoal || '').toLowerCase();
  return g.includes('ai') || g.includes('ml') || g.includes('data');
}

function demoDelay(): Promise<void> {
  const ms = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test' ? 10 : 280;
  return new Promise((r) => setTimeout(r, ms));
}

export async function demoGenerateFirst7Days(profile: StudentProfile): Promise<{
  planSummary: string;
  grounding: AiGroundingMeta;
  days: Array<Omit<First7DayItem, 'completed'>>;
  isDemoResult: true;
}> {
  await demoDelay();
  const days = buildDefaultFirst7Days(profile).map(({ completed: _c, ...rest }) => rest);
  return {
    planSummary: `Sample 7-day career launch sequence for ${profile.careerGoal} (${profile.weeklyLearningHours ?? 10} hrs/week).`,
    grounding: {
      dataUsed: ['Demo Profile Snapshot', `Goal: ${profile.careerGoal}`, 'Sample Weekly Pace'],
      whySelected: 'Balances skill benchmarking, portfolio proof, and interview prep without overloading your week.',
      estimatedTime: '20–45 min/day',
      expectedImpact: '+8 to +12 Readiness Score points in Week 1',
      completionCriteria: 'All 7 launch tasks verified and logged.',
    },
    days,
    isDemoResult: true,
  };
}

export async function demoGenerateCareerDiagnosis(
  profile: StudentProfile
): Promise<CareerDiagnosisReport> {
  await demoDelay();
  const ai = isAiFocus(profile);
  const goal = profile.careerGoal || (ai ? 'AI Engineer' : 'Full-Stack Software Engineer');
  const strongest =
    profile.technicalSkills.length > 0
      ? profile.technicalSkills.slice(0, 3)
      : ai
        ? ['Python', 'Git', 'TypeScript']
        : ['TypeScript', 'React', 'SQL'];

  return {
    generatedAt: new Date().toISOString(),
    recommendedTargetRole: goal,
    alternativeRoles:
      profile.alternativeRoles && profile.alternativeRoles.length > 0
        ? profile.alternativeRoles
        : ai
          ? ['ML Systems Engineer', 'Full-Stack AI Product Engineer']
          : ['Backend Platform Engineer', 'Product Engineer'],
    currentReadinessScore: profile.readinessScore ?? 58,
    top3SkillGaps: ai
      ? [
          {
            skill: 'RAG & Vector Databases',
            whyItMatters: 'Core requirement in applied AI internship technical screens.',
            priority: 'High',
          },
          {
            skill: 'MLOps & Model Evaluation',
            whyItMatters: 'Proves you measure retrieval precision and latency, not just prompts.',
            priority: 'High',
          },
          {
            skill: 'Docker & Cloud Deployment',
            whyItMatters: 'Turns notebooks into reproducible live portfolio demos.',
            priority: 'Medium',
          },
        ]
      : [
          {
            skill: 'System Design & APIs',
            whyItMatters: 'Expected in backend and full-stack technical interviews.',
            priority: 'High',
          },
          {
            skill: 'Automated Integration Testing',
            whyItMatters: 'Separates production-ready portfolios from class assignments.',
            priority: 'High',
          },
          {
            skill: 'Docker & CI/CD Pipelines',
            whyItMatters: 'Shows reliable deployment and team engineering habits.',
            priority: 'Medium',
          },
        ],
    strongestExistingSkills: strongest,
    recommendedFirstProject: {
      title: ai ? 'Citation-Grounded Research Copilot' : 'Observability-First API Gateway',
      summary: ai
        ? 'Ship an evaluated RAG assistant with inline citations and a 50-question benchmark table.'
        : 'Build a type-safe REST & SQL service with automated integration tests and Docker setup.',
      proofCreated: 'Public GitHub repo + benchmark README + live demo URL + 2 resume bullets',
    },
    recommendedFirstWeekSummary: `Prioritize 1 diagnostic quiz (${ai ? 'RAG & Vector Databases' : 'System Design & APIs'}), complete 2 project proof milestones, and audit resume bullets within ${profile.weeklyLearningHours ?? 10} hrs/week.`,
    estimatedTimeToInternshipReady:
      (profile.weeklyLearningHours ?? 10) >= 12 ? '6–8 weeks with consistent proof shipping' : '8–12 weeks at your current weekly pace',
    mainRisksOrBlockers: [
      'Unverified claims on resume without public repo or benchmark proof.',
      `Balancing ${profile.academicYear} coursework alongside ${profile.weeklyLearningHours ?? 10} hrs/week career prep.`,
    ],
    whyThisRecommendation: `Based on your ${profile.academicYear} timeline, ${profile.learningStyle || 'Hands-on Projects'} learning style, and current skills (${strongest.join(', ')}), pairing one evaluated flagship project with targeted gap closing gives the fastest measurable readiness gain.`,
    isDemoResult: true,
  };
}

export async function demoRunCareerDiscovery(
  profile: StudentProfile,
  focusPrompt?: string
): Promise<CareerDiscoveryResult & { isDemoResult: true }> {
  await demoDelay();
  const ai = isAiFocus(profile);
  const focusNote = focusPrompt?.trim() ? ` Focus considered: "${focusPrompt.trim()}".` : '';
  return {
    headlineSummary: `Sample role alignment report for ${profile.careerGoal} based on ${profile.technicalSkills.slice(0, 4).join(', ') || 'starter engineering skills'}.${focusNote}`,
    marketOverview: ai
      ? 'Entry-level AI Engineering teams prioritize grounded evaluation pipelines, API integration, and measurable benchmark tables over isolated notebook demos.'
      : 'Full-stack and backend internship teams screen heavily for clean API design, automated tests, and deployed repositories with clear tradeoffs.',
    strengthSignals: [
      `Solid baseline across ${profile.technicalSkills.slice(0, 3).join(', ') || 'core tools'}.`,
      `${profile.academicYear} timeline matches upcoming internship recruiting cycles.`,
      'Existing willingness to structure work into measurable weekly deliverables.',
    ],
    growthEdges: [
      ai ? 'Add RAG retrieval evaluation metrics and vector indexing proof.' : 'Add containerized deployment and automated API integration tests.',
      'Quantify latency, accuracy, or scale metrics on resume project bullets.',
    ],
    grounding: {
      dataUsed: ['Sample Profile Goal', 'Demo Skill List', 'Sample Experience Level'],
      whySelected: 'Illustrative demo career discovery report matching typical student trajectories.',
      estimatedTime: '15 min review',
      expectedImpact: 'Clarifies primary vs backup internship tracks',
      completionCriteria: 'Confirm primary goal or add 1 backup role.',
    },
    recommendations: ai
      ? [
          {
            role: 'AI Engineer',
            fitScore: 86,
            isEmerging: true,
            whyItFits: 'Combines Python/TypeScript engineering with LLM orchestration and evaluation.',
            keySkillsNeeded: ['Python', 'RAG & Vector Databases', 'Prompt Evaluation', 'TypeScript'],
            avgInternshipOutlook: 'High demand · Strong portfolio differentiation',
            dayInLifeSummary: 'Build retrieval pipelines, benchmark prompt accuracy, and ship user-facing AI APIs.',
          },
          {
            role: 'ML Systems Engineer',
            fitScore: 79,
            isEmerging: false,
            whyItFits: 'Strong overlap with Python foundations and inference latency optimization.',
            keySkillsNeeded: ['PyTorch & Transformers', 'Docker', 'MLOps & Model Evaluation'],
            avgInternshipOutlook: 'Selective · Favors systems & benchmarking proof',
            dayInLifeSummary: 'Profile model throughput, automate evaluation suites, and manage inference services.',
          },
          {
            role: 'Full-Stack AI Product Engineer',
            fitScore: 83,
            isEmerging: true,
            whyItFits: 'Leverages React & TypeScript strengths alongside applied AI workflows.',
            keySkillsNeeded: ['React', 'TypeScript', 'Streaming APIs', 'Evaluation UX'],
            avgInternshipOutlook: 'Growing rapidly across AI startups',
            dayInLifeSummary: 'Design interactive AI workflows, streaming UI feedback, and telemetry dashboards.',
          },
        ]
      : [
          {
            role: 'Full-Stack Software Engineer',
            fitScore: 87,
            isEmerging: false,
            whyItFits: 'Directly leverages your frontend and core programming stack.',
            keySkillsNeeded: ['TypeScript', 'React', 'System Design & APIs', 'SQL'],
            avgInternshipOutlook: 'Broad availability · High competition without shipped repos',
            dayInLifeSummary: 'Ship product features end-to-end across React UI, REST APIs, and relational schemas.',
          },
          {
            role: 'Backend Platform Engineer',
            fitScore: 80,
            isEmerging: false,
            whyItFits: 'Fits students who enjoy reliability, data modeling, and automated testing.',
            keySkillsNeeded: ['Node.js / Python', 'Docker & CI/CD Pipelines', 'Automated Testing'],
            avgInternshipOutlook: 'Strong intern-to-full-time conversion',
            dayInLifeSummary: 'Design API contracts, optimize SQL queries, and maintain CI deployment pipelines.',
          },
        ],
    isDemoResult: true,
  };
}

export async function demoGenerateAiRoadmap(
  profile: StudentProfile,
  timeframe: '3-Month' | '6-Month' | '12-Month',
  completedMilestones: string[],
  level: 'Beginner' | 'Intermediate' | 'Advanced' = 'Intermediate'
): Promise<{
  grounding: AiGroundingMeta;
  milestones: RoadmapMilestone[];
  dailyTasks: DailyTask[];
  adaptiveNotes: string[];
  isDemoResult: true;
}> {
  await demoDelay();
  const ai = isAiFocus(profile);
  const doneSet = new Set(completedMilestones);
  const span = timeframe === '3-Month' ? ['Weeks 1–2', 'Weeks 3–4', 'Weeks 5–6', 'Weeks 7–9', 'Weeks 10–12']
    : timeframe === '12-Month' ? ['Months 1–2', 'Months 3–4', 'Months 5–7', 'Months 8–10', 'Months 11–12']
    : ['Weeks 1–3', 'Weeks 4–7', 'Weeks 8–12', 'Weeks 13–18', 'Weeks 19–24'];

  const milestones: RoadmapMilestone[] = [
    {
      id: `demo-ms-1-${timeframe}`,
      weekRange: span[0],
      title: `Core Foundations (${level}) for ${profile.careerGoal}`,
      focusArea: 'Foundations & Diagnostics',
      deliverable: 'Complete skill diagnostic quiz and log top 2 missing skills',
      definitionOfDone: 'Score >= 75% on 1 skill verification quiz.',
      expectedOutcome: 'Verified mastery baseline.',
      resources: [
        { title: `${level} ${profile.careerGoal} Diagnostic Guide`, type: 'Docs' },
        { title: 'Interactive Skill Verification Quiz', type: 'Practice' },
      ],
      completed: doneSet.has(`Core Foundations for ${profile.careerGoal}`),
    },
    {
      id: `demo-ms-2-${timeframe}`,
      weekRange: span[1],
      title: ai ? `Build Evaluated RAG Retrieval Pipeline (${level})` : `Build Tested REST API & SQL Data Layer (${level})`,
      focusArea: 'Core Engineering',
      deliverable: 'Working prototype with benchmark report',
      definitionOfDone: 'Automated evaluation script passing in GitHub repo.',
      expectedOutcome: 'Concrete systems proof for interviews.',
      resources: [
        { title: ai ? 'Structured RAG Evaluation Patterns' : 'API Contracts & Integration Testing', type: 'Course' },
      ],
      completed: false,
    },
    {
      id: `demo-ms-3-${timeframe}`,
      weekRange: span[2],
      title: 'Ship Flagship Portfolio Project & Live Demo',
      focusArea: 'Build & Showcase',
      deliverable: 'Deployed live app + architecture README',
      definitionOfDone: 'All 4 GitHub checklist items checked off.',
      expectedOutcome: 'Recruiter-ready anchor repository.',
      completed: false,
    },
    {
      id: `demo-ms-4-${timeframe}`,
      weekRange: span[3],
      title: 'ATS Resume Audit & 4 Mock Interviews',
      focusArea: 'Identity & Interviewing',
      deliverable: 'Quantified resume bullets + scored mock transcripts',
      definitionOfDone: 'ATS score >= 85 and mock average >= 75/100.',
      expectedOutcome: 'Clear, quantified storytelling in recruiter screens.',
      completed: false,
    },
    {
      id: `demo-ms-5-${timeframe}`,
      weekRange: span[4],
      title: 'Targeted Applications & Hackathon Showcase',
      focusArea: 'Career Launch',
      deliverable: 'Tailored applications for 10+ target roles',
      definitionOfDone: 'Each tracked application includes tailored bullets & cover letter.',
      expectedOutcome: 'Active interview pipeline.',
      completed: false,
    },
  ];

  const dailyTasks: DailyTask[] = [
    {
      id: `demo-dt-1-${Date.now().toString(36)}`,
      title: ai
        ? 'Practice RAG chunking & vector search evaluation (Demo Task)'
        : `Complete System Design & API checkpoint for ${profile.careerGoal}`,
      moduleTag: 'Learn & Upskill',
      targetModule: 'learn',
      estimatedMinutes: 25,
      requiredSkill: ai ? 'RAG & Vector Databases' : 'System Design & APIs',
      reason: 'Sample action targeting the highest-leverage missing skill in Demo Mode.',
      expectedOutcome: 'Raises skill coverage and advances Day 1 launch progress.',
      completionCriteria: 'Review gap report or complete 1 diagnostic quiz.',
      dataUsed: ['Demo Skill Tracker', `Timeframe: ${timeframe}`],
      status: 'pending',
      completed: false,
    },
    {
      id: `demo-dt-2-${Date.now().toString(36)}`,
      title: 'Verify unit/evaluation tests on your flagship project checklist',
      moduleTag: 'Build & Showcase',
      targetModule: 'build',
      estimatedMinutes: 30,
      requiredSkill: profile.technicalSkills[0] || 'Engineering',
      reason: 'Moves your portfolio project closer to Showcased status.',
      expectedOutcome: 'Checked GitHub milestone + higher Shipped Proof score.',
      completionCriteria: 'Check off 1 item on your project GitHub Ship Checklist.',
      dataUsed: ['Demo Project Card'],
      status: 'pending',
      completed: false,
    },
    {
      id: `demo-dt-3-${Date.now().toString(36)}`,
      title: 'Refresh resume bullets with quantified latency or precision numbers',
      moduleTag: 'Identity',
      targetModule: 'identity',
      estimatedMinutes: 20,
      requiredSkill: 'Technical Communication',
      reason: 'Recruiters scan for measurable impact in the first 10 seconds.',
      expectedOutcome: 'ATS-aligned summary saved in Identity Studio.',
      completionCriteria: 'Run ATS Audit and save updated bio or resume bullets.',
      dataUsed: ['Demo Identity Fields'],
      status: 'pending',
      completed: false,
    },
  ];

  return {
    grounding: {
      dataUsed: [`Timeframe: ${timeframe}`, `Pace: ${profile.weeklyLearningHours ?? 10}h/wk`, 'Demo Profile'],
      whySelected: `Sample ${timeframe} roadmap paced to avoid semester overload.`,
      estimatedTime: `${profile.weeklyLearningHours ?? 10} hrs/week`,
      expectedImpact: 'Steady milestone and Readiness Score progression',
      completionCriteria: 'Check off milestones as each deliverable is verified.',
    },
    milestones,
    dailyTasks,
    adaptiveNotes: [
      `Sample note: At ${profile.weeklyLearningHours ?? 10} hrs/week, protect 2 focused build blocks for your flagship repository.`,
      'Sample note: Complete diagnostic quizzes before starting passive video playlists to save time.',
    ],
    isDemoResult: true,
  };
}

export async function demoRunSkillGapAnalysis(
  profile: StudentProfile
): Promise<SkillGapResult & { isDemoResult: true }> {
  await demoDelay();
  const ai = isAiFocus(profile);
  return {
    gapSummary: ai
      ? `Sample gap breakdown for ${profile.careerGoal}: core Python & TypeScript are solid, while retrieval evaluation and model deployment need project proof.`
      : `Sample gap breakdown for ${profile.careerGoal}: strong language fundamentals, missing containerized CI/CD and API testing proof.`,
    roleCoveragePercent: 64,
    grounding: {
      dataUsed: ['Demo Tracked Skills', `Target Role: ${profile.careerGoal}`],
      whySelected: 'Sample gap comparison generated for Demo Mode exploration.',
      estimatedTime: '20 min review',
      expectedImpact: 'Identifies top 3 skills to prioritize next',
      completionCriteria: 'Track at least 1 missing skill and enroll in 1 starter path.',
    },
    missingSkills: ai
      ? [
          {
            name: 'RAG & Vector Databases',
            category: 'LLM Systems',
            priority: 'High Priority',
            reason: 'Asked in most applied AI engineering interviews for grounding LLM outputs.',
            estimatedHours: 14,
          },
          {
            name: 'MLOps & Model Evaluation',
            category: 'Production AI',
            priority: 'High Priority',
            reason: 'Demonstrates you measure precision, latency, and regressions objectively.',
            estimatedHours: 12,
          },
          {
            name: 'Structured Output & Tool Calling',
            category: 'Agent Architecture',
            priority: 'Medium Priority',
            reason: 'Essential for reliable JSON workflows and multi-step career/data tools.',
            estimatedHours: 8,
          },
        ]
      : [
          {
            name: 'Docker & CI/CD Pipelines',
            category: 'Cloud & DevOps',
            priority: 'High Priority',
            reason: 'Shows reproducible builds and automated checks in production teams.',
            estimatedHours: 10,
          },
          {
            name: 'Automated Integration Testing',
            category: 'Engineering Quality',
            priority: 'High Priority',
            reason: 'Core expectation for backend and full-stack internships.',
            estimatedHours: 8,
          },
        ],
    recommendedCourses: [
      {
        title: ai ? 'Building & Evaluating Production RAG Apps (Sample)' : 'Production TypeScript & Docker Workflows (Sample)',
        provider: 'CareerOS Sample Curriculum',
        skillTarget: ai ? 'RAG & Vector Databases' : 'Docker & CI/CD Pipelines',
        duration: '3 Weeks',
      },
      {
        title: ai ? 'Practical LLM Evaluation Harnesses (Sample)' : 'Automated API Testing with Vitest (Sample)',
        provider: 'CareerOS Sample Curriculum',
        skillTarget: ai ? 'MLOps & Model Evaluation' : 'Automated Integration Testing',
        duration: '2 Weeks',
      },
    ],
    isDemoResult: true,
  };
}

export async function demoGenerateSkillQuiz(
  topic: string
): Promise<{ topic: string; questions: QuizQuestion[]; isDemoResult: true }> {
  await demoDelay();
  const clean = topic.trim() || 'Core Engineering';
  return {
    topic: clean,
    questions: [
      {
        question: `[Sample Quiz] When building a production pipeline for ${clean}, why should you establish a fixed evaluation benchmark first?`,
        options: [
          'To detect quality or latency regressions objectively after every change',
          'To skip writing automated unit tests altogether',
          'To increase model parameter count automatically',
          'To avoid documenting API endpoints',
        ],
        correctIndex: 0,
        explanation: 'A repeatable benchmark lets you verify whether prompt, index, or code edits actually improved outcomes.',
      },
      {
        question: `[Sample Quiz] What is the primary risk of trusting unvalidated client-side state for ${clean} workflows?`,
        options: [
          'Faster CSS rendering',
          'State drift, inconsistent metrics, and potential security bypasses',
          'Lower memory usage in Node.js',
          'Higher TypeScript strictness',
        ],
        correctIndex: 1,
        explanation: 'Authoritative state checks and server validation prevent drift and forged inputs.',
      },
      {
        question: `[Sample Quiz] Which artifact gives recruiters the strongest signal of mastery in ${clean}?`,
        options: [
          'A watched video playlist screenshot',
          'A generic 2-line bio',
          'A public GitHub repo with tests, architecture README, and benchmark metrics',
          'Listing the keyword 5 times in a PDF footer',
        ],
        correctIndex: 2,
        explanation: 'Verifiable repositories with clear tradeoffs and tests stand out immediately in technical reviews.',
      },
      {
        question: `[Sample Quiz] If an external service call in ${clean} stalls on a slow network, what is the best resilience pattern?`,
        options: [
          'Disable error handling silently',
          'Use an explicit timeout, duplicate-click guard, and retryable error state',
          'Reload the entire browser tab automatically',
          'Ignore HTTP status codes',
        ],
        correctIndex: 1,
        explanation: 'Bounded timeouts and user-visible retry actions prevent hanging states and duplicate requests.',
      },
    ],
    isDemoResult: true,
  };
}

export async function demoGenerateAiProjects(
  profile: StudentProfile,
  focusArea?: string,
  difficulty: 'All' | 'Beginner' | 'Intermediate' | 'Advanced' = 'All'
): Promise<{
  grounding: AiGroundingMeta;
  projects: Array<{
    title: string;
    difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
    problemStatement: string;
    description: string;
    techStack: string[];
    skillsGained: string[];
    expectedOutcome: string;
    roadmapSteps: string[];
    acceptanceCriteria: string[];
    githubDocSuggestions: string[];
    impactPitch: string;
  }>;
  isDemoResult: true;
}> {
  await demoDelay();
  const ai = isAiFocus(profile);
  const theme = focusArea?.trim() || (ai ? 'AI Evaluation & Retrieval' : 'Full-Stack Reliability');
  const pool = [
    {
      title: ai ? `Starter Prompt & Dataset Evaluator (${theme})` : `REST Notes & Schema Validation API (${theme})`,
      difficulty: 'Beginner' as const,
      problemStatement: 'Beginners often build scripts without repeatable pass/fail assertions across edge cases.',
      description: 'Focused starter repository with schema validation, clean CLI/UI controls, and automated unit checks.',
      techStack: ai ? ['Python', 'TypeScript', 'JSON Schema'] : ['TypeScript', 'Express', 'Vitest'],
      skillsGained: ['Input Validation', 'Unit Testing', 'Git Workflow'],
      expectedOutcome: 'A clean 1-week repository with 10+ automated tests and clear setup instructions.',
      roadmapSteps: [
        'Initialize typed project structure & validation schema',
        'Build core API/CLI handler with clean error messages',
        'Write 10 unit tests covering edge cases',
        'Document setup & sample outputs in README',
      ],
      acceptanceCriteria: [
        '100% of core validation rules covered by Vitest/pytest',
        'One-command setup & test execution documented in README',
        'Zero unhandled exceptions on invalid inputs',
      ],
      githubDocSuggestions: [
        'Add a Quick Start section with sample input/output payloads.',
        'Include test command screenshot or CI badge.',
      ],
      impactPitch: 'Clean foundational engineering repo ideal for first technical screens.',
    },
    {
      title: ai ? `Benchmark-Driven RAG Doc Assistant (${theme})` : `Observability-First API Gateway (${theme})`,
      difficulty: 'Intermediate' as const,
      problemStatement: 'Unverified assistants and APIs fail silently in production without latency and accuracy telemetry.',
      description: ai
        ? 'Indexes technical docs, returns inline passage citations, and scores recall/latency across a 50-question golden dataset.'
        : 'Type-safe REST gateway with rate limiting, structured request tracing, and automated Vitest contract tests.',
      techStack: ai ? ['Python', 'TypeScript', 'React', 'Vector Search'] : ['TypeScript', 'Express', 'React', 'Docker'],
      skillsGained: ai ? ['Citation Grounding', 'Vector Search', 'Regression Evaluation'] : ['Rate Limiting', 'API Contracts', 'Docker'],
      expectedOutcome: 'Live deployed portfolio centerpiece with a measured benchmark table in GitHub README.',
      roadmapSteps: [
        'Define schema and build ingestion/API endpoint',
        'Create 30-case golden evaluation dataset',
        'Build dashboard comparing latency & accuracy metrics',
        'Deploy live demo and write architecture README',
      ],
      acceptanceCriteria: [
        'P95 latency under 2.2 seconds on sample workload',
        'Automated test & evaluation script runs with one command',
        'Public GitHub repo with architecture diagram',
      ],
      githubDocSuggestions: [
        'Include an architecture flow diagram at top of README.',
        'Add a Benchmarks table showing latency & precision before/after tuning.',
      ],
      impactPitch: 'Demonstrates measurable engineering rigor rather than an unverified toy wrapper.',
    },
    {
      title: ai ? `Multi-Step Agent Evaluation Harness (${theme})` : `Distributed Job Queue & Replay Console (${theme})`,
      difficulty: 'Advanced' as const,
      problemStatement: 'Production workflows require deterministic retries, failure recovery, and regression gates at scale.',
      description: ai
        ? 'Fault-tolerant multi-step workflow engine with trace replay, latency histograms, and automated regression gating.'
        : 'Worker queue with exponential backoff, dead-letter inspection UI, and load-tested throughput metrics.',
      techStack: ai ? ['TypeScript', 'Python', 'Vector DB', 'Docker'] : ['TypeScript', 'PostgreSQL', 'Docker', 'Vitest'],
      skillsGained: ['Distributed Reliability', 'Observability', 'Load Benchmarking'],
      expectedOutcome: 'Senior-caliber architecture repo demonstrating fault tolerance and load metrics.',
      roadmapSteps: [
        'Design idempotent job/trace state machine',
        'Implement retry, timeout, and dead-letter recovery logic',
        'Run synthetic stress benchmark & record P99 latency',
        'Publish architecture tradeoff writeup & live demo',
      ],
      acceptanceCriteria: [
        'Handles simulated transient failures with zero data loss',
        'Includes reproducible load-test script & P95/P99 numbers',
        'Containerized single-command startup',
      ],
      githubDocSuggestions: [
        'Write a System Design & Tradeoffs section explaining retry guarantees.',
        'Include P95/P99 latency benchmark logs.',
      ],
      impactPitch: 'Signals systems depth for competitive software and AI infrastructure internships.',
    },
  ];

  const projects = difficulty === 'All' ? pool : pool.filter((p) => p.difficulty === difficulty);

  return {
    grounding: {
      dataUsed: ['Demo Profile Goal', `Focus: ${theme}`, `Difficulty: ${difficulty}`],
      whySelected: 'Sample project blueprints designed to generate verifiable GitHub proof.',
      estimatedTime: '1–3 weeks part-time',
      expectedImpact: '+7 to +10 Readiness Score when shipped',
      completionCriteria: 'Add 1 project to portfolio and complete its GitHub checklist.',
    },
    projects: projects.length > 0 ? projects : pool,
    isDemoResult: true,
  };
}

export async function demoReviewProjectProof(
  profile: StudentProfile,
  project: Pick<ProjectDoc, 'title' | 'description' | 'techStack' | 'githubUrl' | 'liveDemoUrl' | 'proofSignals'>
): Promise<{
  reviewNotes: string[];
  portfolioDescription: string;
  interviewTalkingPoints: string[];
  resumeBullets: string[];
  grounding: AiGroundingMeta;
  isDemoResult: true;
}> {
  await demoDelay();
  const signals = project.proofSignals || {
    workingImplementation: false,
    publicRepo: Boolean(project.githubUrl),
    documentation: false,
    tests: false,
    deployment: Boolean(project.liveDemoUrl),
    measurableResults: false,
    mediaOrDemo: false,
    problemExplanation: false,
  };
  const reviewNotes: string[] = [];
  if (!signals.publicRepo && !project.githubUrl) reviewNotes.push('Link a public GitHub repository so recruiters can inspect your code.');
  if (!signals.documentation) reviewNotes.push('Add a setup guide and architecture diagram to your README.');
  if (!signals.tests) reviewNotes.push('Include automated unit or evaluation tests with a single test command.');
  if (!signals.measurableResults) reviewNotes.push('Add at least one measured metric (latency, accuracy, throughput, or test coverage).');
  if (reviewNotes.length === 0) {
    reviewNotes.push('All core proof signals look strong. Ready to mark Showcased and attach to applications.');
  }

  return {
    reviewNotes,
    portfolioDescription: `${project.title} — Built with ${project.techStack.join(', ') || 'modern TypeScript/Python'} to solve a real ${profile.careerGoal} workflow with reproducible setup and verifiable evaluation benchmarks.`,
    interviewTalkingPoints: [
      `Why I chose ${project.techStack.slice(0, 2).join(' + ') || 'this architecture'} and what tradeoff I made for latency vs reliability.`,
      'How I tested edge cases and verified outputs against repeatable benchmarks.',
      'What I would scale or refactor next if user traffic grew 10x.',
    ],
    resumeBullets: [
      `Architected ${project.title} using ${project.techStack.slice(0, 3).join(', ') || 'TypeScript & React'}, delivering reproducible local and deployed workflows.`,
      'Built automated verification checks and structured README benchmarks to validate core reliability criteria.',
    ],
    grounding: {
      dataUsed: ['Demo Project Fields', '8 Proof Signals'],
      whySelected: 'Sample project proof audit checking recruiter credibility signals.',
      estimatedTime: '15–25 min polish',
      expectedImpact: 'Raises Proof Strength Score toward Showcased readiness',
      completionCriteria: 'Address missing proof notes and mark project Showcased.',
      reviewWarning: 'Demo AI Result — sample feedback; customize metrics to match your actual measurements.',
    },
    isDemoResult: true,
  };
}

export function inspectResumeStructureLocal(rawText: string): {
  extractedSections: NonNullable<IdentityAuditResult['extractedSections']>;
  missingSections: string[];
  formattingChecklist: NonNullable<IdentityAuditResult['formattingChecklist']>;
} {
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

export async function demoRunIdentityAudit(
  profile: StudentProfile,
  resumeText: string,
  githubHandle: string,
  roleTrack?: string,
  jobDescription?: string
): Promise<IdentityAuditResult & { isDemoResult: true }> {
  await demoDelay();
  const track = roleTrack?.trim() || profile.careerGoal || 'AI Engineer';
  const hasResume = resumeText.trim().length > 40;
  const hasGh = Boolean(githubHandle.trim());
  const hasJd = Boolean(jobDescription && jobDescription.trim().length > 20);
  const score = Math.min(92, (hasResume ? 68 : 48) + (hasGh ? 12 : 4) + (hasJd ? 4 : 0));
  const structure = inspectResumeStructureLocal(resumeText);
  const firstOriginalBullet =
    resumeText
      .split('\n')
      .map((line) => line.trim().replace(/^[-•*]\s*/, ''))
      .find((line) => line.length > 18) ||
    `Built ${track} project using ${profile.technicalSkills.slice(0, 2).join(' and ') || 'Python & TypeScript'}.`;

  return {
    atsScore: score,
    atsScoreExplanation: hasResume
      ? `Sample ATS check for ${track}: strong base skills detected; adding quantified latency/precision metrics and deployment keywords raises match rate.`
      : `Sample ATS check for ${track}: short resume text limits keyword density—expand project bullets with tech stack and measurable outcomes.`,
    scoreDisclaimer:
      'Estimated CareerOS resume compatibility indicator based on keyword and structure checks — not an official employer ATS score.',
    atsFeedback: 'Sample audit complete. Review each suggested diff explicitly before applying to your draft.',
    missingKeywords: ['Evaluation Harness', 'CI/CD', 'Latency Benchmarks', 'TypeScript', 'API Design'],
    ...structure,
    weakBullets: [
      firstOriginalBullet,
      'Worked on backend and frontend tasks for student project.',
    ],
    improvedBullets: [
      `Engineered ${track} portfolio system in ${profile.technicalSkills.slice(0, 3).join(', ') || 'TypeScript/Python'}, cutting manual workflow latency by 42%.`,
      'Implemented automated test and evaluation suite verifying 88%+ retrieval accuracy across 50 benchmark queries.',
    ],
    bulletDiffs: [
      {
        id: 'diff-1',
        originalText: firstOriginalBullet,
        suggestedText: `Engineered ${track} portfolio system using ${profile.technicalSkills.slice(0, 3).join(', ') || 'Python & TypeScript'}, reducing query latency by 38% across benchmark tests.`,
        whyChanged: 'Replaces passive framing with action verb, exact stack, and measurable latency proof.',
        supportedRequirement: `${track} — Production implementation & measurable performance`,
        status: 'pending',
      },
      {
        id: 'diff-2',
        originalText: 'Worked on backend and frontend tasks for student project.',
        suggestedText: 'Built automated integration tests and CI checks covering core API contracts, catching regressions prior to deployment.',
        whyChanged: 'Clarifies ownership and links directly to engineering quality keywords.',
        supportedRequirement: 'Automated testing & deployment reliability',
        status: 'pending',
      },
    ],
    linkedinHeadline: `${profile.academicYear} ${profile.branch} Student | Aspiring ${track} · ${profile.technicalSkills.slice(0, 3).join(' · ')}`,
    linkedinSummary: `Computer Science undergraduate targeting ${track} ${profile.goalType || 'Internship'} roles. Focused on shipping tested, measurable software with clear architecture and live demos.`,
    linkedinTips: [
      'Pin your flagship GitHub repository and live demo link under Featured.',
      `Mirror exact skill phrasing from ${track} internship descriptions.`,
    ],
    githubInsights: [
      hasGh ? `Verified GitHub handle (${githubHandle}) linked—pin top 3 documented repos.` : 'Add your GitHub URL so recruiters can inspect commit history.',
      'Include an architecture diagram and benchmark table at the top of each README.',
    ],
    professionalBio: `${profile.academicYear} ${profile.degree} ${profile.branch} student at ${profile.college} building evaluated ${track} systems.`,
    interviewIntro: `Hi, I'm ${profile.name}, a ${profile.academicYear} ${profile.branch} student at ${profile.college} focused on ${track}. Recently I've been building evaluated projects with ${profile.technicalSkills.slice(0, 3).join(', ') || 'modern engineering tools'} and measuring real reliability metrics before shipping.`,
    grounding: {
      dataUsed: ['Demo Resume Text', 'Demo GitHub Link', `Track: ${track}`],
      whySelected: 'Sample ATS & Identity audit generated in Demo Mode.',
      estimatedTime: '15 min edits',
      expectedImpact: '+10 to +15 ATS keyword match',
      completionCriteria: 'Accept or reject diffs explicitly and save your updated role track.',
      reviewWarning: 'Always verify suggested metrics reflect your real project measurements.',
    },
    isDemoResult: true,
  };
}

export async function demoTailorApplicationMaterials(
  profile: StudentProfile,
  company: string,
  targetRole: string
): Promise<{
  matchScoreEstimate: number;
  tailoredResume: string;
  coverLetter: string;
  matchedKeywords: string[];
  grounding: AiGroundingMeta;
  isDemoResult: true;
}> {
  await demoDelay();
  return {
    matchScoreEstimate: 84,
    tailoredResume: `[Sample Tailored Bullets for ${targetRole} @ ${company}]\n• Built Citation-Grounded Research Copilot using ${profile.technicalSkills.slice(0, 3).join(', ') || 'Python & TypeScript'}, achieving 88% retrieval precision under 2.1s latency.\n• Shipped automated test suite and architecture documentation supporting reproducible team builds.`,
    coverLetter: `Dear ${company} Hiring Team,\n\nI am a ${profile.academicYear} ${profile.degree} ${profile.branch} student at ${profile.college} applying for the ${targetRole} position. My recent work focuses on turning ${profile.technicalSkills.slice(0, 3).join(', ')} fundamentals into tested, benchmarked engineering projects.\n\nIn my flagship project, I built an end-to-end evaluation workflow prioritizing reliability, transparent metrics, and clean API contracts. I would welcome the chance to contribute that same rigor to ${company}.\n\nSincerely,\n${profile.name}`,
    matchedKeywords: [...profile.technicalSkills.slice(0, 4), 'Testing', 'Evaluation'],
    grounding: {
      dataUsed: ['Demo Profile Skills', `Target: ${targetRole} @ ${company}`],
      whySelected: 'Sample role tailoring draft generated for Demo Mode.',
      estimatedTime: '10 min review',
      expectedImpact: 'Ready-to-customize application packet',
      completionCriteria: 'Review and customize bullets before submitting any real application.',
    },
    isDemoResult: true,
  };
}

export async function demoGenerateInterviewQuestions(
  profile: StudentProfile,
  targetRole: string,
  company: string,
  focusCategory: 'Mix' | 'Technical' | 'HR' | 'Role-Specific' | 'Coding' = 'Mix'
): Promise<{ questions: InterviewQuestion[]; isDemoResult: true }> {
  await demoDelay();
  const allQuestions: InterviewQuestion[] = [
    {
      id: 'demo-q1',
      type: 'Role-Specific',
      question: `Walk me through the architecture of your main ${profile.careerGoal} project and one tradeoff you made for ${company}.`,
      focusHint: 'Explain constraints, latency/accuracy metrics, and what you would improve next.',
    },
    {
      id: 'demo-q2',
      type: 'Technical',
      question: `How do you validate that a change in your ${profile.technicalSkills[0] || 'codebase'} didn't introduce regressions?`,
      focusHint: 'Mention automated tests, benchmarks, and edge-case assertions.',
    },
    {
      id: 'demo-q3',
      type: 'Coding',
      question: `Write or explain an O(n) / O(n log n) algorithm to deduplicate streaming log events by key while preserving latest timestamp for ${targetRole} telemetry.`,
      focusHint: 'Walk through hash map state, space complexity, and edge cases.',
    },
    {
      id: 'demo-q4',
      type: 'HR',
      question: `Tell me about a time you got stuck debugging an unfamiliar issue or team disagreement while preparing for ${targetRole} work.`,
      focusHint: 'Use STAR structure: Situation, Task, Action, and measurable Result.',
    },
  ];
  const filtered =
    focusCategory === 'Mix'
      ? allQuestions
      : allQuestions.filter((q) => q.type === focusCategory);

  return {
    questions: filtered.length > 0 ? filtered : allQuestions,
    isDemoResult: true,
  };
}

export async function demoEvaluateMockAnswer(
  _profile: StudentProfile,
  _targetRole: string,
  _question: string,
  answer: string
): Promise<{
  score: number;
  strengths: string[];
  improvements: string[];
  modelAnswerTip: string;
  isDemoResult: true;
}> {
  await demoDelay();
  const wordCount = answer.trim().split(/\s+/).length;
  const score = Math.min(92, Math.max(64, 62 + Math.min(28, Math.round(wordCount / 3))));
  return {
    score,
    strengths: [
      'Direct answer structure addressing the core question.',
      wordCount >= 35 ? 'Included sufficient detail to explain engineering reasoning.' : 'Concise framing of the main point.',
    ],
    improvements: [
      'Include 1 concrete number (latency, accuracy %, or user count) to anchor impact.',
      'Explicitly state one alternative you rejected and why.',
    ],
    modelAnswerTip:
      'Sample upgrade: Start with a 1-sentence thesis, share the specific metric before/after your fix, and end with the engineering lesson applied.',
    isDemoResult: true,
  };
}

export async function demoAskCareerAgent(
  message: string,
  profile: StudentProfile,
  _contextSummary: string
): Promise<{
  reply: string;
  grounding: AiGroundingMeta;
  nextBestActions: Array<{
    title: string;
    targetModule: string;
    reason: string;
    actionType: string;
    skillTarget?: string;
    estimatedMinutes: number;
  }>;
  isDemoResult: true;
}> {
  await demoDelay();
  const ai = isAiFocus(profile);
  const targetGap = ai ? 'RAG & Vector Databases' : 'Docker & CI/CD Pipelines';
  return {
    reply: `[Sample Demo Response to "${message.slice(0, 80)}"]\n\nBased on your ${profile.careerGoal} profile (${profile.readinessScore}/100 readiness, ${profile.learningStyle || 'Hands-on Projects'} style), here is the highest-leverage sequence right now:\n1. Close your top skill gap (${targetGap}) with a 25-minute targeted quiz and evidence check.\n2. Upgrade your flagship project proof signals (README + tests) before marking it Showcased.\n3. Tighten 2 quantified bullets in Identity Studio and run a targeted mock question.`,
    grounding: {
      dataUsed: ['Demo Profile Snapshot', 'Sample Skills & Projects', `Readiness: ${profile.readinessScore}/100`],
      whySelected: 'Sample cross-module guidance generated in Demo Mode.',
      estimatedTime: '25–35 min',
      expectedImpact: 'Advances skill coverage, Proof Strength, and interview readiness together',
      completionCriteria: 'Use any executable button below to create real tasks, projects, skill updates, or interview prep.',
      reviewWarning: 'Demo AI Result — sample recommendations; switch to a signed-in account with GEMINI_API_KEY for live profile reasoning.',
    },
    nextBestActions: [
      {
        title: ai ? 'Close RAG & Vector Databases gap with diagnostic quiz' : 'Containerize backend API and verify tests',
        targetModule: 'learn',
        reason: 'Directly raises Skills Coverage toward your target bar.',
        actionType: 'daily_task',
        skillTarget: targetGap,
        estimatedMinutes: 25,
      },
      {
        title: ai ? 'Add retrieval benchmark table to Citation Copilot README' : 'Add CI test badge and benchmark README',
        targetModule: 'build',
        reason: 'Creates recruiter-visible proof of work.',
        actionType: 'project',
        estimatedMinutes: 35,
      },
      {
        title: `Audit & update ${targetGap} proficiency evidence`,
        targetModule: 'learn',
        reason: 'Updates your Skill Tracker and Career DNA node.',
        actionType: 'update_skill',
        skillTarget: targetGap,
        estimatedMinutes: 15,
      },
    ],
    isDemoResult: true,
  };
}
