import type {
  AchievementDoc,
  ApplicationDoc,
  ConversationMessageDoc,
  CourseDoc,
  First7DayItem,
  OpportunityDoc,
  ProjectDoc,
  RoadmapDoc,
  SkillDoc,
  StudentProfile,
} from '../types/career';

export function computeReadinessScoreBreakdown(params: {
  profile: StudentProfile | null;
  skills: SkillDoc[];
  roadmaps: RoadmapDoc[];
  projects: ProjectDoc[];
}): {
  total: number;
  skillsPoints: number;
  roadmapPoints: number;
  projectsPoints: number;
  identityPoints: number;
} {
  const { profile, skills, roadmaps, projects } = params;
  if (!profile) {
    return { total: 0, skillsPoints: 0, roadmapPoints: 0, projectsPoints: 0, identityPoints: 0 };
  }

  const acquiredCount = skills.filter((s) => s.status === 'Acquired').length;
  const inProgCount = skills.filter((s) => s.status === 'In Progress').length;
  const skillsPoints = Math.min(30, acquiredCount * 5 + inProgCount * 2);

  const roadmapProgress = roadmaps[0]?.progressPercent ?? 0;
  const roadmapPoints = Math.round((roadmapProgress / 100) * 25);

  const showcasedCount = projects.filter((p) => p.status === 'Showcased').length;
  const buildingCount = projects.filter((p) => p.status === 'Building').length;
  const projectsPoints = Math.min(25, showcasedCount * 10 + buildingCount * 5 + projects.length * 2);

  let identityPoints = 5;
  if (profile.linkedinUrl?.trim()) identityPoints += 4;
  if (profile.githubUrl?.trim()) identityPoints += 4;
  if (profile.portfolioBio?.trim()) identityPoints += 3;
  if (profile.resumeSummary && profile.resumeSummary.trim().length > 40) identityPoints += 4;

  const total = Math.min(100, Math.max(12, skillsPoints + roadmapPoints + projectsPoints + identityPoints));
  return { total, skillsPoints, roadmapPoints, projectsPoints, identityPoints };
}

export function computeReadinessScore(params: {
  profile: StudentProfile | null;
  skills: SkillDoc[];
  roadmaps: RoadmapDoc[];
  projects: ProjectDoc[];
}): number {
  return computeReadinessScoreBreakdown(params).total;
}

