import { sql } from "../db";

export type InviteStatus = "pending" | "accepted" | "revoked" | "expired";
export type InviteEvent = "accept" | "revoke" | "expire";

// Every transition an invite can make; anything else throws.
const transitions: Record<InviteStatus, Partial<Record<InviteEvent, InviteStatus>>> = {
  pending: { accept: "accepted", revoke: "revoked", expire: "expired" },
  accepted: {},
  revoked: {},
  expired: {},
};

export function next(from: InviteStatus, event: InviteEvent): InviteStatus {
  const to = transitions[from][event];
  if (!to) throw new Error(`invite: ${event} not allowed from ${from}`);
  return to;
}

// The only writer of invites.status; the WHERE clause re-checks the source state.
export async function transition(id: number, from: InviteStatus, event: InviteEvent) {
  const to = next(from, event);
  const rows = await sql`
    UPDATE invites
       SET status      = ${to},
           accepted_at = CASE WHEN ${to} = 'accepted' THEN now() ELSE accepted_at END,
           revoked_at  = CASE WHEN ${to} = 'revoked'  THEN now() ELSE revoked_at  END
     WHERE id = ${id} AND status = ${from}
 RETURNING id`;
  return rows.length === 1;
}
