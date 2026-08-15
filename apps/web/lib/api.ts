import type { CompileJob, RepoContext, SimulationResult, SimulationType } from './types';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(body.message ?? `Request failed (${res.status})`);
  }
  return (await res.json()) as T;
}

export async function getHealth(): Promise<{
  ok: boolean;
  deterministic: boolean;
  model: string;
  targetRepo: string;
}> {
  return request('/api/health');
}

export async function getProjectContext(): Promise<RepoContext> {
  return request('/api/project/context');
}

export async function compile(requirement: string): Promise<{ jobId: string }> {
  return request('/api/compile', { method: 'POST', body: JSON.stringify({ requirement }) });
}

export async function getJob(jobId: string): Promise<CompileJob> {
  return request(`/api/compile/${jobId}`);
}

export async function runSimulations(jobId: string, scenario?: SimulationType): Promise<SimulationResult[]> {
  const data = await request<{ simulations: SimulationResult[] }>('/api/simulations/run', {
    method: 'POST',
    body: JSON.stringify({ jobId, scenario }),
  });
  return data.simulations;
}
