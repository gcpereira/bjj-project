# BJJ Tracker — Implementation Plan

Source spec: `./init.md`. This plan operationalizes that spec. Phases 1 and 2 are detailed for immediate execution; phases 3–7 are sketched so we know where we're heading without over-committing.

---

## Phase 0 — Project Bootstrap

Goal: a runnable TanStack Start app on Node 20+, deployable to Vercel, with strict TypeScript and lint set up. No business code yet.

### Steps

1. **Scaffold TanStack Start.**

   ```bash
   pnpm create @tanstack/start@latest .
   ```

   Choose: TypeScript, Tailwind (recommended for fast UI later), no router devtools toggle (keep them in dev).

2. **Pin runtime.** Add `engines.node = ">=20"` and a `.nvmrc` with `20`.

3. **Configure pnpm.** Add `packageManager` field. Create `.npmrc` with `engine-strict=true`.

4. **Strict TS.** In `tsconfig.json` enable: `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `exactOptionalPropertyTypes`. Set `moduleResolution: "bundler"`.

5. **Lint + format.** ESLint flat config + Prettier. One script: `pnpm lint`. Fail on warnings in CI.

6. **Env handling.** Create `src/env.ts` that validates `process.env` with `zod` at boot. Required vars (start of project): `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`. Throw on missing in any non-test env.

7. **Vercel.** `vercel.json` only if needed for headers/regions; otherwise let TanStack Start's adapter handle it. Add a project on Vercel pointing at this repo and wire env vars (do this when we're ready to deploy, not now).

8. **Folder layout** (target):
   ```
   src/
     routes/              # TanStack Router file-based routes
     server/              # server-only utilities (db client, auth handler)
     db/
       schema.ts          # Drizzle schema (single file initially)
       client.ts          # Neon + Drizzle client
       seed.ts            # seed runner
       migrations/        # Drizzle output
     lib/                 # framework-agnostic helpers
     components/          # UI primitives + features
     env.ts
   drizzle.config.ts
   ```

### Deliverables

- `pnpm dev` boots and renders an empty home route.
- `pnpm lint && pnpm typecheck` passes.
- README has a one-paragraph "how to run" section (link to `init.md` for spec).

### Out of scope here

- Any auth UI, any DB tables. Pure scaffolding.

---

## Phase 1 — Auth (Better Auth)

Goal: anyone can sign up as `master` or `student`, including solo students with no master. Three linking flows (master-invites-new, master-invites-existing, student-requests-master) are wired end-to-end. Role and link-state are enforced server-side. No glossary, no sessions yet — only the surfaces required to prove auth + role separation + linking work.

### 1.1 Decisions to lock in before coding

- **Auth strategy:** Better Auth's email + password adapter. Passwordless / magic link is tempting but adds infra (mail provider) — push to phase 1.5 if needed. Email+password is enough for the alpha.
- **Mail provider for token-invites:** Resend. Single env var `RESEND_API_KEY`. If unset in dev, fall back to logging the invite link to stdout (so we don't block local dev on a third-party signup).
- **Session storage:** Better Auth's default DB-backed sessions, stored in Postgres via the Drizzle adapter. Cookie-based, HttpOnly, SameSite=Lax.
- **Role source of truth:** column on `users`. Better Auth's user table is extended with `role` and `current_belt`/`stripes` (see Phase 2 schema). Role is _never_ derived from the client. Sign-up posts a role; the server validates it's one of `master` | `student` and writes it; the client's claim is otherwise ignored.
- **Linking is optional and orthogonal to sign-up.** A student account is fully usable with zero rows in `master_student`. Links are created on demand via the proposal flows below.

### 1.2 Steps

1. **Install.**

   ```bash
   pnpm add better-auth
   pnpm add -D @better-auth/cli
   ```

2. **Define the auth instance.** `src/server/auth.ts`:
   - Import `betterAuth` and the Drizzle adapter.
   - Configure `database` to use the Drizzle client (Phase 2 will add the client; for now create a thin placeholder and finalize in Phase 2).
   - Enable `emailAndPassword.enabled = true`, `requireEmailVerification = false` for alpha (revisit before any real users).
   - Add a `user` extension with custom fields: `role: "master" | "student"`, `current_belt`, `stripes`. Better Auth's schema generator picks these up.
   - Set `secret = env.BETTER_AUTH_SECRET`, `baseURL = env.BETTER_AUTH_URL`.

3. **Wire the HTTP handler into TanStack Start.** Create a catch-all server route at `src/routes/api/auth/$.ts` that delegates to `auth.handler`. Better Auth exposes a fetch-style handler — TanStack Start's server functions / API routes accept it directly.

4. **Client.** `src/lib/auth-client.ts` exports `createAuthClient({ baseURL })`. Use this in components for `signIn`, `signUp`, `useSession`.

5. **Server-side helpers.**
   - `getSession(request)`: returns user + session, or `null`.
   - `requireUser(request)`: throws a redirect to `/sign-in` if no session.
   - `requireRole(request, role)`: like `requireUser`, but also throws 403 if role mismatches.
   - `requireMasterOf(request, studentId)`: throws 403 unless the request's user is a master AND has a row in `master_student` for that `studentId`. Used by every "master views student data" surface.
     These wrap Better Auth's `auth.api.getSession`. All server functions for protected resources go through these — never trust client-asserted role or link state.

6. **Open sign-up with role selector.**
   - `/sign-up` is publicly reachable for everyone. Form fields: `name`, `email`, `password`, `role` (radio: `Student` | `Master`). No "first user" gating, no user-count check.
   - Server function `signUp({ name, email, password, role })`:
     - Validates `role ∈ {master, student}`.
     - Calls Better Auth's `signUp.email` and persists the role into `users.role`.
     - Returns the new session.
   - **Invite-token sign-up** (see 1.3 flow A): if the request hits `/sign-up?invite=<token>`, the server resolves the token, prefills + locks the email field, forces `role = student`, and on submit also creates the `master_student` link in the same transaction.

7. **Routes (minimum to validate the flow).**
   - `/sign-in` — email + password. On success → `/`.
   - `/sign-up` — open. Honors `?invite=<token>` (locked role + email).
   - `/` — authenticated landing. Shows name, role, current belt, link state ("linked to {master name}" or "no master linked"), logout button.
   - `/master/students` — master-only. Lists currently linked students, pending outgoing proposals, and the two "invite by email" actions (new email vs existing student).
   - `/student/master` — student-only. Shows current master if linked, otherwise a form to request one by email; lists pending outgoing requests.
   - `/inbox` — any authenticated user. Lists incoming proposals where they're the target; accept / reject buttons.
   - `/accept-invite?token=...` — token landing page; redirects to `/sign-up?invite=<token>` if no account, or to `/inbox` if already signed in.

### 1.3 Linking flows (three paths, one table)

All three flows write to a single `master_student_proposals` table (see Phase 2 §2.3). They differ only in `kind` and which side resolves them.

**Flow A — Master invites a new email** (`kind = master_invite_new`):

1. Master submits an email at `/master/students` that doesn't have an account.
2. Server function `proposeStudentByEmail({ email })` (master-only) inserts a proposal with `initiator_user_id = master.id`, `target_email`, `target_user_id = null`, fresh `token`, `expires_at = now() + 7d`, `status = pending`.
3. Email sent via Resend with `${BETTER_AUTH_URL}/accept-invite?token=…`. In dev with no `RESEND_API_KEY`: log the URL.
4. Recipient hits the link → redirected to `/sign-up?invite=<token>`. On submit, in one transaction: token re-validated, account created with `role = student`, `master_student` row inserted, proposal marked `accepted`. Email mismatch / expired / already-used tokens all return 400 with a clear message.

**Flow B — Master invites an existing student** (`kind = master_invite_existing`):

1. Same form at `/master/students`; if the email already has an account, the server resolves the existing user and inserts a proposal with `target_user_id = <existing user>.id`, no token. (Reject if the existing user has `role = master`.)
2. Recipient sees it under `/inbox`. On accept: `respondToProposal({ proposalId, accept: true })` runs in a transaction → inserts `master_student`, marks proposal `accepted`. On reject: just updates status.

**Flow C — Student requests a master** (`kind = student_request`):

1. Student submits a master's email at `/student/master`. Server function `requestMasterByEmail({ email })` (student-only) requires that email to belong to an existing user with `role = master`. (404 otherwise — we don't expose whether the email exists with a different role.)
2. Inserts proposal with `initiator_user_id = student.id`, `target_user_id = master.id`, no token.
3. Master sees it in `/inbox`; same `respondToProposal` handler as Flow B.

**Common rules:**

- `respondToProposal` must verify `req.user.id === proposal.target_user_id`.
- Initiator can revoke their own pending proposal (`revokeProposal({ proposalId })`) — sets `status = revoked`.
- Background or on-read check: any proposal past `expires_at` reads as `expired` (client-side label) until a periodic job updates the row (out of scope for Phase 1; just compute on read).
- Idempotency: trying to create a duplicate `pending` proposal between the same pair returns the existing one instead of inserting.
- Multiple links allowed at the schema level; the alpha UI shows "currently linked masters" as a list but the form behaves as if there's at most one.

### 1.4 Deliverables

- Anyone can sign up at `/sign-up` and pick `master` or `student`.
- A solo student lands on an authenticated `/` showing "no master linked" and is fully usable as an account (subsequent phases add features that don't require a master).
- Master at `/master/students` invites a brand-new email → recipient accepts via token → linked.
- Master at `/master/students` invites an existing student email → recipient accepts via `/inbox` → linked.
- Student at `/student/master` requests a master → master accepts via `/inbox` → linked.
- Either side can reject; initiator can revoke; expired proposals are inert.
- `requireRole('master')` blocks a student from hitting `/master/students`; `requireMasterOf(studentId)` blocks a master from reading data for a student they aren't linked to.
- `/api/auth/*` works for sessions and sign-out.

### 1.5 Tests

- Unit: `requireRole` and `requireMasterOf` deny wrong role / wrong link, allow correct.
- Integration (real test Postgres, see Phase 2): one happy-path test per flow (A, B, C), plus expired-token, already-used-token, email-mismatch, double-pending-rejected, reject-then-re-propose.

---

## Phase 2 — Drizzle Schema + Neon + Seed

Goal: the full data model lives in code, migrates against a real Neon database, and the glossary is seeded. Phase 1 depends on `users`, `sessions` (auth sessions), `accounts`, and `master_student_proposals` tables — those land here.

### 2.1 Neon setup

1. Create a Neon project. Two branches: `main` (prod) and `dev` (development). Optionally a `preview` branch per Vercel preview deployment — defer until we deploy.
2. Copy connection strings into:
   - `.env.local` → `DATABASE_URL` pointing at `dev` branch.
   - Vercel project env → `DATABASE_URL` pointing at `main` branch.
3. Use the **pooled** connection string for the app (driver: `@neondatabase/serverless`). Use the **direct** connection string for migrations (`drizzle-kit`), via a separate `DATABASE_URL_UNPOOLED` env var if needed. Document this in the README.

### 2.2 Drizzle setup

```bash
pnpm add drizzle-orm @neondatabase/serverless
pnpm add -D drizzle-kit
```

`drizzle.config.ts`:

```ts
export default {
  schema: './src/db/schema.ts',
  out: './src/db/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL!,
  },
}
```

`src/db/client.ts`:

```ts
import { neon } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-http'
import * as schema from './schema'
import { env } from '../env'

const sql = neon(env.DATABASE_URL)
export const db = drizzle(sql, { schema })
```

Use `neon-http` for serverless-friendly request-scoped queries (perfect for Vercel + TanStack Start server functions). The proposal-acceptance paths (Flow A token sign-up, Flow B/C `respondToProposal`) all need a multi-statement transaction. Decision: start with `neon-http` for everything else; the proposal handlers use `@neondatabase/serverless`'s `Pool` driver (or `neon`'s transaction helper if it lands stable) only for those write paths. Document this split.

### 2.3 Schema

Single file `src/db/schema.ts` to start. We can split it once it's >400 lines.

#### Enums

```
role_enum:        "master" | "student"
belt_enum:        "white" | "blue" | "purple" | "brown" | "black"
session_type:     "class" | "open_mat"
role_result:      "won" | "lost" | "draw"
sub_category:     "choke" | "armlock" | "leglock" | "other" | "none"
position_side:    "top" | "bottom" | "neutral"
milestone_status: "active" | "achieved" | "dropped"
comment_entity:   "role" | "session" | "milestone" | "technique"
proposal_kind:    "master_invite_new" | "master_invite_existing" | "student_request"
proposal_status:  "pending" | "accepted" | "rejected" | "revoked" | "expired"
```

Use `pgEnum`. Each enum is created once; reuse the value.

#### Tables

All tables: `id uuid primary key default gen_random_uuid()`, `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()` where mutation is expected. Use `pgTable` with `randomUUID` from `crypto` if `gen_random_uuid()` extension isn't enabled — Neon enables `pgcrypto` by default, so we're fine.

1. **users** — extended for Better Auth.
   - `id`, `email unique not null`, `name`, `email_verified boolean default false`, `image text nullable`
   - `role role_enum not null`
   - `current_belt belt_enum not null default 'white'`
   - `stripes int not null default 0` (check 0–4)
   - `created_at`, `updated_at`

2. **accounts** (Better Auth) — passwords / OAuth links. Schema dictated by Better Auth; generate via `@better-auth/cli generate`.

3. **sessions** (Better Auth, distinct from BJJ sessions) — auth sessions. Same: generated. **Naming clash warning:** rename the BJJ session table to `training_sessions` to avoid colliding with Better Auth's `sessions`. All references in this plan to "Session" map to `training_sessions`.

4. **verifications** (Better Auth) — for email verification / reset, generated.

5. **master_student_proposals** — single table for all three linking flows (replaces the older `invites` design).
   - `id uuid pk`
   - `kind` enum (`proposal_kind`): `master_invite_new` | `master_invite_existing` | `student_request`
   - `initiator_user_id → users.id not null` — who proposed
   - `target_user_id → users.id nullable` — recipient when an account exists; `null` only for `master_invite_new`
   - `target_email text not null` — always present; redundant when `target_user_id` is set, but useful for audit + token resolution
   - `token text unique nullable` — random 32 bytes base64url; only for `master_invite_new`
   - `status` enum (`proposal_status`): `pending` | `accepted` | `rejected` | `revoked` | `expired` (default `pending`)
   - `expires_at timestamptz not null` (default `now() + 7 days`)
   - `responded_at timestamptz nullable`
   - `created_at`, `updated_at`
   - Indexes: `(target_user_id, status)`, `(initiator_user_id, status)`, unique `(token)` where not null.
   - Partial unique index to enforce idempotency: at most one `pending` proposal per `(initiator_user_id, target_email)` pair.

6. **master_student**
   - `master_id → users.id`, `student_id → users.id`
   - Composite PK `(master_id, student_id)`
   - `created_at`
   - Absence of a row = solo student (or master with no students). The schema allows many-to-many; alpha UI treats it as at most one master per student without enforcing it at the DB level.

7. **belt_history**
   - `id`, `student_id → users.id`
   - `belt belt_enum not null`, `stripes int not null`
   - `awarded_at date not null`, `notes text nullable`
   - Index on `student_id, awarded_at desc`.

8. **training_sessions** (BJJ session — see #3)
   - `id`, `student_id → users.id`
   - `date date not null`, `academy_name text not null`, `type session_type not null`
   - `notes text nullable`, `audio_url text nullable`
   - Index on `student_id, date desc`.

9. **positions**
   - `id`, `name text not null`, `side position_side not null`
   - `is_seed boolean not null default false`, `created_by → users.id nullable`
   - Unique on `(name, side)` to prevent duplicates.

10. **submissions**
    - `id`, `name text not null unique`, `category sub_category not null`
    - `allowed_from_belt belt_enum not null` (the _minimum_ legal belt; "white" means legal from white)
    - `is_seed boolean not null default false`, `created_by → users.id nullable`

11. **techniques**
    - `id`, `name text not null`, `description text nullable`
    - `position_id → positions.id nullable`, `video_url text nullable`
    - `created_by → users.id not null` (master)

12. **student_techniques** — join with state.
    - `student_id → users.id`, `technique_id → techniques.id`
    - `seen_in_class boolean not null default false`
    - `applied_in_role boolean not null default false`
    - `notes text nullable`, `updated_at`
    - Composite PK `(student_id, technique_id)`.

13. **roles_log** — BJJ "roll" (sparring round). Renamed from `roles` to avoid the auth-role overload, and pluralized for the table name. Internally we'll still call the concept a "role" in code where it's unambiguous (e.g. `Role` type). **Confirm naming with the spec author before locking in** — if `roles` is preferred for fidelity, we can quote-escape it, but the `role_enum` collision is real. Default: `roles_log`.
    - `id`, `session_id → training_sessions.id`
    - `result role_result not null`, `end_position_id → positions.id not null`
    - `submission_category sub_category not null`
    - `submission_id → submissions.id nullable` (enrichment)
    - `partner_description text nullable`, `notes text nullable`, `audio_url text nullable`
    - `created_at`, `updated_at`
    - Index on `session_id`, on `(end_position_id)`, on `(submission_id)`.

14. **milestones**
    - `id`, `student_id → users.id`, `created_by → users.id`
    - `title text not null`, `description text nullable`, `target_date date nullable`
    - `status milestone_status not null default 'active'`
    - `linked_position_id → positions.id nullable`
    - `linked_technique_id → techniques.id nullable`
    - Check: at most one of the two `linked_*` is non-null (or allow both — defer; nullable both is fine for now).

15. **master_comments**
    - `id`, `author_id → users.id` (master)
    - `entity_type comment_entity not null`, `entity_id uuid not null`
    - `content text not null`
    - `created_at`
    - Index on `(entity_type, entity_id)` for fetching comments per entity.
    - **No FK** on `entity_id` — it's polymorphic. Add an integrity check via app code; if we ever regret this, switch to one comments-table-per-entity. For an alpha app this is fine.

### 2.4 Migrations

```bash
pnpm drizzle-kit generate   # produces SQL in src/db/migrations
pnpm drizzle-kit migrate    # applies them
```

Add `pnpm db:generate` and `pnpm db:migrate` scripts. Migrations run in CI (against a throwaway branch) and on Vercel deploy via a `postbuild` hook _only if_ we want auto-apply — safer to make it manual for now. Document the manual step.

### 2.5 Seed

`src/db/seed.ts` — idempotent: each insert uses `onConflictDoNothing()` keyed on the natural unique (e.g. `(name, side)` for positions, `name` for submissions). Run with `pnpm db:seed` (which is `tsx src/db/seed.ts`).

Seed contents (from `init.md`):

- **Positions** (each as `{name, side, is_seed: true}`):
  - closed guard (bottom/top), half guard (bottom/top), mount (top/bottom), back (attacking/defending → encode as side: top for attacking, bottom for defending), turtle (neutral), side control (top/bottom), knee on belly (top), north-south (top), standing/clinch (neutral), 50/50 (neutral), deep half guard (bottom), butterfly guard (bottom), spider guard (bottom), lasso guard (bottom), x-guard (bottom).
- **Submissions** with IBJJF allowed_from_belt:
  - rear naked choke — choke — white
  - guillotine — choke — white
  - arm triangle — choke — white
  - triangle choke — choke — white
  - Ezekiel — choke — white
  - bow and arrow — choke — white
  - cross collar choke — choke — white
  - kimura — armlock — white
  - americana — armlock — white
  - omoplata — armlock — white (joint stress; legal from white per IBJJF)
  - armbar — armlock — white
  - wrist lock — armlock — brown (IBJJF: brown+)
  - straight ankle lock — leglock — white
  - kneebar — leglock — brown
  - toe hold — leglock — brown
  - heel hook (inside/outside) — leglock — brown (NoGi adult brown+; for Gi: not legal at any belt under IBJJF Gi rules — note in description). Encode as `brown` and put the Gi caveat in a description column if we add one. **Open question:** do we add a `description` field to `submissions`? Worth it for nuance — add as nullable text now; cheap.

  Verify each value against the current IBJJF rulebook before going live. Treat this list as "good enough for alpha."

### 2.6 Deliverables

- `pnpm db:migrate` against the dev Neon branch creates every table.
- `pnpm db:seed` populates positions and submissions; running it twice doesn't duplicate.
- A one-page `docs/db.md` (only if useful — or a section in README) with: how to reset the dev branch, how to add a migration, the pooled vs. unpooled gotcha.
- Better Auth tables exist (so Phase 1's auth flow actually works end-to-end).

### 2.7 Tests

- `db.spec.ts` — boot the client, run a `select 1`. Smoke test only.
- `seed.spec.ts` — run seed twice, assert row counts match expected.
- `schema.spec.ts` — type-level: ensure FK relations compile (mostly free with Drizzle's `relations` helper).

---

## Phases 3–7 — Sketch only

These will get their own plan files (`phase-3-glossary.md`, etc.) when we're about to start them. Brief shape:

### Phase 3 — Glossary UI

- Routes: `/glossary/positions`, `/glossary/submissions`, `/glossary/techniques`.
- Server functions: list (with belt filter), master-only create/update/delete.
- "Belt-aware" rendering: when a student views submissions, items where `allowed_from_belt > current_belt` get a muted style + a "legal from {belt}" badge. No hiding — visibility builds aspiration.

### Phase 4 — Sessions + Roles (the core flow)

- Pre-log component: 3 large buttons → 1 grid of positions → 1 grid of submission categories. Submits a `training_session` (creating one for today if absent) + a `roles_log` row in a single server function.
- "Today" view: list of today's pre-logs, expandable for enrichment.
- Optimistic mutations via TanStack Query + a small "synced ✓" indicator.
- Audio: capture via MediaRecorder, upload to a blob store. **Defer the storage decision** — use Vercel Blob unless there's a reason not to.

### Phase 5 — Student profile stats

- Read-only dashboard: SQL aggregations (`group by end_position`, `count(*) filter (where result = 'won')`, etc.). Can be done with Drizzle subqueries or raw SQL via `db.execute`. Keep it server-rendered — no client-side aggregation.
- Hard rule from spec: no streaks, no comparisons, no productivity scoring. Charts show _what is being trained_, not _how often you show up_.

### Phase 6 — Milestones + master comments

- Milestone CRUD for master and student (each can create for the student).
- Comment composer attaches to any entity by `(entity_type, entity_id)`. Render inline on each entity's detail view.

### Phase 7 — Belt history

- Master action: "promote student" → form (belt, stripes, date, notes) → inserts `belt_history` row + updates `users.current_belt` + `users.stripes` in a transaction.
- Student profile shows the timeline.

---

## Open questions to resolve before phase 3

1. **Naming:** keep `roles_log` for the BJJ-roll table or insist on `roles`? (Decision blocker for migrations.)
2. **Audio storage:** Vercel Blob, R2, or skip audio entirely for alpha? (Decision blocker only when we hit Phase 4.)
3. **Email provider:** Resend confirmed, or prefer something else (Postmark, SES)? Affects only the invite flow.
4. **IBJJF belt rules:** treat the seeded `allowed_from_belt` values as authoritative or add a citation per row? (Cheap to add a `notes` column on submissions; do it now if we want to.)

## Working agreements for this build

- Each phase ends with a runnable, demoable state. No half-merged phases.
- Migrations are append-only after they touch any database we care about. No editing past migration files; create a new one.
- Server functions are the only way to read/write the DB. No `useQuery` hits an API route directly except for Better Auth's `/api/auth/*`.
- Role checks happen server-side, every time. UI hiding is a courtesy, not a security boundary.
