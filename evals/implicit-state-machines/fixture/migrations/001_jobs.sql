CREATE TABLE jobs (
  id           bigserial   PRIMARY KEY,
  kind         text        NOT NULL,
  payload      jsonb       NOT NULL,
  status       text        NOT NULL DEFAULT 'queued', -- queued | running | done | failed
  locked_by    text,                                  -- worker id once claimed
  locked_at    timestamptz,
  heartbeat_at timestamptz,
  attempts     integer     NOT NULL DEFAULT 0,
  last_error   text,
  finished_at  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX jobs_claimable ON jobs (created_at)
  WHERE status = 'queued' AND locked_by IS NULL;
