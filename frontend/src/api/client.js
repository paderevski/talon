import { splitRepoPath } from "../utils/repo.js";

const headers = {
  "Content-Type": "application/json",
};

// Identity comes from the httpOnly session cookie (sent automatically on
// same-origin requests). The client no longer tells the server who it is.
let onUnauthorized = () => {};

export function setUnauthorizedHandler(handler) {
  onUnauthorized = typeof handler === "function" ? handler : () => {};
}

async function apiFetch(path, options) {
  const response = await fetch(path, { credentials: "same-origin", ...options });
  if (response.status === 401 && !String(path).startsWith("/api/auth/")) {
    onUnauthorized();
  }
  return response;
}

async function getJson(path) {
  const response = await apiFetch(path);
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new Error(payload?.message || `Request failed: ${response.status}`);
  }
  return response.json();
}

function getRequestHeaders(includeJsonContentType = false) {
  return includeJsonContentType ? { ...headers } : {};
}

// { defaultBranch, branches } for a repository (owner/repo).
export function fetchRepoBranches(repoPath) {
  const parsed = splitRepoPath(repoPath);
  if (!parsed) {
    return Promise.reject(new Error("Invalid repository"));
  }
  return getJson(`/api/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}/branches`);
}

export function fetchRepoTree(
  repoPath = "jane_smith/bert-nlp",
  branch = "main",
  options = {},
) {
  const force = options.force === true;
  const currentPath = String(options.path ?? "").trim();
  const parsedRepo = splitRepoPath(repoPath);
  if (!parsedRepo) {
    return Promise.resolve({
      repository: repoPath,
      branch,
      currentPath,
      lastCommit: "unknown",
      items: [],
    });
  }

  const query = new URLSearchParams({
    branch: branch || "main",
  });

  if (force) {
    query.set("force", "1");
  }

  if (currentPath) {
    query.set("path", currentPath);
  }

  return getJson(
    `/api/repos/${parsedRepo.owner}/${parsedRepo.repo}/tree?${query.toString()}`,
  );
}

// `owner` (a username) narrows the list to one person within what the
// signed-in user may already see; a teacher uses it to look at one student.
export function fetchJobs(filter = "all", { owner = "" } = {}) {
  const query = new URLSearchParams({
    status: String(filter || "all"),
  });

  if (owner) {
    query.set("owner", owner);
  }

  if (filter === "hidden") {
    query.set("includeHidden", "1");
  }

  return getJson(`/api/jobs?${query.toString()}`);
}

// What the submit form may offer (EC2 instance types, admins only for now).
export function fetchComputeOptions() {
  return getJson("/api/jobs/compute-options");
}

export function fetchResults({ owner = "" } = {}) {
  return getJson(owner ? `/api/results?owner=${encodeURIComponent(owner)}` : "/api/results");
}

export function fetchJobLogs(jobId, cursor = 0) {
  return getJson(`/api/jobs/${encodeURIComponent(jobId)}/logs?cursor=${encodeURIComponent(cursor)}`);
}

export function fetchJobFiles(jobId) {
  return getJson(`/api/jobs/${encodeURIComponent(jobId)}/files`);
}

export function getJobLogDownloadUrl(jobId) {
  return `/api/jobs/${encodeURIComponent(jobId)}/logs/download`;
}

export function getJobFileDownloadUrl(jobId, fileName, source) {
  const query = new URLSearchParams({
    name: String(fileName || ""),
  });

  if (source) {
    query.set("source", String(source));
  }

  return `/api/jobs/${encodeURIComponent(jobId)}/files/download?${query.toString()}`;
}

export async function cancelJob(jobId) {
  const response = await apiFetch(
    `/api/jobs/${encodeURIComponent(jobId)}/cancel`,
    {
      method: "POST",
      headers: getRequestHeaders(),
    },
  );

  if (!response.ok) {
    throw await writeError(response, `Unable to cancel job`);
  }

  return response.json();
}

