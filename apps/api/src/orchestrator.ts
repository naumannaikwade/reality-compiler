import { randomUUID } from 'node:crypto';
import type { CompiledArtifacts } from './contracts';
import { env } from './config';
import { scanRepo } from './repo/adapter';
import { compileSpec, generateArchitecture } from './ai/specArch';
import { mapImpact } from './impact/mapper';
import { runVerification } from './verification/engine';
import { runSimulations } from './simulation/engine';
import { buildReport } from './report';
import { createJob, setStep, updateJob } from './store';

export const STEPS = [
  { id: 'context', label: 'Reading repository context' },
  { id: 'spec', label: 'Compiling requirement' },
  { id: 'architecture', label: 'Building architecture' },
  { id: 'impact', label: 'Mapping repository files' },
  { id: 'tests', label: 'Generating tests' },
  { id: 'verify', label: 'Running verification' },
  { id: 'simulate', label: 'Preparing simulations' },
  { id: 'report', label: 'Assembling proof report' },
];

// Small per-step pause so the deterministic path still reads as real work in
// the demo (the AI path is naturally slower).
const STEP_DELAY_MS = 220;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function startCompile(requirement: string): Promise<string> {
  const jobId = randomUUID();
  const job = createJob(jobId);
  job.steps = STEPS.map((s) => ({ id: s.id, label: s.label, status: 'pending' as const }));

  runPipeline(jobId, requirement).catch((err) => {
    console.error('[compile] pipeline failed:', err);
    updateJob(jobId, { status: 'error', error: (err as Error).message });
  });

  return jobId;
}

async function runPipeline(jobId: string, requirement: string): Promise<void> {
  setStep(jobId, 'context', 'running');
  const repo = await scanRepo(env.targetRepoPath);
  await sleep(STEP_DELAY_MS);
  setStep(jobId, 'context', 'done', `${repo.summary.totalFiles} files · ${repo.summary.totalModules} modules · ${repo.summary.routes} routes`);

  setStep(jobId, 'spec', 'running');
  const spec = await compileSpec(requirement, repo);
  await sleep(STEP_DELAY_MS);
  setStep(jobId, 'spec', 'done', `${spec.actors.length} actors · ${spec.events.length} events · ${spec.acceptanceCriteria.length} criteria`);

  setStep(jobId, 'architecture', 'running');
  const architecture = await generateArchitecture(spec, repo);
  await sleep(STEP_DELAY_MS);
  setStep(jobId, 'architecture', 'done', `${architecture.components.length} components · ${architecture.dependencies.length} dependencies`);

  setStep(jobId, 'impact', 'running');
  const impact = mapImpact(spec, architecture, repo);
  await sleep(STEP_DELAY_MS);
  setStep(jobId, 'impact', 'done', `${impact.affectedModules.length} modules · ${impact.files.length} files · risk ${impact.riskLevel}`);

  setStep(jobId, 'tests', 'running');
  const verification = runVerification(spec, architecture, repo);
  await sleep(STEP_DELAY_MS);
  setStep(jobId, 'tests', 'done', `${verification.tests.length} test cases generated`);

  setStep(jobId, 'verify', 'running');
  await sleep(STEP_DELAY_MS);
  setStep(jobId, 'verify', 'done', `${verification.checks.filter((c) => c.status === 'PASS').length}/${verification.checks.length} checks passed`);

  setStep(jobId, 'simulate', 'running');
  const simulations = runSimulations(architecture, spec);
  await sleep(STEP_DELAY_MS);
  setStep(jobId, 'simulate', 'done', `${simulations.length} failure scenarios ready`);

  setStep(jobId, 'report', 'running');
  const report = buildReport({ requirement, spec, architecture, impact, verification, simulations });
  await sleep(STEP_DELAY_MS);
  setStep(jobId, 'report', 'done');

  const artifacts: CompiledArtifacts = {
    jobId,
    requirement,
    spec,
    architecture,
    impact,
    verification,
    simulations,
    report,
    repo,
  };
  updateJob(jobId, { status: 'done', artifacts });
}
