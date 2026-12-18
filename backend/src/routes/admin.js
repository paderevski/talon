import { Router } from "express";
import { getUsersRepository } from "../repositories/usersRepository.js";
import { getJobsRepository } from "../repositories/jobsRepository.js";
import {
  addClassMember,
  assignStudentsToClass,
  createClass,
  createUser,
  deleteUnusedUser,
  adjustBudget,
  budgetSummary,
  userBudgetDetails,
  listClasses,
  listUsers,
  removeClassMember,
  resetPassword,
  sendManagementError,
  unlockUser,
  updateClass,
  updateUser,
} from "../services/management.js";
import { importRoster } from "../services/rosterImport.js";
import { passwordsAdminOnly } from "../auth/passwordPolicy.js";
import { dismissEntraLinkRequest, linkEntraRequest, listEntraLinkRequests } from "../services/entraSignIn.js";
import { getConnectionRegistry } from "../connections/registry.js";
import { log } from "../utils/log.js";

// Mounted behind requireRole("admin") in server.js.
const router = Router();
const usersRepository = await getUsersRepository();
const jobsRepository = await getJobsRepository();

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Runs a handler; service errors become 4xx JSON, the rest reach the
// generic error handler. Rejects malformed :userId / :classId first.
function handle(fn) {
  return async (req, res, next) => {
    try {
      const { userId, classId } = req.params;
      if (userId !== undefined && !uuidPattern.test(userId)) {
        return res.status(404).json({ message: "User not found" });
      }
      // Postgres matches a uuid in any case, but the self checks and session
      // revocation compare text: use the canonical lower-case form.
      if (userId !== undefined) {
        req.params.userId = userId.toLowerCase();
      }
      if (classId !== undefined && !/^\d{1,15}$/.test(classId)) {
        return res.status(404).json({ message: "Class not found" });
      }
      return await fn(req, res);
    } catch (error) {
      return sendManagementError(error, res, next);
    }
  };
}

// Everyone's visible jobs for the All jobs nav count: { running, queued, total }.
// A count query, not the job list (which syncs each job with its instance).
router.get("/job-counts", async (_req, res) => {
  const byStatus = await jobsRepository.countByStatus();
  const total = Object.values(byStatus).reduce((sum, n) => sum + n, 0);
  return res.json({ running: byStatus.running || 0, queued: byStatus.queued || 0, total });
});

router.get("/roster", async (_req, res) => {
  const roster = await usersRepository.listAdminRoster();
  return res.json({
    ok: true,
    roster,
  });
});

router.get("/users", handle(async (_req, res) => {
  // passwordsAdminOnly: Microsoft sign-in is set up, so only admins get a
  // Talon password (auth/passwordPolicy.js); the Add user form says so.
  // linkRequests: Microsoft sign-ins that matched a staff account and wait
  // for an admin to link them (Not in a class).
  return res.json({
    ok: true,
    users: await listUsers(),
    passwordsAdminOnly: await passwordsAdminOnly(),
    linkRequests: await listEntraLinkRequests(),
  });
}));

// The generated password is in the response once and is not stored anywhere readable.
router.post("/users", handle(async (req, res) => {
  const created = await createUser(req.body, req.user.id);
  return res.status(201).json({ ok: true, ...created });
}));

router.patch("/users/:userId", handle(async (req, res) => {
  await updateUser(req.params.userId, req.body ?? {}, req.user);
  return res.json({ ok: true });
}));

// Permanent; only for accounts that were never used (see deleteUnusedUser).
router.delete("/users/:userId", handle(async (req, res) => {
  await deleteUnusedUser(req.params.userId, req.user);
  return res.json({ ok: true });
}));

router.post("/users/:userId/reset-password", handle(async (req, res) => {
  const keepSid = req.params.userId === req.user.id ? req.sessionID : "";
  return res.json({ ok: true, ...(await resetPassword(req.params.userId, keepSid)) });
}));

// Links a waiting Microsoft sign-in (linkRequests) to the account it matched.
router.post("/link-requests/:oid/link", handle(async (req, res) => {
  const linked = await linkEntraRequest(String(req.params.oid));
  log.info(`admin ${req.user.username} linked a Microsoft account to ${linked.username}`, {
    event: "admin.entra_linked",
    userId: req.user.id,
    linkedUsername: linked.username,
    oid: linked.oid,
  });
  return res.json({ ok: true, ...linked });
}));

router.delete("/link-requests/:oid", handle(async (req, res) => {
  if (!(await dismissEntraLinkRequest(String(req.params.oid)))) {
    return res.status(404).json({ message: "No such sign-in request" });
  }
  log.info(`admin ${req.user.username} dismissed a Microsoft sign-in request`, {
    event: "admin.entra_link_dismissed",
    userId: req.user.id,
    oid: String(req.params.oid),
  });
  return res.json({ ok: true });
}));

