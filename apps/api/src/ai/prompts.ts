import { z } from 'zod';
import type { RepoContext } from '../contracts';

// ---------------------------------------------------------------------------
// Zod schemas — every model output is validated before use (principle:
// "AI reasons, software verifies"). All fields default so partial model output
// still passes validation and is usable.
// ---------------------------------------------------------------------------

export const SpecSchema = z.object({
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

export const ArchSchema = z.object({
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

export const ImpactSchema = z.object({
  affectedModules: z.array(z.string()).default([]),
  files: z
    .array(
      z.object({
        path: z.string(),
        module: z.string().default(''),
        change: z.enum(['modify', 'create', 'test']).default('modify'),
        reason: z.string().default(''),
        existing: z.boolean().default(false),
      }),
    )
    .default([]),
  changeOrder: z.array(z.string()).default([]),
  riskLevel: z.enum(['LOW', 'MEDIUM', 'HIGH']).default('MEDIUM'),
  riskScore: z.number().min(0).max(100).default(40),
  traceability: z
    .array(
      z.object({
        requirement: z.string().default(''),
        component: z.string().default(''),
        module: z.string().default(''),
        file: z.string().default(''),
      }),
    )
    .default([]),
  retryIdempotency: z
    .array(
      z.object({
        concern: z.string().default(''),
        mitigation: z.string().default(''),
        status: z.enum(['PASS', 'WARN', 'FAIL']).default('WARN'),
      }),
    )
    .default([]),
});

export const TestsSchema = z
  .object({
    tests: z
      .array(
        z.object({
          id: z.string().default(''),
          name: z.string().default(''),
          type: z.enum(['unit', 'integration', 'acceptance']).default('unit'),
          scenario: z.string().default(''),
          acceptanceCriteria: z.array(z.string()).default([]),
          expected: z.string().default(''),
          file: z.string().default(''),
        }),
      )
      .default([]),
  })
  .default({ tests: [] });

export const RiskSchema = z.object({
  risks: z.array(z.string()).default([]),
  assumptions: z.array(z.string()).default([]),
});

// ---------------------------------------------------------------------------
// Prompts — each specifies role, input schema, allowed evidence, output JSON
// schema, and explicit uncertainty behavior.
// ---------------------------------------------------------------------------

export const SPEC_SYSTEM = `You are the Requirement Compiler in an engineering system called Reality Compiler.
Convert a natural-language feature requirement into a strict JSON specification.
Extract: goal, actors, entities, events, commands, constraints, businessRules, acceptanceCriteria, assumptions.
Do NOT invent facts. If the requirement is ambiguous, state an explicit assumption instead of guessing silently.
Respond with JSON only, matching this shape:
{"goal":"...","actors":["..."],"entities":["..."],"events":["..."],"commands":["..."],"constraints":["..."],"businessRules":["..."],"acceptanceCriteria":["..."],"assumptions":["..."]}`;

export const ARCH_SYSTEM = `You are the Architecture Generator in Reality Compiler.
Given a specification and repository context, produce a system design as strict JSON.
You may ONLY reference repository files that appear in the provided evidence. If the repository does not contain a needed file,
leave its "files" array empty (that indicates a NEW file to create) — never invent a path.
If the repository evidence is insufficient, say so in "assumptions" rather than fabricating files or services.
CRITICAL RULE: If the specification requires deduplication or idempotency (words like duplicate, idempotent, once, at most once, prevent duplicates, exactly once),
you MUST include a dedicated idempotency/dedup store component (type "store", e.g. "Idempotency Store") and it MUST appear in the flow.
Also include the event source, a processor, any delivery service, and a persistence store.
Respond with JSON only matching:
{"components":[{"id":"...","name":"...","type":"event|processor|service|store|api|external","purpose":"...","inputs":[],"outputs":[],"files":[],"risks":[]}],"dependencies":[{"from":"id","to":"id","label":"..."}],"apis":[{"method":"...","path":"...","description":"...","componentId":"...","existing":false}],"dataModel":[{"name":"...","fields":[{"name":"...","type":"...","unique":false}],"notes":"...","existing":false}],"events":[{"name":"...","producer":"...","consumer":"...","payload":"..."}],"flow":["id","id"],"risks":[],"assumptions":[]}`;

export const IMPACT_SYSTEM = `You are the Code Impact Mapper in Reality Compiler.
Given a specification, an architecture, and repository evidence, determine which real files are affected and which new files are needed.
Rules:
- A file that already exists in the repository evidence has "existing": true and "change": "modify" (or "test").
- A file that does NOT exist has "existing": false and "change": "create".
- "affectedModules" lists logical module names.
- "changeOrder" lists file paths in the order changes should be applied.
- "traceability" links each requirement to component -> module -> file.
- "retryIdempotency" lists concerns with mitigations and a status (PASS/WARN/FAIL).
- Compute a "riskLevel" (LOW/MEDIUM/HIGH) and "riskScore" (0-100).
Never invent a file path that is not implied by the repository layout shown.
Respond with JSON only matching:
{"affectedModules":["..."],"files":[{"path":"...","module":"...","change":"modify|create|test","reason":"...","existing":false}],"changeOrder":["..."],"riskLevel":"LOW|MEDIUM|HIGH","riskScore":40,"traceability":[{"requirement":"...","component":"...","module":"...","file":"..."}],"retryIdempotency":[{"concern":"...","mitigation":"...","status":"PASS|WARN|FAIL"}]}`;

export const TESTS_SYSTEM = `You are the Verification Generator in Reality Compiler.
Given a specification and architecture, produce a JSON object with a "tests" array of test cases.
Cover at minimum: the happy path, the duplicate/idempotency scenario (if required), and retry after failure.
Each test maps to acceptance criteria by exact string from the specification.
Respond with JSON only matching:
{"tests":[{"id":"T1","name":"...","type":"unit|integration|acceptance","scenario":"...","acceptanceCriteria":["..."],"expected":"...","file":"path/to/test"}]}`;

export const RISK_SYSTEM = `You are the Risk Analyst in Reality Compiler.
Given a specification and architecture, identify the most important failure risks and the key assumptions the design relies on.
Be specific and engineering-focused. Respond with JSON only matching:
{"risks":["..."],"assumptions":["..."]}`;

// ---------------------------------------------------------------------------
// Bounded repository evidence for prompts (keeps tokens low, never sends whole
// source files).
// ---------------------------------------------------------------------------

export function boundedRepoSummary(repo: RepoContext): string {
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
