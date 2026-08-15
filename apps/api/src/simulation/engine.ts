import type {
  Architecture,
  Evidence,
  RequirementSpec,
  Severity,
  SimulationResult,
  SimulationType,
  Status,
} from '../contracts';

interface ScenarioDef {
  type: SimulationType;
  label: string;
  severity: Severity;
  injectedCondition: string;
  expectedBehavior: string;
  mitigate: string;
  observations: string[];
  // Which component roles are affected.
  roles: Array<'idempotency' | 'service' | 'store' | 'processor' | 'event'>;
  // How to decide the result given architecture features.
  decide: (features: ArchFeatures) => { status: Status; riskDetected: boolean };
}

interface ArchFeatures {
  hasDedup: boolean;
  hasQueue: boolean;
  hasOutbox: boolean;
  hasRetry: boolean;
  hasValidation: boolean;
  hasNotificationService: boolean;
  hasStore: boolean;
}

function computeFeatures(arch: Architecture, spec: RequirementSpec): ArchFeatures {
  const text = arch.components.map((c) => c.name + c.purpose).join(' ');
  const specText = spec.constraints.join(' ') + spec.businessRules.join(' ');
  return {
    hasDedup: /idempoten|dedup|unique/i.test(text),
    hasQueue: /queue|broker|stream|backpressure/i.test(text),
    hasOutbox: /outbox|journal|durable.*log/i.test(text),
    hasRetry: /retry|backoff|re-deliver|redeliver/i.test(text + specText),
    hasValidation: /validat|missing|required/i.test(text + specText),
    hasNotificationService: /notification/i.test(text),
    hasStore: arch.components.some((c) => c.type === 'store'),
  };
}

function pickComponents(arch: Architecture, role: 'idempotency' | 'service' | 'store' | 'processor' | 'event'): string[] {
  const names: string[] = [];
  for (const c of arch.components) {
    const t = c.name + c.purpose;
    if (role === 'idempotency' && /idempoten|dedup/i.test(t)) names.push(c.name);
    if (role === 'service' && /service|notif|deliver/i.test(t)) names.push(c.name);
    if (role === 'store' && c.type === 'store') names.push(c.name);
    if (role === 'processor' && /processor|handler/i.test(t)) names.push(c.name);
    if (role === 'event' && c.type === 'event') names.push(c.name);
  }
  return names;
}

const SCENARIOS: ScenarioDef[] = [
  {
    type: 'DUPLICATE_EVENT',
    label: 'Duplicate Event',
    severity: 'HIGH',
    injectedCondition: 'The same repository.starred event is delivered twice.',
    expectedBehavior: 'Only one notification is produced.',
    mitigate: 'Enforce a unique dedup key (repoId + userId) atomically before delivery.',
    observations: [
      'Event identity is carried by eventId + (repoId, userId).',
      'Idempotency store must be checked inside the same transaction as delivery.',
    ],
    roles: ['idempotency', 'processor'],
    decide: (f) => ({
      status: f.hasDedup ? 'PASS' : 'FAIL',
      riskDetected: !f.hasDedup,
    }),
  },
  {
    type: 'SERVICE_TIMEOUT',
    label: 'Service Timeout',
    severity: 'MEDIUM',
    injectedCondition: 'Notification delivery hangs and exceeds its timeout.',
    expectedBehavior: 'The request fails fast and is retried without duplication.',
    mitigate: 'Set a bounded timeout and retry with an idempotent delivery check.',
    observations: [
      'Without a timeout, the processor blocks and events pile up.',
      'Retry is only safe when combined with a dedup key.',
    ],
    roles: ['service', 'processor'],
    decide: (f) => ({
      status: f.hasRetry && f.hasDedup ? 'PASS' : f.hasRetry ? 'WARN' : 'FAIL',
      riskDetected: !(f.hasRetry && f.hasDedup),
    }),
  },
  {
    type: 'SERVICE_DOWN',
    label: 'Service Down',
    severity: 'HIGH',
    injectedCondition: 'The notification service is unreachable (outage).',
    expectedBehavior: 'Events are not lost; they are retried once the service recovers.',
    mitigate: 'Buffer events in a durable outbox/queue and drain on recovery.',
    observations: [
      'In-memory retry loses events if the process restarts.',
      'A durable outbox decouples ingestion from delivery.',
    ],
    roles: ['service', 'store'],
    decide: (f) => ({
      status: f.hasOutbox || f.hasQueue ? 'PASS' : 'WARN',
      riskDetected: !(f.hasOutbox || f.hasQueue),
    }),
  },
  {
    type: 'BURST_LOAD',
    label: 'Burst Load',
    severity: 'MEDIUM',
    injectedCondition: 'A repository is starred hundreds of times within seconds.',
    expectedBehavior: 'The system stays responsive and processes every unique event.',
    mitigate: 'Add a queue with backpressure and coalesce duplicate deliveries.',
    observations: [
      'The processor must not block the request path.',
      'Coalescing dedup keys collapses repeat deliveries.',
    ],
    roles: ['processor', 'idempotency'],
    decide: (f) => ({
      status: f.hasQueue ? 'PASS' : 'WARN',
      riskDetected: !f.hasQueue,
    }),
  },
  {
    type: 'MISSING_ENTITY',
    label: 'Missing Entity',
    severity: 'MEDIUM',
    injectedCondition: 'A star event references a repository or user that no longer exists.',
    expectedBehavior: 'The event is rejected or handled without crashing.',
    mitigate: 'Validate the referenced entities and record a dead-letter entry.',
    observations: [
      'Foreign-key constraints can reject the write safely.',
      'Explicit validation produces a clearer failure signal.',
    ],
    roles: ['processor', 'store'],
    decide: (f) => ({
      status: f.hasValidation || f.hasStore ? 'PASS' : 'WARN',
      riskDetected: false,
    }),
  },
  {
    type: 'OUT_OF_ORDER_EVENT',
    label: 'Out-of-Order Event',
    severity: 'LOW',
    injectedCondition: 'An unstar event arrives before its matching star event.',
    expectedBehavior: 'The final state is consistent regardless of order.',
    mitigate: 'Key events by identity and reconcile rather than blindly append.',
    observations: [
      'Event ordering is not guaranteed in a distributed system.',
      'Idempotent, identity-keyed writes tolerate reordering.',
    ],
    roles: ['idempotency', 'store'],
    decide: (f) => ({
      status: f.hasDedup ? 'PASS' : 'WARN',
      riskDetected: !f.hasDedup,
    }),
  },
];

export function runSimulations(architecture: Architecture, spec: RequirementSpec): SimulationResult[] {
  const features = computeFeatures(architecture, spec);
  return SCENARIOS.map((s, i) => {
    const { status, riskDetected } = s.decide(features);
    const affected = [...new Set(s.roles.flatMap((r) => pickComponents(architecture, r)))];
    const evidence: Evidence[] = [
      {
        type: 'simulation',
        source: `simulation:${s.type}`,
        claim: s.injectedCondition,
        confidence: 1,
      },
      {
        type: 'assumption',
        source: 'architecture',
        claim: status === 'PASS' ? s.mitigate : 'Mitigation not yet present in design',
        confidence: status === 'PASS' ? 0.85 : 0.5,
      },
    ];
    return {
      id: `SIM-${i + 1}`,
      scenario: s.type,
      label: s.label,
      status,
      severity: s.severity,
      injectedCondition: s.injectedCondition,
      affectedComponents: affected,
      expectedBehavior: s.expectedBehavior,
      observations: s.observations,
      mitigations: [s.mitigate],
      evidence,
      riskDetected,
    };
  });
}
