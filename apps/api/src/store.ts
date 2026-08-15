import type { CompileJob } from './contracts';

// In-memory job + artifact store. Sufficient for the hackathon MVP;
// artifacts live for the lifetime of the API process.
const jobs = new Map<string, CompileJob>();

export function createJob(id: string): CompileJob {
  const now = new Date().toISOString();
  const job: CompileJob = {
    id,
    status: 'running',
    steps: [],
    createdAt: now,
    updatedAt: now,
  };
  jobs.set(id, job);
  return job;
}

export function getJob(id: string): CompileJob | undefined {
  return jobs.get(id);
}

export function updateJob(id: string, patch: Partial<CompileJob>): CompileJob {
  const job = jobs.get(id);
  if (!job) throw new Error(`Job ${id} not found`);
  Object.assign(job, patch, { updatedAt: new Date().toISOString() });
  return job;
}

export function setStep(id: string, stepId: string, status: CompileJob['steps'][number]['status'], detail?: string): void {
  const job = jobs.get(id);
  if (!job) return;
  const step = job.steps.find((s) => s.id === stepId);
  if (step) {
    step.status = status;
    if (detail !== undefined) step.detail = detail;
  } else {
    job.steps.push({ id: stepId, label: stepId, status, detail });
  }
  job.updatedAt = new Date().toISOString();
}
