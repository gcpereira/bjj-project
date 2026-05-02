# BJJ Tracker

Master/student training tracker for Brazilian Jiu-Jitsu. Built with TanStack Start, Drizzle, Neon, and Better Auth.

Spec: [`.plans/init.md`](./.plans/init.md). Implementation plan: [`.plans/implementation-plan.md`](./.plans/implementation-plan.md).

## Status

**Phase 1 — Auth.** Open sign-up with role selector, three master↔student linking flows (master invites new email, master invites existing student, student requests master). Code-complete; runtime requires the schema applied to Neon (see below).

## Setup

Requires Node `>=20` and pnpm `10.x` (see `.nvmrc`, `package.json#packageManager`).

```bash
pnpm install
```

### Environment

Copy `.env.example` to `.env.local` and fill in:

- `DATABASE_URL` — Neon pooled connection string used by the app at runtime.
- `DATABASE_URL_UNPOOLED` — **(required for migrations)** Neon direct connection string with a role that has DDL privileges (`CREATE` on schema `public`). The default `authenticator` role used by Neon Stack Auth integrations is read-only and cannot create tables; use the project owner role here.
- `BETTER_AUTH_SECRET` (or `BETTER_AUTH_API_KEY` — accepted as alias) — at least 32 characters. Generate with `openssl rand -base64 32`.
- `BETTER_AUTH_URL` — public base URL of the app (e.g. `http://localhost:3000`).
- `RESEND_API_KEY` — optional. If unset, invite emails are logged to the server console.

### Database

Generate and apply the Drizzle migrations:

```bash
pnpm db:generate    # produces SQL in src/db/migrations/
pnpm db:migrate     # applies migrations to DATABASE_URL_UNPOOLED || DATABASE_URL
pnpm db:studio      # optional: drizzle studio
```

If the connection role can't create types/tables, `db:migrate` fails with `permission denied for schema public`. Either provide `DATABASE_URL_UNPOOLED` with owner credentials or run `src/db/migrations/0000_*.sql` directly via the Neon SQL editor.

### Run

```bash
pnpm dev          # http://localhost:3000
pnpm typecheck    # tsc --noEmit
pnpm lint         # eslint --max-warnings 0
pnpm build        # production build (Vite + Nitro)
```

## Auth flows

- `/sign-up` — anyone signs up; pick `Student` or `Master` at the form. The first user is **not** auto-promoted to master.
- `/sign-in` — email + password.
- `/` — authenticated landing. Shows the current user, link state, and quick links.
- `/master/students` (master-only) — list of linked students; "invite by email" handles both new emails (token + email) and existing student emails (in-app proposal).
- `/student/master` (student-only) — current master if linked; form to request a master by email.
- `/inbox` — pending proposals where the current user is the recipient; accept or reject. Initiator can revoke their pending proposals from the same page.
- `/accept-invite?token=…` — landing for token-based invites; redirects to `/sign-up?invite=<token>` (or `/inbox` if already signed in).

A solo student (no master linked) is fully usable as an account; the master-specific surfaces are simply absent.

## Layout

```
src/
  routes/             # file-based routes (UI + /api/auth/$ catch-all for Better Auth)
  server/
    auth.ts           # Better Auth instance + drizzle adapter
    auth-helpers.ts   # getSession / requireUser / requireRole / requireMasterOf
    proposals.ts      # createServerFn handlers for the three linking flows
    mail.ts           # Resend wrapper (logs in dev when key is unset)
  lib/
    auth-client.ts    # Better Auth React client with inferAdditionalFields
  db/
    schema.ts         # Drizzle tables + enums (auth + linking only at this phase)
    client.ts         # neon-http drizzle client
    migrations/       # generated SQL
  env.ts              # zod-validated process.env
.plans/               # spec + phase plans
drizzle.config.ts
```
