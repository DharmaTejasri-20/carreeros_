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

export type AcademicYear = '1st Year' | '2nd Year' | '3rd Year' | '4th Year' | 'Graduate';
export type ExperienceLevel = 'Beginner' | 'Intermediate' | 'Advanced';
export type RoadmapTimeframe = '3-Month' | '6-Month' | '12-Month';
export type CareerGoalType = 'Internship' | 'Full-Time Job' | 'Research / Grad School';
export type LearningStyle =
  | 'Hands-on Projects'
  | 'Structured Courses'
  | 'Reading & Docs'
  | 'Guided Practice';
export type TimeBudgetMode = '15m' | '30m' | '60m' | 'deep';
export type WorkMode = 'Remote' | 'Onsite' | 'Hybrid';

export interface AiGroundingMeta {
  dataUsed: string[];
  whySelected: string;
  estimatedTime: string;
  expectedImpact: string;
  completionCriteria: string;
  reviewWarning?: string;
  sourceLinks?: Array<{ label: string; url: string }>;
}

export interface First7DayItem {
  day: number;
  title: string;
  estimatedMinutes: number;
  reason: string;
  completionCriteria: string;
  expectedOutcome: string;
  targetModule: ModuleKey;
  completed: boolean;
  completedAt?: string;
}

export interface ReadinessSnapshot {
  date: string;
  score: number;
  previousScore?: number;
  delta?: number;
  reason?: string;
  triggerAction?: string;
  updatedAt?: string;
}

export interface ReadinessUpdateMeta {
  previousScore: number;
  currentScore: number;
  delta: number;
  reason: string;
  triggerAction: string;
  updatedAt: string;
}

export interface ReadinessDimensionDetail {
  key:
    | 'overall'
    | 'skill'
    | 'proofOfWork'
    | 'resume'
    | 'interview'
    | 'application'
    | 'consistency';
  label: string;
  score: number;
  target: number;
  whatCausedIt: string;
  whatImprovesIt: string;
  nextActionLabel: string;
  targetModule: ModuleKey;
  confidenceLevel: 'High' | 'Medium' | 'Early Baseline';
}

export interface CareerMilestoneStatus {
  id:
    | 'profile_ready'
    | 'first_skill_gap_closed'
    | 'first_project_started'
    | 'first_project_shipped'
    | 'resume_ready'
    | 'first_mock_interview'
    | 'first_application_submitted'
    | 'interview_ready';
  label: string;
  achieved: boolean;
  criteria: string;
  targetModule: ModuleKey;
}

export interface TaskHistoryEntry {
  id: string;
  taskId: string;
  title: string;
  action: 'completed' | 'undone' | 'postponed' | 'dismissed';
  source: 'daily_task' | 'first_7_days' | 'recovery';
  moduleTag: string;
  timestamp: string;
  readinessDelta?: number;
  note?: string;
}

export interface CareerDiagnosisReport {
  generatedAt: string;
  recommendedTargetRole: string;
  alternativeRoles: string[];
  currentReadinessScore: number;
  top3SkillGaps: Array<{
    skill: string;
    whyItMatters: string;
    priority: 'High' | 'Medium';
  }>;
  strongestExistingSkills: string[];
  recommendedFirstProject: {
    title: string;
    summary: string;
    proofCreated: string;
  };
  recommendedFirstWeekSummary: string;
  estimatedTimeToInternshipReady: string;
  mainRisksOrBlockers: string[];
  whyThisRecommendation: string;
  isDemoResult?: boolean;
}

export interface LastActiveSession {
  module: ModuleKey;
  label: string;
  detail: string;
  itemId?: string;
  updatedAt: string;
}

export interface ResumeBulletDiff {
  id: string;
  originalText: string;
  suggestedText: string;
  whyChanged: string;
  supportedRequirement: string;
  status: 'pending' | 'accepted' | 'rejected';
}

export interface ResumeVersion {
  id: string;
  roleTrack: string;
  jobDescription: string;
  tailoredResume: string;
  atsMatchScore: number;
  missingKeywords: string[];
  weakBullets: string[];
  bulletDiffs: ResumeBulletDiff[];
  projectEvidenceIds: string[];
  linkedinHeadline: string;
  linkedinAbout: string;
  portfolioBio: string;
  interviewIntro: string;
  updatedAt: string;
}

