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
| draft | ✓ 1 | ✓ 2 | – | – | – | – | – | – | **?** | **?** |
| submitted | – | **?** | ✓ 3 | ✓ 3 | – | – | – | – | **?** | ✓ 7 |
| "awaiting finance" | – | ✗ 2 | – | **?** | ✓ 4 | ✗ 4 | – | – | **?** | ✓ 7 |
| approved | – | ✗ 2 | – | – | – | ✓ 5 | – | – | **?** | ✓ 7 |
| "payment sent" | – | ✗ 2 | – | – | – | **?** | **?** | **?** | **?** | ✓ 7 |
| rejected | **?** | **?** | – | – | – | – | – | – | – | ✓ 7 |
| paid | – | ✗ 2 | – | – | – | – | – | **?** | ✗ | ✓ 7 |

17 cells unspecified. The flag column is ✓ everywhere, but no story says what
a flag blocks.

## Questions

- Q1: Is rejection final, or can the employee revise and resubmit? Settles: rejected × submit, edit.
- Q2: Where can a claim be withdrawn from, and where does it go? Settles: the withdraw column.
- Q3: What does a flag block, and who clears it? Settles: flag × every state.
- Q4: After a failed payment, retry or fail? Any retry limit? Settles: "payment sent" × pay failed, paid × pay failed.
- Q5: Can finance reject? Settles: "awaiting finance" × reject.
- Q6: Story 2 "until approved": does it include submitted? Settles: submitted × edit.
- Q7: "Pending" in stories 3 and 9: submitted only, or also awaiting finance?

## Patch (excerpt)

| From | Event | Actor | Guard | To |
|---|---|---|---|---|
| Draft | edit | employee | – | Draft |
| Draft | submit | employee | ≥ 1 receipt | Submitted |
| Submitted | withdraw | employee | – | Draft (proposed, Q2) |
| Submitted | approve | manager | is the employee's manager | FinanceReview if amount > 1,000 EUR, else ReadyToPay |
| Submitted | reject | manager | reason required | Rejected |
| FinanceReview | financeApprove | finance | – | ReadyToPay |
| FinanceReview | financeReject | finance | reason required | Rejected (proposed, Q5) |
| ReadyToPay | pay | finance | hold = none | PaymentPending |
| PaymentPending | paymentSucceeded | PayCo webhook | – | Paid |
| PaymentPending | paymentFailed | PayCo webhook | – | ReadyToPay, attempt + 1 (proposed, Q4) |

**Closed world:** a (state, event) pair not listed is refused with
`409 illegal_transition` and nothing changes. A PayCo event for a claim not in
PaymentPending is ignored and logged.

Hold: `none | flagged { by, reason, at }`; auditors flag and clear; a flagged
claim refuses `pay` (proposed, Q3). Data model: drop `is_flagged` and
`finance_reviewed_at`. "Pending" means Submitted or FinanceReview (proposed, Q7).

Acceptance criteria, for example:

- Given a Paid claim, when the employee edits it, then 409 illegal_transition.
- Given a flagged ReadyToPay claim, when finance pays, then 409 and the hold reason is shown.
- Given a PaymentPending claim, when `payment.succeeded` arrives twice, then it is Paid once and the second event is logged.
