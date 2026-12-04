import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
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
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  AI_ENGINEER_DEMO_PROFILE,
  buildDefaultFirst7Days,
  buildSeedDataForProfile,
  computeReadinessScore,
} from '../lib/demoSeed';
import { trackEvent } from '../lib/analytics';
import type {
  AchievementDoc,
  ApplicationDoc,
  ConversationMessageDoc,
  CourseDoc,
  DailyTask,
  First7DayItem,
  ModuleKey,
  OpportunityDoc,
  ProjectDoc,
  RoadmapDoc,
  SkillDoc,
  StudentProfile,
} from '../types/career';

const PENDING_DEMO_MIGRATION_KEY = 'careeros_pending_demo_migration';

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

export interface CareerContextValue {
  user: User | null;
  isDemoMode: boolean;
  authLoading: boolean;
  authError: string | null;
  isOffline: boolean;
  sessionExpired: boolean;
  migrationNotice: string | null;
  clearMigrationNotice: () => void;
  profile: StudentProfile | null;
  needsOnboarding: boolean;
  activeModule: ModuleKey;
  setActiveModule: (mod: ModuleKey) => void;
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
  signInWithGoogle: () => Promise<void>;
  enterDemoMode: (customProfile?: StudentProfile) => void;
  logout: () => Promise<void>;
  saveOnboardingProfile: (
    input: Omit<StudentProfile, 'userId' | 'readinessScore' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  updateProfileFields: (fields: Partial<StudentProfile>) => Promise<void>;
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
      Pick<SkillDoc, 'name' | 'category' | 'proficiency' | 'status' | 'targetRoleRequired' | 'whyMatters' | 'history'>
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
        'title' | 'description' | 'techStack' | 'roadmapSteps' | 'acceptanceCriteria' | 'githubChecklist' | 'githubUrl' | 'liveDemoUrl' | 'status'
      >
    >
  ) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  toggleOpportunitySaved: (id: string) => Promise<void>;
  updateOpportunityStatus: (id: string, status: NonNullable<OpportunityDoc['status']>) => Promise<void>;
  addOpportunity: (opp: Omit<OpportunityDoc, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  addApplication: (app: Omit<ApplicationDoc, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateApplication: (
    id: string,
    patch: Partial<
      Pick<
        ApplicationDoc,
        'status' | 'notes' | 'matchScore' | 'tailoredResume' | 'coverLetter' | 'interviewFeedbackHistory'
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
      : [{ date: todayStr, score: readinessScore }]
    ).slice(-24),
    updatedAt: serverTimestamp(),
  };
  if (includeCreatedAt) payload.createdAt = serverTimestamp();
  if (input.graduationTimeline) payload.graduationTimeline = input.graduationTimeline.slice(0, 40);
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
  if (input.existingProjects) payload.existingProjects = input.existingProjects.slice(0, 2000);
  if (input.linkedinUrl) payload.linkedinUrl = input.linkedinUrl.slice(0, 300);
  if (input.githubUrl) payload.githubUrl = input.githubUrl.slice(0, 300);
  if (input.portfolioBio) payload.portfolioBio = input.portfolioBio.slice(0, 1500);
  if (input.resumeSummary) payload.resumeSummary = input.resumeSummary.slice(0, 6000);
  if (input.first7DaysPlan && input.first7DaysPlan.length > 0) {
    payload.first7DaysPlan = input.first7DaysPlan.slice(0, 7);
  }
  return payload;
}

export function CareerProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [sessionExpired, setSessionExpired] = useState(false);
  const [migrationNotice, setMigrationNotice] = useState<string | null>(null);

  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [profileChecked, setProfileChecked] = useState(false);
  const [activeModule, setActiveModule] = useState<ModuleKey>('dashboard');
  const [showLanding, setShowLanding] = useState(true);