export function buildDefaultFirst7Days(profile: StudentProfile): First7DayItem[] {
  const goal = profile.careerGoal || 'Software Engineering';
  const topSkill = profile.technicalSkills[0] || 'Core Programming';
  return [
    {
      day: 1,
      title: `Benchmark your ${topSkill} & target gaps for ${goal}`,
      estimatedMinutes: 25,
      reason: 'Establishes an honest baseline before investing weeks into studying.',
      completionCriteria: 'Run Career Gap Detector and add top 2 missing skills to your tracker.',
      expectedOutcome: 'Ranked list of missing competencies required for your target role.',
      targetModule: 'learn',
      completed: false,
    },
    {
      day: 2,
      title: `Validate role fit & alternative tracks for ${goal}`,
      estimatedMinutes: 20,
      reason: 'Confirms your target role and uncovers adjacent internships with higher callback rates.',
      completionCriteria: 'Run AI Career Discovery and lock in your primary role.',
      expectedOutcome: 'Role comparison report with fit score and hiring outlook.',
      targetModule: 'discover',
      completed: false,
    },
    {
      day: 3,
      title: 'Take a 4-question diagnostic skill quiz',
      estimatedMinutes: 15,
      reason: 'Measures real recall vs self-reported confidence.',
      completionCriteria: 'Complete 1 AI quiz and review explanations for missed concepts.',
      expectedOutcome: 'Verified mastery checkpoint on your Career DNA.',
      targetModule: 'learn',
      completed: false,
    },
    {
      day: 4,
      title: 'Scope a gap-closing portfolio project blueprint',
      estimatedMinutes: 35,
      reason: 'Recruiters look for shipped proof of your missing skills, not just course certificates.',
      completionCriteria: 'Save 1 project with acceptance criteria and GitHub checklist.',
      expectedOutcome: 'Concrete engineering brief ready to code.',
      targetModule: 'build',
      completed: false,
    },
    {
      day: 5,
      title: 'Set up repository structure and core API/module skeleton',
      estimatedMinutes: 45,
      reason: 'Turns planning into visible GitHub commit momentum.',
      completionCriteria: 'Check off first 2 items on your project GitHub checklist.',
      expectedOutcome: 'Working initial commit linked to your CareerOS portfolio.',
      targetModule: 'build',
      completed: false,
    },
    {
      day: 6,
      title: 'Audit resume bullets and LinkedIn positioning for ATS',
      estimatedMinutes: 30,
      reason: 'Eliminates keyword mismatches before you apply to internships.',
      completionCriteria: 'Run ATS & Identity Audit and update your resume summary.',
      expectedOutcome: 'Quantified resume bullets + tailored LinkedIn headline.',
      targetModule: 'identity',
      completed: false,
    },
    {
      day: 7,
      title: 'Complete 1 resume-grounded mock interview session',
      estimatedMinutes: 30,
      reason: 'Builds confidence articulating tradeoffs and project impact out loud.',
      completionCriteria: 'Answer 2 AI interview questions and review scored feedback.',
      expectedOutcome: 'Baseline interview score and saved improvement notes.',
      targetModule: 'jobs',
      completed: false,
    },
  ];
}

