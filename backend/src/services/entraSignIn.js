import { withTransaction } from "../db/pool.js";
import { ManagementError, setRoles } from "./management.js";

// Matches a verified Microsoft sign-in (auth/entra.js) to a Talon user, in
// one transaction:
//   1. The Microsoft account (its object id, oid) is already linked: that
//      user. Email changes on the Microsoft side do not matter any more.
//   2. Otherwise, by verified email (auth/entra.js trusts only an address
//      Microsoft marks verified): the one user whose email, or username, is
//      that address gets the Microsoft account linked (first sign-in of a
//      student an admin created or imported). Only plain students are
//      linked this way: a user with any other role (teacher, admin) or no
//      role is refused with link-by-admin: the request is kept in
//      entra_link_requests (Microsoft id, verified email, name) and an admin
//      links it under Not in a class (linkEntraRequest), or with
//      scripts/db-link-entra.mjs. A user already linked to a Microsoft
//      account is not re-linked (an address can move to another person;
//      the database also allows one Microsoft account per user); two users
//      matching is refused.
//   3. Otherwise a new student account (unless policy.autoCreate is off).
//      IT's user assignment on the app registration decides who gets here.
// Email linking and new accounts are limited to policy.emailDomains when set.
// Returns { userId, outcome: signed-in | linked | created }; throws
// EntraSignInError with a code the login page explains.

export class EntraSignInError extends Error {
  constructor(code, message) {
    super(message || code);
    this.name = "EntraSignInError";
    this.code = code;
  }
}

const domainOf = (email) => email.slice(email.lastIndexOf("@") + 1);

export async function signInWithEntra({ oid, email, name }, policy = {}, { pool } = {}) {
  const result = await matchEntraSignIn({ oid, email, name }, policy, { pool });
  if (result.waitingFor) {
    // Committed with the request; the person is told an admin must link it.
    throw new EntraSignInError(
      "link-by-admin",
      `the matching Talon user has roles [${result.roles.join(", ")}]; only students are linked automatically`,
    );
  }
  return result;
}

async function matchEntraSignIn({ oid, email, name }, policy, { pool }) {
  const { autoCreate = true, emailDomains = [] } = policy;
  if (!oid) {
    throw new EntraSignInError("failed", "no Microsoft object id");
  }

  try {
    return await withTransaction(async (client) => {
      const linked = await client.query(
        `SELECT i.id, i.user_id, u.status
         FROM user_identities i JOIN users u ON u.id = i.user_id
         WHERE i.provider = 'entra' AND i.subject = $1
         FOR UPDATE OF i`,
        [oid],
      );
      if (linked.rows.length) {
        const { id, user_id: userId, status } = linked.rows[0];
        if (status !== "active") {
          throw new EntraSignInError("disabled", "the linked Talon account is disabled");
        }
        await client.query("UPDATE user_identities SET last_used_at = now() WHERE id = $1", [id]);
        await client.query("UPDATE users SET last_login_at = now() WHERE id = $1", [userId]);
        return { userId, outcome: "signed-in" };
      }

      if (!email) {
        throw new EntraSignInError("no-email", "Microsoft sent no verified email address");
      }
      if (emailDomains.length && !emailDomains.includes(domainOf(email))) {
        throw new EntraSignInError("domain", `email domain ${domainOf(email)} is not allowed`);
      }

      const matches = await client.query(
        `SELECT u.id, u.status, u.email,
                EXISTS (SELECT 1 FROM user_identities e WHERE e.user_id = u.id AND e.provider = 'entra') AS has_entra,
                ARRAY(SELECT r.role::text FROM user_roles r WHERE r.user_id = u.id ORDER BY r.role) AS roles
         FROM users u
         WHERE lower(u.email) = $1 OR lower(u.username) = $1
         ORDER BY u.id
         FOR UPDATE OF u`,
        [email],
      );
      if (matches.rows.length > 1) {
        throw new EntraSignInError("ambiguous", `${matches.rows.length} Talon users match ${email}`);
      }

      let userId;
      let outcome;
      if (matches.rows.length === 1) {
        const match = matches.rows[0];
        if (match.has_entra) {
          throw new EntraSignInError("already-linked", "the matching Talon user is linked to another Microsoft account");
        }
        if (match.status !== "active") {
          throw new EntraSignInError("disabled", "the matching Talon account is disabled");
        }
        if (!(match.roles.length === 1 && match.roles[0] === "student")) {
          // Not linked: kept for an admin to confirm (Not in a class).
          await client.query(
            `INSERT INTO entra_link_requests (oid, user_id, email, name)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT (oid) DO UPDATE SET user_id = EXCLUDED.user_id, email = EXCLUDED.email,
               name = EXCLUDED.name, attempts = entra_link_requests.attempts + 1, last_seen_at = now()`,
            [oid, match.id, email, name || null],
          );
          return { waitingFor: match.id, roles: match.roles };
        }
        userId = match.id;
        outcome = "linked";
        // Matched by username only: record the address it was matched on.
        if (!match.email) {
          await client.query("UPDATE users SET email = $2 WHERE id = $1", [userId, email]);
        }
      } else {
        if (!autoCreate) {
          throw new EntraSignInError("no-account", `no Talon user for ${email}`);
        }
        const inserted = await client.query(
          "INSERT INTO users (username, email, display_name) VALUES ($1, $1, $2) RETURNING id",
          [email, name || email],
        );
        userId = inserted.rows[0].id;
        await setRoles(client, userId, ["student"], null);
        outcome = "created";
      }

      await client.query(
        `INSERT INTO user_identities (user_id, provider, subject, last_used_at)
         VALUES ($1, 'entra', $2, now())`,
        [userId, oid],
      );
      await client.query("UPDATE users SET last_login_at = now() WHERE id = $1", [userId]);
      return { userId, outcome };
    }, pool ? { pool } : undefined);
  } catch (error) {
    // Two first sign-ins at once (same person, two tabs; or two Microsoft
    // accounts with one address): the loser hits a unique index. Trying
    // again finds what the winner made (or refuses with already-linked).
    if (error?.code === "23505") {
      throw new EntraSignInError("retry", "a concurrent sign-in created this account; sign in again");
    }
    throw error;
  }
}

