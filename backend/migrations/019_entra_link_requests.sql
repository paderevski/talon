-- A Microsoft sign-in that matched a staff account (teacher, admin, or no
-- role) by verified email. Such accounts are never linked automatically
-- (services/entraSignIn.js): the person sees a waiting message and the
-- request waits here until an admin links it (Not in a class) or dismisses
-- it. One row per Microsoft account (oid); signing in again updates it.
CREATE TABLE entra_link_requests (
  oid            text PRIMARY KEY,
  user_id        uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  email          text NOT NULL,   -- the verified address Microsoft sent
  name           text,            -- Microsoft's display name
  attempts       integer NOT NULL DEFAULT 1,
  first_seen_at  timestamptz NOT NULL DEFAULT now(),
  last_seen_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX entra_link_requests_user_idx ON entra_link_requests (user_id);
