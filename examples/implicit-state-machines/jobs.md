# 1 · Job lifecycle: `status` × lock, heartbeat and finish columns

> Hand-written example; paths are relative to
> [`evals/implicit-state-machines/fixture`](../../evals/implicit-state-machines/fixture).
> Nothing is implemented.

A job's phase is `jobs.status` crossed with `locked_by`, `heartbeat_at` and
`finished_at` (`migrations/001_jobs.sql:5-11`), with no constraint between
them. **7 writers** in 4 files each apply their own guard, and the stalled
check is re-derived in **3 places**. One reducer with one write path removes
the copies and three bugs with them.

- `claimed` is not a status; it is `queued ∧ locked_by set`, tested in 5 places.
- `stalled` is `running ∧ heartbeat_at` older than 5 minutes, written once as
  SQL in the reaper, once as SQL in the dashboard and once as `STALL_MS` in the API.
- `complete()` is the only writer without an owner check, so a late call also
  clears the next worker's lock (`src/jobs/worker.ts:16-21`).
- Nothing sweeps a claimed job whose worker died before `start()`.

Scope: `jobs` table and its writers · `invites` unchanged · counts from `rg`.

## How is the state encoded today?

```mermaid
stateDiagram-v2
    direction LR
    [*] --> queued : enqueue
    queued --> claimed : claimNext()
    claimed --> running : start()
    running --> running : heartbeat()
    running --> done : complete(), no owner check
    running --> failed : fail()
    running --> stalled : heartbeats stop
    stalled --> queued : sweep() CASE
    stalled --> failed : sweep() CASE
    failed --> requeued : retryJob()
    claimed --> abandoned : worker dies
    state "queued · locked_by null" as queued
    state "“claimed” · queued ∧ locked_by set" as claimed
    state "running · locked_by set" as running
    state "“stalled” · running ∧ old heartbeat_at" as stalled
    state "done · finished_at set" as done
    state "failed · finished_at, last_error set" as failed
    state "queued ∧ finished_at set" as requeued
    state "queued ∧ locked_by set, never swept" as abandoned
    note right of requeued : representable, counted as finished
    note right of abandoned : representable, stuck forever
```

Quoted names are implicit: no status value names them. The last two states
are representable: no constraint forbids them, and the writers produce them.

## What does the explicit machine look like?

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Queued
    Queued --> Claimed : claim
    Claimed --> Running : start
    Running --> Running : heartbeat
    Running --> Done : complete
    Running --> Failed : fail
    Claimed --> Queued : leaseExpired
    Running --> Queued : leaseExpired, attempts left
    Running --> Failed : leaseExpired, attempts used
    Failed --> Queued : retry
    Done --> [*]
```

| State | Carries |
|---|---|
| Queued | `attempts` |
| Claimed | `attempts`, `worker`, `leaseUntil` |
| Running | `attempts`, `worker`, `leaseUntil` |
| Done | `attempts`, `finishedAt` |
| Failed | `attempts`, `error`, `finishedAt` |

`start`, `heartbeat`, `complete` and `fail` from a worker that does not hold
the lease throw `JobTransitionError`.

## What it buys

- **Deleted**: the three stalled checks become one `lease_until < now()` in
  the reaper; the five claimed tests become `status = 'claimed'`; the reaper's
  `CASE` moves into `apply()`.
- **Unrepresentable**: `queued` or `running` with `finished_at` set; an owner
  without a lease, or a lease without an owner; a job completed by a worker
  that lost it.
- **Observability**: `claimed` is a status, and lease expiry is an event the
  reaper can log.
- **Migration**: one new column, four backfill updates, four CHECKs; run the
  count query first.
- **Risk**: medium. Every writer moves to `transition()`, and the lease length
  moves from two constants to one.

## Files that change

| File | Today | After |
|---|---|---|
| `src/jobs/job.ts` (new) | none | `Job`, `JobEvent`, `apply()` |
| `src/jobs/job-store.ts` (new) | none | `transition(id, event)`, the only status writer |
| `src/jobs/claim.ts` | sets `locked_by` on a queued row | sends `claim` |
| `src/jobs/worker.ts` | 4 updates with their own guards; `complete()` has none | sends `start`, `heartbeat`, `complete`, `fail` |
| `src/jobs/reaper.ts` | SQL `CASE` over `heartbeat_at`, running rows only | sends `leaseExpired` for claimed and running rows past `lease_until`; skips a renewed lease |
| `src/api/jobs.ts` | `phaseOf()` re-derives claimed and stalled; `retryJob()` leaves `finished_at` | reads `status`; `retryJob()` sends `retry` |
| `src/dashboard/stats.ts` | filters on column patterns | groups by `status` |
| `migrations/003_job_states.sql` (new) | no CHECK on `jobs` | `lease_until`, backfill, four CHECKs |

## Code: before and after

Today `complete()` writes `done` for whoever calls it:

```ts title="src/jobs/worker.ts:16-21"
export async function complete(jobId: number) {
  await sql`
    UPDATE jobs
       SET status = 'done', finished_at = now(), locked_by = NULL, locked_at = NULL
     WHERE id = ${jobId}`;
}
```

After: one reducer decides every move. These are sketches, not drop-in code.

```ts title="src/jobs/job.ts (proposed)"
export type Job =
  | { kind: "queued"; attempts: number }
  | { kind: "claimed"; attempts: number; worker: string; leaseUntil: Date }
  | { kind: "running"; attempts: number; worker: string; leaseUntil: Date }
  | { kind: "done"; attempts: number; finishedAt: Date }
  | { kind: "failed"; attempts: number; error: string; finishedAt: Date };

