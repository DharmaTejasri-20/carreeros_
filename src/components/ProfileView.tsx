import React, { useState } from 'react';
import { Check, Loader2, Plus, X } from 'lucide-react';
import { useCareer } from '../context/CareerContext';
import type { AcademicYear, ExperienceLevel } from '../types/career';

export function ProfileView() {
  const { profile, updateProfileFields } = useCareer();
  const [name, setName] = useState(profile?.name || '');
  const [college, setCollege] = useState(profile?.college || '');
  const [degree, setDegree] = useState(profile?.degree || '');
  const [branch, setBranch] = useState(profile?.branch || '');
  const [academicYear, setAcademicYear] = useState<AcademicYear>(profile?.academicYear || '3rd Year');
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(profile?.experienceLevel || 'Intermediate');
  const [careerGoal, setCareerGoal] = useState(profile?.careerGoal || '');
  const [technicalSkills, setTechnicalSkills] = useState<string[]>(profile?.technicalSkills || []);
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
        experienceLevel,
        careerGoal: careerGoal.trim(),
        technicalSkills,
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
        <h1 className="font-display text-2xl font-bold text-white">Student Profile & Career DNA</h1>
        <p className="text-sm text-slate-400 mt-1">
          Every CareerOS module and your AI Career Agent read directly from this shared profile.
        </p>
      </div>

      <form onSubmit={handleSave} className="glass-surface rounded-2xl p-6 space-y-5">
        {errorMsg && (
          <div className="rounded-lg bg-rose-950/60 border border-rose-500/40 px-4 py-3 text-sm text-rose-200">
            {errorMsg}
          </div>
        )}
        {savedMsg && (
          <div className="rounded-lg bg-emerald-950/60 border border-emerald-500/40 px-4 py-3 text-sm text-emerald-200">
            {savedMsg}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">College</label>
            <input
              type="text"
              value={college}
              onChange={(e) => setCollege(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Degree</label>
            <input
              type="text"
              value={degree}
              onChange={(e) => setDegree(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Branch</label>
            <input
              type="text"
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Academic Year</label>
            <select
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
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Experience Level</label>
            <select
              value={experienceLevel}
              onChange={(e) => setExperienceLevel(e.target.value as ExperienceLevel)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            >
              {(['Beginner', 'Intermediate', 'Advanced'] as ExperienceLevel[]).map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">Target Career Goal</label>
          <input
            type="text"
            value={careerGoal}
            onChange={(e) => setCareerGoal(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
          />
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-medium text-slate-300">Technical Skills</label>
          <div className="flex gap-2">
            <input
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
                  setSkillInput('');
                }
              }}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {technicalSkills.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setTechnicalSkills((p) => p.filter((x) => x !== s))}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-600/20 border border-blue-500/40 text-xs text-blue-200"
              >
                {s} <X className="w-3 h-3" />
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-medium text-slate-300">Interests</label>
          <div className="flex gap-2">
            <input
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
              <Plus className="w-3.5 h-3.5" /> Add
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
                {i} <X className="w-3 h-3" />
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">Existing Projects</label>
          <textarea
            rows={3}
            value={existingProjects}
            onChange={(e) => setExistingProjects(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-sm font-semibold text-white"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            Save Profile Changes
          </button>
        </div>
      </form>
    </div>
  );
}