export async function hideJob(jobId, reason) {
  const response = await apiFetch(`/api/jobs/${encodeURIComponent(jobId)}`, {
    method: "DELETE",
    headers: getRequestHeaders(true),
    body: JSON.stringify({ reason }),
  });

  if (!response.ok) {
    throw await writeError(response, `Unable to hide job`);
  }

  return response.json();
}

export async function unhideJob(jobId) {
  const response = await apiFetch(
    `/api/jobs/${encodeURIComponent(jobId)}/unhide`,
    {
      method: "POST",
      headers: getRequestHeaders(),
    },
  );

  if (!response.ok) {
    throw await writeError(response, `Unable to unhide job`);
  }

  return response.json();
}

// 502 and 504 come from nginx or the load balancer, not the app: the server
// was restarting or took too long to answer. The app may still have done the
// work (it does not stop when the connection drops), so a write must not be
// reported as failed.
const gatewayStatuses = new Set([502, 504]);

export class GatewayError extends Error {
  constructor(message) {
    super(message);
    this.name = "GatewayError";
  }
}

function gatewayError(method) {
  return new GatewayError(
    method === "GET"
      ? "The server did not answer in time. Try again in a moment."
      : "The server did not answer in time, but the change may still have been made. Check before trying again.",
  );
}

// The error for a failed write: a GatewayError for 502/504 (it may have
// worked), else the server's message, else `fallback (status)`.
async function writeError(response, fallback) {
  if (gatewayStatuses.has(response.status)) {
    return gatewayError("POST");
  }
  const body = await response.json().catch(() => null);
  return new Error(body?.message || `${fallback} (${response.status})`);
}

