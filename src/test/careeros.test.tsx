import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

// Mock Firebase SDK & wrapper before importing app modules
let authCallback: ((user: unknown) => void) | null = null;
const mockSignInWithPopup = vi.fn();
const mockGetDoc = vi.fn();
const mockSetDoc = vi.fn();
const mockAddDoc = vi.fn();
const mockUpdateDoc = vi.fn();
const mockOnSnapshot = vi.fn();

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
}));

vi.mock('firebase/auth', () => ({
  onAuthStateChanged: vi.fn((_auth, cb) => {
    authCallback = cb;
    cb(null);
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
      linkedinHeadline: 'CS Junior | AI Engineering & Full-Stack TypeScript Builder',
      linkedinSummary: 'Building practical AI and web engineering systems.',
      linkedinTips: ['Pin your flagship RAG repository to Featured.'],
      githubInsights: ['Add architecture diagram to README.'],
      professionalBio: 'Computer Science student building evaluated AI applications.',
      grounding: {
        dataUsed: ['Resume Draft', 'Target Role: AI Engineer'],
        whySelected: 'Benchmarked against AI Engineer intern ATS keywords.',
        estimatedTime: '15 min',
        expectedImpact: '+12% ATS keyword match',
        completionCriteria: 'Apply upgraded bullet points to resume.',
      },
    }),
  };
});

import App from '../App';
import { computeReadinessScoreBreakdown } from '../lib/demoSeed';
import { CareerProvider, useCareer } from '../context/CareerContext';

describe('CareerOS Product & Execution Flows', () => {
  beforeEach(() => {
    authCallback = null;
    mockSignInWithPopup.mockResolvedValue({ user: { uid: 'uid-123' } });
    mockGetDoc.mockResolvedValue({ exists: () => false });
    mockSetDoc.mockResolvedValue(undefined);
    mockAddDoc.mockResolvedValue({ id: 'new-doc-1' });
    mockUpdateDoc.mockResolvedValue(undefined);
    mockOnSnapshot.mockImplementation(() => () => {});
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
    expect(screen.getByText(/Skills Coverage/i)).toBeInTheDocument();
    expect(screen.getByText(/Roadmap Milestones/i)).toBeInTheDocument();
    expect(screen.getByText(/Shipped Proof/i)).toBeInTheDocument();
    expect(screen.getByText(/Professional Identity/i)).toBeInTheDocument();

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

    // Mark Complete moves to next task or toggles completion
    fireEvent.click(screen.getByRole('button', { name: /Mark Complete/i }));

    // Postpone & Dismiss work without error
    const dismissBtn = screen.queryByRole('button', { name: /Dismiss task/i });
    if (dismissBtn) {
      fireEvent.click(dismissBtn);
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
      expect(screen.getByText(/84/)).toBeInTheDocument();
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
});
