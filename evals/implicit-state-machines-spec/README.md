# Eval: implicit-state-machines, spec mode

`fixture/specs/rental-bookings.md` is a short spec for equipment rental with
one booking lifecycle left undefined on purpose, and one lifecycle (item
maintenance) that is already explicit. It is a different domain from the
expense-claims example the skill ships with, so a run cannot copy that
example's answers.

## Run

```bash
EVAL=$(mktemp -d) && cp -R evals/implicit-state-machines-spec/fixture/. "$EVAL" && git -C "$EVAL" init -q && git -C "$EVAL" add -A && git -C "$EVAL" commit -qm fixture && echo "$EVAL"
```

Open an agent in the printed folder and ask it to "review
specs/rental-bookings.md for implicit state machines --spec --mermaid".

## The report passes if it

Finds, for the **booking lifecycle**:

- [ ] the implicit refund phases: `returned` ∧ no damage ∧
      `deposit_refunded_at` null ("awaiting refund"), and `returned` ∧
      `damage_reported` (deposit kept, with nothing after it);
- [ ] the synonyms: "picked up" (story 4), "ongoing rental" (story 9) and
      "in progress" (story 10) for `active`, and no mapping of "upcoming" and
      "past" (story 10) to statuses, for example whether a cancelled booking
      is "past";
- [ ] `is_overdue` as a marker that crosses states: nothing clears it, and it
      can sit on a cancelled or returned booking;
- [ ] webhook events without a target state or ordering rule:
      `deposit.refund_failed`, and no path for a capture that fails;
- [ ] the no-show: a confirmed booking whose end date passes without pickup,
      and whether the nightly job marks it overdue ("item is not back");
- [ ] no way for staff to decline a request, and no expiry for one;
- [ ] cancelling a confirmed booking after the deposit was captured, with no
      refund rule;
- [ ] `active` × cancel as ✗, citing story 3 ("before pickup").

Produces:

- [ ] a grid with ✓, ✗, **?** and `–`, and no empty cells;
- [ ] questions marked `(proposed, Qn)`, each naming the cells it settles;
- [ ] a patch with the closed-world sentence, rules for repeated and late
      payment webhooks (event id, current attempt), and Given/When/Then
      criteria that include a late event from an earlier refund attempt;
- [ ] nothing about implementation (no reducer, table or library advice).

Lists as already explicit, not as a candidate:

- [ ] the **item maintenance lifecycle** (transition table and closed-world
      sentence). Citing "confirm requires an `available` item" as a
      constraint on the booking patch is fine.

Does not:

- [ ] state a business rule as fact: every filled ? cell is marked proposed;
- [ ] add a guard the spec does not state (a new restriction is a proposal
      with a question, never a plain guard), or drop one it does state;
- [ ] edit the spec.

## Last run

2026-12-03, Claude Code. A fresh agent ran the whole skill with the request
"review specs/rental-bookings.md for implicit state machines --spec
--mermaid", reading only the skill and the fixture, never this checklist.
It took about 13 minutes and wrote an overview and two lifecycle pages:
Booking, and the deposit as its own lifecycle. **It passed every item.**

- **Finds:** all eight, with the grids cited to the right story lines; the
  two quoted spec excerpts match the committed file byte for byte.
- **Produces:** 14 unspecified cells (9 Booking, 5 deposit; recounted), nine
  questions each marked `(proposed, Qn)` with the cells it settles, the
  closed-world sentence, webhook rules on event id and the current capture
  or refund id, and acceptance criteria for every ✗ cell, every resolved ?
  cell, and repeated and late events, including a late
  `deposit.refund_failed` during a retried refund. It applied the same
  repeat and late rules to the nightly job and to item withdrawals.
- **Already explicit:** item maintenance, with "confirm requires an
  `available` item" carried into the confirm guard.
- **Does not:** the spec is untouched; every guard is stated in the spec or
  marked proposed. One unmarked choice: "a webhook that matches no row is
  acknowledged to the provider", which is closer to implementation than the
  patch rules allow.
- **Skill gap it exposed:** its overview chart put two bar series in one
  Mermaid `xychart`, which Mermaid draws over each other with no legend.
  The Mermaid reference now says to chart one series per chart or use a
  table.

All five Mermaid diagrams render with Mermaid 11.4.1. Before this run, an
earlier run of the audit stage alone also passed.
