import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  checkFirebaseConnection,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { checkApiHealth } from '../lib/api';
import {
  AI_ENGINEER_DEMO_PROFILE,
  buildDefaultCareerDiagnosis,
  buildDefaultFirst7Days,
  buildDefaultResumeVersions,
  buildSeedDataForProfile,
  computeCareerNotifications,
  computeProjectProofStrength,
  computeReadinessScore,
  DEFAULT_NOTIFICATION_PREFERENCES,
  deriveProjectProofSignals,
} from '../lib/demoSeed';
import { trackEvent } from '../lib/analytics';
import type {
  AchievementDoc,
  ApplicationDoc,
  CareerDiagnosisReport,
  CareerNotification,
  ConversationMessageDoc,
  CourseDoc,
  DailyTask,
  First7DayItem,
  LastActiveSession,
  ModuleKey,
  OpportunityDoc,
  ProjectDoc,
  ReadinessSnapshot,
  ReadinessUpdateMeta,
  ResumeVersion,
  RoadmapDoc,
  SkillDoc,
  StudentProfile,
  StudyStreakMeta,
  TaskHistoryEntry,
  TimeBudgetMode,
  WeeklyReflectionEntry,
} from '../types/career';

const PENDING_DEMO_MIGRATION_KEY = 'careeros_pending_demo_migration';
const DEMO_WORKSPACE_STORAGE_KEY = 'careeros_demo_workspace_v2';
const DEMO_ACTIVE_STORAGE_KEY = 'careeros_demo_active';
const AUTH_SESSION_HINT_KEY = 'careeros_has_session';
const NOTIFICATION_STATE_KEY = 'careeros_notification_state_v1';
const THEME_STORAGE_KEY = 'careeros_theme';
const AUTH_INIT_TIMEOUT_MS = 9000;

interface PendingDemoMigration {
  profile: StudentProfile;
  roadmaps: RoadmapDoc[];
  skills: SkillDoc[];
  courses: CourseDoc[];
  projects: ProjectDoc[];
  opportunities: OpportunityDoc[];
  applications: ApplicationDoc[];
  achievements: AchievementDoc[];
  conversations: ConversationMessageDoc[];
}

interface StoredDemoWorkspace extends PendingDemoWorkspaceBase {
  activeModule?: ModuleKey;
}

interface PendingDemoWorkspaceBase {
  profile: StudentProfile;
  roadmaps: RoadmapDoc[];
  skills: SkillDoc[];
  courses: CourseDoc[];
  projects: ProjectDoc[];
  opportunities: OpportunityDoc[];
  applications: ApplicationDoc[];
  achievements: AchievementDoc[];
  conversations: ConversationMessageDoc[];
}

export interface ApiHealthState {
  checking: boolean;
  ok: boolean;
  aiConfigured: boolean;
  model?: string;
  error?: string;
}

export interface ActionBannerState {
  id: string;
  message: string;
  variant: 'success' | 'info' | 'warning';
  undoAction?: {
    label: string;
    roadmapId?: string;
    taskId?: string;
    dayNumber?: number;
  };
}

