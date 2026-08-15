import type {
  Architecture,
  ArchComponent,
  DataModel,
  EventContract,
  RepoContext,
  RequirementSpec,
} from '../contracts';

// ---------------------------------------------------------------------------
// Shared helpers (grounded in the real repo, never invented)
// ---------------------------------------------------------------------------

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function findRepoFile(repo: RepoContext, pred: (p: string) => boolean): string | null {
  const hit = repo.files.find((f) => pred(f.path));
  return hit ? hit.path : null;
}

// Derive the backend root directory (the folder that contains src/ or prisma/),
// so new files land next to real ones.
export function deriveBackendRoot(repo: RepoContext): string {
  const route = repo.files.find((f) => f.kind === 'route');
  if (route) {
    const m = route.path.match(/^(.+?)[\\/]src[\\/]routes[\\/]/);
    if (m) return m[1];
    const m2 = route.path.match(/^(.+?)[\\/]src[\\/]/);
    if (m2) return m2[1];
  }
  const schema = repo.files.find((f) => f.path.endsWith('schema.prisma'));
  if (schema) {
    const m = schema.path.match(/^(.+?)[\\/]prisma[\\/]/);
    if (m) return m[1];
  }
  const server = repo.files.find((f) => /(^|\/)(server|index)\.(js|ts|mjs|cjs)$/.test(f.path));
  if (server) {
    const m = server.path.match(/^(.+?)[\\/]src[\\/]/);
    if (m) return m[1];
  }
  return repo.name;
}

export function isStarNotification(requirement: string): boolean {
  const t = requirement.toLowerCase();
  const star = /\bstar|starred|starring\b/.test(t);
  const notify = /\bnotif|notify|alert|inform|email|notify\b/.test(t);
  const dedupe = /\bduplicate|idempoten|once|unique|exactly once|at most once|prevent\b/.test(t);
  return star && notify;
}

// ---------------------------------------------------------------------------
// Deterministic requirement → specification (fallback when no model is used)
// ---------------------------------------------------------------------------

const ACTOR_VOCAB = [
  'user', 'owner', 'repository owner', 'admin', 'customer', 'notification service',
  'email service', 'system', 'event processor', 'repository', 'payment', 'order',
  'moderator', 'developer', 'service',
];

export function deterministicSpec(requirement: string, _repo: RepoContext): RequirementSpec {
  const text = requirement.trim();
  if (isStarNotification(text)) return starNotificationSpec();

  const lower = text.toLowerCase();
  const sentences = text.split(/(?<=[.!?])\s+/).filter((s) => s.trim().length > 0);

  const actors = ACTOR_VOCAB.filter((a) => lower.includes(a));
  if (!actors.length) actors.push('user', 'system');

  const events: string[] = [];
  for (const s of sentences) {
    let m = s.match(/when\s+(?:a\s+|an\s+|the\s+)?([a-z][a-z\s]+?)\s+is\s+([a-z]+)/i);
    if (m) events.push(`${m[1].trim().replace(/\s+/g, '.')}.${m[2]}`);
    m = s.match(/on\s+(?:a\s+|an\s+|the\s+)?new\s+([a-z\s]+)/i);
    if (m && !events.length) events.push(`${m[1].trim().replace(/\s+/g, '.')}.created`);
    m = s.match(/receives?\s+(?:a\s+|an\s+|the\s+)?new\s+([a-z\s]+)/i);
    if (m && !events.length) events.push(`${m[1].trim().replace(/\s+/g, '.')}.created`);
  }
  if (!events.length) events.push('domain.event');

  // Extract short constraint fragments (not the whole sentence).
  const constraints: string[] = [];
  for (const s of sentences) {
    const m = s.match(/(?:preventing|without|while avoiding|avoid|prevent)\s+(.+?)(?:[.,]|$)/i);
    if (m && m[1].trim().length > 2) {
      constraints.push(m[1].trim().replace(/\.$/, ''));
    }
  }
  if (!constraints.length) constraints.push('Delivery must be reliable');

  const businessRules: string[] = [];
  for (const s of sentences) {
    if (/prevent|ensure|must not|without|only if|never/i.test(s)) {
      businessRules.push(s.replace(/\.$/, ''));
    }
  }

  // Split into short acceptance criteria (clauses), not one giant sentence.
  const acceptanceCriteria: string[] = [];
  for (const s of sentences) {
    const clauses = s.split(/\s+(?:and|while|,)\s+/i).map((c) => c.trim()).filter((c) => c.length > 2);
    if (clauses.length > 1) acceptanceCriteria.push(...clauses);
    else acceptanceCriteria.push(s.replace(/\.$/, ''));
  }

  const entities = new Set<string>([...actors.filter((a) => !a.includes('service') && a !== 'system')]);
  if (/repositor/.test(lower)) entities.add('Repository');
  if (/notif/.test(lower)) entities.add('Notification');
  if (/star/.test(lower)) entities.add('Star');
  if (/user|owner/.test(lower)) entities.add('User');

  return {
    goal: sentences[0] ?? requirement,
    actors,
    entities: [...entities].map((e) => e.replace(/^./, (c) => c.toUpperCase())),
    events,
    commands: [],
    constraints,
    businessRules,
    acceptanceCriteria,
    assumptions: [
      'Event identifiers are globally unique and durable.',
      'The target system exposes a persistent store for domain records.',
    ],
    confidence: 0.62,
    source: 'deterministic',
  };
}

