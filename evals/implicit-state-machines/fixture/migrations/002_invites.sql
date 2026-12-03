CREATE TYPE invite_status AS ENUM ('pending', 'accepted', 'revoked', 'expired');

CREATE TABLE invites (
  id          bigserial     PRIMARY KEY,
  email       text          NOT NULL,
  status      invite_status NOT NULL DEFAULT 'pending',
  accepted_at timestamptz,
  revoked_at  timestamptz,
  expires_at  timestamptz   NOT NULL,
  CONSTRAINT invites_status_data CHECK (
    (status = 'accepted') = (accepted_at IS NOT NULL) AND
    (status = 'revoked')  = (revoked_at  IS NOT NULL)
  )
);
