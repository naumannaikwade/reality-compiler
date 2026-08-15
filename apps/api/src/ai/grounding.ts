import type { Architecture, ImpactAnalysis, RepoContext } from '../contracts';

// Deterministic grounding pass: model output is checked against repository
// reality before it is used ("AI reasons, software verifies").
// - Component file references must point at existing files whose KIND is
//   plausible for the component type.
// - Impact "modify"/"test" entries must reference existing files; "create"
//   entries are allowed to be new paths.

const KIND_ALLOW: Record<string, string[]> = {
  event: ['route', 'page', 'service'],
  processor: ['route', 'service', 'middleware', 'model'],
  service: ['service', 'route', 'middleware', 'model'],
  store: ['schema', 'model', 'service'],
  api: ['route', 'service'],
  external: [],
};

// Kinds that are rarely the direct target of a feature change and are usually
// hallucinated by models (utils/auth/config plumbing).
const IMPLAUSIBLE_MODIFY_KINDS = new Set(['util', 'config', 'other']);

export function groundArchitecture(arch: Architecture, repo: RepoContext): Architecture {
  const kindByPath = new Map(repo.files.map((f) => [f.path, f.kind]));
  for (const comp of arch.components) {
    const allowed = KIND_ALLOW[comp.type] ?? [];
    comp.files = comp.files.filter((f) => {
      const kind = kindByPath.get(f);
      return kind ? allowed.includes(kind) : false;
    });
  }
  return arch;
}

export function groundImpact(impact: ImpactAnalysis, repo: RepoContext): ImpactAnalysis {
  const kindByPath = new Map(repo.files.map((f) => [f.path, f.kind]));
  impact.files = impact.files.filter((f) => {
    if (f.change === 'create') return true;
    const kind = kindByPath.get(f.path);
    if (!kind) return false; // modify/test of a file that does not exist
    if (f.change === 'modify' && IMPLAUSIBLE_MODIFY_KINDS.has(kind)) return false;
    return true;
  });
  return impact;
}
