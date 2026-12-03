# Implicit state machines in the job-queue fixture {#overview}

**One of two lifecycles is worth making explicit.** The job lifecycle is `jobs.status` crossed with three nullable columns. **7 writers** in 4 files move it, the stall check is copied **3 times**, and the claimed test **5 times**. Both audit slices found it from opposite ends.[](source:schema)

- `complete()` has no owner check, so a requeued job can run twice.[](source:complete)
- `retryJob()` leaves `finished_at` set, and the dashboard counts the job as finished.[](source:retry)
- Orphaned claims are never swept, because the reaper only reads running rows.[](source:sweep)

@answer scope="2 slices · revision e8bada5 · counts from rg · nothing implemented"
@meta locale=en style=product
@source schema title="jobs schema" path=migrations/001_jobs.sql lines=1:16
@source complete title="complete() today" path=src/jobs/worker.ts lines=16:21
@source retry title="retryJob()" path=src/api/jobs.ts lines=18:22
@source sweep title="Reaper sweep" path=src/jobs/reaper.ts lines=9:19
@source invites title="Invite transition table" path=src/invites/invite-machine.ts lines=7:12

## Which machines are worth making explicit? {#overview-ranked}

| Machine | Scatter today | Payoff |
| --- | --- | --- |
| Job lifecycle, `src/jobs` | 7 writers, 8 predicate copies, `queued` with `finished_at` set | Three bugs, medium risk {good:High} |

```mermaid title="Scattered writers and re-derived predicates per lifecycle (from rg)"
xychart-beta horizontal
  x-axis ["Job lifecycle", "Invite lifecycle"]
  y-axis "Sites" 0 --> 8
  bar "Writers" [7, 1]
  bar "Re-derived predicates" [8, 0]
```

## From columns to a reducer {#overview-steps}

1. Add the state and event types and `apply()` beside the store; nothing calls them yet.
2. Route every writer through one `transition(id, event)`; the old guards become assertions.
3. Count the rows in forbidden combinations, backfill them, then add the constraint.
4. Replace the re-derived predicates with reads of the stored state.
5. Delete the old guards and the repair code that reconciled them.

## Already explicit {#overview-explicit}

@facts id=overview-explicit-facts
| Invite lifecycle | Transition table, one writer that re-checks the source state, and a CHECK on its timestamps |

## Lower-payoff findings {#overview-lower}

- Invite expiry: `accept` does not check `expires_at`, so an expired pending invite can still be accepted until something sends `expire`.[](source:invites)

## Decide {#overview-decide}

- [ ] Start with the job lifecycle?
- [ ] Accept the backfill: requeued rows lose `finished_at` and `last_error`.
- [ ] Keep the 5-minute lease, now defined in one place?
