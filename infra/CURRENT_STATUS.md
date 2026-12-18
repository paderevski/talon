# Talon infra - current status

_Last updated: 2026-12-18 (Microsoft link requests and a script to drop non-admin passwords deployed with `main` at `8223a8b`, PR #80, migration 019 on RDS; before it the same day passwords admins-only and the lockout status, PRs #77-#79). Earlier the same day: UI polish and a Microsoft-only sign-in page deployed with `main` at `dfaf70f`, PR #76, no migrations. Before that 2026-11-30 (open items: Entra access now limited to an assigned list and the unexpected user explained; WAF count-mode findings, no deploy) and 2026-11-27 (UI theme and the jobs view rework deployed with `main` at `8934132`, no migrations; avatars deployed 2026-11-25 with `fcd1192`, migration 018 on RDS; money model, UI pass and admin budget panel deployed earlier with `0d7d53d`, migration 017; nav grouped by role and a per-user job-running setting deployed earlier the same day; stale items across this file corrected the same day). Earlier updates: "Latest (2026-11-24)" below, the "Next up" items, and "History" at the end. The account-level items in "Gaps to production" were last reviewed 2026-10-25, with corrections through 2026-11-25._
Account IDs, instance ID, and IPs are in `CURRENT_STATUS.local.md`
(gitignored). Architecture doc: `docs/talon-architecture-summary-v8.docx`
(local, gitignored; 2026-11-05, describes the system as built, with where
it differs from v7 and a short what-comes-next; v7 kept for history).

## Latest (2026-12-18, later)

Servers run `main` at `8223a8b` (PR #80), deployed 2026-12-18 with
`deploy.sh main --keep-data`; migration 019 applied on RDS (one new
table, no data changed). Earlier the same day `6a8fa40` (PRs #77-#79, no
migrations).

- **Passwords are admins only** (#79) whenever Microsoft sign-in is set up
  (`backend/src/auth/passwordPolicy.js`). A non-admin with the right
  password gets the same 401 as a wrong one, and the attempt counts toward
  the lockout. New non-admin users get no password; reset refuses them; the
  password UI is hidden for them. `TALON_PASSWORD_SIGN_IN=all` in a local
  `backend/.env` keeps the demo logins working; it is ignored when
  `NODE_ENV=production` (the servers set it). This replaces the note below
  that the server still accepted every password.
- **Lockout status** (#78): Users shows "Locked until ..." from
  `login_throttle`, and Unlock clears it at once.
- **Staff linking:** a teacher whose Microsoft sign-in matches an unlinked
  Talon account is refused with `link-by-admin` (an address can be
  reassigned; the Microsoft object id is the identity). One such teacher
  was linked 2026-12-18 with `db:link-entra`, by the object id from the
  backend log.

Deployed with PR #80:

- **Link requests** (migration 019, `entra_link_requests`): that refused
  staff sign-in now records a request (object id, Microsoft name and email,
  matched Talon account, attempts) and tells the person an admin can see
  it. Admins find them under **Not in a class > Waiting for an admin** with
  Link (adds the Microsoft identity) and Dismiss. Requests for an account
  or object id that is already linked are not listed.
- **`npm run db:drop-non-admin-passwords --workspace backend`**: dry run
  lists the non-admin accounts that still have a password and flags staff
  not linked to Microsoft; `-- --yes` deletes those passwords in one
  transaction. On RDS run it with `db-run.sh`. Dry run 2026-12-18: 4
  teachers, one since linked, so nothing deleted. Next: the other three
  sign in with Microsoft, an admin links them, then run it with `--yes`.
- **CodeQL:** alert #4 (missing CSRF token, `auth/session.js`) dismissed
  as a false positive: `requireSameOrigin` checks the Origin of every
  state-changing `/api` request and the session cookie is SameSite=Lax.
  Alert #2 (login rate limit) dismissed earlier the same day; #3 and #8
  (rate limits on two signed-in GET routes) dismissed as "won't fix", with
  a download-limit follow-up for #3 in "Probably to do". No open alerts.

## Latest (2026-12-18)

Servers run `main` at `dfaf70f` (PR #76), deployed 2026-12-18 with
`deploy.sh main` and checked on the live site. Frontend only, no
migrations (RDS stays at 018).

- **Sign-in page: Microsoft only.** Once Microsoft sign-in is set up, the
  page shows only "Sign in with Microsoft" (and any Microsoft sign-in
  error). The Talon password form is at https://talon.lcps.org/?password
  (break-glass for admins; not linked anywhere). Without Microsoft, or if
  `/api/auth/options` fails, the form shows as before. **The server still
  accepts password sign-in for every account**; limiting it to a few
  accounts is the next backend change, once every teacher is linked to
  Microsoft.
- **Tables:** a panel opening under a row (Users Edit and Adjust, Classes
  Manage, Jobs detail) grows open and shrinks closed (`RevealRow`, 200 and
  180 ms; none with reduced motion). Its button reads Close while open and
  keeps one width (`ToggleLabel`), so columns no longer shift. Add student
  hides while its form is open, like Create class.
- **Users edit row:** red `btn-danger` Delete user at the far right, the
  delete confirm on one line, "Can run jobs" help as a tooltip. LastPass
  ignores `data-lpignore`, so its field icon is hidden inside admin forms
  by CSS (not on the sign-in page).
- **Overview:** student budget tables fit their class cards (emails wrap).
- **Account menu:** the top bar has `z-index: 40`; the Jobs sticky table
  header used to paint over the open menu.

## Latest (2026-11-27)

Servers run `main` at `8934132` (PRs #69 to #73), deployed 2026-11-27 with
`deploy.sh main --no-migrate` (no migrations; RDS stays at 018). #69 was
deployed on its own earlier the same day. Frontend only, except the log
download route in #73.

- **Theme** (#69): one accent, the logo cyan (`--accent*`), replacing
  Tailwind blue; status colors from an OKLCH palette built on the logo
  ("Raptor": mint done, orange running/warning, coral failed/error, steel
  blue queued/info; token names unchanged). Sentence-case labels, less
  monospace (tabular digits for times and money), header and tab title
  "Talon". The avatar style select now uses the styled picker.
- **Users and Classes lists** (#70): tabs aligned with the heading, even
  filter row, neutral role chips.
- **Jobs and All jobs** (#71 to #73): status tabs with counts, search,
  sortable columns. The Results cards are gone: a job's row opens in
  place with Results (files, error, how it ran) and Logs tabs; Expand
  shows the log in a large dialog. New `GET /api/jobs/:id/logs/download`
  streams the whole log as `<job name>.log` (EC2: S3 `logs/job.log`;
  local: `combined.log`). Checked on the live site 2026-11-27.

## Latest (2026-11-25)

Servers ran `main` at `fcd1192` (PR #68, avatars), deployed 2026-11-25
15:07 (recorded in SSM `/talon/demo/deployed-commit`). Before that, the
same day: `0d7d53d` (PRs #60, #61, #63, #64 and #66), checked on the live
site. Migrations 016, 017 and 018 applied on RDS (016 and 018 add nullable
columns; 017 adds the School account and the no-negative-balance check,
below).

- **Avatars** (#68, migration 018, `users.avatar_style` / `avatar_seed`,
  both NULL = initials): account menu -> Profile picks a DiceBear avatar
  (10 styles: CC0, Bottts, and CC BY 4.0 with the credit shown in the
  picker) or goes back to initials. Drawn in the browser, one lazily
  loaded chunk per style; no outside requests, CSP unchanged.
  `PUT /api/auth/avatar` sets only your own; styles are checked against
  `shared/src/avatars.js`. Users, Classes -> Manage, Not in a class and
  Teaching -> Students show the avatar (or initials) left of the name.
  CodeQL flags the new route under its existing "missing CSRF token"
  alert (#4, open on main): Talon's same-origin check (`requireSameOrigin`)
  covers it, CodeQL does not recognise it.

- **Nav grouped by role** (#60): Admin, Teaching and My work sections,
  built from all of a user's roles (an admin who teaches sees both).
  Headings only for users with more than one section. Admin -> All jobs
  lists everyone's jobs (Owner column); My work -> Jobs lists only your
  own. The session user carries `canRunJobs`, and `POST /api/jobs` refuses
  users without it (403).
- **Per-user job-running setting** (#61, migration 016,
  `users.can_run_jobs`): NULL follows the role (students and admins can
  run jobs, teachers cannot); an admin sets Allowed or Blocked in the user
  edit form, separately from budget. A blocked student keeps their past
  jobs and results but has no New Job. An allowed teacher starts with $0
  of their own: fund them with Own budget -> Add on the Teachers tab (after
  the money work below: they move it from their pool themselves).

Deployed (PR #64): **money model**, migration 017. (PR #63, also in this
deploy: the test harness takes a free port from the OS; tests only.) One School account (`budget_accounts.kind =
'school'`, no owner) is the only account that receives grants: Overview ->
Money adds the yearly budget there (Subtract only corrects a mistake).
Admin Add/Subtract on pools and own budgets (the admin's own included)
now moves money from and back to School; class starting budgets and the
roster import draw from School too (not enough there: 409, import fails
whole). Teachers move money between their pool and their own budget
(Teaching -> Students, "My own budget"; `POST /api/teacher/own-budget`).
No account may go below zero, admins included (`CHECK balance_cents >= 0`;
admins no longer skip the balance check; the local runner caps its
after-the-fact charge). The migration first tops any negative balance up
to $0 with a ledger entry "Opening top-up ..." (a read-only look at RDS
before deploying shows which accounts). Overview -> Money: School, pools,
own budgets, running-job reservations now; budget and spend per school
year (July 1 to June 30; `GET /api/admin/budget/summary`). Spend is job
compute in Talon, not the AWS bill. Deleting a never-used user gives a
starting budget back to School. School started at $0 (balances people
already had were kept; earlier pool grants are not counted as this year's
budget); the 2026-27 budget was added to School (Overview -> Money) on
2026-11-25. Every Add (pools, own budgets, class starting budgets, roster
import) draws from it and is refused once School runs out.

Deployed (PR #66, no migration): **UI pass and admin budget panel.**

- Nav: section headings with items indented under them; counts on Users,
  Classes, Not in a class (amber above zero), Teaching -> Students, Jobs
  and All jobs ("active / total", active = running or queued; All jobs
  from `GET /api/admin/job-counts`, a count query without the per-job
  execution sync the job list does).
- Account menu (top right) opens on hover or click and shows the budget
  left; the top bar budget pill is gone. New Job shows "Budget left" and
  "This job, at most" in its header; its fields sit on one 12-column grid.
  Dropdowns render in-page below the field where the browser supports
  `appearance: base-select` (Chrome/Edge); others keep native menus.
- Users: Edit and the new budget panel open as an expanded row under the
  user. Users -> Adjust (students, teachers and now admins: an admin's
  own budget is a personal account funded from School, no separate admin
  account) shows budget left, received and spent this school year, money
  set aside for running jobs, the student's teachers' pools and School,
  then Add or Take back with a note, a preview and a confirm button.
  Money can come from (or go back to) School or one of the student's
  own teachers' pools (`fromTeacherId` on
  `POST /api/admin/budget/adjustments`; the teacher must teach the student
  in an active class). Details: `GET /api/admin/users/:id/budget`.
- Guards: removing the teacher role is refused while the pool has money,
  and disabling an account is refused while its own budget or pool has
  money (409 naming the amounts; the UI warns and opens Take back). The
  production demo-account check still disables demo users unconditionally.
- Still to do: Teaching -> Students keeps the old inline add/subtract
  control (to rethink with "teaching mode"); no "Admins' own budgets"
  line on Overview yet.

Open items from 2026-11-24: see the list below (updated 2026-11-30:
Entra item resolved, WAF findings added).

## Latest (2026-11-24)

Servers ran `main` at `d6888e4` (PRs #45 to #57). Done that day:

- **Entra sign-in live** (#52, hardened in #53): admin consent granted by
  IT; the ID token carries `email` with `xms_edov` true. Staff are linked
  by an admin (`db:link-entra`); the owner's admin account is linked.
- **Site open to the internet** (`public_alb_ingress_cidrs = ["0.0.0.0/0"]`,
  old allow-list kept as a comment in `terraform.tfvars`).
- **Admin -> Not in a class** (#54): assign several students to a class
  with an optional starting budget; students not in a class see a notice.
- **Security**: git and tar get a minimal environment, no secrets
  (`utils/childEnv.js`); sessions end `SESSION_MAX_HOURS` (12) after
  sign-in (#56). Logging (#57, `logging.tf`): CloudTrail trail adopted with
  log file validation and bucket versioning, SSM session and Run Command
  logs in `/talon/demo/ssm`, job-subnet flow logs to S3, retention 90 days
  (backend 365). `configure.sh` reloads systemd when units are flagged (#55).

Open:

1. ~~**Entra: an unexpected user got in.**~~ _Resolved 2026-11-30._ The
   2026-11-25 sign-in that created a student account was someone the
   owner knows, and the account was kept on purpose. Since then LCPS
   limits the Talon app to an assigned access list (see "Entra ID
   sign-in" under "Next up", item 9), so `entra_auto_create = "student"`
   stays. Still worth one test: a tenant account that is not on the list
   should get Microsoft's "not assigned" error (`AADSTS50105`) and never
   reach Talon. The `ENTRA_REQUIRED_ROLE` app role is no longer needed
   for this.
2. **WAF**: SQLi and rate rules still count only (`waf_new_rules_block =
   false`); zero matches before opening. Read the counts after 3-5 school
   days of real users (scanners test the block rules; only real use shows
   false positives), then decide on blocking. Counts 2026-11-24 to 11-30:
   rate rules none; `SQLi_QueryArguments` matched 2 of about 29
   `GET /api/auth/entra/callback` requests, both the owner's own sign-ins
   (a false positive, probably the long random `code`; query strings are
   redacted in the WAF log). Blocking as is would refuse some Microsoft
   sign-ins: exclude that rule for the callback path in `waf.tf` first.
   The callback only passes the code to Microsoft, never to SQL. Also
   2026-11-30: scanner bursts (`.php`, `.env` probes) twice set off the
   blocked-requests alarm; all blocked or answered with the app page,
   nothing reached. Students' job submissions and roster imports are
   the next likely false positives to watch.
3. **GuardDuty**: owner to decide (Terraform switch `enable_guardduty`).
4. Route 53 Resolver query logging for job subnets (not done).
5. Entra client secret: get its expiry date from IT; the value was seen
   in an assistant session on 2026-11-24 (rotate if policy requires).
6. Flaky test: `zz-small-fixes` (admins demoting each other at once)
   sometimes gets a 500, on `main` too.

## Next up (as of 2026-11-07; done items marked since)

-9. ~~**Deploy hardening**~~ (PR #47, merged, applied and live
   2026-11-16: servers on the pinned Node, sandboxed backend, root-owned
   deploy clone, SSM `deployed-commit` written by `deploy.sh`). `deploy.sh` resolves
   the branch to a commit SHA once and every step uses it; the SHA is written
   to SSM `/talon/demo/deployed-commit` (created in `deploy.tf` with the
   value ignored by Terraform) after all servers have it, and a replacement
   server deploys that commit, not the tip of `main`. Servers install with
   `npm ci --ignore-scripts` (the frontend build and backend tests pass
   without install scripts; only esbuild's check and macOS `fsevents` have
   one). `talon-configure` and `db-bootstrap.sh` no longer take their script
   from the `talon` user's checkout: root fetches into its own clone
   (`/var/lib/talon-deploy/repo.git`) and runs the script from there at the
   recorded commit (`talon-repo-script`). First-boot downloads: Node is a
   pinned tarball with a SHA-256 check instead of the NodeSource `curl | bash`
   (`/usr/local/bin/node`), the CloudWatch agent is a pinned version with a
   SHA-256 check; the aws-cli snap is still installed from the store without a
   pinned revision (snapd verifies it; `AWS_CLI_SNAP_CHANNEL` can hold a
   channel). The RDS CA bundle is still fetched from AWS's trust store URL
   unpinned (it is public and rotates). `talon-backend` is sandboxed
   (`ProtectSystem=strict`, `ProtectHome`, kernel protections,
   `RestrictSUIDSGID`, `LockPersonality`; writable: `/tmp`, `/var/lib/talon`,
   `/opt/talon/backend/data`). All but the deploy.sh part reached servers
   through the instance refresh that `terraform apply` started (user data
   changed).
-8. ~~**Servers can no longer change the schema or the secrets**~~ (PR #46,
   merged, applied and live 2026-11-16: a server signs in as `talon_app`
   and is refused as `talon_migrate`; migrations run from the laptop). The web role's
   `rds-db:connect` is for `talon_app` only and `DATABASE_MIGRATE_URL` is gone
   from `talon.env`, so code running as the service cannot run DDL. Migrations
   run from the operator's laptop: `deploy.sh` opens an SSM port forward
   through a web server to RDS (`infra/scripts/rds-tunnel.sh`), signs in as
   `talon_migrate` with your own SSO credentials (IAM token, TLS
   `verify-full`), and runs `npm run db:migrate` from a clean export of the
   exact commit being deployed, before any server changes. `talon-deploy` on
   the servers builds and restarts only; first boot no longer migrates.
   Other schema-owner scripts (`db:create-admin`, `db:wipe`, ...) run the same
   way: `infra/scripts/db-run.sh -- npm run db:create-admin --workspace
   backend -- --username ...`. Row-only scripts that need the app's secrets
   (`db:unlock`, `db:rotate-credentials-key`) still run on a web server as
   the service. The web role can read `session-secret` and `credentials-key`
   but no longer write them (no `PutParameter`, no KMS encrypt): a new
   environment creates them once with `infra/scripts/secrets.sh init`
   (existing values are never replaced). Backend: `DATABASE_CONNECT_HOST` /
   `DATABASE_CONNECT_PORT` send the connection through the tunnel while the
   real RDS name still signs the token and is checked in the certificate.
   Changing `web_user_data.sh.tftpl` rolls the servers one at a time
   (instance refresh); the data is untouched. Needs: your SSO identity must
   allow `rds-db:connect` as `talon_migrate` (AdministratorAccess does).
-7. **Test review, second pass** (merged, PR #19, deployed 2026-11-07): more tests (role changes
   mid-session, admin unlock and the throttle window, expired and tampered
   sessions, what a teacher sees after a student leaves or a class moves or
   is archived, provider outages leaving links alone, a final ledger check,
   `formatDollars`, job statuses against the database, client URLs and
   401s, progress edge cases) and test fixes: regression jobs clone from
   local fixture repos instead of github.com, roster tests count from the
   database, `zz-management` uses its own admin, budget and throttle tests
   clean up after themselves. Two small UI fixes: an end line without an
   exit code no longer reads "Exited with code undefined", and
   `formatDollars` shows a dash for blanks and booleans.
-6. **Test review fixes** (merged, PR #17, deployed 2026-11-07): a review of the automated tests found six bugs, fixed with
   tests: the repo browser's GitHub-failure fallback served one user's
   cached private-repo listing to another (now only to the user who loaded
   it); upper-case user ids in admin routes slipped past the self checks
   and session revocation (ids are lower-cased); `..` was accepted as a
   repo owner/name (`isRepoSegment`; `/tree` checks names like
   `/branches`); a finished EC2 job was relabelled "Time limit exceeded"
   (or "cancelled") on a later look (only the job's own `status.json`
   replaces a stored result; cancelling a finished job is 409); a changed
   password was stored untrimmed but login trims; a stray `%` in a pasted
   GitHub URL threw. New regression cases and Postgres cases also cover
   cross-class allocations, sessions ended by password changes and resets,
   EC2 cancel refunds, parallel submits against a budget, file access by
   non-owners, OAuth state checks, tokens out of responses and cross-user
   Drive items. A 502/504 on cancel, hide, unhide or disconnect now says
   the change may have been made (as submit and the admin writes did).
   Accepted, not fixed (decided 2026-11-07): cancel racing a launch (small
   window, the reconciler cleans up), the client taking a non-JSON 200 as
   success (nginx sends all of /api/ to the backend), loose budget amount
   parsing (`"0x10"`, `"1e2"`; teachers and admins only, within limits).
-5. **EC2 launches in the background** (merged, PR #13,
   2026-11-07): submit now answers as soon as the job is reserved (checks,
   source access, budget, limits); fetching the code (clone or Drive copy),
   packing, the S3 upload and RunInstances run in the background on the
   same web server (`services/ec2Jobs.js` `startEc2Job` / `runEc2Launch`).
   Each step is saved as the job's launch progress (migration 013,
   `jobs.launch_progress[_at]`) and shown in the Jobs page's first step.
   Before, a big Drive folder could outlast the 180 s nginx/ALB timeout.
   Cancel while preparing finishes the job in the database (refund), so it
   works whichever server gets it; the launcher checks before
   RunInstances. The reconciler fails and refunds a launch with no
   progress for 10 minutes (the server preparing it restarted, e.g. a
   deploy). This is the first half of item 1 (queue): the background work
   can move to a queue worker later with the same API and UI.
   EC2 jobs are **running** from submit (preparing and a pending instance
   included; PR #15): to the student Talon is already
   working on them, and the Jobs page opens on Running. "Queued" is left
   for jobs waiting their turn (the local runner's queue, later the
   capacity queue).
-4. **Google Drive live on the box** (2026-11-07): `main` deployed
   (`--keep-data`, migration 012), `infra/ec2/google.tf` applied (3 SSM
   settings + read policy, no server replaced), client secret set by hand;
   connecting Drive through the tunnel works. New
   `infra/scripts/secrets.sh` (PR #12): list SSM
   parameters by name (values never shown), `set` (typed hidden, or
   `--from-file`) and `rm` by-hand secrets; refuses Terraform-managed ones
   and `session-secret` / `credentials-key`. Lesson: a mistyped client
   secret gave `invalid_client`, and the servers kept the bad value until
   restarted; the same PR makes Google `invalid_client` and GitHub
   `incorrect_client_credentials` reload settings on the next attempt.
-3. **Google Drive connection** (2026-11-06, merged as PRs #9, #10; live,
   see -4): provider `google_drive` (OAuth with `drive.readonly` because
   a folder picked under `drive.file` comes without its contents; refresh,
   revoke; the Google Picker in the Connections card chooses what Talon
   may read, kept in `connection_items`, migration 012). Uses a personal Google Cloud project (External,
   Testing) for now; an LCPS Internal project later. Local
   dev: `GOOGLE_*` in `backend/.env` (see `.env.example`). Box:
   `infra/ec2/google.tf` (SSM settings and read permission; applied 2026-11-07)
   plus `google-oauth-client-secret` by hand. Merged (PRs #9, #10).
   **Jobs from Drive** (PR #11,
   2026-11-07): a `drive` source copies the chosen folder only; the New Job
   form has a built-in file browser for GitHub and Drive (the Repo Browser
   panel is gone); the local runner takes non-git sources. Notebooks
   (`.ipynb`) cannot be entry scripts yet. Details:
   `docs/connections-and-sources-plan.md`, steps 2 and 3.
-2. ~~**Connections and sources**~~ merged (PR #8) and deployed to the box
   with `--keep-data` 2026-11-06 (59 jobs and 1 GitHub link converted;
   GitHub reconnect checked on the box). Plan and source of truth:
   `docs/connections-and-sources-plan.md` (local). The GitHub panel is now
   **Connections** (one card per provider; GitHub the only one so far;
   `#github` still opens it). Backend abstractions for more providers and
   sources: `src/connections/` (generic token store, provider registry,
   `/api/connections/...`; GitHub's routes stay at `/api/github` because
   the GitHub App has that callback registered), `src/sources/` (source
   registry; git fetcher for any host, records the commit; snapshot packer
   with the safety rules), `src/storage/keys.js` (`users/<id>/...` layout
   for future uploads and home folders). Migration 011: `connections`
   replaces `github_accounts` (rows copied, still decrypt), `job_inputs`
   holds each job's code input (`jobs.repo`/`branch` moved into it, plus
   the snapshot sha256/size and commit for EC2 jobs), `source_label` on
   jobs and results, `reporting.jobs` rebuilt (`source_type`,
   `source_label`, `repo`, `branch`, `commit`, `input_bytes`). Tested:
   backend, Postgres (new cases for all of the above) and frontend tests;
   on local dev the migration ran over 50 jobs and a GitHub link, the link
   still listed its repos, a submitted job recorded its source. Next:
   Google Drive (personal Google Cloud project first, LCPS Internal project
   later; see the plan). Deploying needs migration 011 on RDS (`deploy.sh`
   runs it; Grafana's grants on the rebuilt view are re-applied by the
   migration).
-1. **Grafana on a laptop** (branch `grafana`, 2026-11-06): `infra/grafana`
   (Docker, dashboards as generated JSON, overview plus web server, job,
   student and request drill-downs). Migration 010 adds read-only
   `reporting` views; `db-bootstrap.sh` adds role `talon_grafana` (IAM
   sign-in, SELECT on those views only). Live on RDS 2026-11-06: apply with
   `db_bootstrap = true`, deploy `grafana --keep-data` (migration 010),
   `db-bootstrap.sh`, apply with `db_bootstrap = false`. All Postgres panels
   checked against RDS; the role cannot read tables, write, or run past 10 s.
   The box runs branch `grafana`, which has `gateway-timeouts` merged in
   (that branch was on the box before). That apply also moved the GPU job
   template to AWS's new PyTorch DLAMI (published 2026-11-06; launch
   template version 10) and its AMI allow-list. (GPU jobs on the newer
   DLAMIs have run since, e.g. job 1136 on g4dn 2026-11-16; both job images
   are pinned since 2026-11-17, see "CPU job image".)

0. ~~**Web tier phase 3**~~ done and merged 2026-11-05: Auto Scaling group
   of two web servers (1a, 1b) behind an internal ALB, reached through the
   SSM tunnel; all checks pass. Details under "Later: two web servers",
   "Phase 3 as built". Next web tier step is going public (ALB + WAF, item 5).
0b. ~~**Infra cleanup**~~ done and merged 2026-11-05 (`infra-cleanup-2`): legacy
   code and resources removed after three design iterations. `infra_2/` (old
   EKS design) deleted; backups bucket, its KMS key and `backups.tf` removed;
   CloudWatch agent's SSM State Manager associations removed (the agent is
   installed and configured by `infra/server/configure.sh`, at first boot and
   every deploy; config changes reach servers with the next deploy); nginx
   site written only by `configure.sh`; job VPC/subnet override variables
   gone; GPU template a single resource; web role keeps only the
   `ec2:DescribeInstances` describe permission; old `jobs/<id>` folder
   fallback removed (job_boot.sh and backend: a job without its own folder is
   refused); `check-launch-policy.sh` uses `run_ssm`; monthly budget 150 USD,
   standard vCPU alarm 46; unused outputs removed; README rewritten.
   Verified: both servers rebuilt from first boot alone (nginx site, JSON
   logs, CloudWatch agent, no dpkg lock errors); `check-launch-policy.sh` all
   ok; `job-1053` ($0.01, CPU template v12) wrote only its own folder.
   infra_2's old bootstrap state listed `talon-dev-terraform-locks`
   (DynamoDB), `alias/talon-dev-tfstate` (KMS) and a `talon-dev-tfstate-*`
   bucket in another account (not LCPS; not checked: personal session
   expired). If they still exist they are orphans.
0c. ~~**Zone resilience**~~ done 2026-11-05 (branch `multi-az`): RDS
   Multi-AZ (standby in the other zone; converted online with
   `-var db_apply_immediately=true`) and a NAT gateway plus app route table
   per zone, so a single-zone outage leaves the site, job launches and
   GitHub working. About +$47/month at list price.
   Failover tests 2026-11-05 (probe every second through the tunnel):
   - Forced RDS failover, first run: RDS switched in 54 s, but pooled
     connections to the old primary hung (no RST), the site was down about
     2.5 minutes, and the ALB's database-aware health check got a healthy
     server replaced. Fixed on branch `db-failover` (merged, 7973cb7): pool
     `query_timeout` 15 s (a timed-out query's connection is discarded),
     TCP keepalive after 10 s, `withTransaction` and the advisory lock
     discard a connection that failed a query; the ALB checks
     `/api/health/live` (app up, no database); `/api/health` keeps the
     database check and a 30 s background check logs outages.
   - Second run: site unavailable 62 s, back 13 s after RDS finished; no
     server replaced.
   - Backend stopped on one server (10 s x 2 health check): about half the
     requests failed for 20 s (was 44 s at 15 s x 3), none after; the group
     replaced the server, healthy 4 minutes later.
   - Seen during a failover restart: RDS reported the db.t4g.micro
     "critically low on memory" and lowered shared_buffers. Resized to
     db.t4g.small the same day (branch `db-small`): the apply took 13 min,
     users saw 70 s of errors (one failover), no server replaced. RDS also
     lists a pending system update; it applies in the Sunday maintenance
     window as a failover (about a minute).
0d. ~~**CI**~~ done 2026-11-05 (PR #1): GitHub Actions runs the backend,
   Postgres and frontend tests and the build on every push and pull request
   (Postgres 16 service container, no AWS access, about 70 s). `main` is
   protected: pull requests only, the `test` check required on an
   up-to-date branch, enforced for admins. Still open: deploys from GitHub
   through an OIDC role (`deploy.sh` migrates from a laptop as
   `talon_migrate`, so this needs a design); later, `terraform plan` on
   infra PRs.
**Direction (2026-11-07): AWS Batch** is the planned next step for job
execution, replacing the web servers creating EC2 instances directly (plan:
`docs/talon-batch-plan.md`, local only). Until then the EC2 path gets bug
fixes only. Items 1 and 2 below describe the current EC2 path.

1. **Job queue with launch retries** (step 5 without Spot): a launch with no
   capacity waits and retries instead of failing; also gives overnight jobs.
   Plan it together with "Limiting launch exposure" below: the near-term
   choice there (a launcher Lambda fed by SQS) changes where the queue lives.
   A Postgres queue (`FOR UPDATE SKIP LOCKED`, `not_before`) stays possible
   for the web server's own bookkeeping; job instances must never reach
   Postgres.
2. ~~**Baked CPU AMI**~~ _(done 2026-11-10: `image.tf`, EC2 Image Builder; see
   "CPU job image" below.)_
3. Downloaded data in "changed files": hidden paths (`.cache/`, `.git/`,
   dotfiles) are skipped since 2026-11-05 on both runners (job template
   v11, checked with `job-1052`). `data/` is still saved: how to handle
   downloaded datasets (skip `data/`? `.talonignore`?) is open.
4. Test g6e.2xlarge on the box when it has capacity. GPU machines are open
   to students (`ec2_gpu_admin_only = false`, the Terraform default since
   2026-11-04; changing it rolls the web servers).
5. ~~Not code: decide exposure and subnet for ALB/WAF.~~ _(Done: web
   servers in private app subnets; the public ALB served an allow-list from
   2026-11-15 and the whole internet since 2026-11-24.)_

## Running now

| Item | Value |
|---|---|
| AWS account | LCPS member account (profile `lcps`, SSO AdministratorAccess) |
| Region | `us-east-1`, Talon VPC `10.20.0.0/16` (`network.tf`): web servers in app subnets 1a/1b behind an internal ALB (private, out via a NAT gateway in each zone), RDS Multi-AZ in data subnets 1a/1b, jobs in public jobs subnets 1a-1d |
| Web servers | Auto Scaling group `talon-demo-web` (`web.tf`): two t4g.small, Ubuntu 24.04 arm64, one per zone, from launch template `talon-demo-web`; tagged `Component=web`. Internal ALB `talon-demo-web` (`alb.tf`), health `GET /api/health/live` (app up, no database) every 10 s, unhealthy after 2 |
| Elastic IP | None for the web servers (private). One per NAT gateway (1a, 1b) |
| Inbound access | **https://talon.lcps.org: since 2026-11-24 the internet-facing ALB `talon-public` admits the whole internet** (`public_alb_ingress_cidrs = ["0.0.0.0/0"]`). HTTPS:443 with an ACM certificate (`cert.tf`, `https.tf`; TLS 1.2 and 1.3), HTTP:80 redirects to HTTPS, WAF web ACL in front (`waf.tf`). Operators can still use `tunnel.sh` (SSM port forward through a web server to the internal ALB, or with `TALON_ALB=public` to the public one). Admin access to servers: SSM Session Manager only |
| Runtime | Node 24 LTS (pinned tarball, `/usr/local/bin/node`), nginx (port 80 -> static `frontend/dist`, `/api` -> `127.0.0.1:5174`), systemd `talon-backend`. Postgres 16 on RDS `talon-demo` (`db.t4g.small`, Multi-AZ since 2026-11-05, TLS, IAM sign-in as `talon_app`; migrations as `talon_migrate`, run from an operator's laptop, not from the servers). `EC2_JOBS_ENABLED=true` |
| Deployed | `main`, unless `deploy.sh <branch>` put a test branch on the box (normally tested before merge; the branch may stay until the next deploy since it equals `main` after the PR). `infra/scripts/status.sh --deep` shows the commit, template versions and drift |
| Approx cost | ~$195/month at list price, not read from the bill (Cost Explorer shows less: LCPS Savings Plans and discounts): two web servers ~$24 + EBS ~$3.20, internal ALB ~$17, public ALB ~$17 + LCUs, WAF ~$13 (web ACL $5 + $1 per rule, 8 rules) + $0.60 per million requests, two NAT gateways ~$66 + traffic, RDS db.t4g.small Multi-AZ ~$51, KMS key ~$1, logs/flow logs/alarms/S3/SNS small. Plus job instances, billed per second and charged to budgets |
| Other AWS resources | SSM parameters under `/talon/demo/`, KMS key `alias/talon-demo-secrets`, SNS topic `talon-demo-alerts` (email subscribed and confirmed), CloudWatch alarms (`monitoring.tf`: disk, backend errors, unknown job instance, failed logins, GPU and standard vCPUs; `alb.tf`: healthy hosts, ALB 5xx; `public_alb.tf` and `waf.tf`: the public ALB's unhealthy hosts and 5xx, WAF blocked requests), CloudWatch agent on each web server (installed and configured by `infra/server/configure.sh`; logs in `/talon/demo/{backend,syslog,nginx-access,nginx-error,bootstrap}`, 90 days, backend 365; metrics in `Talon/Server`), saved Logs Insights queries `Talon/*` (`log_queries.tf`), S3 state bucket (`infra/state`), jobs bucket, job role, security group and CPU/GPU launch templates (`jobs.tf`), CPU job image pipeline (`image.tf`), WAF web ACL `talon-public-waf` (`waf.tf`), ACM certificate for `talon.lcps.org` (`cert.tf`), Entra and Google settings in SSM (`entra.tf`, `google.tf`), CloudTrail trail `management-events` (adopted), SSM session logs and job-subnet flow logs (`logging.tf`), 2 AWS Budgets alerts (`alarms.tf`: 150 USD a month, 10 USD a day) |
| Root volume | 20 GB gp3, encrypted with the default AWS-managed EBS key (the architecture doc asks for a KMS key; not changed) |
| OS patching | `unattended-upgrades` enabled on the box (checked) |
| Terraform state | S3 `talon-tfstate-<account id>` (versioned, locked); `infra/state` stack's own state is local and tiny |

## How to use

The site: https://talon.lcps.org (Microsoft sign-in). Only admins may sign
in with a Talon password (break-glass), at https://talon.lcps.org/?password;
the server refuses everyone else's password (`auth/passwordPolicy.js`).

```bash
aws sso login --profile lcps     # when credentials expire (usually daily)
infra/scripts/tunnel.sh          # then open http://localhost:8080 (internal ALB; GitHub/Drive connect only work on talon.lcps.org)
TALON_ALB=public infra/scripts/tunnel.sh 8081   # the internet-facing ALB (testing)
infra/scripts/deploy.sh          # migrate from this laptop, then deploy origin/main (push first); data is never touched
infra/scripts/deploy.sh B        # deploy branch B (--no-migrate skips the migration step)
infra/scripts/db-run.sh -- npm run db:create-admin --workspace backend -- --username you@lcps.org   # schema-owner scripts, via an SSM tunnel
infra/scripts/secrets.sh init    # new environment only: create session-secret and credentials-key
infra/scripts/shell.sh [id]      # shell on a web server (lists the others)
infra/scripts/db-bootstrap.sh    # RDS roles and grants (needs db_bootstrap = true)
infra/grafana/grafana.sh up      # Grafana on this laptop: http://localhost:3000 (infra/grafana/README.md)
```

The scripts find web servers by tag (`Project=talon`, `Component=web`,
`Environment=$TALON_ENV`, default `demo`; `common.sh`). `deploy.sh` deploys
to each server in turn (no reseed since go-live; `--keep-data` is accepted
and does nothing); `TALON_INSTANCE=<id>`
picks the server for `tunnel.sh`, `shell.sh` and `check-launch-policy.sh`.

Demo logins (see the main README) work only on local and test databases;
production disables demo accounts.

On the box:

```bash
sudo tail -f /var/log/talon/backend.log   # backend (JSON lines; not in journald)
sudo journalctl -u talon-backend          # service start/stop only
sudo tail -f /var/log/talon-bootstrap.log
sudo /usr/local/bin/talon-deploy [sha]    # no argument: the commit in SSM deployed-commit
cat /etc/talon/deployed-sha               # the commit this server runs
```

Key paths: app `/opt/talon`, config `/etc/talon/talon.env`, secrets
`/etc/talon/secrets.env` (loaded from SSM Parameter Store), service user
`talon`, root-owned clone for deploys and root scripts
`/var/lib/talon-deploy/repo.git`.


### Logs

Everything is in CloudWatch Logs (us-east-1), 90 days (`log_retention_days`;
the backend log 365, `backend_log_retention_days`; since 2026-11-24, was 30):

| Log group | What |
|---|---|
| `/talon/demo/backend` | Backend, one JSON object per line (`backend/src/utils/log.js`): `time`, `level`, `msg`, `event`, plus `requestId`, `userId`, `jobId`, `instanceId`... One `http.request` line per API call (method, path without query, status, `durationMs`) |
| `/talon/demo/nginx-access` | nginx access log, JSON (`talon_json`): `requestId`, `path` (no query), `status`, `requestTime`, `upstreamTime` |
| `/talon/demo/nginx-error` | nginx error log (text) |
| `/talon/demo/syslog` | Everything else: backups, deploys, systemd, kernel |
| `/talon/demo/bootstrap` | First-boot user_data log |
| `/talon/demo/jobs` | Job instances' boot logs (`job_boot.sh`, root's output, not the student's), stream `<job id>/<instance id>`, sent every 5 s and at exit. Last line: JSON `job.boot_summary` (result, exit code, boot/setup/run seconds, instance type). The same log is `jobs/<id>/logs/boot.log` in S3, uploaded every 3 s when changed and on every exit path; the student's `job.log` is in S3 only |
| `/talon/demo/ssm` | SSM session transcripts and Run Command output (deploys, `shell.sh`, `status.sh`), 365 days (`logging.tf`) |
| `aws-waf-logs-talon-public` | WAF log: every request that reaches the public ALB (cookies, authorization and query string redacted) |

Outside CloudWatch: job-subnet VPC flow logs in S3 `talon-demo-flow-logs-<account id>`
(365 days, with instance id) and the CloudTrail trail's bucket (log file
validation, versioning).

nginx passes its `$request_id` to the backend (`X-Request-Id`, also returned
to the browser), so one `requestId` finds both sides of a request.

- Follow live: `aws logs tail /talon/demo/backend --follow --profile lcps`
  (add `--filter-pattern '{ $.level = "error" }'`), or CloudWatch > Live Tail.
- Search: CloudWatch > Logs Insights > Queries > folder `Talon`: backend
  errors, trace one request, job history, user activity, job lifecycle,
  failed logins, slow requests, traffic by status, nginx 4xx/5xx, syslog
  problems, job boot log, job boot summaries, setup time by instance type,
  job boot problems. Set the placeholder (job id, user id, request id) and run.
- Event names (`event` field) are stable; alarms match them:
  `level = "error"` (backend errors), `ec2.instance_terminated` with reason
  `no job row` (unknown job instance), `auth.login_failed`/`auth.login_locked`
  (failed logins). Others: `auth.login`, `auth.logout`,
  `auth.password_changed`, `job.submitted`, `job.launch_failed`,
  `job.cancel_requested`, `job.finished`, `job.lost`, `ec2.*`, `github.*`,
  `admin.connection_unlinked`, `security.*`.
- Never logged: passwords, tokens, cookies, request bodies, query strings.
  Login failures do log the attempted username.
- How it is wired: `infra/server/configure.sh` (run as root by
  `talon-configure` at first boot and after every deploy, taken from the
  deployed commit) adds a systemd drop-in
  that sends backend output to `/var/log/talon/backend.log` (logrotate,
  14 days), the nginx `talon_json` format and the request id header. The
  agent config (which files go to which group) is in `monitoring.tf`; the
  same script installs the agent and loads that config. A replaced instance
  has all of this from first boot.

## Known limitations (demo mode)

- Users, sessions, budgets, GitHub credentials, jobs and results are in
  Postgres and survive deploys. Student jobs run on their own EC2 instance
  each (see "EC2-launched jobs"); their logs and output files are in the jobs
  bucket and expire after 30 days (`jobs_retention_days`), and they are not in
  the database backups. The local runner (on the web server, no isolation,
  `JOB_MAX_RUNTIME_SECONDS` default 30 minutes) is refused for everyone in
  production, admins included (`TALON_ALLOW_LOCAL_JOBS=true` overrides), and
  remains for development and tests.
- Job instances can reach the internet on 443 (students download datasets
  and models), so jobs are not network-isolated; the instance metadata
  service is blocked for the student user and no secrets are on the box.
  GuardDuty is not enabled (checked 2026-11-04: no detector; Terraform has it
  behind `enable_guardduty`).
- Fetching a job's code onto the web server is metered: a Drive download
  (single file or folder) is cut off at `TALON_MAX_INPUT_UNPACKED_BYTES`
  (1 GB) counted as bytes arrive, a single file is refused up front from
  its reported size, and a `git clone` is killed when its folder passes
  `TALON_MAX_CLONE_BYTES` (2 GiB; checked every `TALON_CLONE_SIZE_POLL_MS`,
  1 s). A student with `EC2_MAX_FETCH_FAILURES` (5) launches that failed
  while fetching within `EC2_FETCH_FAILURE_WINDOW_MINUTES` (15) gets a 429
  until the window passes (admins exempt). That count is in memory per web
  server: a restart clears it and the two servers count separately.
- Database backups are RDS's (automated, 7 days, point-in-time restore).
  A restore drill into a new RDS instance has not been done yet. Deletion
  protection and a final snapshot are on since go-live (`rds.tf`).
- Demo accounts have public passwords (they are in this repo). The demo
  seed refuses in production, and a production server disables any demo
  account at startup (since 2026-11-15; see "Going public").
- The public site is HTTPS only (HTTP redirects). The SSM tunnel and the
  internal ALB are still plain HTTP on port 80 (inside the VPC).
- Changing `web_user_data.sh.tftpl` (or anything in the web launch
  template) replaces the web servers one at a time on the next apply
  (instance refresh, no downtime, about 12 minutes for two; data in RDS
  stays).
- The local job runner executes `git clone` / `python3` directly on the host
  as the `talon` user, so jobs are not isolated. It passes only PATH, HOME and
  locale (not the server's environment) and sets `AWS_EC2_METADATA_DISABLED`,
  which stops AWS SDKs but not a raw request to the metadata service.

## To-do (in order)

Ordered so each item makes the next one easier. Items 1-10, 12 and 13 are
done; 11 needs other people.

**Foundation**

1. ~~**Postgres-only users**~~ _(done: SQLite code and files removed,
   Postgres is the only provider, tests run against `talon_test`)._
2. ~~**Login throttling per account.**~~ _(done; reworked: attempts are
   reserved atomically before the password is checked (table `login_throttle`,
   migration 014; `login_attempts` is no longer written). 5 attempts per
   username per client address (`req.ip`) per 15 min, then that address is
   refused even with the right password; separately 20 per username across all
   addresses, which only attempts from addresses still under their own limit
   count towards, so one address cannot lock the real user out. Change-password
   is limited to 5 attempts per user per 15 min. Tunable with
   `LOGIN_MAX_FAILURES` / `LOGIN_MAX_FAILURES_PER_USER` / `LOGIN_LOCK_MINUTES`;
   clear early with the admin "unlock" (Users: a locked-out user's row says
   "locked out" and the edit row offers Clear lockout with the end time,
   only then; `lockedUntil` in `GET /api/admin/users`) or
   `npm run db:unlock --workspace backend -- <username>` (clears every counter
   for the name). Relies on `trust proxy` (TALON_TRUSTED_PROXIES) making
   `req.ip` the real client. Trade-off: attackers on 4+ addresses can still
   lock a name for the window.)_
3. ~~**Keep the keys safe**~~ _(done 2026-10-25: `SESSION_SECRET` and
   `TALON_CREDENTIALS_KEY` are SSM SecureString parameters under
   `/talon/demo/`, encrypted with KMS `alias/talon-demo-secrets`, created by
   the box on first boot (since `split-migrate-role`: by an operator with
   `secrets.sh init`; the servers only read them) and NOT managed by
   Terraform, so replacing the instance keeps them. `talon-load-secrets` copies them to
   `/etc/talon/secrets.env` before each backend start. Production refuses to
   start without them. Do not delete the parameters: stored GitHub tokens and
   backups depend on them.)_
4. ~~**Nightly backups.**~~ _(done 2026-10-25: `pg_dump` at 03:15 UTC to a
   private, versioned, KMS-encrypted S3 bucket; 35 days of nightly dumps plus
   the first dump of each month for 12 months (variables in `backups.tf`);
   the instance can write/read but not delete. Weekly automatic test restore
   into a scratch DB. Sessions and login-attempt data are not backed up.
   Scripts are in `infra/backup/` and read their settings from
   `/etc/talon/backup.env`, so a separate Postgres server or RDS only needs
   `BACKUP_DATABASE_URL` (and `RESTORE_ADMIN_URL`). Helpers:
   `infra/scripts/backup.sh status|now|restore-test|install`.)_
   _Retired 2026-11-05 with the old box: RDS automated backups replace it.
   The scripts, alarms and server access went first; the bucket (demo-data
   dumps only), its KMS key and `backups.tf` were removed in the infra
   cleanup the same day._
5. ~~**Terraform state to S3**~~ _(done 2026-10-25: bucket from
   `infra/state`; `infra/ec2` uses it with `use_lockfile`; lock tested. The
   old local state files were deleted 2026-10-28.)_

**Data into Postgres** (nothing resets on deploy after these; first step
toward two servers)

6. ~~**GitHub credentials -> Postgres**~~ _(done: table `github_credentials`,
   one row per user id, AES-256-GCM with the key id stored per row and the
   owner bound into the ciphertext; rotation via
   `npm run db:rotate-credentials-key`. They are in the RDS backups, and are
   only readable together with the SSM key.)_
7. ~~**Jobs and results -> Postgres**~~ _(done: tables `jobs` and `results`
   owned by user id; status sync is row-level and idempotent; finishing a job
   stores its result and charges the owner's budget in one transaction, once
   per job; `JOB_RATE_CENTS_PER_HOUR` (default 0) sets the price, submits are
   refused at zero budget once it is above 0; `max_runtime_seconds`,
   `compute_type` and `hourly_rate_cents` are ready for EC2-launched jobs
   (price = instance type's on-demand rate, per-second, 60 s minimum);
   seeded demo jobs match the ledger; JSON files and `demoOwnership.js`
   removed.)_ For EC2 launches, reserving the maximum cost at launch and
   terminating at the time limit are done (see "EC2-launched jobs"); rates
   still come from a static table (`ec2Rates.js`), not the Pricing API.

**Frontend** (can move earlier if the demo needs polish)

8. ~~**Plan step 5 remainder (frontend polish)**~~ _(done: teacher roster is
   one section per class plus budget pool; money shown as dollars; students
   see their remaining budget in the header; the client-side owner filter is
   gone (the server scopes everything; a teacher viewing one student asks
   for `?owner=`); a teacher's student view is read-only (no submit, cancel,
   hide, repo or GitHub panels); the fake "g4dn.xlarge" header pill and the
   "GPU" column ("Compute" now, "Local" for web-server runs) are fixed.
   Checked in a real browser (local dev) as student, teacher and admin.)_

**Jobs on EC2**

12. ~~**Student jobs on their own EC2 instances**~~ _(done 2026-10-28, build
    order steps 1-3 in "EC2-launched jobs"; GPU, Spot and the overnight queue
    are steps 4-5, not started.)_

**GitHub**

13. ~~**GitHub App instead of personal access tokens**~~ _(done 2026-11-03,
    merged to `main`, deployed and verified on the demo box)_. Before this, a saved PAT was only used for API calls (repo
    list, browser); clones were anonymous, so private repos could be browsed
    but failed at the clone. Now: students **Connect GitHub** (install the
    AET-CS-owned Talon app on their account or a class org and pick repos).
    Their GitHub App user token (encrypted in `github_accounts`, migration
    006; `connections`, provider `github`, since migration 011, refreshed automatically, one GitHub account per Talon user) is the
    access check for the repo list, the repo browser and submit; a private
    repo is cloned on the web server with a one-hour, read-only installation
    token limited to that repo, passed to git through the environment (not
    the URL or `.git/config`), never sent to the job instance. Public repos
    still clone anonymously and need no link. No webhooks, so it works
    through the SSM tunnel. PAT table, endpoints, panel and import script
    removed; old backups still hold the (encrypted) PATs.
    Settings: SSM `/talon/demo/github-app-client-id`, `github-app-slug`,
    `public-url` (Terraform, `github.tf`, from tfvars) and
    `github-app-client-secret`, `github-app-private-key` (SecureString, made
    by hand with `alias/talon-demo-secrets`; README "GitHub App"). The backend
    re-reads them every minute while missing, so no restart and no instance
    replacement (user_data unchanged). The app `talon-link` exists
    (2026-11-03). Tested locally (dev server, :5173): install + connect, and a
    job on a private repo cloned and ran; GitHub does pass `state` back
    after an install. Gotcha: after an install GitHub returns to the app's
    *first* callback URL, so the server's own URL must be listed first (or use
    a separate dev app). Applied and deployed to the demo box 2026-11-03
    (`terraform apply`: three SSM settings and one IAM policy; secrets made
    by hand) and verified through the tunnel: connect, then an EC2 job on a
    private repo ran start to finish with live logs and a result download.
    The sign-in link asks GitHub for its account picker
    (`prompt=select_account`) so a student with two GitHub accounts, or on a
    borrowed computer, chooses deliberately; verified on the box (GitHub
    offers "sign in as <login>" or another account). The redesigned panel
    (one Connect button, repo list) and the one-GitHub-account-per-user
    check ("already connected to another Talon user") verified there too.
    Admin "Unlink GitHub (<login>)" on the user edit screen, and the admin
    user search matches GitHub logins (merged). A token GitHub rejects
    (revoked anywhere: disconnecting on one server revokes the app's grant
    for all of them) now unlinks instead of failing.

**Was blocked on others** (9 and 10 done; 11 still waiting)

9. ~~**Entra ID sign-in**~~ - _live since 2026-11-24 (see "Latest" above);
   access limited to an assigned list since 2026-11-30._ LCPS IT made the App Registration (tenant ID, client ID,
   secret) and limits sign-in to an assigned list of users. **The list is
   managed at the school**, not by a ticket to IT: a software toggle at
   school level selects the students, the selection goes to LCPS IT, and
   a script there updates the app's access list overnight. So a newly
   added student can sign in the next day, and someone removed keeps
   access until the next run. Whether staff (admins, teachers) must also
   be on the list is to confirm with a Microsoft sign-in. "Sign in with
   Microsoft" on the login page: OIDC authorization code + PKCE as a
   confidential client (`backend/src/auth/entra.js`; ID token verified with
   Node's crypto, no new dependency). Matching (`services/entraSignIn.js`):
   a linked Microsoft object id (`user_identities` provider `entra`) wins;
   else, by **verified** email only (the `email` claim with `xms_edov`
   true and no guest `idp`; never the UPN), the one user whose email or
   username is the address is linked, **only if that user is a plain
   student** (teachers, admins and users with no role are refused with
   `link-by-admin`; an admin links them with `npm run db:link-entra --
   --username <u> --oid <object id>` via `db-run.sh`; `--unlink` undoes);
   never a second Microsoft account per user (unique index, migration
   015); else a new student (`entra_auto_create = "off"` refuses
   instead). **IT must add the optional ID token claims `email` and
   `xms_edov`** or no first sign-in can match. Students whose first
   Microsoft sign-in created their account (no class, $0) see a "not in a
   class yet" notice; admins set them up in **Admin -> Not in a class**
   (several at once: class + optional starting budget each, an admin grant;
   `POST /api/admin/classes/:id/students`). Optional
   `entra_email_domains`. Passwords are for admins only once Microsoft is set
   up (`auth/passwordPolicy.js`; break-glass, the sign-in page shows the
   form only at `/?password`): the server refuses anyone else's right
   password like a wrong one (`auth.login_password_not_allowed` in the log),
   new non-admin users get no password, and Change password / Reset
   password are refused and hidden for them. Passwords stored before stay
   but are refused. Local development: `TALON_PASSWORD_SIGN_IN=all` keeps the
   demo logins (ignored when `NODE_ENV=production`). Settings: `entra.tf`
   (SSM `entra-tenant-id`, `entra-client-id`, `entra-auto-create`,
   `entra-email-domains`; `entra-client-secret` by hand). Logs:
   `auth.login` with `provider=entra`, `auth.entra_refused` (reason),
   `auth.entra_error`; in the "Failed logins" saved query (missing fields
   shown as "-", with the Microsoft object id for linking). Tested against a
   fake Microsoft (`tests/cases/auth-entra-sign-in.test.mjs`) and in the
   browser locally, and against the real tenant on 2026-11-24. Went live via:
   (1) secret into SSM by hand; (2) `entra_tenant_id`/`entra_client_id` in
   `terraform.tfvars`, plan, apply (adds SSM parameters and an IAM policy
   only, no server roll); (3) deploy the branch; (4) sign in with a
   real account. Open: the secret's expiry date (renew before it). The
   localhost:5173 redirect URI works (tested 2026-11-24).
10. ~~**ALB + WAF go-public**~~ - _done: HTTPS on `talon.lcps.org` with
    WAF since 2026-11-15 (allow-list), open to the internet since
    2026-11-24._ How it got there: **Step 1 done 2026-11-10:** the
    internet-facing ALB `talon-public` exists (`public_alb.tf`) but admits
    only the NAT gateways, so it is reachable through the SSM tunnel only
    (`TALON_ALB=public infra/scripts/tunnel.sh 8081`; direct requests from
    the internet time out). The web servers are already in private app
    subnets behind NAT, so the subnet decision is settled. **Step 1b
    (2026-11-13):** `talon.lcps.org` is a CNAME to `talon-public` (LCPS IT,
    GoDaddy zone) and the ACM certificate is requested (`cert.tf`, applied):
    pending until IT adds the validation CNAME (`terraform output
    public_cert_validation_records`; it must stay in the zone, ACM renews
    through it). **Step 2 (HTTPS), PR #33, applied 2026-11-13 once the
    certificate was issued:** `https.tf` waits for
    validation, adds the 443 listener (TLS 1.2 and 1.3), turns port 80 into a
    redirect except from our NAT gateways, and adds `public_alb_ingress_cidrs`
    (empty: still closed; the exposure decision is this one variable). Test
    through the tunnel with `TALON_ALB=public TALON_ALB_PORT=443`. Still to
    do after that: the exposure decision, WAF, the X-Forwarded-Proto check
    over HTTPS, `SESSION_COOKIE_SECURE` (it may break login through the
    plain-HTTP tunnel), removing demo users, creating the real admin (see
    "Going public" below). **All done; opened to the internet 2026-11-24.**
11. **Read-only AWS role** (`lcps-ro`) - ask the LCPS AWS admins.

**Housekeeping**

- ~~Delete the deactivated personal IAM access keys, `~/.aws/credentials-bk`
  and the old local Terraform state copies~~ _(done 2026-10-28; the personal
  user has no access keys, it signs in with `aws login`.)_
- Term end: return leftover teacher pool money. With the money model (PR
  #64, deployed 2026-11-25) an admin's Subtract on a pool moves the money
  back to the School account; a one-click "return all pools" is not built.

## Probably to do (not scheduled)

Ideas worth doing that are not in the ordered list yet. Move one up into
"To-do (in order)" when it is scheduled. Most come from the EC2 runner
security review (2026-11-07), listed roughly in the order it suggested.

Done items below (marked done) are merged, applied and live; they stay
for the record until the next cleanup.

- **Limit job file downloads** (CodeQL alert #3, dismissed 2026-12-18 as
  "won't fix" with this follow-up). `GET /api/jobs/:id/files/download`
  streams job output from S3 through the web server, NAT gateway and ALB,
  with no per-user limit (the WAF has no GET limit, by design). A signed-in
  user or stolen session looping a big file costs data transfer, nothing
  worse (visible jobs only). Fix: a per-user limit in the app (a few at
  once, a cap per minute), or better, redirect to a short-lived presigned
  S3 URL so files skip the servers. Alert #8 (`/connect`, cheap redirect)
  was dismissed the same day with no follow-up.
- **Cap the job log; read it with a byte range** (review #3, availability).
  _Done: server half PR #36 (deployed 2026-11-16), instance half PR #49
  (applied 2026-11-17, job template v20, GPU v18; tested on real CPU and
  GPU instances first)._ Server half (branch `job-log-cap`): `getLogs`
  (`ec2ExecutionAdapter.js`) now takes a byte offset as its cursor and reads
  at most 512 KB per poll with ranged GETs (a first view of a big log gets
  the first 128 KB, a "not shown" note and the latest 512 KB; lines are cut
  at 10,000 characters; `JOB_LOG_CHUNK_BYTES`, `JOB_LOG_HEAD_BYTES`,
  `JOB_LOG_LINE_MAX_CHARS`), and `status.json` and the like are read with a
  1 MB cap. Instance half (branch `job-log-cap-instance`): the student
  unit's stdout and stderr go to a root-only FIFO (`/run/talon-job.fifo`)
  read by `talon-logcap` (root, outside the unit, written by `job_boot.sh`).
  It copies the first 10 MiB to `/tmp/job.log` live, then adds a note line,
  keeps only the latest 10 MiB in memory and appends it at the end after a
  "N MB of output not kept" line (`LOG_HEAD_BYTES`, `LOG_TAIL_BYTES`). The
  supervisor stops it (stop file, 60 s limit) after the unit ends and before
  the "job ended" lines and the final upload. If the FIFO or the capper
  cannot be set up, the old `append:` properties are used and the boot log
  says WARNING (job uncapped). Lines root writes during the job (egress
  note) land among the head, not after the tail.
- **Billing times are the web server's, not the job's** (done 2026-11-16,
  PR #40, deployed). A job instance can write its own
  `status.json`, so the bill no longer reads times from it. Start: EC2's
  launch time (saved in the execution ref; AWS bills from there too). End:
  when S3 stored the terminal `status.json` (or the cancel marker), capped
  at now, never before the start; `updated_at` is only shown
  (`reportedAt`). A missing or backwards end is billed up to the moment the
  server looked; the total is capped at the time limit plus the boot
  allowance (`billedDurationSeconds` in `jobSync.js`). The settled key is
  `status:<end time>` and a stored `status:` result is not replaced, so
  rewriting `status.json` later changes nothing. Remaining: a job can still
  write a terminal status early to stop its own bill (its instance is then
  terminated by the reconciler, so it does not keep computing for free).
- **Outbound data quota per job** (done: PR #45, applied 2026-11-16, job
  template v19, GPU v17; no new image). The budget covers instance time,
  not data sent to the internet (about $0.09/GB). `job_boot.sh` now adds an
  iptables chain `TALON_EGRESS` for the `student` user only (loopback
  exempt, root's S3 upload not matched): `-m quota` lets packets through
  until `job_egress_quota_mb` (variable, default 5120 MB, 0 = off; passed
  as the `talon-egress-mb` instance tag on both launch templates) is used
  up, then a REJECT rule with comment `talon-egress-over`. A watcher
  (`egress_watch`) sees that rule's counter, writes a line to the job log
  and kills the student unit; the job ends `failed` with the message
  "outbound data limit reached". Downloads barely count (only ACKs go
  out); DNS counts a little. If the rules cannot be set the job runs
  without the limit and the boot log says so. IPv6 is not covered (the
  instances have no IPv6 route). Traffic to S3 through the gateway
  endpoint counts like any other.
- **Attribution and network audit** (review, auditing). AWS abuse reports
  give an IP and a time, and job public IPs change per launch: record each
  instance's public IPv4 in the boot summary and `executionRef` (not done;
  the flow logs below carry the instance id, which CloudTrail ties to the
  launch).
  _Done 2026-11-24 (`logging.tf`):_ VPC Flow Logs on the jobs subnets to S3
  (`talon-demo-flow-logs-*`, 365 days, with instance id); the account's
  trail `management-events` (not an organization trail) adopted into
  Terraform with log file validation and bucket versioning; SSM session
  transcripts and Run Command output in `/talon/demo/ssm` (365 days);
  retention 90 days (backend log 365, was 30). Still open: Route 53
  Resolver query logging.
  Decide who may read these logs and for how long (students are minors),
  and say in the acceptable-use terms that jobs are monitored.
- **Narrow the job role** (review #4). `AmazonSSMManagedInstanceCore` is
  dropped from the job role (PR #45, applied 2026-11-16; the job role has
  no managed policies now): it granted `ssm:GetParameter(s)` on `*`, and nothing uses SSM on
  job instances (the backend and `infra/scripts` only talk SSM to web
  servers; a job instance never accepts a connection). Consequence: the
  "admin shell on a job instance" idea (`aws ssm start-session`) needs the
  policy attached by hand first. Still to do: deny use of the role's
  credentials outside the VPC (`aws:EC2InstanceSourceVPC`; check the key
  name). Superseded for S3 by presigned URLs (below).
- **Keep job AMIs patched** (review #4). Done 2026-11-17: the CPU image is
  rebuilt with OS security updates on the 1st of each month, and both job
  images are pinned and switched on purpose after a smoke test (see "Job
  image updates" under "CPU job image").
- **DNS only through the VPC resolver; DNS Firewall** (review #5). The job
  security group allows port 53 to anywhere, so jobs can use any DNS
  server and send UDP 53 anywhere. Traffic to the Amazon resolver is not
  filtered by security groups (verify), so removing both DNS rules should
  keep DNS working and force lookups through the resolver, where Route 53
  Resolver DNS Firewall (AWS managed threat lists, tunnel and mining
  domains) and query logging apply.
- **Kill student processes before the final upload** (done: PR #45,
  applied 2026-11-16; real CPU and GPU jobs ran on it the same day). The student's code now runs in its own transient
  unit `talon-student-job` (slice `talon-student.slice`, started with
  `systemd-run --wait` from `job_boot.sh`: MemoryMax=90%, TasksMax=16384,
  NoNewPrivileges, RuntimeMaxSec=limit+60 as a limit the student cannot
  kill; `timeout` inside still gives exit code 124), so a `setsid` daemon
  dies with the unit when the job ends and cannot share the supervisor's
  cgroup. The upload no longer trusts the tree at all: `talon-upload` (a
  Python helper written by `job_boot.sh`, run by the 30 s loop and the last
  pass) walks with file descriptors, opens every file with `O_NOFOLLOW`
  (symlinks swapped in at any level are never followed), takes only regular
  files owned by the job user, and copies each into a root-only folder
  before `aws s3 cp` (what is counted is what is sent). Its accounting is
  one record per file under `/run/talon-upload`, named by a hash of the S3
  key, so a file name with `|` or a newline cannot confuse it and the
  500 file / 200 MB / 500 MB caps hold across passes (a file uploaded
  again counts once, at its latest size). The skipped-file count in the log
  now includes files skipped in the loop's passes too. Works on both AMIs
  (needs only python3, iptables and systemd 240 or later, already there).
- **Egress proxy with an allow list** (follow-up to the review). Jobs in
  private subnets, no public IPs; the job security group reaches only a
  Squid proxy (CONNECT allow list: PyPI, PyTorch, Hugging Face, Kaggle,
  GitHub) and S3 through the gateway endpoint; iptables lets `student`
  reach only the proxy; `run.sh` sets `HTTPS_PROXY`. Gives the allow list,
  a per-job log of every connection and its bytes, one egress IP for
  attribution, and blocks reverse tunnels. Design notes: one proxy per job
  zone (each in an Auto Scaling group of one, size as a variable; jobs use
  their own zone's proxy, so no cross-zone charges), stop when no EC2 job
  has been unfinished for 4 h and start at submit, never behind NAT and
  never on a web server. Rough cost (us-east-1 on-demand, 2026-11-07):
  c7gn.medium (3.125 Gbps baseline) $45.55/month always on, about $16 with
  stop-when-idle, plus about $6 for disk, IP and logs. Watch: Hugging Face
  rate-limits anonymous requests per IP.
- **Caches** (after the proxy, past about 20 jobs). A pip cache (devpi on
  the proxy, or CodeArtifact) and S3 staging for class datasets (a teacher
  uploads once; jobs read through the S3 gateway endpoint, skipping the
  proxy). This is also the open "large-file S3 cache" decision. Caching
  HTTPS in Squid itself (SslBump) is not worth it: per-tool trust stores
  and signed, expiring CDN URLs.
- **GuardDuty, and a separate AWS account for jobs** (review #1; needs LCPS
  IT). Jobs can reach the internet from the shared LCPS account, so abuse
  reports land on that account. `enable_guardduty` exists but is
  account-wide. A jobs-only account is the one fix that limits the damage
  to Talon.
- **Spot as an opt-in** ("cheaper, may restart"). RunInstances can ask for
  Spot today (`InstanceMarketOptions`); Batch adds automatic retries.
  Decide whether students pay for interrupted runs; class scripts rarely
  checkpoint.

- **Presigned S3 URLs for job instances, so jobs hold no AWS credentials**
  (from the EC2 runner security review, 2026-11-07). Today every job
  instance shares one role with S3 access to `jobs/*`; a student who gets
  root on a job box could use it (off the box too, until it expires).
  Instead the web server signs, per launch: GETs for `input/run.sh` and
  `input/repo.tgz`, PUTs for `status.json` and `logs/*` (reusable until
  expiry), and POST policies for `output/` and `changed/` (`starts-with`
  the job folder, `content-length-range` up to 200 MB). `job_boot.sh` uses
  curl with them instead of the AWS CLI (no more `snap install aws-cli` at
  boot). Jobs may run 24 h, so the URLs must not be signed with the web
  server's role: URLs die with the temporary credentials that signed them
  (a few hours). Sign with a dedicated IAM user (keys can sign for up to
  7 days):
  - Terraform: user `talon-demo-job-signer`, policy mirroring today's job
    role paths; a bucket policy deny for that user unless the request comes
    through the S3 gateway endpoint (`aws:SourceVpce`), so a leaked key is
    useless outside the VPC.
  - The access key is created by a script straight into SSM (SecureString
    on the secrets KMS key), never in Terraform state; the web server reads
    it at startup and only signs with it.
  - Rotation: two keys per user; switch signing to the new key, delete the
    old one only after the longest job (24 h) has passed.
  - On the box the URLs are bearer tokens: keep them in a root-only file and
    pass them to curl with `-K`, never on a command line (`/proc` shows
    command lines to every user).
  - The job role then keeps at most `logs:PutLogEvents` for the CloudWatch
    boot log (or drop that copy; `boot.log` is in S3), and loses the S3
    statements.
  - About a day of work plus a `terraform apply` and one real job run on the
    box to verify.

## CPU job image (2026-11-10)

CPU job instances boot from a custom AMI built by EC2 Image Builder
(`infra/ec2/image.tf`): Ubuntu 24.04 arm64 plus the AWS CLI (snap, held),
`python3-venv` and `python3-pip`, patched with `apt-get upgrade`, with
`/etc/talon-image-release` (`cpu-<version>-<date>`). `job_boot.sh` still
installs anything missing, so it runs on stock Ubuntu too; `job.boot_summary`
carries `imageRelease` (`stock` when absent).

- **Switch:** `cpu_job_image = "stock" | "baked"` (default stock; the demo's
  `terraform.tfvars` says baked). Rollback: set it to stock and apply.
- **Pipeline** `talon-demo-cpu-job`: monthly (`cron(0 6 1 * ? *)`), start
  condition `EXPRESSION_MATCH_ONLY`, build and test instances in an app
  subnet, tests fail the build. Start one by hand:
  `aws imagebuilder start-image-pipeline-execution --image-pipeline-arn <arn>`
  (output `cpu_image_pipeline_arn`). The AMI id is written to the SSM
  parameter `/imagebuilder/talon-demo/cpu-job` (Image Builder's service-linked
  role can write only under `/imagebuilder/`). Bump `cpu_image_version` when
  the component text changes (recipes and components are immutable).
- **Job image updates (pinned since 2026-11-17).** `cpu_job_ami_id` and
  `gpu_job_ami_id` in the gitignored `terraform.tfvars` pin both job
  templates; empty, they follow the SSM parameters above and move on any
  apply (the GPU template had moved through five DLAMI builds that way).
  Students get a fixed environment between switches: CPU is Ubuntu 24.04
  with Python 3.12 (an LTS keeps that version; PyTorch comes from each job's
  `requirements.txt`), GPU is the PyTorch 2.12 DLAMI (Python 3.13, CUDA 13).
  Monthly, after the CPU build on the 1st: `infra/scripts/job-image.sh
  status` (pinned vs newest, CPU and GPU), `job-image.sh test cpu|gpu
  <ami-id>` (smoke job: Python, pip in a venv, metadata block; GPU also CUDA
  and a PyTorch matmul; tagged `Component=manual-test`, folder deleted
  after), then put the id in `terraform.tfvars` and apply. Rollback: restore
  the previous id (keep that image until the next switch). Bigger moves (a
  new Ubuntu LTS, Python minor, PyTorch line) once a year in the summer,
  announced to students.
- **No lifecycle policy** on purpose: deleting images on a schedule could
  remove the one the template points at. Delete old AMIs and snapshots by
  hand, after checking that no launch template uses them.
- **Measured** (m7g.large, CPU job with a repo, `job.boot_summary`): stock
  boot 11-13 s + setup 38-45 s (about 50-58 s until the script runs); baked
  boot 25 s + setup 9 s (about 34 s). Setup fell by about 30 s but boot rose
  by about 12 s (a volume made from a fresh snapshot loads its blocks lazily).
- **User data is gzipped** (`base64gzip`, one local shared by both job
  templates): EC2's 16 KB limit applies to the stored bytes; `job_boot.sh`
  is about 16 KB raw and 6.8 KB gzipped.
- **Job machine metrics (2026-11-10, applied and verified):** image 1.1.0 adds the CloudWatch agent (AWS's managed component installs it;
  ours configures it: `Talon/Jobs` namespace, `mem_used_percent` and
  `disk_used_percent` every 30 s, InstanceId dimension, no logs section),
  the job role may `cloudwatch:PutMetricData` in that namespace only
  (`jobs.tf`), `job_boot.sh` stops the agent before power off, and the job
  and running-jobs dashboards get memory and disk panels. CPU jobs only; GPU
  jobs and stock-image jobs show no data. Plan:
  `docs/talon-cloudwatch-job-metrics-plan.md` (local). Verified with job-1131
  (r7g.large, cancelled after 8 minutes): memory and disk points every minute
  from about 40 s after launch, on the job dashboard; boot 25 s and setup
  10 s, unchanged. The disk metric also exists with path, device and fstype
  dimensions (the agent adds them); dashboards read the InstanceId-only
  series. A cancel keeps everything published so far and settles the ledger
  (charge, then a refund of the unused reservation).
- Plan: `docs/talon-cpu-image-plan.md` (local). Not done: the GPU image, a
  lifecycle policy, GPU use metrics.

## Going public: ALB + WAF (built; live since 2026-11-15, open since 2026-11-24)

Everything in this section is built: internet-facing ALB `talon-public`
with HTTPS on `talon.lcps.org` and a WAF, web servers in private subnets.
Still open: switching the newer WAF rules from count to block (see
"Latest (2026-11-24)"). The design notes below are kept for the record.

The ALB is for protection, not load.

| Layer | Provides |
|---|---|
| Shield Standard | Automatic L3/L4 DDoS protection (free; already applies to everything) |
| ALB | Only well-formed HTTP reaches the app; instance gets no public exposure; health checks; ACM TLS |
| WAF on the ALB | Rate limits (esp. `/api/auth/login`), IP reputation list, AWS managed rules (common exploits, known bad inputs), optional IP allow-list |
| App | Per-account login throttling (WAF only sees IPs) |

Alternative to price out: CloudFront + WAF with a VPC origin (no ALB).
Verify CloudFront VPC origin support for EC2 before choosing it.

### Decisions needed

1. ~~**Hostname.**~~ _(decided 2026-11-01: **`talon.lcps.org`**. Replaces the
   earlier candidates `talon.aet-cs.org` and `talon.academyofloudoun.org`.)_
   The `lcps.org` zone is on GoDaddy DNS (`domaincontrol.com` nameservers),
   so LCPS IT must add two records: the ACM validation CNAME, then a
   CNAME to the ALB (the apex cannot be a CNAME, but this is a subdomain).
   On 2026-11-01 neither the name nor any record for it existed (NXDOMAIN
   from both authoritative servers). Ask early, like the Entra app
   registration: IT lead time. The personal Lightsail `Nginx-1` is not
   involved.
2. **Exposure for the demo.** Open internet, or allow-list LCPS / known IP
   ranges at the ALB security group or a WAF IP set ("limited exposure").
   Allow-listing is the strongest single control while auth is new.
   **Decided and applied:** allow-list at the ALB security group
   (`public_alb_ingress_cidrs`, set in the gitignored `terraform.tfvars`;
   two entries as of 2026-11-16). **Opened to `0.0.0.0/0` on 2026-11-24**
   (the old entries are kept as a comment in `terraform.tfvars`). No ALB
   access or connection logs (decided 2026-11-24: WAF plus nginx logs cover
   requests); the WAF logs every request that reaches the ALB.
3. ~~**Instance subnet.**~~ _(Settled 2026-11-05: (b), private app
   subnets with a NAT gateway per zone.)_ (a) Keep it in a public subnet with **no inbound
   except port 80 from the ALB security group** - no NAT needed; or
   (b) private subnet per the architecture doc - requires a NAT gateway
   (~$32/mo + data) or VPC endpoints for SSM plus egress for apt / npm /
   GitHub. (a) is nearly as safe and simpler for the demo; (b) when moving
   into the LCPS VPC.

### Build list (Terraform in `infra/ec2`)

Done: 1 (`cert.tf`), 2 (`public_alb.tf`, `https.tf`; the ALB is in the
public subnets, servers stay private), 3, 4, 5 (`waf.tf`, see below), 6
(LCPS IT's CNAME). 7: decided against on 2026-11-24 (WAF and nginx logs
cover requests).

1. ACM certificate for the hostname, DNS-validated.
2. ALB in Talon's two public subnets (1a, 1b), HTTPS:443 listener with
   the ACM cert, HTTP:80 -> 301 to HTTPS. ALB security group: 443/80 from
   the allowed ranges.
3. Target group -> instance port 80 (nginx), health check `GET /api/health/live`
   (as on the internal ALB today).
4. Instance security group: inbound 80 **from the ALB security group only**.
5. WAF web ACL on the ALB: `AWSManagedRulesCommonRuleSet`,
   `AWSManagedRulesKnownBadInputsRuleSet`,
   `AWSManagedRulesAmazonIpReputationList`, a rate-based rule scoped to
   `/api/auth/login` (e.g. 20 per 5 min per IP), a general rate-based rule,
   optional IP-set allow-list. WAF logging to CloudWatch Logs.
6. DNS: CNAME/ALIAS for the hostname -> ALB DNS name.
7. ALB access logs to S3 (optional, useful for incident review).

### App / box changes that must ship with it

- ~~X-Forwarded-Proto through two proxies~~ (web tier phase 1, branch
  `web-tier-phase1`): `configure.sh` makes nginx pass on the ALB's
  `X-Forwarded-Proto` for requests from inside the VPC (`$scheme`
  otherwise), and sets `TALON_TRUSTED_PROXIES=loopback,<VPC range>` (read
  from instance metadata) so Express skips both hops.
- ~~`SESSION_COOKIE_SECURE`~~ (branch `go-live-cookie-waf`): production
  defaults to `auto` (`session.js`): the cookie is Secure whenever the
  request came over HTTPS (the ALB's `X-Forwarded-Proto`, trusted only from
  nginx and the VPC), so it is Secure on every public request (HTTP:80
  redirects) and sign-in through the plain-HTTP SSM tunnel still works.
- ~~WAF~~ (`infra/ec2/waf.tf`, same branch): IP reputation, known bad
  inputs, common rule set (`SizeRestrictions_BODY` counts only: roster
  imports exceed 8 KB), login rate limit per IP (`waf_login_rate_limit`,
  300 per 5 min, loose because schools share addresses; no general per-IP
  limit for the same reason). Logs in `aws-waf-logs-talon-public` (90 days since 2026-11-24,
  cookie and authorization headers and the query string redacted). Since
  2026-11-16 (branch `waf-and-alarms`), in COUNT mode until
  `waf_new_rules_block = true`:
  `AWSManagedRulesSQLiRuleSet`, a per-IP rate rule on `POST /api/jobs`
  (`waf_job_submit_rate_limit`, 300 per 5 min) and one on writes
  (POST/PUT/PATCH/DELETE under `/api/`, `waf_write_rate_limit`, 1500 per 5
  min); still no limit on GETs (job pages poll every 2 s). Capacity about
  1,155 of 1,500 WCU. Public ALB alarms (`public_alb.tf`: unhealthy hosts,
  ALB 5xx, target 5xx) and a WAF blocked-requests alarm (`waf.tf`,
  `waf_blocked_alarm_threshold`, 100 per 5 min). Body inspection stays at
  the fixed 8 KB limit for ALBs; larger bodies are only checked by the app.
- ~~**Security headers**~~ (PR #38, CSP enforced by PR #43, deployed 2026-11-16; HSTS confirmed over the public URL). Express: no
  `X-Powered-By`; `Cache-Control: no-store` and `X-Content-Type-Options:
  nosniff` on every `/api` response (`server.js`). nginx (`configure.sh`,
  re-applied each deploy): `nosniff`, `Referrer-Policy: same-origin`,
  `X-Frame-Options: DENY`, HSTS (30 days, no `includeSubDomains`, sent only
  when the ALB's `X-Forwarded-Proto` is https, so never on the internal ALB
  or the tunnel) and a Content-Security-Policy, **enforced since
  2026-11-16** after picking Drive files showed no report-only violations
  (`CSP_HEADER` in `configure.sh`; set it back to report-only to test a new
  third-party script or frame).
- ~~Per-account login throttling~~ (done, item 2).
- ~~**No demo users on a reachable server**~~ (PR #34, applied and the
  production database wiped once, 2026-11-15).
  Their passwords are public in this repo. `TALON_ALLOW_DEMO_SEED` is gone:
  the demo seed refuses whenever `NODE_ENV=production`, a production server
  disables any active demo account and deletes its sessions at startup
  (`demoUserCheck.js`, log event `security.demo_accounts_disabled`), and
  `deploy.sh` no longer reseeds. Go-live: `npm run db:wipe --workspace
  backend -- --yes-delete-everything` on one server (deletes all users,
  classes, jobs, links; refuses while EC2 jobs run), then create the admin.
- ~~Create the real first admin~~ (done 2026-11-15; a second admin 2026-11-17):
  `infra/scripts/db-run.sh -- npm run db:create-admin --workspace backend -- --username you@lcps.org`
  (random password, printed once; runs from your laptop as `talon_migrate`,
  the servers cannot).
- ~~Nightly `pg_dump` to S3~~ (done, item 4).

## EC2-launched jobs: design notes and build status

Student jobs now run on one EC2 instance each (build order steps 1-3 are
done and verified; see "Decided approach" below for the details and what is
left). The local runner (`localExecutionAdapter`, on the web server) remains
for development, the test suite and admins. The notes below record what we
know about AWS and the decisions behind the design.

### What is already in place

- `jobs.compute_type`, `jobs.hourly_rate_cents` (snapshot taken at launch;
  fractions of a cent are allowed), `jobs.max_runtime_seconds`,
  `jobs.cost_cents`, `jobs.execution_ref` (jsonb, put the instance id here).
- Finishing a job stores its result and charges the owner's personal budget
  in one transaction, once per job (ledger has a unique charge per job).
  Cost = `max(seconds, 60) x rate / 3600`, rounded up to a cent.
- Submits are refused (402) when the rate is above 0 and the budget is 0.
- Built: `ec2ExecutionAdapter.js` behind the same adapter interface
  (`start / getStatus / getLogs / listOutputFiles / cancel`), reserve-then-
  settle billing, and the reconciler (see "Decided approach"). The Kubernetes
  adapter stub has been removed.

### Verified against AWS docs (2026-10-25)

- **Billing:** EC2 Linux and Ubuntu are billed **per second with a 60 second
  minimum**, and only while the instance is in the **running** state (not
  pending, not stopped). EBS volumes are also billed per second (60 s
  minimum). So `seconds in running state x hourly rate` is what AWS bills for
  the instance. Boot, `user_data`, `git clone` and `pip install` time is
  billed: measure from the instance reaching *running*, not from the start of
  the training script, and decide whether students pay for setup time.
  ([instance-hour billing](https://repost.aws/knowledge-center/ec2-instance-hour-billing))
- **Rates:** the Price List API (`GetProducts`, service `AmazonEC2`) returns
  on-demand list prices, filterable by instance type, region, operating
  system and tenancy (the exact filter attribute names and values, e.g.
  `preInstalledSw`, `capacitystatus`, are from memory: confirm with
  `DescribeServices` / `GetAttributeValues` before coding). It is served from `api.pricing.us-east-1.amazonaws.com` and has **no VPC
  endpoint**, so the web server needs internet egress for it. Cache the
  rates (daily refresh is plenty) and snapshot the rate on each job. If we
  ever use Spot, the price differs per launch (EC2 spot price history).
- **vCPU quotas (checked in the LCPS account 2026-10-25, us-east-1):** G and
  VT 768, P 768, Standard 1152, DL 96, Inf 128, Trn 256 vCPUs. No increase is
  needed. (AWS's published defaults for a new account are 0 for GPU families
  and 5 for Standard; AWS raises quotas with usage, or LCPS raised them.)
  Spot quotas were not read (the call was rate limited). Re-check with
  `aws service-quotas list-service-quotas --service-code ec2 --profile lcps`
  before relying on a region or family we have not used. **These limits are
  far too high to act as a spending cap** (768 GPU vCPUs is roughly 190
  `g4dn.xlarge` at once), so the real caps must be Talon's own: per-job max
  runtime, reserve-then-settle, a per-user concurrent job limit, and an AWS
  Budgets alarm, plus an IAM/SCP condition limiting which instance types
  may launch.
  ([quotas](https://docs.aws.amazon.com/ec2/latest/instancetypes/ec2-instance-quotas.html))
- **Actual-cost reconciliation lags.** Cost allocation tags take up to 24 h
  to show on the Billing page and up to 24 h more after you activate them
  before Cost Explorer uses them, and activation is done in the
  **organization's management account** (LCPS IT owns it; this comes from one
  AWS solution page, so confirm with them). So Cost Explorer
  can reconcile (monthly: our computed totals vs billed totals, grouped by a
  `talon-job` tag), but cannot charge students in real time.

### Design decisions to make

1. **Reserve, then settle.** The ledger already has `charge` and `refund`
   kinds. Plan: at launch charge `rate x max_runtime`, at the end refund the
   unused part. A student can then never spend more than their budget, even
   with many parallel jobs. (Today's charge-at-end is only safe while the
   rate is 0.) Needs: allow the one-charge-per-job index to coexist with a
   refund row (it does: it only covers `kind = 'charge'`), and a per-user
   cap on concurrent jobs.
2. **Always terminate.** Use `terminate`, never `stop` (stopped instances
   still bill for EBS). Defense in depth: set
   `InstanceInitiatedShutdownBehavior=terminate` and make the job script end
   with a shutdown; run the script under `timeout` for `max_runtime`; and
   have the web server (or a scheduled sweeper) terminate any instance past
   its limit or whose job row is finished. Tag every instance
   (`talon-job=<job id>`, `Project=talon`, owner) and sweep for orphans.
3. **What counts as the end of a job.** Record our own timestamps (instance
   running, instance terminated) in the job row and use those for cost, not
   the training script's runtime.
4. **Isolation.** Student code is untrusted. Run it in its own subnet or VPC
   with no route to the Talon web server or Postgres, IMDSv2 required,
   egress limited to what jobs need (GitHub, package mirrors, S3). The
   instance role gets only that job's S3 prefix.
5. **Secrets to the instance.** Do not put a user's GitHub token in
   `user_data` (readable via instance metadata and `DescribeInstanceAttribute`).
   Fetch it at boot from a short-lived, job-scoped place (a one-shot SSM
   parameter or Secrets Manager secret the job role may read once), or clone
   on the web server and ship the code via S3.
6. **Control plane IAM.** The web server role needs `ec2:RunInstances`,
   `ec2:TerminateInstances`, `ec2:DescribeInstances`, `ec2:CreateTags`, and
   `iam:PassRole` for the job role only, restricted with conditions:
   allowed instance types, required tags on create, terminate only
   resources tagged `Project=talon`. Pricing: `pricing:GetProducts`.
7. **Logs, outputs, status.** Replace `backend/data/runs` with S3 (outputs)
   and S3 or CloudWatch Logs (logs); the instance reports completion by
   writing a status object, so no inbound connection to the instance is
   needed. The files/logs endpoints then read from S3. This also fixes
   "output lost when the web server is replaced".
8. **Capacity failures.** `RunInstances` can fail (`InsufficientInstanceCapacity`,
   quota exceeded). Keep the job `queued`, retry with backoff (or another
   AZ), fail it with a clear message after a limit, and never charge for a
   job that never reached *running*.
9. **Other costs not in the per-second compute rate:** EBS root volume,
   public IPv4 address (about $0.005 per hour each; avoid by launching into a
   private subnet with S3 and other endpoints), data transfer, NAT gateway if
   used. Either fold a small markup into the rate or accept the difference;
   the monthly Cost Explorer reconciliation shows how big it is.
10. **Account safety nets** independent of Talon: an AWS Budgets alarm on the
    account, an IAM policy limiting which instance types the web server may
    launch (the vCPU quotas are too high to help), and the 30 minute default
    max runtime.
11. **Keep the local adapter** for development and tests (the test suite
    relies on it) behind the same adapter interface.

### Decided approach for the first build (2026-10-26)

Where this differs from the architecture doc (v7), and why. Build steps 1-4
are done (below); step 5 (Spot, overnight queue) is not, and waits for the
AWS Batch direction.

**Changes from the doc**

- **S3 status file, not an HTTP callback.** The instance writes
  `status.json`, logs and outputs under `jobs/<id>/` in S3; the web server
  only reads. No inbound path to the web server and no per-job callback
  token (closes the "authenticated completion callback" gap).
- **Postgres is the queue, not SQS + DLQ, to start.** Job state is already in
  Postgres. A dispatcher claims queued rows with `FOR UPDATE SKIP LOCKED`; a
  `not_before` column gives overnight scheduling; capacity failures retry with
  backoff. Build it behind a small `enqueue / claim` interface so SQS can be
  swapped in later (message carries only the job id, Postgres stays the truth).
  Reason SQS is not worth it yet: per-user caps, budget reservation and cancel
  all need DB queries anyway, SQS adds a second place to keep consistent
  (enqueue can fail after the commit), and delays max out at 15 minutes.
- **No Docker / ECR / GPU in the first slice.** First slice is one CPU
  instance type on a stock Ubuntu AMI. Student code runs as an unprivileged
  user with the instance metadata service blocked for that user (iptables
  owner match). The web server clones the repo and ships it to S3, so no
  GitHub token goes near the instance. Docker, ECR images and GPU (`g4dn`
  first; check the current Deep Learning AMI name and SSM parameter before
  relying on it) come after the lifecycle works.
- **A background reconciler is required.** Today a finished job is only
  finalized and charged when someone loads it (`synchronizeJobFromExecution`
  in `jobs.js`). With real instances that would leave a finished instance
  billing. Every 30-60 s the reconciler describes running instances, reads
  each `status.json`, terminates finished or over-limit instances, finalizes
  through the existing path, and sweeps for orphans by tag.

**Build order** (each step shippable)

1. ~~Terraform in `infra/ec2/jobs.tf`~~ _(done and applied 2026-10-27)_:
   encrypted jobs bucket (30-day expiry, variable `jobs_retention_days`;
   **we may need longer retention** for class projects), job security group
   (no inbound; outbound 443 and 53 only), job instance role (SSM plus S3
   limited to `jobs/*/input|status.json|logs|output`), launch template
   (IMDSv2 required, tags readable, terminate on shutdown, encrypted root),
   `job_boot.sh` (runs `run.sh` as user `student` with the metadata service
   blocked for that user, under `timeout`, uploads, powers off), web server
   permissions (allowed instance types, template-only launch, IMDSv2 required,
   terminate only `Project=talon` + `Component=job`), monthly and daily AWS
   Budgets email alerts (account-wide, alerts only). VPC and subnets are
   variables (`job_vpc_id`, `job_subnet_ids`; removed 2026-11-05, jobs now use the Talon VPC jobs subnets). Outbound is open on 443 on
   purpose: students use kagglehub, Hugging Face and online datasets. Risk
   is bounded by the metadata block, no secrets on the box, the time limit
   and budget, and the 443/53-only group; GuardDuty is not enabled yet.
   Smoke test passed: a hand-launched job ran as `student`, metadata was
   blocked, log/output/status reached S3, and the instance terminated itself.
   From the web server's role (dry runs): allowed `t4g.small` and the
   template default; denied a disallowed type, a launch without the template,
   IMDSv2 optional, and terminating the web server. Not tested: `PassRole`
   limit, and a private subnet with NAT. Boot installs the AWS CLI with snap
   each time (billed boot time); the CPU template now boots a baked image (see "CPU job image").
2. **Built, deployed to the demo box and verified on AWS (2026-10-27).** `ec2ExecutionAdapter.js` (stateless: clones the repo on
   the web server, ships `repo.tgz` and a generated `run.sh` to S3, launches
   from the launch template, reads `status.json`, logs and outputs back from
   S3, cancel writes `control/cancelled` and terminates), reserve-then-settle
   (migration 005 `jobs.reserved_cents`; launch charges `rate x (limit + 300 s
   allowance)`, finalize keeps the actual cost capped at the reservation and
   refunds the rest once; a failed launch refunds everything),
   `ec2Reconciler.js` (every 45 s: syncs unfinished EC2 jobs so results and
   charges do not wait for someone to load them, terminates instances with no
   job row, a finished job, or past limit + 20 min, the last sweep after the
   script's `timeout` at the limit and the instance's failsafe shutdown at
   limit + 15 min; a job whose instance vanished without a trace is billed
  from its launch time, capped at limit + boot allowance), static rate table
   (`ec2Rates.js`; t4g.small/medium/large plus `JOB_RATE_OVERHEAD_CENTS_PER_HOUR`,
   default 1 cent/h for IPv4 and EBS), admin-only `compute: "ec2"` on
   `POST /api/jobs`, `GET /api/jobs/compute-options`, a "Run on (admin)" select
   in the submit form, and job panels now shown to admins. Job sync moved to
   `services/jobSync.js`; execution calls dispatch on `executionRef.provider`.
   Launch is synchronous: a capacity failure fails the job and refunds (no
   queue yet). Off unless `EC2_JOBS_ENABLED=true`; Terraform
   writes it into `/etc/talon/talon.env` at first boot from the
   `ec2_jobs_enabled` variable (default true), so a rebuilt web server comes
   back configured. Settings come
   from SSM `/talon/demo/jobs-bucket|jobs-launch-template-id|jobs-subnet-ids`
   (created by `jobs.tf`), so a VPC move is a variable change.
   Verified on the box as admin (t4g.small, `paderevski/minimal-rnn`
   `script.py`): a job ran in 74 s, logs came back, cost 1 cent, ledger shows
   one 2-cent charge and one 1-cent refund; a cancel during boot ended as
   failed "Job cancelled" and billed the 60 s minimum; restarting the backend
   mid-job lost nothing: the reconciler finalized and charged the job without
   anyone loading it; no job instances were left running. The first
   `requirements.txt` run failed and found a real bug: on arm64 Ubuntu apt
   uses the regional EC2 ports mirror, which does not serve HTTPS (the job
   security group only allows HTTPS out), so `python3-venv` never installed.
   Fixed in `job_boot.sh` (global `ports.ubuntu.com` over HTTPS, IPv4 only;
   boot output now uploaded as `logs/boot.log`). Re-run after the fix:
   `minimal-rnn` with a Mac `pip freeze` as `requirements.txt` installed
   (including statsmodels, imported by the script) and completed in 151 s,
   1 cent. Not yet exercised: a job that hits its time limit, and the
   `PassRole` limit. Note the
   reconciler terminates any `Project=talon, Component=job` instance without a
   job row, so debug instances must use another `Component` tag.
   Heavy-job findings (2026-10-28, `minimal-rnn` with 4000x4000 SVDs):
   the time limit works (`timeout`, exit 124, "Time limit reached", cost
   capped, instance terminated) and stdout is unbuffered for every job
   (`python3 -u`, `PYTHONUNBUFFERED=1`), so output survives a kill. On
   `t4g.small` (2 GB) it was OOM-killed on the second iteration (exit 137,
   shown as "killed, usually out of memory"); on `t4g.medium` (4 GB) it ran
   about 45-60 s per iteration. `t4g` is burstable (unlimited-credit mode
   bills surplus CPU credits our rate does not cover), so step 3 dropped it.
   Timers, in order: the script's `timeout` at the limit, the instance's
   failsafe shutdown at limit + 15 min, and the reconciler at limit + 20 min
   (the last sweep).
3. **Built, deployed and verified on the demo box (2026-10-28).** Open to all students (kill switch
   `EC2_JOBS_ADMIN_ONLY=true`). Submit form: dead Machine Type / Image selects
   removed; "Machine" menu from the server (c7g.large, c7g.xlarge, m7g.large,
   m7g.xlarge, r7g.large; memory, CPUs and hourly rate shown; prices checked
   against the Price List API 2026-10-28; non-burstable only), "Time limit"
   (30 min to 24 h), a cost line ("up to $X", reserved at start, rest
   refunded), submit disabled when the reserve exceeds the student's budget,
   environment variables now passed to the script (strict names, quoted
   values). Limits: one unfinished EC2 job per user (admins exempt) and 10 in
   total (`EC2_MAX_JOBS_PER_USER`, `EC2_MAX_JOBS_TOTAL`), enforced in the
   reservation transaction under an advisory lock (parallel submits cannot
   slip past). Local runs on the web server are refused for everyone (admins
   too, since 2026-11-04) when `NODE_ENV=production` unless
   `TALON_ALLOW_LOCAL_JOBS=true`. Live logs:
   `job_boot.sh` uploads `job.log` and `boot.log` to S3 every 3 s when they
   changed (separate loop from the output upload, since 2026-11-05); the job
   log starts at boot with `[talon] HH:MM:SS` setup steps; the log panel
   polls every 2 s. **Output files, complete
   solution:** two sources as in the local runner, `output/`
   (`TALON_OUTPUT_DIR`, source `output_dir`) and `changed/` (files created or
   changed in the repo directory since the job started, source
   `repo_changed`, excluding `.git`, `venv`, `__pycache__`, `node_modules`,
   `*.pyc`); symlinks are never uploaded; limits 500 files, 200 MB per file,
   500 MB total, skipped files are noted in the job log; uploaded every 30 s
   and at the end (so a cancel or crash keeps what was already saved); list
   and download honor the source. Verified on the box: a hand-built job
   (both sources, mid-run sync, `__pycache__`/`*.pyc`/`venv`/symlinks left out,
   a 250 MB file skipped with a note in the log), and a real run as
   `student_a1` with `minimal-rnn`: options listed and local runs refused for
   students in production, a second submit rejected with 429 "You already
   have a job running", logs appeared live while the job ran, cancel ended it
   as failed at 1 cent (ledger: 5-cent charge, 4-cent refund), and the
   partial `output.txt` showed in Files (source `repo_changed`) and
   downloaded. Python buffers file writes, so a script killed mid-run loses
   data it has not flushed: tell students to `flush()` or close files
   (student documentation). A missing S3 permission for `changed/` was
   found and fixed during testing.
4. **GPU (merged to `main` 2026-11-04; decided 2026-11-03).** Left: test
   g6e.2xlarge on the box when it has capacity; GPU opened to students
   2026-11-04 (Terraform variable `ec2_gpu_admin_only`, default `false`, written into
   `/etc/talon/talon.env` at first boot like `ec2_jobs_enabled`; changing it
   rolls the web servers (instance refresh; the data in RDS stays).
   Checked that day in the LCPS account: G and P on-demand quotas 768 vCPUs
   each; on-demand prices g4dn.xlarge $0.526/h, g4dn.2xlarge $0.752/h,
   g6.xlarge $0.805/h, g7e.2xlarge $3.363/h (1x RTX PRO 6000, 96 GB);
   g4dn/g6 offered in us-east-1a-d and f, g7e only in 1b-d, none of the job
   types in 1e. Decisions:
   - **Native on a Deep Learning AMI, no Docker yet** (Docker and ECR move to
     step 4b; containers need their own metadata block, a `DOCKER-USER`
     iptables rule, and add image pull time to every job).
   - **One x86_64 GPU launch template** `talon-demo-job-gpu` next to the arm64
     CPU one (same role, security group, bucket and `job_boot.sh`; tag
     `talon-image` = `cpu` or `gpu`) on the PyTorch 2.12 Ubuntu 24.04 DLAMI,
     for g4dn.xlarge, g4dn.2xlarge, g6.xlarge and **g6e.2xlarge** (1x L40S
     48 GB, $2.242/h, the "big GPU"). IAM lets each template launch only its
     own types. The AMI comes from its SSM parameter at plan time, so it moves
     forward only on `terraform apply`.
   - **g7e dropped for now (2026-11-04).** The user asked for an 80 GB+ GPU;
     g7e.2xlarge (RTX PRO 6000 96 GB) was picked, but no 80 GB+ type had
     on-demand capacity in us-east-1 (capacity check below), so g6e.2xlarge
     replaced it and the Base-DLAMI template built for g7e was removed. To add
     G7e later: a second template on the Base DLAMI
     (`/aws/service/deeplearning/ami/x86_64/base-oss-nvidia-driver-gpu-ubuntu-24.04`,
     75 GB, the PyTorch DLAMIs do not list G7e), run.sh installs a CUDA 12.8+
     torch, and test boot time and Blackwell support. Other regions were not
     pursued: us-west-2 offers g7e/p5 with the same 768-vCPU quotas, but jobs
     there need regional Terraform copies, a reconciler sweep per region and
     cross-region S3 traffic; us-east-2's G quota is only 64 vCPUs.
   - **Job subnets:** one per zone in us-east-1a-d (default VPC then; the Talon VPC's jobs subnets since 2026-11-05)
     (`job_availability_zones`), so capacity errors move to the next zone. The adapter must also move on for `Unsupported`
     (type not offered in that zone), not only `InsufficientInstanceCapacity`,
     and should rotate the starting subnet.
   - **Admins only at first** (GPU kill switch, default on), plus a cap on
     GPU jobs at once (default 3).
   - **Time limit ceiling per type** (24 h for g4dn/g6, 8 h for g6e.2xlarge, settings)
     **and limited by the user's available budget**: the options carry the
     budget; the form disables unaffordable time limits (and a machine with
     none); the server keeps its 402 check.
   - Boot allowance: 300 s is enough on the PyTorch template (measured); a
     per-type override exists in the rate table but no type uses it.
   - **Applied 2026-11-03** (templates `talon-demo-job-gpu` and
     `talon-demo-job-gpu-base`, SSM `jobs-gpu-launch-template-id` and
     `jobs-gpu-base-launch-template-id`, 4 job subnets). Dry runs from the web
     server's role: each template launches only its own types (g4dn/g6 on
     `gpu`, g7e on `gpu-base`, CPU types on the CPU template); p5 denied.
     The g6e swap (next apply) removes `talon-demo-job-gpu-base` and its SSM
     parameter and adds g6e.2xlarge to the GPU template's types.
   - **g4dn.xlarge smoke tests (2026-11-04, `Component=debug`):** 43 s from
     launch to the script; AWS CLI already on the DLAMI (no snap install);
     Tesla T4 15 GB, driver 595, CUDA 13.2; `student` can use the GPU (device
     files are 0666) and the metadata service is blocked; apt over HTTPS works
     on x86 (archive and security). **torch lives in the `/opt/pytorch` venv
     on Python 3.13**, not the system 3.12 (so GPU jobs run 3.13, CPU jobs
     3.12). `--system-site-packages` does not see it (it is a venv itself); a
     job venv on `/usr/bin/python3.13` plus a `.pth` file pointing at
     `/opt/pytorch`'s site-packages does: `torch` in requirements.txt is
     "already satisfied", a different pinned version installs into the job
     venv and wins (pip leaves `/opt` alone). First `import torch` takes about
     90 s (the root volume loads lazily from its snapshot; billed). 4096x4096
     matmul: CPU 592 ms, GPU 29 ms.
   - **Big-GPU capacity check (us-east-1, 2026-11-04 about 05:30 UTC):**
     launched and terminated at once, every zone that offers the type. Got
     capacity: g6e.2xlarge (1c), g6e.4xlarge and g6e.8xlarge (1a). None:
     g6e.xlarge and .16xlarge, every g7e size (2xl to 48xl, also with no zone
     given), p5.4xlarge (all 6 zones), p4d, p4de, p5.48xlarge, p5en, p6-b200,
     p6-b300, and the 4x/8x g6e. 80 GB+ on demand looks scarce here (AWS sells
     it through Capacity Blocks and Spot); one snapshot, at night US time.
   - **Verified on the box (2026-11-04, branch `gpu-jobs` deployed, as
     admin through the tunnel):** students get no GPU options and a GPU
     submit is refused (403). `pytorch/examples` `mnist` on g4dn.xlarge:
     1 epoch completed in 2m 15s (98%), 3 cents (ledger: 32 charged, 29
     refunded); `torch`/`torchvision` in requirements.txt installed nothing;
     boot log shows the T4. 100 epochs: 25 min (about 15 s per epoch on the
     T4), 23 cents, so it did not reach its 30-minute limit; the time limit
     itself is the same `job_boot.sh` path verified on CPU. Cancel mid-training:
     failed after 1m 53s, 2 cents, instance terminated. g6e.2xlarge: no
     capacity in any zone at 05:46 UTC (it had some in 1c at 05:25);
     CloudTrail shows the adapter tried 1b, 1c, 1d, 1a (rotation and
     fallback work; the SDK retries each zone 3 times) and the job was
     refunded in full. The raw AWS error it showed named one zone and
     suggested the others, so a launch with no capacity anywhere now fails
     with 503 "No <type> machines are available right now..." (deployed and
     seen on the box, refunded in full). g6e.2xlarge is still untested on the box.
   - **Built on the branch (deployed to the box 2026-11-04):** rate table with GPU types, per-type
     ceilings (`EC2_MAX_RUNTIME_CEILING_SECONDS_<TYPE>`) and overhead; `EC2_GPU_ADMIN_ONLY` (default admin-only) and
     `EC2_MAX_GPU_JOBS_TOTAL` (default 3); adapter picks the template by type,
     moves to the next subnet on `Unsupported` as well as
     `InsufficientInstanceCapacity`, rotates the first subnet, and uses one
     `ClientToken` per subnet attempt; run.sh per image; `job_boot.sh` reads
     `talon-image`, skips apt on the PyTorch image and logs `nvidia-smi`
     (needs a `terraform apply` to reach the templates); form groups CPU and
     GPU machines, shows each machine's own time limits and disables choices
     the budget does not cover.
5. Spot, overnight queue, interruption handling, checkpoint docs.

**Network.** (Superseded 2026-11-05: jobs run in the Talon VPC, `network.tf`.) Stay in the default VPC for steps 1-3 (job security group with
no inbound; never allow it to reach the web server's group), but make VPC and
subnet ids Terraform variables so a Talon-owned or LCPS VPC is a change of
values. Open questions for LCPS IT: do they require their VPC, and which CIDR
ranges do they use (avoid overlap so peering stays possible). Unchecked:
whether the default VPC in the Academies account is shared with other
workloads. A dedicated VPC with private subnets is the go-public (ALB/WAF)
step. A VPC cannot be moved, so the web server would be replaced, not moved;
job instances are ephemeral and simply launch elsewhere.

**Not to use (for now).** No Kubernetes or Fargate to start and stop
instances: the control plane is `RunInstances` / `TerminateInstances` from
Express. Fargate has no GPU (verify current limits) and its sizes fall short
of the largest CPU tiers; it could later be a second backend for small CPU
jobs behind the same adapter. AWS Batch only if the hand-written dispatcher
becomes painful (it can pack several jobs on one instance, and it has no idea
of a student's budget).

**Keeping the door open for shells and notebooks (not planned yet)**

- Admin debugging shell is free: SSM policy on the job role, then
  `aws ssm start-session`. Tag every instance with the job id and owner.
- Student shell or Jupyter would be a separate "interactive session" job type.
  Students have no AWS identity, so the web server must broker access (SSM
  port forwarding or session proxied to the browser), scoped by tag and
  checked against job ownership. Jupyter needs WebSocket proxying and, above
  all, its own origin per job (wildcard certificate and DNS): a notebook runs
  arbitrary JavaScript and must not be served from the Talon origin. Needs an
  idle timeout, a hard session limit and budget reservation.
- Cheaper first step for notebooks: run `.ipynb` entry scripts headless
  (`papermill` / `nbconvert`) and return the executed notebook as output.
- Session secrets do not need sticky sessions behind an ALB: sessions are in
  Postgres and `SESSION_SECRET` / `TALON_CREDENTIALS_KEY` come from the same
  SSM parameters on every server.

### Limiting launch exposure (planned, 2026-11-04)

Today the web role holds `ec2:RunInstances`. The policy pins templates,
types, AMIs, security group, subnets, tags and disk size
(`check-launch-policy.sh`), but IAM cannot cap **how many** instances or limit
**user data**, so a compromised web server could still launch many job
instances running its own code. The vCPU alarms only notice. Options:

- **EC2 Fleet / Spot Fleet: no help.** `CreateFleet` is another launch API
  with the same IAM model and no cap across calls.
- **Launcher Lambda (near term, fits one instance per job).** The web role
  loses `RunInstances` and `iam:PassRole`; it only sends a job id (SQS or
  invoke). The Lambda reads the job settings, counts running Talon instances
  by tag, refuses over the limits, builds user data itself and launches.
  Reserved concurrency 1 so launches are serialized. The cap is code, but
  in a small function that is not internet-facing and never runs student
  code. Closes the user-data gap. Pairs with the launch-retry queue.
- **Auto Scaling group per machine type (structural, AWS-enforced cap).**
  The web role gets only `autoscaling:SetDesiredCapacity` and
  `TerminateInstanceInAutoScalingGroup` on Talon's groups, not
  `UpdateAutoScalingGroup`, so Terraform's `MaxSize` is a hard ceiling (the
  sum of maxes is the worst case). No `RunInstances` or PassRole on the web
  role at all; the ASG service role launches from a fixed template. Costs:
  instances are identical, so it needs a **worker-pull** model (job in SQS,
  instance takes one job, then removes itself with
  `--should-decrement-desired-capacity`, or the ASG replaces it); job role
  needs SQS receive and self-terminate. Gains: retries on no capacity for
  free, Spot via mixed instances, warm pools for faster starts. Verify
  autoscaling resource-level permissions against the docs before building.
- **Account level.** A dedicated Talon account in the LCPS Organization would
  make lower vCPU Service Quotas (support case to decrease) and budget
  actions real caps for Talon alone. SCPs can deny families, regions or
  untagged launches, but not counts.

Suggested order (written before the 2026-11-07 Batch direction, see "Next up"): launcher Lambda with the queue work; ASG + SQS workers
when moving to Spot or warm pools; ask LCPS for a dedicated account before
real students.

## Gaps to production (compared with the architecture doc, 2026-10-25)

Beyond the blocked item above (`lcps-ro`; Entra and ALB/WAF are done) and
EC2-launched jobs (previous section). Rough priority order.

### 1. Management screens and budget API

Done, merged to `main` and deployed to the demo box (2026-10-25, a78f8ec):
admin Students / Teachers / Admins lists (search, status and class filters,
sort by name (last name), budget or last sign-in; add and edit users, roles,
disable, reset password with a generated one-time password, clear login
lockout, delete an account that was never used (no jobs, connections, classes
taught or budget entries other than a starting grant; refused with a 409
otherwise, so no other account's ledger history changes); click any budget to add or remove money in place, with a
confirmation step; removal never goes below $0) and a Classes screen
(create, rename, archive, add and remove teachers and students), a CSV
roster import (paste or upload; columns username, name, email, role, class,
budget; preview first, all-or-nothing, up to 500 rows, new classes created,
existing usernames left alone but still added to the class; generated
passwords returned once as a downloadable CSV; `rosterImport.js`), teacher
"add from pool" per student, and self-service change password (user menu). API:
`/api/admin/users|classes|budget/adjustments`, `/api/admin/users/:id/budget`,
`/api/admin/job-counts`, `/api/teacher/allocations`,
`/api/auth/password`; logic in `backend/src/services/management.js`. Still to do:

- ~~Class sections~~ done (migration 009, merged to `main`, d84af17):
  a class is one section, keyed by course name + teacher + block, with its
  own roster ("Calculus" with Tom in block 5, Tom in block 6 and Greg in
  block 5 are three classes). `classes.teacher_id` replaces teacher rows in
  `class_members` (now students only); block is required for new classes,
  NULL only on older ones. The database enforces, for active classes: the
  key is unique, a teacher has one class per block, a student has one class
  per block and one section per course (a trigger; violations are 409s
  with a readable message). Archiving frees the slots for the next year.
  On migrate, a class that had several teachers keeps the first; the others
  get an empty section of their own. CSV import still matches classes by
  name only (errors when a name has several sections); adding block and
  teacher columns to the import is still to do.
- Roster provisioning: only pre-provisioned users may sign in (decided).
  CSV import exists; an SIS sync is still to do.
- Term rollover: reset budgets, return pool money to School (an admin's
  Subtract on a pool does it one pool at a time once PR #64 is deployed;
  archiving classes exists; the yearly summary reports per school year),
  remove graduated students; per-user storage quota
  overrides. No audit screen yet (grants record who did them, nothing reads
  them). New users have no forced password change on first sign-in.
- Submit form: done for on-demand CPU and GPU jobs (machine menu, time
  limit, cost estimate, environment variables). Still to do from the
  design: Spot, overnight queue, and an environment/image choice (the Machine
  Image select was removed because it did nothing).
- Job-finished notification (students run overnight jobs).
- Submit form, code source: a "Code source" choice (GitHub app, public
  repository, Google Drive) above the job fields, merged to `main`
  2026-11-03. GitHub, public repos and (since 2026-11-07, PR #11) Google
  Drive all work. Each source
  keeps its own repo when switching. Since branch `connections`
  (2026-11-06) the form sends `source: { type: "github", ... }` and the
  backend has a source registry (`src/sources/`); both git choices are the
  `github` source (no token = anonymous clone); Drive is the `drive`
  source (`docs/connections-and-sources-plan.md`).
- Job folder (merged, migration 007 `jobs.folder`): a job can run from
  a folder inside the repo (working directory, entry script relative to it,
  its requirements.txt else the root's). Pasting a github.com
  `/tree/<branch>/<folder>` or `/blob/<branch>/<path>.py` URL fills in
  branch, folder and script (a branch name with "/" is read as branch +
  folder). Verified on the box: pytorch/examples `mnist` (public, folder from the
  URL) ran to completion on EC2.
  The local runner still installs no requirements.
- Script arguments (merged, migration 008 `jobs.script_args`):
  an Arguments field next to Environment Variables, split shell-style
  (quotes, backslashes) but never run through a shell, passed after the
  entry script on both runners, recorded on the job. Branch is now a menu
  of the repo's branches (default first, chosen when the current one does
  not exist, e.g. master), free text if GitHub cannot be reached. Tested
  locally and on the box (2026-11-03: pytorch/examples mnist with
  `--save-model --epochs 1` saved `mnist/mnist_cnn.pt`).
- Output files and downloaded data: "changed files" are anything created or
  modified anywhere in the repo, listed relative to the repo root, so a
  dataset a script downloads into the repo (mnist: `../data` from `mnist/`
  -> `data/MNIST/raw/...`, about 65 MB) is saved as output and counts
  against the 500 MB / 500 file limits. To decide: skip common data and
  cache folders (`data/`, `datasets/`, `.cache/`) by default and/or honor a
  `.talonignore` in the repo; student docs should point results at
  `$TALON_OUTPUT_DIR`.
- GitHub: installation tokens last one hour, so a local-runner job queued
  longer than that fails to clone (local runner is dev/admin only). Repo list
  and browser calls for students who have not connected GitHub share the web
  server's anonymous GitHub limit (60 requests per hour per IP).

### 2. Compute pieces beyond the launch itself

- Queue and dispatcher: launches run in the background since 2026-11-07
  (PR #13) but there is no queue: a capacity failure in every zone fails
  the job and refunds it. The decided design is a Postgres queue
  (`FOR UPDATE SKIP LOCKED`, `not_before` for overnight, retry with backoff),
  with SQS only if it becomes painful. Custom GPU AMI (Ubuntu, NVIDIA
  drivers, Docker) and ECR images (general GPU, AlphaFold, R, CPU-only), plus
  a baked CPU AMI so boot stops installing the AWS CLI and pip each time
  (the CPU AMI is done, 2026-11-10; the rest is open).
- ~~Authenticated completion callback~~ (not needed: the instance writes
  `status.json` to S3 and the web server only reads it; there is no inbound
  path to the web server).
- Spot interruption handling, checkpoint/resume docs and helpers, resubmit.
- S3 per-user storage (`users/{id}/`): quota enforcement (the columns exist
  but nothing updates `storage_used_bytes`), presigned downloads,
  lifecycle to Infrequent Access.
- Isolation of student code: done for the first slice (own instance, student
  user, instance metadata blocked for it, no secrets on the box, HTTPS/DNS
  only outbound, local runner refused in production, admins too). Still
  open: per-job scoped credentials (the job role is shared across jobs),
  private job subnets behind an egress proxy (jobs are in the Talon VPC's
  public jobs subnets), and GuardDuty. Done: cgroup limits and a unit of
  its own, an outbound data quota (PR #45).

### 3. Security and privacy before real students

- Student-data compliance (FERPA/COPPA, retention, privacy and acceptable-use
  notice, whether to encrypt email/name columns). The architecture doc says
  to confirm with LCPS IT before deployment; not settled. Check the 35-day
  backup retention against whatever they require.
- Web hardening: CSRF (done: `auth/sameOrigin.js` refuses non-GET `/api`
  requests whose `Sec-Fetch-Site` is not same-origin/none, or, without it,
  whose `Origin` is not this host or `TALON_PUBLIC_URL`; header-less callers
  pass; the Vite dev proxy no longer rewrites Host), security headers and a
  content security policy (done, PRs #38 and #43), request size
  limits, strict validation of repo and script inputs.
- ~~Remove demo accounts~~ (done 2026-11-15, PR #34). Local password login
  stays on purpose for admins and break-glass next to Microsoft sign-in.
  The architecture doc says "no passwords stored"; today there are local
  password hashes for the admins and any user given a password.
- Audit log for admin actions (role and budget changes; grants record who,
  but nothing reads them yet).
- Checked 2026-11-04: CloudTrail has a multi-region trail
  (`management-events`, not an organization trail; adopted into Terraform
  with log file validation and bucket versioning on 2026-11-24);
  GuardDuty has no detector. Not checked: Inspector. (Web servers
  moved to private app subnets with a NAT gateway per zone and an S3
  endpoint, 2026-11-05.)

### 4. Operations

- More alarms: a budget action that stops launches (Budgets only email
  today); queue depth once there is a queue. Disk, backend errors, failed
  logins, unknown job instances and vCPU usage (`monitoring.tf`) and ALB
  healthy hosts and 5xx (`alb.tf`) alarms exist.
- Application logs are in CloudWatch Logs (CloudWatch agent: backend JSON,
  nginx JSON access, nginx error, syslog, bootstrap; see "Logs"). Job
  instance boot logs also go to `/talon/demo/jobs` (shipped with the AWS
  CLI, no agent). Since 2026-11-24 (`logging.tf`): SSM session and Run
  Command logs, the account's one trail (`management-events`, made outside
  Talon) adopted into Terraform, and job-subnet flow logs. Still open:
  Route 53 Resolver query logging.
- CI/CD: tests run on every push and pull request (done 2026-11-05, item
  0d); deploys are still run by hand (`deploy.sh` from a laptop). Next: automated deploys through
  an OIDC role.
- End-to-end restore drill onto a brand-new instance; a staging environment
  for the stakeholder demo; a load test at about 100 users; a security
  review.
- Runbooks (who does what in an outage), dependency update checks.

### 5. Documentation and cleanup

- ~~Architecture doc out of date~~ _(done 2026-11-05: v8 describes the
  system as built: own VPC, RDS Multi-AZ, S3 status file instead of
  callbacks, three roles, local passwords until Entra, shared account,
  per-job storage; then public access and AWS Batch as next steps.)_
- Account strategy: the doc wants a dedicated Talon sub-account with its own
  quotas. We are in LCPS's shared "Academies" account; decide if that is
  acceptable.
- Student documentation (budgets, checkpointing examples, how to use Talon).
- ~~Remove the debug panel and the Kubernetes adapter stub~~ _(done 2026-10-28 with the "Save as Template" button; `EXECUTION_PROVIDER` is gone.)_

## Later: two web servers or auto-replacement

_All done by 2026-11-05 (phases 1-3 below). Kept for the record; the
numbered list was the plan before it was built._

Not needed for load. If wanted for availability:

1. ~~Secrets in SSM Parameter Store~~ (done, item 3: every server reads the
   same values).
2. ~~Jobs, results, GitHub credentials in Postgres~~ (done, items 6-7).
3. Move Postgres to **RDS** (Single-AZ to start, Multi-AZ when needed):
   automated backups and point-in-time restore. Connect with RDS-managed
   credentials (Secrets Manager) or IAM auth, TLS, port 5432 only from the
   web security group. One-time `pg_dump` / restore to migrate.
4. Job run directories and the local runner -> S3 + SQS dispatcher (per the
   architecture doc; see "Building EC2-launched jobs").
5. Auto Scaling group of 1 behind the ALB (self-healing), then 2.
   `user_data` currently seeds demo users and creates a local database, so
   it needs a production variant first.

Already compatible: sessions are in Postgres (no sticky sessions needed);
migrations take an advisory lock (concurrent deploys are safe).

The current plan for this is the "Talon Web Tier Plan" doc (4 phases: app
readiness; VPC + RDS; second server + internal ALB; going public). Phase 1,
app readiness (branch `web-tier-phase1`, 2026-11-05):

- Reconciler: each tick takes `pg_try_advisory_lock` (id 727275,
  `backend/src/db/advisoryLock.js`) on its own connection; other servers
  skip that tick.
- Proxy headers: see "App / box changes" under Going public.
- Database over TCP/TLS: `DATABASE_URL=postgres://talon@<host>:5432/talon?sslmode=verify-full&sslrootcert=<RDS CA bundle>`
  with the password in `PGPASSWORD` (from `secrets.env`, never in the
  URL). With `NODE_ENV=production` the backend refuses a remote host
  without `verify-full`. The local socket URL (peer auth) still works and
  is what the box uses until phase 2. Pool: 10 s connect timeout,
  keepalive.
- `/api/health` runs `SELECT 1` (2 s limit) and answers 503
  `{"ok":false,"database":"unavailable"}` when the database is down;
  `health.database_failed` / `health.database_recovered` are logged once
  per change.
- Scripts find web servers by tag (see "How to use").

Phase 2, network and database (2026-11-05; applied, cut over and merged to
`main`; see "Cutover progress" below):

- `network.tf`: VPC `10.20.0.0/16`; public, app and data subnets in 1a and
  1b, jobs subnets (/20, public IP on launch) in 1a-1d; one NAT gateway in
  1a (one per zone since 0c); S3 gateway endpoint on all route tables; default security group
  emptied.
- `rds.tf`: Postgres 16 `db.t4g.micro` (now `db.t4g.small`, Multi-AZ; 0c), 20 GB gp3 (autoscaling to 50),
  encrypted, private, `rds.force_ssl = 1`, 7-day backups, IAM auth on.
  Master user `talon_admin`, password managed by RDS in Secrets Manager.
  The web role gets `rds-db:connect` for `talon_app` and `talon_migrate`;
  `db_bootstrap = true` adds read access to the master secret.
- `web.tf` + `web_user_data.sh.tftpl`: launch template and one web server
  (`talon-demo-web`, app subnet 1a, no public IP). No local Postgres, no
  seeding, no backup timers; RDS CA bundle at `/etc/talon/rds-ca.pem`;
  `talon.env` has `DATABASE_URL` (talon_app), `DATABASE_MIGRATE_URL`
  (talon_migrate), `DATABASE_IAM_AUTH=true`. Replacing it keeps the data.
- Backend: `connectionConfig` signs IAM tokens (`@aws-sdk/rds-signer`);
  `useMigrationRole()` in the migrate, seed and create-admin scripts.
- `infra/server/db-bootstrap.sh` (via `infra/scripts/db-bootstrap.sh`):
  creates the roles, database `talon` owned by `talon_migrate`, and
  `talon_app`'s grants and default privileges. Idempotent.
- Jobs: job security group and subnets move to the new VPC by default.
- Old box: `legacy_web_server` (default true) keeps it, retagged
  `Component=web-legacy` so the scripts skip it; the backup alarms follow
  it. CloudWatch agent associations target by tag; the disk alarm watches
  the new server.
- Tested locally: bootstrap SQL as a non-superuser master (twice); migrate
  and seed as `talon_migrate`; all 27 HTTP regression cases with the server
  as `talon_app`; `talon_app` refused CREATE, TRUNCATE, DROP, ALTER; the
  IAM password path over `verify-full` with a stand-in signer. Not testable
  locally: real IAM tokens against RDS.

**Phase 2 cutover** (you run the applies; the old box stays until step 8):

1. `terraform plan`, then `terraform apply -var db_bootstrap=true`. Builds
   the VPC, NAT, RDS (about 10 minutes) and the new web server. Its first
   boot builds the app; the first migration fails by design (no roles yet).
2. Wait for "talon bootstrap complete" in `/var/log/talon-bootstrap.log`
   (`infra/scripts/shell.sh`, about 10 minutes).
3. `infra/scripts/db-bootstrap.sh`. It takes its SQL from the deployed
   commit, and first boot builds `git_ref` (default `main`): until phase 2
   is merged, run `deploy.sh web-tier-phase1 --keep-data` once first (it
   checks out and builds the branch, then fails at the migration, which is
   expected without roles). Until a deploy succeeds, nginx still serves its
   default site (404): first boot does not reload it.
4. `infra/scripts/deploy.sh web-tier-phase1` (migrates as `talon_migrate`,
   reseeds, applies `configure.sh`).
5. `infra/scripts/tunnel.sh` (now the new server): `/api/health`, log in.
6. Stop the old box (`aws ec2 stop-instances` on
   `terraform output -raw legacy_instance_id`). Both servers run a
   reconciler against different databases, and each would terminate the
   other's job instances ("no job row"): no jobs while both run.
7. Run a CPU test job end to end; `infra/scripts/check-launch-policy.sh`.
8. `terraform apply -var db_bootstrap=false -var legacy_web_server=false`:
   removes the old box, its Elastic IP and security group, the backup
   alarms and the master secret access.

Found in the cutover (2026-11-05): the bootstrap makes the master
(`talon_admin`) a member of `talon_migrate`, which is in `rds_iam`; RDS's
`pg_hba` rule `+rds_iam` matches indirect members, so from then on the
master's password is refused ("PAM authentication failed") and it signs in
with an IAM token. `db_bootstrap = true` therefore also allows
`rds-db:connect` as `talon_admin`, and `db-bootstrap.sh` tries a token
first (the Secrets Manager password only works on a brand-new database).
To restore password sign-in: `REVOKE talon_migrate FROM talon_admin`.

Also found: the CloudWatch agent install (State Manager) failed on the new
server at first boot, most likely racing first boot's own apt. Re-run the
two associations after a server's first boot completes, until phase 3 adds
a proper wait.

Cutover progress (2026-11-05): steps 1-7 done. Bootstrap (IAM token),
deploy and reseed on RDS; old box stopped; CloudWatch agent re-run; launch
policy check all ok from the new server; CPU test job `job-1001`
(paderevski/minimal-rnn, c7g.large, jobs subnet 1a) ran 1m 58s, $0.01,
output collected, instance powered off. Step 8 done the same day: old
box, its Elastic IP and security group, backup alarms and master sign-in
removed; `legacy_web_server` now defaults to false; a plain plan shows no
changes. **Phase 2 cutover complete.**

**Bug found, fixed on branch `job-s3-prefix` (2026-11-05):** job S3 folders were keyed by job id
only (`jobs/<id>/`), and the fresh RDS database restarted ids at 49, which
the old box had used (ids 49-72 still in the jobs bucket, 30-day expiry).
`job-49` picked up an October `status.json`: marked completed at $0.00 and
its instance terminated after 20 s; it would also have shown the old
job's logs and files (possibly another student's). Worked around by
`setval('job_id_seq', 1000)` on RDS. Fix: each launch gets
`jobs/<id>-<128 random bits>`, stored as `executionRef.s3Prefix` and passed
as the `talon-s3-prefix` tag; the launch's ClientToken uses the random part
too (a token from a reused id could return the old instance). Older jobs
keep `jobs/<id>`. Roll out with `terraform apply` (new job template
versions) BEFORE deploying the app: the new boot script falls back to the
old folder (fallback removed later, 0b), but the old one ignores the tag. Applied and deployed 2026-11-05;
verified on the box: `job-1002` wrote only to `jobs/job-1002-<random>/`;
with the counter set back so a new `job-58` reused an id whose old folder
held a succeeded status and model snapshots, the new job ran normally and
showed only its own `output.txt` (old snapshot download: 404). Counter
restored to 1002.


After the cutover: ~~delete `user_data.sh.tftpl`, `infra/backup/`,
`backup.sh` and the old-box code in `main.tf`~~ (done on branch
`infra-cleanup`, 2026-11-05, with the first-boot fixes: nginx reloaded,
CloudWatch agent installed and started by first boot itself); the backups
bucket stays until its copies expire. Applied the same day (web server
replaced, launch template version 2) and merged to `main` (98cac53). The
new server's first boot deployed `main` and served in about 2 minutes with
no manual step; all 52 jobs kept (data in RDS); the CloudWatch agent was
running and shipping logs and metrics without re-running the associations
(their first runs still show Failed on the package lock, harmlessly).

### Phase 3 as built (2026-11-05, merged to `main`)

An Auto Scaling group of two web servers (one per zone, from launch
template `talon-demo-web`) behind an internal ALB, reached through the SSM
tunnel. Plan doc "Talon Web Tier Plan" has the design. Built on branch
`web-tier-phase3`:
- `web.tf`: `aws_instance.web` replaced by Auto Scaling group
  `talon-demo-web` (`web_server_count` = 2, app subnets 1a/1b, ELB health
  checks, 10 min grace, rolling instance refresh that launches before it
  terminates). The launch template copies the provider's default tags
  (ASG-launched instances do not get them; scripts find servers by them).
- `alb.tf`: internal ALB `talon-demo-web` (idle timeout 180 s, drops
  invalid headers), target group port 80, health `GET /api/health` (now
  `/api/health/live`, see item 0c), 30 s
  drain; SG rules web->ALB:80 (tunnel) and ALB->web:80; alarms for
  healthy hosts < 2 for 10 min and ALB 5xx.
- Disk alarm is a Metrics Insights query (fullest disk of any server).
- First boot runs `infra/server/configure.sh` through
  `/usr/local/bin/talon-configure`, called by `talon-deploy`, and waits
  for the dpkg lock (`DPkg::Lock::Timeout`): SSM State Manager's
  CloudWatch agent install runs at registration and won the race on one
  server, whose first boot then died on `apt-get install`.
- Going public, step 1 (2026-11-10, `public_alb.tf`): internet-facing ALB
  `talon-public` in the public subnets, security group `talon-public-alb`
  (port 80 from the NAT Elastic IPs only), its own target group
  `talon-public-web` (a target group can belong to only one load balancer;
  the Auto Scaling group registers the servers in both), HTTP:80 listener.
  Names come from `public_alb_name` (no environment in them; change it for a
  second stack in the same account). Deletion protection is on, and the
  ALB should not be replaced once LCPS IT points a CNAME at its DNS name.
  Applied with `-target`, because the plan also showed new job AMIs.
- `tunnel.sh` forwards to the ALB through a web server
  (`AWS-StartPortForwardingSessionToRemoteHost`); `TALON_DIRECT=1` goes to
  one server's nginx. Outputs: `web_asg_name`, `alb_dns_name`.
- RDS connections checked: `max_connections` 79, two pools of 10 fit.
Apply notes: the first group in the account creates
`AWSServiceRoleForAutoScaling`; launches failed for a minute while it
propagated, Terraform timed out and tainted the group (`terraform untaint`,
then apply). The template fix rolled through with no downtime (instance
refresh, ~12 min for two servers; a new server is healthy ~2.5 min after
launch). `terraform plan`: no changes.
Verified 2026-11-05: both servers healthy (1a, 1b, template v4), JSON logs
and proxy config from first boot with no deploy.sh; tunnel through the
ALB; requests spread over both servers; a login session works on both.
Seen once: one server's health check timed out on `SELECT 1` (2 s) for
13 s at 18:19 UTC, no outage. The pool has no `idleTimeoutMillis` (pg
default 10 s), so most health checks open a new TLS + IAM-token
connection; fixed on the branch (`idleTimeoutMillis` 5 min, not yet
deployed).
Failover check 2026-11-05 (backend stopped on the 1a server at 19:03:51,
probing through the tunnel every 2 s): the ALB marked it unhealthy at
19:04:35; until then about half the requests got 502 from that server's
nginx; none failed after. The group replaced it at 19:04:49 (ELB health),
the new server was healthy at 19:07:18; no alarm fired. This also covers
"terminate one". Health check tightened on the branch to 10 s x 2 (~20 s
window), applied 2026-11-05.
Deploy check 2026-11-05: `deploy.sh web-tier-phase3` (40 s) updated both
servers in turn (4ffaf1a, includes the idle timeout), migrations already
current, configure ran (twice per server, no changes the second time),
reseeded once on the first server.
Reconciler check: `job-1051` (paderevski/minimal-rnn `script.py`,
c7g.large) completed in 2 min, $0.01. Status picked up by the 1b
server's request sync; instance terminated once, by the 1a server's
reconciler; ledger has one reserve (-5c) and one refund (+4c).
All phase 3 checks pass. Merged to `main` 2026-11-05; `deploy.sh` no longer
runs configure itself (talon-deploy does, once per server).

## History

- 2026-11-05: Web tier phases 1-2 complete and merged to `main`: cutover
  done (old box removed), per-launch S3 job folders (`job-s3-prefix`,
  merge f1ac0b6; fixes job-id reuse reading another job's files), old-box
  code removed and first boot fixed (`infra-cleanup`, merge 98cac53; web
  server replaced and verified).
- 2026-11-05: Web tier phase 2 code (`web-tier-phase1`, not applied):
  Talon VPC, RDS with IAM auth, `talon_migrate` / `talon_app` roles, web
  server from a launch template without local Postgres, seeding or
  backups; old box kept behind `legacy_web_server` for the cutover.
- 2026-11-05: Web tier phase 1 (`web-tier-phase1`, deployed and checked):
  reconciler advisory lock, proxy headers through ALB and nginx, database
  over TLS (socket path kept), database-aware `/api/health`, scripts find
  web servers by tag, `deploy.sh` loops over servers and reseeds once.
- 2026-11-04: Logging (`logging-structured`). Backend JSON logs with stable
  event names and request ids in `/talon/demo/backend`; nginx JSON access log
  sharing the request id; job instance boot logs in `/talon/demo/jobs` with
  a timing summary; 16 saved Logs Insights queries; failed-logins alarm; the
  backend-errors and unknown-instance alarms moved to JSON events. Checked on
  the box (applied, deployed, merged): request tracing across nginx and
  backend, no query strings logged, alarms matching the JSON events; jobs
  69-72 logged submitted -> finished once (a double `job.finished` from
  concurrent syncs was fixed; billing was never doubled); boot logs and
  summaries arrived for CPU (m7g, c7g: about 12-22 s boot, 42 s setup) and
  GPU (g4dn: 67 s boot, 6 s setup), and `boot.log` reached S3. Still to do:
  a Talon-managed CloudTrail trail (ask LCPS IT about an organization trail first), SSM
  session logging, a database audit log for admin actions.
- 2026-11-04: Hardening (`harden-ec2-cloudwatch`), applied, deployed and
  checked on the box. Local runs refused in production for everyone and
  given only PATH/HOME/locale. Web role may launch only the job templates'
  AMIs, root volumes up to 500 GB (`job_max_volume_gb`; templates stay
  30 / 60 GB, a per-job disk size in the app is later work), tags it cannot
  override; `infra/scripts/check-launch-policy.sh` dry-runs all of this from
  the box (all as expected; user data override still allowed, IAM cannot
  limit it). Jobs get `TALON_SCRATCH_DIR` (GPU instance-store NVMe, verified
  on g4dn). CloudWatch agent, server logs and the new alarms above.
  GuardDuty in Terraform behind `enable_guardduty` (off; account-wide in a
  shared account, agree with LCPS IT). Hard spending cap still missing: a
  lower vCPU quota (support case) or a budget action.
- 2026-10-25: Torn down old EKS test stacks (`app`, `platform`, `bootstrap`)
  and stray EC2s in the personal account. Old IAM access keys for user
  `patrick` deactivated (deleted 2026-10-28).
- 2026-10-25: Created `infra/ec2` and launched this instance.
- 2026-10-25: Instance replaced to move app secrets into SSM (item 3); demo
  data reset.
- 2026-10-25: Nightly backups and alarms added; instance replaced again so
  first-boot installs the timers (SSM secrets survived the rebuild). Terraform
  state moved to S3. GitHub credentials, jobs and results moved to Postgres.
  Frontend polish merged. All to-do items 1-8 done and deployed from `main`.
- 2026-10-27: EC2-launched jobs built and applied (steps 1-2): jobs bucket,
  job role and launch template, web-server launch permissions, budget
  alerts, the EC2 adapter with reserve-then-settle billing, and the
  reconciler. Web instance replaced so `EC2_JOBS_ENABLED` comes from
  Terraform. Verified on the box (see build order).
- 2026-10-28: Step 3 built and verified: student-facing machine menu, time
  limits, per-user and system caps, live logs, output files from both
  sources. Fixes found by testing: apt over HTTPS on arm64, unbuffered
  Python output, the `changed/` S3 permission. Merged to `main`.
- 2026-10-28: Cleanup pass, merged to `main` (dead code removed,
  jobSync/reconciler/form tests, lost jobs billed for runtime). Walking the app
  as each role found: failed jobs showed no reason, the repo browser said only
  "Request failed: 422", and the live-log endpoint had no UI. Fixed: the result
  card shows the error, repo and branch errors say what is wrong, and a "Logs"
  button on each job row opens a log panel (polls while the job runs).
  Follow-ups: job lists no longer request every job's details and files on
  each refresh, the `[github-credentials]` debug logging is gone, logout
  clears the typed username, an over-pool allocation says so, and the roster
  message no longer shifts the table. Tests: `npm run test:frontend` is new
  (form estimate/budget logic in `frontend/src/utils/jobPlan.js`), and
  `jobSync` and the reconciler's lost-job path are covered in
  `backend/tests/postgres/run.mjs`. Not exercised on a real instance: the
  lost-job billing change, the log panel on EC2 jobs, and the new error
  messages; check them on the box now that it is deployed.
- 2026-11-03: GitHub App sign-in replaces PATs (item 13); merged to `main`.
- 2026-11-06: Connections and sources (merged, PR #8): Connections panel, generic connection store and routes, job inputs with source and snapshot (migration 011); plan in `docs/connections-and-sources-plan.md`.
- 2026-11-03: Code-source choice (GitHub / public / Drive mock-up), job folders (migration 007), admin GitHub unlink, revoked-token handling; merged to `main`.
- 2026-11-03: Script arguments (migration 008) and a branch menu; merged to `main`.
- 2026-11-04: Class sections (migration 009), merged to `main` (d84af17): a class is name + teacher + block; see Management screens.
- `infra_2/` (the older EKS design) was deleted 2026-11-05 (0b).
- 2026-11-07: Google Drive connection and Drive jobs live (PRs #9-#12),
  EC2 launches in the background (#13), test review fixes (#17, #19).
- 2026-11-10: Public ALB step 1 (#23, NAT gateways only); baked CPU job
  image, gzipped job user data, job machine metrics (#26-#30).
- 2026-11-13: ACM certificate and HTTPS listener for `talon.lcps.org`
  (#32, #33); log polling backs off (#31).
- 2026-11-15: Go-live: demo accounts blocked, deploys keep data, RDS
  deletion protection (#34); production database wiped once, real admin
  created; Secure session cookie and WAF (#35); allow-list on the public
  ALB. Security review (report local only).
- 2026-11-16: Security review fixes (#36-#49): job log cap, fetch limits,
  login hardening (migration 014), security headers and enforced CSP,
  server-side billing times, Express update, WAF count rules and alarms,
  split migrate role, deploy hardening, job box hardening, small fixes,
  delete never-used users. All applied and deployed by 2026-11-17.
- 2026-11-17: Both job images pinned in tfvars (#50, `job-image.sh`).
- 2026-11-23/24: Terraform version pinned for asdf (#51); Entra sign-in live (#52,
  #53, migration 015); Admin -> Not in a class (#54); logging for
  investigations (#57); git/tar without secrets, 12-hour session cap
  (#56); site opened to the internet. Servers on `d6888e4`.
- 2026-11-25: Nav grouped by role (#60) and `can_run_jobs` (#61, migration
  016) deployed (`2430423`). Money model (#64, migration 017) merged, not
  deployed.
