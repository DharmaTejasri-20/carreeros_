import React, { useState } from 'react';
import { Bell, Check, Loader2, Plus, X } from 'lucide-react';
import { useCareer } from '../context/CareerContext';
import { DEFAULT_NOTIFICATION_PREFERENCES } from '../lib/demoSeed';
import type {
  AcademicYear,
  CareerGoalType,
  ExperienceLevel,
  LearningStyle,
  NotificationPreferences,
} from '../types/career';

const LEARNING_STYLE_OPTIONS: LearningStyle[] = [
  'Hands-on Projects',
  'Structured Courses',
  'Reading & Docs',
  'Guided Practice',
];

const NOTIFICATION_LABELS: Array<{ key: keyof NotificationPreferences; label: string; desc: string }> = [
  { key: 'dailyActionReminders', label: 'Daily Action Reminders', desc: 'Surface today’s top task in Notification Center.' },
  { key: 'roadmapMilestones', label: 'Roadmap Milestone Alerts', desc: 'Highlight active weekly deliverable checkpoints.' },
  { key: 'applicationDeadlines', label: 'Application & Event Deadlines', desc: 'Warn when saved hackathon or job deadlines approach.' },
  { key: 'interviewPreparation', label: 'Interview Preparation Reminders', desc: 'Nudge mock practice for Applied/Interviewing jobs.' },
  { key: 'weeklyReviewSummary', label: 'Weekly Progress Review Summary', desc: 'Remind you to run your weekly reflection & proof audit.' },
  { key: 'staleOpportunityReminders', label: 'Saved Opportunity Follow-ups', desc: 'Remind you when saved opportunities wait idle.' },
  { key: 'missedTaskRecovery', label: 'Missed-Task Recovery Prompts', desc: 'Offer gentle 10-minute restart steps when tasks pause.' },
];

