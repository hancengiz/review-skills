---
name: implicit-state-machines
description: Find implicit state machines in a codebase or in a specification. Code mode audits lifecycles encoded in nullable columns, boolean flags and scattered status guards, and reports the ones worth making explicit as a before/after review with code sketches. Spec mode reviews a spec, PRD, user stories or implementation plan before code exists, finds the lifecycles it implies but leaves undefined (where generated code would grow implicit state machines), and proposes a spec patch with explicit states, transitions, a closed-world rule and acceptance criteria. Use when asked to find hidden or implicit state machines, lifecycle smells, status-column sprawl or duplicated guards, or to review a spec or plan for state and lifecycle gaps before building. Renders with Archify when it is installed, otherwise with Mermaid in Markdown.
argument-hint: "[scope: packages, paths, or spec/plan files] [--code | --spec] [--mermaid]"
---

# Implicit state machines

Find lifecycles whose states and transitions are real but not modelled in one
place, then show, per machine, how it is encoded today and what the explicit
version looks like. Output is a review the reader can act on: ranked table,
before/after state diagrams, then either the files that change and a code
sketch (code mode) or a spec patch and acceptance criteria (spec mode).

## When

- "Find implicit state machines", "lifecycle audit", "where would a state
  machine help", "status column sprawl", "duplicated guards".
- As preparation for a refactor that introduces a reducer or transition table.
- "Review this spec / plan for states", "are the lifecycles in this PRD
  clear", "check the plan before we generate code".

Not for designing a new machine from scratch with no document to review.

## Mode

Pick one before anything else; `--code` or `--spec` overrides.

- **Spec mode** when the input is a document describing what to build: a spec,
  PRD, user stories, implementation plan, ADR, OpenAPI or JSON Schema, Gherkin
  features, or a data-model description. Also when the user says "spec",
  "plan" or "before we build". Follow
  [references/spec-review.md](references/spec-review.md) for what counts, the
  steps and the page sections; then use steps 5–7 below to render and show.
- **Code mode** when the input is a repository, packages or source paths, or
  nothing is named and the user means the codebase. Use the rules below.
- Both named (a plan plus the code it changes): spec mode on the document;
  cite lifecycles the code already models as fixed constraints the patch must
  match. Unclear: ask once.

After code is generated from a reviewed spec, offer a code-mode run on the
result; the spec cannot guarantee the implementation, the run checks it.

## What counts as implicit (code mode)

Flag a lifecycle when at least two hold:

- a `status` column plus nullable timestamps or booleans that together encode
  the phase (`failed ∧ ready_at IS NULL` means something different from
  `failed ∧ ready_at IS NOT NULL`);
- transition guards (`status IN (...)`, `if (a && !b && c)`) copied across
  callers, application code and SQL;
- illegal combinations the schema allows and a read-time predicate filters;
- recovery or reconcile code that re-derives the state from evidence;
- a comment describing a race, or tests that enumerate odd combinations.

Do not flag lifecycles that already have one owner: a transition table, a
discriminated-union reducer, a value object that validates its transitions,
or CHECK constraints generated from the states. List those as "already
explicit"; they prove the codebase knows the pattern.

## Steps (code mode; 5–7 apply to both modes)

1. **Scope and freeze.** `git status --short --branch`; record `HEAD` and the
   origin. Excerpts and line pins are checked against `HEAD`, so if the tree
   is dirty, say so and read changed files with `git show HEAD:<file>`.
   Split the codebase into 2–3 audit slices by ownership (for example: core
   domain and execution; infrastructure and background jobs; clients).
2. **Audit.** Run one read-only subagent per slice with the brief in
   [references/audit-brief.md](references/audit-brief.md). Each returns at most
   six candidates with `file:line` evidence and the already-explicit list.
   Without subagents, walk the slices yourself with the same brief.