// ---- Admin: Microsoft sign-ins waiting to be linked -----------------------

// Requests whose account is still unlinked and whose Microsoft account is not
// linked elsewhere (the script may have linked either meanwhile), newest first.
export async function listEntraLinkRequests({ pool } = {}) {
  const run = async (client) => (await client.query(
    `SELECT q.oid, q.email, q.name, q.attempts, q.first_seen_at, q.last_seen_at,
            u.id AS user_id, u.username, u.display_name, u.status,
            ARRAY(SELECT r.role::text FROM user_roles r WHERE r.user_id = u.id ORDER BY r.role) AS roles
     FROM entra_link_requests q JOIN users u ON u.id = q.user_id
     WHERE NOT EXISTS (SELECT 1 FROM user_identities i WHERE i.provider = 'entra' AND (i.user_id = q.user_id OR i.subject = q.oid))
     ORDER BY q.last_seen_at DESC`,
  )).rows;
  const rows = pool ? await run(pool) : await withTransaction(run);
  return rows.map((row) => ({
    oid: row.oid,
    email: row.email,
    name: row.name,
    attempts: row.attempts,
    firstSeenAt: row.first_seen_at,
    lastSeenAt: row.last_seen_at,
    user: { id: row.user_id, username: row.username, fullName: row.display_name, status: row.status, roles: row.roles },
  }));
}

// Links the request's Microsoft account to the Talon account it matched, then
// drops every request for that account. Returns { username, oid }.
export async function linkEntraRequest(oid) {
  return withTransaction(async (client) => {
    const found = await client.query(
      `SELECT q.user_id, u.username FROM entra_link_requests q JOIN users u ON u.id = q.user_id
       WHERE q.oid = $1 FOR UPDATE OF q, u`,
      [oid],
    );
    if (!found.rows.length) {
      throw new ManagementError("No such sign-in request (already linked or dismissed?)", 404);
    }
    const { user_id: userId, username } = found.rows[0];
    const existing = await client.query(
      "SELECT u.username, i.user_id FROM user_identities i JOIN users u ON u.id = i.user_id WHERE i.provider = 'entra' AND (i.user_id = $1 OR i.subject = $2)",
      [userId, oid],
    );
    if (existing.rows.length) {
      throw new ManagementError(
        existing.rows[0].user_id === userId
          ? `${username} is already linked to a Microsoft account`
          : `That Microsoft account is already linked to ${existing.rows[0].username}`,
        409,
      );
    }
    await client.query("INSERT INTO user_identities (user_id, provider, subject) VALUES ($1, 'entra', $2)", [userId, oid]);
    await client.query("DELETE FROM entra_link_requests WHERE user_id = $1 OR oid = $2", [userId, oid]);
    return { username, oid };
  });
}

// Dismisses a request (not this person, or not wanted). Returns whether it existed.
export async function dismissEntraLinkRequest(oid) {
  const { rowCount } = await withTransaction((client) => client.query("DELETE FROM entra_link_requests WHERE oid = $1", [oid]));
  return rowCount > 0;
}
