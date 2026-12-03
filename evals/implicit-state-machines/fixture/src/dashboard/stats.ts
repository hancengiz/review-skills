import { sql } from "../db";

export async function queueStats() {
  const [row] = await sql`
    SELECT
      count(*) FILTER (WHERE status = 'queued' AND locked_by IS NULL)     AS waiting,
      count(*) FILTER (WHERE status = 'queued' AND locked_by IS NOT NULL) AS claimed,
      count(*) FILTER (WHERE status = 'running'
                         AND heartbeat_at < now() - interval '5 minutes') AS stalled,
      count(*) FILTER (WHERE finished_at > now() - interval '1 day')      AS finished_today
    FROM jobs`;
  return row;
}
