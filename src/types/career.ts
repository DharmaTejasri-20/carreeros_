export type AcademicYear = '1st Year' | '2nd Year' | '3rd Year' | '4th Year' | 'Graduate';
export type ExperienceLevel = 'Beginner' | 'Intermediate' | 'Advanced';
export type RoadmapTimeframe = '3-Month' | '6-Month' | '12-Month';

export type ModuleKey =
  | 'dashboard'
  | 'discover'
  | 'roadmap'
  | 'learn'
  | 'build'
  | 'opportunities'
  | 'identity'
  | 'jobs'
  | 'agent'
  | 'profile';

export interface StudentProfile {
  userId: string;
  name: string;
  college: string;
  degree: string;
  branch: string;
  academicYear: AcademicYear;
  technicalSkills: string[];
  interests: string[];
  careerGoal: string;
  existingProjects?: string;
  experienceLevel: ExperienceLevel;
  linkedinUrl?: string;
  githubUrl?: string;
  portfolioBio?: string;
  resumeSummary?: string;
  readinessScore: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RoadmapMilestone {
  id: string;
  weekRange: string;
  title: string;
  focusArea: string;
  deliverable: string;
  completed: boolean;
}

export interface DailyTask {
  id: string;
  title: string;
  moduleTag: string;
  estimatedMinutes: number;
  completed: boolean;
}

export interface RoadmapDoc {
  id: string;
  userId: string;
  timeframe: RoadmapTimeframe;
  careerGoal: string;
  milestones: RoadmapMilestone[];
  dailyTasks: DailyTask[];
  progressPercent: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SkillDoc {
  id: string;
  userId: string;
  name: string;
  category: string;
  proficiency: number;
  status: 'Acquired' | 'In Progress' | 'Missing';
  targetRoleRequired: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CourseDoc {
  id: string;
  userId: string;
  title: string;
  provider: string;
  skillTarget: string;
  duration?: string;
  status: 'Recommended' | 'In Progress' | 'Completed';
  progressPercent: number;
  quizScore?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProjectDoc {
  id: string;
  userId: string;
  title: string;
  description: string;
  techStack: string[];
  roadmapSteps: string[];
  githubUrl?: string;
  status: 'Planned' | 'Building' | 'Showcased';
  aiGenerated: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OpportunityDoc {
  id: string;
  userId: string;
  title: string;
  organizer: string;
  type: 'Hackathon' | 'Competition' | 'Workshop' | 'Tech Event';
  deadline: string;
  eligibility: string;
  tags: string[];
  url?: string;
  isDemo: boolean;
  saved: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ApplicationDoc {
  id: string;
  userId: string;
  company: string;
  role: string;
  type: 'Internship' | 'Full-Time' | 'Co-op';
  location?: string;
  matchScore: number;
  status: 'Saved' | 'Applied' | 'Interviewing' | 'Offer' | 'Rejected' | 'Archived';
  notes?: string;
  isDemo: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AchievementDoc {
  id: string;
  userId: string;
  title: string;
  category: string;
  description: string;
  points: number;
  createdAt?: unknown;
}

export interface ConversationMessageDoc {
  id: string;
  userId: string;
  sender: 'user' | 'agent';
  content: string;
  moduleContext?: string;
  createdAt?: unknown;
}

export interface CareerDiscoveryResult {
  headlineSummary: string;
  strengthSignals: string[];
  growthEdges: string[];
  recommendations: Array<{
    role: string;
    fitScore: number;
    isEmerging: boolean;
    whyItFits: string;
    keySkillsNeeded: string[];
    avgInternshipOutlook: string;
  }>;
}

export interface SkillGapResult {
  gapSummary: string;
  roleCoveragePercent: number;
  missingSkills: Array<{
    name: string;
    category: string;
    priority: string;
    reason: string;
  }>;
  recommendedCourses: Array<{
    title: string;
    provider: string;
    skillTarget: string;
    duration: string;
  }>;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface IdentityAuditResult {
  atsScore: number;
  atsFeedback: string;
  missingKeywords: string[];
  improvedBullets: string[];
  linkedinHeadline: string;
  linkedinTips: string[];
  githubInsights: string[];
  professionalBio: string;
}

export interface InterviewQuestion {
  id: string;
  type: string;
  question: string;
  focusHint: string;
}
