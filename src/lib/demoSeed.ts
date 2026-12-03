import type {
  AchievementDoc,
  ApplicationDoc,
  ConversationMessageDoc,
  CourseDoc,
  OpportunityDoc,
  ProjectDoc,
  RoadmapDoc,
  SkillDoc,
  StudentProfile,
} from '../types/career';

export function computeReadinessScore(params: {
  profile: StudentProfile | null;
  skills: SkillDoc[];
  roadmaps: RoadmapDoc[];
  projects: ProjectDoc[];
}): number {
  const { profile, skills, roadmaps, projects } = params;
  if (!profile) return 0;

  const acquiredCount = skills.filter((s) => s.status === 'Acquired').length;
  const inProgCount = skills.filter((s) => s.status === 'In Progress').length;
  const skillScore = Math.min(30, acquiredCount * 5 + inProgCount * 2);

  const roadmapProgress = roadmaps[0]?.progressPercent ?? 0;
  const roadmapScore = Math.round((roadmapProgress / 100) * 25);

  const showcasedCount = projects.filter((p) => p.status === 'Showcased').length;
  const buildingCount = projects.filter((p) => p.status === 'Building').length;
  const projectScore = Math.min(25, showcasedCount * 10 + buildingCount * 5 + projects.length * 2);

  let identityScore = 5;
  if (profile.linkedinUrl?.trim()) identityScore += 4;
  if (profile.githubUrl?.trim()) identityScore += 4;
  if (profile.portfolioBio?.trim()) identityScore += 3;
  if (profile.resumeSummary && profile.resumeSummary.trim().length > 40) identityScore += 4;

  return Math.min(100, Math.max(12, skillScore + roadmapScore + projectScore + identityScore));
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

  const baseSkills = profile.technicalSkills.slice(0, 8).map((name) => ({
    userId,
    name,
    category: 'Core Technical',
    proficiency: 75,
    status: 'Acquired' as const,
    targetRoleRequired: true,
  }));

  const targetRoleSkills: Array<Omit<SkillDoc, 'id' | 'createdAt' | 'updatedAt'>> = isAiFocused
    ? [
        { userId, name: 'PyTorch & Transformers', category: 'AI / Deep Learning', proficiency: 42, status: 'In Progress', targetRoleRequired: true },
        { userId, name: 'RAG & Vector Databases', category: 'LLM Systems', proficiency: 20, status: 'Missing', targetRoleRequired: true },
        { userId, name: 'MLOps & Model Evaluation', category: 'Production AI', proficiency: 15, status: 'Missing', targetRoleRequired: true },
      ]
    : [
        { userId, name: 'System Design & APIs', category: 'Backend Architecture', proficiency: 45, status: 'In Progress', targetRoleRequired: true },
        { userId, name: 'Docker & CI/CD Pipelines', category: 'Cloud & DevOps', proficiency: 25, status: 'Missing', targetRoleRequired: true },
        { userId, name: 'Automated Testing', category: 'Engineering Quality', proficiency: 30, status: 'Missing', targetRoleRequired: true },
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
        completed: true,
      },
      {
        id: 'm2',
        weekRange: 'Weeks 4–7',
        title: isAiFocused ? 'Retrieval-Augmented Generation & LLM Evaluation' : 'Full-Stack API & Database Architecture',
        focusArea: 'Core Engineering',
        deliverable: 'Ship an end-to-end evaluated prototype with telemetry',
        completed: false,
      },
      {
        id: 'm3',
        weekRange: 'Weeks 8–12',
        title: 'Flagship Portfolio Capstone & Hackathon Entry',
        focusArea: 'Build & Showcase',
        deliverable: 'Publish GitHub repository with live demo and architecture doc',
        completed: false,
      },
      {
        id: 'm4',
        weekRange: 'Weeks 13–18',
        title: 'ATS Resume Calibration & Technical Mock Interviews',
        focusArea: 'Interview Readiness',
        deliverable: 'Achieve >= 85 ATS score and pass 4 AI mock interviews',
        completed: false,
      },
      {
        id: 'm5',
        weekRange: 'Weeks 19–24',
        title: 'Targeted Internship Applications & Outreach',
        focusArea: 'Career Launch',
        deliverable: 'Submit 15 tailored applications with portfolio proof',
        completed: false,
      },
    ],
    dailyTasks: [
      {
        id: 't1',
        title: `Run AI Skill Gap Detector for ${profile.careerGoal}`,
        moduleTag: 'Learn & Upskill',
        estimatedMinutes: 15,
        completed: false,
      },
      {
        id: 't2',
        title: 'Generate and review a portfolio project blueprint',
        moduleTag: 'Build & Showcase',
        estimatedMinutes: 25,
        completed: false,
      },
      {
        id: 't3',
        title: 'Audit resume bullets in Professional Identity',
        moduleTag: 'Identity',
        estimatedMinutes: 20,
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
      githubUrl: profile.githubUrl || 'https://github.com/username/flagship-project',
      status: 'Building',
      aiGenerated: false,
    },
  ];

  const opportunities: Array<Omit<OpportunityDoc, 'id' | 'createdAt' | 'updatedAt'>> = [
    {
      userId,
      title: 'Global AI Agents & Applied ML Hackathon',
      organizer: 'University AI Consortium (Demo)',
      type: 'Hackathon',
      deadline: '2026-12-28',
      eligibility: 'Undergraduate & Graduate Students',
      tags: ['AI Engineering', 'Python', 'LLM Systems'],
      url: 'https://example.com/ai-hackathon-demo',
      isDemo: true,
      saved: true,
    },
    {
      userId,
      title: 'Winter Collegiate Systems & Algorithms Challenge',
      organizer: 'ACM Student Chapter Network (Demo)',
      type: 'Competition',
      deadline: '2027-01-14',
      eligibility: 'All Engineering Branches (1st–4th Year)',
      tags: ['Algorithms', 'TypeScript', 'Problem Solving'],
      url: 'https://example.com/algorithms-demo',
      isDemo: true,
      saved: false,
    },
    {
      userId,
      title: 'Production ML Evaluation & Vector Search Workshop',
      organizer: 'Open Source AI Guild (Demo)',
      type: 'Workshop',
      deadline: '2026-12-19',
      eligibility: 'Open to Students with Basic Python',
      tags: ['RAG', 'Evaluation', 'MLOps'],
      url: 'https://example.com/ml-workshop-demo',
      isDemo: true,
      saved: false,
    },
    {
      userId,
      title: 'Spring Campus Engineering Summit & Demo Day',
      organizer: 'Tech Founders Campus Collective (Demo)',
      type: 'Tech Event',
      deadline: '2027-02-05',
      eligibility: 'Students with at least 1 GitHub project',
      tags: ['Networking', 'Startups', 'Showcase'],
      url: 'https://example.com/summit-demo',
      isDemo: true,
      saved: false,
    },
  ];

  const applications: Array<Omit<ApplicationDoc, 'id' | 'createdAt' | 'updatedAt'>> = [
    {
      userId,
      company: 'Aether Labs (Demo)',
      role: isAiFocused ? 'AI Engineering Intern' : 'Software Engineering Intern',
      type: 'Internship',
      location: 'Remote / Hybrid',
      matchScore: 86,
      status: 'Saved',
      notes: 'Sample internship listing matched to your current skills and target goal.',
      isDemo: true,
    },
    {
      userId,
      company: 'Vertex Cloud Systems (Demo)',
      role: isAiFocused ? 'Applied ML Platform Intern' : 'Full-Stack Product Intern',
      type: 'Internship',
      location: 'Bengaluru / San Francisco',
      matchScore: 78,
      status: 'Applied',
      notes: 'Demo application entry — practice resume-based interview questions for this role.',
      isDemo: true,
    },
    {
      userId,
      company: 'QuantCore Research (Demo)',
      role: isAiFocused ? 'Junior AI Systems Engineer' : 'Junior Platform Engineer',
      type: 'Full-Time',
      location: 'Hybrid',
      matchScore: 72,
      status: 'Saved',
      notes: 'Stretch target role — close remaining skill gaps before applying.',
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
    content: `Welcome to CareerOS, ${profile.name}. Your Career DNA is synced for **${profile.careerGoal}** (${profile.academicYear}, ${profile.college}). Ask me to review your skill gaps, refine your 6-month roadmap, suggest a standout AI project, or run a mock interview.`,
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
  technicalSkills: ['Python', 'TypeScript', 'React', 'SQL', 'Git', 'Scikit-learn'],
  interests: ['Generative AI', 'LLM Agents', 'Distributed Systems', 'Open Source'],
  careerGoal: 'I want to become an AI Engineer',
  existingProjects: 'Built a campus lecture summarizer using Python and a React task planner.',
  experienceLevel: 'Intermediate',
  linkedinUrl: 'https://linkedin.com/in/aarav-mehta-demo',
  githubUrl: 'https://github.com/aarav-mehta-demo',
  portfolioBio: '3rd-year CS undergraduate building evaluation-driven AI systems and full-stack developer tools.',
  resumeSummary:
    'B.Tech CSE junior with Python, TypeScript, React, and Scikit-learn experience. Built a lecture summarizer processing 120+ PDFs and led a 4-person college coding workshop.',
  readinessScore: 64,
};
