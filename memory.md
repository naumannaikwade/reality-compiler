# Reality Compiler — Project Memory

This file tracks what is **done** and what is **next**, so work is never repeated
and token budget is spent on new tasks only. Update it after every meaningful
step (before switching contexts).

> Last updated: 2026-08-15 (AI pipeline branch)

---

## ✅ Completed (do NOT redo)

### Core MVP (branch `main`)
- Full stack built: `apps/api` (Express + TypeScript, `tsx` runtime, port 4000)
  and `apps/web` (Next.js 14 + React 18 + Tailwind, port 3000).
- Deterministic core: repo adapter (reads real `github-clone`), requirement
  compiler, architecture generator, impact mapper, verification engine,
  simulation engine (6 deterministic scenarios), proof report.
- All 8 UI screens + SVG architecture graph + "Break the System" interaction.
- End-to-end verified in a real browser + via `scripts/smoke.mjs`.

### AI layer (v1, on `main`)
- `ai/featherless.ts` — OpenAI-compatible chat client (Featherless).
- `ai/specArch.ts` — AI spec + architecture with deterministic fallback.
  *(Replaced by `ai/pipeline.ts` on the ai-pipeline branch.)*

### Deployment
- **Web**: Vercel → `https://web-ten-flax-60.vercel.app`
  (`NEXT_PUBLIC_API_URL=https://reality-compiler-api.onrender.com`).
- **API**: Render → `https://reality-compiler-api.onrender.com`
  (service `reality-compiler-api`, repo `naumannaikwade/reality-compiler`,
  `github-clone` added as git submodule for Render).
- Deployment fix: moved `tsx`, `@types/node`, `@types/express`, `@types/cors`
  into `dependencies` (Render's prod install omits devDependencies).

### Docs
- `README.md` (complete: problem → solution → demo → architecture → setup → limits).
- `docs/demo-script.md` (~2:50 narration, 8 beats).
- `docs/devpost-technical-overview.md` (copy-paste for Devpost).

### Git / GitHub
- Public repo: `https://github.com/naumannaikwade/reality-compiler`.
- Push uses SSH host alias `github-naumannaikwade` (default key resolves to a
  DIFFERENT account `theDreamsCarIndia`; git-over-HTTPS fails with
  OpenSSL "bad record mac" — gh CLI works).

---

## 🔄 In progress / current branch

### `ai-pipeline` branch
Goal: make the LLM the **primary** path for the whole compile chain (5-call
pipeline), keeping the deterministic implementations as fallback only.

Status: **VERIFIED with meta-llama/Llama-3.3-70B-Instruct** — all 5 pipeline
steps report `[model]`, 5/5 verification checks pass, ~97s per compile.
Fixes made during testing:
- `ai/grounding.ts` — deterministic grounding pass: component files are
  filtered to existing files with plausible kinds (killed a hallucinated
  `utils/jwt.js` mapping); impact modify/test entries must reference real files.
- Tests call: model returns `{"tests": [...]}` wrapper (API is in
  `json_object` mode, which cannot emit a bare array).

Done on this branch:
- `ai/prompts.ts` — 5 prompts + Zod schemas (spec, architecture, impact, tests,
  risk) + `boundedRepoSummary`.
- `ai/pipeline.ts` — `compileSpec`, `generateArchitecture`, `mapImpact`,
  `generateTests`, `analyzeRisks`; each tries the model, validates with Zod,
  falls back to deterministic on ANY failure. Returns `{ data, source }`.
- `verification/engine.ts` — exported `generateTests`; `runVerification` now
  accepts externally-generated (AI) tests.
- `orchestrator.ts` — drives the 5 AI calls, adds a "risk" step, shows
  `[model]` / `[deterministic]` in step details.
- `config.ts` / `featherless.ts` — added `FEATHERLESS_MAX_TOKENS`,
  `FEATHERLESS_TIMEOUT_MS`.
- `.env.example` — documented the AI pipeline.
- Deleted `ai/specArch.ts` (superseded).

---

## ⏭️ Next steps (do these next)

1. Smoke-test the `ai-pipeline` branch (deterministic path still works without
   a key; AI path needs `FEATHERLESS_API_KEY` in `.env`).
2. Commit + push `ai-pipeline` branch.
3. (Optional) Open a PR `ai-pipeline → main` and merge.
4. If a Featherless key is available: set it in `.env`, re-run, confirm the
   pipeline reports `[model]` for all 5 steps.

---

## 🧾 Remaining for Devpost submission (deadline Sun Aug 16, 6 PM CST)

- [ ] Record 3-min demo video (script in `docs/demo-script.md`).
- [ ] Upload video (public) + paste URL into Devpost.
- [ ] Paste technical overview (`docs/devpost-technical-overview.md`).
- [ ] Confirm repo + video links work from a logged-out browser.

---

## ⚠️ Known issues / gotchas

- **Git over HTTPS to github.com fails** (OpenSSL "bad record mac") — always
  use the SSH alias `github-naumannaikwade` or `gh`.
- **Render prod install omits devDependencies** — anything the runtime/build
  needs MUST be in `dependencies`.
- **Render/Vercel live URL** may be slow to cold-start (free tier); the local
  demo is the reliable path for the video.
- `npm install` blocks the `esbuild` postinstall script on this machine
  (harmless — the platform binary comes via optionalDependencies).
