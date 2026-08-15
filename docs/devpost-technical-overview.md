# Devpost Technical Overview — Reality Compiler

**Reality Compiler** turns a natural-language feature requirement into a complete, evidence-backed engineering artifact — **specification → architecture → code-impact map → verification tests → failure simulations → proof report** — and then deliberately stresses the resulting design with controlled failure scenarios before production does.

**Problem.** AI coding tools generate code fast, but generated code hides architectural assumptions and failure modes. Developers still lack a fast, visual, evidence-driven way to understand what a requirement *becomes*, how the system is structured, and how the design behaves when reality goes wrong — duplicate events, service outages, load spikes.

**Core principle — "AI reasons, software verifies."** The AI layer handles interpretation, reasoning, and generation; deterministic code handles schema validation, graph building, simulation, and evidence. Model output is never displayed verbatim — it's validated against Zod schemas and grounded in real repository evidence, with a deterministic fallback so the pipeline never breaks on a model failure.

**Stack.**
- **Frontend:** Next.js 14, React 18, TypeScript, Tailwind CSS — a single-page compile workflow with a custom SVG architecture graph.
- **Backend:** Node.js, Express, TypeScript.
- **AI:** Featherless.ai inference API (OpenAI-compatible chat completions), with a rule-based deterministic compiler as fallback.
- **Runtime:** the compiler reads the target project directly; no database required for the compiler itself.

**Execution details.**
1. **Repo Adapter** — deterministically scans the target codebase and builds a module map (routes, services, models, middleware, tests), reconstructing the full HTTP route table and Prisma data models.
2. **Requirement Compiler** — natural language → strict JSON spec (actors, entities, events, constraints, business rules, acceptance criteria) via Featherless or the deterministic fallback.
3. **Architecture Engine** — spec + repo context → component graph, dependencies, APIs, data model, events, and primary flow, referencing only real repository files.
4. **Code Impact Mapper** — maps the architecture to actual files (modify/create/test), a change order, a risk score, requirement traceability, and retry/idempotency analysis.
5. **Verification Engine** — deterministic checks (schema validity, module references, flow connectivity, idempotency coverage, acceptance-criteria-to-test mapping) plus generated test cases.
6. **Simulation Engine** — six deterministic fault-injection scenarios (duplicate event, timeout, service down, burst load, missing entity, out-of-order event), each producing affected components, expected behavior, observations, and mitigations.
7. **Proof Report** — a single evidence view with assumptions, risks, and an overall confidence score; exportable as JSON.

**Originality.** The differentiator is the split between interpretation and verification: an engineering reasoning layer that connects product intent to an executable, testable, stress-tested design — and lets developers *attack* the design before production does. The demo compiles a real feature against a real GitHub-clone codebase, and the compiler recognizes an existing idempotency mechanism (`@@unique([repoId, userId])` + upsert) in the code and reuses it — reasoning over real code, not a canned diagram.

**How to run.** `npm install && npm run dev` (API on :4000, web on :3000). Runs fully deterministic with zero API key; a Featherless key upgrades the compiler to the LLM pipeline.