import type {
  AchievementDoc,
  ApplicationDoc,
  CareerDiagnosisReport,
  CareerMilestoneStatus,
  CareerNotification,
  CareerRankMeta,
  ChecklistItem,
  ConversationMessageDoc,
  CourseDoc,
  First7DayItem,
  NotificationPreferences,
  OpportunityDoc,
  ProjectDoc,
  ProjectProofSignals,
  ReadinessDimensionDetail,
  ResumeVersion,
  RoadmapDoc,
  SkillDoc,
  StudentProfile,
  WeeklyChallenge,
  WeeklyReflectionEntry,
} from '../types/career';

export const READINESS_CATEGORY_EXPLANATIONS = {
  skills: 'Up to 30 pts: +5 pts per Acquired skill and +2 pts per In-Progress skill.',
  roadmap: 'Up to 25 pts: Proportional to completed Roadmap milestones plus verified daily actions.',
  projects:
    'Up to 25 pts: +10 pts per Showcased repo, +4 pts per active build, +2 pts per tracked project, and up to +4 pts for GitHub checklist checks.',
  identity: 'Up to 20 pts: Base 5 pts + LinkedIn (+4) + GitHub (+4) + Bio (+3) + Resume Draft (+4).',
} as const;

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  dailyActionReminders: true,
  roadmapMilestones: true,
  applicationDeadlines: true,
  interviewPreparation: true,
  weeklyReviewSummary: true,
  staleOpportunityReminders: true,
  missedTaskRecovery: true,
};

export function computeReadinessScoreBreakdown(params: {
  profile: StudentProfile | null;
  skills: SkillDoc[];
  roadmaps: RoadmapDoc[];
  projects: ProjectDoc[];
}): {
  total: number;
  skillsPoints: number;
  roadmapPoints: number;
  projectsPoints: number;
  identityPoints: number;
} {
  const { profile, skills, roadmaps, projects } = params;
  if (!profile) {
    return { total: 0, skillsPoints: 0, roadmapPoints: 0, projectsPoints: 0, identityPoints: 0 };
  }

  const acquiredCount = skills.filter((s) => s.status === 'Acquired').length;
  const inProgCount = skills.filter((s) => s.status === 'In Progress').length;
  const skillsPoints = Math.min(30, acquiredCount * 5 + inProgCount * 2);

  const roadmapProgress = roadmaps[0]?.progressPercent ?? 0;
  const completedDailyTasksCount = roadmaps[0]?.dailyTasks?.filter((t) => t.completed).length ?? 0;
  const roadmapPoints = Math.min(
    25,
    Math.round((roadmapProgress / 100) * 25) + Math.min(3, completedDailyTasksCount)
  );

  const showcasedCount = projects.filter((p) => p.status === 'Showcased').length;
  const buildingCount = projects.filter((p) => p.status === 'Building').length;
  const doneChecklistItems = projects.reduce(
    (sum, p) => sum + (p.githubChecklist?.filter((c) => c.done).length ?? 0),
    0
  );
  const projectsPoints = Math.min(
    25,
    showcasedCount * 10 + buildingCount * 4 + projects.length * 2 + Math.min(4, doneChecklistItems)
  );

  let identityPoints = 5;
  if (profile.linkedinUrl?.trim()) identityPoints += 4;
  if (profile.githubUrl?.trim()) identityPoints += 4;
  if (profile.portfolioBio?.trim()) identityPoints += 3;
  if (profile.resumeSummary && profile.resumeSummary.trim().length > 40) identityPoints += 4;

  const total = Math.min(100, Math.max(12, skillsPoints + roadmapPoints + projectsPoints + identityPoints));
  return { total, skillsPoints, roadmapPoints, projectsPoints, identityPoints };
}

export function computeReadinessScore(params: {
  profile: StudentProfile | null;
  skills: SkillDoc[];
  roadmaps: RoadmapDoc[];
  projects: ProjectDoc[];
}): number {
  return computeReadinessScoreBreakdown(params).total;
}

export function deriveProjectProofSignals(project: Partial<ProjectDoc>): ProjectProofSignals {
  if (project.proofSignals) {
    return {
      workingImplementation: Boolean(project.proofSignals.workingImplementation),
      publicRepo: Boolean(project.proofSignals.publicRepo || project.githubUrl?.trim()),
      documentation: Boolean(project.proofSignals.documentation),
      tests: Boolean(project.proofSignals.tests),
      deployment: Boolean(project.proofSignals.deployment || project.liveDemoUrl?.trim()),
      measurableResults: Boolean(project.proofSignals.measurableResults),
      mediaOrDemo: Boolean(project.proofSignals.mediaOrDemo || project.liveDemoUrl?.trim()),
      problemExplanation: Boolean(
        project.proofSignals.problemExplanation || (project.description && project.description.trim().length > 40)
      ),
    };
  }

  const allChecklist = [
    ...(project.githubChecklist || []),
    ...(project.readmeChecklist || []),
    ...(project.testingChecklist || []),
    ...(project.deploymentChecklist || []),
  ];
  const hasChecked = (keyword: string) =>
    allChecklist.some((c) => c.done && c.label.toLowerCase().includes(keyword));

  return {
    workingImplementation: project.status === 'Building' || project.status === 'Showcased',
    publicRepo: Boolean(project.githubUrl?.trim()),
    documentation: hasChecked('readme') || hasChecked('architecture'),
    tests: hasChecked('test') || hasChecked('eval'),
    deployment: Boolean(project.liveDemoUrl?.trim()) || hasChecked('deploy'),
    measurableResults: hasChecked('metric') || hasChecked('benchmark'),
    mediaOrDemo: Boolean(project.liveDemoUrl?.trim()) || hasChecked('demo'),
    problemExplanation: Boolean(project.description && project.description.trim().length > 40),
  };
}

export function computeProjectProofStrength(project: Partial<ProjectDoc>): number {
  const signals = deriveProjectProofSignals(project);
  const weights: Array<[keyof ProjectProofSignals, number]> = [
    ['workingImplementation', 16],
    ['publicRepo', 14],
    ['documentation', 12],
    ['tests', 14],
    ['deployment', 12],
    ['measurableResults', 14],
    ['mediaOrDemo', 8],
    ['problemExplanation', 10],
  ];
  const score = weights.reduce((sum, [key, weight]) => sum + (signals[key] ? weight : 0), 0);
  return Math.min(100, Math.max(0, score));
}

