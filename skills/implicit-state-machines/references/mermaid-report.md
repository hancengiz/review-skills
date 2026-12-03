# Mermaid report

Use when Archify is unavailable and the user declines to install it, when no
one can answer the install question, or when `--mermaid` is given. Write
Markdown the repository already renders, in a scratch folder outside the
repository (for example `~/review-work/<slug>/`): `README.md` as the overview
and one `<machine>.md` per machine, with the six sections from `SKILL.md`.
Copy the folder to `docs/reviews/<slug>/` only when asked to commit.

The examples below use a background job table: `status` plus `locked_by`,
`heartbeat_at` and `finished_at`. The review-skills repository has a full
report for that lifecycle under `examples/implicit-state-machines/`.

## Before diagram

Name states by their column pattern; mark implicit ones in the label and put
the writer on the transition.

```mermaid
stateDiagram-v2
    direction LR
    [*] --> queued : enqueue
    queued --> claimed : claimNext()
    claimed --> running : start()
    running --> done : complete()
    running --> failed : fail()
    running --> stalled : heartbeats stop
    stalled --> queued : sweep() CASE
    failed --> requeued : retryJob()
    state "queued · locked_by null" as queued
    state "“claimed” · queued ∧ locked_by set" as claimed
    state "“stalled” · running ∧ old heartbeat_at" as stalled
    state "queued ∧ finished_at set" as requeued
    note right of requeued : representable, never named
```

## After diagram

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
    Running --> Queued : leaseExpired
    Failed --> Queued : retry
    Done --> [*]
```

Keep each diagram under ~12 states; split a bigger machine into the main path
and its exits. Put the data each state carries in a table under the diagram
rather than in the state label.

## Overview

Ranked Markdown table (machine, owner, scatter today, representable illegal
state, payoff, risk); scattered writers and re-derived predicates per machine
as a table, or as one `xychart-beta` per series: Mermaid draws a second bar
series over the first, from zero and with no legend, so two series in one
chart read as one bar (Archify's charts do group and label them); the
"from columns to a reducer" steps as a numbered list; already-explicit list;
lower-payoff findings; a task list to decide.

## Code section

Quote the real excerpt with its path and lines in the fence title
(`` ```ts title="src/jobs/worker.ts:16-21" ``) and the proposed code in a
fence titled `(proposed)`. Keep the state union, the event union and `apply()`
complete enough to read; elide remaining rows with a comment. In TypeScript,
switch on `s.kind` and test `e.type` inside each case: a switch on a combined
string such as `` `${s.kind}/${e.type}` `` does not narrow either union, so the
sketch would not type-check.

End with the migration in a `sql` fence titled `(proposed migration)`: the
count of rows in forbidden combinations first, then the backfill, then the
constraint.

## Spec mode

Same files; sections from [spec-review.md](spec-review.md). In the before
diagram, label states with the spec's encoding, transitions with the story
or section, and unspecified transitions with `? <event>`:

```mermaid
stateDiagram-v2
    direction LR
    draft --> submitted : story 1
    submitted --> approved : story 3
    approved --> awaiting_finance : story 4
    approved --> payment_sent : story 5
    payment_sent --> paid : story 6
    payment_sent --> nowhere : ? payment.failed
    state "“awaiting finance” · approved ∧ amount > 1k ∧ no review" as awaiting_finance
    state "“payment sent” · unspecified, no field" as payment_sent
    state "no target state" as nowhere
```

Put the grid under it as a Markdown table with ? cells in bold. The after
diagram uses the patch's state names and event names. The patch goes in a
fence titled `<spec file> (proposed)`.
