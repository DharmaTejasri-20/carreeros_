import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Loader2,
  Plus,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { useCareer } from '../context/CareerContext';
import { generateCareerDiagnosis, generateFirst7Days } from '../lib/api';
import { buildDefaultCareerDiagnosis, buildDefaultFirst7Days } from '../lib/demoSeed';
import { trackEvent } from '../lib/analytics';
import type {
  AcademicYear,
  CareerDiagnosisReport,
  CareerGoalType,
  ExperienceLevel,
  First7DayItem,
  LearningStyle,
  StudentProfile,
} from '../types/career';

interface AuthOnboardingProps {
  onBackToLanding: () => void;
}

const DRAFT_KEY = 'careeros_onboarding_draft_v1';
const ACADEMIC_YEARS: AcademicYear[] = ['1st Year', '2nd Year', '3rd Year', '4th Year', 'Graduate'];
const GOAL_TYPES: CareerGoalType[] = ['Internship', 'Full-Time Job', 'Research / Grad School'];
const EXPERIENCE_LEVELS: ExperienceLevel[] = ['Beginner', 'Intermediate', 'Advanced'];
const LEARNING_STYLES: LearningStyle[] = [
  'Hands-on Projects',
  'Structured Courses',
  'Reading & Docs',
  'Guided Practice',
];
const SKILL_PRESETS = ['Python', 'TypeScript', 'React', 'SQL', 'PyTorch', 'Node.js', 'Docker', 'Git', 'C++'];
const INTEREST_PRESETS = [
  'AI Engineering',
  'Full-Stack Web',
  'LLM Agents',
  'Data Science',
  'Cloud Systems',
  'Product Engineering',
];

interface OnboardingDraft {
  step: number;
  name: string;
  careerGoal: string;
  alternativeRoles: string[];
  goalType: CareerGoalType;
  college: string;
  degree: string;
  branch: string;
  academicYear: AcademicYear;
  graduationTimeline: string;
  weeklyLearningHours: number;
  learningStyle: LearningStyle;
  preferredLocation: string;
  experienceLevel: ExperienceLevel;
  technicalSkills: string[];
  skillConfidence: Record<string, number>;
  interests: string[];
  existingProjects: string;
  githubUrl: string;
  resumeSummary: string;
}

