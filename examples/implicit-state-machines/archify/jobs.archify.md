# 1 · Job lifecycle: status crossed with lock, heartbeat and finish columns {#jobs}

A job's phase is `jobs.status` crossed with `locked_by`, `heartbeat_at` and `finished_at`, with no constraint between them. **7 writers** in 4 files each apply their own guard, and the stall check is copied **3 times**. One reducer with one write path removes the copies and three bugs with them.[](source:schema)

- `complete()` checks neither the owner nor the status, so a slow worker can finish a job the reaper already requeued.[](source:complete)
- `retryJob()` leaves `finished_at` set, so the dashboard counts the retried job as finished today.[](source:retry)
- A worker that dies between `claimNext()` and `start()` leaves a claim that nothing sweeps.[](source:sweep)
- The 5-minute stall threshold is written 3 times, against two different clocks.[](source:stall-api)

@answer scope="jobs table and its 7 writers · invites unchanged · counts from rg"
@meta locale=en style=product
@source schema title="jobs schema" path=migrations/001_jobs.sql lines=1:16
@source complete title="complete() today" path=src/jobs/worker.ts lines=16:21
@source retry title="retryJob()" path=src/api/jobs.ts lines=18:22
@source sweep title="Reaper sweep" path=src/jobs/reaper.ts lines=9:19
@source stall-api title="phaseOf stall check" path=src/api/jobs.ts lines=8:15

## How is the state encoded today? {#jobs-before}

@diagram lifecycle id=jobs-before-d source=jobs-before.lifecycle.json title="Before"

## What does the explicit machine look like? {#jobs-after}

@diagram lifecycle id=jobs-after-d source=jobs-after.lifecycle.json title="After"

## What it buys {#jobs-buys}

@facts id=jobs-facts
| Deleted | 3 stall checks, 5 claimed tests and the reaper's CASE |
| Unrepresentable | `queued` or `running` with `finished_at` set; an owner without a lease, or a lease without an owner; a job completed by a worker that lost it |
| Observability | `claimed` is a status, and lease expiry is an event the reaper logs |
| Migration | One new column, four backfill updates, four CHECKs; run the count query first |
| Risk | Medium: every writer moves to `transition()` |

## Files that change {#jobs-files}

| File | Today | After |
| --- | --- | --- |
| `src/jobs/job.ts` (new) | Nothing | `Job`, `JobEvent` and `apply()` |
| `src/jobs/job-store.ts` (new) | Nothing | `transition(id, event)`, the only status writer |
| `src/jobs/claim.ts` | Sets `locked_by` on a queued row | Sends `claim` |
| `src/jobs/worker.ts` | Four updates with their own guards | Sends `start`, `heartbeat`, `complete`, `fail` |
| `src/jobs/reaper.ts` | SQL CASE over `heartbeat_at`, running rows only | Sends `leaseExpired` for claimed and running rows; skips a renewed lease |
| `src/api/jobs.ts` | `phaseOf()` re-derives claimed and stalled | Reads `status`; `retryJob()` sends `retry` |
| `src/dashboard/stats.ts` | Filters on column patterns | Groups by `status` |
| `migrations/003_job_states.sql` (new) | No CHECK on `jobs` | `lease_until`, backfill, four CHECKs |

## Code: before and after {#jobs-code}

Today `complete()` writes `done` for whoever calls it:

@code source=complete language=ts

After: one reducer decides every move. These are sketches in the repository's language, not drop-in code.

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
      // …fail, and leaseExpired (only when e.at >= s.leaseUntil) to queued or failed by attempts
      break;
    case "failed":
      if (e.type === "retry") return { kind: "queued", attempts: s.attempts };
      break;
  }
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