export async function submitJob(payload) {
  const response = await apiFetch("/api/jobs", {
    method: "POST",
    headers: getRequestHeaders(true),
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    if (gatewayStatuses.has(response.status)) {
      throw new GatewayError(
        "The server did not answer in time, but the job may still have started. Check Jobs before submitting again.",
      );
    }
    let message = `Submit failed: ${response.status}`;
    try {
      message = (await response.json()).message || message;
    } catch {
      // keep the status message
    }
    throw new Error(message);
  }

  return response.json();
}

export async function login(username, password) {
  const response = await fetch("/api/auth/login", {
    method: "POST",
    headers: getRequestHeaders(true),
    body: JSON.stringify({ username, password }),
  });

  if (!response.ok) {
    let message = `Login failed: ${response.status}`;
    try {
      const body = await response.json();
      if (body?.message) {
        message = body.message;
      }
    } catch {
      // Ignore JSON parse errors and keep fallback message.
    }
    throw new Error(message);
  }

  return response.json();
}

export async function fetchAdminRoster() {
  const response = await apiFetch("/api/admin/roster", {
    headers: getRequestHeaders(),
  });

  if (!response.ok) {
    let message = `Unable to load admin roster (${response.status})`;
    try {
      const body = await response.json();
      if (body?.message) {
        message = body.message;
      }
    } catch {
      // Ignore parse errors and keep fallback message.
    }
    throw new Error(message);
  }

  return response.json();
}

export async function fetchTeacherRoster() {
  const response = await apiFetch("/api/teacher/students", {
    headers: getRequestHeaders(),
  });

  if (!response.ok) {
    let message = `Unable to load teacher roster (${response.status})`;
    try {
      const body = await response.json();
      if (body?.message) {
        message = body.message;
      }
    } catch {
      // Ignore parse errors and keep fallback message.
    }
    throw new Error(message);
  }

  return response.json();
}

// Linked outside accounts (GitHub now; Google Drive and others later):
// [{ provider, label, auth, roles, configured, linked, account: { login, linkedAt } | null, needsReconnect }].
export async function fetchConnections() {
  const body = await getJson("/api/connections");
  return Array.isArray(body?.items) ? body.items : [];
}

// What the provider lets Talon see for the signed-in user (GitHub: the
// repositories): [{ id, label, private }]. Not cached: the list belongs to
// whoever is signed in.
export async function fetchConnectionItems(provider) {
  const body = await getJson(`/api/connections/${encodeURIComponent(provider)}/items`);
  return Array.isArray(body?.items) ? body.items : [];
}

export async function disconnectConnection(provider, label = provider) {
  const response = await apiFetch(`/api/connections/${encodeURIComponent(provider)}`, { method: "DELETE" });
  if (!response.ok) {
    throw await writeError(response, `Unable to disconnect ${label}`);
  }
  return response.json();
}

// What the Google Picker needs: { accessToken, apiKey, appId }. The token is
// the signed-in user's own short-lived Drive token.
export const fetchDrivePickerConfig = () => getJson("/api/connections/google_drive/picker");

// Saves what was picked in the Google Picker; the server checks each id with
// Drive. Returns the updated list [{ id, label, kind }].
export async function saveDrivePicks(ids) {
  const body = await requestJson("POST", "/api/connections/google_drive/items", { ids });
  return Array.isArray(body?.items) ? body.items : [];
}

// One folder inside a picked Drive folder (path "" = its top):
// { root: { id, label, kind }, path, items: [{ name, type: dir | file, path, size, native }] }.
export function fetchDriveFolder(itemId, folderPath = "") {
  const query = new URLSearchParams({ item: itemId, path: folderPath });
  return getJson(`/api/connections/google_drive/browse?${query}`);
}

export const removeConnectionItem = (provider, itemId) =>
  requestJson("DELETE", `/api/connections/${encodeURIComponent(provider)}/items/${encodeURIComponent(itemId)}`);

// Full-page navigation: the server redirects to the provider and back to
// /?connection=<provider>&result=<code>#connections. GitHub's modes:
// "authorize" (sign in) and "install" (choose repositories).
export const connectUrl = (provider, mode = "") =>
  `/api/connections/${encodeURIComponent(provider)}/connect${mode ? `?mode=${encodeURIComponent(mode)}` : ""}`;

// What the login page offers: { entra: boolean }. Never throws: without an
// answer the page shows the password form only.
export async function fetchAuthOptions() {
  try {
    const response = await fetch("/api/auth/options", { credentials: "same-origin" });
    const body = response.ok ? await response.json() : {};
    return { entra: body?.entra === true };
  } catch {
    return { entra: false };
  }
}

// Full-page navigation: the server redirects to Microsoft and back to / (or
// to /?signin=<code> when sign-in was refused).
export const entraLoginUrl = "/api/auth/entra/login";

export async function fetchCurrentUser() {
  const response = await fetch("/api/auth/me", { credentials: "same-origin" });
  if (response.status === 401) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`Session check failed: ${response.status}`);
  }
  const body = await response.json();
  return body?.user ?? null;
}

export async function logout() {
  await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" }).catch(() => {});
}

