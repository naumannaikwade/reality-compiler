// Mirror of the API contracts (apps/api/src/contracts.ts).

export type SimulationType =
  | 'DUPLICATE_EVENT'
  | 'SERVICE_TIMEOUT'
  | 'SERVICE_DOWN'
  | 'BURST_LOAD'
  | 'MISSING_ENTITY'
  | 'OUT_OF_ORDER_EVENT';

export type Status = 'PASS' | 'WARN' | 'FAIL';
export type Severity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface RequirementSpec {
  goal: string;
  actors: string[];
  entities: string[];
  events: string[];
  commands: string[];
  constraints: string[];
  businessRules: string[];
  acceptanceCriteria: string[];
  assumptions: string[];
  confidence: number;
  source: 'deterministic' | 'model';
}

export type ComponentType = 'event' | 'processor' | 'service' | 'store' | 'api' | 'external';

export interface ArchComponent {
  id: string;
  name: string;
  type: ComponentType;
  purpose: string;
  inputs: string[];
  outputs: string[];
  files: string[];
  risks: string[];
}

export interface ArchDependency {
  from: string;
  to: string;
  label: string;
}

export interface ApiEndpoint {
  method: string;
  path: string;
  description: string;
  componentId: string;
  existing: boolean;
}

export interface DataModel {
  name: string;
  fields: { name: string; type: string; unique?: boolean }[];
  notes: string;
  existing: boolean;
}

export interface Architecture {
  components: ArchComponent[];
  dependencies: ArchDependency[];
  apis: ApiEndpoint[];
  dataModel: DataModel[];
  events: { name: string; producer: string; consumer: string; payload: string }[];
  flow: string[];
  risks: string[];
  assumptions: string[];
}

export interface RepoContext {
  rootPath: string;
  name: string;
  stack: { backend: string[]; frontend: string[]; database: string[] };
  modules: { name: string; path: string; kind: string; language: string; files: string[] }[];
  files: { path: string; module: string; kind: string; language: string }[];
  routes: string[];
  models: string[];
  tests: string[];
  summary: {
    totalFiles: number;
    totalModules: number;
    routes: number;
    models: number;
    tests: number;
  };
}

export interface ImpactFile {
  path: string;
  module: string;
  change: 'modify' | 'create' | 'test';
  reason: string;
  existing: boolean;
}

export interface ImpactAnalysis {
  affectedModules: string[];
  files: ImpactFile[];
  changeOrder: string[];
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  riskScore: number;
  traceability: { requirement: string; component: string; module: string; file: string }[];
  retryIdempotency: { concern: string; mitigation: string; status: Status }[];
}

export interface TestCase {
  id: string;
  name: string;
  type: 'unit' | 'integration' | 'acceptance';
  scenario: string;
  acceptanceCriteria: string[];
  expected: string;
  file: string;
}

export interface VerificationResult {
  checks: { id: string; label: string; status: Status; detail: string }[];
  tests: TestCase[];
  coverage: {
    totalTests: number;
    acceptanceCriteria: number;
    acceptanceCovered: number;
    criticalScenariosCovered: number;
  };
}

export interface SimulationResult {
  id: string;
  scenario: SimulationType;
  label: string;
  status: Status;
  severity: Severity;
  injectedCondition: string;
  affectedComponents: string[];
  expectedBehavior: string;
  observations: string[];
  mitigations: string[];
  evidence: { type: string; source: string; claim: string; confidence: number }[];
  riskDetected: boolean;
}

export interface ProofReport {
  generatedAt: string;
  requirement: string;
  spec: RequirementSpec;
  architecture: Architecture;
  impact: ImpactAnalysis;
  verification: VerificationResult;
  simulations: SimulationResult[];
  assumptions: string[];
  risks: string[];
  confidence: number;
}

export interface CompiledArtifacts {
  jobId: string;
  requirement: string;
  spec: RequirementSpec;
  architecture: Architecture;
  impact: ImpactAnalysis;
  verification: VerificationResult;
  simulations: SimulationResult[];
  report: ProofReport;
  repo: RepoContext;
}

export interface CompileStep {
  id: string;
  label: string;
  status: 'pending' | 'running' | 'done' | 'error';
  detail?: string;
}

export interface CompileJob {
  id: string;
  status: 'running' | 'done' | 'error';
  steps: CompileStep[];
  error?: string;
  artifacts?: CompiledArtifacts;
  createdAt: string;
  updatedAt: string;
}
