import { sql } from "../db";

export async function start(jobId: number, workerId: string) {
  await sql`
    UPDATE jobs
       SET status = 'running', heartbeat_at = now(), attempts = attempts + 1
     WHERE id = ${jobId} AND status = 'queued' AND locked_by = ${workerId}`;
}

export async function heartbeat(jobId: number, workerId: string) {
  await sql`
    UPDATE jobs SET heartbeat_at = now()
     WHERE id = ${jobId} AND status = 'running' AND locked_by = ${workerId}`;
}

export async function complete(jobId: number) {
  await sql`
    UPDATE jobs
       SET status = 'done', finished_at = now(), locked_by = NULL, locked_at = NULL
     WHERE id = ${jobId}`;
}

export async function fail(jobId: number, workerId: string, error: string) {
  await sql`
    UPDATE jobs
       SET status = 'failed', last_error = ${error}, finished_at = now(),
           locked_by = NULL, locked_at = NULL
     WHERE id = ${jobId} AND locked_by = ${workerId}`;
}
