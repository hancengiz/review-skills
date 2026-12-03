import { sql } from "../db";

// Take the oldest waiting job. A claimed job stays 'queued' until start();
// locked_by is what marks it as taken.
export async function claimNext(workerId: string) {
  const rows = await sql`
    UPDATE jobs
       SET locked_by = ${workerId}, locked_at = now()
     WHERE id = (
       SELECT id FROM jobs
        WHERE status = 'queued' AND locked_by IS NULL
        ORDER BY created_at
        LIMIT 1
          FOR UPDATE SKIP LOCKED)
 RETURNING *`;
  return rows[0] ?? null;
}