export function computeReadinessDimensionsV2(params: {
  profile: StudentProfile | null;
  skills: SkillDoc[];
  roadmaps: RoadmapDoc[];
  projects: ProjectDoc[];
  applications: ApplicationDoc[];
}): ReadinessDimensionDetail[] {
  const { profile, skills, roadmaps, projects, applications } = params;
  const breakdown = computeReadinessScoreBreakdown({ profile, skills, roadmaps, projects });

  const acquiredCount = skills.filter((s) => s.status === 'Acquired').length;
  const missingRequired = skills.filter((s) => s.targetRoleRequired && s.status === 'Missing');
  const skillScore = Math.min(100, Math.round((breakdown.skillsPoints / 30) * 100));

  const avgProofStrength =
    projects.length > 0
      ? Math.round(
          projects.reduce(
            (sum, p) => sum + (p.proofStrengthScore ?? computeProjectProofStrength(p)),
            0
          ) / projects.length
        )
      : 0;
  const showcasedCount = projects.filter((p) => p.status === 'Showcased').length;
  const proofScore = Math.min(
    100,
    projects.length === 0 ? 10 : Math.round(avgProofStrength * 0.75 + Math.min(25, showcasedCount * 15 + projects.length * 5))
  );

  const versionCount = profile?.resumeVersions?.length ?? 0;
  const resumeScore = Math.min(
    100,
    Math.round((breakdown.identityPoints / 20) * 85) + Math.min(15, versionCount * 5)
  );

  const interviewLogs = applications.flatMap((a) => a.interviewFeedbackHistory || []);
  const avgMockScore =
    interviewLogs.length > 0
      ? Math.round(interviewLogs.reduce((s, l) => s + l.score, 0) / interviewLogs.length)
      : 0;
  const interviewScore =
    interviewLogs.length === 0
      ? Math.min(35, Math.round(skillScore * 0.35))
      : Math.min(100, Math.round(avgMockScore * 0.75 + Math.min(25, interviewLogs.length * 8)));

  const activeApps = applications.filter((a) => a.status !== 'Archived' && a.status !== 'Rejected');
  const submittedApps = applications.filter(
    (a) => a.status === 'Applied' || a.status === 'Interviewing' || a.status === 'Offer'
  );
  const applicationScore =
    applications.length === 0
      ? 15
      : Math.min(100, 20 + submittedApps.length * 20 + Math.min(30, activeApps.length * 10));

  const done7 = profile?.first7DaysPlan?.filter((d) => d.completed).length ?? 0;
  const streakDays = profile?.studyStreak?.currentDays ?? 0;
  const completedDaily = roadmaps[0]?.dailyTasks?.filter((t) => t.completed).length ?? 0;
  const consistencyScore = Math.min(
    100,
    18 + streakDays * 10 + done7 * 7 + completedDaily * 8
  );

  return [
    {
      key: 'overall',
      label: 'Overall Career Readiness',
      score: breakdown.total,
      target: 85,
      whatCausedIt: `${acquiredCount} acquired skills, ${roadmaps[0]?.progressPercent ?? 0}% roadmap progress, and ${projects.length} tracked project(s).`,
      whatImprovesIt: missingRequired[0]
        ? `Close missing skill "${missingRequired[0].name}" and ship 1 Showcased project.`
        : 'Ship verified project proof and complete mock interviews.',
      nextActionLabel: 'Execute Today’s Top Action',
      targetModule: 'dashboard',
      confidenceLevel: skills.length >= 5 && projects.length >= 1 ? 'High' : 'Medium',
    },
    {
      key: 'skill',
      label: 'Skill Readiness',
      score: skillScore,
      target: 85,
      whatCausedIt: `${acquiredCount} Acquired and ${skills.filter((s) => s.status === 'In Progress').length} In-Progress skills tracked.`,
      whatImprovesIt: missingRequired[0]
        ? `Take a quiz or practice "${missingRequired[0].name}".`
        : 'Verify remaining In-Progress skills with diagnostic quizzes.',
      nextActionLabel: 'Close Skill Gap',
      targetModule: 'learn',
      confidenceLevel: skills.length >= 4 ? 'High' : 'Early Baseline',
    },
    {
      key: 'proofOfWork',
      label: 'Proof-of-Work Readiness',
      score: proofScore,
      target: 80,
      whatCausedIt: `${projects.length} project(s) averaging ${avgProofStrength}/100 Proof Strength (${showcasedCount} Showcased).`,
      whatImprovesIt: 'Add README benchmarks, automated tests, and a live demo URL before marking Showcased.',
      nextActionLabel: 'Strengthen Project Proof',
      targetModule: 'build',
      confidenceLevel: projects.length > 0 ? 'High' : 'Early Baseline',
    },
    {
      key: 'resume',
      label: 'Resume & Identity Readiness',
      score: resumeScore,
      target: 85,
      whatCausedIt: `${profile?.resumeSummary ? 'Resume summary' : 'No resume draft yet'}, ${profile?.githubUrl ? 'GitHub linked' : 'missing GitHub'}, ${versionCount} role version(s).`,
      whatImprovesIt: 'Run an ATS diff audit and accept quantified project bullets.',
      nextActionLabel: 'Audit Resume Diffs',
      targetModule: 'identity',
      confidenceLevel: profile?.resumeSummary ? 'High' : 'Medium',
    },
    {
      key: 'interview',
      label: 'Interview Readiness',
      score: interviewScore,
      target: 75,
      whatCausedIt:
        interviewLogs.length > 0
          ? `${interviewLogs.length} mock answer(s) logged averaging ${avgMockScore}/100.`
          : 'No mock interview feedback logged yet.',
      whatImprovesIt: 'Answer 2 role-grounded interview questions and review feedback.',
      nextActionLabel: 'Practice Mock Interview',
      targetModule: 'jobs',
      confidenceLevel: interviewLogs.length >= 2 ? 'High' : 'Early Baseline',
    },
    {
      key: 'application',
      label: 'Application Readiness',
      score: applicationScore,
      target: 75,
      whatCausedIt: `${submittedApps.length} submitted application(s) and ${activeApps.length} active target roles.`,
      whatImprovesIt: 'Attach a tailored resume version and submit to high-match openings.',
      nextActionLabel: 'Review Target Jobs',
      targetModule: 'jobs',
      confidenceLevel: applications.length > 0 ? 'Medium' : 'Early Baseline',
    },
    {
      key: 'consistency',
      label: 'Execution Consistency',
      score: consistencyScore,
      target: 80,
      whatCausedIt: `${streakDays}-day active streak, ${done7}/7 launch days, and ${completedDaily} today task(s) done.`,
      whatImprovesIt: 'Complete at least one 15-minute focus block daily or log a weekly review.',
      nextActionLabel: 'Log Focus Block',
      targetModule: 'roadmap',
      confidenceLevel: streakDays > 0 || done7 > 0 ? 'Medium' : 'Early Baseline',
    },
  ];
}

export function computeCareerMilestones(params: {
  profile: StudentProfile | null;
  skills: SkillDoc[];
  projects: ProjectDoc[];
  applications: ApplicationDoc[];
}): CareerMilestoneStatus[] {
  const { profile, skills, projects, applications } = params;
  const profileReady = Boolean(
    profile?.name && profile?.careerGoal && (profile?.technicalSkills?.length ?? 0) >= 3
  );
  const gapClosed =
    skills.some((s) => s.targetRoleRequired && s.status === 'Acquired') &&
    skills.filter((s) => s.status === 'Acquired').length >= 4;
  const projectStarted = projects.some((p) => p.status === 'Building' || p.status === 'Showcased');
  const projectShipped = projects.some((p) => p.status === 'Showcased');
  const resumeReady = Boolean(
    profile?.resumeSummary &&
      profile.resumeSummary.trim().length >= 80 &&
      (profile?.linkedinUrl?.trim() || profile?.githubUrl?.trim())
  );
  const interviewLogs = applications.flatMap((a) => a.interviewFeedbackHistory || []);
  const firstMockDone = interviewLogs.length >= 1;
  const firstAppSubmitted = applications.some(
    (a) => a.status === 'Applied' || a.status === 'Interviewing' || a.status === 'Offer'
  );
  const interviewReady =
    interviewLogs.length >= 2 &&
    interviewLogs.reduce((s, l) => s + l.score, 0) / interviewLogs.length >= 75;

  return [
    {
      id: 'profile_ready',
      label: 'Profile Ready',
      achieved: profileReady,
      criteria: 'Target career goal and at least 3 core skills configured.',
      targetModule: 'profile',
    },
    {
      id: 'first_skill_gap_closed',
      label: 'First Skill Gap Closed',
      achieved: gapClosed,
      criteria: 'Reach Acquired status on role-required target skills.',
      targetModule: 'learn',
    },
    {
      id: 'first_project_started',
      label: 'First Project Started',
      achieved: projectStarted,
      criteria: 'Move a portfolio project into active Building status.',
      targetModule: 'build',
    },
    {
      id: 'first_project_shipped',
      label: 'First Project Shipped',
      achieved: projectShipped,
      criteria: 'Verify project proof checklist and mark status Showcased.',
      targetModule: 'build',
    },
    {
      id: 'resume_ready',
      label: 'Resume Ready',
      achieved: resumeReady,
      criteria: 'Save an audited resume summary plus GitHub or LinkedIn URL.',
      targetModule: 'identity',
    },
    {
      id: 'first_mock_interview',
      label: 'First Mock Interview Completed',
      achieved: firstMockDone,
      criteria: 'Complete and score at least 1 mock interview question.',
      targetModule: 'jobs',
    },
    {
      id: 'first_application_submitted',
      label: 'First Application Submitted',
      achieved: firstAppSubmitted,
      criteria: 'Move a target internship or job from Saved to Applied.',
      targetModule: 'jobs',
    },
    {
      id: 'interview_ready',
      label: 'Interview Ready',
      achieved: interviewReady,
      criteria: 'Average >= 75/100 across 2+ scored mock interview responses.',
      targetModule: 'jobs',
    },
  ];
}

