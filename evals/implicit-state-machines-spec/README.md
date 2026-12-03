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

2026-12-03, Claude Code, one subagent with the spec-review brief unchanged.
This covered the audit stage only; the patch stage (questions marked
proposed, closed-world sentence, criteria) was not run.

- **Passed** every "Finds" item, the grid rules, and the item maintenance
  lifecycle listed as explicit. It marked `active` × cancel as an implied ✗
  from "before pickup".
- Beyond the list, it found an item possession state the spec implies but
  never stores, repair or retire while an item is out with a customer,
  `status` and the timestamps as two sources of truth, and "mark it returned"
  reading as the item rather than the booking.
- It returned 25 questions; grouping them into a few is the main agent's
  step 6.
