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
  buildSeedDataForProfile,
  computeReadinessScore,
} from '../lib/demoSeed';
import type {
  AchievementDoc,
  ApplicationDoc,
  ConversationMessageDoc,
  CourseDoc,
  ModuleKey,
  OpportunityDoc,
  ProjectDoc,
  RoadmapDoc,
  SkillDoc,
  StudentProfile,
} from '../types/career';

interface CareerContextValue {
  user: User | null;
  isDemoMode: boolean;
  authLoading: boolean;
  authError: string | null;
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
  saveOnboardingProfile: (input: Omit<StudentProfile, 'userId' | 'readinessScore' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateProfileFields: (fields: Partial<StudentProfile>) => Promise<void>;
  saveRoadmap: (roadmap: Omit<RoadmapDoc, 'id' | 'userId' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
  toggleMilestone: (roadmapId: string, milestoneId: string) => Promise<void>;
  toggleDailyTask: (roadmapId: string, taskId: string) => Promise<void>;
  addSkill: (skill: Omit<SkillDoc, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateSkill: (id: string, patch: Partial<Pick<SkillDoc, 'name' | 'category' | 'proficiency' | 'status' | 'targetRoleRequired'>>) => Promise<void>;
  deleteSkill: (id: string) => Promise<void>;
  addCourse: (course: Omit<CourseDoc, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateCourse: (id: string, patch: Partial<Pick<CourseDoc, 'status' | 'progressPercent' | 'quizScore'>>) => Promise<void>;
  addProject: (project: Omit<ProjectDoc, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateProject: (id: string, patch: Partial<Pick<ProjectDoc, 'title' | 'description' | 'techStack' | 'roadmapSteps' | 'githubUrl' | 'status'>>) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  toggleOpportunitySaved: (id: string) => Promise<void>;
  addOpportunity: (opp: Omit<OpportunityDoc, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  addApplication: (app: Omit<ApplicationDoc, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateApplication: (id: string, patch: Partial<Pick<ApplicationDoc, 'status' | 'notes' | 'matchScore'>>) => Promise<void>;
  addAchievement: (ach: Omit<AchievementDoc, 'id' | 'userId' | 'createdAt'>) => Promise<void>;
  appendConversationMessage: (msg: Omit<ConversationMessageDoc, 'id' | 'userId' | 'createdAt'>) => Promise<void>;
  clearConversations: () => Promise<void>;
}

const CareerContext = createContext<CareerContextValue | undefined>(undefined);

function uid() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function CareerProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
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

  const clearSubscriptions = () => {
    unsubsRef.current.forEach((u) => u());
    unsubsRef.current = [];
  };

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      clearSubscriptions();
      setAuthError(null);

      if (!firebaseUser) {
        setUser(null);
        if (!isDemoMode) {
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
      const newUnsubs: Array<() => void> = [];

      newUnsubs.push(
        onSnapshot(
          doc(db, 'profiles', currentUid),
          (snap) => {
            setProfile(snap.exists() ? (snap.data() as StudentProfile) : null);
            setProfileChecked(true);
            setAuthLoading(false);
          },
          (err) => handleFirestoreError(err, OperationType.GET, `profiles/${currentUid}`)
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
      setProfile((prev) => (prev ? { ...prev, readinessScore: nextScore } : prev));
    }
  }, [isDemoMode, profile, skills, roadmaps, projects]);

  const signInWithGoogle = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      setShowLanding(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setAuthError(msg);
      throw err;
    }
  };

  const enterDemoMode = (customProfile?: StudentProfile) => {
    clearSubscriptions();
    const demoProfile = customProfile ?? { ...AI_ENGINEER_DEMO_PROFILE };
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
      try {
        await updateDoc(doc(db, 'profiles', user.uid), {
          readinessScore: score,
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
    if (isDemoMode || !user) {
      const demoProf: StudentProfile = {
        ...input,
        userId: 'demo-student',
        readinessScore: 55,
      };
      enterDemoMode(demoProf);
      return;
    }

    const currentUid = user.uid;
    const profilePayload: Record<string, unknown> = {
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
      readinessScore: 48,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.existingProjects) profilePayload.existingProjects = input.existingProjects.slice(0, 2000);
    if (input.linkedinUrl) profilePayload.linkedinUrl = input.linkedinUrl.slice(0, 300);
    if (input.githubUrl) profilePayload.githubUrl = input.githubUrl.slice(0, 300);
    if (input.portfolioBio) profilePayload.portfolioBio = input.portfolioBio.slice(0, 1500);
    if (input.resumeSummary) profilePayload.resumeSummary = input.resumeSummary.slice(0, 4000);

    try {
      await setDoc(doc(db, 'profiles', currentUid), profilePayload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `profiles/${currentUid}`);
    }

    // Seed starter workspace collections if student has no roadmap yet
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
          await addDoc(collection(db, 'skills'), { ...s, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
        }
        for (const c of seeded.courses) {
          await addDoc(collection(db, 'courses'), { ...c, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
        }
        for (const p of seeded.projects) {
          await addDoc(collection(db, 'projects'), { ...p, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
        }
        for (const o of seeded.opportunities) {
          await addDoc(collection(db, 'opportunities'), { ...o, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
        }
        for (const a of seeded.applications) {
          await addDoc(collection(db, 'applications'), { ...a, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
        }
        for (const ach of seeded.achievements) {
          await addDoc(collection(db, 'achievements'), { ...ach, createdAt: serverTimestamp() });
        }
        await addDoc(collection(db, 'conversations'), { ...seeded.initialMessage, createdAt: serverTimestamp() });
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

    const cleanPatch: Record<string, unknown> = {
      readinessScore: nextScore,
      updatedAt: serverTimestamp(),
    };
    const allowedKeys: Array<keyof StudentProfile> = [
      'name',
      'college',
      'degree',
      'branch',
      'academicYear',
      'technicalSkills',
      'interests',
      'careerGoal',
      'existingProjects',
      'experienceLevel',
      'linkedinUrl',
      'githubUrl',
      'portfolioBio',
      'resumeSummary',
    ];
    for (const k of allowedKeys) {
      if (fields[k] !== undefined) {
        cleanPatch[k] = fields[k];
      }
    }

    try {
      await updateDoc(doc(db, 'profiles', user.uid), cleanPatch);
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
    const updatedMilestones = rm.milestones.map((m) =>
      m.id === milestoneId ? { ...m, completed: !m.completed } : m
    );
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

  const toggleDailyTask = async (roadmapId: string, taskId: string) => {
    const rm = roadmaps.find((r) => r.id === roadmapId);
    if (!rm) return;
    const updatedTasks = rm.dailyTasks.map((t) =>
      t.id === taskId ? { ...t, completed: !t.completed } : t
    );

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

  const addSkill = async (skill: Omit<SkillDoc, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
    if (isDemoMode || !user) {
      setSkills((prev) => [...prev, { id: `skill-${uid()}`, userId: 'demo-student', ...skill }]);
      return;
    }
    try {
      await addDoc(collection(db, 'skills'), {
        userId: user.uid,
        name: skill.name.slice(0, 80),
        category: skill.category.slice(0, 60),
        proficiency: Math.min(100, Math.max(0, skill.proficiency)),
        status: skill.status,
        targetRoleRequired: skill.targetRoleRequired,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'skills');
    }
  };

  const updateSkill = async (
    id: string,
    patch: Partial<Pick<SkillDoc, 'name' | 'category' | 'proficiency' | 'status' | 'targetRoleRequired'>>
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
    if (project.githubUrl) payload.githubUrl = project.githubUrl.slice(0, 300);
    try {
      await addDoc(collection(db, 'projects'), payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'projects');
    }
  };

  const updateProject = async (
    id: string,
    patch: Partial<Pick<ProjectDoc, 'title' | 'description' | 'techStack' | 'roadmapSteps' | 'githubUrl' | 'status'>>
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
    if (isDemoMode || !user) {
      setOpportunities((prev) => prev.map((o) => (o.id === id ? { ...o, saved: !o.saved } : o)));
      return;
    }
    try {
      await updateDoc(doc(db, 'opportunities', id), {
        saved: !target.saved,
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
    if (opp.url) payload.url = opp.url.slice(0, 300);
    try {
      await addDoc(collection(db, 'opportunities'), payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'opportunities');
    }
  };

  const addApplication = async (appInput: Omit<ApplicationDoc, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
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
    try {
      await addDoc(collection(db, 'applications'), payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'applications');
    }
  };

  const updateApplication = async (
    id: string,
    patch: Partial<Pick<ApplicationDoc, 'status' | 'notes' | 'matchScore'>>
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
      setConversations((prev) => [
        ...prev,
        { id: `msg-${uid()}`, userId: 'demo-student', ...msg },
      ]);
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
    saveRoadmap,
    toggleMilestone,
    toggleDailyTask,
    addSkill,
    updateSkill,
    deleteSkill,
    addCourse,
    updateCourse,
    addProject,
    updateProject,
    deleteProject,
    toggleOpportunitySaved,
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