export function computeCareerRankMeta(params: {
  profile: StudentProfile | null;
  skills: SkillDoc[];
  roadmaps: RoadmapDoc[];
  projects: ProjectDoc[];
  applications: ApplicationDoc[];
}): CareerRankMeta {
  const { profile, skills, roadmaps, projects, applications } = params;
  const dims = computeReadinessDimensionsV2({ profile, skills, roadmaps, projects, applications });
  const overallScore = dims.find((d) => d.key === 'overall')?.score ?? 0;
  const technicalSkills = dims.find((d) => d.key === 'skill')?.score ?? 0;
  const projectExperience = dims.find((d) => d.key === 'proofOfWork')?.score ?? 0;
  const resumeBase = dims.find((d) => d.key === 'resume')?.score ?? 0;
  const certBoost = Math.min(10, (profile?.certifications?.length ?? 0) * 5);
  const resume = Math.min(100, Math.round(resumeBase * 0.9 + certBoost));
  const interviewPrep = dims.find((d) => d.key === 'interview')?.score ?? 0;

  const interviewLogs = applications.flatMap((a) => a.interviewFeedbackHistory || []);
  const codingOrTechLogs = interviewLogs.filter(
    (l) => !l.question.toLowerCase().includes('tell me about yourself')
  );
  const completedDaily = roadmaps[0]?.dailyTasks?.filter((t) => t.completed).length ?? 0;
  const dsaOrSystemsScore =
    skills
      .filter((s) =>
        /python|sql|algorithm|system|pytorch|rag|typescript|architecture/i.test(s.name)
      )
      .reduce((acc, s) => acc + s.proficiency, 0) /
    Math.max(
      1,
      skills.filter((s) =>
        /python|sql|algorithm|system|pytorch|rag|typescript|architecture/i.test(s.name)
      ).length
    );
  const problemSolving = Math.min(
    100,
    Math.round(dsaOrSystemsScore * 0.6 + Math.min(20, completedDaily * 6) + Math.min(20, codingOrTechLogs.length * 10))
  );

  const softSkillsCount = profile?.nonTechnicalSkills?.length ?? 0;
  const reflectionsCount = profile?.weeklyReflections?.length ?? 0;
  const hasBioAndLinks = Boolean(profile?.portfolioBio?.trim() && profile?.linkedinUrl?.trim());
  const communication = Math.min(
    100,
    25 +
      Math.min(25, softSkillsCount * 8) +
      (hasBioAndLinks ? 20 : 8) +
      Math.min(15, reflectionsCount * 7) +
      Math.min(15, interviewLogs.length * 7)
  );

  const rankLevel: CareerRankMeta['rankLevel'] =
    overallScore >= 83
      ? 'Placement-Ready'
      : overallScore >= 65
        ? 'Interview Contender'
        : overallScore >= 45
          ? 'Skill Accelerator'
          : 'Foundation Builder';

  const entries: Array<{ label: string; score: number; action: string }> = [
    {
      label: 'Technical Skills',
      score: technicalSkills,
      action: 'Close missing required role skills in Skill Gap & Learn.',
    },
    {
      label: 'Problem-Solving',
      score: problemSolving,
      action: 'Solve diagnostic skill quizzes and technical/coding mock questions.',
    },
    {
      label: 'Project Experience',
      score: projectExperience,
      action: 'Add tests, metrics, and a live URL to lift Project Proof Strength.',
    },
    {
      label: 'Communication',
      score: communication,
      action: 'Add soft skills in Profile and log weekly progress reflections.',
    },
    {
      label: 'Resume Compatibility',
      score: resume,
      action: 'Upload or paste your resume in Identity Hub and resolve missing sections.',
    },
    {
      label: 'Interview Prep',
      score: interviewPrep,
      action: 'Complete scored Technical, HR, and Coding mock interviews.',
    },
  ];

  const sortedDesc = [...entries].sort((a, b) => b.score - a.score);
  const sortedAsc = [...entries].sort((a, b) => a.score - b.score);

  const strengths = sortedDesc
    .slice(0, 2)
    .map((e) => `${e.label} (${e.score}/100)`);
  const weaknesses = sortedAsc
    .slice(0, 2)
    .map((e) => `${e.label} (${e.score}/100)`);
  const improvements = sortedAsc.slice(0, 3).map((e) => e.action);

  const rankSummary =
    rankLevel === 'Placement-Ready'
      ? 'Strong balance across verified role skills, shipped project proof, resume alignment, and interview drills.'
      : rankLevel === 'Interview Contender'
        ? 'Core skills and projects are taking shape; raise mock interview practice and final proof signals to cross 83+.'
        : rankLevel === 'Skill Accelerator'
          ? 'Solid momentum on core skills. Focus on closing Missing role gaps, shipping measurable project proof, and logging mock interviews.'
          : 'Early baseline established. Complete profile details, track target role gaps, and start your first anchored project.';

  return {
    overallScore,
    targetScore: 85,
    rankLevel,
    rankSummary,
    disclaimer:
      'Estimated internal CareerOS readiness indicator based on your tracked profile, project proof, and practice logs — not an official industry ranking or comparison against other students.',
    subScores: {
      technicalSkills,
      problemSolving,
      projectExperience,
      communication,
      resume,
      interviewPrep,
    },
    strengths,
    weaknesses,
    improvements,
  };
}

export function computeWeeklyChallenges(params: {
  profile: StudentProfile | null;
  skills: SkillDoc[];
  projects: ProjectDoc[];
  applications: ApplicationDoc[];
  roadmaps: RoadmapDoc[];
}): WeeklyChallenge[] {
  const { profile, skills, projects, applications, roadmaps } = params;
  const acquiredCount = skills.filter((s) => s.status === 'Acquired').length;
  const highProofProjects = projects.filter(
    (p) => (p.proofStrengthScore ?? computeProjectProofStrength(p)) >= 60
  ).length;
  const completedTasks =
    (roadmaps[0]?.dailyTasks.filter((t) => t.completed).length ?? 0) +
    (profile?.first7DaysPlan?.filter((d) => d.completed).length ?? 0);
  const interviewCount = applications.flatMap((a) => a.interviewFeedbackHistory || []).length;

  return [
    {
      id: 'challenge-skills',
      title: 'Skill Mastery Sprint',
      description: 'Reach Acquired status on 5 target role skills in Career DNA.',
      current: Math.min(5, acquiredCount),
      target: 5,
      unit: 'skills',
      xpReward: 120,
      targetModule: 'learn',
      completed: acquiredCount >= 5,
    },
    {
      id: 'challenge-proof',
      title: 'Verified Builder Challenge',
      description: 'Reach >= 60/100 Proof Strength on at least 1 portfolio project.',
      current: Math.min(1, highProofProjects),
      target: 1,
      unit: 'project',
      xpReward: 150,
      targetModule: 'build',
      completed: highProofProjects >= 1,
    },
    {
      id: 'challenge-actions',
      title: 'Execution Consistency Week',
      description: 'Complete 3 focus actions from Today’s Plan or First 7 Days.',
      current: Math.min(3, completedTasks),
      target: 3,
      unit: 'actions',
      xpReward: 100,
      targetModule: 'roadmap',
      completed: completedTasks >= 3,
    },
    {
      id: 'challenge-interview',
      title: 'Interview Readiness Drill',
      description: 'Complete 2 scored AI mock interview answers.',
      current: Math.min(2, interviewCount),
      target: 2,
      unit: 'mocks',
      xpReward: 130,
      targetModule: 'jobs',
      completed: interviewCount >= 2,
    },
  ];
}

export function buildDefaultResumeVersions(
  profile: StudentProfile,
  projects: Array<Pick<ProjectDoc, 'id' | 'title' | 'techStack'>> = []
): ResumeVersion[] {
  const nowIso = new Date().toISOString();
  const primaryRole = profile.careerGoal || 'AI Engineer';
  const projectRef = projects[0]?.title || 'Citation-Grounded Research Copilot';
  const evidenceIds = projects.slice(0, 2).map((p) => p.id).filter(Boolean);
  const topSkills = profile.technicalSkills.slice(0, 4).join(', ') || 'Python, TypeScript, React, SQL';

  return [
    {
      id: 'rv-primary',
      roleTrack: primaryRole,
      jobDescription: `Seeking ${primaryRole} intern or entry-level engineer who ships evaluated, tested software with ${topSkills} and clear documentation.`,
      tailoredResume:
        profile.resumeSummary ||
        `${profile.academicYear} ${profile.degree} ${profile.branch} student at ${profile.college} building evaluated ${primaryRole} systems with ${topSkills}.`,
      atsMatchScore: 76,
      missingKeywords: ['Evaluation Harness', 'CI/CD', 'Latency Benchmarks'],
      weakBullets: ['Built student projects using Python and React.'],
      bulletDiffs: [
        {
          id: 'rv1-diff-1',
          originalText: 'Built a lecture summarizer using Python and a React task planner.',
          suggestedText: `Engineered ${projectRef} using ${topSkills}, grounding outputs with repeatable evaluation checks and benchmark documentation.`,
          whyChanged: 'Replaces generic summary with measurable engineering proof and target stack keywords.',
          supportedRequirement: `${primaryRole} — End-to-end systems & evaluation`,
          status: 'pending',
        },
        {
          id: 'rv1-diff-2',
          originalText: 'Led a 4-person college coding workshop.',
          suggestedText: 'Mentored 4 peers through modular TypeScript & Python project architecture, code reviews, and automated testing workflows.',
          whyChanged: 'Highlights engineering leadership and collaborative code quality habits.',
          supportedRequirement: 'Team collaboration & engineering communication',
          status: 'pending',
        },
      ],
      projectEvidenceIds: evidenceIds,
      linkedinHeadline: `${profile.academicYear} ${profile.branch} Student | Aspiring ${primaryRole} · ${profile.technicalSkills.slice(0, 3).join(' · ') || 'Python · TypeScript'}`,
      linkedinAbout:
        profile.portfolioBio ||
        `${profile.academicYear} ${profile.branch} undergraduate at ${profile.college} focused on shipping tested ${primaryRole} systems.`,
      portfolioBio:
        profile.portfolioBio ||
        `${profile.academicYear} ${profile.degree} ${profile.branch} student at ${profile.college} building practical software proof.`,
      interviewIntro: `I'm ${profile.name}, a ${profile.academicYear} ${profile.branch} student at ${profile.college} targeting ${primaryRole} roles. My recent work pairs ${topSkills} with measurable evaluation benchmarks in ${projectRef}.`,
      updatedAt: nowIso,
    },
    {
      id: 'rv-fullstack',
      roleTrack: 'Full-Stack Developer',
      jobDescription:
        'Full-Stack Intern building accessible React + TypeScript interfaces, REST APIs, relational/NoSQL data flows, and automated test coverage.',
      tailoredResume: `${profile.academicYear} ${profile.branch} student focused on type-safe React, TypeScript, Express APIs, and responsive SaaS dashboards.`,
      atsMatchScore: 72,
      missingKeywords: ['Integration Testing', 'REST Contracts', 'Accessibility'],
      weakBullets: ['Created web app frontend and backend.'],
      bulletDiffs: [
        {
          id: 'rv2-diff-1',
          originalText: 'Created web app frontend and backend.',
          suggestedText: 'Built responsive React + TypeScript client workflows backed by schema-validated Express endpoints and Vitest component tests.',
          whyChanged: 'Names concrete frameworks, validation, and testing proof.',
          supportedRequirement: 'Full-Stack React/TypeScript & API reliability',
          status: 'pending',
        },
      ],
      projectEvidenceIds: evidenceIds,
      linkedinHeadline: `${profile.academicYear} CS Student | Full-Stack Developer · TypeScript · React · Node.js`,
      linkedinAbout: 'Building responsive, accessible full-stack web apps with end-to-end TypeScript validation and clean component architecture.',
      portfolioBio: 'Full-stack builder focused on fast, reliable user interfaces and well-tested backend APIs.',
      interviewIntro: `I'm ${profile.name}, focused on end-to-end TypeScript and React systems where clean API contracts and UI reliability matter.`,
      updatedAt: nowIso,
    },
    {
      id: 'rv-data',
      roleTrack: 'Data Analyst',
      jobDescription:
        'Data Analyst Intern comfortable with SQL modeling, Python data cleaning, experimentation metrics, and stakeholder-ready dashboards.',
      tailoredResume: `${profile.academicYear} ${profile.branch} student applying Python, SQL, and evaluation metrics to turn raw datasets into decision-ready insights.`,
      atsMatchScore: 68,
      missingKeywords: ['Cohort Analysis', 'A/B Testing', 'SQL Window Functions'],
      weakBullets: ['Analyzed datasets in Python.'],
      bulletDiffs: [
        {
          id: 'rv3-diff-1',
          originalText: 'Analyzed datasets in Python.',
          suggestedText: 'Analyzed structured multi-source records with Python and SQL to quantify quality metrics and surface actionable bottlenecks.',
          whyChanged: 'Connects SQL + Python work directly to measurable business decisions.',
          supportedRequirement: 'SQL & Python analytical storytelling',
          status: 'pending',
        },
      ],
      projectEvidenceIds: evidenceIds,
      linkedinHeadline: `${profile.academicYear} ${profile.branch} Student | Data & Applied Analytics · Python · SQL`,
      linkedinAbout: 'Translating messy operational datasets into reproducible metrics, SQL reports, and clear visual narratives.',
      portfolioBio: 'Data-minded engineering student turning metrics and reproducible analysis into clear decisions.',
      interviewIntro: `I'm ${profile.name}, combining Python and SQL analysis with structured evaluation metrics to answer real product questions.`,
      updatedAt: nowIso,
    },
  ];
}

