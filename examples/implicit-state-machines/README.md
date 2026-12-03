# Implicit state machines: job-queue fixture

> Example output of the `implicit-state-machines` skill in Mermaid mode,
> written by hand to show the format. The Archify version is in
> [archify/](archify/README.md). Audited:
> [`evals/implicit-state-machines/fixture`](../../evals/implicit-state-machines/fixture)
> at this repository's `HEAD`; paths below are relative to it. Nothing is
> implemented.

**One of two lifecycles is worth making explicit.** The job lifecycle is
`jobs.status` crossed with three nullable columns. **7 writers** in 4 files
move it, the stalled check is copied **3 times**, and claimed or its negation
is tested in **5 places**. The invite lifecycle already has one owner.

- `complete()` does not check which worker holds the job, so a stale worker
  can finish a job the reaper already requeued, and in doing so clears the
  next worker's lock (`src/jobs/worker.ts:16-21`, `src/jobs/reaper.ts:7-8`).
- `retryJob()` leaves `finished_at` set, so the dashboard counts the retried
  job as finished today (`src/api/jobs.ts:18-22`, `src/dashboard/stats.ts:10`).
- A job whose worker dies between `claimNext()` and `start()` is never swept:
  the reaper only looks at `running` rows (`src/jobs/reaper.ts:16`).

Scope: `migrations/` and `src/` · counts from the `rg` commands at the end,
bugs from reading · no tests or UI in the fixture.

## Ranked

| Machine | Owner | Scatter today | Representable illegal state | Payoff | Risk |
|---|---|---|---|---|---|
| [Job lifecycle](jobs.md) | `src/jobs` | 7 writers in 4 files; stalled ×3, claimed ×5 | `queued ∧ finished_at set`; claimed forever | High: 3 bugs surfaced | Medium: backfill and a lease column |

```mermaid
xychart-beta horizontal
    title "Scatter per machine"
    x-axis ["Job lifecycle", "Invite lifecycle"]
    y-axis "Sites" 0 --> 8
    bar [7, 1]
    bar [8, 0]
```

First bar: status writers. Second: re-derived predicates (stalled ×3,
claimed ×5).

## From columns to a reducer

1. Add `Job`, `JobEvent` and `apply()` in `src/jobs/job.ts`; nothing calls them yet.
2. Route every writer through `transition(id, event)` in `src/jobs/job-store.ts`.
3. Run the count query, backfill, then add the three CHECKs.
4. Point `phaseOf()` and the dashboard at `status`.
5. Delete the copied guards and the reaper's `CASE`.

## Already explicit

- **Invite lifecycle**: transition table at `src/invites/invite-machine.ts:7-12`,
  one writer `transition()` at `:20-30`, and the `invites_status_data` CHECK at
  `migrations/002_invites.sql:10-13`.

## Lower-payoff findings

- **Invite expiry**: `accept` does not check `expires_at`, so an expired
  pending invite can still be accepted until something sends `expire`
  (`src/invites/invite-machine.ts:20-30`). A gap in an explicit machine, not a
  new one.

## Decide

- [ ] Start with the job lifecycle?
- [ ] Accept the backfill: requeued rows lose `finished_at` and `last_error`.
- [ ] Keep the 5-minute lease, now defined in one place?

## Counts

```bash
rg -n "SET (status|locked_by|heartbeat_at)" src/jobs src/api        # 7 writers
rg -n "heartbeat_at < now|> STALL_MS" src                           # stalled ×3
rg -n "status = 'queued' AND locked_by|locked_by \?" src            # claimed ×5
```