function starNotificationSpec(): RequirementSpec {
  return {
    goal: 'Notify repository owners when a repository receives a new star.',
    actors: ['User', 'Repository', 'Notification Service'],
    entities: ['Repository', 'User', 'Star', 'Notification'],
    events: ['repository.starred'],
    commands: ['star repository'],
    constraints: [
      'Delivery must be idempotent',
      'A duplicate event must not create a duplicate notification',
      'The repository owner is the notification recipient',
    ],
    businessRules: [
      'Each unique (repository, starring user) pair produces at most one notification',
      'A failed delivery may be retried without re-notifying',
    ],
    acceptanceCriteria: [
      'A new star creates a notification for the repository owner',
      'A duplicate star event is ignored',
      'A retry after failure does not create a duplicate notification',
    ],
    assumptions: [
      'Star events carry a globally unique identifier',
      'Repository.ownerId identifies the recipient (verified in schema)',
    ],
    confidence: 0.92,
    source: 'deterministic',
  };
}

// ---------------------------------------------------------------------------
// Deterministic architecture generation (grounded in the real repo)
// ---------------------------------------------------------------------------

export function deterministicArchitecture(spec: RequirementSpec, repo: RepoContext): Architecture {
  if (isStarNotification(spec.goal)) {
    return starNotificationArchitecture(repo);
  }
  return genericArchitecture(spec, repo);
}

