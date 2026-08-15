// End-to-end smoke test for the Reality Compiler API.
// Usage: node scripts/smoke.mjs [requirement]
const BASE = process.env.API_URL ?? 'http://localhost:4000';
const REQUIREMENT =
  process.argv[2] ??
  'Notify repository owners when a repository receives a new star, while preventing duplicate notifications for the same event.';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const health = await (await fetch(`${BASE}/api/health`)).json();
  console.log('HEALTH', JSON.stringify(health));

  const ctx = await (await fetch(`${BASE}/api/project/context`)).json();
  console.log('\nREPO CONTEXT');
  console.log('  name   :', ctx.name);
  console.log('  stack  :', JSON.stringify(ctx.stack));
  console.log('  summary:', JSON.stringify(ctx.summary));

  console.log('\nCOMPILING requirement:', REQUIREMENT);
  const { jobId } = await (await fetch(`${BASE}/api/compile`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ requirement: REQUIREMENT }),
  })).json();

  let job;
  for (let i = 0; i < 120; i++) {
    await sleep(500);
    job = await (await fetch(`${BASE}/api/compile/${jobId}`)).json();
    if (job.status === 'done' || job.status === 'error') break;
  }
  if (job.status === 'error') {
    console.error('COMPILE FAILED:', job.error);
    process.exit(1);
  }

  const a = job.artifacts;
  console.log('\nSPEC');
  console.log('  goal      :', a.spec.goal);
  console.log('  actors    :', a.spec.actors.join(', '));
  console.log('  events    :', a.spec.events.join(', '));
  console.log('  constraints:', a.spec.constraints.join('; '));
  console.log('  criteria  :', a.spec.acceptanceCriteria.join(' | '));
  console.log('  source    :', a.spec.source, 'confidence', a.spec.confidence);

  console.log('\nARCHITECTURE');
  for (const c of a.architecture.components) {
    console.log(`  [${c.type}] ${c.name} -> files=${JSON.stringify(c.files)}`);
  }
  console.log('  flow      :', a.architecture.flow.join(' -> '));
  console.log('  apis      :', a.architecture.apis.map((x) => `${x.method} ${x.path}${x.existing ? '' : ' (new)'}`).join(', '));
  console.log('  dataModel :', a.architecture.dataModel.map((x) => `${x.name}${x.existing ? '(existing)' : '(new)'}`).join(', '));

  console.log('\nIMPACT');
  console.log('  modules   :', a.impact.affectedModules.join(', '));
  console.log('  risk      :', a.impact.riskLevel, a.impact.riskScore);
  for (const f of a.impact.files) console.log(`    ${f.change.padEnd(7)} ${f.path}`);

  console.log('\nVERIFICATION');
  console.log('  checks    :', a.verification.checks.map((c) => `${c.status}:${c.label}`).join(' | '));
  console.log('  tests     :', a.verification.tests.map((t) => `${t.id} ${t.name}`).join(' | '));

  console.log('\nSIMULATIONS');
  for (const s of a.simulations) {
    console.log(`  ${s.status.padEnd(5)} ${s.label.padEnd(20)} affected=${s.affectedComponents.join(',')}`);
  }

  console.log('\nREPORT confidence:', Math.round(a.report.confidence * 100) + '%');
  console.log('SMOKE TEST PASSED');
}

main().catch((e) => {
  console.error('SMOKE TEST FAILED:', e);
  process.exit(1);
});