router.post("/users/:userId/unlock", handle(async (req, res) => {
  await unlockUser(req.params.userId);
  return res.json({ ok: true });
}));

// Unlinks one of the user's outside accounts (same as their own Disconnect:
// for GitHub, Talon's grant is revoked on GitHub too), e.g. when a student
// linked the wrong account. They can connect again afterwards.
router.delete("/users/:userId/connections/:provider", handle(async (req, res) => {
  const provider = getConnectionRegistry().get(req.params.provider);
  if (!provider) {
    return res.status(404).json({ message: "Unknown connection" });
  }
  const link = await provider.getLink(req.params.userId);
  if (!link) {
    return res.status(404).json({ message: `This user has no ${provider.label} account linked` });
  }
  await provider.unlink(req.params.userId);
  log.info(`admin ${req.user.username} unlinked ${provider.label} account ${link.login}`, {
    event: "admin.connection_unlinked",
    requestId: req.id,
    userId: req.user.id,
    targetUserId: req.params.userId,
    provider: provider.id,
    login: link.login,
  });
  return res.json({ ok: true, provider: provider.id, login: link.login });
}));

// CSV roster import. { csv, defaultRole, dryRun }; dryRun defaults to true so
// nothing is written unless the caller says dryRun: false.
router.post("/import", handle(async (req, res) => {
  const { csv, defaultRole, dryRun } = req.body ?? {};
  const result = await importRoster(
    { csv: String(csv ?? ""), defaultRole: defaultRole || "student", dryRun: dryRun !== false },
    req.user.id,
  );
  return res.status(result.dryRun ? 200 : 201).json({ ok: true, ...result });
}));

router.get("/classes", handle(async (req, res) => {
  const classes = await listClasses({ includeArchived: req.query.includeArchived === "1" });
  return res.json({ ok: true, classes });
}));

router.post("/classes", handle(async (req, res) => {
  const id = await createClass(req.body ?? {});
  return res.status(201).json({ ok: true, id });
}));

router.patch("/classes/:classId", handle(async (req, res) => {
  await updateClass(Number(req.params.classId), req.body ?? {});
  return res.json({ ok: true });
}));

router.post("/classes/:classId/members", handle(async (req, res) => {
  const { userId, memberRole } = req.body ?? {};
  if (!uuidPattern.test(String(userId ?? ""))) {
    return res.status(400).json({ message: "Choose a user to add" });
  }
  await addClassMember(Number(req.params.classId), userId, memberRole);
  return res.status(201).json({ ok: true });
}));

// Several students into one class, optionally with a starting budget each.
router.post("/classes/:classId/students", handle(async (req, res) => {
  const { userIds, budget } = req.body ?? {};
  const result = await assignStudentsToClass({ classId: Number(req.params.classId), userIds, budget }, req.user.id);
  log.info("students assigned", {
    event: "admin.students_assigned",
    requestId: req.id,
    userId: req.user.id,
    classId: Number(req.params.classId),
    added: result.added,
    grantedCents: result.grantedCents,
  });
  return res.status(201).json({ ok: true, ...result, grantedDollars: result.grantedCents / 100 });
}));

router.delete("/classes/:classId/members/:userId", handle(async (req, res) => {
  await removeClassMember(Number(req.params.classId), req.params.userId);
  return res.json({ ok: true });
}));

router.post("/budget/adjustments", handle(async (req, res) => {
  const { userId, target, direction, amount, note, fromTeacherId } = req.body ?? {};
  if (target !== "school" && !uuidPattern.test(String(userId ?? ""))) {
    return res.status(400).json({ message: "Choose a user" });
  }
  if (fromTeacherId != null && !uuidPattern.test(String(fromTeacherId))) {
    return res.status(400).json({ message: "Choose a teacher" });
  }
  await adjustBudget({ userId, target, direction, amount, note, fromTeacherId: fromTeacherId ? String(fromTeacherId).toLowerCase() : null }, req.user.id);
  return res.status(201).json({ ok: true });
}));

// One user's budget panel: balances, this school year, set-aside money, the
// teachers whose pools can fund them, and the School balance.
router.get("/users/:userId/budget", handle(async (req, res) => {
  return res.json(await userBudgetDetails(req.params.userId));
}));

// Where the money is now, and the yearly budget and spending between
// ?from and ?to (YYYY-MM-DD; default the current school year) plus the
// School account's balance for the budget controls.
router.get("/budget/summary", handle(async (req, res) => {
  const pick = (value) => (typeof value === "string" && value ? value : undefined);
  const summary = await budgetSummary({ from: pick(req.query.from), to: pick(req.query.to) });
  return res.json({ ok: true, summary });
}));

export default router;
