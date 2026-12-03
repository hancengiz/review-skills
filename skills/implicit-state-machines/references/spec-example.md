# Worked example: spec mode

Calibration only; do not copy its rules into a real review.

## Input (`specs/expense-claims.md`, v0.3)

```markdown
## Data model
ExpenseClaim
- id, employee_id, amount, currency, receipts[]
- status: "draft" | "submitted" | "approved" | "rejected" | "paid"
- submitted_at?, approved_by?, finance_reviewed_at?, rejection_reason?, paid_at?
- is_flagged: boolean

## Stories
1. As an employee I can create a claim and submit it for approval.
2. As an employee I can edit my claim until it is approved.
3. As a manager I can approve or reject pending claims from my reports.
4. Claims over 1,000 EUR also need finance review before they can be paid.
5. As finance I can pay approved claims; payment is sent via PayCo.
6. PayCo calls our webhook with `payment.succeeded` or `payment.failed`.
7. As an auditor I can flag any claim; flagged claims are investigated.
8. As an employee I can withdraw a claim.
9. A nightly job reminds managers about claims pending for more than 5 days.
```

## Implied states

| Implied state | How the spec encodes it | Tag |
|---|---|---|
| draft, submitted, rejected, paid | `status` | named |
| "awaiting finance" | `approved` ∧ amount > 1,000 ∧ `finance_reviewed_at` null (story 4) | implicit |
| "payment sent" | between story 5 and story 6; no field records it | unspecified |
| "payment failed" | `payment.failed` has no target state (story 6) | unspecified |
| flagged | `is_flagged` combines with any status (story 7) | representable |
| "pending" | stories 3 and 9: submitted, or also awaiting finance? | synonym |

## Grid

✓ defined · ✗ forbidden · **?** unspecified · – not meaningful (judgement)

| State | submit | edit | approve | reject | finance ok | pay | pay ok | pay failed | withdraw | flag |
|---|---|---|---|---|---|---|---|---|---|---|
| draft | ✓ 1 | ✓ 2 | – | – | – | – | – | – | **?** | ✓ 7 |
| submitted | – | **?** | ✓ 3 | ✓ 3 | – | – | – | – | **?** | ✓ 7 |
| "awaiting finance" | – | ✗ 2 | – | **?** | ✓ 4 | ✗ 4 | – | – | **?** | ✓ 7 |
| approved | – | ✗ 2 | – | – | – | ✓ 5 | – | – | **?** | ✓ 7 |
| "payment sent" | – | ✗ 2 | – | – | – | **?** | **?** | **?** | **?** | ✓ 7 |
| rejected | **?** | **?** | – | – | – | – | – | – | – | ✓ 7 |
| paid | – | ✗ 2 | – | – | – | – | – | **?** | **?** | ✓ 7 |

14 cells unspecified. The flag column is ✓ everywhere ("any claim", story 7),
but no story says what a flag blocks. Story 8 puts no limit on withdrawing, so
paid × withdraw is ?, not ✗.

## Questions

- Q1: Is rejection final, or can the employee revise and resubmit? Settles: rejected × submit, edit.
- Q2: Where can a claim be withdrawn from, and where does it go? Settles: the withdraw column.
- Q3: What does a flag block, and who clears it? Settles: flag × every state.
- Q4: After a failed payment, retry or fail? Any retry limit? Settles: "payment sent" × pay failed, paid × pay failed.
- Q5: Can finance reject? Settles: "awaiting finance" × reject.
- Q6: Story 2 "until approved": does it include submitted? Settles: submitted × edit.
- Q7: "Pending" in stories 3 and 9: submitted only, or also awaiting finance?
- Q8: Does PayCo send an event id and a payment id with each webhook? Settles: duplicate and late PayCo events after a retry (Q4).

## Patch (excerpt)

| From | Event | Actor | Guard | To |
|---|---|---|---|---|
| Draft | edit | employee | – | Draft |
| Draft | submit | employee | – | Submitted |
| Submitted | withdraw | employee | – | Draft (proposed, Q2) |
| Submitted | approve | manager | is the employee's manager | FinanceReview if amount > 1,000 EUR, else ReadyToPay |
| Submitted | reject | manager | is the employee's manager | Rejected |
| FinanceReview | financeApprove | finance | – | ReadyToPay |
| FinanceReview | financeReject | finance | – | Rejected (proposed, Q5) |
| ReadyToPay | pay | finance | hold = none (proposed, Q3) | PaymentPending, new PayCo payment |
| PaymentPending | paymentSucceeded | PayCo webhook | – | Paid |
| PaymentPending | paymentFailed | PayCo webhook | – | ReadyToPay, attempt + 1 (proposed, Q4) |

**Closed world:** a (state, event) pair not listed is refused with
`409 illegal_transition` and nothing changes.

**PayCo events:** each `pay` starts a new PayCo payment. A PayCo event is
ignored and logged when its event id was already applied, when its payment id
is not the claim's current payment, or when the claim is not in
PaymentPending (proposed, Q8). Without the payment id, a late
`payment.failed` from the first attempt would fail the retry.

Hold: `none | flagged { by, reason, at }`; auditors flag and clear; a flagged
claim refuses `pay` (proposed, Q3). Data model: drop `is_flagged` and
`finance_reviewed_at`. "Pending" means Submitted or FinanceReview (proposed, Q7).

Acceptance criteria, for example:

- Given a Paid claim, when the employee edits it, then 409 illegal_transition.
- Given a flagged ReadyToPay claim, when finance pays, then 409 and the hold reason is shown.
- Given a PaymentPending claim, when `payment.succeeded` arrives twice, then it is Paid once and the second event is logged.
- Given a claim whose first payment failed and whose second payment is pending, when the first payment's `payment.failed` arrives late, then it is ignored and logged and the claim stays PaymentPending.
