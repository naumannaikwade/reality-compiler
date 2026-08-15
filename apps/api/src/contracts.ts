// Shared data contracts for Reality Compiler.
// Mirrored (subset) in apps/web/lib/types.ts for the UI.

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
  confidence: number; // 0..1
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

export interface DataField {
  name: string;
  type: string;
  unique?: boolean;
}

export interface DataModel {
  name: string;
  fields: DataField[];
  notes: string;
  existing: boolean;
}

export interface EventContract {
  name: string;
  producer: string;
  consumer: string;
  payload: string;
}

export interface Architecture {
  components: ArchComponent[];
  dependencies: ArchDependency[];
  apis: ApiEndpoint[];
  dataModel: DataModel[];
  events: EventContract[];
  flow: string[]; // ordered component ids for the primary flow
  risks: string[];
  assumptions: string[];
}

export type ModuleKind =
  | 'route'
  | 'service'
  | 'model'
  | 'middleware'
  | 'config'
  | 'util'
  | 'test'
  | 'schema'
  | 'page'
  | 'component'
  | 'other';

export interface ModuleInfo {
  name: string;
  path: string;
  kind: ModuleKind;
  language: string;
  files: string[];
}

export interface RepoFile {
  path: string;
  module: string;
  kind: ModuleKind;
  language: string;
}

export interface RepoContext {
  rootPath: string;
  name: string;
  stack: { backend: string[]; frontend: string[]; database: string[] };
  modules: ModuleInfo[];
  files: RepoFile[];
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

export type ImpactChangeType = 'modify' | 'create' | 'test';

export interface ImpactFile {
  path: string;
  module: string;
  change: ImpactChangeType;
  reason: string;
  existing: boolean;
}

export interface TraceLink {
  requirement: string;
  component: string;
  module: string;
  file: string;
}

export interface RetryIdempotencyNote {
  concern: string;
  mitigation: string;
  status: Status;
}

export interface ImpactAnalysis {
  affectedModules: string[];
  files: ImpactFile[];
  changeOrder: string[];
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  riskScore: number; // 0..100
  traceability: TraceLink[];
  retryIdempotency: RetryIdempotencyNote[];
}

export type TestType = 'unit' | 'integration' | 'acceptance';

export interface TestCase {
  id: string;
  name: string;
  type: TestType;
  scenario: string;
  acceptanceCriteria: string[];
  expected: string;
  file: string;
}

export interface VerificationCheck {
  id: string;
  label: string;
  status: Status;
  detail: string;
}

export interface VerificationResult {
  checks: VerificationCheck[];
  tests: TestCase[];
  coverage: {
    totalTests: number;
    acceptanceCriteria: number;
    acceptanceCovered: number;
    criticalScenariosCovered: number;
  };
}

export interface Evidence {
  type: 'file' | 'test' | 'simulation' | 'model' | 'assumption';
  source: string;
  claim: string;
  confidence: number;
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
  evidence: Evidence[];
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

export type StepStatus = 'pending' | 'running' | 'done' | 'error';

export interface CompileStep {
  id: string;
  label: string;
  status: StepStatus;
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
