import { assert, createCookieJar, login, startBackendForTests, withTestDb } from "../lib/harness.mjs";
import { adminOnlyFor } from "../../src/auth/passwordPolicy.js";

export const name = "Talon passwords are for admins only once Microsoft sign-in is set up (login, me, change, reset, add, import)";

const json = { "Content-Type": "application/json" };
// Microsoft sign-in counts as set up once its settings are there; these tests
// never reach Microsoft.
const entraEnv = {
  ENTRA_TENANT_ID: "11111111-2222-3333-4444-555555555555",
  ENTRA_CLIENT_ID: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
  ENTRA_CLIENT_SECRET: "not-used",
};
const prefix = "pwpolicy_";

const post = (jar, url, body) => jar.fetch(url, { method: "POST", headers: json, body: JSON.stringify(body ?? {}) });
const me = async (jar, baseUrl) => (await (await jar.fetch(`${baseUrl}/api/auth/me`)).json()).user;

async function cleanUp() {
  await withTestDb(async (pool) => {
    await pool.query("DELETE FROM users WHERE username LIKE $1", [`${prefix}%`]);
    await pool.query("DELETE FROM login_throttle WHERE username_key IN ('jane_smith', 'teacher_ada') OR username_key LIKE $1", [`${prefix}%`]);
  });
}

