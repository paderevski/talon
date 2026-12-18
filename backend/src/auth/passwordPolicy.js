import { createEntraClient } from "./entra.js";

// Who may sign in with a Talon password. Once Microsoft (Entra) sign-in is
// set up, only admins: their password is the break-glass way in if Microsoft
// sign-in fails (the sign-in page shows the form at /?password). Everyone
// else signs in with Microsoft, so their accounts have no password to guess.
// Without Microsoft (local development, tests), everyone may.
//
// Enforced on the server: login refuses a non-admin's correct password with
// the same answer as a wrong one (no hint that it was right), change-password
// and the admin's Reset password refuse, and new non-admin users (added or
// imported) get no password. A password stored before stays but is refused;
// promoting a user to admin and resetting gives them one.
//
// Local development with Microsoft set up can keep the demo password logins
// with TALON_PASSWORD_SIGN_IN=all; it is ignored when NODE_ENV=production
// (the web servers), so the live site cannot be opened up by mistake.
let entra = null;

// The decision, given whether Microsoft sign-in is set up.
export function adminOnlyFor({ entraConfigured, env = process.env }) {
  if (env.NODE_ENV !== "production" && String(env.TALON_PASSWORD_SIGN_IN ?? "").trim().toLowerCase() === "all") {
    return false;
  }
  return entraConfigured;
}

export async function passwordsAdminOnly() {
  entra ??= createEntraClient();
  return adminOnlyFor({ entraConfigured: (await entra.status()).configured });
}

export function mayUsePassword(roles, adminOnly) {
  return !adminOnly || (roles ?? []).includes("admin");
}
