import { randomUUID } from 'node:crypto';
import type { CompiledArtifacts } from './contracts';
import { env } from './config';
import { scanRepo } from './repo/adapter';
import { analyzeRisks, compileSpec, generateArchitecture, generateTests, mapImpact } from './ai/pipeline';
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
  { id: 'risk', label: 'Analyzing failure risks' },
  { id: 'simulate', label: 'Preparing simulations' },
  { id: 'report', label: 'Assembling proof report' },
];

// Small per-step pause so the deterministic path still reads as real work in
// the demo (the AI path is naturally slower).
const STEP_DELAY_MS = 220;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const src = (s: 'model' | 'deterministic') => (s === 'model' ? 'model' : 'deterministic');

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
  const { data: spec, source: specSrc } = await compileSpec(requirement, repo);
  await sleep(STEP_DELAY_MS);
  setStep(jobId, 'spec', 'done', `${spec.actors.length} actors · ${spec.events.length} events · [${src(specSrc)}]`);

  setStep(jobId, 'architecture', 'running');
  const { data: architecture, source: archSrc } = await generateArchitecture(spec, repo);
  await sleep(STEP_DELAY_MS);
  setStep(jobId, 'architecture', 'done', `${architecture.components.length} components · [${src(archSrc)}]`);

  setStep(jobId, 'impact', 'running');
  const { data: impact, source: impactSrc } = await mapImpact(spec, architecture, repo);
  await sleep(STEP_DELAY_MS);
  setStep(jobId, 'impact', 'done', `${impact.affectedModules.length} modules · ${impact.files.length} files · [${src(impactSrc)}]`);

  setStep(jobId, 'tests', 'running');
  const { data: tests, source: testsSrc } = await generateTests(spec, architecture, repo);
  await sleep(STEP_DELAY_MS);
  setStep(jobId, 'tests', 'done', `${tests.length} test cases · [${src(testsSrc)}]`);

  setStep(jobId, 'verify', 'running');
  const verification = runVerification(spec, architecture, repo, tests);
  await sleep(STEP_DELAY_MS);
  setStep(jobId, 'verify', 'done', `${verification.checks.filter((c) => c.status === 'PASS').length}/${verification.checks.length} checks passed`);

  setStep(jobId, 'risk', 'running');
  const { data: riskAnalysis, source: riskSrc } = await analyzeRisks(spec, architecture);
  architecture.risks = [...new Set([...architecture.risks, ...riskAnalysis.risks])];
  architecture.assumptions = [...new Set([...architecture.assumptions, ...riskAnalysis.assumptions])];
  await sleep(STEP_DELAY_MS);
  setStep(jobId, 'risk', 'done', `${riskAnalysis.risks.length} risks · [${src(riskSrc)}]`);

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
