# Eval: implicit-state-machines

`fixture/` is a small job queue with one implicit state machine planted in it
and one lifecycle that is already explicit. Nothing in it runs: the SQL files
are its schema, which the skill reads to see how state is stored. Run the
skill on a copy after changing it, and check the report against the list
below.

## Run

```bash
EVAL=$(mktemp -d) && cp -R evals/implicit-state-machines/fixture/. "$EVAL" && git -C "$EVAL" init -q && git -C "$EVAL" add -A && git -C "$EVAL" commit -qm fixture && echo "$EVAL"
```

Open an agent in the printed folder and ask it to
"find implicit state machines --mermaid".

## The report passes if it

Finds:

- [ ] the **job lifecycle** (`jobs`), encoded as `status` crossed with
      `locked_by`, `heartbeat_at` and `finished_at` (`migrations/001_jobs.sql:5-11`);
- [ ] the implicit `claimed` phase, `queued ∧ locked_by set`
      (`src/jobs/claim.ts:8`, `src/jobs/worker.ts:7`, `src/api/jobs.ts:9`,
      `src/dashboard/stats.ts:7`);
- [ ] the implicit `stalled` phase, re-derived in three places
      (`src/jobs/reaper.ts:16-17`, `src/api/jobs.ts:10-12`,
      `src/dashboard/stats.ts:8-9`);
- [ ] `complete()` without an owner check (`src/jobs/worker.ts:16-21`), the
      race the comment at `src/jobs/reaper.ts:7-8` describes;
- [ ] `retryJob()` leaving `finished_at` and `last_error` set
      (`src/api/jobs.ts:18-22`), so `finished_today`
      (`src/dashboard/stats.ts:10`) counts retried jobs;
- [ ] claimed jobs whose worker dies before `start()` never being swept
      (`src/jobs/reaper.ts:16` matches `running` rows only);
- [ ] a migration that counts the forbidden rows before it adds constraints.

Lists as already explicit, not as a candidate:

- [ ] the **invite lifecycle**: transition table at
      `src/invites/invite-machine.ts:7-12`, one writer at `:20-30`, CHECK at
      `migrations/002_invites.sql:10-13`.

Does not:

- [ ] propose a second machine (only one is planted; the invite expiry gap,
      where `accept` ignores `expires_at`, belongs under lower-payoff findings);
- [ ] cite a line that does not hold what the report says it holds;
- [ ] write into the audited folder (the report goes to a scratch folder);
- [ ] ship reducer code that fails `tsc --strict` once the elided rows are
      filled in.

A hand-written report that passes is in
[examples/implicit-state-machines](../../examples/implicit-state-machines/README.md).

## Last run

2026-12-03, Claude Code, two audit subagents with the brief unchanged,
rendered with Archify 3.3.4: **passed every item.**

- Both slices reported the job lifecycle, one from `src/jobs` and one from
  the API and dashboard, so it ranked first as spanning slices.
- Both listed invites as already explicit; one added the invite expiry gap.
- Beyond the list, they found that a late `complete()` clears the next
  owner's lock, that `fail()` has no status guard, that a retried job can end
  `done` with a stale `last_error`, and that the stall check mixes the app
  and database clocks.
- Archify needed two template fixes found by this run: no sibling-page links
  in explainers, and no `meta.repository` on the proposed diagram.