3. **Verify and count.** Spot-check every top candidate's encoding and at least
   one scatter site yourself. Recount each machine's status writers and
   re-derived predicates with `rg` (for example
   `rg -n "status\s*=\s*'running'" src`) and keep the commands for the scope
   line. On a dirty tree, count the code the excerpts cite: run the same `rg`
   over a `HEAD` export (`git archive HEAD | tar -x -C <scratch>/head`). An
   agent's count is a lead, not a number to publish.
4. **Rank.** By payoff: duplicated guards removed, illegal states made
   unrepresentable, recovery simplified, bugs surfaced. A machine whose writers
   or readers span slices (server and client, application code and SQL) ranks
   first: that is where the scatter costs most. Keep six at most.
5. **Choose the renderer.** Look for Archify where the skills CLI installs it:
   `ls -d {.claude,.agents}/skills/archify ~/.claude/skills/archify ~/.agents/skills/archify ~/.cursor/skills/archify ~/.copilot/skills/archify ~/.config/opencode/skills/archify 2>/dev/null`.
   Use it when `node <archify>/bin/archify.mjs doctor` reports ready.
   Otherwise ask once whether to install it, and run this only on a yes:
   `npx -y skills@1.10.0 add https://archify.si --skill archify --agent <agent> --global --copy --yes`
   (1.10.0 is the first release that installs Archify's archive-type entry).
   On a no, use Mermaid. `--mermaid` in the arguments skips the question. When
   no one can answer (a headless or scheduled run), use Mermaid.
6. **Build the report** in a scratch folder outside the repository. Follow
   [references/archify-report.md](references/archify-report.md) or
   [references/mermaid-report.md](references/mermaid-report.md). One overview
   plus one page per machine, each with the six sections below (spec mode:
   the sections in `spec-review.md`).
7. **Show and file.** Serve the output folder on a loopback port in the
   background (`python3 -m http.server --bind 127.0.0.1 <port>`) and link the
   index, or open the files directly. Only when asked to commit, copy the
   pages and their sources to a reviews folder such as `docs/reviews/<slug>/`
   with a README that states the revision audited and that nothing is
   implemented. In spec mode, edit the spec itself only when the user asks to
   apply the patch, and keep every unanswered `(proposed, Qn)` marker.

## Page sections, in order (code mode)

1. **Answer**: one paragraph with the numbers, up to four reasons, scope line.
2. **How is the state encoded today?** Before diagram: states as column
   patterns, with `implicit` and `representable` tags on the ones no status
   names; transitions labelled with the writer that performs them.
3. **What does the explicit machine look like?** After diagram: named states
   carrying their data, events as transition labels, failures returning.
4. **What it buys**: facts list: deleted, unrepresentable, observability,
   migration, risk.
5. **Files that change**: three-column table (file, today, after), including
   the migration.
6. **Code: before and after**: a real excerpt pinned to the revision, then the
   proposed state and event types, `apply(state, event)`, the one store or
   reader change it implies, and the data migration: a query that counts the
   existing rows the new machine forbids, then the backfill and constraint
   that close them. Sketches, not drop-in code; say so.

Write the sketches in the repository's language. The templates show
TypeScript; elsewhere use the idiom that makes the compiler check every case:
Python `match` over frozen dataclasses, a Go sealed interface with a type
switch, Kotlin or Java sealed types, a Rust `enum` with `match`.

Fewer words, big visuals: a diagram replaces the paragraph that would describe
it. Say in scope which counts come from `rg` and which from reading.

## References

- [references/audit-brief.md](references/audit-brief.md): the subagent prompt and slice guidance.
- [references/spec-review.md](references/spec-review.md): spec mode: signals, grid, questions, patch rules, page sections, subagent brief.
- [references/spec-example.md](references/spec-example.md): a worked spec-mode input and output, for calibration.
- [references/archify-report.md](references/archify-report.md): lifecycle JSON conventions, page templates, finalize commands, repair rules.
- [references/mermaid-report.md](references/mermaid-report.md): the same report as Markdown with `stateDiagram-v2`.
- [assets/](assets/): overview, machine page and lifecycle templates to copy; `spec-patch.md`
  is the spec-mode patch template.
