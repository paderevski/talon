import { useEffect, useRef, useState } from "react";
import {
  createAdminUser,
  deleteAdminUser,
  resetAdminUserPassword,
  unlockAdminUser,
  unlinkAdminUserConnection,
  updateAdminUser,
} from "../api/client";
import CredentialsNotice from "./CredentialsNotice";
import { formatDollars } from "../utils/format";
import UserList from "./UserList";

const allRoles = ["student", "teacher", "admin"];
const emptyForm = { username: "", fullName: "", email: "", roles: ["student"], canRunJobs: null };

// The admin's job-running setting: null follows the role (students and
// admins can run jobs, teachers cannot); true or false overrides it.
const canRunJobsChoices = [
  { value: "default", setting: null },
  { value: "allowed", setting: true },
  { value: "blocked", setting: false },
];
const roleDefaultRunsJobs = (roles) => roles.includes("student") || roles.includes("admin");

// Tabs on the Users view, addressed as #users/<id>.
const userTabs = [
  { id: "students", title: "Students", kind: "student" },
  { id: "teachers", title: "Teachers", kind: "teacher" },
  { id: "admins", title: "Admins", kind: "admin" },
];

// A lockout's end time, e.g. "3:42 PM" (it lasts minutes, so no date).
function formatLockTime(value) {
  return new Date(value).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export default function AdminUsersPanel({ users, classes, authUser, onChanged, tab, passwordsAdminOnly = false }) {
  const activeTab = userTabs.find((candidate) => candidate.id === tab) || userTabs[0];
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null); // user being edited, or null when adding
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [credentials, setCredentials] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false); // the type-the-username step is showing
  const [deleteName, setDeleteName] = useState("");
  const formRef = useRef(null);

  // Add opens above the list, Edit under the user's row; bring either into view
  // ("nearest": an edit row right under the click usually needs no scroll).
  useEffect(() => {
    if (isFormOpen) {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: editing ? "nearest" : "center" });
    }
  }, [isFormOpen, editing?.id]);

  function openAdd(role = "student") {
    setEditing(null);
    setForm({ ...emptyForm, roles: [role] });
    setIsFormOpen(true);
    setError("");
  }

  async function onToggleStatus(user) {
    const disabling = user.status === "active";
    await run(
      () => updateAdminUser(user.id, { status: disabling ? "disabled" : "active" }),
      `${disabling ? "Disabled" : "Enabled"} ${user.username}`,
    );
  }

  // Edit on the row already open closes it.
  function openEdit(user) {
    if (isFormOpen && editing?.id === user.id) {
      closeForm();
      return;
    }
    setIsDeleting(false);
    setDeleteName("");
    setEditing(user);
    setForm({
      username: user.username,
      fullName: user.fullName,
      email: user.email || "",
      roles: user.roles,
      canRunJobs: user.canRunJobsOverride ?? null,
    });
    setIsFormOpen(true);
    setError("");
  }

  function closeForm() {
    setIsFormOpen(false);
    setEditing(null);
    setIsDeleting(false);
    setDeleteName("");
  }

  function toggleRole(role) {
    setForm((current) => ({
      ...current,
      roles: current.roles.includes(role)
        ? current.roles.filter((existing) => existing !== role)
        : [...current.roles, role],
    }));
  }

  // Runs an action, then refreshes; shows the server's message on failure.
  async function run(action, successMessage) {
    setIsBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await action();
      if (successMessage) {
        setMessage(successMessage);
      }
      onChanged();
      return result;
    } catch (nextError) {
      setError(nextError.message || "Request failed");
      return null;
    } finally {
      setIsBusy(false);
    }
  }

  async function onSubmit(event) {
    event.preventDefault();
    if (editing) {
      const saved = await run(
        () =>
          updateAdminUser(editing.id, {
            fullName: form.fullName,
            email: form.email,
            roles: form.roles,
            canRunJobs: form.canRunJobs,
          }),
        `Saved ${editing.username}`,
      );
      if (saved) {
        closeForm();
      }
      return;
    }

    const created = await run(() => createAdminUser(form), `Created ${form.username}`);
    if (created) {
      // No password for people who sign in with Microsoft only.
      if (created.password) {
        setCredentials({ username: created.username, password: created.password });
      }
      setForm(emptyForm);
      closeForm();
    }
  }

  async function onResetPassword(user) {
    if (!window.confirm(`Reset the password for ${user.username}? They will be signed out everywhere.`)) {
      return;
    }
    const result = await run(() => resetAdminUserPassword(user.id), "");
    if (result) {
      setCredentials({ username: result.username, password: result.password });
    }
  }

  // Unticking Teacher while the pool holds money would strand it (the server
  // refuses too): say so and keep Save off until the pool is emptied.
  const strandedPool =
    editing && editing.roles.includes("teacher") && !form.roles.includes("teacher") && (editing.poolBalance ?? 0) > 0
      ? editing.poolBalance
      : 0;

  const canRunJobsHelp = "Can run jobs is separate from budget. Blocked users keep their past jobs and results.";

  // One form for Add (shown above the list) and Edit (shown under the row).
  const userForm = (
    <form className={`inline-form${editing ? " inline-form-row" : ""}`} ref={formRef} onSubmit={onSubmit}>
          {/* Editing: the highlighted row above names the user, so no heading. */}
          {editing ? null : <h3 className="panel-title form-group full">Add user</h3>}
          {editing && error ? <div className="repo-error form-group full">{error}</div> : null}
          {strandedPool > 0 ? (
            <div className="notice-warn form-group full" role="status">
              {editing.fullName}&apos;s pool still has {formatDollars(strandedPool)}. Take it back to the School account
              first (Budget, Adjust, Pool, Take back), then remove the teacher role.
            </div>
          ) : null}
          <div className="form-group">
            <label className="form-label" htmlFor="user-username">Username</label>
            <input
              id="user-username"
              className="form-input"
              value={form.username}
              disabled={Boolean(editing)}
              title={editing ? "Usernames cannot be changed" : undefined}
              required
              autoComplete="off"
              data-1p-ignore
              data-lpignore="true"
              data-bwignore
              data-form-type="other"
              onChange={(event) => setForm({ ...form, username: event.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="user-fullname">Full name</label>
            <input
              id="user-fullname"
              className="form-input"
              value={form.fullName}
              required
              autoComplete="off"
              data-1p-ignore
              data-lpignore="true"
              data-bwignore
              data-form-type="other"
              onChange={(event) => setForm({ ...form, fullName: event.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="user-email">Email (optional)</label>
            <input
              id="user-email"
              className="form-input"
              type="email"
              value={form.email}
              autoComplete="off"
              data-1p-ignore
              data-lpignore="true"
              data-bwignore
              data-form-type="other"
              onChange={(event) => setForm({ ...form, email: event.target.value })}
            />
          </div>
          <div className="form-group">
            <span className="form-label">Roles</span>
            <div className="check-row">
              {allRoles.map((role) => (
                <label key={role}>
                  <input
                    type="checkbox"
                    checked={form.roles.includes(role)}
                    onChange={() => toggleRole(role)}
                  />
                  {role}
                </label>
              ))}
            </div>
          </div>
          {editing ? (
            <div className="form-group">
              <label className="form-label" htmlFor="user-can-run-jobs" title={canRunJobsHelp}>
                Can run jobs{" "}
                <span className="info-tip" aria-hidden="true">?</span>
              </label>
              <select
                id="user-can-run-jobs"
                className="form-select"
                title={canRunJobsHelp}
                value={canRunJobsChoices.find((choice) => choice.setting === form.canRunJobs).value}
                onChange={(event) =>
                  setForm({
                    ...form,
                    canRunJobs: canRunJobsChoices.find((choice) => choice.value === event.target.value).setting,
                  })
                }
              >
                <option value="default">
                  Role default ({roleDefaultRunsJobs(form.roles) ? "yes" : "no"})
                </option>
                <option value="allowed">Allowed</option>
                <option value="blocked">Blocked</option>
              </select>
            </div>
          ) : null}
          <div className="form-actions full">
            <button type="submit" className="btn btn-primary btn-sm" disabled={isBusy || form.roles.length === 0 || strandedPool > 0}>
              {editing ? "Save changes" : "Create user"}
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={closeForm}>
              Cancel
            </button>
            {/* Only while the user is locked out of password sign-in (too many
                wrong passwords); the server says until when. */}
            {editing?.lockedUntil ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={isBusy}
                title={`Locked out of password sign-in until ${formatLockTime(editing.lockedUntil)} after too many wrong passwords. Microsoft sign-in still works.`}
                onClick={async () => {
                  const done = await run(() => unlockAdminUser(editing.id), `Cleared the sign-in lockout for ${editing.username}`);
                  if (done) {
                    setEditing({ ...editing, lockedUntil: null });
                  }
                }}
              >
                Clear lockout (until {formatLockTime(editing.lockedUntil)})
              </button>
            ) : null}
            {editing?.githubLogin ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={isBusy}
                title="Forget this user's GitHub link so they can connect again (for example with the right account)"
                onClick={async () => {
                  const done = await run(() => unlinkAdminUserConnection(editing.id, "github"), `Unlinked GitHub account ${editing.githubLogin} from ${editing.username}`);
                  if (done) {
                    setEditing({ ...editing, githubLogin: "" });
                  }
                }}
              >
                Unlink GitHub ({editing.githubLogin})
              </button>
            ) : null}
            {editing && !isDeleting ? (
              <button
                type="button"
                className="btn btn-danger btn-sm form-actions-end"
                disabled={isBusy}
                title="Only for accounts created by mistake and never used. Otherwise disable the account."
                onClick={() => setIsDeleting(true)}
              >
                Delete user
              </button>
            ) : null}
            {editing && isDeleting ? (
              <span className="delete-confirm form-actions-end">
                <label className="form-hint" htmlFor="user-delete-confirm">
                  Deleting is permanent and only works for accounts that were never used. Type {editing.username} to confirm:
                </label>
                <input
                  id="user-delete-confirm"
                  className="form-input delete-confirm-input"
                  value={deleteName}
                  autoComplete="off"
                  data-1p-ignore
                  data-lpignore="true"
                  data-bwignore
                  data-form-type="other"
                  onChange={(event) => setDeleteName(event.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  disabled={isBusy || deleteName !== editing.username}
                  onClick={async () => {
                    const done = await run(() => deleteAdminUser(editing.id), `Deleted ${editing.username}`);
                    if (done) {
                      closeForm();
                    } else {
                      setIsDeleting(false);
                      setDeleteName("");
                    }
                  }}
                >
                  Delete permanently
                </button>
              </span>
            ) : null}
            {editing ? null : (
              <span className="form-hint">
                {passwordsAdminOnly && !form.roles.includes("admin")
                  ? "They sign in with Microsoft, so no Talon password is made."
                  : "A random password is generated and shown once."}
              </span>
            )}
          </div>
    </form>
  );

  const shared = {
    classes,
    editingId: editing?.id ?? null,
    authUser,
    isBusy,
    onAdd: openAdd,
    isAdding: isFormOpen && !editing,
    onEdit: openEdit,
    onResetPassword,
    onToggleStatus,
    onChanged,
    editor: isFormOpen && editing ? userForm : null,
    onCloseEditor: () => {
      if (editing) closeForm();
    },
  };

  return (
    <>
      <div className="panel-head panel-head-tabbed">
        <h2 className="panel-title">Users</h2>
      </div>

      <div className="admin-section">
      {credentials ? (
        <CredentialsNotice {...credentials} onDismiss={() => setCredentials(null)} />
      ) : null}
      {message ? <div className="notice-ok">{message}</div> : null}
      {error && !editing ? <div className="repo-error">{error}</div> : null}

      {isFormOpen && !editing ? userForm : null}

      </div>

      <div className="view-tabs" role="tablist" aria-label="User type">
        {userTabs.map((candidate) => (
          <a
            key={candidate.id}
            href={`#users/${candidate.id}`}
            role="tab"
            aria-selected={candidate.id === activeTab.id}
            className={`view-tab${candidate.id === activeTab.id ? " active" : ""}`}
          >
            {candidate.title}
            <span className="view-tab-count">{users.filter((user) => user.roles.includes(candidate.kind)).length}</span>
          </a>
        ))}
      </div>

      <UserList
        key={activeTab.id}
        id={`admin-${activeTab.id}`}
        title={activeTab.title}
        kind={activeTab.kind}
        users={users.filter((user) => user.roles.includes(activeTab.kind))}
        {...shared}
      />
    </>
  );
}