export function buildDefaultCareerDiagnosis(profile: StudentProfile): CareerDiagnosisReport {
  const goal = profile.careerGoal || 'AI Engineer';
  const isAi = goal.toLowerCase().includes('ai') || goal.toLowerCase().includes('ml');
  const strongest =
    profile.technicalSkills.length > 0
      ? profile.technicalSkills.slice(0, 3)
      : isAi
        ? ['Python', 'TypeScript', 'Git']
        : ['TypeScript', 'React', 'SQL'];

  return {
    generatedAt: new Date().toISOString(),
    recommendedTargetRole: goal,
    alternativeRoles:
      profile.alternativeRoles && profile.alternativeRoles.length > 0
        ? profile.alternativeRoles
        : isAi
          ? ['ML Systems Engineer', 'Full-Stack AI Product Engineer']
          : ['Backend Platform Engineer', 'Product Engineer'],
    currentReadinessScore: profile.readinessScore ?? 58,
    top3SkillGaps: isAi
      ? [
          {
            skill: 'RAG & Vector Databases',
            whyItMatters: 'Core requirement across applied AI internship interviews.',
            priority: 'High',
          },
          {
            skill: 'MLOps & Model Evaluation',
            whyItMatters: 'Demonstrates you measure latency, precision, and regressions.',
            priority: 'High',
          },
          {
            skill: 'PyTorch & Transformers',
            whyItMatters: 'Needed for model behavior inspection and fine-tuning tasks.',
            priority: 'Medium',
          },
        ]
      : [
          {
            skill: 'System Design & APIs',
            whyItMatters: 'Commonly tested in backend and full-stack intern loops.',
            priority: 'High',
          },
          {
            skill: 'Docker & CI/CD Pipelines',
            whyItMatters: 'Proves reproducible deployments beyond localhost.',
            priority: 'High',
          },
          {
            skill: 'Automated Testing',
            whyItMatters: 'Signals reliability and production code habits.',
            priority: 'Medium',
          },
        ],
    strongestExistingSkills: strongest,
    recommendedFirstProject: {
      title: isAi ? 'Citation-Grounded Research Copilot' : 'Real-Time Collaborative Code Review Hub',
      summary: isAi
        ? 'Ship an evaluated retrieval assistant with inline citations and a 50-question benchmark report.'
        : 'Ship a schema-validated full-stack app with automated integration tests and Docker setup.',
      proofCreated: 'Public GitHub repo + architecture README + benchmark metrics + live demo URL',
    },
    recommendedFirstWeekSummary: `Focus your ${profile.weeklyLearningHours ?? 10} hrs/week on closing 1 priority skill gap, completing 2 project checklist signals, and running an ATS diff audit.`,
    estimatedTimeToInternshipReady:
      (profile.weeklyLearningHours ?? 10) >= 12 ? '6–8 weeks of steady weekly execution' : '8–12 weeks at your current weekly hours',
    mainRisksOrBlockers: [
      'Unverified resume claims without public repository links or measurable results.',
      `Context-switching across multiple tracks instead of shipping 1 Showcased anchor project.`,
    ],
    whyThisRecommendation: `Grounded in your ${profile.academicYear} schedule, ${profile.learningStyle || 'Hands-on Projects'} preference, and existing stack (${strongest.join(', ')}).`,
    isDemoResult: profile.userId === 'demo-student',
  };
}

export function computeCareerNotifications(params: {
  profile: StudentProfile | null;
  roadmaps: RoadmapDoc[];
  projects: ProjectDoc[];
  opportunities: OpportunityDoc[];
  applications: ApplicationDoc[];
  readIds?: string[];
  dismissedIds?: string[];
}): CareerNotification[] {
  const { profile, roadmaps, projects, opportunities, applications, readIds = [], dismissedIds = [] } = params;
  if (!profile) return [];

  const prefs: NotificationPreferences = {
    ...DEFAULT_NOTIFICATION_PREFERENCES,
    ...(profile.notificationPreferences || {}),
  };
  const nowIso = new Date().toISOString();
  const readSet = new Set(readIds);
  const dismissedSet = new Set(dismissedIds);
  const items: CareerNotification[] = [];

  const pendingDaily = (roadmaps[0]?.dailyTasks || []).filter(
    (t) => !t.completed && t.status !== 'dismissed'
  );
  if (prefs.dailyActionReminders && pendingDaily.length > 0) {
    items.push({
      id: 'notif-daily-top',
      category: 'dailyActionReminders',
      title: 'Today’s top action is ready',
      message: `${pendingDaily[0].title} (${pendingDaily[0].estimatedMinutes} min) creates visible proof for ${profile.careerGoal}.`,
      actionLabel: 'Open Action',
      targetModule: pendingDaily[0].targetModule || 'dashboard',
      priority: 'high',
      read: readSet.has('notif-daily-top'),
      createdAt: nowIso,
    });
  }

  const nextMilestone = (roadmaps[0]?.milestones || []).find((m) => !m.completed);
  if (prefs.roadmapMilestones && nextMilestone) {
    items.push({
      id: `notif-ms-${nextMilestone.id}`,
      category: 'roadmapMilestones',
      title: `Active milestone: ${nextMilestone.weekRange}`,
      message: `${nextMilestone.title} — ${nextMilestone.deliverable}`,
      actionLabel: 'View Roadmap',
      targetModule: 'roadmap',
      priority: 'normal',
      read: readSet.has(`notif-ms-${nextMilestone.id}`),
      createdAt: nowIso,
    });
  }

  const upcomingOpps = opportunities.filter((o) => o.status !== 'Rejected' && o.deadline);
  if (prefs.applicationDeadlines && upcomingOpps.length > 0) {
    const sorted = [...upcomingOpps].sort((a, b) => a.deadline.localeCompare(b.deadline));
    items.push({
      id: `notif-deadline-${sorted[0].id}`,
      category: 'applicationDeadlines',
      title: `Deadline coming up: ${sorted[0].title}`,
      message: `Target deadline ${sorted[0].deadline} · ${sorted[0].workMode || sorted[0].location || 'Online'}`,
      actionLabel: 'Check Opportunity',
      targetModule: 'opportunities',
      priority: 'high',
      read: readSet.has(`notif-deadline-${sorted[0].id}`),
      createdAt: nowIso,
    });
  }

  const interviewApps = applications.filter((a) => a.status === 'Interviewing' || a.status === 'Applied');
  if (prefs.interviewPreparation && interviewApps.length > 0) {
    items.push({
      id: 'notif-interview-prep',
      category: 'interviewPreparation',
      title: `Prepare for ${interviewApps[0].company}`,
      message: `Run 2 mock questions for ${interviewApps[0].role} to raise Interview Readiness.`,
      actionLabel: 'Practice Now',
      targetModule: 'jobs',
      priority: 'normal',
      read: readSet.has('notif-interview-prep'),
      createdAt: nowIso,
    });
  }

  const staleSaved = opportunities.filter((o) => o.saved && o.status === 'Saved');
  if (prefs.staleOpportunityReminders && staleSaved.length > 0) {
    items.push({
      id: 'notif-stale-opp',
      category: 'staleOpportunityReminders',
      title: 'Saved opportunity waiting for action',
      message: `"${staleSaved[0].title}" is still Saved. Review prep tasks or mark Applied.`,
      actionLabel: 'Review Saved',
      targetModule: 'opportunities',
      priority: 'normal',
      read: readSet.has('notif-stale-opp'),
      createdAt: nowIso,
    });
  }

  const buildingWithoutShowcase = projects.some((p) => p.status === 'Building');
  if (prefs.weeklyReviewSummary && buildingWithoutShowcase) {
    items.push({
      id: 'notif-weekly-review',
      category: 'weeklyReviewSummary',
      title: 'Weekly progress check-in ready',
      message: 'Review what changed this week and run a Proof Review on your active build.',
      actionLabel: 'Review Week',
      targetModule: 'dashboard',
      priority: 'normal',
      read: readSet.has('notif-weekly-review'),
      createdAt: nowIso,
    });
  }

  const postponedCount = (roadmaps[0]?.dailyTasks || []).filter((t) => t.status === 'postponed').length;
  if (prefs.missedTaskRecovery && postponedCount > 0) {
    items.push({
      id: 'notif-recovery',
      category: 'missedTaskRecovery',
      title: 'Gentle reset available',
      message: `You postponed ${postponedCount} task(s). Switch to a 10-minute starter step whenever ready.`,
      actionLabel: 'Open Recovery',
      targetModule: 'dashboard',
      priority: 'normal',
      read: readSet.has('notif-recovery'),
      createdAt: nowIso,
    });
  }

  return items.filter((n) => !dismissedSet.has(n.id));
}

