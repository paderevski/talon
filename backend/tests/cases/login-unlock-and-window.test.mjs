import { assert, createCookieJar, login, withTestDb } from "../lib/harness.mjs";

export const name = "login throttling: admin unlock, old failures expire, a success resets the count, the user list shows lockouts";

const json = { "Content-Type": "application/json" };

async function attempt(baseUrl, username, password) {
  return fetch(`${baseUrl}/api/auth/login`, { method: "POST", headers: json, body: JSON.stringify({ username, password }) });
}

async function fail(baseUrl, username, times) {
  for (let i = 0; i < times; i += 1) {
    const response = await attempt(baseUrl, username, "wrong-password");
    assert(response.status === 401, `failure ${i + 1}: expected 401, got ${response.status}`);
  }
}

const row = (username) =>
  withTestDb(async (pool) => (await pool.query("SELECT attempts FROM login_throttle WHERE scope = 'login_ip' AND username_key = $1", [username])).rows[0]);

// The admin user list's lockedUntil for one user (null when not locked out).
async function lockedUntil(admin, baseUrl, id) {
  const body = await (await admin.fetch(`${baseUrl}/api/admin/users`)).json();
  const user = body.users.find((candidate) => candidate.id === id);
  assert(user && "lockedUntil" in user, "user list has lockedUntil");
  return user.lockedUntil;
}

export async function run({ baseUrl }) {
  const admin = createCookieJar();
  await login(admin, baseUrl, "admin", "admin123");
  const created = await (await admin.fetch(`${baseUrl}/api/admin/users`, {
    method: "POST",
    headers: json,
    body: JSON.stringify({ username: "throttle_user", roles: ["student"] }),
  })).json();
  const { id, password } = created;
  assert(id && password, "create user");

  try {
    // Locked, then unlocked by an admin: the right password works at once.
    // The user list says so: not locked at 4 failures, locked at 5 (the next
    // attempt is refused) until about the end of the window, clear after.
    await fail(baseUrl, "throttle_user", 4);
    assert((await lockedUntil(admin, baseUrl, id)) === null, "4 failures: not locked in the user list");
    await fail(baseUrl, "throttle_user", 1);
    const until = Date.parse(await lockedUntil(admin, baseUrl, id));
    const minutesLeft = (until - Date.now()) / 60000;
    assert(minutesLeft > 13 && minutesLeft <= 15.1, `5 failures: locked about 15 minutes, got ${minutesLeft}`);
    assert((await attempt(baseUrl, "throttle_user", password)).status === 429, "locked after 5 failures");
    const unlock = await admin.fetch(`${baseUrl}/api/admin/users/${id}/unlock`, { method: "POST" });
    assert(unlock.ok, `unlock ${unlock.status}`);
    assert((await lockedUntil(admin, baseUrl, id)) === null, "unlock clears lockedUntil");
    assert((await attempt(baseUrl, "throttle_user", password)).ok, "signs in after unlock");
    const unknown = await admin.fetch(`${baseUrl}/api/admin/users/00000000-0000-4000-8000-000000000000/unlock`, { method: "POST" });
    assert(unknown.status === 404, `unlock unknown user: expected 404, got ${unknown.status}`);
    const student = createCookieJar();
    await login(student, baseUrl, "throttle_user", password);
    assert((await student.fetch(`${baseUrl}/api/admin/users/${id}/unlock`, { method: "POST" })).status === 403, "students cannot unlock");

    // Failures older than the window start the count again, and an expired
    // lockout no longer shows.
    await fail(baseUrl, "throttle_user", 5);
    assert((await lockedUntil(admin, baseUrl, id)) !== null, "locked again");
    await withTestDb((pool) => pool.query("UPDATE login_throttle SET window_started_at = now() - interval '20 minutes' WHERE username_key = 'throttle_user'"));
    assert((await lockedUntil(admin, baseUrl, id)) === null, "an expired lockout is not shown");
    await fail(baseUrl, "throttle_user", 1);
    const restarted = await row("throttle_user");
    assert(restarted.attempts === 1, `count after the window: ${JSON.stringify(restarted)}`);

    // A success clears the count: 4 + success + 4 failures is not a lock.
    await fail(baseUrl, "throttle_user", 3);
    assert((await attempt(baseUrl, "throttle_user", password)).ok, "success before the limit");
    assert((await row("throttle_user")) === undefined, "a success clears the counter");
    await fail(baseUrl, "throttle_user", 4);
    assert((await attempt(baseUrl, "throttle_user", password)).ok, "still signs in after 4 new failures");
  } finally {
    await withTestDb((pool) => pool.query("DELETE FROM login_throttle WHERE username_key = 'throttle_user'"));
  }
}
