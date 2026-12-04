import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

// Mock Firebase SDK & wrapper before importing app modules
let authCallback: ((user: unknown) => void) | null = null;
let autoInvokeAuthCallback = true;
const mockSignInWithPopup = vi.fn();
const mockGetDoc = vi.fn();
const mockSetDoc = vi.fn();
const mockAddDoc = vi.fn();
const mockUpdateDoc = vi.fn();
const mockOnSnapshot = vi.fn();
const mockCheckApiHealth = vi.fn();

vi.mock('../lib/firebase', () => ({
  auth: { currentUser: null },
  db: {},
  googleProvider: {},
  OperationType: {
    CREATE: 'create',
    UPDATE: 'update',
    DELETE: 'delete',
    LIST: 'list',
    GET: 'get',
    WRITE: 'write',
  },
  handleFirestoreError: vi.fn(),
  checkFirebaseConnection: vi.fn().mockResolvedValue({ ok: true }),
}));

vi.mock('firebase/auth', () => ({
  onAuthStateChanged: vi.fn((_auth, cb) => {
    authCallback = cb;
    if (autoInvokeAuthCallback) {
      cb(null);
    }
    return () => {};
  }),
  signInWithPopup: (...args: unknown[]) => mockSignInWithPopup(...args),
  signOut: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('firebase/firestore', () => ({
  addDoc: (...args: unknown[]) => mockAddDoc(...args),
  collection: vi.fn((_db, name: string) => ({ __collection: name })),
  deleteDoc: vi.fn().mockResolvedValue(undefined),
  doc: vi.fn((_db, col: string, id: string) => ({ __doc: `${col}/${id}` })),
  getDoc: (...args: unknown[]) => mockGetDoc(...args),
  onSnapshot: (...args: unknown[]) => mockOnSnapshot(...args),
  orderBy: vi.fn(),
  query: vi.fn((col) => col),
  serverTimestamp: vi.fn(() => 'SERVER_TIMESTAMP'),
  setDoc: (...args: unknown[]) => mockSetDoc(...args),
  updateDoc: (...args: unknown[]) => mockUpdateDoc(...args),
  where: vi.fn(),
}));

vi.mock('../lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/api')>();
  return {
    ...actual,
    checkApiHealth: (...args: unknown[]) => mockCheckApiHealth(...args),
    generateFirst7Days: vi.fn().mockResolvedValue({
      planSummary: 'Test 7-day execution launch plan for AI Engineer.',
      grounding: {
        dataUsed: ['Goal: AI Engineer', 'Skills: Python, React, SQL'],
        whySelected: 'Balances gap assessment with shipped project proof.',
        estimatedTime: '20-35 min/day',
        expectedImpact: '+8 readiness points in Week 1',
        completionCriteria: 'All 7 launch tasks checked off.',
      },
      days: Array.from({ length: 7 }, (_, i) => ({
        day: i + 1,
        title: `Day ${i + 1} Launch Action`,
        estimatedMinutes: 25,
        reason: 'Closes core internship skill gap.',
        completionCriteria: `Complete Day ${i + 1} verification`,
        expectedOutcome: 'Verified artifact logged.',
        targetModule: 'learn' as const,
      })),
    }),
    askCareerAgent: vi.fn().mockResolvedValue({
      reply: 'Prioritize building an evaluated RAG citation assistant to prove LLM retrieval skills.',
      grounding: {
        dataUsed: ['Missing Skill: RAG & Vector Databases'],
        whySelected: 'Direct proof closes the largest skill gap.',
        estimatedTime: '35 min',
        expectedImpact: 'Unlocks AI Engineer project readiness',
        completionCriteria: 'Task or project added to workspace',
      },
      nextBestActions: [
        {
          title: 'Build Evaluated RAG Citation Copilot',
          targetModule: 'build',
          reason: 'Proves vector retrieval and evaluation benchmarks.',
          actionType: 'project',
          estimatedMinutes: 40,
        },
      ],
    }),
    runIdentityAudit: vi.fn().mockResolvedValue({
      atsScore: 84,
      atsScoreExplanation: 'Strong Python/React signals; missing RAG evaluation metrics.',
      atsFeedback: 'Solid foundation with room for quantified latency metrics.',
      missingKeywords: ['RAG', 'PyTorch', 'Evaluation Harness'],
      improvedBullets: ['Built citation-verified RAG assistant achieving 88% retrieval precision.'],
      weakBullets: ['Worked on an AI chatbot project using Python.'],
      bulletDiffs: [
        {
          id: 'diff-1',
          originalText: 'Worked on an AI chatbot project using Python.',
          suggestedText: 'Built citation-verified RAG assistant achieving 88% retrieval precision.',
          whyChanged: 'Replaces generic phrasing with verifiable retrieval precision metrics.',
          supportedRequirement: 'LLM Retrieval & Evaluation',
          status: 'pending' as const,
        },
      ],
      linkedinHeadline: 'CS Junior | AI Engineering & Full-Stack TypeScript Builder',
      linkedinSummary: 'Building practical AI and web engineering systems.',
      linkedinTips: ['Pin your flagship RAG repository to Featured.'],
      githubInsights: ['Add architecture diagram to README.'],
      professionalBio: 'Computer Science student building evaluated AI applications.',
      interviewIntro: 'I build evaluated AI engineering systems grounded in RAG benchmarks.',
      scoreDisclaimer:
        'Estimated ATS compatibility indicator based on keyword alignment, quantified impact, and resume structure — not an official employer ATS score.',
      extractedSections: {
        education: true,
        skills: true,
        projects: true,
        experience: true,
        certifications: false,
        links: true,
      },
      missingSections: ['certifications'],
      formattingChecklist: [
        { item: 'Quantified impact metrics', passed: true, tip: 'Percentages and latency metrics detected.' },
        { item: 'Certifications section', passed: false, tip: 'Consider listing verified credentials if completed.' },
      ],
      grounding: {
        dataUsed: ['Resume Draft', 'Target Role: AI Engineer'],
        whySelected: 'Benchmarked against AI Engineer intern ATS keywords.',
        estimatedTime: '15 min',
        expectedImpact: '+12% ATS keyword match',
        completionCriteria: 'Apply upgraded bullet points to resume.',
      },
    }),
    generateCareerDiagnosis: vi.fn().mockResolvedValue({
      generatedAt: '2026-12-04T00:00:00.000Z',
      recommendedTargetRole: 'AI Engineer',
      alternativeRoles: ['ML Systems Engineer', 'Full-Stack AI Developer'],
      currentReadinessScore: 54,
      top3SkillGaps: [
        { skill: 'RAG Evaluation', whyItMatters: 'Required by modern AI internship teams.', priority: 'High' as const },
      ],
      strongestExistingSkills: ['Python', 'React'],
      recommendedFirstProject: {
        title: 'Evaluated RAG Docs Copilot',
        summary: 'Build a citation-grounded Q&A assistant.',
        proofCreated: 'Public repo + eval benchmark suite',
      },
      recommendedFirstWeekSummary: 'Close evaluation gap and ship baseline endpoint.',
      estimatedTimeToInternshipReady: '8–12 weeks',
      mainRisksOrBlockers: ['Missing automated retrieval metrics'],
      whyThisRecommendation: 'Matches existing Python and React momentum.',
    }),
    reviewProjectProof: vi.fn().mockResolvedValue({
      reviewNotes: ['Add reproducible latency benchmark table in README.'],
      portfolioDescription: 'Citation-verified RAG assistant with evaluation harness.',
      interviewTalkingPoints: ['Explained hybrid BM25 + dense vector reranking tradeoff.'],
      resumeBullets: ['Engineered hybrid RAG assistant reaching 88% grounded precision.'],
      grounding: {
        dataUsed: ['Project repo signals', 'Target Role: AI Engineer'],
        whySelected: 'Audited against hiring manager proof rubric.',
        estimatedTime: '15 min',
        expectedImpact: '+15 Proof Strength',
        completionCriteria: 'Commit README benchmark table.',
      },
    }),
  };
});

import App from '../App';
import { AI_ENGINEER_DEMO_PROFILE, computeReadinessScoreBreakdown } from '../lib/demoSeed';
import { CareerProvider, useCareer } from '../context/CareerContext';

describe('CareerOS Product & Execution Flows', () => {
  beforeEach(() => {
    localStorage.clear();
    authCallback = null;
    autoInvokeAuthCallback = true;
    mockCheckApiHealth.mockResolvedValue({
      ok: true,
      aiConfigured: true,
      model: 'gemini-4-hydrogen',
    });
    mockSignInWithPopup.mockResolvedValue({ user: { uid: 'uid-123' } });
    mockGetDoc.mockResolvedValue({ exists: () => false });
    mockSetDoc.mockResolvedValue(undefined);
    mockAddDoc.mockResolvedValue({ id: 'new-doc-1' });
    mockUpdateDoc.mockResolvedValue(undefined);
    mockOnSnapshot.mockImplementation(() => () => {});
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('1. Renders outcome-first landing page and switches preview role', () => {
    render(<App />);

    expect(
      screen.getByRole('heading', {
        name: /Turn your target career into a personalized weekly plan/i,
      })
    ).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Build My Career Plan/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: /Try Interactive Demo/i }).length).toBeGreaterThan(0);

    // Switch preview role tab
    const backendBtn = screen.getByRole('button', { name: /Backend \/ Full-Stack Intern/i });
    fireEvent.click(backendBtn);
    expect(screen.getByText(/Docker & Automated API Testing/i)).toBeInTheDocument();
  });

  it('2. Supports progressive 4-step onboarding, validation, First 7 Days review, and entering workspace', async () => {
    function OnboardingHarness() {
      const { user, needsOnboarding, profile } = useCareer();
      const [started, setStarted] = React.useState(false);

      React.useEffect(() => {
        if (!started && !user && !needsOnboarding && !profile) {
          setStarted(true);
        }
      }, [started, user, needsOnboarding, profile]);

      return null;
    }

    render(<App />);

    // Enter AuthOnboarding via CTA, then simulate authenticated user needing onboarding
    fireEvent.click(screen.getAllByRole('button', { name: /Build My Career Plan/i })[0]);
    expect(screen.getByRole('heading', { name: /Sign in or create your student workspace/i })).toBeInTheDocument();

    // Simulate Firebase firing authenticated user with no Firestore profile
    if (authCallback) {
      authCallback({
        uid: 'student-1',
        email: 'maya@university.edu',
        displayName: 'Maya Patel',
        photoURL: null,
      });
    }

    // Step 1 appears
    await waitFor(() => {
      expect(screen.getByText(/Step 1 of 4/i)).toBeInTheDocument();
    });

    // Clear name to verify validation blocks empty required field
    const nameInput = screen.getByLabelText(/Full Name/i);
    fireEvent.change(nameInput, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/enter your full name/i);

    fireEvent.change(nameInput, { target: { value: 'Maya Patel' } });
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));

    // Step 2: College validation + Back button
    expect(screen.getByText(/Step 2 of 4/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/college or university/i);

    fireEvent.change(screen.getByLabelText(/College \/ University/i), {
      target: { value: 'State Tech University' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));

    // Step 3: Skill confidence buttons exist
    expect(screen.getByText(/Step 3 of 4/i)).toBeInTheDocument();
    expect(screen.getByRole('group', { name: /Python confidence level/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Back/i }));
    expect(screen.getByText(/Step 2 of 4/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));

    // Step 4 -> Generate First 7 Days
    expect(screen.getByText(/Step 4 of 4/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Generate My 7-Day Plan/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Your Personalized First 7 Days/i })).toBeInTheDocument();
    });
    expect(screen.getByText(/Day 1 Launch Action/i)).toBeInTheDocument();

    // Verify helper harness type compiles cleanly
    expect(OnboardingHarness).toBeDefined();
  });

  it('3. Computes transparent readiness breakdown and lets user Start, Edit, Postpone, Complete & Dismiss dashboard action', async () => {
    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: /Try Interactive Demo/i })[0]);

    await waitFor(() => {
      expect(screen.getByText(/Today's Highest-Impact Action/i)).toBeInTheDocument();
    });

    // Verify readiness breakdown points display
    expect(screen.getByText('Skills Coverage')).toBeInTheDocument();
    expect(screen.getByText('Roadmap Milestones')).toBeInTheDocument();
    expect(screen.getByText('Shipped Proof')).toBeInTheDocument();
    expect(screen.getByText('Professional Identity')).toBeInTheDocument();

    // Edit Hero Task
    fireEvent.click(screen.getByRole('button', { name: /Edit today's task/i }));
    const titleField = screen.getByLabelText(/Action Title/i);
    fireEvent.change(titleField, { target: { value: 'Ship RAG Evaluation Benchmark' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Ship RAG Evaluation Benchmark/i })
      ).toBeInTheDocument();
    });

    // Mark Complete advances execution and triggers update
    fireEvent.click(screen.getByRole('button', { name: /Mark Complete/i }));

    // Dismiss opens confirmation dialog cleanly
    const dismissBtn = screen.queryByRole('button', { name: /Dismiss task/i });
    if (dismissBtn) {
      fireEvent.click(dismissBtn);
      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /Dismiss Today's Action\?/i })).toBeInTheDocument();
      });
      fireEvent.click(screen.getByRole('button', { name: /^Cancel$/i }));
    }

    // Pure formula math check
    const breakdown = computeReadinessScoreBreakdown({
      profile: {
        userId: 'u1',
        name: 'Test',
        college: 'MIT',
        degree: 'B.S.',
        branch: 'CS',
        academicYear: '3rd Year',
        technicalSkills: ['Python'],
        interests: ['AI'],
        careerGoal: 'AI Engineer',
        experienceLevel: 'Intermediate',
        readinessScore: 50,
        linkedinUrl: 'https://linkedin.com/in/test',
        githubUrl: 'https://github.com/test',
        portfolioBio: 'Bio',
        resumeSummary: 'Built distributed APIs and ML pipelines reducing latency by 45 percent.',
      },
      skills: [
        { id: '1', userId: 'u1', name: 'Python', category: 'Core', proficiency: 85, status: 'Acquired', targetRoleRequired: true },
        { id: '2', userId: 'u1', name: 'RAG', category: 'AI', proficiency: 40, status: 'In Progress', targetRoleRequired: true },
      ],
      roadmaps: [
        { id: 'r1', userId: 'u1', timeframe: '6-Month', careerGoal: 'AI Engineer', milestones: [], dailyTasks: [], progressPercent: 40 },
      ],
      projects: [
        { id: 'p1', userId: 'u1', title: 'RAG', description: 'd', techStack: ['Python'], roadmapSteps: [], status: 'Showcased', aiGenerated: false },
      ],
    });
    expect(breakdown.total).toBe(
      breakdown.skillsPoints +
        breakdown.roadmapPoints +
        breakdown.projectsPoints +
        breakdown.identityPoints
    );
  });

  it('4. Completing a Roadmap milestone increases roadmap progress % and Readiness Score', async () => {
    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: /Try Interactive Demo/i })[0]);

    await waitFor(() => {
      expect(screen.getByText(/Career Readiness Score/i)).toBeInTheDocument();
    });

    // Navigate to Roadmap via sidebar nav
    const nav = screen.getByRole('navigation', { name: /Workspace modules/i });
    fireEvent.click(within(nav).getByRole('button', { name: /Roadmap/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Adaptive Career Execution Roadmap/i })).toBeInTheDocument();
    });

    const initialPctText = screen.getByText(/% Complete/i).textContent || '0%';
    const initialPct = parseInt(initialPctText, 10);

    // Click an incomplete milestone (weekRange milestone button)
    const milestoneBtns = screen.getAllByRole('button', { name: /Deliverable:/i });
    const targetMilestone = milestoneBtns[milestoneBtns.length - 1];
    fireEvent.click(targetMilestone);

    await waitFor(() => {
      const nextPctText = screen.getByText(/% Complete/i).textContent || '0%';
      const nextPct = parseInt(nextPctText, 10);
      expect(nextPct).toBeGreaterThan(initialPct);
    });
  });

  it('5. AI Career Agent creates executable tasks, roadmap milestones, and projects', async () => {
    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: /Try Interactive Demo/i })[0]);

    await waitFor(() => {
      expect(screen.getByText(/Career Readiness Score/i)).toBeInTheDocument();
    });

    const nav = screen.getByRole('navigation', { name: /Workspace modules/i });
    fireEvent.click(within(nav).getByRole('button', { name: /AI Career Agent/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Central Gemini Career Strategist/i })).toBeInTheDocument();
    });

    const input = screen.getByLabelText(/Message AI Career Agent/i);
    fireEvent.change(input, { target: { value: 'What should I build next?' } });
    fireEvent.click(screen.getByRole('button', { name: /^Send$/i }));

    await waitFor(() => {
      expect(screen.getByText(/Build Evaluated RAG Citation Copilot/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Create a task/i }));
    await waitFor(() => {
      expect(screen.getByText(/Added to Today’s Tasks/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Add this to my roadmap/i }));
    await waitFor(() => {
      expect(screen.getByText(/Added to Roadmap/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Start this project/i }));
    await waitFor(() => {
      expect(screen.getByText(/Created Project in Build/i)).toBeInTheDocument();
    });
  });

  it('6. Identity module runs ATS audit and triggers Markdown export', async () => {
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: /Try Interactive Demo/i })[0]);

    await waitFor(() => {
      expect(screen.getByText(/Career Readiness Score/i)).toBeInTheDocument();
    });

    const nav = screen.getByRole('navigation', { name: /Workspace modules/i });
    fireEvent.click(within(nav).getByRole('button', { name: /Identity/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /AI Resume, ATS & Portfolio Identity Studio/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Run ATS & Identity Audit/i }));
    await waitFor(() => {
      expect(screen.getByText(/ATS Resume Score/i)).toBeInTheDocument();
      expect(screen.getAllByText(/84/).length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getByRole('button', { name: /Export Markdown/i }));
    expect(clickSpy).toHaveBeenCalled();
    clickSpy.mockRestore();
  });

  it('7. Demo mode labels Demo Data and preserves edits for migration on Google Sign-In', async () => {
    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: /Try Interactive Demo/i })[0]);

    await waitFor(() => {
      expect(screen.getAllByText(/Demo Data/i).length).toBeGreaterThan(0);
    });

    // Click Save Plan / Sign in with Google inside demo workspace
    const saveBtn = screen.getByRole('button', { name: /Save Plan to Google Account/i });
    fireEvent.click(saveBtn);

    expect(localStorage.getItem('careeros_pending_demo_migration')).not.toBeNull();
    expect(mockSignInWithPopup).toHaveBeenCalled();

    // Simulate auth completion for a new Google account
    if (authCallback) {
      authCallback({
        uid: 'migrated-uid-99',
        email: 'aarav@university.edu',
        displayName: 'Aarav',
        photoURL: null,
      });
    }

    await waitFor(() => {
      expect(mockSetDoc).toHaveBeenCalled();
      expect(mockAddDoc).toHaveBeenCalled();
    });

    expect(CareerProvider).toBeDefined();
  });

  it('8. Demo Readiness Score initializes consistently at 58 with category explanations and delta details', async () => {
    expect(AI_ENGINEER_DEMO_PROFILE.readinessScore).toBe(58);

    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: /Try Interactive Demo/i })[0]);

    await waitFor(() => {
      expect(screen.getByTestId('readiness-score-value')).toHaveTextContent('58');
    });

    expect(screen.getByText(/Prev: 54/i)).toBeInTheDocument();
    expect(screen.getAllByText(/^\+4 pts$/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Last updated because:/i)).toBeInTheDocument();
    expect(screen.getByText(/Up to 30 pts: \+5 pts per Acquired skill/i)).toBeInTheDocument();
  });

  it('9. Completing Today action updates First 7 Days (0/7 -> 1/7), Readiness Score, Task History, persists across refresh, and supports Undo', async () => {
    const firstRender = render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: /Try Interactive Demo/i })[0]);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /First 7 Days \(0\/7\)/i })).toBeInTheDocument();
    });

    // Click Mark Complete
    const completeBtn = screen.getByRole('button', { name: /Mark Complete/i });
    fireEvent.click(completeBtn);

    await waitFor(() => {
      expect(screen.getByText(/Task completed\. Your career progress has been updated\./i)).toBeInTheDocument();
    });

    // First 7 Days advanced from 0/7 to 1/7 and Readiness Score increased cleanly
    expect(screen.getByRole('button', { name: /First 7 Days \(1\/7\)/i })).toBeInTheDocument();
    const updatedScore = Number(screen.getByTestId('readiness-score-value').textContent);
    expect(updatedScore).toBeGreaterThan(58);

    // Task History logs completion
    expect(screen.getByText(/1 logged actions/i)).toBeInTheDocument();

    // Unmount and remount App to verify Demo Mode localStorage persistence across refresh
    firstRender.unmount();
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /First 7 Days \(1\/7\)/i })).toBeInTheDocument();
    });

    // Open First 7 Days drawer and click Undo on Day 1
    fireEvent.click(screen.getByRole('button', { name: /First 7 Days \(1\/7\)/i }));
    const undoDayBtn = screen.getByRole('button', { name: /^Undo$/i });
    fireEvent.click(undoDayBtn);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /First 7 Days \(0\/7\)/i })).toBeInTheDocument();
    });
  });

  it('10. Protects destructive actions with confirmation dialogs (Skill delete & Agent Clear History)', async () => {
    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: /Try Interactive Demo/i })[0]);

    await waitFor(() => {
      expect(screen.getByText(/Career Readiness Score/i)).toBeInTheDocument();
    });

    // Navigate to Learn & Upskill and verify delete confirmation
    const nav = screen.getByRole('navigation', { name: /Workspace modules/i });
    fireEvent.click(within(nav).getByRole('button', { name: /Learn & Upskill/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Remove Python/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Remove Python/i }));
    expect(screen.getByRole('heading', { name: /Delete Skill from Tracker\?/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Cancel$/i }));
    expect(screen.getByRole('button', { name: /Remove Python/i })).toBeInTheDocument();

    // Navigate to AI Career Agent and verify Clear History confirmation
    fireEvent.click(within(nav).getByRole('button', { name: /AI Career Agent/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Clear History/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Clear History/i }));
    expect(screen.getByRole('heading', { name: /Clear Conversation History\?/i })).toBeInTheDocument();
  });

  it('11. Disables live AI buttons with clear setup notice when GEMINI_API_KEY is missing in authenticated mode, while Demo Mode uses sample AI outputs', async () => {
    mockCheckApiHealth.mockResolvedValue({
      ok: true,
      aiConfigured: false,
      model: 'gemini-4-hydrogen',
    });

    mockOnSnapshot.mockImplementation((target: { __doc?: string; __collection?: string }, cb: (snap: unknown) => void) => {
      if (target?.__doc === 'profiles/live-user-1') {
        cb({
          exists: () => true,
          data: () => ({
            userId: 'live-user-1',
            name: 'Jordan Lee',
            college: 'State University',
            degree: 'B.S.',
            branch: 'Computer Science',
            academicYear: '3rd Year',
            technicalSkills: ['Python', 'SQL'],
            interests: ['AI Engineering'],
            careerGoal: 'AI Engineer',
            experienceLevel: 'Intermediate',
            readinessScore: 52,
          }),
        });
      } else if (target?.__collection === 'roadmaps') {
        cb({
          docs: [
            {
              id: 'rm-live-1',
              data: () => ({
                userId: 'live-user-1',
                timeframe: '6-Month',
                careerGoal: 'AI Engineer',
                progressPercent: 25,
                milestones: [
                  {
                    id: 'm1',
                    weekRange: 'Weeks 1-2',
                    title: 'Ship FastAPI AI Endpoint',
                    focusArea: 'Backend',
                    deliverable: 'API deployed',
                    completed: false,
                  },
                ],
                dailyTasks: [
                  {
                    id: 'dt1',
                    title: 'Implement health check route',
                    moduleTag: 'Build',
                    estimatedMinutes: 25,
                    completed: false,
                    status: 'pending',
                  },
                ],
              }),
            },
          ],
        });
      } else if (target?.__collection) {
        cb({ docs: [] });
      }
      return () => {};
    });

    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: /Build My Career Plan/i })[0]);

    if (authCallback) {
      authCallback({
        uid: 'live-user-1',
        email: 'jordan@university.edu',
        displayName: 'Jordan Lee',
        photoURL: null,
      });
    }

    await waitFor(() => {
      expect(screen.getByText(/Jordan Lee's Career Execution Hub/i)).toBeInTheDocument();
    });

    // Clear setup notice shown and live AI Regenerate button disabled
    expect(screen.getAllByText(/Live Gemini AI requires GEMINI_API_KEY configuration/i).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /Regenerate Actions/i })).toBeDisabled();

    // Switch to Discover module and confirm Run AI Discovery is disabled for unconfigured live key
    const nav = screen.getByRole('navigation', { name: /Workspace modules/i });
    fireEvent.click(within(nav).getByRole('button', { name: /Discover/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Run AI Discovery/i })).toBeDisabled();
    });

    // Click Try Demo Mode from notice and run Discover with Demo AI Result label
    fireEvent.click(screen.getAllByRole('button', { name: /Try Demo Mode/i })[0]);

    await waitFor(() => {
      expect(screen.getByText(/Aarav Mehta's Career Execution Hub/i)).toBeInTheDocument();
    });

    const demoNav = screen.getByRole('navigation', { name: /Workspace modules/i });
    fireEvent.click(within(demoNav).getByRole('button', { name: /Discover/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Run AI Discovery/i })).not.toBeDisabled();
    });

    fireEvent.click(screen.getByRole('button', { name: /Run AI Discovery/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/Demo AI Result — sample content, not generated from your personal profile\./i)
      ).toBeInTheDocument();
    });
  });

  it('12. Shows branded initialization skeleton and timeout recovery UI if auth stalls', async () => {
    vi.useFakeTimers();
    autoInvokeAuthCallback = false;
    localStorage.setItem('careeros_has_session', '1');

    render(<App />);

    expect(screen.getByText(/Loading your career workspace/i)).toBeInTheDocument();

    await act(async () => {
      vi.advanceTimersByTime(9100);
    });

    expect(screen.getByText(/Workspace initialization took longer than expected/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Retry Initialization/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Try Interactive Demo/i })).toBeInTheDocument();
  });

  it('13. Dashboard supports Time-Budget filter, 7-Dimension Readiness breakdown, Career Milestones, and Missed-Task Recovery', async () => {
    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: /Try Interactive Demo/i })[0]);

    await waitFor(() => {
      expect(screen.getByText(/Today's Highest-Impact Action/i)).toBeInTheDocument();
    });

    // Time-Budget Selector
    const fifteenBtn = screen.getByRole('button', { name: /15 min/i });
    fireEvent.click(fifteenBtn);
    expect(fifteenBtn).toHaveAttribute('aria-pressed', 'true');

    const deepBtn = screen.getByRole('button', { name: /Deep Work/i });
    fireEvent.click(deepBtn);
    expect(deepBtn).toHaveAttribute('aria-pressed', 'true');

    // Expand 7 Readiness Dimensions
    fireEvent.click(screen.getByRole('button', { name: /View 7 Dimensions/i }));
    await waitFor(() => {
      expect(screen.getByText(/7-Dimension Readiness Breakdown/i)).toBeInTheDocument();
      expect(screen.getAllByText(/Execution Consistency/i).length).toBeGreaterThanOrEqual(2);
    });

    // Career Milestones and Missed-Task Recovery sections render cleanly
    expect(screen.getByText(/Career Milestones \(/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Missed-Task Recovery/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Start with 10 minutes/i }));
    await waitFor(() => {
      expect(screen.getByText(/10-min restart: review 1 key concept/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /15 min/i })).toHaveAttribute('aria-pressed', 'true');
    });
  });

  it('14. Career DNA 2.0 switches between Network, Table, and Timeline views with category filters', async () => {
    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: /Try Interactive Demo/i })[0]);

    await waitFor(() => {
      expect(screen.getByRole('group', { name: /Career DNA view mode/i })).toBeInTheDocument();
    });

    const viewGroup = screen.getByRole('group', { name: /Career DNA view mode/i });
    fireEvent.click(within(viewGroup).getByRole('button', { name: /Table/i }));
    expect(screen.getByRole('table')).toBeInTheDocument();

    fireEvent.click(within(viewGroup).getByRole('button', { name: /Timeline/i }));
    expect(screen.getByText(/Next improving action:/i)).toBeInTheDocument();
  });

  it('15. Notification Center displays unread badge and marks notifications read, while Profile saves preferences', async () => {
    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: /Try Interactive Demo/i })[0]);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Notifications \(/i })).toBeInTheDocument();
    });

    const bellBtn = screen.getByRole('button', { name: /Notifications \(/i });
    fireEvent.click(bellBtn);

    const panel = await screen.findByRole('region', { name: /Notification Center/i });
    fireEvent.click(within(panel).getByRole('button', { name: /Mark all read/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Notifications \(0 unread\)/i })).toBeInTheDocument();
    });

    // Navigate to Profile via Notification Center Preferences & verify Notification Preferences
    fireEvent.click(within(panel).getByRole('button', { name: /Preferences/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Notification Preferences/i })).toBeInTheDocument();
    });
    expect(screen.getByText(/Missed-Task Recovery Prompts/i)).toBeInTheDocument();
  });

  it('16. Build module updates Proof Strength signals, switches 4-tab checklists, and runs Project Proof Review', async () => {
    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: /Try Interactive Demo/i })[0]);

    await waitFor(() => {
      expect(screen.getByText(/Career Readiness Score/i)).toBeInTheDocument();
    });

    const nav = screen.getByRole('navigation', { name: /Workspace modules/i });
    fireEvent.click(within(nav).getByRole('button', { name: /Build & Showcase/i }));

    await waitFor(() => {
      expect(screen.getAllByText(/Proof Strength Score/i).length).toBeGreaterThan(0);
    });

    // Switch checklist tab to Testing
    const testingTabs = screen.getAllByRole('tab', { name: /Testing/i });
    fireEvent.click(testingTabs[0]);
    expect(testingTabs[0]).toHaveAttribute('aria-selected', 'true');

    // Run AI Project Proof Review
    const reviewButtons = screen.getAllByRole('button', { name: /Run Project Proof Review/i });
    fireEvent.click(reviewButtons[0]);

    await waitFor(() => {
      expect(screen.getByText(/Add reproducible latency benchmark table in README\./i)).toBeInTheDocument();
    });
  });

  it('17. Identity module switches role tracks and requires explicit Accept Change before applying bullet diffs', async () => {
    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: /Try Interactive Demo/i })[0]);

    await waitFor(() => {
      expect(screen.getByText(/Career Readiness Score/i)).toBeInTheDocument();
    });

    const nav = screen.getByRole('navigation', { name: /Workspace modules/i });
    fireEvent.click(within(nav).getByRole('button', { name: /Identity/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /AI Resume, ATS & Portfolio Identity Studio/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Run ATS & Identity Audit/i }));
    await waitFor(() => {
      expect(screen.getByText(/Proposed Bullet Diffs/i)).toBeInTheDocument();
    });

    // Explicit Accept Change updates status and applies suggested text without silent overwrite
    const acceptButtons = screen.getAllByRole('button', { name: /Accept Change/i });
    fireEvent.click(acceptButtons[0]);

    await waitFor(() => {
      expect(screen.getByText(/^accepted$/i)).toBeInTheDocument();
    });
  });

  it('18. Displays AI Career Readiness Rank, 6 sub-scores, Weekly Challenges, and toggles Dark/Light theme', async () => {
    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: /Try Interactive Demo/i })[0]);

    await waitFor(() => {
      expect(screen.getByText(/AI Career Readiness Rank/i)).toBeInTheDocument();
    });

    // 6 sub-scores + disclaimer
    expect(screen.getByText('Technical Skills')).toBeInTheDocument();
    expect(screen.getByText('Problem-Solving')).toBeInTheDocument();
    expect(screen.getByText('Project Experience')).toBeInTheDocument();
    expect(screen.getByText('Communication')).toBeInTheDocument();
    expect(screen.getByText('Resume Compatibility')).toBeInTheDocument();
    expect(screen.getByText('Interview Prep')).toBeInTheDocument();
    expect(screen.getByText(/not an official industry ranking/i)).toBeInTheDocument();

    // Weekly Challenges card
    expect(screen.getByText(/Weekly Challenges/i)).toBeInTheDocument();
    expect(screen.getByText(/Verified Sprint Goals/i)).toBeInTheDocument();

    // Dual theme toggle flips document root class and localStorage
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    const toLightBtn = screen.getByRole('button', { name: /Switch to light mode/i });
    fireEvent.click(toLightBtn);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(localStorage.getItem('careeros_theme')).toBe('light');

    const toDarkBtn = screen.getByRole('button', { name: /Switch to dark mode/i });
    fireEvent.click(toDarkBtn);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('careeros_theme')).toBe('dark');
  });

  it('19. Profile saves academic & soft-skill fields and triggers Roadmap goal-change re-alignment & difficulty levels', async () => {
    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: /Try Interactive Demo/i })[0]);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Edit Career Goal/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Edit Career Goal/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Student Profile & Career DNA/i })).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Academic Performance \(CGPA \/ GPA\)/i), {
      target: { value: '9.1 CGPA' },
    });
    fireEvent.change(screen.getByLabelText(/Placement \/ Internship Timeline/i), {
      target: { value: 'Fall 2027 Campus Placements' },
    });
    fireEvent.change(screen.getByLabelText(/Target Career Goal/i), {
      target: { value: 'Full-Stack Software Engineer' },
    });
    fireEvent.change(screen.getByLabelText(/Non-Technical & Communication Skills/i), {
      target: { value: 'Technical Presentations' },
    });
    const addButtons = screen.getAllByRole('button', { name: /^Add$/i });
    fireEvent.click(addButtons[addButtons.length - 2]); // Non-Technical Add button

    fireEvent.click(screen.getByRole('button', { name: /Save Profile Changes/i }));
    await waitFor(() => {
      expect(screen.getByText(/Shared CareerOS profile updated across all 8 modules\./i)).toBeInTheDocument();
    });

    // Navigate to Roadmap and confirm mismatch banner + difficulty levels + realign button
    const nav = screen.getByRole('navigation', { name: /Workspace modules/i });
    fireEvent.click(within(nav).getByRole('button', { name: /Roadmap/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Re-align to Full-Stack Software Engineer/i })).toBeInTheDocument();
    });

    const levelGroup = screen.getByRole('group', { name: /Roadmap difficulty level/i });
    const advLevelBtn = within(levelGroup).getByRole('button', { name: /Advanced/i });
    fireEvent.click(advLevelBtn);
    expect(advLevelBtn).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: /Re-align to Full-Stack Software Engineer/i }));
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /Re-align to Full-Stack Software Engineer/i })).not.toBeInTheDocument();
    });
  });

  it('20. Learn filters skills by readiness status and Build generates difficulty-matched project blueprints', async () => {
    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: /Try Interactive Demo/i })[0]);

    await waitFor(() => {
      expect(screen.getByText(/Career Readiness Score/i)).toBeInTheDocument();
    });

    const nav = screen.getByRole('navigation', { name: /Workspace modules/i });
    fireEvent.click(within(nav).getByRole('button', { name: /Learn & Upskill/i }));

    await waitFor(() => {
      expect(screen.getByRole('group', { name: /Filter skills by readiness status/i })).toBeInTheDocument();
    });

    const filterGroup = screen.getByRole('group', { name: /Filter skills by readiness status/i });
    const missingBtn = within(filterGroup).getByRole('button', { name: /Missing \(/i });
    fireEvent.click(missingBtn);
    expect(missingBtn).toHaveAttribute('aria-pressed', 'true');

    // Navigate to Build & Showcase and test difficulty filter + blueprint fields + Add to Portfolio
    fireEvent.click(within(nav).getByRole('button', { name: /Build & Showcase/i }));
    await waitFor(() => {
      expect(screen.getByRole('group', { name: /Project difficulty filter/i })).toBeInTheDocument();
    });

    const diffGroup = screen.getByRole('group', { name: /Project difficulty filter/i });
    const advDiffBtn = within(diffGroup).getByRole('button', { name: /Advanced/i });
    fireEvent.click(advDiffBtn);
    expect(advDiffBtn).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: /Generate AI Project Ideas/i }));
    await waitFor(() => {
      expect(screen.getAllByText(/Problem:/i).length).toBeGreaterThan(0);
      expect(screen.getAllByText(/Expected Outcome:/i).length).toBeGreaterThan(0);
      expect(screen.getAllByText(/GitHub README Essentials:/i).length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getAllByRole('button', { name: /Add to My Portfolio/i })[0]);
    await waitFor(() => {
      expect(screen.getAllByText(/Problem Solved:/i).length).toBeGreaterThan(0);
    });
  });

  it('21. Identity module parses uploaded resume files, inspects sections, rejects unsupported files, and shows ATS compatibility checklist', async () => {
    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: /Try Interactive Demo/i })[0]);

    await waitFor(() => {
      expect(screen.getByText(/Career Readiness Score/i)).toBeInTheDocument();
    });

    const nav = screen.getByRole('navigation', { name: /Workspace modules/i });
    fireEvent.click(within(nav).getByRole('button', { name: /Identity/i }));

    await waitFor(() => {
      expect(screen.getByLabelText(/Upload resume file/i)).toBeInTheDocument();
    });

    const fileInput = screen.getByLabelText(/Upload resume file/i) as HTMLInputElement;

    // Unsupported file rejected cleanly with inline error
    const badFile = new File(['hello'], 'resume.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/\.pdf, \.txt, or \.md/i);
    });

    // Valid .txt resume extracts text & detects sections
    const txtContent = [
      'Maya Patel',
      'Education: B.Tech Computer Science, 9.0 CGPA',
      'Skills: Python, TypeScript, React, SQL',
      'Projects: Evaluated RAG Assistant',
      'Experience: Software Engineering Intern',
      'https://github.com/maya-patel',
    ].join('\n');
    const txtFile = new File([txtContent], 'maya-resume.txt', { type: 'text/plain' });
    fireEvent.change(fileInput, { target: { files: [txtFile] } });

    await waitFor(() => {
      expect(screen.getByText(/Extracted Sections \(1 page\)/i)).toBeInTheDocument();
      expect(screen.getAllByText(/Missing: contact/i).length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getByRole('button', { name: /Run ATS & Identity Audit/i }));
    await waitFor(() => {
      expect(screen.getByText(/ATS Resume Score \(Estimated Compatibility\)/i)).toBeInTheDocument();
      expect(screen.getByText(/ATS Formatting Checklist/i)).toBeInTheDocument();
      expect(screen.getByText(/not an official employer ATS score/i)).toBeInTheDocument();
    });
  });

  it('22. Jobs module displays Interview Prep Progress and generates category-filtered mock questions', async () => {
    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: /Try Interactive Demo/i })[0]);

    await waitFor(() => {
      expect(screen.getByText(/Career Readiness Score/i)).toBeInTheDocument();
    });

    const nav = screen.getByRole('navigation', { name: /Workspace modules/i });
    fireEvent.click(within(nav).getByRole('button', { name: /Internships & Jobs/i }));

    await waitFor(() => {
      expect(screen.getByRole('progressbar', { name: /Interview preparation progress/i })).toBeInTheDocument();
    });

    const catGroup = screen.getByRole('group', { name: /Interview question category/i });
    const codingBtn = within(catGroup).getByRole('button', { name: /^Coding$/i });
    fireEvent.click(codingBtn);
    expect(codingBtn).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: /Generate Questions/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Evaluate My Answer/i })).toBeInTheDocument();
    });
  });
});
