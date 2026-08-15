import { z } from 'zod';
import type { Architecture, RepoContext, RequirementSpec } from '../contracts';
import { aiAvailable, chatCompletion, parseJsonLoose } from './featherless';
import { deterministicArchitecture, deterministicSpec } from '../compiler/deterministic';

// Lenient but strict-enough schemas to validate model output before it is used.
const SpecSchema = z.object({
  goal: z.string().min(1),
  actors: z.array(z.string()).default([]),
  entities: z.array(z.string()).default([]),
  events: z.array(z.string()).default([]),
  commands: z.array(z.string()).default([]),
  constraints: z.array(z.string()).default([]),
  businessRules: z.array(z.string()).default([]),
  acceptanceCriteria: z.array(z.string()).default([]),
  assumptions: z.array(z.string()).default([]),
});

const ArchSchema = z.object({
  components: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        type: z.enum(['event', 'processor', 'service', 'store', 'api', 'external']).default('service'),
        purpose: z.string().default(''),
        inputs: z.array(z.string()).default([]),
        outputs: z.array(z.string()).default([]),
        files: z.array(z.string()).default([]),
        risks: z.array(z.string()).default([]),
      }),
    )
    .default([]),
  dependencies: z.array(z.object({ from: z.string(), to: z.string(), label: z.string().default('') })).default([]),
  apis: z
    .array(
      z.object({
        method: z.string(),
        path: z.string(),
        description: z.string().default(''),
        componentId: z.string().default(''),
        existing: z.boolean().default(false),
      }),
    )
    .default([]),
  dataModel: z
    .array(
      z.object({
        name: z.string(),
        fields: z.array(z.object({ name: z.string(), type: z.string(), unique: z.boolean().optional() })).default([]),
        notes: z.string().default(''),
        existing: z.boolean().default(false),
      }),
    )
    .default([]),
  events: z
    .array(z.object({ name: z.string(), producer: z.string(), consumer: z.string(), payload: z.string().default('') }))
    .default([]),
  flow: z.array(z.string()).default([]),
  risks: z.array(z.string()).default([]),
  assumptions: z.array(z.string()).default([]),
});

function boundedRepoSummary(repo: RepoContext): string {
  return JSON.stringify({
    name: repo.name,
    stack: repo.stack,
    routes: repo.routes.slice(0, 60),
    models: repo.models,
    modules: repo.modules.slice(0, 80).map((m) => ({ name: m.name, kind: m.kind, path: m.path })),
    tests: repo.tests.slice(0, 40),
    summary: repo.summary,
  });
}

const SPEC_SYSTEM = `You are the Requirement Compiler in an engineering system called Reality Compiler.
Convert a natural-language feature requirement into a strict JSON specification.
Extract: goal, actors, entities, events, commands, constraints, businessRules, acceptanceCriteria, assumptions.
Do NOT invent facts. If the requirement is ambiguous, state an explicit assumption instead of guessing silently.
Respond with JSON only, matching this shape:
{"goal":"...","actors":["..."],"entities":["..."],"events":["..."],"commands":["..."],"constraints":["..."],"businessRules":["..."],"acceptanceCriteria":["..."],"assumptions":["..."]}`;

const ARCH_SYSTEM = `You are the Architecture Generator in Reality Compiler.
Given a specification and repository context, produce a system design as strict JSON.
You may ONLY reference repository files that appear in the provided evidence. If the repository does not contain a needed file,
leave its "files" array empty (that indicates a NEW file to create) — never invent a path.
Respond with JSON only matching:
{"components":[{"id":"...","name":"...","type":"event|processor|service|store|api|external","purpose":"...","inputs":[],"outputs":[],"files":[],"risks":[]}],"dependencies":[{"from":"id","to":"id","label":"..."}],"apis":[{"method":"...","path":"...","description":"...","componentId":"...","existing":false}],"dataModel":[{"name":"...","fields":[{"name":"...","type":"...","unique":false}],"notes":"...","existing":false}],"events":[{"name":"...","producer":"...","consumer":"...","payload":"..."}],"flow":["id","id"],"risks":[],"assumptions":[]}`;

export async function compileSpec(requirement: string, repo: RepoContext): Promise<RequirementSpec> {
  if (!aiAvailable()) return deterministicSpec(requirement, repo);
  try {
    const raw = await chatCompletion([
      { role: 'system', content: SPEC_SYSTEM },
      { role: 'user', content: `Requirement:\n${requirement}` },
    ]);
    const parsed = SpecSchema.parse(parseJsonLoose(raw));
    return { ...parsed, confidence: 0.88, source: 'model' as const };
  } catch (err) {
    console.warn('[ai] spec generation failed, falling back to deterministic:', (err as Error).message);
    return deterministicSpec(requirement, repo);
  }
}

export async function generateArchitecture(spec: RequirementSpec, repo: RepoContext): Promise<Architecture> {
  if (!aiAvailable()) return deterministicArchitecture(spec, repo);
  try {
    const raw = await chatCompletion([
      { role: 'system', content: ARCH_SYSTEM },
      {
        role: 'user',
        content: `Specification:\n${JSON.stringify(spec)}\n\nRepository evidence (only these files may be referenced):\n${boundedRepoSummary(repo)}`,
      },
    ]);
    const parsed = ArchSchema.parse(parseJsonLoose(raw));
    return parsed as Architecture;
  } catch (err) {
    console.warn('[ai] architecture generation failed, falling back to deterministic:', (err as Error).message);
    return deterministicArchitecture(spec, repo);
  }
}
