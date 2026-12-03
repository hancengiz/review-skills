import { sql, type Row } from "../db";

const STALL_MS = 5 * 60_000;

export type JobPhase = "queued" | "claimed" | "running" | "stalled" | "done" | "failed";

// The phase the admin UI shows.
export function phaseOf(job: Row): JobPhase {
  if (job.status === "queued") return job.locked_by ? "claimed" : "queued";
  if (job.status === "running") {
    const beat = new Date(job.heartbeat_at as string).getTime();
    return Date.now() - beat > STALL_MS ? "stalled" : "running";
  }
  return job.status === "failed" ? "failed" : "done";
}

// Retry button on a failed job.
export async function retryJob(jobId: number) {
  await sql`
    UPDATE jobs SET status = 'queued'
     WHERE id = ${jobId} AND status = 'failed'`;
}
