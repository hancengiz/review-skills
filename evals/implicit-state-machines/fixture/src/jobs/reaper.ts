import { sql } from "../db";

export const MAX_ATTEMPTS = 5;

// A running job whose worker stopped heartbeating is stalled: requeue it, or
// fail it once it has used its attempts.
// NOTE: a slow worker can still complete() a job we just requeued, because
// complete() does not check locked_by. The next worker then runs it again.
export async function sweep() {
  return sql`
    UPDATE jobs
       SET status      = CASE WHEN attempts >= ${MAX_ATTEMPTS} THEN 'failed' ELSE 'queued' END,
           last_error  = CASE WHEN attempts >= ${MAX_ATTEMPTS} THEN 'stalled' ELSE last_error END,
           finished_at = CASE WHEN attempts >= ${MAX_ATTEMPTS} THEN now() ELSE NULL END,
           locked_by = NULL, locked_at = NULL
     WHERE status = 'running'
       AND heartbeat_at < now() - interval '5 minutes'
 RETURNING id, status`;
}