export async function run({ baseUrl: offUrl }) {
  // Without Microsoft (the shared test server) everyone keeps a password.
  const offAdmin = createCookieJar();
  await login(offAdmin, offUrl, "admin", "admin123");
  const offList = await (await offAdmin.fetch(`${offUrl}/api/admin/users`)).json();
  assert(offList.passwordsAdminOnly === false, "no Microsoft: passwords for everyone");
  assert(offList.users.every((user) => user.passwordSignIn === true), "no Microsoft: every user may use a password");

  // The local-development switch keeps passwords for everyone, but never in
  // production.
  const dev = { NODE_ENV: "development" };
  assert(adminOnlyFor({ entraConfigured: true, env: dev }) === true, "Microsoft set up: admins only");
  assert(adminOnlyFor({ entraConfigured: false, env: dev }) === false, "no Microsoft: everyone");
  assert(adminOnlyFor({ entraConfigured: true, env: { ...dev, TALON_PASSWORD_SIGN_IN: "all" } }) === false, "dev switch: everyone");
  assert(
    adminOnlyFor({ entraConfigured: true, env: { NODE_ENV: "production", TALON_PASSWORD_SIGN_IN: "all" } }) === true,
    "dev switch ignored in production",
  );

  const server = await startBackendForTests({ reset: false, env: entraEnv });
  const { baseUrl } = server;
  try {
    await cleanUp();

    // Admins still sign in with a password (break-glass) and may change it.
    const admin = createCookieJar();
    assert((await login(admin, baseUrl, "admin", "admin123")).ok, "admin signs in with a password");
    assert((await me(admin, baseUrl))?.localSignIn === true, "admin keeps Change password");

    // A student's and a teacher's right password is refused exactly like a
    // wrong one, and still counts as an attempt.
    const wrong = await login(createCookieJar(), baseUrl, "jane_smith", "not-her-password");
    const wrongBody = await wrong.json();
    for (const [username, password] of [["jane_smith", "talon123"], ["teacher_ada", "teach123"]]) {
      const refused = await login(createCookieJar(), baseUrl, username, password);
      assert(refused.status === wrong.status && refused.status === 401, `${username}: expected 401, got ${refused.status}`);
      assert(JSON.stringify(await refused.json()) === JSON.stringify(wrongBody), `${username}: same answer as a wrong password`);
    }
    const counted = await withTestDb(async (pool) =>
      (await pool.query("SELECT attempts FROM login_throttle WHERE scope = 'login_ip' AND username_key = 'teacher_ada'")).rows[0]);
    assert(counted?.attempts === 1, `a refused right password still counts: ${JSON.stringify(counted)}`);

    // The admin list says who may use a password.
    const list = await (await admin.fetch(`${baseUrl}/api/admin/users`)).json();
    const byName = new Map(list.users.map((user) => [user.username, user]));
    assert(list.passwordsAdminOnly === true, "Microsoft set up: passwords for admins only");
    assert(byName.get("admin").passwordSignIn === true, "admin passwordSignIn");
    assert(byName.get("jane_smith").passwordSignIn === false, "student passwordSignIn false");
    assert(byName.get("teacher_ada").passwordSignIn === false, "teacher passwordSignIn false");

    // A new student gets no password at all; a new admin gets one that works.
    const student = await (await post(admin, `${baseUrl}/api/admin/users`, { username: `${prefix}student`, roles: ["student"] })).json();
    assert(student.id && student.password === null, `new student: no password, got ${JSON.stringify(student)}`);
    const identities = await withTestDb(async (pool) =>
      (await pool.query("SELECT provider FROM user_identities WHERE user_id = $1", [student.id])).rows);
    assert(identities.length === 0, `new student: no password stored, got ${JSON.stringify(identities)}`);
    const newAdmin = await (await post(admin, `${baseUrl}/api/admin/users`, { username: `${prefix}admin`, roles: ["admin"] })).json();
    assert(typeof newAdmin.password === "string" && newAdmin.password.length >= 8, "new admin gets a password");
    const newAdminJar = createCookieJar();
    assert((await login(newAdminJar, baseUrl, `${prefix}admin`, newAdmin.password)).ok, "new admin signs in with it");

    // Reset password: refused for a student, works for an admin.
    const studentReset = await post(admin, `${baseUrl}/api/admin/users/${student.id}/reset-password`);
    assert(studentReset.status === 400, `reset for a student: expected 400, got ${studentReset.status}`);
    const adminReset = await post(admin, `${baseUrl}/api/admin/users/${newAdmin.id}/reset-password`);
    assert(adminReset.ok && typeof (await adminReset.json()).password === "string", "reset for an admin works");

    // Demoted: their old password stops working, and Change password goes.
    const demotedJar = createCookieJar();
    const demoted = await (await post(admin, `${baseUrl}/api/admin/users`, { username: `${prefix}demoted`, roles: ["admin"] })).json();
    assert((await login(demotedJar, baseUrl, `${prefix}demoted`, demoted.password)).ok, "signs in while admin");
    const patched = await admin.fetch(`${baseUrl}/api/admin/users/${demoted.id}`, {
      method: "PATCH",
      headers: json,
      body: JSON.stringify({ roles: ["teacher"] }),
    });
    assert(patched.ok, `demote: ${patched.status}`);
    if ((await demotedJar.fetch(`${baseUrl}/api/auth/me`)).ok) {
      // Still signed in (role changes keep sessions): no Change password.
      assert((await me(demotedJar, baseUrl))?.localSignIn === false, "demoted: no Change password");
      const change = await post(demotedJar, `${baseUrl}/api/auth/password`, { currentPassword: demoted.password, newPassword: "a-new-password-1" });
      assert(change.status === 403, `demoted: change password expected 403, got ${change.status}`);
    }
    assert((await login(createCookieJar(), baseUrl, `${prefix}demoted`, demoted.password)).status === 401, "demoted: old password refused");

    // Roster import: passwords only for admins; created counts everyone.
    const imported = await post(admin, `${baseUrl}/api/admin/import`, {
      csv: `username,role\n${prefix}imp_student,student\n${prefix}imp_teacher,teacher\n${prefix}imp_admin,admin\n`,
      dryRun: false,
    });
    const importBody = await imported.json();
    assert(imported.ok, `import: ${imported.status} ${JSON.stringify(importBody)}`);
    assert(importBody.created === 3, `import created: ${importBody.created}`);
    assert(
      importBody.credentials.length === 1 && importBody.credentials[0].username === `${prefix}imp_admin`,
      `import passwords only for the admin: ${JSON.stringify(importBody.credentials.map((c) => c.username))}`,
    );
  } finally {
    await cleanUp();
    await server.stop();
  }
}