  const [roadmaps, setRoadmaps] = useState<RoadmapDoc[]>([]);
  const [skills, setSkills] = useState<SkillDoc[]>([]);
  const [courses, setCourses] = useState<CourseDoc[]>([]);
  const [projects, setProjects] = useState<ProjectDoc[]>([]);
  const [opportunities, setOpportunities] = useState<OpportunityDoc[]>([]);
  const [applications, setApplications] = useState<ApplicationDoc[]>([]);
  const [achievements, setAchievements] = useState<AchievementDoc[]>([]);
  const [conversations, setConversations] = useState<ConversationMessageDoc[]>([]);

  const unsubsRef = useRef<Array<() => void>>([]);
  const isDemoRef = useRef(false);
  const returnTrackedRef = useRef(false);

  useEffect(() => {
    isDemoRef.current = isDemoMode;
  }, [isDemoMode]);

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
      if (p.acceptanceCriteria) payload.acceptanceCriteria = p.acceptanceCriteria.slice(0, 10);
      if (p.githubChecklist) payload.githubChecklist = p.githubChecklist.slice(0, 10);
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
      if (o.location) payload.location = o.location.slice(0, 120);
      if (o.difficulty) payload.difficulty = o.difficulty;
      if (o.lastUpdated) payload.lastUpdated = o.lastUpdated.slice(0, 40);
      if (o.freshnessLabel) payload.freshnessLabel = o.freshnessLabel.slice(0, 60);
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
    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      clearSubscriptions();
      setAuthError(null);

      if (!firebaseUser) {
        setUser(null);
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

      setSessionExpired(false);
      setIsDemoMode(false);
      setUser(firebaseUser);
      setShowLanding(false);

      // Ensure /users/{uid} exists before any dependent reads/writes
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
        handleFirestoreError(err, OperationType.WRITE, userPath);
      }

      const currentUid = firebaseUser.uid;

