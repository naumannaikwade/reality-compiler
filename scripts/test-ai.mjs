// Quick AI-pipeline test: compile with the LLM and report per-step source.
// Usage: node scripts/test-ai.mjs [requirement]
const BASE = process.env.API_URL ?? 'http://localhost:4000';
const REQUIREMENT =
  process.argv[2] ??
  'Notify repository owners when a repository receives a new star, while preventing duplicate notifications for the same event.';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const health = await (await fetch(`${BASE}/api/health`)).json();
  console.log('HEALTH | deterministic:', health.deterministic, '| model:', health.model);

  const { jobId } = await (await fetch(`${BASE}/api/compile`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ requirement: REQUIREMENT }),
  })).json();
  console.log('JOB:', jobId.slice(0, 8), '(polling every 2s)');

  let job;
  const started = Date.now();
  for (let i = 0; i < 150; i++) {
    await sleep(2000);
    job = await (await fetch(`${BASE}/api/compile/${jobId}`)).json();
    const running = job.steps.filter((s) => s.status === 'running').map((s) => s.label).join(', ');
    if (job.status === 'done' || job.status === 'error') break;
    if (i % 5 === 0) console.log(`  [${Math.round((Date.now() - started) / 1000)}s] running: ${running || '…'}`);
  }

  if (job.status === 'error') {
    console.error('COMPILE FAILED:', job.error);
    process.exit(1);
  }
  console.log(`DONE in ${Math.round((Date.now() - started) / 1000)}s`);
  console.log('--- steps (source in brackets) ---');
  for (const s of job.steps) console.log(`  ${s.status.padEnd(6)} ${s.label.padEnd(28)} ${s.detail ?? ''}`);

  const a = job.artifacts;
  console.log('--- spec ---');
  console.log('  source:', a.spec.source, '| goal:', a.spec.goal.slice(0, 70));
  console.log('  actors:', a.spec.actors.join(', '));
  console.log('  constraints:', a.spec.constraints.join(' | '));
  console.log('--- architecture ---');
  for (const c of a.architecture.components) console.log(`  [${c.type}] ${c.name} -> ${JSON.stringify(c.files)}`);
  console.log('  flow:', a.architecture.flow.join(' -> '));
  console.log('--- impact ---');
  console.log('  modules:', a.impact.affectedModules.join(', '), '| risk:', a.impact.riskLevel, a.impact.riskScore);
  for (const f of a.impact.files) console.log(`    ${f.change.padEnd(7)} ${f.path}`);
  console.log('--- tests ---');
  for (const t of a.verification.tests) console.log(`  ${t.id} ${t.name}`);
  console.log('--- verification ---');
  console.log('  checks:', a.verification.checks.map((c) => `${c.status}:${c.label}`).join(' | '));
  console.log('--- report ---');
  console.log('  confidence:', Math.round(a.report.confidence * 100) + '%', '| risks:', a.report.risks.length, '| assumptions:', a.report.assumptions.length);
  console.log('AI TEST PASSED');
}

main().catch((e) => {
  console.error('TEST FAILED:', e.message);
  process.exit(1);
});
