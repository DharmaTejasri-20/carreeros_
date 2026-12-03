import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Loader2, Plus, Sparkles, X } from 'lucide-react';
import { useCareer } from '../context/CareerContext';
import type { AcademicYear, ExperienceLevel } from '../types/career';

interface AuthOnboardingProps {
  onBackToLanding: () => void;
}

const ACADEMIC_YEARS: AcademicYear[] = ['1st Year', '2nd Year', '3rd Year', '4th Year', 'Graduate'];
const EXPERIENCE_LEVELS: ExperienceLevel[] = ['Beginner', 'Intermediate', 'Advanced'];
const SKILL_PRESETS = ['Python', 'TypeScript', 'React', 'SQL', 'PyTorch', 'Node.js', 'Docker', 'Git', 'C++'];
const INTEREST_PRESETS = ['AI Engineering', 'Full-Stack Web', 'LLM Agents', 'Data Science', 'Cloud Systems', 'Product Engineering'];

export function AuthOnboarding({ onBackToLanding }: AuthOnboardingProps) {
  const {
    user,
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

  // Onboarding questionnaire fields
  const [name, setName] = useState(user?.displayName || '');
  const [college, setCollege] = useState('');
  const [degree, setDegree] = useState('B.Tech');
  const [branch, setBranch] = useState('Computer Science & Engineering');
  const [academicYear, setAcademicYear] = useState<AcademicYear>('3rd Year');
  const [technicalSkills, setTechnicalSkills] = useState<string[]>(['Python', 'React', 'SQL']);
  const [skillInput, setSkillInput] = useState('');
  const [interests, setInterests] = useState<string[]>(['AI Engineering', 'LLM Agents']);
  const [interestInput, setInterestInput] = useState('');
  const [careerGoal, setCareerGoal] = useState('I want to become an AI Engineer');
  const [existingProjects, setExistingProjects] = useState('');
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>('Intermediate');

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
    setSkillInput('');
  };

  const addInterestTag = (raw: string) => {
    const clean = raw.trim();
    if (!clean || interests.includes(clean) || interests.length >= 20) return;
    setInterests((prev) => [...prev, clean]);
    setInterestInput('');
  };

  const handleOnboardingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (name.trim().length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (college.trim().length < 2) {
      setFormError('Please enter your college or university name.');
      return;
    }
    if (careerGoal.trim().length < 3) {
      setFormError('Please enter your target career goal.');
      return;
    }
    if (technicalSkills.length === 0) {
      setFormError('Add at least one technical skill to initialize your Career DNA.');
      return;
    }

    setSubmitting(true);
    try {
      await saveOnboardingProfile({
        name: name.trim(),
        college: college.trim(),
        degree: degree.trim() || 'B.Tech',
        branch: branch.trim() || 'Computer Science',
        academicYear,
        technicalSkills,
        interests: interests.length > 0 ? interests : ['Software Engineering'],
        careerGoal: careerGoal.trim(),
        existingProjects: existingProjects.trim(),
        experienceLevel,
      });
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
            <ArrowLeft className="w-4 h-4" />
            Back to CareerOS
          </button>

          <div className="glass-elevated rounded-2xl p-8 space-y-6">
            <div className="space-y-2">
              <span className="font-display text-2xl font-bold text-white block">CareerOS</span>
              <h1 className="font-display text-xl font-semibold text-white">
                Sign in or create your student workspace
              </h1>
              <p className="text-sm text-slate-300 leading-relaxed">
                Authenticate with Google to sync your profile, adaptive roadmaps, projects, and AI conversations in Cloud Firestore.
              </p>
            </div>

            {(authError || formError) && (
              <div className="rounded-lg bg-rose-950/60 border border-rose-500/40 px-4 py-3 text-sm text-rose-200">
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
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="currentColor"
                      d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                    />
                  </svg>
                )}
                Continue with Google (Firebase Auth)
              </button>

              <div className="relative flex py-2 items-center">
                <div className="flex-grow border-t border-slate-800" />
                <span className="shrink mx-3 text-xs text-slate-500">or try without signing in</span>
                <div className="flex-grow border-t border-slate-800" />
              </div>

              <button
                type="button"
                onClick={() => enterDemoMode()}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg border border-slate-700 hover:border-blue-500/50 bg-slate-900/70 text-sm font-medium text-slate-200 transition-colors"
              >
                <Sparkles className="w-4 h-4 text-blue-400" />
                Launch Interactive Demo Mode (AI Engineer)
              </button>
              <p className="text-xs text-slate-400 text-center">
                Demo Mode runs all real Gemini AI tools in a local sandbox. Sign in with Google anytime to persist data in Firestore.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Onboarding questionnaire for newly signed-in students
  return (
    <div className="min-h-screen bg-[#080D1A] text-slate-100 py-12 px-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-blue-400">Step 1 · Student Career DNA Setup</p>
            <h1 className="font-display text-2xl md:text-3xl font-bold text-white mt-1">
              Build your shared CareerOS profile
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

        <form onSubmit={handleOnboardingSubmit} className="glass-surface rounded-2xl p-6 md:p-8 space-y-6">
          {formError && (
            <div className="rounded-lg bg-rose-950/60 border border-rose-500/40 px-4 py-3 text-sm text-rose-200">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-medium text-slate-200 mb-1.5">Full Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Aarav Mehta"
                className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-200 mb-1.5">College / University *</label>
              <input
                type="text"
                required
                value={college}
                onChange={(e) => setCollege(e.target.value)}
                placeholder="e.g., National Institute of Technology"
                className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-200 mb-1.5">Degree *</label>
              <input
                type="text"
                required
                value={degree}
                onChange={(e) => setDegree(e.target.value)}
                placeholder="e.g., B.Tech / B.S."
                className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-200 mb-1.5">Branch / Major *</label>
              <input
                type="text"
                required
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                placeholder="e.g., Computer Science"
                className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-200 mb-1.5">Current Academic Year *</label>
              <select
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
              <label className="block text-sm font-medium text-slate-200 mb-1.5">Experience Level *</label>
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
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-200 mb-1.5">
              Target Career Goal *
            </label>
            <input
              type="text"
              required
              value={careerGoal}
              onChange={(e) => setCareerGoal(e.target.value)}
              placeholder="e.g., I want to become an AI Engineer"
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          {/* Technical Skills */}
          <div className="space-y-2.5">
            <label className="block text-sm font-medium text-slate-200">Technical Skills *</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addSkillTag(skillInput);
                  }
                }}
                placeholder="Type a skill and press Add"
                className="flex-1 px-3.5 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
              />
              <button
                type="button"
                onClick={() => addSkillTag(skillInput)}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {SKILL_PRESETS.filter((p) => !technicalSkills.includes(p)).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => addSkillTag(preset)}
                  className="text-xs px-2.5 py-1 rounded-md bg-slate-900 border border-slate-800 text-slate-400 hover:text-white hover:border-slate-600 transition-colors"
                >
                  + {preset}
                </button>
              ))}
            </div>
            {technicalSkills.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {technicalSkills.map((sk) => (
                  <button
                    key={sk}
                    type="button"
                    onClick={() => setTechnicalSkills((prev) => prev.filter((item) => item !== sk))}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-600/20 border border-blue-500/40 text-xs font-medium text-blue-200"
                  >
                    {sk}
                    <X className="w-3 h-3" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Interests */}
          <div className="space-y-2.5">
            <label className="block text-sm font-medium text-slate-200">Career Interests</label>
            <div className="flex gap-2">
              <input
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
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {INTEREST_PRESETS.filter((p) => !interests.includes(p)).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => addInterestTag(preset)}
                  className="text-xs px-2.5 py-1 rounded-md bg-slate-900 border border-slate-800 text-slate-400 hover:text-white transition-colors"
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
                    <X className="w-3 h-3" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-200 mb-1.5">
              Existing Projects (Optional)
            </label>
            <textarea
              rows={3}
              value={existingProjects}
              onChange={(e) => setExistingProjects(e.target.value)}
              placeholder="Briefly describe any projects, coursework, or hackathons you have already built..."
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-800">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-sm font-semibold text-white transition-colors"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving Career DNA...
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  Save & Launch CareerOS
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