      // Check for pending Demo-to-Account migration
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
    });

    return () => {
      unsubAuth();
      clearSubscriptions();
    };
  }, []);

  // Recompute readinessScore in demo mode automatically
  useEffect(() => {
    if (!isDemoMode || !profile) return;
    const nextScore = computeReadinessScore({ profile, skills, roadmaps, projects });
    if (nextScore !== profile.readinessScore) {
      setProfile((prev) => {
        if (!prev) return prev;
        const history = prev.readinessHistory ? [...prev.readinessHistory] : [];
        if (history.length === 0 || history[history.length - 1].score !== nextScore) {
          history.push({ date: 'Updated', score: nextScore });
        }
        return { ...prev, readinessScore: nextScore, readinessHistory: history.slice(-12) };
      });
    }
  }, [isDemoMode, profile, skills, roadmaps, projects]);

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
    const demoProfile: StudentProfile = {
      ...baseProfile,
      first7DaysPlan:
        baseProfile.first7DaysPlan && baseProfile.first7DaysPlan.length > 0
          ? baseProfile.first7DaysPlan
          : buildDefaultFirst7Days(baseProfile),
      readinessHistory:
        baseProfile.readinessHistory && baseProfile.readinessHistory.length > 0
          ? baseProfile.readinessHistory
          : [
              { date: 'Start', score: Math.max(25, baseProfile.readinessScore - 12) },
              { date: 'Now', score: baseProfile.readinessScore },
            ],
    };
    const seeded = buildSeedDataForProfile(demoProfile.userId, demoProfile);
    setIsDemoMode(true);
    setUser(null);
    setProfile(demoProfile);
    setProfileChecked(true);
    setAuthLoading(false);
    setShowLanding(false);
    setActiveModule('dashboard');
    setRoadmaps([{ id: 'demo-roadmap-1', ...seeded.roadmap }]);
    setSkills(seeded.skills.map((s, i) => ({ id: `demo-skill-${i}`, ...s })));
    setCourses(seeded.courses.map((c, i) => ({ id: `demo-course-${i}`, ...c })));
    setProjects(seeded.projects.map((p, i) => ({ id: `demo-proj-${i}`, ...p })));
    setOpportunities(seeded.opportunities.map((o, i) => ({ id: `demo-opp-${i}`, ...o })));
    setApplications(seeded.applications.map((a, i) => ({ id: `demo-app-${i}`, ...a })));
    setAchievements(seeded.achievements.map((a, i) => ({ id: `demo-ach-${i}`, ...a })));
    setConversations([{ id: 'demo-msg-0', ...seeded.initialMessage }]);
  };

  const logout = async () => {
    clearSubscriptions();
    try {
      localStorage.removeItem(PENDING_DEMO_MIGRATION_KEY);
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
  };

  const syncReadinessToFirestore = async (
    nextProfile: StudentProfile,
    nextSkills: SkillDoc[],
    nextRoadmaps: RoadmapDoc[],
    nextProjects: ProjectDoc[]
  ) => {
    if (!user || isDemoMode) return;
    const score = computeReadinessScore({
      profile: nextProfile,
      skills: nextSkills,
      roadmaps: nextRoadmaps,
      projects: nextProjects,
    });
    if (score !== nextProfile.readinessScore) {
      const todayStr = new Date().toISOString().slice(5, 10);
      const nextHistory = [
        ...(nextProfile.readinessHistory ?? []),
        { date: todayStr, score },
      ].slice(-24);
      try {
        await updateDoc(doc(db, 'profiles', user.uid), {
          readinessScore: score,
          readinessHistory: nextHistory,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `profiles/${user.uid}`);
      }
    }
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
            readinessScore: 48,
          });

    if (isDemoMode || !user) {
      const demoProf: StudentProfile = {
        ...input,
        userId: 'demo-student',
        readinessScore: 52,
        first7DaysPlan: initialPlan,
      };
      trackEvent('onboarding_completed', { goal: input.careerGoal, mode: 'demo' });
      enterDemoMode(demoProf);
      return;
    }

    const currentUid = user.uid;
    const profilePayload = buildProfileWritePayload(
      currentUid,
      { ...input, first7DaysPlan: initialPlan },
      48,
      true
    );

    try {
      await setDoc(doc(db, 'profiles', currentUid), profilePayload);
      trackEvent('onboarding_completed', { goal: input.careerGoal, mode: 'authenticated' });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `profiles/${currentUid}`);
    }

    if (roadmaps.length === 0) {
      const seeded = buildSeedDataForProfile(currentUid, {
        ...input,
        userId: currentUid,
        readinessScore: 48,
      });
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
    const nextScore = computeReadinessScore({
      profile: merged,
      skills,
      roadmaps,
      projects,
    });

    if (isDemoMode || !user) {
      setProfile({ ...merged, readinessScore: nextScore });
      return;
    }

    const identityKeys: Array<keyof StudentProfile> = [
      'linkedinUrl',
      'githubUrl',
      'portfolioBio',
      'resumeSummary',
    ];
    const isIdentityOnly = Object.keys(fields).every((k) =>
      identityKeys.includes(k as keyof StudentProfile)
    );

    const cleanPatch: Record<string, unknown> = {
      readinessScore: nextScore,
      updatedAt: serverTimestamp(),
    };

    if (isIdentityOnly) {
      for (const k of identityKeys) {
        if (fields[k] !== undefined) cleanPatch[k] = fields[k];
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
        'skillConfidence',
        'interests',
        'careerGoal',
        'alternativeRoles',
        'goalType',
        'weeklyLearningHours',
        'preferredLocation',
        'existingProjects',
        'experienceLevel',
      ];
      for (const k of generalKeys) {
        if (fields[k] !== undefined) cleanPatch[k] = fields[k];
      }
    }

    try {
      await updateDoc(doc(db, 'profiles', user.uid), cleanPatch);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `profiles/${user.uid}`);
    }
  };

  const toggleFirst7DayItem = async (day: number) => {
    if (!profile?.first7DaysPlan) return;
    const updated = profile.first7DaysPlan.map((item) =>
      item.day === day ? { ...item, completed: !item.completed } : item
    );
    if (isDemoMode || !user) {
      setProfile({ ...profile, first7DaysPlan: updated });
      return;
    }
    try {
      await updateDoc(doc(db, 'profiles', user.uid), {
        first7DaysPlan: updated,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `profiles/${user.uid}`);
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
      setRoadmaps((prev) =>
        existingId ? prev.map((r) => (r.id === existingId ? next : r)) : [next, ...prev]
      );
      return;
    }

    try {
      if (existingId) {
        await updateDoc(doc(db, 'roadmaps', existingId), {
          timeframe: roadmap.timeframe,
          careerGoal: roadmap.careerGoal.slice(0, 200),
          milestones: roadmap.milestones.slice(0, 24),
          dailyTasks: roadmap.dailyTasks.slice(0, 15),
          progressPercent: pct,
          updatedAt: serverTimestamp(),
        });
      } else {
        await addDoc(collection(db, 'roadmaps'), {
          userId: user.uid,
          timeframe: roadmap.timeframe,
          careerGoal: roadmap.careerGoal.slice(0, 200),
          milestones: roadmap.milestones.slice(0, 24),
          dailyTasks: roadmap.dailyTasks.slice(0, 15),
          progressPercent: pct,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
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
    const updatedMilestones = rm.milestones.map((m) => {
      if (m.id !== milestoneId) return m;
      newlyCompleted = !m.completed;
      return { ...m, completed: !m.completed };
    });
    if (newlyCompleted) {
      trackEvent('roadmap_milestone_completed', { milestoneId });
    }
    const done = updatedMilestones.filter((m) => m.completed).length;
    const progressPercent =
      updatedMilestones.length > 0 ? Math.round((done / updatedMilestones.length) * 100) : 0;

    if (isDemoMode || !user) {
      setRoadmaps((prev) =>
        prev.map((r) =>
          r.id === roadmapId ? { ...r, milestones: updatedMilestones, progressPercent } : r
        )
      );
      return;
    }

    try {
      await updateDoc(doc(db, 'roadmaps', roadmapId), {
        milestones: updatedMilestones,
        progressPercent,
        updatedAt: serverTimestamp(),
      });
      if (profile) {
        const nextRms = roadmaps.map((r) =>
          r.id === roadmapId ? { ...r, milestones: updatedMilestones, progressPercent } : r
        );
        await syncReadinessToFirestore(profile, skills, nextRms, projects);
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
    await mutateDailyTasks(roadmapId, (tasks) =>
      tasks.map((t) => {
        if (t.id !== taskId) return t;
        const nextCompleted = !t.completed;
        if (nextCompleted) trackEvent('first_task_completed', { taskId });
        return {
          ...t,
          completed: nextCompleted,
          status: nextCompleted ? 'completed' : 'pending',
        };
      })
    );
  };

  const startDailyTask = async (roadmapId: string, taskId: string) => {
    trackEvent('first_task_started', { taskId });
    await mutateDailyTasks(roadmapId, (tasks) =>
      tasks.map((t) => (t.id === taskId ? { ...t, status: 'in_progress' } : t))
    );
  };

  const completeDailyTask = async (roadmapId: string, taskId: string) => {
    trackEvent('first_task_completed', { taskId });
    await mutateDailyTasks(roadmapId, (tasks) =>
      tasks.map((t) => (t.id === taskId ? { ...t, completed: true, status: 'completed' } : t))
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
    await mutateDailyTasks(roadmapId, (tasks) => {
      const target = tasks.find((t) => t.id === taskId);
      if (!target) return tasks;
      const rest = tasks.filter((t) => t.id !== taskId);
      return [...rest, { ...target, status: 'postponed' }];
    });
  };

  const dismissDailyTask = async (roadmapId: string, taskId: string) => {
    trackEvent('ai_recommendation_dismissed', { taskId, source: 'daily_action' });
    await mutateDailyTasks(roadmapId, (tasks) =>
      tasks.map((t) => (t.id === taskId ? { ...t, status: 'dismissed' } : t))
    );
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
      setSkills((prev) => [
        ...prev,
        { id: `skill-${uid()}`, userId: 'demo-student', ...skill, history: initialHistory },
      ]);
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
    try {
      await addDoc(collection(db, 'skills'), payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'skills');
    }
  };

  const updateSkill = async (
    id: string,
    patch: Partial<
      Pick<SkillDoc, 'name' | 'category' | 'proficiency' | 'status' | 'targetRoleRequired' | 'whyMatters' | 'history'>
    >
  ) => {
    if (isDemoMode || !user) {
      setSkills((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
      return;
    }
    try {
      await updateDoc(doc(db, 'skills', id), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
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
    if (isDemoMode || !user) {
      setSkills((prev) => prev.filter((s) => s.id !== id));
      return;
    }
    try {
      await deleteDoc(doc(db, 'skills', id));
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
    if (isDemoMode || !user) {
      setProjects((prev) => [{ id: `proj-${uid()}`, userId: 'demo-student', ...project }, ...prev]);
      return;
    }
    const payload: Record<string, unknown> = {
      userId: user.uid,
      title: project.title.slice(0, 140),
      description: project.description.slice(0, 1500),
      techStack: project.techStack.slice(0, 15),
      roadmapSteps: project.roadmapSteps.slice(0, 12),
      status: project.status,
      aiGenerated: project.aiGenerated,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (project.acceptanceCriteria) payload.acceptanceCriteria = project.acceptanceCriteria.slice(0, 10);
    if (project.githubChecklist) payload.githubChecklist = project.githubChecklist.slice(0, 10);
    if (project.githubUrl) payload.githubUrl = project.githubUrl.slice(0, 300);
    if (project.liveDemoUrl) payload.liveDemoUrl = project.liveDemoUrl.slice(0, 300);
    try {
      await addDoc(collection(db, 'projects'), payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'projects');
    }
  };

  const updateProject = async (
    id: string,
    patch: Partial<
      Pick<
        ProjectDoc,
        'title' | 'description' | 'techStack' | 'roadmapSteps' | 'acceptanceCriteria' | 'githubChecklist' | 'githubUrl' | 'liveDemoUrl' | 'status'
      >
    >
  ) => {
    if (isDemoMode || !user) {
      setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
      return;
    }
    try {
      await updateDoc(doc(db, 'projects', id), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `projects/${id}`);
    }
  };

  const deleteProject = async (id: string) => {
    if (isDemoMode || !user) {
      setProjects((prev) => prev.filter((p) => p.id !== id));
      return;
    }
    try {
      await deleteDoc(doc(db, 'projects', id));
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
    if (opp.location) payload.location = opp.location.slice(0, 120);
    if (opp.difficulty) payload.difficulty = opp.difficulty;
    if (opp.lastUpdated) payload.lastUpdated = opp.lastUpdated.slice(0, 40);
    if (opp.freshnessLabel) payload.freshnessLabel = opp.freshnessLabel.slice(0, 60);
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
        'status' | 'notes' | 'matchScore' | 'tailoredResume' | 'coverLetter' | 'interviewFeedbackHistory'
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

  const value: CareerContextValue = {
    user,
    isDemoMode,
    authLoading,
    authError,
    isOffline,
    sessionExpired,
    migrationNotice,
    clearMigrationNotice: () => setMigrationNotice(null),
    profile,
    needsOnboarding,
    activeModule,
    setActiveModule,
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
    signInWithGoogle,
    enterDemoMode,
    logout,
    saveOnboardingProfile,
    updateProfileFields,
    toggleFirst7DayItem,
    updateFirst7DaysPlan,
    saveRoadmap,
    toggleMilestone,
    toggleDailyTask,
    startDailyTask,
    completeDailyTask,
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