export interface CareerContextValue {
  user: User | null;
  isDemoMode: boolean;
  authLoading: boolean;
  authError: string | null;
  initTimedOut: boolean;
  initError: string | null;
  retryInitialization: () => void;
  apiHealth: ApiHealthState;
  recheckApiHealth: () => Promise<void>;
  isOffline: boolean;
  sessionExpired: boolean;
  migrationNotice: string | null;
  clearMigrationNotice: () => void;
  actionBanner: ActionBannerState | null;
  clearActionBanner: () => void;
  profile: StudentProfile | null;
  needsOnboarding: boolean;
  activeModule: ModuleKey;
  setActiveModule: (mod: ModuleKey) => void;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  timeBudget: TimeBudgetMode;
  setTimeBudget: (mode: TimeBudgetMode) => void;
  showLanding: boolean;
  setShowLanding: (v: boolean) => void;
  roadmaps: RoadmapDoc[];
  skills: SkillDoc[];
  courses: CourseDoc[];
  projects: ProjectDoc[];
  opportunities: OpportunityDoc[];
  applications: ApplicationDoc[];
  achievements: AchievementDoc[];
  conversations: ConversationMessageDoc[];
  notifications: CareerNotification[];
  markNotificationRead: (id: string) => void;
  dismissNotification: (id: string) => void;
  markAllNotificationsRead: () => void;
  signInWithGoogle: () => Promise<void>;
  enterDemoMode: (customProfile?: StudentProfile) => void;
  resetDemoWorkspace: () => void;
  logout: () => Promise<void>;
  saveOnboardingProfile: (
    input: Omit<StudentProfile, 'userId' | 'readinessScore' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  updateProfileFields: (fields: Partial<StudentProfile>) => Promise<void>;
  updateLastActiveSession: (session: Omit<LastActiveSession, 'updatedAt'>) => Promise<void>;
  saveWeeklyReflection: (
    entry: Omit<WeeklyReflectionEntry, 'id' | 'createdAt'>
  ) => Promise<void>;
  triggerMissedTaskRecovery: (
    mode: '10min' | 'reset_schedule' | 'reduce_hours',
    newHours?: number
  ) => Promise<void>;
  applyResumeVersion: (version: ResumeVersion) => Promise<void>;
  respondToBulletDiff: (
    versionId: string,
    diffId: string,
    decision: 'accepted' | 'rejected'
  ) => Promise<void>;
  toggleFirst7DayItem: (day: number) => Promise<void>;
  updateFirst7DaysPlan: (items: First7DayItem[]) => Promise<void>;
  saveRoadmap: (
    roadmap: Omit<RoadmapDoc, 'id' | 'userId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  toggleMilestone: (roadmapId: string, milestoneId: string) => Promise<void>;
  toggleDailyTask: (roadmapId: string, taskId: string) => Promise<void>;
  startDailyTask: (roadmapId: string, taskId: string) => Promise<void>;
  completeDailyTask: (roadmapId: string, taskId: string) => Promise<void>;
  undoDailyTask: (roadmapId: string, taskId: string) => Promise<void>;
  editDailyTask: (
    roadmapId: string,
    taskId: string,
    patch: Partial<Pick<DailyTask, 'title' | 'estimatedMinutes' | 'completionCriteria'>>
  ) => Promise<void>;
  postponeDailyTask: (roadmapId: string, taskId: string) => Promise<void>;
  dismissDailyTask: (roadmapId: string, taskId: string) => Promise<void>;
  addCustomDailyTask: (
    task: Omit<DailyTask, 'id' | 'completed' | 'status'>
  ) => Promise<void>;
  addSkill: (skill: Omit<SkillDoc, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateSkill: (
    id: string,
    patch: Partial<
      Pick<
        SkillDoc,
        | 'name'
        | 'category'
        | 'proficiency'
        | 'targetLevel'
        | 'status'
        | 'targetRoleRequired'
        | 'whyMatters'
        | 'supportingEvidence'
        | 'recommendedActivity'
        | 'relatedProjectTitle'
        | 'relatedJobRequirement'
        | 'history'
      >
    >
  ) => Promise<void>;
  recordSkillProgress: (id: string, nextProficiency: number) => Promise<void>;
  deleteSkill: (id: string) => Promise<void>;
  addCourse: (course: Omit<CourseDoc, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateCourse: (
    id: string,
    patch: Partial<Pick<CourseDoc, 'status' | 'progressPercent' | 'quizScore'>>
  ) => Promise<void>;
  addProject: (project: Omit<ProjectDoc, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateProject: (
    id: string,
    patch: Partial<
      Pick<
        ProjectDoc,
        | 'title'
        | 'description'
        | 'problemStatement'
        | 'careerPurpose'
        | 'skillsDemonstrated'
        | 'skillsGained'
        | 'expectedOutcome'
        | 'githubDocSuggestions'
        | 'difficulty'
        | 'estimatedTimeline'
        | 'techStack'
        | 'roadmapSteps'
        | 'acceptanceCriteria'
        | 'githubChecklist'
        | 'readmeChecklist'
        | 'testingChecklist'
        | 'deploymentChecklist'
        | 'portfolioDescription'
        | 'interviewTalkingPoints'
        | 'resumeBullets'
        | 'proofSignals'
        | 'proofStrengthScore'
        | 'projectReviewNotes'
        | 'githubUrl'
        | 'liveDemoUrl'
        | 'status'
      >
    >
  ) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  toggleOpportunitySaved: (id: string) => Promise<void>;
  updateOpportunityStatus: (id: string, status: NonNullable<OpportunityDoc['status']>) => Promise<void>;
  updateOpportunity: (
    id: string,
    patch: Partial<Pick<OpportunityDoc, 'status' | 'saved' | 'notes' | 'rejectReason' | 'reminderDate'>>
  ) => Promise<void>;
  addOpportunity: (opp: Omit<OpportunityDoc, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  addApplication: (app: Omit<ApplicationDoc, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateApplication: (
    id: string,
    patch: Partial<
      Pick<
        ApplicationDoc,
        | 'status'
        | 'notes'
        | 'matchScore'
        | 'reminderDate'
        | 'attachedResumeVersionId'
        | 'tailoredResume'
        | 'coverLetter'
        | 'interviewFeedbackHistory'
      >
    >
  ) => Promise<void>;
  addAchievement: (ach: Omit<AchievementDoc, 'id' | 'userId' | 'createdAt'>) => Promise<void>;
  appendConversationMessage: (msg: Omit<ConversationMessageDoc, 'id' | 'userId' | 'createdAt'>) => Promise<void>;
  clearConversations: () => Promise<void>;
}

const CareerContext = createContext<CareerContextValue | undefined>(undefined);

function uid() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function readStoredDemoWorkspace(): StoredDemoWorkspace | null {
  try {
    if (localStorage.getItem(DEMO_ACTIVE_STORAGE_KEY) !== '1') return null;
    const raw = localStorage.getItem(DEMO_WORKSPACE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredDemoWorkspace;
    if (!parsed || !parsed.profile || !Array.isArray(parsed.roadmaps)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function buildReadinessMeta(params: {
  previousScore: number;
  nextScore: number;
  reason: string;
  triggerAction: string;
  existingHistory?: ReadinessSnapshot[];
}): {
  readinessHistory: ReadinessSnapshot[];
  lastReadinessUpdate: ReadinessUpdateMeta;
} {
  const { previousScore, nextScore, reason, triggerAction, existingHistory } = params;
  const nowIso = new Date().toISOString();
  const delta = nextScore - previousScore;
  const timeLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const history = existingHistory ? [...existingHistory] : [];

  if (delta !== 0 || history.length === 0) {
    history.push({
      date: timeLabel,
      score: nextScore,
      previousScore,
      delta,
      reason,
      triggerAction,
      updatedAt: nowIso,
    });
  }

  return {
    readinessHistory: history.slice(-24),
    lastReadinessUpdate: {
      previousScore,
      currentScore: nextScore,
      delta,
      reason,
      triggerAction,
      updatedAt: nowIso,
    },
  };
}

function buildProfileWritePayload(
  currentUid: string,
  input: Omit<StudentProfile, 'userId' | 'readinessScore' | 'createdAt' | 'updatedAt'>,
  readinessScore: number,
  includeCreatedAt = true
): Record<string, unknown> {
  const todayStr = new Date().toISOString().slice(0, 10);
  const payload: Record<string, unknown> = {
    userId: currentUid,
    name: input.name.slice(0, 120),
    college: input.college.slice(0, 160),
    degree: input.degree.slice(0, 100),
    branch: input.branch.slice(0, 100),
    academicYear: input.academicYear,
    technicalSkills: input.technicalSkills.slice(0, 30),
    interests: input.interests.slice(0, 20),
    careerGoal: input.careerGoal.slice(0, 200),
    experienceLevel: input.experienceLevel,
    readinessScore,
    readinessHistory: (input.readinessHistory && input.readinessHistory.length > 0
      ? input.readinessHistory
      : [
          {
            date: todayStr,
            score: readinessScore,
            previousScore: readinessScore,
            delta: 0,
            reason: 'Initial CareerOS baseline computed',
            triggerAction: 'onboarding',
            updatedAt: new Date().toISOString(),
          },
        ]
    ).slice(-24),
    updatedAt: serverTimestamp(),
  };
  if (includeCreatedAt) payload.createdAt = serverTimestamp();
  if (input.graduationTimeline) payload.graduationTimeline = input.graduationTimeline.slice(0, 40);
  if (input.nonTechnicalSkills && input.nonTechnicalSkills.length > 0) {
    payload.nonTechnicalSkills = input.nonTechnicalSkills.slice(0, 20);
  }
  if (input.certifications && input.certifications.length > 0) {
    payload.certifications = input.certifications.slice(0, 20);
  }
  if (input.academicPerformance) payload.academicPerformance = input.academicPerformance.slice(0, 60);
  if (input.placementTimeline) payload.placementTimeline = input.placementTimeline.slice(0, 80);
  if (input.themePreference) payload.themePreference = input.themePreference;
  if (input.skillConfidence && Object.keys(input.skillConfidence).length > 0) {
    payload.skillConfidence = input.skillConfidence;
  }
  if (input.alternativeRoles && input.alternativeRoles.length > 0) {
    payload.alternativeRoles = input.alternativeRoles.slice(0, 6);
  }
  if (input.goalType) payload.goalType = input.goalType;
  if (typeof input.weeklyLearningHours === 'number') {
    payload.weeklyLearningHours = Math.min(100, Math.max(1, input.weeklyLearningHours));
  }
  if (input.preferredLocation) payload.preferredLocation = input.preferredLocation.slice(0, 120);
  if (input.learningStyle) payload.learningStyle = input.learningStyle;
  if (input.existingProjects) payload.existingProjects = input.existingProjects.slice(0, 2000);
  if (input.linkedinUrl) payload.linkedinUrl = input.linkedinUrl.slice(0, 300);
  if (input.githubUrl) payload.githubUrl = input.githubUrl.slice(0, 300);
  if (input.portfolioBio) payload.portfolioBio = input.portfolioBio.slice(0, 1500);
  if (input.resumeSummary) payload.resumeSummary = input.resumeSummary.slice(0, 6000);
  if (input.resumeVersions && input.resumeVersions.length > 0) {
    payload.resumeVersions = input.resumeVersions.slice(0, 10);
  }
  if (input.careerDiagnosis) {
    payload.careerDiagnosis = input.careerDiagnosis;
  }
  if (input.lastActiveSession) {
    payload.lastActiveSession = input.lastActiveSession;
  }
  if (input.weeklyReflections && input.weeklyReflections.length > 0) {
    payload.weeklyReflections = input.weeklyReflections.slice(0, 24);
  }
  if (input.studyStreak) {
    payload.studyStreak = input.studyStreak;
  }
  if (input.notificationPreferences) {
    payload.notificationPreferences = input.notificationPreferences;
  }
  if (input.first7DaysPlan && input.first7DaysPlan.length > 0) {
    payload.first7DaysPlan = input.first7DaysPlan.slice(0, 7);
  }
  if (input.lastReadinessUpdate) {
    payload.lastReadinessUpdate = input.lastReadinessUpdate;
  }
  if (input.taskHistory && input.taskHistory.length > 0) {
    payload.taskHistory = input.taskHistory.slice(0, 30);
  }
  return payload;
}

function readNotificationState(): { readIds: string[]; dismissedIds: string[] } {
  try {
    const raw = localStorage.getItem(NOTIFICATION_STATE_KEY);
    if (!raw) return { readIds: [], dismissedIds: [] };
    const parsed = JSON.parse(raw) as { readIds?: string[]; dismissedIds?: string[] };
    return {
      readIds: Array.isArray(parsed.readIds) ? parsed.readIds : [],
      dismissedIds: Array.isArray(parsed.dismissedIds) ? parsed.dismissedIds : [],
    };
  } catch {
    return { readIds: [], dismissedIds: [] };
  }
}

function advanceStudyStreak(existing?: StudyStreakMeta): StudyStreakMeta {
  const today = new Date().toISOString().slice(0, 10);
  if (!existing) {
    return { currentDays: 1, bestDays: 1, lastActiveDate: today };
  }
  if (existing.lastActiveDate === today) {
    return existing;
  }
  const prevMs = Date.parse(existing.lastActiveDate);
  const nowMs = Date.parse(today);
  const diffDays = Number.isFinite(prevMs) && Number.isFinite(nowMs)
    ? Math.round((nowMs - prevMs) / 86400000)
    : 1;
  const nextCurrent = diffDays === 1 ? existing.currentDays + 1 : 1;
  return {
    currentDays: nextCurrent,
    bestDays: Math.max(existing.bestDays || 1, nextCurrent),
    lastActiveDate: today,
  };
}

export function CareerProvider({ children }: { children: React.ReactNode }) {
  const initialDemo = useMemo(() => readStoredDemoWorkspace(), []);

  const [user, setUser] = useState<User | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(Boolean(initialDemo));
  const [authLoading, setAuthLoading] = useState(!initialDemo);
  const [authError, setAuthError] = useState<string | null>(null);
  const [initTimedOut, setInitTimedOut] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [initAttempt, setInitAttempt] = useState(0);

  const [apiHealth, setApiHealth] = useState<ApiHealthState>({
    checking: true,
    ok: true,
    aiConfigured: true,
  });

  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [sessionExpired, setSessionExpired] = useState(false);
  const [migrationNotice, setMigrationNotice] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<ActionBannerState | null>(null);

  const [profile, setProfile] = useState<StudentProfile | null>(initialDemo?.profile ?? null);
  const [profileChecked, setProfileChecked] = useState(Boolean(initialDemo));
  const [activeModule, setActiveModule] = useState<ModuleKey>(initialDemo?.activeModule ?? 'dashboard');
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // Ignore storage access errors
    }
    return 'dark';
  });
  const [timeBudget, setTimeBudget] = useState<TimeBudgetMode>('30m');
  const [showLanding, setShowLanding] = useState(!initialDemo);
  const [notifState, setNotifState] = useState<{ readIds: string[]; dismissedIds: string[] }>(() =>
    readNotificationState()
  );

  const [roadmaps, setRoadmaps] = useState<RoadmapDoc[]>(initialDemo?.roadmaps ?? []);
  const [skills, setSkills] = useState<SkillDoc[]>(initialDemo?.skills ?? []);
  const [courses, setCourses] = useState<CourseDoc[]>(initialDemo?.courses ?? []);
  const [projects, setProjects] = useState<ProjectDoc[]>(initialDemo?.projects ?? []);
  const [opportunities, setOpportunities] = useState<OpportunityDoc[]>(initialDemo?.opportunities ?? []);
  const [applications, setApplications] = useState<ApplicationDoc[]>(initialDemo?.applications ?? []);
  const [achievements, setAchievements] = useState<AchievementDoc[]>(initialDemo?.achievements ?? []);
  const [conversations, setConversations] = useState<ConversationMessageDoc[]>(
    initialDemo?.conversations ?? []
  );

  const unsubsRef = useRef<Array<() => void>>([]);
  const isDemoRef = useRef(Boolean(initialDemo));
  const returnTrackedRef = useRef(false);
  const inFlightTaskIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    try {
      localStorage.setItem(NOTIFICATION_STATE_KEY, JSON.stringify(notifState));
    } catch {
      // Ignore storage quota errors
    }
  }, [notifState]);

  useEffect(() => {
    isDemoRef.current = isDemoMode;
  }, [isDemoMode]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', theme === 'dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage quota errors
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  // Persist Demo Mode state automatically to localStorage across page refreshes
  useEffect(() => {
    if (!isDemoMode || !profile) return;
    try {
      const snapshot: StoredDemoWorkspace = {
        profile,
        roadmaps,
        skills,
        courses,
        projects,
        opportunities,
        applications,
        achievements,
        conversations,
        activeModule,
      };
      localStorage.setItem(DEMO_ACTIVE_STORAGE_KEY, '1');
      localStorage.setItem(DEMO_WORKSPACE_STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    isDemoMode,
    profile,
    roadmaps,
    skills,
    courses,
    projects,
    opportunities,
    applications,
    achievements,
    conversations,
    activeModule,
  ]);

  useEffect(() => {
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const recheckApiHealth = useCallback(async () => {
    setApiHealth((prev) => ({ ...prev, checking: true }));
    const health = await checkApiHealth();
    setApiHealth({
      checking: false,
      ok: health.ok,
      aiConfigured: health.aiConfigured,
      model: health.model,
      error: health.error,
    });
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const [health, fb] = await Promise.all([checkApiHealth(), checkFirebaseConnection()]);
      if (!active) return;
      setApiHealth({
        checking: false,
        ok: health.ok,
        aiConfigured: health.aiConfigured,
        model: health.model,
        error: health.error,
      });
      if (!fb.ok && fb.error) {
        setInitError((prev) => prev || fb.error || null);
      }
    })();
    return () => {
      active = false;
    };
  }, [initAttempt]);

  const clearSubscriptions = () => {
    unsubsRef.current.forEach((u) => u());
    unsubsRef.current = [];
  };

  const migratePendingDemoToAccount = async (currentUid: string, pending: PendingDemoMigration) => {
    const score = computeReadinessScore({
      profile: pending.profile,
      skills: pending.skills,
      roadmaps: pending.roadmaps,
      projects: pending.projects,
    });

    const profilePayload = buildProfileWritePayload(currentUid, pending.profile, score, true);
    await setDoc(doc(db, 'profiles', currentUid), profilePayload);

    for (const rm of pending.roadmaps.slice(0, 3)) {
      await addDoc(collection(db, 'roadmaps'), {
        userId: currentUid,
        timeframe: rm.timeframe,
        careerGoal: rm.careerGoal.slice(0, 200),
        milestones: rm.milestones.slice(0, 24),
        dailyTasks: rm.dailyTasks.slice(0, 15),
        progressPercent: rm.progressPercent,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const s of pending.skills.slice(0, 25)) {
      const payload: Record<string, unknown> = {
        userId: currentUid,
        name: s.name.slice(0, 80),
        category: s.category.slice(0, 60),
        proficiency: s.proficiency,
        status: s.status,
        targetRoleRequired: s.targetRoleRequired,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (s.whyMatters) payload.whyMatters = s.whyMatters.slice(0, 400);
      if (typeof s.targetLevel === 'number') payload.targetLevel = s.targetLevel;
      if (s.supportingEvidence) payload.supportingEvidence = s.supportingEvidence.slice(0, 400);
      if (s.recommendedActivity) payload.recommendedActivity = s.recommendedActivity.slice(0, 300);
      if (s.relatedProjectTitle) payload.relatedProjectTitle = s.relatedProjectTitle.slice(0, 160);
      if (s.relatedJobRequirement) payload.relatedJobRequirement = s.relatedJobRequirement.slice(0, 200);
      if (s.history && s.history.length > 0) payload.history = s.history.slice(-24);
      await addDoc(collection(db, 'skills'), payload);
    }

    for (const c of pending.courses.slice(0, 15)) {
      const payload: Record<string, unknown> = {
        userId: currentUid,
        title: c.title.slice(0, 160),
        provider: c.provider.slice(0, 100),
        skillTarget: c.skillTarget.slice(0, 80),
        status: c.status,
        progressPercent: c.progressPercent,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (c.duration) payload.duration = c.duration.slice(0, 40);
      if (typeof c.quizScore === 'number') payload.quizScore = c.quizScore;
      await addDoc(collection(db, 'courses'), payload);
    }

    for (const p of pending.projects.slice(0, 10)) {
      const payload: Record<string, unknown> = {
        userId: currentUid,
        title: p.title.slice(0, 140),
        description: p.description.slice(0, 1500),
        techStack: p.techStack.slice(0, 15),
        roadmapSteps: p.roadmapSteps.slice(0, 12),
        status: p.status,
        aiGenerated: p.aiGenerated,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (p.problemStatement) payload.problemStatement = p.problemStatement.slice(0, 600);
      if (p.careerPurpose) payload.careerPurpose = p.careerPurpose.slice(0, 400);
      if (p.skillsDemonstrated) payload.skillsDemonstrated = p.skillsDemonstrated.slice(0, 15);
      if (p.skillsGained) payload.skillsGained = p.skillsGained.slice(0, 15);
      if (p.expectedOutcome) payload.expectedOutcome = p.expectedOutcome.slice(0, 500);
      if (p.githubDocSuggestions) payload.githubDocSuggestions = p.githubDocSuggestions.slice(0, 10);
      if (p.difficulty) payload.difficulty = p.difficulty;
      if (p.estimatedTimeline) payload.estimatedTimeline = p.estimatedTimeline.slice(0, 80);
      if (p.acceptanceCriteria) payload.acceptanceCriteria = p.acceptanceCriteria.slice(0, 10);
      if (p.githubChecklist) payload.githubChecklist = p.githubChecklist.slice(0, 10);
      if (p.readmeChecklist) payload.readmeChecklist = p.readmeChecklist.slice(0, 10);
      if (p.testingChecklist) payload.testingChecklist = p.testingChecklist.slice(0, 10);
      if (p.deploymentChecklist) payload.deploymentChecklist = p.deploymentChecklist.slice(0, 10);
      if (p.portfolioDescription) payload.portfolioDescription = p.portfolioDescription.slice(0, 1500);
      if (p.interviewTalkingPoints) payload.interviewTalkingPoints = p.interviewTalkingPoints.slice(0, 10);
      if (p.resumeBullets) payload.resumeBullets = p.resumeBullets.slice(0, 10);
      if (p.proofSignals) payload.proofSignals = p.proofSignals;
      if (typeof p.proofStrengthScore === 'number') payload.proofStrengthScore = p.proofStrengthScore;
      if (p.projectReviewNotes) payload.projectReviewNotes = p.projectReviewNotes.slice(0, 10);
      if (p.githubUrl) payload.githubUrl = p.githubUrl.slice(0, 300);
      if (p.liveDemoUrl) payload.liveDemoUrl = p.liveDemoUrl.slice(0, 300);
      await addDoc(collection(db, 'projects'), payload);
    }

    for (const o of pending.opportunities.slice(0, 10)) {
      const payload: Record<string, unknown> = {
        userId: currentUid,
        title: o.title.slice(0, 160),
        organizer: o.organizer.slice(0, 120),
        type: o.type,
        deadline: o.deadline.slice(0, 40),
        eligibility: o.eligibility.slice(0, 200),
        tags: o.tags.slice(0, 10),
        isDemo: o.isDemo,
        saved: o.saved,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (o.workMode) payload.workMode = o.workMode;
      if (o.location) payload.location = o.location.slice(0, 120);
      if (o.difficulty) payload.difficulty = o.difficulty;
      if (o.requiredSkills) payload.requiredSkills = o.requiredSkills.slice(0, 15);
      if (o.preferredSkills) payload.preferredSkills = o.preferredSkills.slice(0, 15);
      if (o.dateDiscovered) payload.dateDiscovered = o.dateDiscovered.slice(0, 40);
      if (o.lastVerifiedDate) payload.lastVerifiedDate = o.lastVerifiedDate.slice(0, 40);
      if (o.lastUpdated) payload.lastUpdated = o.lastUpdated.slice(0, 40);
      if (o.freshnessLabel) payload.freshnessLabel = o.freshnessLabel.slice(0, 60);
      if (o.matchReason) payload.matchReason = o.matchReason.slice(0, 400);
      if (o.missingRequirements) payload.missingRequirements = o.missingRequirements.slice(0, 10);
      if (o.recommendedPrepTasks) payload.recommendedPrepTasks = o.recommendedPrepTasks.slice(0, 10);
      if (o.reminderDate) payload.reminderDate = o.reminderDate.slice(0, 40);
      if (o.notes) payload.notes = o.notes.slice(0, 1000);
      if (o.rejectReason) payload.rejectReason = o.rejectReason.slice(0, 300);
      if (o.status) payload.status = o.status;
      if (o.url) payload.url = o.url.slice(0, 300);
      await addDoc(collection(db, 'opportunities'), payload);
    }

    for (const a of pending.applications.slice(0, 15)) {
      const payload: Record<string, unknown> = {
        userId: currentUid,
        company: a.company.slice(0, 120),
        role: a.role.slice(0, 140),
        type: a.type,
        matchScore: a.matchScore,
        status: a.status,
        isDemo: a.isDemo,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (a.location) payload.location = a.location.slice(0, 100);
      if (a.workMode) payload.workMode = a.workMode;
      if (a.deadline) payload.deadline = a.deadline.slice(0, 40);
      if (a.requiredSkills) payload.requiredSkills = a.requiredSkills.slice(0, 15);
      if (a.preferredSkills) payload.preferredSkills = a.preferredSkills.slice(0, 15);
      if (a.eligibility) payload.eligibility = a.eligibility.slice(0, 200);
      if (a.sourceUrl) payload.sourceUrl = a.sourceUrl.slice(0, 300);
      if (a.dateDiscovered) payload.dateDiscovered = a.dateDiscovered.slice(0, 40);
      if (a.lastVerifiedDate) payload.lastVerifiedDate = a.lastVerifiedDate.slice(0, 40);
      if (a.matchReason) payload.matchReason = a.matchReason.slice(0, 400);
      if (a.missingRequirements) payload.missingRequirements = a.missingRequirements.slice(0, 10);
      if (a.recommendedPrepTasks) payload.recommendedPrepTasks = a.recommendedPrepTasks.slice(0, 10);
      if (a.reminderDate) payload.reminderDate = a.reminderDate.slice(0, 40);
      if (a.attachedResumeVersionId) payload.attachedResumeVersionId = a.attachedResumeVersionId.slice(0, 100);
      if (a.notes) payload.notes = a.notes.slice(0, 1000);
      if (a.tailoredResume) payload.tailoredResume = a.tailoredResume.slice(0, 5000);
      if (a.coverLetter) payload.coverLetter = a.coverLetter.slice(0, 4000);
      await addDoc(collection(db, 'applications'), payload);
    }

    for (const ach of pending.achievements.slice(0, 10)) {
      await addDoc(collection(db, 'achievements'), {
        userId: currentUid,
        title: ach.title.slice(0, 140),
        category: ach.category.slice(0, 60),
        description: ach.description.slice(0, 400),
        points: ach.points,
        createdAt: serverTimestamp(),
      });
    }

    for (const msg of pending.conversations.slice(-10)) {
      const payload: Record<string, unknown> = {
        userId: currentUid,
        sender: msg.sender,
        content: msg.content.slice(0, 8000),
        createdAt: serverTimestamp(),
      };
      if (msg.moduleContext) payload.moduleContext = msg.moduleContext.slice(0, 60);
      await addDoc(collection(db, 'conversations'), payload);
    }
  };

  useEffect(() => {
    let settled = false;
    const initTimer = setTimeout(() => {
      if (!settled && !isDemoRef.current) {
        setAuthLoading(false);
        setInitTimedOut(true);
        setInitError(
          'Initialization timed out waiting for authentication service. Check your connection, retry, or explore Interactive Demo Mode.'
        );
      }
    }, AUTH_INIT_TIMEOUT_MS);

    const unsubAuth = onAuthStateChanged(
      auth,
      async (firebaseUser) => {
        settled = true;
        clearTimeout(initTimer);
        setInitTimedOut(false);
        clearSubscriptions();
        setAuthError(null);

        if (!firebaseUser) {
          setUser(null);
          try {
            localStorage.removeItem(AUTH_SESSION_HINT_KEY);
          } catch {
            // Ignore
          }
          if (!isDemoRef.current) {
            setProfile(null);
            setRoadmaps([]);
            setSkills([]);
            setCourses([]);
            setProjects([]);
            setOpportunities([]);
            setApplications([]);
            setAchievements([]);
            setConversations([]);
          }
          setProfileChecked(true);
          setAuthLoading(false);
          return;
        }

        try {
          localStorage.setItem(AUTH_SESSION_HINT_KEY, '1');
          localStorage.removeItem(DEMO_ACTIVE_STORAGE_KEY);
          localStorage.removeItem(DEMO_WORKSPACE_STORAGE_KEY);
        } catch {
          // Ignore
        }

        setSessionExpired(false);
        setIsDemoMode(false);
        setUser(firebaseUser);
        setShowLanding(false);

        const userPath = `users/${firebaseUser.uid}`;
        try {
          const userRef = doc(db, 'users', firebaseUser.uid);
          const userSnap = await getDoc(userRef);
          const baseUserPayload: Record<string, unknown> = {
            uid: firebaseUser.uid,
            email: firebaseUser.email || 'student@careeros.app',
            displayName: (firebaseUser.displayName || 'Student').slice(0, 120),
            role: 'student',
            updatedAt: serverTimestamp(),
          };
          if (firebaseUser.photoURL) {
            baseUserPayload.photoURL = firebaseUser.photoURL.slice(0, 500);
          }
          if (!userSnap.exists()) {
            await setDoc(userRef, { ...baseUserPayload, createdAt: serverTimestamp() });
          } else {
            await updateDoc(userRef, {
              displayName: baseUserPayload.displayName,
              ...(baseUserPayload.photoURL ? { photoURL: baseUserPayload.photoURL } : {}),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          setInitError(err instanceof Error ? err.message : 'Failed to initialize user account.');
          setAuthLoading(false);
          handleFirestoreError(err, OperationType.WRITE, userPath);
        }

        const currentUid = firebaseUser.uid;

        try {
          const rawPending = localStorage.getItem(PENDING_DEMO_MIGRATION_KEY);
          if (rawPending) {
            localStorage.removeItem(PENDING_DEMO_MIGRATION_KEY);
            const existingProfileSnap = await getDoc(doc(db, 'profiles', currentUid));
            if (!existingProfileSnap.exists()) {
              const parsed = JSON.parse(rawPending) as PendingDemoMigration;
              await migratePendingDemoToAccount(currentUid, parsed);
              setMigrationNotice(
                'Your demo progress, projects, and roadmap edits have been saved to your Google account.'
              );
            } else {
              setMigrationNotice(
                'Signed in to your existing CareerOS account. Your saved profile was loaded from Firestore.'
              );
            }
          }
        } catch {
          // Non-blocking migration error fallback
        }

        const newUnsubs: Array<() => void> = [];

        newUnsubs.push(
          onSnapshot(
            doc(db, 'profiles', currentUid),
            (snap) => {
              if (snap.exists()) {
                setProfile(snap.data() as StudentProfile);
                if (!returnTrackedRef.current) {
                  returnTrackedRef.current = true;
                  trackEvent('user_returned', { mode: 'authenticated' });
                }
              } else {
                setProfile(null);
              }
              setProfileChecked(true);
              setAuthLoading(false);
            },
            (err) => {
              const msg = err instanceof Error ? err.message : '';
              if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('unauthenticated')) {
                setSessionExpired(true);
              }
              setAuthLoading(false);
              setInitError(msg || 'Failed to subscribe to profile.');
              handleFirestoreError(err, OperationType.GET, `profiles/${currentUid}`);
            }
          )
        );

        const attachList = <T,>(
          colName: string,
          setter: React.Dispatch<React.SetStateAction<T[]>>,
          ordered = false
        ) => {
          const q = ordered
            ? query(collection(db, colName), where('userId', '==', currentUid), orderBy('createdAt', 'asc'))
            : query(collection(db, colName), where('userId', '==', currentUid));
          newUnsubs.push(
            onSnapshot(
              q,
              (snap) => {
                const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T);
                setter(items);
              },
              (err) => handleFirestoreError(err, OperationType.LIST, colName)
            )
          );
        };

        attachList<RoadmapDoc>('roadmaps', setRoadmaps);
        attachList<SkillDoc>('skills', setSkills);
        attachList<CourseDoc>('courses', setCourses);
        attachList<ProjectDoc>('projects', setProjects);
        attachList<OpportunityDoc>('opportunities', setOpportunities);
        attachList<ApplicationDoc>('applications', setApplications);
        attachList<AchievementDoc>('achievements', setAchievements);
        attachList<ConversationMessageDoc>('conversations', setConversations, true);

        unsubsRef.current = newUnsubs;
      },
      (err) => {
        settled = true;
        clearTimeout(initTimer);
        setAuthLoading(false);
        setInitError(err?.message || 'Authentication listener failed.');
      }
    );

    return () => {
      clearTimeout(initTimer);
      unsubAuth();
      clearSubscriptions();
    };
  }, [initAttempt]);

  const retryInitialization = useCallback(() => {
    setAuthLoading(true);
    setInitTimedOut(false);
    setInitError(null);
    setInitAttempt((c) => c + 1);
  }, []);

  const signInWithGoogle = async () => {
    setAuthError(null);
    if (isDemoMode && profile) {
      const pending: PendingDemoMigration = {
        profile,
        roadmaps,
        skills,
        courses,
        projects,
        opportunities,
        applications,
        achievements,
        conversations,
      };
      try {
        localStorage.setItem(PENDING_DEMO_MIGRATION_KEY, JSON.stringify(pending));
      } catch {
        // Ignore storage quota errors
      }
    }
    try {
      await signInWithPopup(auth, googleProvider);
      setShowLanding(false);
    } catch (err) {
      try {
        localStorage.removeItem(PENDING_DEMO_MIGRATION_KEY);
      } catch {
        // Ignore
      }
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setAuthError(msg);
      throw err;
    }
  };

  const enterDemoMode = (customProfile?: StudentProfile) => {
    clearSubscriptions();
    const baseProfile = customProfile ?? { ...AI_ENGINEER_DEMO_PROFILE };
    const seeded = buildSeedDataForProfile(baseProfile.userId, baseProfile);
    const demoRoadmaps: RoadmapDoc[] = [{ id: 'demo-roadmap-1', ...seeded.roadmap }];
    const demoSkills: SkillDoc[] = seeded.skills.map((s, i) => ({ id: `demo-skill-${i}`, ...s }));
    const demoCourses: CourseDoc[] = seeded.courses.map((c, i) => ({ id: `demo-course-${i}`, ...c }));
    const demoProjects: ProjectDoc[] = seeded.projects.map((p, i) => ({ id: `demo-proj-${i}`, ...p }));
    const demoOpps: OpportunityDoc[] = seeded.opportunities.map((o, i) => ({ id: `demo-opp-${i}`, ...o }));
    const demoApps: ApplicationDoc[] = seeded.applications.map((a, i) => ({ id: `demo-app-${i}`, ...a }));
    const demoAchs: AchievementDoc[] = seeded.achievements.map((a, i) => ({ id: `demo-ach-${i}`, ...a }));
    const demoMsgs: ConversationMessageDoc[] = [{ id: 'demo-msg-0', ...seeded.initialMessage }];

    const computedScore = computeReadinessScore({
      profile: baseProfile,
      skills: demoSkills,
      roadmaps: demoRoadmaps,
      projects: demoProjects,
    });

    const initialHistory: ReadinessSnapshot[] =
      baseProfile.readinessHistory &&
      baseProfile.readinessHistory.length > 0 &&
      baseProfile.readinessHistory[baseProfile.readinessHistory.length - 1].score === computedScore
        ? baseProfile.readinessHistory
        : [
            {
              date: 'Baseline',
              score: computedScore,
              previousScore: computedScore,
              delta: 0,
              reason: 'Initialized CareerOS readiness baseline',
              triggerAction: 'demo_init',
              updatedAt: new Date().toISOString(),
            },
          ];

    const demoProfile: StudentProfile = {
      ...baseProfile,
      learningStyle: baseProfile.learningStyle ?? 'Hands-on Projects',
      readinessScore: computedScore,
      readinessHistory: initialHistory,
      lastReadinessUpdate:
        baseProfile.lastReadinessUpdate &&
        baseProfile.lastReadinessUpdate.currentScore === computedScore
          ? baseProfile.lastReadinessUpdate
          : {
              previousScore: initialHistory[Math.max(0, initialHistory.length - 2)]?.score ?? computedScore,
              currentScore: computedScore,
              delta:
                computedScore -
                (initialHistory[Math.max(0, initialHistory.length - 2)]?.score ?? computedScore),
              reason: initialHistory[initialHistory.length - 1]?.reason || 'Baseline profile seeded',
              triggerAction: 'demo_init',
              updatedAt: new Date().toISOString(),
            },
      careerDiagnosis: baseProfile.careerDiagnosis ?? buildDefaultCareerDiagnosis(baseProfile),
      resumeVersions:
        baseProfile.resumeVersions && baseProfile.resumeVersions.length > 0
          ? baseProfile.resumeVersions
          : buildDefaultResumeVersions(baseProfile, demoProjects),
      studyStreak: baseProfile.studyStreak ?? {
        currentDays: 4,
        bestDays: 6,
        lastActiveDate: new Date().toISOString().slice(0, 10),
      },
      notificationPreferences:
        baseProfile.notificationPreferences ?? DEFAULT_NOTIFICATION_PREFERENCES,
      weeklyReflections: baseProfile.weeklyReflections ?? [],
      taskHistory: baseProfile.taskHistory ?? [],
      first7DaysPlan:
        baseProfile.first7DaysPlan && baseProfile.first7DaysPlan.length > 0
          ? baseProfile.first7DaysPlan
          : buildDefaultFirst7Days(baseProfile),
    };

    setIsDemoMode(true);
    setUser(null);
    setProfile(demoProfile);
    setProfileChecked(true);
    setAuthLoading(false);
    setInitTimedOut(false);
    setInitError(null);
    setShowLanding(false);
    setActiveModule('dashboard');
    setActionBanner(null);
    setRoadmaps(demoRoadmaps);
    setSkills(demoSkills);
    setCourses(demoCourses);
    setProjects(demoProjects);
    setOpportunities(demoOpps);
    setApplications(demoApps);
    setAchievements(demoAchs);
    setConversations(demoMsgs);
  };

  const resetDemoWorkspace = () => {
    try {
      localStorage.removeItem(DEMO_WORKSPACE_STORAGE_KEY);
    } catch {
      // Ignore
    }
    enterDemoMode();
    setActionBanner({
      id: uid(),
      message: 'Demo workspace reset to initial sample state.',
      variant: 'info',
    });
  };

  const logout = async () => {
    clearSubscriptions();
    try {
      localStorage.removeItem(PENDING_DEMO_MIGRATION_KEY);
      localStorage.removeItem(DEMO_ACTIVE_STORAGE_KEY);
      localStorage.removeItem(DEMO_WORKSPACE_STORAGE_KEY);
      localStorage.removeItem(AUTH_SESSION_HINT_KEY);
    } catch {
      // Ignore
    }
    if (auth.currentUser) {
      await signOut(auth);
    }
    setIsDemoMode(false);
    setUser(null);
    setProfile(null);
    setRoadmaps([]);
    setSkills([]);
    setCourses([]);
    setProjects([]);
    setOpportunities([]);
    setApplications([]);
    setAchievements([]);
    setConversations([]);
    setActiveModule('dashboard');
    setShowLanding(true);
    setMigrationNotice(null);
    setActionBanner(null);
  };

  const applyReadinessAndProfileUpdate = async (params: {
    nextProfile: StudentProfile;
    nextSkills?: SkillDoc[];
    nextRoadmaps?: RoadmapDoc[];
    nextProjects?: ProjectDoc[];
    reason: string;
    triggerAction: string;
    extraPatch?: Record<string, unknown>;
  }): Promise<number> => {
    const {
      nextProfile,
      nextSkills = skills,
      nextRoadmaps = roadmaps,
      nextProjects = projects,
      reason,
      triggerAction,
      extraPatch = {},
    } = params;

    const prevScore = nextProfile.readinessScore;
    const nextScore = computeReadinessScore({
      profile: nextProfile,
      skills: nextSkills,
      roadmaps: nextRoadmaps,
      projects: nextProjects,
    });
    const delta = nextScore - prevScore;

    const meta = buildReadinessMeta({
      previousScore: prevScore,
      nextScore,
      reason,
      triggerAction,
      existingHistory: nextProfile.readinessHistory,
    });

    const updatedProfile: StudentProfile = {
      ...nextProfile,
      readinessScore: nextScore,
      readinessHistory: meta.readinessHistory,
      lastReadinessUpdate: meta.lastReadinessUpdate,
    };

    if (isDemoMode || !user) {
      setProfile(updatedProfile);
      return delta;
    }

    try {
      await updateDoc(doc(db, 'profiles', user.uid), {
        ...extraPatch,
        readinessScore: nextScore,
        readinessHistory: meta.readinessHistory,
        lastReadinessUpdate: meta.lastReadinessUpdate,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `profiles/${user.uid}`);
    }
    return delta;
  };

  const saveOnboardingProfile = async (
    input: Omit<StudentProfile, 'userId' | 'readinessScore' | 'createdAt' | 'updatedAt'>
  ) => {
    const initialPlan =
      input.first7DaysPlan && input.first7DaysPlan.length > 0
        ? input.first7DaysPlan
        : buildDefaultFirst7Days({
            ...input,
            userId: user?.uid || 'demo-student',
            readinessScore: 50,
          });

    if (isDemoMode || !user) {
      const demoProf: StudentProfile = {
        ...input,
        userId: 'demo-student',
        readinessScore: 50,
        first7DaysPlan: initialPlan,
      };
      trackEvent('onboarding_completed', { goal: input.careerGoal, mode: 'demo' });
      enterDemoMode(demoProf);
      return;
    }

    const currentUid = user.uid;
    const seeded = buildSeedDataForProfile(currentUid, {
      ...input,
      userId: currentUid,
      readinessScore: 50,
    });
    const initialScore = computeReadinessScore({
      profile: { ...input, userId: currentUid, readinessScore: 50 },
      skills: seeded.skills.map((s, i) => ({ id: `seed-${i}`, ...s })),
      roadmaps: [{ id: 'seed-rm', ...seeded.roadmap }],
      projects: seeded.projects.map((p, i) => ({ id: `seed-p-${i}`, ...p })),
    });
    const hydratedBase: StudentProfile = {
      ...input,
      userId: currentUid,
      readinessScore: initialScore,
    };

    const profilePayload = buildProfileWritePayload(
      currentUid,
      {
        ...input,
        learningStyle: input.learningStyle ?? 'Hands-on Projects',
        careerDiagnosis: input.careerDiagnosis ?? buildDefaultCareerDiagnosis(hydratedBase),
        resumeVersions:
          input.resumeVersions && input.resumeVersions.length > 0
            ? input.resumeVersions
            : buildDefaultResumeVersions(
                hydratedBase,
                seeded.projects.map((p, i) => ({ id: `seed-p-${i}`, ...p }))
              ),
        notificationPreferences:
          input.notificationPreferences ?? DEFAULT_NOTIFICATION_PREFERENCES,
        studyStreak: input.studyStreak ?? {
          currentDays: 1,
          bestDays: 1,
          lastActiveDate: new Date().toISOString().slice(0, 10),
        },
        first7DaysPlan: initialPlan,
        lastReadinessUpdate: {
          previousScore: initialScore,
          currentScore: initialScore,
          delta: 0,
          reason: `Initialized plan for ${input.careerGoal}`,
          triggerAction: 'onboarding',
          updatedAt: new Date().toISOString(),
        },
        taskHistory: [],
      },
      initialScore,
      true
    );

    try {
      await setDoc(doc(db, 'profiles', currentUid), profilePayload);
      trackEvent('onboarding_completed', { goal: input.careerGoal, mode: 'authenticated' });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `profiles/${currentUid}`);
    }

    if (roadmaps.length === 0) {
      try {
        await addDoc(collection(db, 'roadmaps'), {
          ...seeded.roadmap,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        for (const s of seeded.skills) {
          await addDoc(collection(db, 'skills'), {
            ...s,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        for (const c of seeded.courses) {
          await addDoc(collection(db, 'courses'), {
            ...c,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        for (const p of seeded.projects) {
          await addDoc(collection(db, 'projects'), {
            ...p,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        for (const o of seeded.opportunities) {
          await addDoc(collection(db, 'opportunities'), {
            ...o,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        for (const a of seeded.applications) {
          await addDoc(collection(db, 'applications'), {
            ...a,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        for (const ach of seeded.achievements) {
          await addDoc(collection(db, 'achievements'), { ...ach, createdAt: serverTimestamp() });
        }
        await addDoc(collection(db, 'conversations'), {
          ...seeded.initialMessage,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'seedWorkspace');
      }
    }
  };

  const updateProfileFields = async (fields: Partial<StudentProfile>) => {
    if (!profile) return;
    const merged: StudentProfile = { ...profile, ...fields };

    const identityKeys: Array<keyof StudentProfile> = [
      'linkedinUrl',
      'githubUrl',
      'portfolioBio',
      'resumeSummary',
      'resumeVersions',
    ];
    const isIdentityOnly = Object.keys(fields).every((k) =>
      identityKeys.includes(k as keyof StudentProfile)
    );

    const metaOnlyKeys: Array<keyof StudentProfile> = [
      'careerDiagnosis',
      'weeklyReflections',
      'notificationPreferences',
      'studyStreak',
      'resumeVersions',
      'themePreference',
    ];
    const isMetaOnly =
      !isIdentityOnly &&
      Object.keys(fields).every((k) => metaOnlyKeys.includes(k as keyof StudentProfile));

    if (isMetaOnly) {
      if (isDemoMode || !user) {
        setProfile(merged);
        return;
      }
      const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
      for (const k of metaOnlyKeys) {
        if (fields[k] !== undefined) patch[k] = fields[k];
      }
      try {
        await updateDoc(doc(db, 'profiles', user.uid), patch);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `profiles/${user.uid}`);
      }
      return;
    }

    const extraPatch: Record<string, unknown> = {};
    if (isIdentityOnly) {
      for (const k of identityKeys) {
        if (fields[k] !== undefined) extraPatch[k] = fields[k];
      }
    } else {
      const generalKeys: Array<keyof StudentProfile> = [
        'name',
        'college',
        'degree',
        'branch',
        'academicYear',
        'graduationTimeline',
        'technicalSkills',
        'nonTechnicalSkills',
        'certifications',
        'academicPerformance',
        'placementTimeline',
        'themePreference',
        'skillConfidence',
        'interests',
        'careerGoal',
        'alternativeRoles',
        'goalType',
        'weeklyLearningHours',
        'preferredLocation',
        'learningStyle',
        'existingProjects',
        'experienceLevel',
        'careerDiagnosis',
        'notificationPreferences',
      ];
      for (const k of generalKeys) {
        if (fields[k] !== undefined) extraPatch[k] = fields[k];
      }
    }

    const goalChanged =
      Boolean(fields.careerGoal) &&
      fields.careerGoal!.trim().toLowerCase() !== profile.careerGoal.trim().toLowerCase();

    await applyReadinessAndProfileUpdate({
      nextProfile: merged,
      reason: isIdentityOnly
        ? 'Updated resume, GitHub, LinkedIn, or portfolio bio'
        : `Updated profile details (${fields.careerGoal ? `goal: ${fields.careerGoal}` : 'settings'})`,
      triggerAction: isIdentityOnly ? 'identity_updated' : 'profile_updated',
      extraPatch,
    });

    if (goalChanged && fields.careerGoal) {
      setActionBanner({
        id: uid(),
        message: `Target career goal changed to "${fields.careerGoal}". Visit Career Roadmap to re-align your milestones to your updated goal.`,
        variant: 'info',
      });
    }
  };

  const updateLastActiveSession = async (session: Omit<LastActiveSession, 'updatedAt'>) => {
    if (!profile) return;
    const nextSession: LastActiveSession = {
      ...session,
      updatedAt: new Date().toISOString(),
    };
    if (isDemoMode || !user) {
      setProfile((prev) => (prev ? { ...prev, lastActiveSession: nextSession } : prev));
      return;
    }
    try {
      await updateDoc(doc(db, 'profiles', user.uid), {
        lastActiveSession: nextSession,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Non-blocking session tracking
    }
  };

  const saveWeeklyReflection = async (
    entry: Omit<WeeklyReflectionEntry, 'id' | 'createdAt'>
  ) => {
    if (!profile) return;
    const nextEntry: WeeklyReflectionEntry = {
      id: `refl-${uid()}`,
      ...entry,
      createdAt: new Date().toISOString(),
    };
    const nextReflections = [nextEntry, ...(profile.weeklyReflections ?? [])].slice(0, 24);
    await updateProfileFields({ weeklyReflections: nextReflections });
    setActionBanner({
      id: uid(),
      message: 'Weekly reflection saved. Next week focus updated.',
      variant: 'success',
    });
  };

  const triggerMissedTaskRecovery = async (
    mode: '10min' | 'reset_schedule' | 'reduce_hours',
    newHours?: number
  ) => {
    if (!profile) return;
    const activeRm = roadmaps[0];
    if (mode === '10min' && activeRm) {
      const quickTask: DailyTask = {
        id: `recovery-${uid()}`,
        title: `10-min restart: review 1 key concept for ${profile.careerGoal}`,
        moduleTag: 'Learn & Upskill',
        targetModule: 'learn',
        estimatedMinutes: 10,
        reason: 'Low-friction restart task designed to rebuild momentum gently.',
        expectedOutcome: 'Restores study streak without overwhelm.',
        completionCriteria: 'Review 1 gap skill or answer 2 quick quiz questions.',
        dataUsed: ['Missed-task recovery mode'],
        status: 'pending',
        completed: false,
      };
      const updatedTasks = [quickTask, ...activeRm.dailyTasks].slice(0, 15);
      if (isDemoMode || !user) {
        setRoadmaps((prev) =>
          prev.map((r) => (r.id === activeRm.id ? { ...r, dailyTasks: updatedTasks } : r))
        );
      } else {
        await updateDoc(doc(db, 'roadmaps', activeRm.id), {
          dailyTasks: updatedTasks,
          updatedAt: serverTimestamp(),
        });
      }
      setActionBanner({
        id: uid(),
        message: 'Added a 10-minute gentle restart task to the top of your queue.',
        variant: 'info',
      });
      return;
    }

    if (mode === 'reset_schedule' && activeRm) {
      const resetTasks = activeRm.dailyTasks.map((t) =>
        t.status === 'postponed' ? { ...t, status: 'pending' as const } : t
      );
      if (isDemoMode || !user) {
        setRoadmaps((prev) =>
          prev.map((r) => (r.id === activeRm.id ? { ...r, dailyTasks: resetTasks } : r))
        );
      } else {
        await updateDoc(doc(db, 'roadmaps', activeRm.id), {
          dailyTasks: resetTasks,
          updatedAt: serverTimestamp(),
        });
      }
      setActionBanner({
        id: uid(),
        message: 'Queue refreshed calmly — postponed tasks are back in order.',
        variant: 'info',
      });
      return;
    }

    if (mode === 'reduce_hours') {
      const nextHours = Math.min(
        40,
        Math.max(3, newHours ?? Math.max(4, (profile.weeklyLearningHours ?? 10) - 3))
      );
      await updateProfileFields({ weeklyLearningHours: nextHours });
      setActionBanner({
        id: uid(),
        message: `Adjusted target pace to ${nextHours} hrs/week to fit your current schedule.`,
        variant: 'success',
      });
    }
  };

  const applyResumeVersion = async (version: ResumeVersion) => {
    if (!profile) return;
    const existing = profile.resumeVersions ?? [];
    const exists = existing.some((v) => v.id === version.id);
    const nextVersions = (
      exists
        ? existing.map((v) => (v.id === version.id ? version : v))
        : [version, ...existing]
    ).slice(0, 10);
    await updateProfileFields({ resumeVersions: nextVersions });
  };

  const respondToBulletDiff = async (
    versionId: string,
    diffId: string,
    decision: 'accepted' | 'rejected'
  ) => {
    if (!profile) return;
    const existing = profile.resumeVersions ?? [];
    const nextVersions = existing.map((v) => {
      if (v.id !== versionId) return v;
      const targetDiff = v.bulletDiffs.find((d) => d.id === diffId);
      const nextDiffs = v.bulletDiffs.map((d) =>
        d.id === diffId ? { ...d, status: decision } : d
      );
      let nextTailored = v.tailoredResume;
      if (decision === 'accepted' && targetDiff) {
        if (nextTailored.includes(targetDiff.originalText)) {
          nextTailored = nextTailored.replace(targetDiff.originalText, targetDiff.suggestedText);
        } else if (!nextTailored.includes(targetDiff.suggestedText)) {
          nextTailored = `${nextTailored.trim()}\n• ${targetDiff.suggestedText}`.trim();
        }
      }
      return {
        ...v,
        tailoredResume: nextTailored,
        bulletDiffs: nextDiffs,
        updatedAt: new Date().toISOString(),
      };
    });
    await updateProfileFields({ resumeVersions: nextVersions });
    setActionBanner({
      id: uid(),
      message:
        decision === 'accepted'
          ? 'Accepted suggested bullet into this role track.'
          : 'Rejected suggestion; original bullet preserved.',
      variant: 'info',
    });
  };

  const applyLinkedSkillOrProofBoost = async (params: {
    targetModule?: ModuleKey;
    requiredSkill?: string;
    direction: 'boost' | 'revert';
  }): Promise<{ nextSkills: SkillDoc[]; nextProjects: ProjectDoc[] }> => {
    const { targetModule, requiredSkill, direction } = params;
    let nextSkills = [...skills];
    let nextProjects = [...projects];
    const todayShort = new Date().toISOString().slice(5, 10);

    // 1. Boost or revert matching skill on Learn tasks or tasks with requiredSkill
    if (requiredSkill || targetModule === 'learn') {
      const matchIdx = nextSkills.findIndex((s) =>
        requiredSkill
          ? s.name.toLowerCase() === requiredSkill.toLowerCase() ||
            s.name.toLowerCase().includes(requiredSkill.toLowerCase())
          : s.status !== 'Acquired'
      );
      if (matchIdx >= 0) {
        const sk = nextSkills[matchIdx];
        const deltaProf = direction === 'boost' ? 15 : -15;
        const clamped = Math.min(100, Math.max(0, sk.proficiency + deltaProf));
        const status: SkillDoc['status'] =
          clamped >= 70 ? 'Acquired' : clamped >= 35 ? 'In Progress' : 'Missing';
        const history = [...(sk.history ?? []), { date: todayShort, proficiency: clamped }].slice(-24);
        const updatedSkill: SkillDoc = { ...sk, proficiency: clamped, status, history };
        nextSkills = nextSkills.map((item, idx) => (idx === matchIdx ? updatedSkill : item));

        if (isDemoMode || !user) {
          setSkills(nextSkills);
        } else {
          await updateDoc(doc(db, 'skills', sk.id), {
            proficiency: clamped,
            status,
            history,
            updatedAt: serverTimestamp(),
          });
        }
      }
    }

    // 2. Check off or revert a GitHub checklist item on Build tasks
    if (targetModule === 'build' && nextProjects[0]?.githubChecklist?.length) {
      const proj = nextProjects[0];
      const checklist = proj.githubChecklist || [];
      const targetIdx =
        direction === 'boost'
          ? checklist.findIndex((c) => !c.done)
          : [...checklist].reverse().findIndex((c) => c.done);
      const actualIdx =
        direction === 'boost'
          ? targetIdx
          : targetIdx >= 0
            ? checklist.length - 1 - targetIdx
            : -1;

      if (actualIdx >= 0) {
        const nextChecklist = checklist.map((c, idx) =>
          idx === actualIdx ? { ...c, done: direction === 'boost' } : c
        );
        const updatedProj: ProjectDoc = { ...proj, githubChecklist: nextChecklist };
        nextProjects = nextProjects.map((p, idx) => (idx === 0 ? updatedProj : p));

        if (isDemoMode || !user) {
          setProjects(nextProjects);
        } else {
          await updateDoc(doc(db, 'projects', proj.id), {
            githubChecklist: nextChecklist,
            updatedAt: serverTimestamp(),
          });
        }
      }
    }

    return { nextSkills, nextProjects };
  };

  const completeDailyTask = async (roadmapId: string, taskId: string) => {
    const lockKey = `task-${taskId}`;
    if (inFlightTaskIdsRef.current.has(lockKey)) return;
    const rm = roadmaps.find((r) => r.id === roadmapId);
    const target = rm?.dailyTasks.find((t) => t.id === taskId);
    if (!rm || !target || target.completed) return;

    inFlightTaskIdsRef.current.add(lockKey);
    try {
      const nowIso = new Date().toISOString();
      trackEvent('first_task_completed', { taskId });

      // Find matching First 7 Days item to synchronize
      const existingPlan = profile?.first7DaysPlan || [];
      let linkedDayNumber = target.first7DayNumber;
      if (
        linkedDayNumber === undefined &&
        target.targetModule &&
        existingPlan.some((d) => !d.completed && d.targetModule === target.targetModule)
      ) {
        linkedDayNumber = existingPlan.find(
          (d) => !d.completed && d.targetModule === target.targetModule
        )?.day;
      }

      const updatedTasks: DailyTask[] = rm.dailyTasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              completed: true,
              status: 'completed',
              completedAt: nowIso,
              ...(linkedDayNumber !== undefined ? { first7DayNumber: linkedDayNumber } : {}),
            }
          : t
      );

      const nextRoadmaps = roadmaps.map((r) =>
        r.id === roadmapId ? { ...r, dailyTasks: updatedTasks } : r
      );

      if (isDemoMode || !user) {
        setRoadmaps(nextRoadmaps);
      } else {
        try {
          await updateDoc(doc(db, 'roadmaps', roadmapId), {
            dailyTasks: updatedTasks.slice(0, 15),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `roadmaps/${roadmapId}`);
        }
      }

      const { nextSkills, nextProjects } = await applyLinkedSkillOrProofBoost({
        targetModule: target.targetModule,
        requiredSkill: target.requiredSkill,
        direction: 'boost',
      });

      const updatedFirst7Days =
        linkedDayNumber !== undefined
          ? existingPlan.map((d) =>
              d.day === linkedDayNumber && !d.completed
                ? { ...d, completed: true, completedAt: nowIso }
                : d
            )
          : existingPlan;

      if (profile) {
        const provisionalScore = computeReadinessScore({
          profile,
          skills: nextSkills,
          roadmaps: nextRoadmaps,
          projects: nextProjects,
        });
        const delta = provisionalScore - profile.readinessScore;

        const historyEntry: TaskHistoryEntry = {
          id: `th-${uid()}`,
          taskId,
          title: target.title,
          action: 'completed',
          source: 'daily_task',
          moduleTag: target.moduleTag,
          timestamp: nowIso,
          readinessDelta: delta,
          ...(linkedDayNumber !== undefined
            ? { note: `Synced Day ${linkedDayNumber} in First 7 Days plan` }
            : {}),
        };
        const nextTaskHistory = [historyEntry, ...(profile.taskHistory ?? [])].slice(0, 30);
        const nextStreak = advanceStudyStreak(profile.studyStreak);

        await applyReadinessAndProfileUpdate({
          nextProfile: {
            ...profile,
            first7DaysPlan: updatedFirst7Days,
            taskHistory: nextTaskHistory,
            studyStreak: nextStreak,
          },
          nextSkills,
          nextRoadmaps,
          nextProjects,
          reason: `Completed task: "${target.title}"`,
          triggerAction: 'task_completed',
          extraPatch: {
            first7DaysPlan: updatedFirst7Days.slice(0, 7),
            taskHistory: nextTaskHistory,
            studyStreak: nextStreak,
          },
        });
      }

      setActionBanner({
        id: uid(),
        message: 'Task completed. Your career progress has been updated.',
        variant: 'success',
        undoAction: {
          label: 'Undo',
          roadmapId,
          taskId,
          dayNumber: linkedDayNumber,
        },
      });
    } finally {
      inFlightTaskIdsRef.current.delete(lockKey);
    }
  };

  const undoDailyTask = async (roadmapId: string, taskId: string) => {
    const lockKey = `task-${taskId}`;
    if (inFlightTaskIdsRef.current.has(lockKey)) return;
    const rm = roadmaps.find((r) => r.id === roadmapId);
    const target = rm?.dailyTasks.find((t) => t.id === taskId);
    if (!rm || !target || !target.completed) return;

    inFlightTaskIdsRef.current.add(lockKey);
    try {
      const nowIso = new Date().toISOString();
      const updatedTasks: DailyTask[] = rm.dailyTasks.map((t) => {
        if (t.id !== taskId) return t;
        const copy = { ...t, completed: false, status: 'pending' as const };
        delete copy.completedAt;
        return copy;
      });
      const nextRoadmaps = roadmaps.map((r) =>
        r.id === roadmapId ? { ...r, dailyTasks: updatedTasks } : r
      );

      if (isDemoMode || !user) {
        setRoadmaps(nextRoadmaps);
      } else {
        try {
          await updateDoc(doc(db, 'roadmaps', roadmapId), {
            dailyTasks: updatedTasks.slice(0, 15),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `roadmaps/${roadmapId}`);
        }
      }

      const { nextSkills, nextProjects } = await applyLinkedSkillOrProofBoost({
        targetModule: target.targetModule,
        requiredSkill: target.requiredSkill,
        direction: 'revert',
      });

      const existingPlan = profile?.first7DaysPlan || [];
      const updatedFirst7Days =
        target.first7DayNumber !== undefined
          ? existingPlan.map((d) => {
              if (d.day !== target.first7DayNumber) return d;
              const copy = { ...d, completed: false };
              delete copy.completedAt;
              return copy;
            })
          : existingPlan;

      if (profile) {
        const provisionalScore = computeReadinessScore({
          profile,
          skills: nextSkills,
          roadmaps: nextRoadmaps,
          projects: nextProjects,
        });
        const delta = provisionalScore - profile.readinessScore;

        const historyEntry: TaskHistoryEntry = {
          id: `th-${uid()}`,
          taskId,
          title: target.title,
          action: 'undone',
          source: 'daily_task',
          moduleTag: target.moduleTag,
          timestamp: nowIso,
          readinessDelta: delta,
        };
        const nextTaskHistory = [historyEntry, ...(profile.taskHistory ?? [])].slice(0, 30);

        await applyReadinessAndProfileUpdate({
          nextProfile: {
            ...profile,
            first7DaysPlan: updatedFirst7Days,
            taskHistory: nextTaskHistory,
          },
          nextSkills,
          nextRoadmaps,
          nextProjects,
          reason: `Undid completion of "${target.title}"`,
          triggerAction: 'task_undone',
          extraPatch: {
            first7DaysPlan: updatedFirst7Days.slice(0, 7),
            taskHistory: nextTaskHistory,
          },
        });
      }

      setActionBanner({
        id: uid(),
        message: 'Task completion undone. Progress has been reverted.',
        variant: 'info',
      });
    } finally {
      inFlightTaskIdsRef.current.delete(lockKey);
    }
  };

  const toggleFirst7DayItem = async (day: number) => {
    const lockKey = `f7d-${day}`;
    if (inFlightTaskIdsRef.current.has(lockKey)) return;
    if (!profile?.first7DaysPlan) return;
    const item = profile.first7DaysPlan.find((d) => d.day === day);
    if (!item) return;

    inFlightTaskIdsRef.current.add(lockKey);
    try {
      const nowIso = new Date().toISOString();
      const becomingComplete = !item.completed;

      const updatedFirst7Days = profile.first7DaysPlan.map((d) => {
        if (d.day !== day) return d;
        if (becomingComplete) return { ...d, completed: true, completedAt: nowIso };
        const copy = { ...d, completed: false };
        delete copy.completedAt;
        return copy;
      });

      // Synchronize matching roadmap daily task if linked
      let nextRoadmaps = roadmaps;
      const activeRm = roadmaps[0];
      if (activeRm) {
        const matchedTask = activeRm.dailyTasks.find((t) =>
          becomingComplete
            ? !t.completed &&
              (t.first7DayNumber === day ||
                (t.first7DayNumber === undefined && t.targetModule === item.targetModule))
            : t.completed && t.first7DayNumber === day
        );

        if (matchedTask) {
          const updatedTasks: DailyTask[] = activeRm.dailyTasks.map((t) => {
            if (t.id !== matchedTask.id) return t;
            if (becomingComplete) {
              return {
                ...t,
                completed: true,
                status: 'completed',
                completedAt: nowIso,
                first7DayNumber: day,
              };
            }
            const copy = { ...t, completed: false, status: 'pending' as const };
            delete copy.completedAt;
            return copy;
          });
          nextRoadmaps = roadmaps.map((r) =>
            r.id === activeRm.id ? { ...r, dailyTasks: updatedTasks } : r
          );
          if (isDemoMode || !user) {
            setRoadmaps(nextRoadmaps);
          } else {
            await updateDoc(doc(db, 'roadmaps', activeRm.id), {
              dailyTasks: updatedTasks.slice(0, 15),
              updatedAt: serverTimestamp(),
            });
          }
        }
      }

      const { nextSkills, nextProjects } = await applyLinkedSkillOrProofBoost({
        targetModule: item.targetModule,
        direction: becomingComplete ? 'boost' : 'revert',
      });

      const provisionalScore = computeReadinessScore({
        profile,
        skills: nextSkills,
        roadmaps: nextRoadmaps,
        projects: nextProjects,
      });
      const delta = provisionalScore - profile.readinessScore;

      const historyEntry: TaskHistoryEntry = {
        id: `th-${uid()}`,
        taskId: `day-${day}`,
        title: `Day ${day}: ${item.title}`,
        action: becomingComplete ? 'completed' : 'undone',
        source: 'first_7_days',
        moduleTag: item.targetModule,
        timestamp: nowIso,
        readinessDelta: delta,
      };
      const nextTaskHistory = [historyEntry, ...(profile.taskHistory ?? [])].slice(0, 30);

      await applyReadinessAndProfileUpdate({
        nextProfile: {
          ...profile,
          first7DaysPlan: updatedFirst7Days,
          taskHistory: nextTaskHistory,
        },
        nextSkills,
        nextRoadmaps,
        nextProjects,
        reason: becomingComplete
          ? `Completed Day ${day} launch action: "${item.title}"`
          : `Unmarked Day ${day} launch action: "${item.title}"`,
        triggerAction: becomingComplete ? 'first7_completed' : 'first7_undone',
        extraPatch: {
          first7DaysPlan: updatedFirst7Days.slice(0, 7),
          taskHistory: nextTaskHistory,
        },
      });

      setActionBanner({
        id: uid(),
        message: becomingComplete
          ? 'Task completed. Your career progress has been updated.'
          : `Day ${day} launch item marked incomplete.`,
        variant: becomingComplete ? 'success' : 'info',
        ...(becomingComplete ? { undoAction: { label: 'Undo', dayNumber: day } } : {}),
      });
    } finally {
      inFlightTaskIdsRef.current.delete(lockKey);
    }
  };

  const updateFirst7DaysPlan = async (items: First7DayItem[]) => {
    if (!profile) return;
    const sliced = items.slice(0, 7);
    if (isDemoMode || !user) {
      setProfile({ ...profile, first7DaysPlan: sliced });
      return;
    }
    try {
      await updateDoc(doc(db, 'profiles', user.uid), {
        first7DaysPlan: sliced,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `profiles/${user.uid}`);
    }
  };

  const saveRoadmap = async (
    roadmap: Omit<RoadmapDoc, 'id' | 'userId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    const done = roadmap.milestones.filter((m) => m.completed).length;
    const pct = roadmap.milestones.length > 0 ? Math.round((done / roadmap.milestones.length) * 100) : 0;

    if (isDemoMode || !user) {
      const next: RoadmapDoc = {
        id: existingId || `demo-rm-${uid()}`,
        userId: 'demo-student',
        ...roadmap,
        progressPercent: pct,
      };
      const nextRoadmaps = existingId
        ? roadmaps.map((r) => (r.id === existingId ? next : r))
        : [next, ...roadmaps];
      setRoadmaps(nextRoadmaps);
      if (profile) {
        await applyReadinessAndProfileUpdate({
          nextProfile: profile,
          nextRoadmaps,
          reason: `Updated ${roadmap.timeframe} roadmap plan`,
          triggerAction: 'roadmap_saved',
        });
      }
      return;
    }

    try {
      let nextRoadmaps = roadmaps;
      if (existingId) {
        await updateDoc(doc(db, 'roadmaps', existingId), {
          timeframe: roadmap.timeframe,
          careerGoal: roadmap.careerGoal.slice(0, 200),
          milestones: roadmap.milestones.slice(0, 24),
          dailyTasks: roadmap.dailyTasks.slice(0, 15),
          progressPercent: pct,
          updatedAt: serverTimestamp(),
        });
        nextRoadmaps = roadmaps.map((r) =>
          r.id === existingId ? { ...r, ...roadmap, progressPercent: pct } : r
        );
      } else {
        const ref = await addDoc(collection(db, 'roadmaps'), {
          userId: user.uid,
          timeframe: roadmap.timeframe,
          careerGoal: roadmap.careerGoal.slice(0, 200),
          milestones: roadmap.milestones.slice(0, 24),
          dailyTasks: roadmap.dailyTasks.slice(0, 15),
          progressPercent: pct,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        nextRoadmaps = [
          { id: ref.id, userId: user.uid, ...roadmap, progressPercent: pct },
          ...roadmaps,
        ];
      }
      if (profile) {
        await applyReadinessAndProfileUpdate({
          nextProfile: profile,
          nextRoadmaps,
          reason: `Updated ${roadmap.timeframe} roadmap plan`,
          triggerAction: 'roadmap_saved',
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'roadmaps');
    }
  };

  const toggleMilestone = async (roadmapId: string, milestoneId: string) => {
    const rm = roadmaps.find((r) => r.id === roadmapId);
    if (!rm) return;
    let newlyCompleted = false;
    let milestoneTitle = '';
    const updatedMilestones = rm.milestones.map((m) => {
      if (m.id !== milestoneId) return m;
      newlyCompleted = !m.completed;
      milestoneTitle = m.title;
      return { ...m, completed: !m.completed };
    });
    if (newlyCompleted) {
      trackEvent('roadmap_milestone_completed', { milestoneId });
    }
    const done = updatedMilestones.filter((m) => m.completed).length;
    const progressPercent =
      updatedMilestones.length > 0 ? Math.round((done / updatedMilestones.length) * 100) : 0;

    const nextRms = roadmaps.map((r) =>
      r.id === roadmapId ? { ...r, milestones: updatedMilestones, progressPercent } : r
    );

    if (isDemoMode || !user) {
      setRoadmaps(nextRms);
      if (profile) {
        await applyReadinessAndProfileUpdate({
          nextProfile: profile,
          nextRoadmaps: nextRms,
          reason: newlyCompleted
            ? `Completed milestone: "${milestoneTitle}"`
            : `Reopened milestone: "${milestoneTitle}"`,
          triggerAction: 'milestone_toggled',
        });
      }
      return;
    }

    try {
      await updateDoc(doc(db, 'roadmaps', roadmapId), {
        milestones: updatedMilestones,
        progressPercent,
        updatedAt: serverTimestamp(),
      });
      if (profile) {
        await applyReadinessAndProfileUpdate({
          nextProfile: profile,
          nextRoadmaps: nextRms,
          reason: newlyCompleted
            ? `Completed milestone: "${milestoneTitle}"`
            : `Reopened milestone: "${milestoneTitle}"`,
          triggerAction: 'milestone_toggled',
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `roadmaps/${roadmapId}`);
    }
  };

  const mutateDailyTasks = async (roadmapId: string, updater: (tasks: DailyTask[]) => DailyTask[]) => {
    const rm = roadmaps.find((r) => r.id === roadmapId);
    if (!rm) return;
    const updatedTasks = updater(rm.dailyTasks).slice(0, 15);
    if (isDemoMode || !user) {
      setRoadmaps((prev) =>
        prev.map((r) => (r.id === roadmapId ? { ...r, dailyTasks: updatedTasks } : r))
      );
      return;
    }
    try {
      await updateDoc(doc(db, 'roadmaps', roadmapId), {
        dailyTasks: updatedTasks,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `roadmaps/${roadmapId}`);
    }
  };

  const toggleDailyTask = async (roadmapId: string, taskId: string) => {
    const rm = roadmaps.find((r) => r.id === roadmapId);
    const task = rm?.dailyTasks.find((t) => t.id === taskId);
    if (!task) return;
    if (task.completed) {
      await undoDailyTask(roadmapId, taskId);
    } else {
      await completeDailyTask(roadmapId, taskId);
    }
  };

  const startDailyTask = async (roadmapId: string, taskId: string) => {
    trackEvent('first_task_started', { taskId });
    await mutateDailyTasks(roadmapId, (tasks) =>
      tasks.map((t) => (t.id === taskId ? { ...t, status: 'in_progress' } : t))
    );
  };

  const editDailyTask = async (
    roadmapId: string,
    taskId: string,
    patch: Partial<Pick<DailyTask, 'title' | 'estimatedMinutes' | 'completionCriteria'>>
  ) => {
    await mutateDailyTasks(roadmapId, (tasks) =>
      tasks.map((t) => (t.id === taskId ? { ...t, ...patch } : t))
    );
  };

  const postponeDailyTask = async (roadmapId: string, taskId: string) => {
    const rm = roadmaps.find((r) => r.id === roadmapId);
    const target = rm?.dailyTasks.find((t) => t.id === taskId);
    if (!target) return;
    const nowIso = new Date().toISOString();

    await mutateDailyTasks(roadmapId, (tasks) => {
      const rest = tasks.filter((t) => t.id !== taskId);
      return [...rest, { ...target, status: 'postponed', postponedAt: nowIso }];
    });

    if (profile) {
      const entry: TaskHistoryEntry = {
        id: `th-${uid()}`,
        taskId,
        title: target.title,
        action: 'postponed',
        source: 'daily_task',
        moduleTag: target.moduleTag,
        timestamp: nowIso,
      };
      const nextTaskHistory = [entry, ...(profile.taskHistory ?? [])].slice(0, 30);
      if (isDemoMode || !user) {
        setProfile({ ...profile, taskHistory: nextTaskHistory });
      } else {
        await updateDoc(doc(db, 'profiles', user.uid), {
          taskHistory: nextTaskHistory,
          updatedAt: serverTimestamp(),
        });
      }
    }

    setActionBanner({
      id: uid(),
      message: `"${target.title}" moved to the end of today's queue.`,
      variant: 'info',
    });
  };

  const dismissDailyTask = async (roadmapId: string, taskId: string) => {
    const rm = roadmaps.find((r) => r.id === roadmapId);
    const target = rm?.dailyTasks.find((t) => t.id === taskId);
    if (!target) return;
    const nowIso = new Date().toISOString();

    trackEvent('ai_recommendation_dismissed', { taskId, source: 'daily_action' });
    await mutateDailyTasks(roadmapId, (tasks) =>
      tasks.map((t) => (t.id === taskId ? { ...t, status: 'dismissed' } : t))
    );

    if (profile) {
      const entry: TaskHistoryEntry = {
        id: `th-${uid()}`,
        taskId,
        title: target.title,
        action: 'dismissed',
        source: 'daily_task',
        moduleTag: target.moduleTag,
        timestamp: nowIso,
      };
      const nextTaskHistory = [entry, ...(profile.taskHistory ?? [])].slice(0, 30);
      if (isDemoMode || !user) {
        setProfile({ ...profile, taskHistory: nextTaskHistory });
      } else {
        await updateDoc(doc(db, 'profiles', user.uid), {
          taskHistory: nextTaskHistory,
          updatedAt: serverTimestamp(),
        });
      }
    }

    setActionBanner({
      id: uid(),
      message: `"${target.title}" dismissed and recorded in Task History.`,
      variant: 'info',
    });
  };

  const addCustomDailyTask = async (task: Omit<DailyTask, 'id' | 'completed' | 'status'>) => {
    const activeRm = roadmaps[0];
    if (!activeRm) return;
    const newTask: DailyTask = {
      id: `task-${uid()}`,
      ...task,
      status: 'pending',
      completed: false,
    };
    await mutateDailyTasks(activeRm.id, (tasks) => [newTask, ...tasks]);
  };

  const addSkill = async (skill: Omit<SkillDoc, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const initialHistory = skill.history?.length
      ? skill.history
      : [{ date: todayStr, proficiency: skill.proficiency }];

    if (isDemoMode || !user) {
      const nextSkill: SkillDoc = {
        id: `skill-${uid()}`,
        userId: 'demo-student',
        ...skill,
        history: initialHistory,
      };
      const nextSkills = [...skills, nextSkill];
      setSkills(nextSkills);
      if (profile) {
        await applyReadinessAndProfileUpdate({
          nextProfile: profile,
          nextSkills,
          reason: `Added skill "${skill.name}"`,
          triggerAction: 'skill_added',
        });
      }
      return;
    }
    const payload: Record<string, unknown> = {
      userId: user.uid,
      name: skill.name.slice(0, 80),
      category: skill.category.slice(0, 60),
      proficiency: Math.min(100, Math.max(0, skill.proficiency)),
      status: skill.status,
      targetRoleRequired: skill.targetRoleRequired,
      history: initialHistory.slice(-24),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (skill.whyMatters) payload.whyMatters = skill.whyMatters.slice(0, 400);
    if (typeof skill.targetLevel === 'number') payload.targetLevel = skill.targetLevel;
    if (skill.supportingEvidence) payload.supportingEvidence = skill.supportingEvidence.slice(0, 400);
    if (skill.recommendedActivity) payload.recommendedActivity = skill.recommendedActivity.slice(0, 300);
    if (skill.relatedProjectTitle) payload.relatedProjectTitle = skill.relatedProjectTitle.slice(0, 160);
    if (skill.relatedJobRequirement) payload.relatedJobRequirement = skill.relatedJobRequirement.slice(0, 200);
    try {
      const ref = await addDoc(collection(db, 'skills'), payload);
      if (profile) {
        const nextSkills = [
          ...skills,
          { id: ref.id, userId: user.uid, ...skill, history: initialHistory },
        ];
        await applyReadinessAndProfileUpdate({
          nextProfile: profile,
          nextSkills,
          reason: `Added skill "${skill.name}"`,
          triggerAction: 'skill_added',
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'skills');
    }
  };

  const updateSkill = async (
    id: string,
    patch: Partial<
      Pick<
        SkillDoc,
        | 'name'
        | 'category'
        | 'proficiency'
        | 'targetLevel'
        | 'status'
        | 'targetRoleRequired'
        | 'whyMatters'
        | 'supportingEvidence'
        | 'recommendedActivity'
        | 'relatedProjectTitle'
        | 'relatedJobRequirement'
        | 'history'
      >
    >
  ) => {
    const existingSkill = skills.find((s) => s.id === id);
    const nextSkills = skills.map((s) => (s.id === id ? { ...s, ...patch } : s));

    if (isDemoMode || !user) {
      setSkills(nextSkills);
      if (profile && existingSkill) {
        await applyReadinessAndProfileUpdate({
          nextProfile: profile,
          nextSkills,
          reason: `Updated skill "${existingSkill.name}"`,
          triggerAction: 'skill_updated',
        });
      }
      return;
    }
    try {
      await updateDoc(doc(db, 'skills', id), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
      if (profile && existingSkill) {
        await applyReadinessAndProfileUpdate({
          nextProfile: profile,
          nextSkills,
          reason: `Updated skill "${existingSkill.name}"`,
          triggerAction: 'skill_updated',
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `skills/${id}`);
    }
  };

  const recordSkillProgress = async (id: string, nextProficiency: number) => {
    const target = skills.find((s) => s.id === id);
    if (!target) return;
    const clamped = Math.min(100, Math.max(0, nextProficiency));
    const status: SkillDoc['status'] =
      clamped >= 70 ? 'Acquired' : clamped >= 35 ? 'In Progress' : 'Missing';
    const todayStr = new Date().toISOString().slice(5, 10);
    const history = [...(target.history ?? []), { date: todayStr, proficiency: clamped }].slice(-24);
    await updateSkill(id, { proficiency: clamped, status, history });
  };

  const deleteSkill = async (id: string) => {
    const target = skills.find((s) => s.id === id);
    const nextSkills = skills.filter((s) => s.id !== id);
    if (isDemoMode || !user) {
      setSkills(nextSkills);
      if (profile && target) {
        await applyReadinessAndProfileUpdate({
          nextProfile: profile,
          nextSkills,
          reason: `Removed skill "${target.name}"`,
          triggerAction: 'skill_deleted',
        });
      }
      return;
    }
    try {
      await deleteDoc(doc(db, 'skills', id));
      if (profile && target) {
        await applyReadinessAndProfileUpdate({
          nextProfile: profile,
          nextSkills,
          reason: `Removed skill "${target.name}"`,
          triggerAction: 'skill_deleted',
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `skills/${id}`);
    }
  };

  const addCourse = async (course: Omit<CourseDoc, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
    if (isDemoMode || !user) {
      setCourses((prev) => [...prev, { id: `course-${uid()}`, userId: 'demo-student', ...course }]);
      return;
    }
    const payload: Record<string, unknown> = {
      userId: user.uid,
      title: course.title.slice(0, 160),
      provider: course.provider.slice(0, 100),
      skillTarget: course.skillTarget.slice(0, 80),
      status: course.status,
      progressPercent: course.progressPercent,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (course.duration) payload.duration = course.duration.slice(0, 40);
    if (typeof course.quizScore === 'number') payload.quizScore = course.quizScore;
    try {
      await addDoc(collection(db, 'courses'), payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'courses');
    }
  };

  const updateCourse = async (
    id: string,
    patch: Partial<Pick<CourseDoc, 'status' | 'progressPercent' | 'quizScore'>>
  ) => {
    if (isDemoMode || !user) {
      setCourses((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
      return;
    }
    try {
      await updateDoc(doc(db, 'courses', id), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `courses/${id}`);
    }
  };

  const addProject = async (project: Omit<ProjectDoc, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
    trackEvent('project_created', { aiGenerated: project.aiGenerated });
    const derivedSignals = deriveProjectProofSignals(project);
    const proofStrengthScore =
      typeof project.proofStrengthScore === 'number'
        ? project.proofStrengthScore
        : computeProjectProofStrength({ ...project, proofSignals: derivedSignals });
    const enrichedProject = {
      ...project,
      proofSignals: project.proofSignals ?? derivedSignals,
      proofStrengthScore,
    };

    if (isDemoMode || !user) {
      const nextProjects = [{ id: `proj-${uid()}`, userId: 'demo-student', ...enrichedProject }, ...projects];
      setProjects(nextProjects);
      if (profile) {
        await applyReadinessAndProfileUpdate({
          nextProfile: profile,
          nextProjects,
          reason: `Added portfolio project "${project.title}"`,
          triggerAction: 'project_added',
        });
      }
      return;
    }
    const payload: Record<string, unknown> = {
      userId: user.uid,
      title: enrichedProject.title.slice(0, 140),
      description: enrichedProject.description.slice(0, 1500),
      techStack: enrichedProject.techStack.slice(0, 15),
      roadmapSteps: enrichedProject.roadmapSteps.slice(0, 12),
      proofSignals: enrichedProject.proofSignals,
      proofStrengthScore: enrichedProject.proofStrengthScore,
      status: enrichedProject.status,
      aiGenerated: enrichedProject.aiGenerated,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (enrichedProject.problemStatement) payload.problemStatement = enrichedProject.problemStatement.slice(0, 600);
    if (enrichedProject.careerPurpose) payload.careerPurpose = enrichedProject.careerPurpose.slice(0, 400);
    if (enrichedProject.skillsDemonstrated) payload.skillsDemonstrated = enrichedProject.skillsDemonstrated.slice(0, 15);
    if (enrichedProject.skillsGained) payload.skillsGained = enrichedProject.skillsGained.slice(0, 15);
    if (enrichedProject.expectedOutcome) payload.expectedOutcome = enrichedProject.expectedOutcome.slice(0, 500);
    if (enrichedProject.githubDocSuggestions) payload.githubDocSuggestions = enrichedProject.githubDocSuggestions.slice(0, 10);
    if (enrichedProject.difficulty) payload.difficulty = enrichedProject.difficulty;
    if (enrichedProject.estimatedTimeline) payload.estimatedTimeline = enrichedProject.estimatedTimeline.slice(0, 80);
    if (enrichedProject.acceptanceCriteria) payload.acceptanceCriteria = enrichedProject.acceptanceCriteria.slice(0, 10);
    if (enrichedProject.githubChecklist) payload.githubChecklist = enrichedProject.githubChecklist.slice(0, 10);
    if (enrichedProject.readmeChecklist) payload.readmeChecklist = enrichedProject.readmeChecklist.slice(0, 10);
    if (enrichedProject.testingChecklist) payload.testingChecklist = enrichedProject.testingChecklist.slice(0, 10);
    if (enrichedProject.deploymentChecklist) payload.deploymentChecklist = enrichedProject.deploymentChecklist.slice(0, 10);
    if (enrichedProject.portfolioDescription) payload.portfolioDescription = enrichedProject.portfolioDescription.slice(0, 1500);
    if (enrichedProject.interviewTalkingPoints) payload.interviewTalkingPoints = enrichedProject.interviewTalkingPoints.slice(0, 10);
    if (enrichedProject.resumeBullets) payload.resumeBullets = enrichedProject.resumeBullets.slice(0, 10);
    if (enrichedProject.projectReviewNotes) payload.projectReviewNotes = enrichedProject.projectReviewNotes.slice(0, 10);
    if (enrichedProject.githubUrl) payload.githubUrl = enrichedProject.githubUrl.slice(0, 300);
    if (enrichedProject.liveDemoUrl) payload.liveDemoUrl = enrichedProject.liveDemoUrl.slice(0, 300);
    try {
      const ref = await addDoc(collection(db, 'projects'), payload);
      if (profile) {
        const nextProjects = [{ id: ref.id, userId: user.uid, ...enrichedProject }, ...projects];
        await applyReadinessAndProfileUpdate({
          nextProfile: profile,
          nextProjects,
          reason: `Added portfolio project "${project.title}"`,
          triggerAction: 'project_added',
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'projects');
    }
  };

  const updateProject = async (
    id: string,
    patch: Partial<
      Pick<
        ProjectDoc,
        | 'title'
        | 'description'
        | 'problemStatement'
        | 'careerPurpose'
        | 'skillsDemonstrated'
        | 'skillsGained'
        | 'expectedOutcome'
        | 'githubDocSuggestions'
        | 'difficulty'
        | 'estimatedTimeline'
        | 'techStack'
        | 'roadmapSteps'
        | 'acceptanceCriteria'
        | 'githubChecklist'
        | 'readmeChecklist'
        | 'testingChecklist'
        | 'deploymentChecklist'
        | 'portfolioDescription'
        | 'interviewTalkingPoints'
        | 'resumeBullets'
        | 'proofSignals'
        | 'proofStrengthScore'
        | 'projectReviewNotes'
        | 'githubUrl'
        | 'liveDemoUrl'
        | 'status'
      >
    >
  ) => {
    const existingProj = projects.find((p) => p.id === id);
    const mergedProj = existingProj ? { ...existingProj, ...patch } : undefined;
    const computedSignals = mergedProj ? deriveProjectProofSignals(mergedProj) : undefined;
    const computedStrength =
      mergedProj && computedSignals
        ? computeProjectProofStrength({ ...mergedProj, proofSignals: patch.proofSignals ?? computedSignals })
        : undefined;
    const finalPatch = {
      ...patch,
      ...(computedSignals && !patch.proofSignals ? { proofSignals: computedSignals } : {}),
      ...(typeof computedStrength === 'number' && typeof patch.proofStrengthScore !== 'number'
        ? { proofStrengthScore: computedStrength }
        : {}),
    };

    const nextProjects = projects.map((p) => (p.id === id ? { ...p, ...finalPatch } : p));
    if (isDemoMode || !user) {
      setProjects(nextProjects);
      if (profile && existingProj) {
        await applyReadinessAndProfileUpdate({
          nextProfile: profile,
          nextProjects,
          reason: `Updated project "${existingProj.title}"`,
          triggerAction: 'project_updated',
        });
      }
      return;
    }
    try {
      await updateDoc(doc(db, 'projects', id), {
        ...finalPatch,
        updatedAt: serverTimestamp(),
      });
      if (profile && existingProj) {
        await applyReadinessAndProfileUpdate({
          nextProfile: profile,
          nextProjects,
          reason: `Updated project "${existingProj.title}"`,
          triggerAction: 'project_updated',
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `projects/${id}`);
    }
  };

  const deleteProject = async (id: string) => {
    const target = projects.find((p) => p.id === id);
    const nextProjects = projects.filter((p) => p.id !== id);
    if (isDemoMode || !user) {
      setProjects(nextProjects);
      if (profile && target) {
        await applyReadinessAndProfileUpdate({
          nextProfile: profile,
          nextProjects,
          reason: `Deleted project "${target.title}"`,
          triggerAction: 'project_deleted',
        });
      }
      return;
    }
    try {
      await deleteDoc(doc(db, 'projects', id));
      if (profile && target) {
        await applyReadinessAndProfileUpdate({
          nextProfile: profile,
          nextProjects,
          reason: `Deleted project "${target.title}"`,
          triggerAction: 'project_deleted',
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `projects/${id}`);
    }
  };

  const toggleOpportunitySaved = async (id: string) => {
    const target = opportunities.find((o) => o.id === id);
    if (!target) return;
    const nextSaved = !target.saved;
    const nextStatus: OpportunityDoc['status'] = nextSaved ? 'Saved' : 'New';
    if (isDemoMode || !user) {
      setOpportunities((prev) =>
        prev.map((o) => (o.id === id ? { ...o, saved: nextSaved, status: nextStatus } : o))
      );
      return;
    }
    try {
      await updateDoc(doc(db, 'opportunities', id), {
        saved: nextSaved,
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `opportunities/${id}`);
    }
  };

  const updateOpportunityStatus = async (
    id: string,
    status: NonNullable<OpportunityDoc['status']>
  ) => {
    const saved = status === 'Saved' || status === 'Applied';
    if (isDemoMode || !user) {
      setOpportunities((prev) => prev.map((o) => (o.id === id ? { ...o, status, saved } : o)));
      return;
    }
    try {
      await updateDoc(doc(db, 'opportunities', id), {
        status,
        saved,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `opportunities/${id}`);
    }
  };

  const updateOpportunity = async (
    id: string,
    patch: Partial<Pick<OpportunityDoc, 'status' | 'saved' | 'notes' | 'rejectReason' | 'reminderDate'>>
  ) => {
    if (isDemoMode || !user) {
      setOpportunities((prev) => prev.map((o) => (o.id === id ? { ...o, ...patch } : o)));
      return;
    }
    try {
      await updateDoc(doc(db, 'opportunities', id), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `opportunities/${id}`);
    }
  };

  const addOpportunity = async (opp: Omit<OpportunityDoc, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
    if (isDemoMode || !user) {
      setOpportunities((prev) => [{ id: `opp-${uid()}`, userId: 'demo-student', ...opp }, ...prev]);
      return;
    }
    const payload: Record<string, unknown> = {
      userId: user.uid,
      title: opp.title.slice(0, 160),
      organizer: opp.organizer.slice(0, 120),
      type: opp.type,
      deadline: opp.deadline.slice(0, 40),
      eligibility: opp.eligibility.slice(0, 200),
      tags: opp.tags.slice(0, 10),
      isDemo: opp.isDemo,
      saved: opp.saved,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (opp.workMode) payload.workMode = opp.workMode;
    if (opp.location) payload.location = opp.location.slice(0, 120);
    if (opp.difficulty) payload.difficulty = opp.difficulty;
    if (opp.requiredSkills) payload.requiredSkills = opp.requiredSkills.slice(0, 15);
    if (opp.preferredSkills) payload.preferredSkills = opp.preferredSkills.slice(0, 15);
    if (opp.dateDiscovered) payload.dateDiscovered = opp.dateDiscovered.slice(0, 40);
    if (opp.lastVerifiedDate) payload.lastVerifiedDate = opp.lastVerifiedDate.slice(0, 40);
    if (opp.lastUpdated) payload.lastUpdated = opp.lastUpdated.slice(0, 40);
    if (opp.freshnessLabel) payload.freshnessLabel = opp.freshnessLabel.slice(0, 60);
    if (opp.matchReason) payload.matchReason = opp.matchReason.slice(0, 400);
    if (opp.missingRequirements) payload.missingRequirements = opp.missingRequirements.slice(0, 10);
    if (opp.recommendedPrepTasks) payload.recommendedPrepTasks = opp.recommendedPrepTasks.slice(0, 10);
    if (opp.reminderDate) payload.reminderDate = opp.reminderDate.slice(0, 40);
    if (opp.notes) payload.notes = opp.notes.slice(0, 1000);
    if (opp.rejectReason) payload.rejectReason = opp.rejectReason.slice(0, 300);
    if (opp.status) payload.status = opp.status;
    if (opp.url) payload.url = opp.url.slice(0, 300);
    try {
      await addDoc(collection(db, 'opportunities'), payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'opportunities');
    }
  };

  const addApplication = async (
    appInput: Omit<ApplicationDoc, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
  ) => {
    trackEvent('application_added', { type: appInput.type });
    if (isDemoMode || !user) {
      setApplications((prev) => [{ id: `app-${uid()}`, userId: 'demo-student', ...appInput }, ...prev]);
      return;
    }
    const payload: Record<string, unknown> = {
      userId: user.uid,
      company: appInput.company.slice(0, 120),
      role: appInput.role.slice(0, 140),
      type: appInput.type,
      matchScore: appInput.matchScore,
      status: appInput.status,
      isDemo: appInput.isDemo,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (appInput.location) payload.location = appInput.location.slice(0, 100);
    if (appInput.workMode) payload.workMode = appInput.workMode;
    if (appInput.deadline) payload.deadline = appInput.deadline.slice(0, 40);
    if (appInput.requiredSkills) payload.requiredSkills = appInput.requiredSkills.slice(0, 15);
    if (appInput.preferredSkills) payload.preferredSkills = appInput.preferredSkills.slice(0, 15);
    if (appInput.eligibility) payload.eligibility = appInput.eligibility.slice(0, 200);
    if (appInput.sourceUrl) payload.sourceUrl = appInput.sourceUrl.slice(0, 300);
    if (appInput.dateDiscovered) payload.dateDiscovered = appInput.dateDiscovered.slice(0, 40);
    if (appInput.lastVerifiedDate) payload.lastVerifiedDate = appInput.lastVerifiedDate.slice(0, 40);
    if (appInput.matchReason) payload.matchReason = appInput.matchReason.slice(0, 400);
    if (appInput.missingRequirements) payload.missingRequirements = appInput.missingRequirements.slice(0, 10);
    if (appInput.recommendedPrepTasks) payload.recommendedPrepTasks = appInput.recommendedPrepTasks.slice(0, 10);
    if (appInput.reminderDate) payload.reminderDate = appInput.reminderDate.slice(0, 40);
    if (appInput.attachedResumeVersionId) payload.attachedResumeVersionId = appInput.attachedResumeVersionId.slice(0, 100);
    if (appInput.notes) payload.notes = appInput.notes.slice(0, 1000);
    if (appInput.tailoredResume) payload.tailoredResume = appInput.tailoredResume.slice(0, 5000);
    if (appInput.coverLetter) payload.coverLetter = appInput.coverLetter.slice(0, 4000);
    try {
      await addDoc(collection(db, 'applications'), payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'applications');
    }
  };

  const updateApplication = async (
    id: string,
    patch: Partial<
      Pick<
        ApplicationDoc,
        | 'status'
        | 'notes'
        | 'matchScore'
        | 'reminderDate'
        | 'attachedResumeVersionId'
        | 'tailoredResume'
        | 'coverLetter'
        | 'interviewFeedbackHistory'
      >
    >
  ) => {
    if (isDemoMode || !user) {
      setApplications((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
      return;
    }
    try {
      await updateDoc(doc(db, 'applications', id), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `applications/${id}`);
    }
  };

  const addAchievement = async (ach: Omit<AchievementDoc, 'id' | 'userId' | 'createdAt'>) => {
    if (isDemoMode || !user) {
      setAchievements((prev) => [{ id: `ach-${uid()}`, userId: 'demo-student', ...ach }, ...prev]);
      return;
    }
    try {
      await addDoc(collection(db, 'achievements'), {
        userId: user.uid,
        title: ach.title.slice(0, 140),
        category: ach.category.slice(0, 60),
        description: ach.description.slice(0, 400),
        points: ach.points,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'achievements');
    }
  };

  const appendConversationMessage = async (
    msg: Omit<ConversationMessageDoc, 'id' | 'userId' | 'createdAt'>
  ) => {
    if (isDemoMode || !user) {
      setConversations((prev) => [...prev, { id: `msg-${uid()}`, userId: 'demo-student', ...msg }]);
      return;
    }
    const payload: Record<string, unknown> = {
      userId: user.uid,
      sender: msg.sender,
      content: msg.content.slice(0, 8000),
      createdAt: serverTimestamp(),
    };
    if (msg.moduleContext) payload.moduleContext = msg.moduleContext.slice(0, 60);
    try {
      await addDoc(collection(db, 'conversations'), payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'conversations');
    }
  };

  const clearConversations = async () => {
    if (isDemoMode || !user) {
      setConversations([]);
      return;
    }
    try {
      await Promise.all(conversations.map((c) => deleteDoc(doc(db, 'conversations', c.id))));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'conversations');
    }
  };

  const needsOnboarding = useMemo(() => {
    if (isDemoMode) return false;
    return Boolean(user && profileChecked && !profile);
  }, [user, profileChecked, profile, isDemoMode]);

  const notifications = useMemo(
    () =>
      computeCareerNotifications({
        profile,
        roadmaps,
        projects,
        opportunities,
        applications,
        readIds: notifState.readIds,
        dismissedIds: notifState.dismissedIds,
      }),
    [profile, roadmaps, projects, opportunities, applications, notifState]
  );

  const markNotificationRead = useCallback((id: string) => {
    setNotifState((prev) =>
      prev.readIds.includes(id) ? prev : { ...prev, readIds: [...prev.readIds, id] }
    );
  }, []);

  const dismissNotification = useCallback((id: string) => {
    setNotifState((prev) =>
      prev.dismissedIds.includes(id)
        ? prev
        : { ...prev, dismissedIds: [...prev.dismissedIds, id] }
    );
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifState((prev) => ({
      ...prev,
      readIds: Array.from(new Set([...prev.readIds, ...notifications.map((n) => n.id)])),
    }));
  }, [notifications]);

  const value: CareerContextValue = {
    user,
    isDemoMode,
    authLoading,
    authError,
    initTimedOut,
    initError,
    retryInitialization,
    apiHealth,
    recheckApiHealth,
    isOffline,
    sessionExpired,
    migrationNotice,
    clearMigrationNotice: () => setMigrationNotice(null),
    actionBanner,
    clearActionBanner: () => setActionBanner(null),
    profile,
    needsOnboarding,
    activeModule,
    setActiveModule,
    theme,
    toggleTheme,
    timeBudget,
    setTimeBudget,
    showLanding,
    setShowLanding,
    roadmaps,
    skills,
    courses,
    projects,
    opportunities,
    applications,
    achievements,
    conversations,
    notifications,
    markNotificationRead,
    dismissNotification,
    markAllNotificationsRead,
    signInWithGoogle,
    enterDemoMode,
    resetDemoWorkspace,
    logout,
    saveOnboardingProfile,
    updateProfileFields,
    updateLastActiveSession,
    saveWeeklyReflection,
    triggerMissedTaskRecovery,
    applyResumeVersion,
    respondToBulletDiff,
    toggleFirst7DayItem,
    updateFirst7DaysPlan,
    saveRoadmap,
    toggleMilestone,
    toggleDailyTask,
    startDailyTask,
    completeDailyTask,
    undoDailyTask,
    editDailyTask,
    postponeDailyTask,
    dismissDailyTask,
    addCustomDailyTask,
    addSkill,
    updateSkill,
    recordSkillProgress,
    deleteSkill,
    addCourse,
    updateCourse,
    addProject,
    updateProject,
    deleteProject,
    toggleOpportunitySaved,
    updateOpportunityStatus,
    updateOpportunity,
    addOpportunity,
    addApplication,
    updateApplication,
    addAchievement,
    appendConversationMessage,
    clearConversations,
  };

  return <CareerContext.Provider value={value}>{children}</CareerContext.Provider>;
}

export function useCareer(): CareerContextValue {
  const ctx = useContext(CareerContext);
  if (!ctx) throw new Error('useCareer must be used inside CareerProvider');
  return ctx;
}
