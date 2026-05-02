Build a BJJ (Brazilian Jiu-Jitsu) training tracker web app for a master-student relationship.

## Stack

- **Framework:** TanStack Start with native server functions (no separate API layer)
- **Router:** TanStack Router
- **Data fetching:** TanStack Query
- **Database:** Neon (serverless Postgres)
- **ORM:** Drizzle (with Drizzle migrations)
- **Auth:** Better Auth
- **Hosting:** Vercel
- **Package manager:** pnpm

Do not use Next.js, Hono, or any separate API server. Use TanStack Start server functions for all backend logic.

## Users & Roles

Two roles: **master** and **student**.

- Master creates the academy's glossary (positions, submissions, techniques), creates/comments on milestones, and can view the data of every student linked to them.
- Student logs sessions, roles, and techniques. Enriches their own data.
- The master↔student link is **optional**. The data model supports any combination: master alone, student alone (solo), one master with many linked students, or a student switching/adding masters later. A solo student must be able to use every core feature (sign-up, log sessions/roles, milestones, self-recorded belt promotions) without any master being involved.

Sign-up is open: anyone creates an account at `/sign-up` and chooses their role. There is no "first user becomes master" bootstrap.

User fields: name, email, role, current belt (white/blue/purple/brown/black), stripes (0–4).

Track belt history: every promotion is recorded with belt, stripes, date, and optional notes. A student may self-record promotions when solo; a linked master may record them as well. No source flag — both paths are first-class.

### Linking flow

Three ways for a master↔student link to come into existence, all backed by a single proposal table (see schema):

1. **Master invites a new email.** Token-based: master enters an email; recipient gets a link, sets a password, account is created with role `student` and immediately linked.
2. **Master invites an existing student.** No token: master enters an email that already has an account; recipient sees the proposal in their in-app inbox and accepts/rejects.
3. **Student requests a master.** Student enters a master's email; that master sees the request in their inbox and accepts/rejects.

Recipients can reject; proposals can expire (default 7 days) or be revoked by the initiator. Multiple masters per student is allowed by the schema; the alpha UI treats it as "at most one master" without enforcing it at the DB level.

## Core Data Model

**Session** — one visit to the academy

- Date, academy name (free text), type: class | open_mat
- Optional: general notes, audio note

**Role** — child of a session, represents one sparring round
Pre-log fields (quick capture, 3 taps):

- Result: won | lost | draw
- End position (from position list)
- Submission category: choke | armlock | leglock | other | none

Enrichment fields (optional, added later):

- Partner (free text description, e.g. "purple belt, heavier")
- Specific submission (from submission list)
- Notes (text or audio)

**Position** (seeded glossary)

- Name, side: top | bottom | neutral
- Examples: "closed guard bottom", "mount top", "back attack"
- Pre-populated with standard BJJ positions. Master can add custom ones.

**Submission** (seeded glossary)

- Name, category: choke | armlock | leglock | other
- allowed_from_belt: the minimum belt level where this submission is legal (IBJJF rule reference)
- Pre-populated. Master can add custom ones.

**Technique**

- Name, description, linked position, optional video URL
- Created by master
- Students track: seen in class (boolean), applied in a role (boolean), notes/questions

**Milestone**

- Title, description, optional target date
- Status: active | achieved | dropped
- Created by the student (solo or linked) or by their linked master
- Optionally linked to a position or technique

**Master Comment**

- A linked master can comment on any entity belonging to one of their students: role, session, milestone, technique
- Stores entity type + entity id + content + timestamp
- Solo students simply have no master comments; the comment surfaces are absent until a link exists

## Key UX Principles

1. **Friction-zero pre-log.** During practice, student logs a role in 3 taps: result → end position → submission category. No typing. This is valid data on its own.

2. **Enrichment is optional and async.** After training, student sees the day's pre-logs and can expand them with details. No blocking states, no "pending" pressure. The app trusts the user's own motivation.

3. **Belt-aware glossary.** When browsing submissions, the student sees which ones are legal for their current belt, highlighted clearly.

4. **Master dashboard.** Master sees all students, their recent activity, belt history, and can leave comments on any log entry or milestone.

5. **Student profile (auto-generated).** Based on role history: most common end positions, win/loss ratio by position, most suffered submissions, most applied submissions. Simple stats, no gamification, no streaks.

6. **No surveillance feel.** Track what is being trained and where in the game, never productivity, frequency scores, or comparisons between students.

## Database Schema (Drizzle + Postgres)

Use Drizzle ORM with proper Postgres types. Define all tables in a shared schema file. Use UUIDs as primary keys.

Tables: users, master_student, master_student_proposals, belt_history, sessions, roles, positions, submissions, techniques, student_techniques, milestones, master_comments.

Key relations:

- users.role: "master" | "student"
- master_student: master_id + student_id → users (composite PK). Absence = solo student / master with no students.
- master_student_proposals: pending proposals for the three linking flows; resolves to a master_student row on accept. Includes kind, initiator_user_id, target_user_id (nullable), target_email, optional token, status, expires_at.
- sessions.student_id → users
- roles.session_id → sessions, roles.end_position_id → positions, roles.submission_id → submissions (nullable)
- techniques.created_by → users
- student_techniques: student_id + technique_id, with seen_in_class + applied_in_role booleans
- milestones.student_id + milestones.created_by → users (created_by may equal student_id for solo)
- master_comments: entity_type (role | session | milestone | technique) + entity_id (uuid). Author must be a master linked to the entity's student at write time.

## Seed Data

Pre-populate the glossary with:

Positions: closed guard (bottom/top), half guard (bottom/top), mount (top/bottom), back (attacking/defending), turtle, side control (top/bottom), knee on belly, north-south, standing/clinch, 50/50, deep half guard, butterfly guard, spider guard, lasso guard, x-guard.

Submissions: rear naked choke, guillotine, arm triangle, triangle choke, Ezekiel, bow and arrow, cross collar choke, kimura, americana, omoplata, armbar, wrist lock, heel hook (inside/outside), kneebar, toe hold, straight ankle lock — each with correct allowed_from_belt value per IBJJF rules.

## Phases

Build in this order:

1. Auth (Better Auth — open sign-up with role selector, plus the three linking flows: master invites new email, master invites existing student, student requests master)
2. Drizzle schema + Neon connection + seed script
3. Glossary UI (positions, submissions, techniques — seed + master CRUD)
4. Session + Role logging (pre-log flow first, enrichment second)
5. Student profile stats
6. Milestones + master comments
7. Belt history

Start with phases 1 and 2 only. Do not build everything at once.
