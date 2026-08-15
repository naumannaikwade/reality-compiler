# Reality Compiler — Demo Script (~2:50)

Timed to a 3-minute budget. Each beat lists the **voiceover** and the **screen action** so it can be recorded in one pass. The narration is ~450 words at a comfortable pace.

---

## Beat 1 — The problem (0:00–0:20)

**[SCREEN]** Landing page, header + "What should the system do?" input.

**[VOICEOVER]**
> Every developer has lived this: AI generates a feature in seconds, and you ship it — but you never actually understood what it *became*. What modules it touched. What happens when two events arrive at once, or when a downstream service goes down.
>
> Code is easy to generate. *Understanding how that code behaves when reality attacks it* — that's the hard part.

## Beat 2 — Enter the requirement (0:20–0:45)

**[SCREEN]** Paste the star-notification requirement into the input. Point at the "target: github-clone · 41 modules · 40 routes · 10 models" badge.

**[VOICEOVER]**
> This is Reality Compiler. I'm going to ask it to add a feature to a real, existing codebase — a GitHub clone built on Node, Express, and Prisma.
>
> The requirement: *"Notify repository owners when a repository receives a new star, while preventing duplicate notifications."*
>
> Notice — it's not pointed at a toy example. It's reading the actual repository: forty routes, ten data models, detected live. Hit **Compile System**.

**[SCREEN]** Click "Compile System." Show the step progress briefly.

## Beat 3 — The specification (0:45–1:10)

**[SCREEN]** Specification screen.

**[VOICEOVER]**
> First it compiles the requirement into a strict specification — actors, entities, events, constraints, acceptance criteria. Not free text. Structure. And every claim carries a confidence score and a source.
>
> It already extracted the hard parts: *delivery must be idempotent*, *a duplicate event must not create a duplicate notification*.

## Beat 4 — The architecture (1:10–1:35)

**[SCREEN]** Architecture screen. Click a node (Idempotency Store) to open the side panel.

**[VOICEOVER]**
> Now the part most tools skip: it generates an architecture and grounds it in *real files*. Star Event → Event Processor → Idempotency Store → Notification Service → Notification Store.
>
> Click any node and it shows you the exact file behind it. This one — the idempotency store — is backed by `schema.prisma`, where the `Star` model already has a unique constraint on repo and user. Reality Compiler *found* the dedup mechanism already in your code and reused it. That's reasoning over real code, not a canned diagram.

## Beat 5 — Impact + tests (1:35–1:55)

**[SCREEN]** Impact screen → Verify screen.

**[VOICEOVER]**
> It maps the change to real files: modify `star.routes.js` and the schema, create a notification service, and a test file. Risk score, change order, traceability — requirement all the way down to the file.
>
> Then it generates the tests — happy path, duplicate event, retry after failure — each mapped to an acceptance criterion. Five of five deterministic checks pass.

## Beat 6 — Break the system (1:55–2:30) ⭐ the wow moment

**[SCREEN]** Break the System. Click "Duplicate Event", then "Service Down", then "Burst Load".

**[VOICEOVER]**
> And now the part that makes this different. We don't stop at "it works." We *break it*.
>
> Duplicate event — the same star arrives twice. **Handled.** The idempotency store rejects the second one.
>
> Service down — the notification service is unreachable. It flags this: you need a durable outbox, or events get lost. **Risk detected.**
>
> Burst load — a repo gets starred hundreds of times in seconds. It warns you: without a queue, the processor can't keep up.
>
> It doesn't just predict the happy path. It tells you *where the design fails before production does*.

## Beat 7 — Proof (2:30–2:50)

**[SCREEN]** Proof report.

**[VOICEOVER]**
> Everything collapses into one proof report: the requirement, the architecture, the files, the tests, every reality check, and the assumptions behind each claim. One click exports it.

## Beat 8 — Closing (2:50–3:00)

**[SCREEN]** Back to the landing / logo.

**[VOICEOVER]**
> Reality Compiler doesn't stop when AI generates the system. It asks what happens when reality attacks it.
>
> Build it. Break it. Prove it.

---

## Recording tips

- **Total ≈ 450 words** → comfortably under 3 min at normal pace. If over, cut Beat 5's traceability sentence — it's the most droppable.
- The three simulation clicks in Beat 6 are the money shot — don't rush them.
- The "target: github-clone · 41 modules · 40 routes" badge in Beat 2 is your proof-of-reality for judges; make sure it's in frame.