// JSON request helper for the management endpoints. Throws Error(message)
// with the server's message when the request fails.
async function requestJson(method, path, body) {
  const response = await apiFetch(path, {
    method,
    headers: getRequestHeaders(body !== undefined),
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  let payload = {};
  try {
    payload = await response.json();
  } catch {
    // Non-JSON error body; fall through to the status message.
  }

  if (!response.ok) {
    if (gatewayStatuses.has(response.status)) {
      throw gatewayError(method);
    }
    throw new Error(payload?.message || `Request failed (${response.status})`);
  }

  return payload;
}

export const fetchAdminUsers = () => requestJson("GET", "/api/admin/users");
export const createAdminUser = (user) => requestJson("POST", "/api/admin/users", user);
export const updateAdminUser = (id, changes) =>
  requestJson("PATCH", `/api/admin/users/${encodeURIComponent(id)}`, changes);
export const resetAdminUserPassword = (id) =>
  requestJson("POST", `/api/admin/users/${encodeURIComponent(id)}/reset-password`);
// Permanent; the server only allows it for accounts that were never used.
export const deleteAdminUser = (id) =>
  requestJson("DELETE", `/api/admin/users/${encodeURIComponent(id)}`);
// Microsoft sign-ins that matched a staff account (GET /api/admin/users linkRequests).
export const linkAdminSignInRequest = (oid) =>
  requestJson("POST", `/api/admin/link-requests/${encodeURIComponent(oid)}/link`);
export const dismissAdminSignInRequest = (oid) =>
  requestJson("DELETE", `/api/admin/link-requests/${encodeURIComponent(oid)}`);
export const unlockAdminUser = (id) =>
  requestJson("POST", `/api/admin/users/${encodeURIComponent(id)}/unlock`);

export const unlinkAdminUserConnection = (id, provider) =>
  requestJson("DELETE", `/api/admin/users/${encodeURIComponent(id)}/connections/${encodeURIComponent(provider)}`);

export const fetchAdminClasses = () => requestJson("GET", "/api/admin/classes");
export const createAdminClass = (classInfo) => requestJson("POST", "/api/admin/classes", classInfo);
export const updateAdminClass = (id, changes) =>
  requestJson("PATCH", `/api/admin/classes/${encodeURIComponent(id)}`, changes);
export const addAdminClassMember = (classId, userId, memberRole) =>
  requestJson("POST", `/api/admin/classes/${encodeURIComponent(classId)}/members`, {
    userId,
    memberRole,
  });
export const removeAdminClassMember = (classId, userId) =>
  requestJson(
    "DELETE",
    `/api/admin/classes/${encodeURIComponent(classId)}/members/${encodeURIComponent(userId)}`,
  );

// Several students into one class; budget: dollars each (optional, "" = none).
export const assignAdminStudents = (classId, userIds, budget) =>
  requestJson("POST", `/api/admin/classes/${encodeURIComponent(classId)}/students`, { userIds, budget });

// direction: "increase" | "decrease"; amount in dollars. target "school"
// (no userId): add to the yearly budget or correct it. target "personal" |
// "pool": from the School account, or back to it.
// One user's budget panel: { year, personal, pool, teachers, school } (dollars).
export const fetchAdminUserBudget = (id) => requestJson("GET", `/api/admin/users/${encodeURIComponent(id)}/budget`);
// { userId, target: "personal" | "pool" | "school", direction: "increase" | "decrease",
//   amount, note?, fromTeacherId? (personal only: that teacher's pool instead of School) }
export const adjustAdminBudget = (adjustment) =>
  requestJson("POST", "/api/admin/budget/adjustments", adjustment);
// Everyone's visible jobs: { running, queued, total } (the All jobs nav count).
export const fetchAdminJobCounts = () => requestJson("GET", "/api/admin/job-counts");
// Money now and the budget and spending between from and to (YYYY-MM-DD;
// both omitted: the current school year).
export const fetchBudgetSummary = ({ from = "", to = "" } = {}) => {
  const query = new URLSearchParams();
  if (from) query.set("from", from);
  if (to) query.set("to", to);
  const text = query.toString();
  return requestJson("GET", `/api/admin/budget/summary${text ? `?${text}` : ""}`);
};
// Teacher: direction "to-me" (pool -> own budget) or "to-pool".
export const moveOwnBudget = (amount, direction = "to-me") =>
  requestJson("POST", "/api/teacher/own-budget", { amount, direction });
// direction "give" (pool -> student) or "take" (student -> pool).
export const allocateStudentBudget = (studentUsername, amount, direction = "give") =>
  requestJson("POST", "/api/teacher/allocations", { studentUsername, amount, direction });
export const changeOwnPassword = (currentPassword, newPassword) =>
  requestJson("POST", "/api/auth/password", { currentPassword, newPassword });

// dryRun true previews without writing; false imports and returns the passwords.
export const importRoster = (csv, { defaultRole = "student", dryRun = true } = {}) =>
  requestJson("POST", "/api/admin/import", { csv, defaultRole, dryRun });

// { style, seed } to pick an avatar, null for initials. Returns the updated user.
export const saveAvatar = async (avatar) => (await requestJson("PUT", "/api/auth/avatar", { avatar })).user;