export interface WeeklyReflectionEntry {
  id: string;
  weekLabel: string;
  confidenceRating: 1 | 2 | 3 | 4 | 5;
  whatChangedSummary: string;
  reflectionNote: string;
  nextWeekFocus: string;
  createdAt: string;
}

export interface StudyStreakMeta {
  currentDays: number;
  bestDays: number;
  lastActiveDate: string;
}

export interface NotificationPreferences {
  dailyActionReminders: boolean;
  roadmapMilestones: boolean;
  applicationDeadlines: boolean;
  interviewPreparation: boolean;
  weeklyReviewSummary: boolean;
  staleOpportunityReminders: boolean;
  missedTaskRecovery: boolean;
}

export interface CareerNotification {
  id: string;
  category: keyof NotificationPreferences;
  title: string;
  message: string;
  actionLabel: string;
  targetModule: ModuleKey;
  priority: 'high' | 'normal';
  read: boolean;
  createdAt: string;
}

export interface StudentProfile {
  userId: string;
  name: string;
  college: string;
  degree: string;
  branch: string;
  academicYear: AcademicYear;
  graduationTimeline?: string;
  technicalSkills: string[];
  nonTechnicalSkills?: string[];
  certifications?: string[];
  academicPerformance?: string;
  placementTimeline?: string;
  themePreference?: 'dark' | 'light';
  skillConfidence?: Record<string, number>;
  interests: string[];
  careerGoal: string;
  alternativeRoles?: string[];
  goalType?: CareerGoalType;
  weeklyLearningHours?: number;
  preferredLocation?: string;
  learningStyle?: LearningStyle;
  existingProjects?: string;
  experienceLevel: ExperienceLevel;
  linkedinUrl?: string;
  githubUrl?: string;
  portfolioBio?: string;
  resumeSummary?: string;
  resumeVersions?: ResumeVersion[];
  careerDiagnosis?: CareerDiagnosisReport;
  lastActiveSession?: LastActiveSession;
  weeklyReflections?: WeeklyReflectionEntry[];
  studyStreak?: StudyStreakMeta;
  notificationPreferences?: NotificationPreferences;
  readinessScore: number;
  readinessHistory?: ReadinessSnapshot[];
  lastReadinessUpdate?: ReadinessUpdateMeta;
  first7DaysPlan?: First7DayItem[];
  taskHistory?: TaskHistoryEntry[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CareerRankMeta {
  overallScore: number;
  targetScore: number;
  rankLevel: 'Foundation Builder' | 'Skill Accelerator' | 'Interview Contender' | 'Placement-Ready';
  rankSummary: string;
  disclaimer: string;
  subScores: {
    technicalSkills: number;
    problemSolving: number;
    projectExperience: number;
    communication: number;
    resume: number;
    interviewPrep: number;
  };
  strengths: string[];
  weaknesses: string[];
  improvements: string[];
}

export interface WeeklyChallenge {
  id: string;
  title: string;
  description: string;
  current: number;
  target: number;
  unit: string;
  xpReward: number;
  targetModule: ModuleKey;
  completed: boolean;
}

export interface RoadmapMilestone {
  id: string;
  weekRange: string;
  title: string;
  focusArea: string;
  deliverable: string;
  definitionOfDone?: string;
  expectedOutcome?: string;
  resources?: Array<{ title: string; type: 'Course' | 'Docs' | 'Practice'; url?: string }>;
  completed: boolean;
}

export interface DailyTask {
  id: string;
  title: string;
  moduleTag: string;
  targetModule?: ModuleKey;
  estimatedMinutes: number;
  requiredSkill?: string;
  reason?: string;
  expectedOutcome?: string;
  completionCriteria?: string;
  dataUsed?: string[];
  status?: 'pending' | 'in_progress' | 'completed' | 'postponed' | 'dismissed';
  completed: boolean;
  completedAt?: string;
  postponedAt?: string;
  first7DayNumber?: number;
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
  targetLevel?: number;
  status: 'Acquired' | 'In Progress' | 'Missing';
  targetRoleRequired: boolean;
  whyMatters?: string;
  supportingEvidence?: string;
  recommendedActivity?: string;
  relatedProjectTitle?: string;
  relatedJobRequirement?: string;
  history?: Array<{ date: string; proficiency: number }>;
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

export interface ChecklistItem {
  label: string;
  done: boolean;
}

export interface ProjectProofSignals {
  workingImplementation: boolean;
  publicRepo: boolean;
  documentation: boolean;
  tests: boolean;
  deployment: boolean;
  measurableResults: boolean;
  mediaOrDemo: boolean;
  problemExplanation: boolean;
}

export interface ProjectDoc {
  id: string;
  userId: string;
  title: string;
  description: string;
  problemStatement?: string;
  careerPurpose?: string;
  skillsDemonstrated?: string[];
  skillsGained?: string[];
  expectedOutcome?: string;
  githubDocSuggestions?: string[];
  difficulty?: ExperienceLevel;
  estimatedTimeline?: string;
  techStack: string[];
  roadmapSteps: string[];
  acceptanceCriteria?: string[];
  githubChecklist?: ChecklistItem[];
  readmeChecklist?: ChecklistItem[];
  testingChecklist?: ChecklistItem[];
  deploymentChecklist?: ChecklistItem[];
  portfolioDescription?: string;
  interviewTalkingPoints?: string[];
  resumeBullets?: string[];
  proofSignals?: ProjectProofSignals;
  proofStrengthScore?: number;
  projectReviewNotes?: string[];
  githubUrl?: string;
  liveDemoUrl?: string;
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
  workMode?: WorkMode;
  deadline: string;
  eligibility: string;
  location?: string;
  difficulty?: 'Beginner' | 'Intermediate' | 'Advanced';
  requiredSkills?: string[];
  preferredSkills?: string[];
  dateDiscovered?: string;
  lastVerifiedDate?: string;
  lastUpdated?: string;
  freshnessLabel?: string;
  matchReason?: string;
  missingRequirements?: string[];
  recommendedPrepTasks?: string[];
  reminderDate?: string;
  notes?: string;
  rejectReason?: string;
  status?: 'New' | 'Saved' | 'Applied' | 'Rejected';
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
  workMode?: WorkMode;
  deadline?: string;
  requiredSkills?: string[];
  preferredSkills?: string[];
  eligibility?: string;
  sourceUrl?: string;
  dateDiscovered?: string;
  lastVerifiedDate?: string;
  matchScore: number;
  matchReason?: string;
  missingRequirements?: string[];
  recommendedPrepTasks?: string[];
  reminderDate?: string;
  attachedResumeVersionId?: string;
  status: 'Saved' | 'Applied' | 'Interviewing' | 'Offer' | 'Rejected' | 'Archived';
  notes?: string;
  tailoredResume?: string;
  coverLetter?: string;
  interviewFeedbackHistory?: Array<{
    date: string;
    question: string;
    score: number;
    summary: string;
  }>;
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
  marketOverview?: string;
  strengthSignals: string[];
  growthEdges: string[];
  grounding: AiGroundingMeta;
  recommendations: Array<{
    role: string;
    fitScore: number;
    isEmerging: boolean;
    whyItFits: string;
    keySkillsNeeded: string[];
    avgInternshipOutlook: string;
    dayInLifeSummary?: string;
  }>;
}

export interface SkillGapResult {
  gapSummary: string;
  roleCoveragePercent: number;
  grounding: AiGroundingMeta;
  missingSkills: Array<{
    name: string;
    category: string;
    priority: string;
    reason: string;
    estimatedHours?: number;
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
  atsScoreExplanation?: string;
  scoreDisclaimer?: string;
  atsFeedback: string;
  missingKeywords: string[];
  extractedSections?: {
    contact: boolean;
    education: boolean;
    skills: boolean;
    projects: boolean;
    experience: boolean;
    links: boolean;
  };
  missingSections?: string[];
  formattingChecklist?: Array<{ item: string; passed: boolean; tip: string }>;
  weakBullets?: string[];
  improvedBullets: string[];
  bulletDiffs?: ResumeBulletDiff[];
  linkedinHeadline: string;
  linkedinSummary?: string;
  linkedinTips: string[];
  githubInsights: string[];
  professionalBio: string;
  interviewIntro?: string;
  grounding?: AiGroundingMeta;
}

export interface InterviewQuestion {
  id: string;
  type: 'Technical' | 'HR' | 'Role-Specific' | 'Coding' | 'Behavioral' | 'Project Deep-Dive';
  question: string;
  focusHint: string;
}
