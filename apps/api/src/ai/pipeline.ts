import { z } from 'zod';
import type { Architecture, ImpactAnalysis, RepoContext, RequirementSpec, TestCase } from '../contracts';
import { aiAvailable, chatCompletion, parseJsonLoose } from './featherless';
import {
  ArchSchema,
  ImpactSchema,
  RiskSchema,
  SpecSchema,
  TestsSchema,
  ARCH_SYSTEM,
  IMPACT_SYSTEM,
  RISK_SYSTEM,
  SPEC_SYSTEM,
  TESTS_SYSTEM,
  boundedRepoSummary,
} from './prompts';
import { deterministicArchitecture, deterministicSpec } from '../compiler/deterministic';
import { mapImpact as mapImpactDeterministic } from '../impact/mapper';
import { generateTests as generateTestsDeterministic } from '../verification/engine';
import { groundArchitecture, groundImpact } from './grounding';

export interface AiResult<T> {
  data: T;
  source: 'model' | 'deterministic';
}

// ---------------------------------------------------------------------------
// Shared model-call helper: try the model, validate with Zod, fall back to the
// deterministic implementation on ANY failure. The pipeline never breaks on a
// model hiccup — "AI reasons, software verifies."
// ---------------------------------------------------------------------------

async function runModelCall<T>(
  label: string,
  system: string,
  user: string,
  schema: z.ZodType<any, z.ZodTypeDef, any>,
  fallback: () => T,
): Promise<AiResult<T>> {
  if (!aiAvailable()) return { data: fallback(), source: 'deterministic' };
  try {
    const raw = await chatCompletion([
      { role: 'system', content: system },
      { role: 'user', content: user },
    ]);
    return { data: schema.parse(parseJsonLoose(raw)) as T, source: 'model' };
  } catch (err) {
    console.warn(`[ai] ${label} failed, falling back to deterministic:`, (err as Error).message);
    return { data: fallback(), source: 'deterministic' };
  }
}

// ---------------------------------------------------------------------------
// Call 1: Requirement -> Specification
// ---------------------------------------------------------------------------

export async function compileSpec(requirement: string, repo: RepoContext): Promise<AiResult<RequirementSpec>> {
  if (!aiAvailable()) return { data: deterministicSpec(requirement, repo), source: 'deterministic' };
  try {
    const raw = await chatCompletion([
      { role: 'system', content: SPEC_SYSTEM },
      { role: 'user', content: `Requirement:\n${requirement}` },
    ]);
    const parsed = SpecSchema.parse(parseJsonLoose(raw)) as unknown as Omit<RequirementSpec, 'source' | 'confidence'>;
    return {
      data: { ...parsed, source: 'model' as const, confidence: 0.88 },
      source: 'model',
    };
  } catch (err) {
    console.warn('[ai] spec generation failed, falling back to deterministic:', (err as Error).message);
    return { data: deterministicSpec(requirement, repo), source: 'deterministic' };
  }
}

// ---------------------------------------------------------------------------
// Call 2: Specification + Repo Context -> Architecture
// ---------------------------------------------------------------------------

export async function generateArchitecture(spec: RequirementSpec, repo: RepoContext): Promise<AiResult<Architecture>> {
  const res = await runModelCall<Architecture>(
    'architecture',
    ARCH_SYSTEM,
    `Specification:\n${JSON.stringify(spec)}\n\nRepository evidence (only these files may be referenced):\n${boundedRepoSummary(repo)}`,
    ArchSchema,
    () => deterministicArchitecture(spec, repo),
  );
  // Grounding pass: only real, plausibly-typed files survive on components.
  return { data: groundArchitecture(res.data, repo), source: res.source };
}

// ---------------------------------------------------------------------------
// Call 3: Architecture + Relevant Code -> Impact Map
// ---------------------------------------------------------------------------

export async function mapImpact(
  spec: RequirementSpec,
  architecture: Architecture,
  repo: RepoContext,
): Promise<AiResult<ImpactAnalysis>> {
  const res = await runModelCall<ImpactAnalysis>(
    'impact',
    IMPACT_SYSTEM,
    `Specification:\n${JSON.stringify(spec)}\n\nArchitecture:\n${JSON.stringify(architecture)}\n\nRepository evidence:\n${boundedRepoSummary(repo)}`,
    ImpactSchema,
    () => mapImpactDeterministic(spec, architecture, repo),
  );
  // Grounding pass: modify/test entries must reference real files; drop
  // implausible kind references (e.g. utils) that models tend to hallucinate.
  return { data: groundImpact(res.data, repo), source: res.source };
}

// ---------------------------------------------------------------------------
// Call 4: Specification + Architecture -> Test Plan
// ---------------------------------------------------------------------------

export async function generateTests(
  spec: RequirementSpec,
  architecture: Architecture,
  repo: RepoContext,
): Promise<AiResult<TestCase[]>> {
  // The API uses JSON-object mode, so the model returns {"tests": [...]}.
  const res = await runModelCall<{ tests: TestCase[] }>(
    'tests',
    TESTS_SYSTEM,
    `Specification:\n${JSON.stringify(spec)}\n\nArchitecture:\n${JSON.stringify({ components: architecture.components.map((c) => ({ id: c.id, name: c.name, type: c.type, purpose: c.purpose })), flow: architecture.flow })}\n\nTarget test directory is under the backend root (e.g. <backend>/test).`,
    TestsSchema,
    () => ({ tests: generateTestsDeterministic(spec, architecture, repo) }),
  );
  return { data: res.data.tests, source: res.source };
}

// ---------------------------------------------------------------------------
// Call 5: Failure Scenario + Architecture -> Risk Analysis
// ---------------------------------------------------------------------------

export async function analyzeRisks(
  spec: RequirementSpec,
  architecture: Architecture,
): Promise<AiResult<{ risks: string[]; assumptions: string[] }>> {
  return runModelCall(
    'risk',
    RISK_SYSTEM,
    `Specification:\n${JSON.stringify(spec)}\n\nArchitecture:\n${JSON.stringify({ components: architecture.components, dependencies: architecture.dependencies, flow: architecture.flow })}`,
    RiskSchema,
    () => ({ risks: architecture.risks, assumptions: architecture.assumptions }),
  );
}
