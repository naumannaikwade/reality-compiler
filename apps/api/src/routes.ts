import { Router } from 'express';
import { env } from './config';
import { aiAvailable, modelName } from './ai/featherless';
import { scanRepo } from './repo/adapter';
import { startCompile } from './orchestrator';
import { getJob } from './store';
import { runSimulations } from './simulation/engine';

export function buildRouter(): Router {
  const r = Router();

  r.get('/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'reality-compiler-api',
      deterministic: !aiAvailable(),
      model: aiAvailable() ? modelName() : 'deterministic-core',
      targetRepo: env.targetRepoPath,
      timestamp: new Date().toISOString(),
    });
  });

  r.get('/project/context', async (_req, res, next) => {
    try {
      res.json(await scanRepo(env.targetRepoPath));
    } catch (err) {
      next(err);
    }
  });

  r.post('/compile', (req, res, next) => {
    const requirement = (req.body as { requirement?: unknown } | undefined)?.requirement;
    if (typeof requirement !== 'string' || !requirement.trim()) {
      res.status(400).json({ success: false, message: 'A non-empty "requirement" string is required.' });
      return;
    }
    startCompile(requirement.trim())
      .then((jobId) => res.status(202).json({ success: true, jobId }))
      .catch(next);
  });

  r.get('/compile/:jobId', (req, res) => {
    const job = getJob(req.params.jobId);
    if (!job) {
      res.status(404).json({ success: false, message: 'Compile job not found.' });
      return;
    }
    res.json(job);
  });

  r.post('/simulations/run', (req, res) => {
    const { jobId, scenario } = (req.body ?? {}) as { jobId?: string; scenario?: string };
    const job = jobId ? getJob(jobId) : undefined;
    if (!job?.artifacts) {
      res.status(400).json({ success: false, message: 'Compile a requirement first, then pass its jobId.' });
      return;
    }
    const all = runSimulations(job.artifacts.architecture, job.artifacts.spec);
    const out = scenario ? all.filter((s) => s.scenario === scenario) : all;
    res.json({ success: true, simulations: out });
  });

  r.get('/report/:jobId', (req, res) => {
    const job = getJob(req.params.jobId);
    if (!job?.artifacts?.report) {
      res.status(404).json({ success: false, message: 'Report not ready for this job.' });
      return;
    }
    res.json({ success: true, report: job.artifacts.report });
  });

  return r;
}