export function AuthOnboarding({ onBackToLanding }: AuthOnboardingProps) {
  const {
    user,
    isDemoMode,
    needsOnboarding,
    authError,
    signInWithGoogle,
    enterDemoMode,
    saveOnboardingProfile,
    logout,
  } = useCareer();

  const [signingIn, setSigningIn] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadDraft = (): Partial<OnboardingDraft> => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      return raw ? (JSON.parse(raw) as Partial<OnboardingDraft>) : {};
    } catch {
      return {};
    }
  };
  const initialDraft = loadDraft();

  const [step, setStep] = useState<number>(initialDraft.step ?? 1);
  const [name, setName] = useState(initialDraft.name || user?.displayName || '');
  const [careerGoal, setCareerGoal] = useState(initialDraft.careerGoal || 'AI Engineer');
  const [alternativeRoles, setAlternativeRoles] = useState<string[]>(
    initialDraft.alternativeRoles || ['Full-Stack AI Product Engineer']
  );
  const [altRoleInput, setAltRoleInput] = useState('');
  const [goalType, setGoalType] = useState<CareerGoalType>(initialDraft.goalType || 'Internship');

  const [college, setCollege] = useState(initialDraft.college || '');
  const [degree, setDegree] = useState(initialDraft.degree || 'B.Tech');
  const [branch, setBranch] = useState(initialDraft.branch || 'Computer Science & Engineering');
  const [academicYear, setAcademicYear] = useState<AcademicYear>(initialDraft.academicYear || '3rd Year');
  const [graduationTimeline, setGraduationTimeline] = useState(
    initialDraft.graduationTimeline || 'May 2027'
  );
  const [weeklyLearningHours, setWeeklyLearningHours] = useState<number>(
    initialDraft.weeklyLearningHours ?? 10
  );
  const [learningStyle, setLearningStyle] = useState<LearningStyle>(
    initialDraft.learningStyle || 'Hands-on Projects'
  );
  const [preferredLocation, setPreferredLocation] = useState(
    initialDraft.preferredLocation || 'Remote / Hybrid'
  );

  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(
    initialDraft.experienceLevel || 'Intermediate'
  );
  const [technicalSkills, setTechnicalSkills] = useState<string[]>(
    initialDraft.technicalSkills || ['Python', 'React', 'SQL']
  );
  const [skillConfidence, setSkillConfidence] = useState<Record<string, number>>(
    initialDraft.skillConfidence || { Python: 4, React: 3, SQL: 3 }
  );
  const [skillInput, setSkillInput] = useState('');
  const [interests, setInterests] = useState<string[]>(
    initialDraft.interests || ['AI Engineering', 'LLM Agents']
  );
  const [interestInput, setInterestInput] = useState('');

  const [existingProjects, setExistingProjects] = useState(initialDraft.existingProjects || '');
  const [githubUrl, setGithubUrl] = useState(initialDraft.githubUrl || '');
  const [resumeSummary, setResumeSummary] = useState(initialDraft.resumeSummary || '');

  // Generated First 7 Days + Career Diagnosis review step (Step 5)
  const [generatedPlan, setGeneratedPlan] = useState<First7DayItem[] | null>(null);
  const [diagnosisReport, setDiagnosisReport] = useState<CareerDiagnosisReport | null>(null);
  const [regeneratingDiagnosis, setRegeneratingDiagnosis] = useState(false);
  const [planSummary, setPlanSummary] = useState<string>('');
  const [planNotice, setPlanNotice] = useState<string | null>(null);
  const [pendingProfileInput, setPendingProfileInput] = useState<Omit<
    StudentProfile,
    'userId' | 'readinessScore' | 'createdAt' | 'updatedAt'
  > | null>(null);

  useEffect(() => {
    if (needsOnboarding) {
      trackEvent('onboarding_started', { step });
    }
  }, [needsOnboarding]);

  useEffect(() => {
    if (!needsOnboarding) return;
    try {
      const draft: OnboardingDraft = {
        step: step > 4 ? 4 : step,
        name,
        careerGoal,
        alternativeRoles,
        goalType,
        college,
        degree,
        branch,
        academicYear,
        graduationTimeline,
        weeklyLearningHours,
        learningStyle,
        preferredLocation,
        experienceLevel,
        technicalSkills,
        skillConfidence,
        interests,
        existingProjects,
        githubUrl,
        resumeSummary,
      };
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage quota issues
    }
  }, [
    needsOnboarding,
    step,
    name,
    careerGoal,
    alternativeRoles,
    goalType,
    college,
    degree,
    branch,
    academicYear,
    graduationTimeline,
    weeklyLearningHours,
    learningStyle,
    preferredLocation,
    experienceLevel,
    technicalSkills,
    skillConfidence,
    interests,
    existingProjects,
    githubUrl,
    resumeSummary,
  ]);

  const handleGoogleLogin = async () => {
    setSigningIn(true);
    setFormError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
    } finally {
      setSigningIn(false);
    }
  };

  const addSkillTag = (raw: string) => {
    const clean = raw.trim();
    if (!clean || technicalSkills.includes(clean) || technicalSkills.length >= 30) return;
    setTechnicalSkills((prev) => [...prev, clean]);
    setSkillConfidence((prev) => ({ ...prev, [clean]: prev[clean] ?? 3 }));
    setSkillInput('');
  };

  const removeSkillTag = (sk: string) => {
    setTechnicalSkills((prev) => prev.filter((item) => item !== sk));
    setSkillConfidence((prev) => {
      const copy = { ...prev };
      delete copy[sk];
      return copy;
    });
  };

  const addAltRole = (raw: string) => {
    const clean = raw.trim();
    if (!clean || alternativeRoles.includes(clean) || alternativeRoles.length >= 6) return;
    setAlternativeRoles((prev) => [...prev, clean]);
    setAltRoleInput('');
  };

  const addInterestTag = (raw: string) => {
    const clean = raw.trim();
    if (!clean || interests.includes(clean) || interests.length >= 20) return;
    setInterests((prev) => [...prev, clean]);
    setInterestInput('');
  };

  const validateStep = (s: number): boolean => {
    setFormError(null);
    if (s === 1) {
      if (name.trim().length < 2) {
        setFormError('Please enter your full name.');
        return false;
      }
      if (careerGoal.trim().length < 2) {
        setFormError('Please enter your primary target role.');
        return false;
      }
    }
    if (s === 2) {
      if (college.trim().length < 2) {
        setFormError('Please enter your college or university name.');
        return false;
      }
    }
    if (s === 3) {
      if (technicalSkills.length === 0) {
        setFormError('Add at least one technical skill so CareerOS can detect role gaps.');
        return false;
      }
    }
    return true;
  };

  const goNextStep = () => {
    if (!validateStep(step)) return;
    setStep((prev) => Math.min(4, prev + 1));
  };

  const handleGenerateFirst7Days = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep(1) || !validateStep(2) || !validateStep(3)) return;

    const input: Omit<StudentProfile, 'userId' | 'readinessScore' | 'createdAt' | 'updatedAt'> = {
      name: name.trim(),
      college: college.trim(),
      degree: degree.trim() || 'B.Tech',
      branch: branch.trim() || 'Computer Science',
      academicYear,
      graduationTimeline: graduationTimeline.trim(),
      technicalSkills,
      skillConfidence,
      interests: interests.length > 0 ? interests : ['Software Engineering'],
      careerGoal: careerGoal.trim(),
      alternativeRoles,
      goalType,
      weeklyLearningHours,
      learningStyle,
      preferredLocation: preferredLocation.trim(),
      existingProjects: existingProjects.trim(),
      githubUrl: githubUrl.trim(),
      resumeSummary: resumeSummary.trim(),
      experienceLevel,
    };

    const tempProfile: StudentProfile = {
      ...input,
      userId: user?.uid || 'pending',
      readinessScore: 48,
    };

    setPendingProfileInput(input);
    setSubmitting(true);
    setFormError(null);
    setPlanNotice(null);

    try {
      const [planOutcome, diagOutcome] = await Promise.allSettled([
        generateFirst7Days(tempProfile, { isDemoMode }),
        typeof generateCareerDiagnosis === 'function'
          ? generateCareerDiagnosis(tempProfile, { isDemoMode })
          : Promise.resolve(buildDefaultCareerDiagnosis(tempProfile)),
      ]);

      if (planOutcome.status === 'fulfilled') {
        setPlanSummary(planOutcome.value.planSummary);
        setGeneratedPlan(planOutcome.value.days.slice(0, 7).map((d) => ({ ...d, completed: false })));
      } else {
        setPlanSummary(
          `Personalized baseline 7-day launch plan paced at ${weeklyLearningHours} hrs/week toward ${input.careerGoal}.`
        );
        setPlanNotice(
          'Generated using your local CareerOS template because live AI was unreachable or unconfigured. You can regenerate anytime inside the dashboard.'
        );
        setGeneratedPlan(buildDefaultFirst7Days(tempProfile));
      }

      if (diagOutcome.status === 'fulfilled' && diagOutcome.value) {
        setDiagnosisReport(diagOutcome.value);
      } else {
        setDiagnosisReport(buildDefaultCareerDiagnosis(tempProfile));
      }

      setStep(5);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegenerateDiagnosis = async () => {
    if (!pendingProfileInput) return;
    setRegeneratingDiagnosis(true);
    const updatedProfile: StudentProfile = {
      ...pendingProfileInput,
      careerGoal: diagnosisReport?.recommendedTargetRole || pendingProfileInput.careerGoal,
      userId: user?.uid || 'pending',
      readinessScore: diagnosisReport?.currentReadinessScore ?? 48,
    };
    try {
      const next =
        typeof generateCareerDiagnosis === 'function'
          ? await generateCareerDiagnosis(updatedProfile, { isDemoMode })
          : buildDefaultCareerDiagnosis(updatedProfile);
      setDiagnosisReport(next);
    } catch {
      setDiagnosisReport(buildDefaultCareerDiagnosis(updatedProfile));
    } finally {
      setRegeneratingDiagnosis(false);
    }
  };

  const handleResumeFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      if (text.trim()) {
        setResumeSummary(text.trim().slice(0, 3500));
      }
    } catch {
      setFormError('Could not read selected file. Paste your resume text directly instead.');
    }
  };

  const handleFinalizeWorkspace = async () => {
    if (!pendingProfileInput) return;
    setSubmitting(true);
    setFormError(null);
    try {
      const finalRole = diagnosisReport?.recommendedTargetRole?.trim() || pendingProfileInput.careerGoal;
      await saveOnboardingProfile({
        ...pendingProfileInput,
        careerGoal: finalRole,
        first7DaysPlan: generatedPlan || undefined,
        careerDiagnosis: diagnosisReport || undefined,
      });
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch {
        // Ignore
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save profile.');
    } finally {
      setSubmitting(false);
    }
  };

  // Auth screen when user is not yet signed in
  if (!user && !needsOnboarding) {
    return (
      <div className="min-h-screen bg-[#080D1A] text-slate-100 flex flex-col justify-center items-center p-6">
        <div className="w-full max-w-md space-y-6">
          <button
            type="button"
            onClick={onBackToLanding}
            className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to CareerOS
          </button>

          <div className="glass-elevated rounded-2xl p-8 space-y-6">
            <div className="space-y-2">
              <span className="font-display text-2xl font-bold text-white block">CareerOS</span>
              <h1 className="font-display text-xl font-semibold text-white">
                Sign in or create your student workspace
              </h1>
              <p className="text-sm text-slate-300 leading-relaxed">
                Sign in with Google to save your Career DNA, adaptive weekly plan, projects, and AI conversations securely in Cloud Firestore.
              </p>
            </div>

            {(authError || formError) && (
              <div
                role="alert"
                className="rounded-lg bg-rose-950/60 border border-rose-500/40 px-4 py-3 text-sm text-rose-200"
              >
                {formError || authError}
              </div>
            )}

            <div className="space-y-3">
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={signingIn}
                className="w-full inline-flex items-center justify-center gap-3 px-5 py-3 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-sm font-semibold text-white transition-colors"
              >
                {signingIn ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="currentColor"
                      d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                    />
                  </svg>
                )}
                Continue with Google
              </button>

              <div className="relative flex py-2 items-center">
                <div className="flex-grow border-t border-slate-800" />
                <span className="shrink mx-3 text-xs text-slate-500">or explore immediately</span>
                <div className="flex-grow border-t border-slate-800" />
              </div>

              <button
                type="button"
                onClick={() => enterDemoMode()}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg border border-slate-700 hover:border-blue-500/50 bg-slate-900/70 text-sm font-medium text-slate-200 transition-colors"
              >
                <Sparkles className="w-4 h-4 text-blue-400" aria-hidden="true" />
                Try Interactive Demo (Sample Profile)
              </button>
              <p className="text-xs text-slate-400 text-center">
                Any edits you make in Demo Mode can be saved directly to your Google account when you sign in later.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Step 5: Personalized "First 7 Days" plan review
  if (step === 5 && generatedPlan) {
    return (
      <div className="min-h-screen bg-[#080D1A] text-slate-100 py-10 px-6">
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-emerald-400">Your Plan Is Ready</p>
              <h1 className="font-display text-2xl md:text-3xl font-bold text-white mt-1">
                Your Personalized First 7 Days
              </h1>
              <p className="text-sm text-slate-300 mt-1">{planSummary}</p>
            </div>
            <button
              type="button"
              onClick={() => setStep(4)}
              className="text-xs font-medium text-slate-400 hover:text-white border border-slate-700 px-3 py-1.5 rounded-lg"
            >
              Edit Profile
            </button>
          </div>

          {planNotice && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-950/30 p-3.5 text-xs text-amber-200 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{planNotice}</span>
            </div>
          )}

          {formError && (
            <div role="alert" className="rounded-lg bg-rose-950/60 border border-rose-500/40 px-4 py-3 text-sm text-rose-200">
              {formError}
            </div>
          )}

          {diagnosisReport && (
            <section
              aria-label="Career Diagnosis Report"
              className="glass-elevated rounded-2xl p-6 space-y-4 border border-blue-500/35"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-blue-400">Personalized Career Diagnosis Report</p>
                  <h2 className="font-display text-lg font-bold text-white mt-0.5">
                    Baseline Readiness &amp; Execution Diagnosis
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={handleRegenerateDiagnosis}
                  disabled={regeneratingDiagnosis}
                  className="px-3 py-1.5 rounded-lg border border-slate-700 hover:border-blue-500/50 text-xs font-medium text-slate-200 disabled:opacity-60"
                >
                  {regeneratingDiagnosis ? 'Regenerating...' : 'Regenerate Diagnosis'}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label htmlFor="diag-role" className="block text-xs text-slate-400 mb-1">
                    Recommended Target Role (Editable)
                  </label>
                  <input
                    id="diag-role"
                    type="text"
                    value={diagnosisReport.recommendedTargetRole}
                    onChange={(e) =>
                      setDiagnosisReport((prev) =>
                        prev ? { ...prev, recommendedTargetRole: e.target.value } : prev
                      )
                    }
                    className="w-full px-3 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div className="rounded-lg bg-slate-950/60 border border-slate-800 px-3.5 py-2 flex flex-col justify-center">
                  <span className="text-[11px] text-slate-400">Baseline Score &amp; Timeline</span>
                  <span className="font-mono text-base font-bold text-white tabular-nums">
                    {diagnosisReport.currentReadinessScore}/100 · {diagnosisReport.estimatedTimeToInternshipReady}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="rounded-xl bg-slate-950/60 border border-slate-800 p-3.5 space-y-2">
                  <p className="font-semibold text-white">Top 3 Priority Skill Gaps</p>
                  <ul className="space-y-1.5">
                    {diagnosisReport.top3SkillGaps.slice(0, 3).map((gap) => (
                      <li key={gap.skill} className="text-slate-300">
                        <span className="font-medium text-amber-300">{gap.skill}</span> ({gap.priority}):{' '}
                        {gap.whyItMatters}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl bg-slate-950/60 border border-slate-800 p-3.5 space-y-2">
                  <p className="font-semibold text-white">Recommended First Project</p>
                  <p className="text-blue-300 font-medium">{diagnosisReport.recommendedFirstProject.title}</p>
                  <p className="text-slate-300">{diagnosisReport.recommendedFirstProject.summary}</p>
                  <p className="text-emerald-300">
                    Proof created: {diagnosisReport.recommendedFirstProject.proofCreated}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-slate-400 block mb-1">Strongest Existing Skills</span>
                  <p className="text-slate-200">
                    {diagnosisReport.strongestExistingSkills.join(' · ') || technicalSkills.join(' · ')}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400 block mb-1">Main Risks / Blockers</span>
                  <p className="text-slate-200">{diagnosisReport.mainRisksOrBlockers.join(' · ')}</p>
                </div>
              </div>

              <div className="rounded-lg bg-slate-950/50 border border-slate-800/80 px-3.5 py-2.5 text-xs text-slate-300">
                <span className="font-semibold text-white">Why this recommendation? </span>
                {diagnosisReport.whyThisRecommendation}
              </div>
            </section>
          )}

          <div className="space-y-3">
            {generatedPlan.map((item) => (
              <div key={item.day} className="glass-surface rounded-xl p-4 flex items-start gap-4">
                <div className="w-10 h-10 rounded-lg bg-blue-600/20 border border-blue-500/40 flex items-center justify-center font-mono text-xs font-bold text-blue-300 shrink-0 tabular-nums">
                  D{item.day}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-white">{item.title}</h2>
                    <span className="font-mono text-xs text-slate-400 tabular-nums">
                      ~{item.estimatedMinutes} min
                    </span>
                  </div>
                  <p className="text-xs text-slate-300">{item.reason}</p>
                  <p className="text-xs text-emerald-300">
                    Done when: {item.completionCriteria}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <p className="text-xs text-slate-400">
              AI-generated plan — review before using. Fully editable inside your workspace.
            </p>
            <button
              type="button"
              onClick={handleFinalizeWorkspace}
              disabled={submitting}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-sm font-semibold text-white transition-colors"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Saving to Firestore...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  Launch My CareerOS Workspace
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const progressPct = Math.round((step / 4) * 100);
  const stepMeta = [
    {
      num: 1,
      label: 'Goal & Direction',
      why: 'Knowing your primary role, backup tracks, and goal type lets CareerOS score skill gaps against real hiring bars.',
    },
    {
      num: 2,
      label: 'Education & Weekly Pace',
      why: 'Your graduation timeline and weekly hours ensure milestones fit your semester load without burnout.',
    },
    {
      num: 3,
      label: 'Skills & Confidence',
      why: 'Self-rating confidence (1–5) helps us distinguish fluent tools from topics that need hands-on project proof.',
    },
    {
      num: 4,
      label: 'Proof & Portfolio',
      why: 'Linking past projects and GitHub lets the AI audit your existing evidence instead of starting from zero.',
    },
  ][step - 1];

  return (
    <div className="min-h-screen bg-[#080D1A] text-slate-100 py-10 px-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-blue-400">
              Step {step} of 4 · {stepMeta.label} (~2–3 min total)
            </p>
            <h1 className="font-display text-2xl md:text-3xl font-bold text-white mt-1">
              Build your CareerOS execution plan
            </h1>
          </div>
          <button
            type="button"
            onClick={() => logout()}
            className="text-sm text-slate-400 hover:text-white transition-colors whitespace-nowrap"
          >
            Sign out
          </button>
        </div>

        {/* Progress Bar */}
        <div className="space-y-2">
          <div
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Onboarding progress"
            className="h-2 rounded-full bg-slate-900 border border-slate-800 overflow-hidden"
          >
            <div
              className="h-full bg-gradient-to-r from-blue-600 to-violet-500 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="text-xs text-slate-400">
            <strong className="text-slate-200 font-medium">Why we ask:</strong> {stepMeta.why}
          </p>
        </div>

        <form onSubmit={handleGenerateFirst7Days} className="glass-surface rounded-2xl p-6 md:p-8 space-y-6">
          {formError && (
            <div role="alert" className="rounded-lg bg-rose-950/60 border border-rose-500/40 px-4 py-3 text-sm text-rose-200">
              {formError}
            </div>
          )}

          {/* STEP 1: Target Role, Alternative Roles, Goal Type */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <label htmlFor="ob-name" className="block text-sm font-medium text-slate-200 mb-1.5">
                  Full Name *
                </label>
                <input
                  id="ob-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Aarav Mehta"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label htmlFor="ob-goal" className="block text-sm font-medium text-slate-200 mb-1.5">
                  Primary Target Role *
                </label>
                <input
                  id="ob-goal"
                  type="text"
                  required
                  value={careerGoal}
                  onChange={(e) => setCareerGoal(e.target.value)}
                  placeholder="e.g., AI Engineer, Full-Stack Developer, Data Analyst"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <span className="block text-sm font-medium text-slate-200 mb-1.5">
                  Primary Career Objective *
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {GOAL_TYPES.map((gt) => (
                    <button
                      key={gt}
                      type="button"
                      onClick={() => setGoalType(gt)}
                      className={`py-2.5 px-3 rounded-lg text-xs font-medium border transition-colors ${
                        goalType === gt
                          ? 'bg-blue-600/25 border-blue-500 text-white'
                          : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:text-white'
                      }`}
                    >
                      {gt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="ob-alt" className="block text-sm font-medium text-slate-200">
                  Alternative Roles (Optional backup tracks)
                </label>
                <div className="flex gap-2">
                  <input
                    id="ob-alt"
                    type="text"
                    value={altRoleInput}
                    onChange={(e) => setAltRoleInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addAltRole(altRoleInput);
                      }
                    }}
                    placeholder="e.g., ML Systems Engineer"
                    className="flex-1 px-3.5 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => addAltRole(altRoleInput)}
                    className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white"
                  >
                    Add
                  </button>
                </div>
                {alternativeRoles.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {alternativeRoles.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setAlternativeRoles((prev) => prev.filter((x) => x !== r))}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 border border-slate-700 text-xs text-slate-200"
                      >
                        {r}
                        <X className="w-3 h-3" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 2: Education, Graduation Timeline, Weekly Hours, Preferred Location */}
          {step === 2 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label htmlFor="ob-college" className="block text-sm font-medium text-slate-200 mb-1.5">
                  College / University *
                </label>
                <input
                  id="ob-college"
                  type="text"
                  required
                  value={college}
                  onChange={(e) => setCollege(e.target.value)}
                  placeholder="e.g., National Institute of Technology"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label htmlFor="ob-degree" className="block text-sm font-medium text-slate-200 mb-1.5">
                  Degree *
                </label>
                <input
                  id="ob-degree"
                  type="text"
                  required
                  value={degree}
                  onChange={(e) => setDegree(e.target.value)}
                  placeholder="e.g., B.Tech / B.S."
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label htmlFor="ob-branch" className="block text-sm font-medium text-slate-200 mb-1.5">
                  Branch / Major *
                </label>
                <input
                  id="ob-branch"
                  type="text"
                  required
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  placeholder="e.g., Computer Science"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label htmlFor="ob-year" className="block text-sm font-medium text-slate-200 mb-1.5">
                  Current Academic Year *
                </label>
                <select
                  id="ob-year"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value as AcademicYear)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
                >
                  {ACADEMIC_YEARS.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="ob-grad" className="block text-sm font-medium text-slate-200 mb-1.5">
                  Expected Graduation Timeline
                </label>
                <input
                  id="ob-grad"
                  type="text"
                  value={graduationTimeline}
                  onChange={(e) => setGraduationTimeline(e.target.value)}
                  placeholder="e.g., May 2027"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label htmlFor="ob-loc" className="block text-sm font-medium text-slate-200 mb-1.5">
                  Preferred Work Location
                </label>
                <input
                  id="ob-loc"
                  type="text"
                  value={preferredLocation}
                  onChange={(e) => setPreferredLocation(e.target.value)}
                  placeholder="e.g., Remote / Bengaluru / NYC"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="md:col-span-2">
                <div className="flex items-center justify-between text-sm font-medium text-slate-200 mb-1.5">
                  <label htmlFor="ob-hours">Weekly Career Prep Hours</label>
                  <span className="font-mono tabular-nums text-blue-300">{weeklyLearningHours} hrs / week</span>
                </div>
                <input
                  id="ob-hours"
                  type="range"
                  min={2}
                  max={40}
                  value={weeklyLearningHours}
                  onChange={(e) => setWeeklyLearningHours(Number(e.target.value))}
                  className="w-full accent-blue-500"
                />
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>2 hrs (Light semester)</span>
                  <span>12 hrs (Balanced)</span>
                  <span>40 hrs (Intensive break)</span>
                </div>
              </div>

              <div className="md:col-span-2">
                <span className="block text-sm font-medium text-slate-200 mb-1.5">
                  Preferred Learning Style
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {LEARNING_STYLES.map((style) => (
                    <button
                      key={style}
                      type="button"
                      onClick={() => setLearningStyle(style)}
                      className={`py-2 px-3 rounded-lg text-xs font-medium border transition-colors ${
                        learningStyle === style
                          ? 'bg-blue-600/25 border-blue-500 text-white'
                          : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:text-white'
                      }`}
                    >
                      {style}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Skills + Confidence + Experience + Interests */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <span className="block text-sm font-medium text-slate-200 mb-1.5">Experience Level *</span>
                <div className="grid grid-cols-3 gap-2">
                  {EXPERIENCE_LEVELS.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setExperienceLevel(lvl)}
                      className={`py-2 px-3 rounded-lg text-xs font-medium border transition-colors ${
                        experienceLevel === lvl
                          ? 'bg-blue-600/25 border-blue-500 text-white'
                          : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <label htmlFor="ob-skill" className="block text-sm font-medium text-slate-200">
                  Current Technical Skills &amp; Confidence (1–5) *
                </label>
                <div className="flex gap-2">
                  <input
                    id="ob-skill"
                    type="text"
                    value={skillInput}
                    onChange={(e) => setSkillInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addSkillTag(skillInput);
                      }
                    }}
                    placeholder="Type a skill and click Add"
                    className="flex-1 px-3.5 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => addSkillTag(skillInput)}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    Add
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {SKILL_PRESETS.filter((p) => !technicalSkills.includes(p)).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => addSkillTag(preset)}
                      className="text-xs px-2.5 py-1 rounded-md bg-slate-900 border border-slate-800 text-slate-400 hover:text-white transition-colors"
                    >
                      + {preset}
                    </button>
                  ))}
                </div>

                {technicalSkills.length > 0 && (
                  <div className="space-y-2 pt-2">
                    {technicalSkills.map((sk) => {
                      const conf = skillConfidence[sk] ?? 3;
                      return (
                        <div
                          key={sk}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-950/70 border border-slate-800 px-3 py-2"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-medium text-white">{sk}</span>
                            <button
                              type="button"
                              aria-label={`Remove ${sk}`}
                              onClick={() => removeSkillTag(sk)}
                              className="text-slate-500 hover:text-rose-300"
                            >
                              <X className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                          <div className="flex items-center gap-1" role="group" aria-label={`${sk} confidence level`}>
                            <span className="text-[11px] text-slate-400 mr-1">Confidence:</span>
                            {[1, 2, 3, 4, 5].map((n) => (
                              <button
                                key={n}
                                type="button"
                                onClick={() => setSkillConfidence((prev) => ({ ...prev, [sk]: n }))}
                                className={`w-6 h-6 rounded text-xs font-mono tabular-nums transition-colors ${
                                  conf === n
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                                }`}
                              >
                                {n}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <label htmlFor="ob-interest" className="block text-sm font-medium text-slate-200">
                  Career Interests
                </label>
                <div className="flex gap-2">
                  <input
                    id="ob-interest"
                    type="text"
                    value={interestInput}
                    onChange={(e) => setInterestInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addInterestTag(interestInput);
                      }
                    }}
                    placeholder="Add an interest domain"
                    className="flex-1 px-3.5 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => addInterestTag(interestInput)}
                    className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white"
                  >
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {INTEREST_PRESETS.filter((p) => !interests.includes(p)).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => addInterestTag(preset)}
                      className="text-xs px-2.5 py-1 rounded-md bg-slate-900 border border-slate-800 text-slate-400 hover:text-white"
                    >
                      + {preset}
                    </button>
                  ))}
                </div>
                {interests.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {interests.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setInterests((prev) => prev.filter((x) => x !== item))}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-violet-600/20 border border-violet-500/40 text-xs font-medium text-violet-200"
                      >
                        {item}
                        <X className="w-3 h-3" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 4: Existing Projects & GitHub */}
          {step === 4 && (
            <div className="space-y-5">
              <div>
                <label htmlFor="ob-github" className="block text-sm font-medium text-slate-200 mb-1.5">
                  GitHub Profile URL (Optional)
                </label>
                <input
                  id="ob-github"
                  type="url"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder="https://github.com/username"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label htmlFor="ob-projects" className="block text-sm font-medium text-slate-200 mb-1.5">
                  Existing Projects &amp; Experience (Optional)
                </label>
                <textarea
                  id="ob-projects"
                  rows={3}
                  value={existingProjects}
                  onChange={(e) => setExistingProjects(e.target.value)}
                  placeholder="Briefly describe projects, coursework, club leadership, or internships you already have..."
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="ob-resume" className="block text-sm font-medium text-slate-200">
                    Paste Resume or Import .txt / .md (Optional)
                  </label>
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-700 hover:border-blue-500/50 text-xs text-slate-300 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    Import Text Resume
                    <input
                      type="file"
                      accept=".txt,.md,text/plain,text/markdown"
                      onChange={handleResumeFileUpload}
                      className="sr-only"
                    />
                  </label>
                </div>
                <textarea
                  id="ob-resume"
                  rows={3}
                  value={resumeSummary}
                  onChange={(e) => setResumeSummary(e.target.value)}
                  placeholder="Paste your existing resume summary or bullet points so CareerOS can audit gaps without inventing claims..."
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="rounded-xl bg-slate-950/60 border border-slate-800 p-4 text-xs text-slate-300 space-y-1">
                <p className="font-medium text-white">Ready to generate your Career Diagnosis &amp; First 7 Days Plan</p>
                <p>
                  Targeting <strong className="text-blue-300">{careerGoal}</strong> ({goalType}) at{' '}
                  <strong className="text-white">{weeklyLearningHours} hrs/week</strong> ·{' '}
                  <strong className="text-white">{learningStyle}</strong> · {technicalSkills.length} listed skills.
                </p>
              </div>
            </div>
          )}

          {/* Navigation Controls */}
          <div className="flex items-center justify-between gap-3 pt-4 border-t border-slate-800">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((prev) => Math.max(1, prev - 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-700 hover:border-slate-500 text-sm font-medium text-slate-200 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                Back
              </button>
            ) : (
              <span className="text-xs text-slate-500">Draft autosaved locally</span>
            )}

            {step < 4 ? (
              <button
                type="button"
                onClick={goNextStep}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white transition-colors"
              >
                Continue
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-sm font-semibold text-white transition-colors"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    Building First 7 Days...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    Generate My 7-Day Plan
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </>
                )}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
