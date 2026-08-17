# Reality Compiler

**Build it. Break it. Prove it.**

Reality Compiler is an engineering compiler that turns a natural-language software
requirement into a **specification → architecture → code-impact map → verification tests →
failure simulations → proof report**. It doesn't just generate a design — it lets you
*attack* that design with controlled failure scenarios and see the blast radius before
production does.

> Built for **Impact Forge: Summer 2026** (General Innovation track).

---

## Live Demo

- **Frontend**: https://reality-compiler-by-nauman.vercel.app
- **Backend**: https://reality-compiler-api.onrender.com
- **Video Walkthrough**: https://vimeo.com/1218620051?fl=pl&fe=sh

---

## The problem

Developers can generate software quickly, but they still lack a fast, visual,
**evidence-driven** way to understand what a requirement becomes, how the system is
structured, and how the design behaves when reality goes wrong.

## The solution

Reality Compiler converts a requirement into structured engineering artifacts and then
deliberately stresses the resulting design:

```
Requirement → Specification → Architecture → Implementation/Impact → Tests → Simulation → Evidence
```

The core engineering differentiator is the split:

| Layer | Responsibility |
|-------|----------------|
| **AI** | Interpretation, reasoning, generation |
| **Code** | Schema validation, graph building, simulation, evidence |

"AI reasons, software verifies" — the model output is always validated and grounded in real
repository evidence; nothing is displayed verbatim.

---

## Demo (the 3-minute path)

The demo compiles a real feature request against a real GitHub-clone codebase
(`github-clone-backend` = Node/Express/Prisma, `github-clone-frontend` = Next.js):

> *"Notify repository owners when a repository receives a new star, while preventing
> duplicate notifications for the same event."*

Reality Compiler derives an architecture grounded in the *actual* repo:

```
Star Event → Event Processor → Idempotency Store → Notification Service → Notification Store
```

It maps the feature to real files (`star.routes.js`, `schema.prisma`) and proposes new ones
(`notification.service.js`), generates tests, then runs six failure simulations — duplicate
event, service timeout, service down, burst load, missing entity, out-of-order event — and
produces a proof report.

**Key demo insight:** the existing `Star` model already has `@@unique([repoId, userId])` and
`star.routes.js` already uses an upsert — Reality Compiler *recognizes* that real idempotency
mechanism and reuses it as the dedup key for notifications. The demo shows reasoning over real
code, not a canned diagram.

---

## Architecture

```
Browser (Next.js / React / Tailwind)
      │
      ▼
API Server (Node / Express / TypeScript)
      │
      ├── Context Loader / Repo Adapter   (deterministic repo scan)
      ├── Requirement Compiler            (AI or deterministic → strict JSON spec)
      ├── Architecture Engine             (spec + repo context → component graph)
      ├── Code Impact Mapper              (architecture → real files / change order)
      ├── Verification Engine             (schema checks + generated tests)
      ├── Simulation Engine               (deterministic fault injection)
      └── AI Orchestrator                 (Featherless.ai, with deterministic fallback)
```

### AI pipeline

Multiple small, structured calls rather than one giant prompt:

1. Requirement → Specification
2. Specification + Repo Context → Architecture

Each call specifies a role, input schema, allowed repository evidence, an output JSON schema,
and explicit uncertainty behavior. Output is validated against Zod schemas; **any failure falls
back to the deterministic compiler**, so the demo never breaks on a model hiccup. The model is
told to say "insufficient evidence" rather than invent a file, service, or dependency.

### Simulation engine

Purely deterministic — no arbitrary code execution. Six scenarios (`DUPLICATE_EVENT`,
`SERVICE_TIMEOUT`, `SERVICE_DOWN`, `BURST_LOAD`, `MISSING_ENTITY`, `OUT_OF_ORDER_EVENT`), each
with an injected condition, affected components, expected behavior, observations, and a
mitigation. Results are computed from architecture features (dedup component, queue, outbox,
retry, validation) so the outcome is reproducible.

---

## Quick start

### Prerequisites

- Node.js ≥ 18.18 (tested on Node 22)
- npm ≥ 9

### 1. Install

```bash
npm install
```

### 2. Configure (optional)

```bash
cp .env.example .env
```

The app runs **fully deterministic with zero external setup** — no API key required. To upgrade
the compiler from the deterministic fallback to the LLM pipeline, add a Featherless key:

```env
FEATHERLESS_API_KEY=your-key-here
FEATHERLESS_MODEL=meta-llama/Llama-3.3-70B-Instruct
```

By default the target system is the sibling `github-clone/` directory next to this repo. Point
it anywhere else:

```env
TARGET_REPO_PATH=C:\path\to\your\project
```

### 3. Run

```bash
# terminal 1 — API (http://localhost:4000)
npm run dev:api

# terminal 2 — web (http://localhost:3000)
npm run dev:web
```

Or both at once:

```bash
npm run dev
```

Open **http://localhost:3000**, describe a feature, and hit **Compile System**.

### Production build

```bash
npm run build      # typecheck API + build web
npm run start:api  # serve API
npm run start:web  # serve web
```

### Smoke test

```bash
node scripts/smoke.mjs "Notify repository owners when a repository receives a new star, while preventing duplicate notifications for the same event."
```

---

## Project structure

```
reality-compiler/
├── apps/
│   ├── api/                 # Express + TypeScript backend
│   │   └── src/
│   │       ├── ai/          # Featherless client + spec/arch generation (with fallback)
│   │       ├── compiler/    # deterministic requirement→spec + architecture
│   │       ├── impact/      # code impact mapper
│   │       ├── repo/        # repo adapter + module map
│   │       ├── simulation/  # fault-injection engine
│   │       ├── verification/# deterministic checks + test generation
│   │       ├── contracts.ts # shared data contracts
│   │       └── orchestrator.ts
│   └── web/                 # Next.js + Tailwind frontend
│       ├── app/             # single-page compile workflow
│       ├── components/      # the 8 demo screens
│       └── lib/             # API client + types
├── scripts/smoke.mjs        # end-to-end smoke test
├── .env.example
└── README.md
```

### API endpoints

```
GET  /api/health
GET  /api/project/context          # scanned repository context
POST /api/compile                  # start a compile job → { jobId }
GET  /api/compile/:jobId           # poll job status + artifacts
POST /api/simulations/run          # (re)run failure simulations
GET  /api/report/:jobId            # final proof report
```

---

## Limitations (honest, for the hackathon MVP)

- **Deterministic by default.** Without a Featherless key the compiler uses a rule-based
  extractor plus a curated expert path for the star-notification scenario. It reasons over your
  *real* repo, but arbitrary requirements are handled by heuristics, not a general model.
- **Simulations are models, not executions.** The fault engine computes expected behavior and
  risk deterministically; it does not run the generated code.
- **In-memory artifacts.** Compile results live for the lifetime of the API process.
- **Single adapter.** The repo scanner targets Node/Express + Prisma + Next.js layouts
  (routes/services/middleware/prisma-schema). Other stacks fall back to generic detection.

## Future work

V2: GitHub/GitLab import, PR patch generation, more languages, real sandboxed test execution,
architecture diffs. V3: production-readiness scoring, automatic threat analysis, CI integration.

## Attribution

Built with [Next.js](https://nextjs.org), [React](https://react.dev), [Express](https://expressjs.com),
[TypeScript](https://www.typescriptlang.org), [Tailwind CSS](https://tailwindcss.com),
[Zod](https://zod.dev), and the [Featherless.ai](https://featherless.ai) inference API.
