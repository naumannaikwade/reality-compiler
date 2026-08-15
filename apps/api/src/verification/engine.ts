import type {
  Architecture,
  RepoContext,
  RequirementSpec,
  TestCase,
  VerificationCheck,
  VerificationResult,
} from '../contracts';
import { deriveBackendRoot, isStarNotification } from '../compiler/deterministic';

export function generateTests(spec: RequirementSpec, architecture: Architecture, repo: RepoContext): TestCase[] {
  const backendRoot = deriveBackendRoot(repo);
  const acs = spec.acceptanceCriteria;
  const tests: TestCase[] = [];

  const dedup = architecture.components.some((c) => /idempoten|dedup/i.test(c.name + c.purpose));
  const hasNotification = architecture.components.some((c) => /notification/i.test(c.name));

  if (isStarNotification(spec.goal)) {
    tests.push({
      id: 'T1',
      name: 'first star creates exactly one notification',
      type: 'unit',
      scenario: 'A user stars a repository for the first time.',
      acceptanceCriteria: [acs[0] ?? 'new star creates notification'],
      expected: 'One Notification row is created for the repository owner.',
      file: `${backendRoot}/test/star-notification.test.js`,
    });
    tests.push({
      id: 'T2',
      name: 'duplicate star event is ignored',
      type: 'integration',
      scenario: 'The same (repo, user) star event is delivered twice.',
      acceptanceCriteria: [acs.find((a) => /duplicate|once|idempoten/i.test(a)) ?? 'duplicate event is ignored'],
      expected: 'The idempotency store rejects the second event; no second notification is sent.',
      file: `${backendRoot}/test/star-notification.test.js`,
    });
    tests.push({
      id: 'T3',
      name: 'retry after notification failure does not duplicate',
      type: 'integration',
      scenario: 'Notification delivery fails once, then the processor retries.',
      acceptanceCriteria: [acs[acs.length - 1] ?? 'retry does not duplicate'],
      expected: 'Exactly one notification is delivered after a successful retry.',
      file: `${backendRoot}/test/star-notification.test.js`,
    });
    return tests;
  }

  // Generic template tests.
  const happy: TestCase = {
    id: 'T1',
    name: 'happy path produces the expected outcome',
    type: 'unit',
    scenario: spec.goal,
    acceptanceCriteria: [acs[0] ?? spec.goal],
    expected: 'The primary flow completes and the intended state is persisted.',
    file: `${backendRoot}/test/behavior.test.js`,
  };
  tests.push(happy);

  if (dedup) {
    tests.push({
      id: 'T2',
      name: 'duplicate event is idempotent',
      type: 'integration',
      scenario: 'The triggering event is delivered twice.',
      acceptanceCriteria: [acs.find((a) => /duplicate|once|idempoten/i.test(a)) ?? 'duplicate event handled'],
      expected: 'The second delivery produces no additional side effect.',
      file: `${backendRoot}/test/behavior.test.js`,
    });
  }
  tests.push({
    id: 'T3',
    name: 'retry after transient failure is safe',
    type: 'integration',
    scenario: 'A downstream call fails once and is retried.',
    acceptanceCriteria: [acs[acs.length - 1] ?? 'retry is safe'],
    expected: 'The operation completes without duplication or loss.',
    file: `${backendRoot}/test/behavior.test.js`,
  });

  return tests;
}

export function runVerification(
  spec: RequirementSpec,
  architecture: Architecture,
  repo: RepoContext,
  tests?: TestCase[],
): VerificationResult {
  const checks: VerificationCheck[] = [];

  // 1. Schema validity
  const specValid = Boolean(spec.goal && spec.actors.length && spec.events.length && spec.acceptanceCriteria.length);
  checks.push({
    id: 'schema-valid',
    label: 'Requirement schema valid',
    status: specValid ? 'PASS' : 'FAIL',
    detail: specValid
      ? `${spec.actors.length} actors, ${spec.events.length} events, ${spec.acceptanceCriteria.length} acceptance criteria`
      : 'Missing goal, actors, events, or acceptance criteria',
  });

  // 2. Architecture references valid modules
  const referencedFiles = architecture.components.flatMap((c) => c.files);
  const existingPaths = new Set(repo.files.map((f) => f.path));
  const unknownFiles = referencedFiles.filter((f) => !existingPaths.has(f));
  checks.push({
    id: 'arch-modules',
    label: 'Architecture references valid modules',
    status: unknownFiles.length === 0 ? 'PASS' : 'WARN',
    detail:
      unknownFiles.length === 0
        ? `${referencedFiles.length} file reference(s) resolve to real repository paths`
        : `${unknownFiles.length} reference(s) are proposed (not yet in repo): ${unknownFiles.join(', ')}`,
  });

  // 3. Flow connectivity
  const compIds = new Set(architecture.components.map((c) => c.id));
  const dangling = architecture.dependencies.filter((d) => !compIds.has(d.from) || !compIds.has(d.to));
  checks.push({
    id: 'flow-connected',
    label: 'Primary flow is connected',
    status: architecture.flow.length >= 3 && dangling.length === 0 ? 'PASS' : 'WARN',
    detail: `${architecture.flow.length} steps in primary flow, ${dangling.length} dangling edge(s)`,
  });

  // 4. Idempotency scenario covered
  const needsDedup = /duplicate|idempoten|once/i.test(spec.constraints.join(' ') + spec.businessRules.join(' '));
  const dedupCovered = architecture.components.some((c) => /idempoten|dedup/i.test(c.name + c.purpose));
  checks.push({
    id: 'idempotency-covered',
    label: 'Idempotency / duplicate scenario covered',
    status: !needsDedup ? 'PASS' : dedupCovered ? 'PASS' : 'WARN',
    detail: !needsDedup
      ? 'Requirement does not demand deduplication'
      : dedupCovered
        ? 'A dedicated dedup component is present in the architecture'
        : 'Deduplication is required but no dedicated component was detected',
  });

  // 5. Acceptance criteria mapped to tests
  const effectiveTests = tests ?? generateTests(spec, architecture, repo);
  const acs = spec.acceptanceCriteria;
  const covered = new Set<number>();
  for (const t of effectiveTests) {
    t.acceptanceCriteria.forEach((a) => {
      const idx = acs.indexOf(a);
      if (idx !== -1) covered.add(idx);
    });
  }
  checks.push({
    id: 'ac-mapped',
    label: 'Acceptance criteria mapped to tests',
    status: covered.size === acs.length ? 'PASS' : covered.size > 0 ? 'WARN' : 'FAIL',
    detail: `${covered.size}/${acs.length} acceptance criteria are covered by generated tests`,
  });

  const criticalScenarios = effectiveTests.filter((t) => /duplicate|retry|idempoten|failure/i.test(t.name + t.scenario)).length;

  return {
    checks,
    tests: effectiveTests,
    coverage: {
      totalTests: effectiveTests.length,
      acceptanceCriteria: acs.length,
      acceptanceCovered: covered.size,
      criticalScenariosCovered: criticalScenarios,
    },
  };
}