export function ProfileView() {
  const { profile, updateProfileFields } = useCareer();
  const [name, setName] = useState(profile?.name || '');
  const [college, setCollege] = useState(profile?.college || '');
  const [degree, setDegree] = useState(profile?.degree || '');
  const [branch, setBranch] = useState(profile?.branch || '');
  const [academicYear, setAcademicYear] = useState<AcademicYear>(profile?.academicYear || '3rd Year');
  const [graduationTimeline, setGraduationTimeline] = useState(profile?.graduationTimeline || '');
  const [academicPerformance, setAcademicPerformance] = useState(profile?.academicPerformance || '');
  const [placementTimeline, setPlacementTimeline] = useState(profile?.placementTimeline || '');
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(
    profile?.experienceLevel || 'Intermediate'
  );
  const [careerGoal, setCareerGoal] = useState(profile?.careerGoal || '');
  const [goalType, setGoalType] = useState<CareerGoalType>(profile?.goalType || 'Internship');
  const [weeklyLearningHours, setWeeklyLearningHours] = useState<number>(
    profile?.weeklyLearningHours ?? 10
  );
  const [learningStyle, setLearningStyle] = useState<LearningStyle>(
    profile?.learningStyle || 'Hands-on Projects'
  );
  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPreferences>({
    ...DEFAULT_NOTIFICATION_PREFERENCES,
    ...(profile?.notificationPreferences || {}),
  });
  const [preferredLocation, setPreferredLocation] = useState(profile?.preferredLocation || '');
  const [alternativeRoles, setAlternativeRoles] = useState<string[]>(
    profile?.alternativeRoles || []
  );
  const [altInput, setAltInput] = useState('');
  const [technicalSkills, setTechnicalSkills] = useState<string[]>(profile?.technicalSkills || []);
  const [nonTechnicalSkills, setNonTechnicalSkills] = useState<string[]>(
    profile?.nonTechnicalSkills || []
  );
  const [nonTechInput, setNonTechInput] = useState('');
  const [certifications, setCertifications] = useState<string[]>(profile?.certifications || []);
  const [certInput, setCertInput] = useState('');
  const [skillConfidence, setSkillConfidence] = useState<Record<string, number>>(
    profile?.skillConfidence || {}
  );
  const [skillInput, setSkillInput] = useState('');
  const [interests, setInterests] = useState<string[]>(profile?.interests || []);
  const [interestInput, setInterestInput] = useState('');
  const [existingProjects, setExistingProjects] = useState(profile?.existingProjects || '');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!profile) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSavedMsg(null);
    if (!name.trim() || !college.trim() || !careerGoal.trim()) {
      setErrorMsg('Name, college, and career goal are required.');
      return;
    }
    setSaving(true);
    try {
      await updateProfileFields({
        name: name.trim(),
        college: college.trim(),
        degree: degree.trim(),
        branch: branch.trim(),
        academicYear,
        graduationTimeline: graduationTimeline.trim(),
        academicPerformance: academicPerformance.trim(),
        placementTimeline: placementTimeline.trim(),
        experienceLevel,
        careerGoal: careerGoal.trim(),
        goalType,
        weeklyLearningHours,
        learningStyle,
        notificationPreferences: notificationPrefs,
        preferredLocation: preferredLocation.trim(),
        alternativeRoles,
        technicalSkills,
        nonTechnicalSkills,
        certifications,
        skillConfidence,
        interests,
        existingProjects: existingProjects.trim(),
      });
      setSavedMsg('Shared CareerOS profile updated across all 8 modules.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Student Profile &amp; Career DNA</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Every CareerOS module and your AI Career Agent read directly from this shared profile.
        </p>
      </div>

      <form onSubmit={handleSave} className="glass-surface rounded-2xl p-6 space-y-5">
        {errorMsg && (
          <div role="alert" className="rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-500/40 px-4 py-3 text-sm text-rose-700 dark:text-rose-200">
            {errorMsg}
          </div>
        )}
        {savedMsg && (
          <div role="status" className="rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-500/40 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-200">
            {savedMsg}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Full Name</label>
            <input
              id="prof-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 cos-input text-sm"
            />
          </div>
          <div>
            <label htmlFor="prof-college" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">College</label>
            <input
              id="prof-college"
              type="text"
              value={college}
              onChange={(e) => setCollege(e.target.value)}
              className="w-full px-3.5 py-2.5 cos-input text-sm"
            />
          </div>
          <div>
            <label htmlFor="prof-degree" className="block text-xs font-medium text-slate-300 mb-1.5">Degree</label>
            <input
              id="prof-degree"
              type="text"
              value={degree}
              onChange={(e) => setDegree(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
          </div>
          <div>
            <label htmlFor="prof-branch" className="block text-xs font-medium text-slate-300 mb-1.5">Branch</label>
            <input
              id="prof-branch"
              type="text"
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
          </div>
          <div>
            <label htmlFor="prof-year" className="block text-xs font-medium text-slate-300 mb-1.5">Academic Year</label>
            <select
              id="prof-year"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value as AcademicYear)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            >
              {(['1st Year', '2nd Year', '3rd Year', '4th Year', 'Graduate'] as AcademicYear[]).map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="prof-grad" className="block text-xs font-medium text-slate-300 mb-1.5">Graduation Timeline</label>
            <input
              id="prof-grad"
              type="text"
              value={graduationTimeline}
              onChange={(e) => setGraduationTimeline(e.target.value)}
              placeholder="e.g., May 2027"
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
          </div>
          <div>
            <label htmlFor="prof-gpa" className="block text-xs font-medium text-slate-300 mb-1.5">Academic Performance (CGPA / GPA)</label>
            <input
              id="prof-gpa"
              type="text"
              value={academicPerformance}
              onChange={(e) => setAcademicPerformance(e.target.value)}
              placeholder="e.g., 8.7 CGPA or 3.75/4.0 GPA"
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
          </div>
          <div>
            <label htmlFor="prof-placement" className="block text-xs font-medium text-slate-300 mb-1.5">Placement / Internship Timeline</label>
            <input
              id="prof-placement"
              type="text"
              value={placementTimeline}
              onChange={(e) => setPlacementTimeline(e.target.value)}
              placeholder="e.g., Summer 2027 Internship Cycle"
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
          </div>
          <div>
            <label htmlFor="prof-exp" className="block text-xs font-medium text-slate-300 mb-1.5">Experience Level</label>
            <select
              id="prof-exp"
              value={experienceLevel}
              onChange={(e) => setExperienceLevel(e.target.value as ExperienceLevel)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            >
              {(['Beginner', 'Intermediate', 'Advanced'] as ExperienceLevel[]).map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="prof-goal-type" className="block text-xs font-medium text-slate-300 mb-1.5">Goal Type</label>
            <select
              id="prof-goal-type"
              value={goalType}
              onChange={(e) => setGoalType(e.target.value as CareerGoalType)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            >
              {(['Internship', 'Full-Time Job', 'Research / Grad School'] as CareerGoalType[]).map((gt) => (
                <option key={gt} value={gt}>{gt}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="prof-loc" className="block text-xs font-medium text-slate-300 mb-1.5">Preferred Location</label>
            <input
              id="prof-loc"
              type="text"
              value={preferredLocation}
              onChange={(e) => setPreferredLocation(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
          </div>
          <div>
            <label htmlFor="prof-hrs" className="block text-xs font-medium text-slate-300 mb-1.5">
              Weekly Learning Pace ({weeklyLearningHours} hrs/wk)
            </label>
            <input
              id="prof-hrs"
              type="range"
              min={2}
              max={40}
              value={weeklyLearningHours}
              onChange={(e) => setWeeklyLearningHours(Number(e.target.value))}
              className="w-full accent-blue-500 mt-2"
            />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="prof-style" className="block text-xs font-medium text-slate-300 mb-1.5">
              Preferred Learning Style
            </label>
            <select
              id="prof-style"
              value={learningStyle}
              onChange={(e) => setLearningStyle(e.target.value as LearningStyle)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            >
              {LEARNING_STYLE_OPTIONS.map((style) => (
                <option key={style} value={style}>
                  {style}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="prof-goal" className="block text-xs font-medium text-slate-300 mb-1.5">Target Career Goal</label>
          <input
            id="prof-goal"
            type="text"
            value={careerGoal}
            onChange={(e) => setCareerGoal(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="prof-alt" className="block text-xs font-medium text-slate-300">Alternative Roles</label>
          <div className="flex gap-2">
            <input
              id="prof-alt"
              type="text"
              value={altInput}
              onChange={(e) => setAltInput(e.target.value)}
              placeholder="Add backup role"
              className="flex-1 px-3 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
            <button
              type="button"
              onClick={() => {
                const v = altInput.trim();
                if (v && !alternativeRoles.includes(v)) {
                  setAlternativeRoles((p) => [...p, v]);
                  setAltInput('');
                }
              }}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Add
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {alternativeRoles.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setAlternativeRoles((p) => p.filter((x) => x !== r))}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 border border-slate-700 text-xs text-slate-200"
              >
                {r} <X className="w-3 h-3" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor="prof-skill" className="block text-xs font-medium text-slate-300">Technical Skills &amp; Confidence (1–5)</label>
          <div className="flex gap-2">
            <input
              id="prof-skill"
              type="text"
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              placeholder="Add skill"
              className="flex-1 px-3 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
            <button
              type="button"
              onClick={() => {
                const v = skillInput.trim();
                if (v && !technicalSkills.includes(v)) {
                  setTechnicalSkills((p) => [...p, v]);
                  setSkillConfidence((prev) => ({ ...prev, [v]: 3 }));
                  setSkillInput('');
                }
              }}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Add
            </button>
          </div>
          <div className="space-y-1.5">
            {technicalSkills.map((s) => (
              <div
                key={s}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-950/60 border border-slate-800 text-xs"
              >
                <button
                  type="button"
                  onClick={() => setTechnicalSkills((p) => p.filter((x) => x !== s))}
                  className="inline-flex items-center gap-1.5 text-blue-200 hover:text-rose-300"
                >
                  {s} <X className="w-3 h-3" aria-hidden="true" />
                </button>
                <div className="flex items-center gap-1">
                  <span className="text-slate-400 mr-1">Confidence:</span>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setSkillConfidence((prev) => ({ ...prev, [s]: n }))}
                      className={`w-6 h-6 rounded font-mono tabular-nums ${
                        (skillConfidence[s] ?? 3) === n
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-900 text-slate-400 border border-slate-800'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor="prof-int" className="block text-xs font-medium text-slate-300">Interests</label>
          <div className="flex gap-2">
            <input
              id="prof-int"
              type="text"
              value={interestInput}
              onChange={(e) => setInterestInput(e.target.value)}
              placeholder="Add interest"
              className="flex-1 px-3 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
            <button
              type="button"
              onClick={() => {
                const v = interestInput.trim();
                if (v && !interests.includes(v)) {
                  setInterests((p) => [...p, v]);
                  setInterestInput('');
                }
              }}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Add
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {interests.map((i) => (
              <button
                key={i}
                type="button"
                onClick={() => setInterests((p) => p.filter((x) => x !== i))}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-violet-600/20 border border-violet-500/40 text-xs text-violet-200"
              >
                {i} <X className="w-3 h-3" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor="prof-soft-skill" className="block text-xs font-medium text-slate-300">Non-Technical &amp; Communication Skills</label>
          <div className="flex gap-2">
            <input
              id="prof-soft-skill"
              type="text"
              value={nonTechInput}
              onChange={(e) => setNonTechInput(e.target.value)}
              placeholder="e.g., Technical Writing, Team Leadership"
              className="flex-1 px-3 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
            <button
              type="button"
              onClick={() => {
                const v = nonTechInput.trim();
                if (v && !nonTechnicalSkills.includes(v)) {
                  setNonTechnicalSkills((p) => [...p, v]);
                  setNonTechInput('');
                }
              }}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Add
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {nonTechnicalSkills.map((sk) => (
              <button
                key={sk}
                type="button"
                onClick={() => setNonTechnicalSkills((p) => p.filter((x) => x !== sk))}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-cyan-500/15 border border-cyan-500/40 text-xs text-cyan-200"
              >
                {sk} <X className="w-3 h-3" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor="prof-cert" className="block text-xs font-medium text-slate-300">Certifications</label>
          <div className="flex gap-2">
            <input
              id="prof-cert"
              type="text"
              value={certInput}
              onChange={(e) => setCertInput(e.target.value)}
              placeholder="e.g., AWS Cloud Practitioner, DeepLearning.AI"
              className="flex-1 px-3 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
            <button
              type="button"
              onClick={() => {
                const v = certInput.trim();
                if (v && !certifications.includes(v)) {
                  setCertifications((p) => [...p, v]);
                  setCertInput('');
                }
              }}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Add
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {certifications.map((cert) => (
              <button
                key={cert}
                type="button"
                onClick={() => setCertifications((p) => p.filter((x) => x !== cert))}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-200"
              >
                {cert} <X className="w-3 h-3" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="prof-proj" className="block text-xs font-medium text-slate-300 mb-1.5">Existing Projects</label>
          <textarea
            id="prof-proj"
            rows={3}
            value={existingProjects}
            onChange={(e) => setExistingProjects(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
          />
        </div>

        {/* User-Controlled Notification Preferences */}
        <div className="pt-4 border-t border-slate-800 space-y-3">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-blue-400" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-white">Notification Preferences</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {NOTIFICATION_LABELS.map((item) => (
              <label
                key={item.key}
                className="flex items-start gap-2.5 rounded-lg border border-slate-800 bg-slate-950/60 p-3 cursor-pointer hover:border-slate-700"
              >
                <input
                  type="checkbox"
                  checked={notificationPrefs[item.key]}
                  onChange={(e) =>
                    setNotificationPrefs((prev) => ({
                      ...prev,
                      [item.key]: e.target.checked,
                    }))
                  }
                  className="mt-0.5 accent-blue-500"
                />
                <div className="text-xs">
                  <span className="font-medium text-white block">{item.label}</span>
                  <span className="text-[11px] text-slate-400">{item.desc}</span>
                </div>
              </label>
            ))}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-sm font-semibold text-white"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Check className="w-4 h-4" aria-hidden="true" />}
            Save Profile Changes
          </button>
        </div>
      </form>
    </div>
  );
}