export type JobEvent =
  | { type: "claim"; worker: string; leaseUntil: Date }
  | { type: "start"; worker: string; leaseUntil: Date }
  | { type: "heartbeat"; worker: string; leaseUntil: Date }
  | { type: "complete"; worker: string; at: Date }
  | { type: "fail"; worker: string; error: string; at: Date }
  | { type: "leaseExpired"; at: Date }
  | { type: "retry" };

export const MAX_ATTEMPTS = 5;

export class JobTransitionError extends Error {
  constructor(readonly from: Job["kind"], readonly event: JobEvent["type"]) {
    super(`job: ${event} not allowed from ${from}`);
  }
}

export function apply(s: Job, e: JobEvent): Job {
  switch (s.kind) {
    case "queued":
      if (e.type === "claim") return { kind: "claimed", attempts: s.attempts, worker: e.worker, leaseUntil: e.leaseUntil };
      break;
    case "claimed":
      if (e.type === "start" && e.worker === s.worker)
        return { kind: "running", attempts: s.attempts + 1, worker: s.worker, leaseUntil: e.leaseUntil };
      // Check the lease as locked: the job may have started since the reaper looked.
      if (e.type === "leaseExpired" && e.at >= s.leaseUntil) return { kind: "queued", attempts: s.attempts };
      break;
    case "running":
      if (e.type === "heartbeat" && e.worker === s.worker) return { ...s, leaseUntil: e.leaseUntil };
      if (e.type === "complete" && e.worker === s.worker) return { kind: "done", attempts: s.attempts, finishedAt: e.at };
      if (e.type === "fail" && e.worker === s.worker)
        return { kind: "failed", attempts: s.attempts, error: e.error, finishedAt: e.at };
      // A heartbeat may have renewed the lease after the reaper selected this job.
      if (e.type === "leaseExpired" && e.at >= s.leaseUntil)
        return s.attempts >= MAX_ATTEMPTS
          ? { kind: "failed", attempts: s.attempts, error: "lease expired", finishedAt: e.at }
          : { kind: "queued", attempts: s.attempts };
      break;
    case "failed":
      if (e.type === "retry") return { kind: "queued", attempts: s.attempts };
      break;
  }
  // done is terminal; a worker that lost the lease, or an expiry for a renewed
  // lease, lands here too. The reaper treats this error as "skip this job".
  throw new JobTransitionError(s.kind, e.type);
}
```

```ts title="src/jobs/job-store.ts (proposed)"
// The only writer of jobs.status. Runs inside one transaction.
export async function transition(id: number, e: JobEvent): Promise<Job> {
  const [row] = await sql`SELECT * FROM jobs WHERE id = ${id} FOR UPDATE`;
  const next = apply(fromRow(row), e); // throws JobTransitionError
  await sql`UPDATE jobs SET ${toColumns(next)} WHERE id = ${id}`;
  return next;
}
// fromRow and toColumns map columns to the union and back; elided.
```

```sql title="migrations/003_job_states.sql (proposed)"
-- 1. How many rows does the new machine forbid today?
SELECT
  count(*) FILTER (WHERE status IN ('queued', 'running') AND finished_at IS NOT NULL) AS retried_but_finished,
  count(*) FILTER (WHERE status = 'queued' AND locked_by IS NOT NULL)                AS claimed
FROM jobs;

-- 2. Backfill: name the implicit state, clear what retries left behind.
--    A retried job keeps finished_at through claimNext() and start(), so clear running rows too.
ALTER TABLE jobs ADD COLUMN lease_until timestamptz;
UPDATE jobs SET finished_at = NULL, last_error = NULL
 WHERE status IN ('queued', 'running');
UPDATE jobs SET status = 'claimed', lease_until = locked_at + interval '5 minutes'
 WHERE status = 'queued' AND locked_by IS NOT NULL;
UPDATE jobs SET lease_until = heartbeat_at + interval '5 minutes'
 WHERE status = 'running';
UPDATE jobs SET locked_by = NULL, locked_at = NULL
 WHERE status IN ('done', 'failed');

-- 3. Close the door: owner, lease and finish time each match the states on their own.
ALTER TABLE jobs
  ADD CONSTRAINT jobs_status CHECK (status IN ('queued', 'claimed', 'running', 'done', 'failed')),
  ADD CONSTRAINT jobs_owner  CHECK ((status IN ('claimed', 'running')) = (locked_by IS NOT NULL)),
  ADD CONSTRAINT jobs_lease  CHECK ((status IN ('claimed', 'running')) = (lease_until IS NOT NULL)),
  ADD CONSTRAINT jobs_finish CHECK ((status IN ('done', 'failed')) = (finished_at IS NOT NULL));
```

Claimed rows whose worker died get an already-expired lease, so the first
sweep after the migration requeues them.
