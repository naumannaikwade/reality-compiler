'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { getHealth, getProjectContext, compile, getJob, runSimulations } from '@/lib/api';
import type { CompileJob, RepoContext, SimulationType } from '@/lib/types';
import { Header, StepIndicator } from '@/components/Header';
import { RequirementEditor } from '@/components/RequirementEditor';
import { CompileProgress } from '@/components/CompileProgress';
import { SpecificationPanel } from '@/components/SpecificationPanel';
import { ArchitectureCanvas } from '@/components/ArchitectureCanvas';
import { ImpactPanel } from '@/components/ImpactPanel';
import { VerificationPanel } from '@/components/VerificationPanel';
import { SimulationPanel } from '@/components/SimulationPanel';
import { ProofReport } from '@/components/ProofReport';

const SECTIONS = [
  { id: 'spec', label: 'Specification' },
  { id: 'architecture', label: 'Architecture' },
  { id: 'impact', label: 'Impact' },
  { id: 'verify', label: 'Verify' },
  { id: 'break', label: 'Break' },
  { id: 'proof', label: 'Proof' },
] as const;
type SectionId = (typeof SECTIONS)[number]['id'];

type Phase = 'input' | 'compiling' | 'results';

export default function Home() {
  const [health, setHealth] = useState<{ deterministic: boolean; model: string } | null>(null);
  const [context, setContext] = useState<RepoContext | null>(null);
  const [phase, setPhase] = useState<Phase>('input');
  const [job, setJob] = useState<CompileJob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [section, setSection] = useState<SectionId>('spec');
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    getHealth()
      .then((h) => setHealth({ deterministic: h.deterministic, model: h.model }))
      .catch(() => setHealth({ deterministic: true, model: 'deterministic-core' }));
    getProjectContext()
      .then(setContext)
      .catch(() => setContext(null));
  }, []);

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const handleCompile = useCallback(
    async (requirement: string) => {
      setError(null);
      setPhase('compiling');
      setJob(null);
      try {
        const { jobId } = await compile(requirement);
        stopPolling();
        pollRef.current = setInterval(async () => {
          try {
            const j = await getJob(jobId);
            setJob(j);
            if (j.status === 'done') {
              stopPolling();
              setSection('spec');
              setPhase('results');
            } else if (j.status === 'error') {
              stopPolling();
              setError(j.error ?? 'Compilation failed.');
              setPhase('input');
            }
          } catch (e) {
            stopPolling();
            setError((e as Error).message);
            setPhase('input');
          }
        }, 500);
      } catch (e) {
        setError((e as Error).message);
        setPhase('input');
      }
    },
    [stopPolling],
  );

  useEffect(() => () => stopPolling(), [stopPolling]);

  const reset = () => {
    stopPolling();
    setJob(null);
    setError(null);
    setSection('spec');
    setPhase('input');
  };

  const artifacts = job?.artifacts;
  const sectionIndex = SECTIONS.findIndex((s) => s.id === section);
  const stepActive = phase === 'input' ? -1 : phase === 'compiling' ? 0 : sectionIndex + 1;
  const stepMax = phase === 'results' ? SECTIONS.length : 0;

  return (
    <div className="min-h-screen">
      <Header model={health?.model ?? '…'} deterministic={health?.deterministic ?? true} repoName={context?.name ?? '…'} />
      <StepIndicator active={stepActive} max={stepMax} />

      <main className="px-6 py-8">
        {phase === 'input' && (
          <RequirementEditor context={context} onCompile={handleCompile} busy={false} error={error} />
        )}

        {phase === 'compiling' && <CompileProgress steps={job?.steps ?? []} />}

        {phase === 'results' && artifacts && (
          <div className="fade-in mx-auto w-full max-w-6xl">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {SECTIONS.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setSection(s.id)}
                    className={`rounded-lg px-3 py-1.5 font-mono text-[12px] transition-colors ${
                      section === s.id
                        ? 'bg-accent text-ink-950'
                        : 'border border-line bg-ink-850 text-slate-300 hover:text-slate-100'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <span className="hidden font-mono text-[11px] text-slate-500 sm:inline">{artifacts.jobId.slice(0, 8)}</span>
                <button className="btn-ghost" onClick={reset}>
                  ↺ New requirement
                </button>
              </div>
            </div>

            {section === 'spec' && <SpecificationPanel spec={artifacts.spec} />}
            {section === 'architecture' && <ArchitectureCanvas architecture={artifacts.architecture} />}
            {section === 'impact' && <ImpactPanel impact={artifacts.impact} />}
            {section === 'verify' && <VerificationPanel verification={artifacts.verification} />}
            {section === 'break' && (
              <SimulationPanel
                architecture={artifacts.architecture}
                simulations={artifacts.simulations}
                onRun={(scenario: SimulationType) => runSimulations(artifacts.jobId, scenario)}
              />
            )}
            {section === 'proof' && <ProofReport report={artifacts.report} />}

            <div className="mt-6 flex items-center justify-between">
              <button
                className="btn-ghost"
                disabled={sectionIndex === 0}
                onClick={() => setSection(SECTIONS[sectionIndex - 1].id)}
              >
                ← Previous
              </button>
              {sectionIndex < SECTIONS.length - 1 ? (
                <button className="btn-primary" onClick={() => setSection(SECTIONS[sectionIndex + 1].id)}>
                  {SECTIONS[sectionIndex + 1].label} →
                </button>
              ) : (
                <span className="badge-pass">Proof complete</span>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