export function buildDefaultFirst7Days(profile: StudentProfile): First7DayItem[] {
  const goal = profile.careerGoal || 'Software Engineering';
  const topSkill = profile.technicalSkills[0] || 'Core Programming';
  return [
    {
      day: 1,
      title: `Benchmark your ${topSkill} & target gaps for ${goal}`,
      estimatedMinutes: 25,
      reason: 'Establishes an honest baseline before investing weeks into studying.',
      completionCriteria: 'Run Career Gap Detector and add top 2 missing skills to your tracker.',
      expectedOutcome: 'Ranked list of missing competencies required for your target role.',
      targetModule: 'learn',
      completed: false,
    },
    {
      day: 2,
      title: `Validate role fit & alternative tracks for ${goal}`,
      estimatedMinutes: 20,
      reason: 'Confirms your target role and uncovers adjacent internships with higher callback rates.',
      completionCriteria: 'Run AI Career Discovery and lock in your primary role.',
      expectedOutcome: 'Role comparison report with fit score and hiring outlook.',
      targetModule: 'discover',
      completed: false,
    },
    {
      day: 3,
      title: 'Take a 4-question diagnostic skill quiz',
      estimatedMinutes: 15,
      reason: 'Measures real recall vs self-reported confidence.',
      completionCriteria: 'Complete 1 AI quiz and review explanations for missed concepts.',
      expectedOutcome: 'Verified mastery checkpoint on your Career DNA.',
      targetModule: 'learn',
      completed: false,
    },
    {
      day: 4,
      title: 'Scope a gap-closing portfolio project blueprint',
      estimatedMinutes: 35,
      reason: 'Recruiters look for shipped proof of your missing skills, not just course certificates.',
      completionCriteria: 'Save 1 project with acceptance criteria and GitHub checklist.',
      expectedOutcome: 'Concrete engineering brief ready to code.',
      targetModule: 'build',
      completed: false,
    },
    {
      day: 5,
      title: 'Set up repository structure and core API/module skeleton',
      estimatedMinutes: 45,
      reason: 'Turns planning into visible GitHub commit momentum.',
      completionCriteria: 'Check off first 2 items on your project GitHub checklist.',
      expectedOutcome: 'Working initial commit linked to your CareerOS portfolio.',
      targetModule: 'build',
      completed: false,
    },
    {
      day: 6,
      title: 'Audit resume bullets and LinkedIn positioning for ATS',
      estimatedMinutes: 30,
      reason: 'Eliminates keyword mismatches before you apply to internships.',
      completionCriteria: 'Run ATS & Identity Audit and update your resume summary.',
      expectedOutcome: 'Quantified resume bullets + tailored LinkedIn headline.',
      targetModule: 'identity',
      completed: false,
    },
    {
      day: 7,
      title: 'Complete 1 resume-grounded mock interview session',
      estimatedMinutes: 30,
      reason: 'Builds confidence articulating tradeoffs and project impact out loud.',
      completionCriteria: 'Answer 2 AI interview questions and review scored feedback.',
      expectedOutcome: 'Baseline interview score and saved improvement notes.',
      targetModule: 'jobs',
      completed: false,
    },
  ];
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
  const todayStr = new Date().toISOString().slice(0, 10);
  const flagshipTitle = isAiFocused
    ? 'Citation-Grounded Research Copilot'
    : 'Real-Time Collaborative Code Review Hub';

  const baseSkills = profile.technicalSkills.slice(0, 8).map((name) => {
    const conf = profile.skillConfidence?.[name];
    const proficiency = typeof conf === 'number' ? Math.min(100, Math.max(20, conf * 20)) : 75;
    return {
      userId,
      name,
      category: 'Core Technical',
      proficiency,
      targetLevel: 85,
      status: proficiency >= 65 ? ('Acquired' as const) : ('In Progress' as const),
      targetRoleRequired: true,
      whyMatters: `Core foundation listed in your profile for ${profile.careerGoal}.`,
      supportingEvidence:
        proficiency >= 65
          ? `Self-rated ${conf ?? 4}/5 and referenced in ${flagshipTitle}.`
          : `Self-rated ${conf ?? 3}/5 — needs benchmark project proof.`,
      recommendedActivity: `Apply ${name} inside ${flagshipTitle} and pass a 4-question verification quiz.`,
      relatedProjectTitle: flagshipTitle,
      relatedJobRequirement: `${profile.careerGoal} core programming & production implementation`,
      history: [{ date: todayStr, proficiency }],
    };
  });

  const targetRoleSkills: Array<Omit<SkillDoc, 'id' | 'createdAt' | 'updatedAt'>> = isAiFocused
    ? [
        {
          userId,
          name: 'PyTorch & Transformers',
          category: 'AI / Deep Learning',
          proficiency: 42,
          targetLevel: 80,
          status: 'In Progress',
          targetRoleRequired: true,
          whyMatters: 'Required in 80%+ of AI Engineering intern postings for model fine-tuning and inference.',
          supportingEvidence: 'Coursework foundations started; needs evaluated inference repo.',
          recommendedActivity: 'Complete 15-minute PyTorch & Transformers diagnostic quiz.',
          relatedProjectTitle: flagshipTitle,
          relatedJobRequirement: 'Aether Labs AI Intern — Model inference & embeddings',
          history: [
            { date: 'Wk 2', proficiency: 30 },
            { date: todayStr, proficiency: 42 },
          ],
        },
        {
          userId,
          name: 'RAG & Vector Databases',
          category: 'LLM Systems',
          proficiency: 20,
          targetLevel: 80,
          status: 'Missing',
          targetRoleRequired: true,
          whyMatters: 'Primary production pattern for grounding LLM apps with verifiable citations.',
          supportingEvidence: 'Not yet verified in a deployed project or evaluation quiz.',
          recommendedActivity: 'Build chunking & citation retrieval benchmark in Citation Copilot.',
          relatedProjectTitle: flagshipTitle,
          relatedJobRequirement: 'Vertex Cloud ML Platform Intern — Retrieval & grounding',
          history: [{ date: todayStr, proficiency: 20 }],
        },
        {
          userId,
          name: 'MLOps & Model Evaluation',
          category: 'Production AI',
          proficiency: 15,
          targetLevel: 75,
          status: 'Missing',
          targetRoleRequired: true,
          whyMatters: 'Separates toy notebooks from production engineers who measure latency, cost, and accuracy.',
          supportingEvidence: 'No evaluation harness metrics documented yet.',
          recommendedActivity: 'Add 50-question precision & latency benchmark script to README.',
          relatedProjectTitle: flagshipTitle,
          relatedJobRequirement: 'QuantCore Research — Latency & regression benchmarks',
          history: [{ date: todayStr, proficiency: 15 }],
        },
      ]
    : [
        {
          userId,
          name: 'System Design & APIs',
          category: 'Backend Architecture',
          proficiency: 45,
          targetLevel: 80,
          status: 'In Progress',
          targetRoleRequired: true,
          whyMatters: 'Evaluated in almost every backend and full-stack internship technical screen.',
          supportingEvidence: 'Built basic REST endpoints; needs rate-limiting & contract tests.',
          recommendedActivity: 'Document API schema & run load check on Code Review Hub.',
          relatedProjectTitle: flagshipTitle,
          relatedJobRequirement: 'Aether Labs SWE Intern — Scalable REST & Web APIs',
          history: [{ date: todayStr, proficiency: 45 }],
        },
        {
          userId,
          name: 'Docker & CI/CD Pipelines',
          category: 'Cloud & DevOps',
          proficiency: 25,
          targetLevel: 75,
          status: 'Missing',
          targetRoleRequired: true,
          whyMatters: 'Demonstrates you can ship reproducible services beyond localhost.',
          supportingEvidence: 'No Dockerfile or GitHub Actions workflow linked yet.',
          recommendedActivity: 'Add Dockerfile and automated CI lint/test workflow.',
          relatedProjectTitle: flagshipTitle,
          relatedJobRequirement: 'Vertex Cloud Intern — Containerized CI/CD',
          history: [{ date: todayStr, proficiency: 25 }],
        },
        {
          userId,
          name: 'Automated Testing',
          category: 'Engineering Quality',
          proficiency: 30,
          targetLevel: 80,
          status: 'Missing',
          targetRoleRequired: true,
          whyMatters: 'Shows engineering maturity and reliability in team codebases.',
          supportingEvidence: 'Needs Vitest unit + API integration suite.',
          recommendedActivity: 'Write 6 automated endpoint tests in Build & Showcase.',
          relatedProjectTitle: flagshipTitle,
          relatedJobRequirement: 'Full-Stack Intern — Unit & integration testing',
          history: [{ date: todayStr, proficiency: 30 }],
        },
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
        definitionOfDone: 'Score >= 75% on 1 skill quiz and log 2 gap skills as In Progress.',
        expectedOutcome: 'Clear baseline mastery across core language and tooling fundamentals.',
        resources: [
          { title: 'Interactive Skill Diagnostic Quiz', type: 'Practice' },
          { title: 'Official Python & TypeScript Reference Docs', type: 'Docs' },
        ],
        completed: true,
      },
      {
        id: 'm2',
        weekRange: 'Weeks 4–7',
        title: isAiFocused ? 'Retrieval-Augmented Generation & LLM Evaluation' : 'Full-Stack API & Database Architecture',
        focusArea: 'Core Engineering',
        deliverable: 'Ship an end-to-end evaluated prototype with telemetry',
        definitionOfDone: 'Working API + test suite + README benchmark table pushed to GitHub.',
        expectedOutcome: 'Demonstrable systems engineering proof for technical interviews.',
        resources: [
          { title: isAiFocused ? 'Building & Evaluating RAG Systems' : 'REST API Contracts & Schema Validation', type: 'Course' },
          { title: 'Structured Regression Benchmark Guide', type: 'Practice' },
        ],
        completed: false,
      },
      {
        id: 'm3',
        weekRange: 'Weeks 8–12',
        title: 'Flagship Portfolio Capstone & Hackathon Entry',
        focusArea: 'Build & Showcase',
        deliverable: 'Publish GitHub repository with live demo and architecture doc',
        definitionOfDone: 'Live URL accessible, proof checklist verified, status set to Showcased.',
        expectedOutcome: 'Recruiter-ready anchor project featured at top of resume.',
        resources: [
          { title: 'Build & Showcase Proof Checklist', type: 'Practice' },
          { title: 'Production Architecture README Template', type: 'Docs' },
        ],
        completed: false,
      },
      {
        id: 'm4',
        weekRange: 'Weeks 13–18',
        title: 'ATS Resume Calibration & Technical Mock Interviews',
        focusArea: 'Interview Readiness',
        deliverable: 'Achieve >= 85 ATS score and pass 4 AI mock interviews',
        definitionOfDone: 'ATS audit >= 85 and 4 mock answers scored >= 75/100.',
        expectedOutcome: 'Consistent interview storytelling grounded in real metrics.',
        resources: [
          { title: 'Smart Resume Analyzer & Diff Studio', type: 'Practice' },
          { title: 'Technical & Coding Mock Interview Simulator', type: 'Practice' },
        ],
        completed: false,
      },
      {
        id: 'm5',
        weekRange: 'Weeks 19–24',
        title: 'Targeted Internship Applications & Outreach',
        focusArea: 'Career Launch',
        deliverable: 'Submit 15 tailored applications with portfolio proof',
        definitionOfDone: '15 applications logged with tailored cover letters and role-matched bullets.',
        expectedOutcome: 'Active interview pipeline for target roles.',
        resources: [
          { title: 'Role-Tailored Cover Letter & Outreach Briefs', type: 'Course' },
        ],
        completed: false,
      },
    ],
    dailyTasks: [
      {
        id: 't1',
        title: isAiFocused
          ? 'Close your highest-impact skill gap: RAG & Vector Databases'
          : `Run Career Gap Detector for ${profile.careerGoal}`,
        moduleTag: 'Learn & Upskill',
        targetModule: 'learn',
        estimatedMinutes: 25,
        requiredSkill: isAiFocused ? 'RAG & Vector Databases' : 'System Design & APIs',
        reason: `Selected because ${isAiFocused ? 'RAG & Vector Databases' : 'System Design'} is currently marked Missing for your target role (${profile.careerGoal}).`,
        expectedOutcome: 'Verified gap breakdown + +15% skill mastery to lift your Readiness Score.',
        completionCriteria: 'Run Career Gap Detector and complete 1 diagnostic quiz question set.',
        dataUsed: ['Target role', 'Tracked skill proficiencies', `${profile.weeklyLearningHours ?? 10}h/wk pace`],
        status: 'pending',
        completed: false,
        first7DayNumber: 1,
      },
      {
        id: 't2',
        title: 'Complete architecture checklist for your flagship project',
        moduleTag: 'Build & Showcase',
        targetModule: 'build',
        estimatedMinutes: 30,
        requiredSkill: profile.technicalSkills[0] || 'Engineering',
        reason: 'Turns theoretical study into public GitHub proof of work that recruiters inspect.',
        expectedOutcome: 'Updated Proof Strength Score and milestone progress on your portfolio card.',
        completionCriteria: 'Verify 2 checklist items and add your GitHub repository URL.',
        dataUsed: ['Existing projects', 'Missing target skills'],
        status: 'pending',
        completed: false,
        first7DayNumber: 5,
      },
      {
        id: 't3',
        title: 'Run ATS Resume Audit against your target job description',
        moduleTag: 'Identity',
        targetModule: 'identity',
        estimatedMinutes: 15,
        requiredSkill: 'Technical Communication',
        reason: 'Ensures your existing project metrics pass automated ATS screening.',
        expectedOutcome: 'ATS score breakdown and explicit Accept/Reject bullet diffs.',
        completionCriteria: 'Run ATS & Identity Audit and review suggested bullet diffs.',
        dataUsed: ['Resume summary', 'Portfolio projects', 'Target career goal'],
        status: 'pending',
        completed: false,
        first7DayNumber: 6,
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

  const defaultGithubChecklist: ChecklistItem[] = [
    { label: 'Clean README with architecture diagram & setup steps', done: true },
    { label: 'Automated unit/evaluation tests passing in CI', done: false },
    { label: 'Live deployed demo link verified', done: false },
    { label: 'Benchmark metrics documented', done: false },
  ];
  const defaultReadmeChecklist: ChecklistItem[] = [
    { label: 'Problem statement & target user explained clearly', done: true },
    { label: 'Architecture flow diagram & tech stack tradeoffs', done: false },
    { label: 'One-command local setup & environment template', done: true },
  ];
  const defaultTestingChecklist: ChecklistItem[] = [
    { label: 'Unit tests for core logic / retrieval scoring', done: false },
    { label: 'Evaluation or integration test script in package/repo', done: false },
  ];
  const defaultDeploymentChecklist: ChecklistItem[] = [
    { label: 'Public GitHub repo link attached', done: Boolean(profile.githubUrl) },
    { label: 'Live demo URL or recorded walkthrough added', done: false },
  ];
  const defaultSignals: ProjectProofSignals = {
    workingImplementation: true,
    publicRepo: Boolean(profile.githubUrl),
    documentation: true,
    tests: false,
    deployment: false,
    measurableResults: false,
    mediaOrDemo: false,
    problemExplanation: true,
  };

  const projects: Array<Omit<ProjectDoc, 'id' | 'createdAt' | 'updatedAt'>> = [
    {
      userId,
      title: flagshipTitle,
      description: isAiFocused
        ? 'An evaluation-first retrieval pipeline that indexes academic PDFs, cites exact passages, and measures hallucination rate.'
        : 'A full-stack developer productivity tool with live diff annotations, GitHub webhook sync, and role-based workspaces.',
      problemStatement: isAiFocused
        ? 'Standard LLM Q&A assistants frequently fabricate unsupported claims when summarizing dense research papers without span-level citation checks.'
        : 'Student engineering teams struggle to keep API contracts, automated tests, and PR review notes aligned across fast iterations.',
      careerPurpose: `Demonstrates end-to-end ${profile.careerGoal} execution with verifiable reliability benchmarks.`,
      skillsDemonstrated: isAiFocused
        ? ['Python', 'RAG & Vector Databases', 'TypeScript', 'MLOps & Model Evaluation']
        : ['TypeScript', 'React', 'System Design & APIs', 'Automated Testing'],
      skillsGained: isAiFocused
        ? ['Citation Grounding', 'Vector Indexing', 'Regression Benchmarking']
        : ['Schema Validation', 'Integration Testing', 'API Contract Design'],
      expectedOutcome: isAiFocused
        ? 'A reproducible GitHub repo with a 50-question evaluation benchmark table and verifiable citation highlights.'
        : 'A deployed web app with automated Vitest suites, clear API docs, and architecture diagrams.',
      githubDocSuggestions: [
        'Include an architecture diagram showing ingestion, retrieval, and evaluation flow.',
        'Add a Benchmarks table comparing latency and precision across chunk sizes.',
        'Document one-command local setup with .env.example (zero real secrets).',
      ],
      difficulty: 'Intermediate',
      estimatedTimeline: '2–3 weeks (6–8 hrs/week)',
      techStack: isAiFocused ? ['Python', 'TypeScript', 'Gemini API', 'Vector Search'] : ['TypeScript', 'React', 'Node.js', 'Docker'],
      roadmapSteps: [
        'Define data schema and ingestion pipeline',
        'Build core API endpoint with input validation',
        'Implement interactive evaluation dashboard',
        'Write comprehensive README and deploy live demo',
      ],
      acceptanceCriteria: [
        'End-to-end query latency under 2.5 seconds on 50+ indexed documents',
        'Automated evaluation script reporting retrieval precision >= 85%',
        'Public live demo URL and architecture diagram in README',
      ],
      githubChecklist: defaultGithubChecklist,
      readmeChecklist: defaultReadmeChecklist,
      testingChecklist: defaultTestingChecklist,
      deploymentChecklist: defaultDeploymentChecklist,
      portfolioDescription: `${flagshipTitle} — Designed to bridge core academic engineering with production evaluation checks, clear setup docs, and measurable latency targets.`,
      interviewTalkingPoints: [
        'Why chunk sizing and citation verification mattered more than raw prompt length.',
        'How the 50-question golden dataset detects regressions after every pipeline edit.',
      ],
      resumeBullets: [
        `Built ${flagshipTitle} in ${(isAiFocused ? ['Python', 'TypeScript', 'Vector Search'] : ['TypeScript', 'React', 'Docker']).join(', ')} with structured validation and citation grounding.`,
      ],
      proofSignals: defaultSignals,
      proofStrengthScore: computeProjectProofStrength({
        proofSignals: defaultSignals,
        githubUrl: profile.githubUrl || '',
        liveDemoUrl: '',
        description: 'Long enough problem explanation for proof check',
      }),
      projectReviewNotes: [
        'Add automated tests and measured benchmark results before marking Showcased.',
        'Deploy a live demo URL or attach a short walkthrough video.',
      ],
      githubUrl: profile.githubUrl || '',
      liveDemoUrl: '',
      status: 'Building',
      aiGenerated: false,
    },
  ];

  const opportunities: Array<Omit<OpportunityDoc, 'id' | 'createdAt' | 'updatedAt'>> = [
    {
      userId,
      title: 'Global AI Agents & Applied ML Hackathon',
      organizer: 'University AI Consortium (Sample Demo)',
      type: 'Hackathon',
      workMode: 'Remote',
      deadline: '2026-12-28',
      eligibility: 'Undergraduate & Graduate Students',
      location: 'Remote / Global',
      difficulty: 'Intermediate',
      requiredSkills: ['Python', 'LLM Systems'],
      preferredSkills: ['TypeScript', 'Evaluation Harness'],
      dateDiscovered: '2026-12-01',
      lastVerifiedDate: todayStr,
      lastUpdated: todayStr,
      freshnessLabel: 'Sample Demo Data',
      matchReason: 'Directly aligns with your AI Engineer goal and Python/TypeScript stack.',
      missingRequirements: ['Deploy working evaluation demo link'],
      recommendedPrepTasks: ['Finalize Citation Copilot API endpoint', 'Prepare 2-minute demo script'],
      status: 'Saved',
      tags: ['AI Engineering', 'Python', 'LLM Systems'],
      url: 'https://example.com/ai-hackathon-demo',
      isDemo: true,
      saved: true,
    },
    {
      userId,
      title: 'Winter Collegiate Systems & Algorithms Challenge',
      organizer: 'ACM Student Chapter Network (Sample Demo)',
      type: 'Competition',
      workMode: 'Remote',
      deadline: '2027-01-14',
      eligibility: 'All Engineering Branches (1st–4th Year)',
      location: 'Online',
      difficulty: 'Intermediate',
      requiredSkills: ['TypeScript', 'Algorithms'],
      preferredSkills: ['System Design & APIs'],
      dateDiscovered: '2026-12-02',
      lastVerifiedDate: todayStr,
      lastUpdated: todayStr,
      freshnessLabel: 'Sample Demo Data',
      matchReason: 'Sharpens problem solving and timed coding speed for internship OAs.',
      missingRequirements: ['Complete 2 timed problem sets'],
      recommendedPrepTasks: ['Review graph & sliding window drills (30 min)'],
      status: 'New',
      tags: ['Algorithms', 'TypeScript', 'Problem Solving'],
      url: 'https://example.com/algorithms-demo',
      isDemo: true,
      saved: false,
    },
    {
      userId,
      title: 'Production ML Evaluation & Vector Search Workshop',
      organizer: 'Open Source AI Guild (Sample Demo)',
      type: 'Workshop',
      workMode: 'Remote',
      deadline: '2026-12-19',
      eligibility: 'Open to Students with Basic Python',
      location: 'Online Live',
      difficulty: 'Beginner',
      requiredSkills: ['Python'],
      preferredSkills: ['RAG & Vector Databases'],
      dateDiscovered: '2026-12-01',
      lastVerifiedDate: todayStr,
      lastUpdated: todayStr,
      freshnessLabel: 'Sample Demo Data',
      matchReason: 'Directly targets your #1 missing skill gap (RAG & Vector Databases).',
      missingRequirements: [],
      recommendedPrepTasks: ['Bring Citation Copilot repo questions for Q&A'],
      status: 'New',
      tags: ['RAG', 'Evaluation', 'MLOps'],
      url: 'https://example.com/ml-workshop-demo',
      isDemo: true,
      saved: false,
    },
    {
      userId,
      title: 'Spring Campus Engineering Summit & Demo Day',
      organizer: 'Tech Founders Campus Collective (Sample Demo)',
      type: 'Tech Event',
      workMode: 'Hybrid',
      deadline: '2027-02-05',
      eligibility: 'Students with at least 1 GitHub project',
      location: profile.preferredLocation || 'Hybrid',
      difficulty: 'Advanced',
      requiredSkills: ['Git', 'Public GitHub Repo'],
      preferredSkills: ['Live Demo'],
      dateDiscovered: '2026-12-03',
      lastVerifiedDate: todayStr,
      lastUpdated: todayStr,
      freshnessLabel: 'Sample Demo Data',
      matchReason: 'Strong venue to showcase your finished flagship project to hiring engineers.',
      missingRequirements: ['Mark 1 project Showcased with live demo'],
      recommendedPrepTasks: ['Complete Project Proof Review before submitting demo slot'],
      status: 'New',
      tags: ['Networking', 'Startups', 'Showcase'],
      url: 'https://example.com/summit-demo',
      isDemo: true,
      saved: false,
    },
  ];

  const applications: Array<Omit<ApplicationDoc, 'id' | 'createdAt' | 'updatedAt'>> = [
    {
      userId,
      company: 'Aether Labs (Sample Demo)',
      role: isAiFocused ? 'AI Engineering Intern' : 'Software Engineering Intern',
      type: 'Internship',
      location: profile.preferredLocation || 'Remote / Hybrid',
      workMode: 'Hybrid',
      deadline: '2027-01-15',
      requiredSkills: isAiFocused ? ['Python', 'TypeScript', 'RAG & Vector Databases'] : ['TypeScript', 'React', 'SQL'],
      preferredSkills: ['MLOps & Model Evaluation', 'Automated Testing'],
      eligibility: 'Current 2nd–4th year CS/Engineering student',
      sourceUrl: 'https://example.com/aether-labs-intern-demo',
      dateDiscovered: '2026-12-01',
      lastVerifiedDate: todayStr,
      matchScore: 86,
      matchReason: 'Strong Python + TypeScript overlap; finishing RAG benchmark closes the last gap.',
      missingRequirements: [isAiFocused ? 'RAG & Vector Databases benchmark repo' : 'Automated API test suite'],
      recommendedPrepTasks: ['Attach AI Engineer resume version', 'Practice 2 project deep-dive interview questions'],
      attachedResumeVersionId: 'rv-primary',
      status: 'Saved',
      notes: 'Sample demo internship listing matched to your current skills and target goal.',
      isDemo: true,
    },
    {
      userId,
      company: 'Vertex Cloud Systems (Sample Demo)',
      role: isAiFocused ? 'Applied ML Platform Intern' : 'Full-Stack Product Intern',
      type: 'Internship',
      location: 'Bengaluru / San Francisco',
      workMode: 'Hybrid',
      deadline: '2027-01-25',
      requiredSkills: isAiFocused ? ['Python', 'PyTorch & Transformers'] : ['React', 'TypeScript', 'System Design & APIs'],
      preferredSkills: ['Docker & CI/CD Pipelines'],
      eligibility: 'Undergraduate returning for 2027 graduation',
      sourceUrl: 'https://example.com/vertex-cloud-demo',
      dateDiscovered: '2026-12-02',
      lastVerifiedDate: todayStr,
      matchScore: 78,
      matchReason: 'Good language match; mock interview practice will sharpen system architecture answers.',
      missingRequirements: ['Docker deployment proof'],
      recommendedPrepTasks: ['Rehearse 1 system design answer in Mock Interview studio'],
      attachedResumeVersionId: 'rv-primary',
      status: 'Applied',
      notes: 'Sample demo application — practice resume-based interview questions for this role.',
      isDemo: true,
    },
    {
      userId,
      company: 'QuantCore Research (Sample Demo)',
      role: isAiFocused ? 'Junior AI Systems Engineer' : 'Junior Platform Engineer',
      type: 'Full-Time',
      location: 'Hybrid',
      workMode: 'Onsite',
      deadline: '2027-02-10',
      requiredSkills: isAiFocused ? ['Python', 'MLOps & Model Evaluation', 'SQL'] : ['TypeScript', 'Docker & CI/CD Pipelines', 'Automated Testing'],
      preferredSkills: ['Latency Profiling'],
      eligibility: 'Final year or strong internship portfolio',
      sourceUrl: 'https://example.com/quantcore-demo',
      dateDiscovered: '2026-12-03',
      lastVerifiedDate: todayStr,
      matchScore: 72,
      matchReason: 'Stretch role requiring latency & evaluation metrics on your portfolio.',
      missingRequirements: ['MLOps & Model Evaluation', 'Latency benchmarks'],
      recommendedPrepTasks: ['Close MLOps & Model Evaluation gap before applying'],
      attachedResumeVersionId: 'rv-primary',
      status: 'Saved',
      notes: 'Sample demo stretch role — close remaining skill gaps before applying.',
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
    content: `Welcome to CareerOS, ${profile.name}. Your Career DNA is synced for **${profile.careerGoal}** (${profile.academicYear}, ${profile.college}, ${profile.weeklyLearningHours ?? 10}h/week). Ask me to refine your First 7 Days plan, inspect your top skill gap, or prepare a tailored application.`,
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
  graduationTimeline: 'May 2027',
  academicPerformance: '8.7 CGPA',
  placementTimeline: 'Summer 2027 Internship Cycle',
  technicalSkills: ['Python', 'TypeScript', 'React', 'SQL', 'Git', 'Scikit-learn'],
  nonTechnicalSkills: ['Technical Writing', 'System Design Communication', 'Team Collaboration'],
  certifications: ['DeepLearning.AI — Prompt Engineering', 'AWS Cloud Foundations (In Progress)'],
  skillConfidence: {
    Python: 4,
    TypeScript: 4,
    React: 4,
    SQL: 3,
    Git: 4,
    'Scikit-learn': 3,
  },
  interests: ['Generative AI', 'LLM Agents', 'Distributed Systems', 'Open Source'],
  careerGoal: 'AI Engineer',
  alternativeRoles: ['ML Systems Engineer', 'Full-Stack AI Product Engineer'],
  goalType: 'Internship',
  weeklyLearningHours: 12,
  preferredLocation: 'Remote / Bengaluru / San Francisco',
  learningStyle: 'Hands-on Projects',
  existingProjects: 'Built a campus lecture summarizer using Python and a React task planner.',
  experienceLevel: 'Intermediate',
  linkedinUrl: 'https://linkedin.com/in/aarav-mehta-demo',
  githubUrl: 'https://github.com/aarav-mehta-demo',
  portfolioBio: '3rd-year CS undergraduate building evaluation-driven AI systems and full-stack developer tools.',
  resumeSummary:
    'B.Tech CSE junior with Python, TypeScript, React, and Scikit-learn experience. Built a lecture summarizer processing 120+ PDFs and led a 4-person college coding workshop.',
  readinessScore: 58,
  readinessHistory: [
    {
      date: 'Wk 1',
      score: 42,
      previousScore: 36,
      delta: 6,
      reason: 'Added core Python, TypeScript, and React skills',
      triggerAction: 'skills_added',
      updatedAt: '2026-11-12T10:00:00.000Z',
    },
    {
      date: 'Wk 2',
      score: 49,
      previousScore: 42,
      delta: 7,
      reason: 'Completed Milestone 1: Core Foundations',
      triggerAction: 'milestone_completed',
      updatedAt: '2026-11-19T10:00:00.000Z',
    },
    {
      date: 'Wk 3',
      score: 54,
      previousScore: 49,
      delta: 5,
      reason: 'Started Citation-Grounded Research Copilot build',
      triggerAction: 'project_updated',
      updatedAt: '2026-11-26T10:00:00.000Z',
    },
    {
      date: 'Baseline',
      score: 58,
      previousScore: 54,
      delta: 4,
      reason: 'Linked GitHub, LinkedIn & resume summary',
      triggerAction: 'identity_updated',
      updatedAt: '2026-12-01T10:00:00.000Z',
    },
  ],
  lastReadinessUpdate: {
    previousScore: 54,
    currentScore: 58,
    delta: 4,
    reason: 'Linked GitHub, LinkedIn & resume summary',
    triggerAction: 'identity_updated',
    updatedAt: '2026-12-01T10:00:00.000Z',
  },
  studyStreak: {
    currentDays: 4,
    bestDays: 6,
    lastActiveDate: '2026-12-03',
  },
  notificationPreferences: DEFAULT_NOTIFICATION_PREFERENCES,
  lastActiveSession: {
    module: 'build',
    label: 'Citation-Grounded Research Copilot',
    detail: 'Verify evaluation benchmarks & README checklist',
    updatedAt: '2026-12-03T18:30:00.000Z',
  },
  weeklyReflections: [
    {
      id: 'refl-1',
      weekLabel: 'Nov 25 – Dec 01',
      confidenceRating: 4,
      whatChangedSummary: 'Linked GitHub & Identity summary (+4 readiness pts) and started Citation Copilot.',
      reflectionNote: 'Focusing on measurable retrieval evaluation helped clarify what to build next.',
      nextWeekFocus: 'Close RAG & Vector Databases gap and add unit tests to Citation Copilot.',
      createdAt: '2026-12-01T18:00:00.000Z',
    } as WeeklyReflectionEntry,
  ],
  taskHistory: [],
  first7DaysPlan: [
    {
      day: 1,
      title: 'Map RAG & Vector Database gaps for AI Engineer internships',
      estimatedMinutes: 25,
      reason: 'Python and React are strong, but LLM retrieval & evaluation appear in most target AI intern specs.',
      completionCriteria: 'Run Career Gap Detector and track 2 missing AI systems skills.',
      expectedOutcome: 'Ranked gap list tied to real internship requirements.',
      targetModule: 'learn',
      completed: false,
    },
    {
      day: 2,
      title: 'Benchmark AI Engineer vs ML Systems Engineer fit',
      estimatedMinutes: 20,
      reason: 'Clarifies whether to emphasize product-facing LLM apps or model infrastructure.',
      completionCriteria: 'Run AI Discovery comparison and confirm target role.',
      expectedOutcome: 'Focused role positioning for your resume and portfolio.',
      targetModule: 'discover',
      completed: false,
    },
    {
      day: 3,
      title: 'Complete a 4-question PyTorch & Transformers quiz',
      estimatedMinutes: 15,
      reason: 'Verifies practical understanding before building your capstone.',
      completionCriteria: 'Submit quiz and review all missed explanations.',
      expectedOutcome: 'Verified mastery checkpoint on Career DNA.',
      targetModule: 'learn',
      completed: false,
    },
    {
      day: 4,
      title: 'Finalize Citation-Grounded Research Copilot acceptance criteria',
      estimatedMinutes: 30,
      reason: 'Concrete metrics turn a student project into interview proof.',
      completionCriteria: 'Verify retrieval latency & precision targets in Build & Showcase.',
      expectedOutcome: 'Clear project brief ready for implementation.',
      targetModule: 'build',
      completed: false,
    },
    {
      day: 5,
      title: 'Ship evaluation script & push GitHub checklist updates',
      estimatedMinutes: 45,
      reason: 'Demonstrates measurable AI evaluation rigor on GitHub.',
      completionCriteria: 'Check off 2 GitHub checklist items and link repository.',
      expectedOutcome: 'Verifiable public proof of engineering skill.',
      targetModule: 'build',
      completed: false,
    },
    {
      day: 6,
      title: 'Audit resume bullets for ATS alignment',
      estimatedMinutes: 25,
      reason: 'Quantified impact bullets boost automated screening pass rates.',
      completionCriteria: 'Run ATS Audit and apply upgraded bullets.',
      expectedOutcome: 'ATS-calibrated resume summary and LinkedIn headline.',
      targetModule: 'identity',
      completed: false,
    },
    {
      day: 7,
      title: 'Rehearse 1 AI Engineering mock interview',
      estimatedMinutes: 30,
      reason: 'Prepares concise architecture explanations for internship screens.',
      completionCriteria: 'Complete 2 mock interview questions with AI scoring.',
      expectedOutcome: 'Scored interview feedback saved to your tracker.',
      targetModule: 'jobs',
      completed: false,
    },
  ],
};

AI_ENGINEER_DEMO_PROFILE.careerDiagnosis = buildDefaultCareerDiagnosis(AI_ENGINEER_DEMO_PROFILE);
AI_ENGINEER_DEMO_PROFILE.resumeVersions = buildDefaultResumeVersions(AI_ENGINEER_DEMO_PROFILE);
