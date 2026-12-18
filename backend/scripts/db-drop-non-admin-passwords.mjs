// Deletes the stored Talon passwords of everyone who is not an admin. Since
// #79 (auth/passwordPolicy.js) the server refuses them anyway once Microsoft
// sign-in is set up; deleting them leaves nothing to guess or leak.
//   npm run db:drop-non-admin-passwords --workspace backend            (dry run: lists who)
//   npm run db:drop-non-admin-passwords --workspace backend -- --yes   (deletes)
// Against RDS, from a laptop:
//   infra/scripts/db-run.sh -- npm run db:drop-non-admin-passwords --workspace backend -- --yes
//
// Only rows in user_identities with provider 'local' for users without the
// admin role. Users, roles, Microsoft links, sessions, jobs and budgets stay.
// Each user listed says whether they are linked to Microsoft: one who is not
// (a teacher an admin has not linked yet) has no way in until they are
// (scripts/db-link-entra.mjs); students link themselves at first Microsoft
// sign-in. An admin who is promoted later gets a password with Reset
// password. Do not run it on a local database whose demo logins you use
// (TALON_PASSWORD_SIGN_IN=all): it removes the demo students' passwords too
// (db:seed:demo puts them back).
import { parseArgs } from "node:util";
import { closePool, describeDatabase, getPool, useMigrationRole, withTransaction } from "../src/db/pool.js";

const { values } = parseArgs({ options: { yes: { type: "boolean", default: false } } });
useMigrationRole();

const affected = `
  FROM user_identities i
  JOIN users u ON u.id = i.user_id
  WHERE i.provider = 'local'
    AND NOT EXISTS (SELECT 1 FROM user_roles r WHERE r.user_id = u.id AND r.role::text = 'admin')`;

try {
  getPool();
  const result = await withTransaction(async (client) => {
    const rows = (
      await client.query(
        `SELECT u.username, u.status,
                ARRAY(SELECT r.role::text FROM user_roles r WHERE r.user_id = u.id ORDER BY r.role) AS roles,
                EXISTS (SELECT 1 FROM user_identities e WHERE e.user_id = u.id AND e.provider = 'entra') AS microsoft
         ${affected}
         ORDER BY lower(u.username)
         FOR UPDATE OF i`,
      )
    ).rows;
    let deleted = 0;
    if (values.yes && rows.length > 0) {
      deleted = (await client.query(`DELETE FROM user_identities WHERE provider = 'local' AND user_id IN (SELECT i.user_id ${affected})`)).rowCount;
      if (deleted !== rows.length) {
        throw new Error(`expected to delete ${rows.length} password(s), would delete ${deleted}; nothing changed`);
      }
    }
    return { rows, deleted };
  });

  for (const row of result.rows) {
    console.log(
      `  ${row.username} (${row.roles.join(", ") || "no role"}; ${row.status}; ${row.microsoft ? "linked to Microsoft" : "NOT linked to Microsoft"})`,
    );
  }
  const unlinked = result.rows.filter((row) => !row.microsoft);
  const staffUnlinked = unlinked.filter((row) => row.roles.some((role) => role !== "student"));
  console.log(
    `${result.rows.length} non-admin password(s) in ${describeDatabase()}; ${unlinked.length} of those users not linked to Microsoft` +
      (staffUnlinked.length ? ` (staff: ${staffUnlinked.map((row) => row.username).join(", ")}; link them with db:link-entra)` : ""),
  );
  console.log(values.yes ? `Deleted ${result.deleted}.` : "Dry run: nothing deleted. Run again with --yes to delete them.");
} catch (error) {
  console.error(error?.message || String(error));
  process.exitCode = 1;
} finally {
  await closePool();
}