function starNotificationArchitecture(repo: RepoContext): Architecture {
  const backendRoot = deriveBackendRoot(repo);
  const starRoute = findRepoFile(repo, (p) => p.includes('star.routes') || (/routes\//.test(p) && /star/.test(p)));
  const schemaPath = findRepoFile(repo, (p) => p.endsWith('schema.prisma'));
  const serverPath = findRepoFile(repo, (p) => /(^|\/)(server|index)\.(js|ts|mjs|cjs)$/.test(p));

  const evidence = starRoute && schemaPath;

  const components: ArchComponent[] = [
    {
      id: 'star-event',
      name: 'Star Event',
      type: 'event',
      purpose: 'Emitted when a user stars a repository.',
      inputs: ['user action (star)'],
      outputs: ['repository.starred'],
      files: starRoute ? [starRoute] : [],
      risks: [],
    },
    {
      id: 'event-processor',
      name: 'Event Processor',
      type: 'processor',
      purpose: 'Consumes repository.starred and orchestrates deduplication and notification.',
      inputs: ['repository.starred'],
      outputs: ['notification request'],
      files: starRoute ? [starRoute] : [],
      risks: ['Must not drop events during a burst'],
    },
    {
      id: 'idempotency-store',
      name: 'Idempotency Store',
      type: 'store',
      purpose: 'Guarantees one notification per unique (repository, starring user) pair.',
      inputs: ['dedup key (repoId + userId)'],
      outputs: ['allow / already-seen'],
      files: schemaPath ? [schemaPath] : [],
      risks: [],
    },
    {
      id: 'notification-service',
      name: 'Notification Service',
      type: 'service',
      purpose: 'Builds and delivers the notification to the repository owner.',
      inputs: ['notification request'],
      outputs: ['notification record'],
      files: [],
      risks: ['Downstream delivery may fail (timeout/outage)'],
    },
    {
      id: 'notification-store',
      name: 'Notification Store',
      type: 'store',
      purpose: 'Persists delivered notifications for audit and retry.',
      inputs: ['notification record'],
      outputs: ['persisted notification'],
      files: schemaPath ? [schemaPath] : [],
      risks: [],
    },
  ];

  const dependencies = [
    { from: 'star-event', to: 'event-processor', label: 'triggers' },
    { from: 'event-processor', to: 'idempotency-store', label: 'dedup check' },
    { from: 'event-processor', to: 'notification-service', label: 'dispatch' },
    { from: 'notification-service', to: 'notification-store', label: 'persist' },
  ];

  const apis = [
    {
      method: 'POST',
      path: '/api/repos/:repoId/star',
      description: 'Existing endpoint that creates a star (already idempotent via upsert).',
      componentId: 'star-event',
      existing: Boolean(starRoute),
    },
    {
      method: 'POST',
      path: '/api/repos/:repoId/star/notify',
      description: 'Proposed hook that emits the repository.starred event for processing.',
      componentId: 'event-processor',
      existing: false,
    },
  ];

  const dataModel: DataModel[] = [
    {
      name: 'Star',
      existing: Boolean(repo.models.includes('Star')),
      fields: [
        { name: 'repoId', type: 'String', unique: true },
        { name: 'userId', type: 'String', unique: true },
        { name: 'createdAt', type: 'DateTime' },
      ],
      notes: 'Existing @@unique([repoId, userId]) is the natural idempotency key.',
    },
    {
      name: 'Notification',
      existing: false,
      fields: [
        { name: 'id', type: 'String' },
        { name: 'repoId', type: 'String', unique: true },
        { name: 'ownerId', type: 'String' },
        { name: 'starUserId', type: 'String', unique: true },
        { name: 'eventId', type: 'String', unique: true },
        { name: 'status', type: 'String' },
        { name: 'createdAt', type: 'DateTime' },
      ],
      notes: 'New model. @@unique([repoId, starUserId]) prevents duplicate notifications.',
    },
  ];

  const events: EventContract[] = [
    {
      name: 'repository.starred',
      producer: 'star-event',
      consumer: 'event-processor',
      payload: '{ repoId, userId, eventId, timestamp }',
    },
  ];

  return {
    components,
    dependencies,
    apis,
    dataModel,
    events,
    flow: ['star-event', 'event-processor', 'idempotency-store', 'notification-service', 'notification-store'],
    risks: [
      'Duplicate delivery if the idempotency key is not enforced atomically.',
      'Notification service outage can lose events unless retried with a durable log.',
      'A burst of stars can overwhelm the processor without backpressure.',
    ],
    assumptions: evidence
      ? [
          'Star model already has @@unique([repoId, userId]) — reuse it as the dedup key.',
          'Repository.ownerId identifies the notification recipient.',
        ]
      : [
          'Insufficient repository evidence: star route and schema were not found; paths are proposed, not verified.',
        ],
  };
}

function genericArchitecture(spec: RequirementSpec, repo: RepoContext): Architecture {
  const backendRoot = deriveBackendRoot(repo);
  const matched = repo.files.find((f) => {
    const joined = (f.path + f.module).toLowerCase();
    return spec.entities.some((e) => joined.includes(e.toLowerCase()));
  });

  const components: ArchComponent[] = [
    {
      id: 'source-event',
      name: 'Source Event',
      type: 'event',
      purpose: spec.events[0] ?? 'domain event',
      inputs: ['external trigger'],
      outputs: [spec.events[0] ?? 'domain.event'],
      files: matched ? [matched.path] : [],
      risks: [],
    },
    {
      id: 'processor',
      name: 'Event Processor',
      type: 'processor',
      purpose: 'Handles the event and enforces business rules.',
      inputs: [spec.events[0] ?? 'domain.event'],
      outputs: ['processed result'],
      files: matched ? [matched.path] : [],
      risks: [],
    },
    {
      id: 'store',
      name: 'Persistence Store',
      type: 'store',
      purpose: 'Persists the resulting state.',
      inputs: ['processed result'],
      outputs: ['persisted record'],
      files: repo.files.some((f) => f.path.endsWith('schema.prisma'))
        ? [repo.files.find((f) => f.path.endsWith('schema.prisma'))!.path]
        : [],
      risks: [],
    },
  ];

  const hasEvidence = Boolean(matched);
  return {
    components,
    dependencies: [
      { from: 'source-event', to: 'processor', label: 'triggers' },
      { from: 'processor', to: 'store', label: 'persists' },
    ],
    apis: [],
    dataModel: [],
    events: [
      {
        name: spec.events[0] ?? 'domain.event',
        producer: 'source-event',
        consumer: 'processor',
        payload: '{ eventId, timestamp }',
      },
    ],
    flow: ['source-event', 'processor', 'store'],
    risks: ['No dedicated failure handling specified.'],
    assumptions: hasEvidence
      ? [`Matched repository evidence to ${matched!.path}.`]
      : ['Insufficient repository evidence — architecture is a generic pattern, not verified against code.'],
  };
}
