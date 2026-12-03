# Equipment rental: bookings (v0.2)

## Data model

Booking
- id, customer_id, item_id, start_date, end_date, deposit_cents
- status: "requested" | "confirmed" | "active" | "returned" | "cancelled"
- confirmed_at?, picked_up_at?, returned_at?, deposit_refunded_at?
- damage_reported: boolean
- is_overdue: boolean

Item
- id, name, condition_notes
- maintenance: "available" | "in_repair" | "retired"

## Item maintenance lifecycle

| From | Event | Actor | To |
|---|---|---|---|
| available | send_to_repair | staff | in_repair |
| in_repair | repaired | staff | available |
| available | retire | manager | retired |
| in_repair | retire | manager | retired |

Any other (state, event) pair is refused with `409 illegal_transition` and
nothing changes. A booking can only be confirmed for an `available` item.

## Stories

1. As a customer I can request a booking for an item and a date range.
2. As staff I can confirm a request when the item is free for those dates.
   The deposit is captured when the booking is confirmed.
3. As a customer I can cancel my booking before pickup.
4. As staff I mark a booking as picked up when the customer collects the item.
5. When the item comes back, staff mark it returned and record any damage.
6. The deposit is refunded after return unless damage was reported.
7. The payment provider calls our webhook with `deposit.captured`,
   `deposit.refunded` or `deposit.refund_failed`.
8. A nightly job sets `is_overdue` on bookings whose end date has passed and
   whose item is not back.
9. As a customer I can extend an ongoing rental if the item is free.
10. Customers see their bookings grouped as "upcoming", "in progress" and
    "past" in the app.