export function buildSeedDataForProfile(userId: string, profile: StudentProfile): {
  roadmap: Omit<RoadmapDoc, 'id' | 'createdAt' | 'updatedAt'>;
  skills: Array<Omit<SkillDoc, 'id' | 'createdAt' | 'updatedAt'>>;
  courses: Array<Omit<CourseDoc, 'id' | 'createdAt' | 'updatedAt'>>;
  projects: Array<Omit<ProjectDoc, 'id' | 'createdAt' | 'updatedAt'>>;
  opportunities: Array<Omit<OpportunityDoc, 'id' | 'createdAt' | 'updatedAt'>>;
  applications: Array<Omit<ApplicationDoc, 'id' | 'createdAt' | 'updatedAt'>>;
  achievements: Array<Omit<AchievementDoc, 'id' | 'createdAt'>>;
  initialMessage: Omit<ConversationMessageDoc, 'id' | 'createdAt'>;
} {
  const goalLower = profile.careerGoal.toLowerCase();
  const isAiFocused = goalLower.includes('ai') || goalLower.includes('ml') || goalLower.includes('data');
  const todayStr = new Date().toISOString().slice(0, 10);

  const baseSkills = profile.technicalSkills.slice(0, 8).map((name) => {
    const conf = profile.skillConfidence?.[name];
    const proficiency = typeof conf === 'number' ? Math.min(100, Math.max(20, conf * 20)) : 75;
    return {
      userId,
      name,
      category: 'Core Technical',
      proficiency,
      status: proficiency >= 65 ? ('Acquired' as const) : ('In Progress' as const),
      targetRoleRequired: true,
      whyMatters: `Core foundation listed in your profile for ${profile.careerGoal}.`,
      history: [{ date: todayStr, proficiency }],
    };
  });

  const targetRoleSkills: Array<Omit<SkillDoc, 'id' | 'createdAt' | 'updatedAt'>> = isAiFocused
    ? [
        {
          userId,
          name: 'PyTorch & Transformers',
          category: 'AI / Deep Learning',
          proficiency: 42,
          status: 'In Progress',
          targetRoleRequired: true,
          whyMatters: 'Required in 80%+ of AI Engineering intern postings for model fine-tuning and inference.',
          history: [{ date: todayStr, proficiency: 42 }],
        },
        {
          userId,
          name: 'RAG & Vector Databases',
          category: 'LLM Systems',
          proficiency: 20,
          status: 'Missing',
          targetRoleRequired: true,
          whyMatters: 'Primary production pattern for grounding LLM apps with verifiable citations.',
          history: [{ date: todayStr, proficiency: 20 }],
        },
        {
          userId,
          name: 'MLOps & Model Evaluation',
          category: 'Production AI',
          proficiency: 15,
          status: 'Missing',
          targetRoleRequired: true,
          whyMatters: 'Separates toy notebooks from production engineers who measure latency, cost, and accuracy.',
          history: [{ date: todayStr, proficiency: 15 }],
        },
      ]
    : [
        {
          userId,
          name: 'System Design & APIs',
          category: 'Backend Architecture',
          proficiency: 45,
          status: 'In Progress',
          targetRoleRequired: true,
          whyMatters: 'Evaluated in almost every backend and full-stack internship technical screen.',
          history: [{ date: todayStr, proficiency: 45 }],
        },
        {
          userId,
          name: 'Docker & CI/CD Pipelines',
          category: 'Cloud & DevOps',
          proficiency: 25,
          status: 'Missing',
          targetRoleRequired: true,
          whyMatters: 'Demonstrates you can ship reproducible services beyond localhost.',
          history: [{ date: todayStr, proficiency: 25 }],
        },
        {
          userId,
          name: 'Automated Testing',
          category: 'Engineering Quality',
          proficiency: 30,
          status: 'Missing',
          targetRoleRequired: true,
          whyMatters: 'Shows engineering maturity and reliability in team codebases.',
          history: [{ date: todayStr, proficiency: 30 }],
        },
      ];

  const existingNames = new Set(baseSkills.map((s) => s.name.toLowerCase()));
  const mergedSkills = [
    ...baseSkills,
    ...targetRoleSkills.filter((s) => !existingNames.has(s.name.toLowerCase())),
  ];

  const roadmap: Omit<RoadmapDoc, 'id' | 'createdAt' | 'updatedAt'> = {
    userId,
    timeframe: '6-Month',
    careerGoal: profile.careerGoal,
    progressPercent: 20,
    milestones: [
      {
        id: 'm1',
        weekRange: 'Weeks 1–3',
        title: `Core Foundations for ${profile.careerGoal}`,
        focusArea: 'Foundations & Tooling',
        deliverable: 'Complete diagnostic quiz and close top 2 skill gaps',
        definitionOfDone: 'Score >= 75% on 1 skill quiz and log 2 gap skills as In Progress.',
        expectedOutcome: 'Clear baseline mastery across core language and tooling fundamentals.',
        completed: true,
      },
      {
        id: 'm2',
        weekRange: 'Weeks 4–7',
        title: isAiFocused ? 'Retrieval-Augmented Generation & LLM Evaluation' : 'Full-Stack API & Database Architecture',
        focusArea: 'Core Engineering',
        deliverable: 'Ship an end-to-end evaluated prototype with telemetry',
        definitionOfDone: 'Working API + test suite + README benchmark table pushed to GitHub.',
        expectedOutcome: 'Demonstrable systems engineering proof for technical interviews.',
        completed: false,
      },
      {
        id: 'm3',
        weekRange: 'Weeks 8–12',
        title: 'Flagship Portfolio Capstone & Hackathon Entry',
        focusArea: 'Build & Showcase',
        deliverable: 'Publish GitHub repository with live demo and architecture doc',
        definitionOfDone: 'Live URL accessible, 5-item GitHub checklist complete, status set to Showcased.',
        expectedOutcome: 'Recruiter-ready anchor project featured at top of resume.',
        completed: false,
      },
      {
        id: 'm4',
        weekRange: 'Weeks 13–18',
        title: 'ATS Resume Calibration & Technical Mock Interviews',
        focusArea: 'Interview Readiness',
        deliverable: 'Achieve >= 85 ATS score and pass 4 AI mock interviews',
        definitionOfDone: 'ATS audit >= 85 and 4 mock answers scored >= 75/100.',
        expectedOutcome: 'Consistent interview storytelling grounded in real metrics.',
        completed: false,
      },
      {
        id: 'm5',
        weekRange: 'Weeks 19–24',
        title: 'Targeted Internship Applications & Outreach',
        focusArea: 'Career Launch',
        deliverable: 'Submit 15 tailored applications with portfolio proof',
        definitionOfDone: '15 applications logged with tailored cover letters and role-matched bullets.',
        expectedOutcome: 'Active interview pipeline for target roles.',
        completed: false,
      },
    ],
    dailyTasks: [
      {
        id: 't1',
        title: isAiFocused
          ? 'Close your highest-impact skill gap: RAG & Vector Databases'
          : `Run Career Gap Detector for ${profile.careerGoal}`,
        moduleTag: 'Learn & Upskill',
        targetModule: 'learn',
        estimatedMinutes: 25,
        requiredSkill: isAiFocused ? 'RAG & Vector Databases' : 'System Design & APIs',
        reason: `Selected because ${isAiFocused ? 'RAG & Vector Databases' : 'System Design'} is currently marked Missing for your target role (${profile.careerGoal}).`,
        expectedOutcome: 'Verified gap breakdown + 1 starter course enrolled to lift your Readiness Score.',
        completionCriteria: 'Run Career Gap Detector and complete 1 diagnostic quiz question set.',
        dataUsed: ['Target role', 'Tracked skill proficiencies', `${profile.weeklyLearningHours ?? 10}h/wk pace`],
        status: 'pending',
        completed: false,
      },
      {
        id: 't2',
        title: 'Complete architecture checklist for your flagship project',
        moduleTag: 'Build & Showcase',
        targetModule: 'build',
        estimatedMinutes: 30,
        requiredSkill: profile.technicalSkills[0] || 'Engineering',
        reason: 'Turns theoretical study into public GitHub proof of work that recruiters inspect.',
        expectedOutcome: 'Updated GitHub checklist and milestone progress on your portfolio card.',
        completionCriteria: 'Verify 2 checklist items and add your GitHub repository URL.',
        dataUsed: ['Existing projects', 'Missing target skills'],
        status: 'pending',
        completed: false,
      },
      {
        id: 't3',
        title: 'Run ATS Resume Audit against your target job description',
        moduleTag: 'Identity',
        targetModule: 'identity',
        estimatedMinutes: 20,
        requiredSkill: 'Technical Communication',
        reason: 'Ensures your existing project metrics pass automated ATS screening.',
        expectedOutcome: 'ATS score breakdown and quantified resume bullet upgrades.',
        completionCriteria: 'Run ATS & Identity Audit and save updated resume summary.',
        dataUsed: ['Resume summary', 'Portfolio projects', 'Target career goal'],
        status: 'pending',
        completed: false,
      },
    ],
  };

  const courses: Array<Omit<CourseDoc, 'id' | 'createdAt' | 'updatedAt'>> = [
    {
      userId,
      title: isAiFocused ? 'LLM Engineering & Production RAG Systems' : 'Distributed Systems & Modern TypeScript APIs',
      provider: 'DeepLearning.AI / Stanford Online',
      skillTarget: isAiFocused ? 'RAG & Vector Databases' : 'System Design & APIs',
      duration: '4 Weeks',
      status: 'In Progress',
      progressPercent: 45,
    },
    {
      userId,
      title: isAiFocused ? 'PyTorch Foundations & Neural Architectures' : 'Cloud Native Containers & GitHub Actions',
      provider: 'Fast.ai / MIT OpenCourseWare',
      skillTarget: isAiFocused ? 'PyTorch & Transformers' : 'Docker & CI/CD Pipelines',
      duration: '5 Weeks',
      status: 'Recommended',
      progressPercent: 0,
    },
  ];

  const projects: Array<Omit<ProjectDoc, 'id' | 'createdAt' | 'updatedAt'>> = [
    {
      userId,
      title: isAiFocused ? 'Citation-Grounded Research Copilot' : 'Real-Time Collaborative Code Review Hub',
      description: isAiFocused
        ? 'An evaluation-first retrieval pipeline that indexes academic PDFs, cites exact passages, and measures hallucination rate.'
        : 'A full-stack developer productivity tool with live diff annotations, GitHub webhook sync, and role-based workspaces.',
      techStack: isAiFocused ? ['Python', 'TypeScript', 'Gemini API', 'Vector Search'] : ['TypeScript', 'React', 'Node.js', 'Docker'],
      roadmapSteps: [
        'Define data schema and ingestion pipeline',
        'Build core API endpoint with input validation',
        'Implement interactive evaluation dashboard',
        'Write comprehensive README and deploy live demo',
      ],
      acceptanceCriteria: [
        'End-to-end query latency under 2.5 seconds on 50+ indexed documents',
        'Automated evaluation script reporting retrieval precision >= 85%',
        'Public live demo URL and architecture diagram in README',
      ],
      githubChecklist: [
        { label: 'Clean README with architecture diagram & setup steps', done: true },
        { label: 'Automated unit/evaluation tests passing in CI', done: false },
        { label: 'Live deployed demo link verified', done: false },
        { label: 'Benchmark metrics documented', done: false },
      ],
      githubUrl: profile.githubUrl || '',
      liveDemoUrl: '',
      status: 'Building',
      aiGenerated: false,
    },
  ];

  const opportunities: Array<Omit<OpportunityDoc, 'id' | 'createdAt' | 'updatedAt'>> = [
    {
      userId,
      title: 'Global AI Agents & Applied ML Hackathon',
      organizer: 'University AI Consortium (Sample Demo)',
      type: 'Hackathon',
      deadline: '2026-12-28',
      eligibility: 'Undergraduate & Graduate Students',
      location: 'Remote / Global',
      difficulty: 'Intermediate',
      lastUpdated: todayStr,
      freshnessLabel: 'Sample Demo Data',
      status: 'Saved',
      tags: ['AI Engineering', 'Python', 'LLM Systems'],
      url: 'https://example.com/ai-hackathon-demo',
      isDemo: true,
      saved: true,
    },
    {
      userId,
      title: 'Winter Collegiate Systems & Algorithms Challenge',
      organizer: 'ACM Student Chapter Network (Sample Demo)',
      type: 'Competition',
      deadline: '2027-01-14',
      eligibility: 'All Engineering Branches (1st–4th Year)',
      location: 'Online',
      difficulty: 'Intermediate',
      lastUpdated: todayStr,
      freshnessLabel: 'Sample Demo Data',
      status: 'New',
      tags: ['Algorithms', 'TypeScript', 'Problem Solving'],
      url: 'https://example.com/algorithms-demo',
      isDemo: true,
      saved: false,
    },
    {
      userId,
      title: 'Production ML Evaluation & Vector Search Workshop',
      organizer: 'Open Source AI Guild (Sample Demo)',
      type: 'Workshop',
      deadline: '2026-12-19',
      eligibility: 'Open to Students with Basic Python',
      location: 'Online Live',
      difficulty: 'Beginner',
      lastUpdated: todayStr,
      freshnessLabel: 'Sample Demo Data',
      status: 'New',
      tags: ['RAG', 'Evaluation', 'MLOps'],
      url: 'https://example.com/ml-workshop-demo',
      isDemo: true,
      saved: false,
    },
    {
      userId,
      title: 'Spring Campus Engineering Summit & Demo Day',
      organizer: 'Tech Founders Campus Collective (Sample Demo)',
      type: 'Tech Event',
      deadline: '2027-02-05',
      eligibility: 'Students with at least 1 GitHub project',
      location: profile.preferredLocation || 'Hybrid',
      difficulty: 'Advanced',
      lastUpdated: todayStr,
      freshnessLabel: 'Sample Demo Data',
      status: 'New',
      tags: ['Networking', 'Startups', 'Showcase'],
      url: 'https://example.com/summit-demo',
      isDemo: true,
      saved: false,
    },
  ];

  const applications: Array<Omit<ApplicationDoc, 'id' | 'createdAt' | 'updatedAt'>> = [
    {
      userId,
      company: 'Aether Labs (Sample Demo)',
      role: isAiFocused ? 'AI Engineering Intern' : 'Software Engineering Intern',
      type: 'Internship',
      location: profile.preferredLocation || 'Remote / Hybrid',
      matchScore: 86,
      status: 'Saved',
      notes: 'Sample demo internship listing matched to your current skills and target goal.',
      isDemo: true,
    },
    {
      userId,
      company: 'Vertex Cloud Systems (Sample Demo)',
      role: isAiFocused ? 'Applied ML Platform Intern' : 'Full-Stack Product Intern',
      type: 'Internship',
      location: 'Bengaluru / San Francisco',
      matchScore: 78,
      status: 'Applied',
      notes: 'Sample demo application — practice resume-based interview questions for this role.',
      isDemo: true,
    },
    {
      userId,
      company: 'QuantCore Research (Sample Demo)',
      role: isAiFocused ? 'Junior AI Systems Engineer' : 'Junior Platform Engineer',
      type: 'Full-Time',
      location: 'Hybrid',
      matchScore: 72,
      status: 'Saved',
      notes: 'Sample demo stretch role — close remaining skill gaps before applying.',
      isDemo: true,
    },
  ];

  const achievements: Array<Omit<AchievementDoc, 'id' | 'createdAt'>> = [
    {
      userId,
      title: 'CareerOS Profile Activated',
      category: 'Onboarding',
      description: `Initialized shared Career DNA profile targeting ${profile.careerGoal}.`,
      points: 100,
    },
    {
      userId,
      title: 'First Milestone Unlocked',
      category: 'Roadmap',
      description: 'Established baseline 6-month roadmap and daily execution targets.',
      points: 50,
    },
  ];

  const initialMessage: Omit<ConversationMessageDoc, 'id' | 'createdAt'> = {
    userId,
    sender: 'agent',
    content: `Welcome to CareerOS, ${profile.name}. Your Career DNA is synced for **${profile.careerGoal}** (${profile.academicYear}, ${profile.college}, ${profile.weeklyLearningHours ?? 10}h/week). Ask me to refine your First 7 Days plan, inspect your top skill gap, or prepare a tailored application.`,
    moduleContext: 'dashboard',
  };

  return {
    roadmap,
    skills: mergedSkills,
    courses,
    projects,
    opportunities,
    applications,
    achievements,
    initialMessage,
  };
}

