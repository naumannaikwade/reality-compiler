import type { Architecture, ImpactAnalysis, ImpactFile, RepoContext, RequirementSpec, TraceLink } from '../contracts';
import { deriveBackendRoot, isStarNotification, slugify } from '../compiler/deterministic';

function newFilePath(backendRoot: string, name: string, kind: 'service' | 'route' | 'test' | 'model'): string {
  const n = slugify(name);
  switch (kind) {
    case 'service':
      return `${backendRoot}/src/services/${n}.service.js`;
    case 'route':
      return `${backendRoot}/src/routes/${n}.routes.js`;
    case 'test':
      return `${backendRoot}/test/${n}.test.js`;
    case 'model':
      return `${backendRoot}/src/models/${n}.model.js`;
  }
}

export function mapImpact(spec: RequirementSpec, architecture: Architecture, repo: RepoContext): ImpactAnalysis {
  const backendRoot = deriveBackendRoot(repo);
  const existingPaths = new Set(repo.files.map((f) => f.path));
  const files: ImpactFile[] = [];
  const affectedModules = new Set<string>();
  const seen = new Set<string>();

  // 1) Modify files already touched by a component.
  for (const comp of architecture.components) {
    for (const f of comp.files) {
      if (seen.has(f)) continue;
      seen.add(f);
      const module = repo.files.find((rf) => rf.path === f)?.module ?? comp.name;
      affectedModules.add(module);
      files.push({ path: f, module, change: 'modify', reason: `${comp.name} requires changes here`, existing: true });
    }
  }

  // 2) Propose new files for components without repo evidence, plus a test file.
  const schemaPath = repo.files.find((f) => f.path.endsWith('schema.prisma'))?.path;

  if (isStarNotification(spec.goal)) {
    if (schemaPath && !seen.has(schemaPath)) {
      seen.add(schemaPath);
      affectedModules.add('prisma');
      files.push({
        path: schemaPath,
        module: 'prisma',
        change: 'modify',
        reason: 'Add Notification model + @@unique dedup constraint',
        existing: true,
      });
    }
    const service = newFilePath(backendRoot, 'notification', 'service');
    const route = newFilePath(backendRoot, 'notification', 'route');
    const test = newFilePath(backendRoot, 'star-notification', 'test');
    affectedModules.add('notification');
    files.push({ path: service, module: 'notification', change: 'create', reason: 'New delivery + dedup service', existing: existingPaths.has(service) });
    files.push({ path: route, module: 'notification', change: 'create', reason: 'Optional status/read endpoint', existing: existingPaths.has(route) });
    files.push({ path: test, module: 'star-notification', change: 'test', reason: 'Verify dedup, retry, and happy path', existing: existingPaths.has(test) });
  } else {
    for (const comp of architecture.components) {
      if (comp.files.length === 0 && comp.type !== 'event') {
        const kind = comp.type === 'store' ? 'model' : 'service';
        const f = newFilePath(backendRoot, comp.name, kind);
        if (seen.has(f)) continue;
        seen.add(f);
        affectedModules.add(comp.name);
        files.push({ path: f, module: comp.name, change: 'create', reason: `${comp.name} is not yet implemented`, existing: existingPaths.has(f) });
      }
    }
    const test = newFilePath(backendRoot, slugify(spec.goal), 'test');
    files.push({ path: test, module: slugify(spec.goal), change: 'test', reason: 'Verification tests for the new behavior', existing: existingPaths.has(test) });
  }

  // 3) Change order.
  const changeOrder = [
    ...files.filter((f) => f.change === 'modify').map((f) => f.path),
    ...files.filter((f) => f.change === 'create').map((f) => f.path),
    ...files.filter((f) => f.change === 'test').map((f) => f.path),
  ];

  // 4) Traceability: requirement -> component -> module -> file.
  const traceability: TraceLink[] = [];
  for (const comp of architecture.components) {
    const targets = comp.files.length ? comp.files : [files.find((f) => f.module === comp.name)?.path].filter(Boolean) as string[];
    for (const t of targets) {
      const module = repo.files.find((rf) => rf.path === t)?.module ?? comp.name;
      traceability.push({
        requirement: spec.goal,
        component: comp.name,
        module,
        file: t,
      });
    }
  }

  // 5) Retry / idempotency analysis.
  const dedup = architecture.components.some((c) => /idempoten|dedup|unique/i.test(c.name + c.purpose));
  const retryIdempotency = [
    {
      concern: 'Duplicate event may produce duplicate side effects',
      mitigation: dedup
        ? 'Dedup key (unique constraint) enforced atomically before delivery'
        : 'No dedup component detected — add a unique idempotency key',
      status: dedup ? ('PASS' as const) : ('FAIL' as const),
    },
    {
      concern: 'Retry after a transient failure may re-send',
      mitigation: 'Persist a delivery record keyed by eventId before sending; retry checks it',
      status: dedup ? ('PASS' as const) : ('WARN' as const),
    },
  ];

  // 6) Risk score.
  let riskScore = 20;
  riskScore += files.length * 5;
  riskScore += dedup ? 0 : 25;
  if (architecture.risks.length >= 3) riskScore += 10;
  const riskLevel = riskScore >= 60 ? 'HIGH' : riskScore >= 35 ? 'MEDIUM' : 'LOW';

  return {
    affectedModules: [...affectedModules],
    files,
    changeOrder,
    riskLevel,
    riskScore: Math.min(riskScore, 100),
    traceability,
    retryIdempotency,
  };
}