export const AI_ENGINEER_DEMO_PROFILE: StudentProfile = {
  userId: 'demo-student',
  name: 'Aarav Mehta',
  college: 'National Institute of Technology',
  degree: 'B.Tech',
  branch: 'Computer Science & Engineering',
  academicYear: '3rd Year',
  graduationTimeline: 'May 2027',
  technicalSkills: ['Python', 'TypeScript', 'React', 'SQL', 'Git', 'Scikit-learn'],
  skillConfidence: {
    Python: 4,
    TypeScript: 4,
    React: 4,
    SQL: 3,
    Git: 4,
    'Scikit-learn': 3,
  },
  interests: ['Generative AI', 'LLM Agents', 'Distributed Systems', 'Open Source'],
  careerGoal: 'AI Engineer',
  alternativeRoles: ['ML Systems Engineer', 'Full-Stack AI Product Engineer'],
  goalType: 'Internship',
  weeklyLearningHours: 12,
  preferredLocation: 'Remote / Bengaluru / San Francisco',
  existingProjects: 'Built a campus lecture summarizer using Python and a React task planner.',
  experienceLevel: 'Intermediate',
  linkedinUrl: 'https://linkedin.com/in/aarav-mehta-demo',
  githubUrl: 'https://github.com/aarav-mehta-demo',
  portfolioBio: '3rd-year CS undergraduate building evaluation-driven AI systems and full-stack developer tools.',
  resumeSummary:
    'B.Tech CSE junior with Python, TypeScript, React, and Scikit-learn experience. Built a lecture summarizer processing 120+ PDFs and led a 4-person college coding workshop.',
  readinessScore: 64,
  readinessHistory: [
    { date: 'Wk 1', score: 44 },
    { date: 'Wk 2', score: 51 },
    { date: 'Wk 3', score: 58 },
    { date: 'Now', score: 64 },
  ],
  first7DaysPlan: [
    {
      day: 1,
      title: 'Map RAG & Vector Database gaps for AI Engineer internships',
      estimatedMinutes: 25,
      reason: 'Python and React are strong, but LLM retrieval & evaluation appear in most target AI intern specs.',
      completionCriteria: 'Run Career Gap Detector and track 2 missing AI systems skills.',
      expectedOutcome: 'Ranked gap list tied to real internship requirements.',
      targetModule: 'learn',
      completed: false,
    },
    {
      day: 2,
      title: 'Benchmark AI Engineer vs ML Systems Engineer fit',
      estimatedMinutes: 20,
      reason: 'Clarifies whether to emphasize product-facing LLM apps or model infrastructure.',
      completionCriteria: 'Run AI Discovery comparison and confirm target role.',
      expectedOutcome: 'Focused role positioning for your resume and portfolio.',
      targetModule: 'discover',
      completed: false,
    },
    {
      day: 3,
      title: 'Complete a 4-question PyTorch & Transformers quiz',
      estimatedMinutes: 15,
      reason: 'Verifies practical understanding before building your capstone.',
      completionCriteria: 'Submit quiz and review all missed explanations.',
      expectedOutcome: 'Verified mastery checkpoint on Career DNA.',
      targetModule: 'learn',
      completed: false,
    },
    {
      day: 4,
      title: 'Finalize Citation-Grounded Research Copilot acceptance criteria',
      estimatedMinutes: 30,
      reason: 'Concrete metrics turn a student project into interview proof.',
      completionCriteria: 'Verify retrieval latency & precision targets in Build & Showcase.',
      expectedOutcome: 'Clear project brief ready for implementation.',
      targetModule: 'build',
      completed: false,
    },
    {
      day: 5,
      title: 'Ship evaluation script & push GitHub checklist updates',
      estimatedMinutes: 45,
      reason: 'Demonstrates measurable AI evaluation rigor on GitHub.',
      completionCriteria: 'Check off 2 GitHub checklist items and link repository.',
      expectedOutcome: 'Verifiable public proof of engineering skill.',
      targetModule: 'build',
      completed: false,
    },
    {
      day: 6,
      title: 'Audit resume bullets for ATS alignment',
      estimatedMinutes: 25,
      reason: 'Quantified impact bullets boost automated screening pass rates.',
      completionCriteria: 'Run ATS Audit and apply upgraded bullets.',
      expectedOutcome: 'ATS-calibrated resume summary and LinkedIn headline.',
      targetModule: 'identity',
      completed: false,
    },
    {
      day: 7,
      title: 'Rehearse 1 AI Engineering mock interview',
      estimatedMinutes: 30,
      reason: 'Prepares concise architecture explanations for internship screens.',
      completionCriteria: 'Complete 2 mock interview questions with AI scoring.',
      expectedOutcome: 'Scored interview feedback saved to your tracker.',
      targetModule: 'jobs',
      completed: false,
    },
  ],
};
