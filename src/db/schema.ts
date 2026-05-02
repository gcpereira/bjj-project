import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'

export const roleEnum = pgEnum('role', ['master', 'student'])
export const beltEnum = pgEnum('belt', [
  'white',
  'blue',
  'purple',
  'brown',
  'black',
])
export const proposalKindEnum = pgEnum('proposal_kind', [
  'master_invite_new',
  'master_invite_existing',
  'student_request',
])
export const proposalStatusEnum = pgEnum('proposal_status', [
  'pending',
  'accepted',
  'rejected',
  'revoked',
  'expired',
])
export const positionSideEnum = pgEnum('position_side', [
  'top',
  'bottom',
  'neutral',
])
export const subCategoryEnum = pgEnum('sub_category', [
  'choke',
  'armlock',
  'leglock',
  'other',
  'none',
])
export const sessionTypeEnum = pgEnum('session_type', ['class', 'open_mat'])
export const roleResultEnum = pgEnum('role_result', ['won', 'lost', 'draw'])
export const techniqueKindEnum = pgEnum('technique_kind', [
  'submission',
  'technique',
])
export const milestoneStatusEnum = pgEnum('milestone_status', [
  'active',
  'achieved',
  'dropped',
])
export const commentEntityEnum = pgEnum('comment_entity', [
  'role',
  'session',
  'milestone',
  'technique',
])

export const users = pgTable(
  'users',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    name: text('name').notNull(),
    email: text('email').notNull(),
    emailVerified: boolean('email_verified').notNull().default(false),
    image: text('image'),
    role: roleEnum('role').notNull(),
    currentBelt: beltEnum('current_belt').notNull().default('white'),
    stripes: integer('stripes').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex('users_email_key').on(t.email),
    check('users_stripes_range', sql`${t.stripes} between 0 and 4`),
  ],
)

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    token: text('token').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex('sessions_token_key').on(t.token),
    index('sessions_user_id_idx').on(t.userId),
  ],
)

export const accounts = pgTable(
  'accounts',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', {
      withTimezone: true,
    }),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', {
      withTimezone: true,
    }),
    scope: text('scope'),
    password: text('password'),
    idToken: text('id_token'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index('accounts_user_id_idx').on(t.userId)],
)

export const verifications = pgTable(
  'verifications',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index('verifications_identifier_idx').on(t.identifier)],
)

export const masterStudent = pgTable(
  'master_student',
  {
    masterId: uuid('master_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    studentId: uuid('student_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.masterId, t.studentId] }),
    index('master_student_student_idx').on(t.studentId),
  ],
)

export const masterStudentProposals = pgTable(
  'master_student_proposals',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    kind: proposalKindEnum('kind').notNull(),
    initiatorUserId: uuid('initiator_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    targetUserId: uuid('target_user_id').references(() => users.id, {
      onDelete: 'cascade',
    }),
    targetEmail: text('target_email').notNull(),
    token: text('token'),
    status: proposalStatusEnum('status').notNull().default('pending'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    respondedAt: timestamp('responded_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex('proposals_token_key')
      .on(t.token)
      .where(sql`${t.token} is not null`),
    uniqueIndex('proposals_pending_unique')
      .on(t.initiatorUserId, t.targetEmail)
      .where(sql`${t.status} = 'pending'`),
    index('proposals_target_user_idx').on(t.targetUserId, t.status),
    index('proposals_initiator_idx').on(t.initiatorUserId, t.status),
  ],
)

export const positions = pgTable(
  'positions',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    name: text('name').notNull(),
    side: positionSideEnum('side').notNull(),
    description: text('description'),
    isSeed: boolean('is_seed').notNull().default(false),
    createdBy: uuid('created_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex('positions_name_side_key').on(t.name, t.side),
    index('positions_side_idx').on(t.side),
  ],
)

export const techniques = pgTable(
  'techniques',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    name: text('name').notNull(),
    description: text('description'),
    kind: techniqueKindEnum('kind').notNull().default('technique'),
    category: subCategoryEnum('category'),
    allowedFromBelt: beltEnum('allowed_from_belt'),
    positionId: uuid('position_id').references(() => positions.id, {
      onDelete: 'set null',
    }),
    videoUrl: text('video_url'),
    isSeed: boolean('is_seed').notNull().default(false),
    createdBy: uuid('created_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('techniques_position_idx').on(t.positionId),
    index('techniques_kind_idx').on(t.kind),
    uniqueIndex('techniques_submission_name_key')
      .on(t.name)
      .where(sql`${t.kind} = 'submission'`),
    index('techniques_category_idx')
      .on(t.category)
      .where(sql`${t.category} is not null`),
    index('techniques_allowed_idx')
      .on(t.allowedFromBelt)
      .where(sql`${t.allowedFromBelt} is not null`),
  ],
)

export const trainingSessions = pgTable(
  'training_sessions',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    studentId: uuid('student_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    date: date('date').notNull(),
    academyName: text('academy_name').notNull(),
    type: sessionTypeEnum('type').notNull(),
    notes: text('notes'),
    audioUrl: text('audio_url'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index('training_sessions_student_date_idx').on(t.studentId, t.date)],
)

export const sessionTechniques = pgTable(
  'session_techniques',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => trainingSessions.id, { onDelete: 'cascade' }),
    techniqueId: uuid('technique_id')
      .notNull()
      .references(() => techniques.id, { onDelete: 'restrict' }),
    positionId: uuid('position_id').references(() => positions.id, {
      onDelete: 'set null',
    }),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('session_techniques_session_idx').on(t.sessionId),
    index('session_techniques_technique_idx').on(t.techniqueId),
  ],
)

export const rolesLog = pgTable(
  'roles_log',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => trainingSessions.id, { onDelete: 'cascade' }),
    result: roleResultEnum('result').notNull(),
    endPositionId: uuid('end_position_id')
      .notNull()
      .references(() => positions.id, { onDelete: 'restrict' }),
    submissionCategory: subCategoryEnum('submission_category').notNull(),
    submissionId: uuid('submission_id').references(() => techniques.id, {
      onDelete: 'set null',
    }),
    partnerDescription: text('partner_description'),
    notes: text('notes'),
    audioUrl: text('audio_url'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('roles_log_session_idx').on(t.sessionId),
    index('roles_log_position_idx').on(t.endPositionId),
    index('roles_log_submission_idx').on(t.submissionId),
  ],
)

export const milestones = pgTable(
  'milestones',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    studentId: uuid('student_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description'),
    targetDate: date('target_date'),
    status: milestoneStatusEnum('status').notNull().default('active'),
    linkedPositionId: uuid('linked_position_id').references(
      () => positions.id,
      { onDelete: 'set null' },
    ),
    linkedTechniqueId: uuid('linked_technique_id').references(
      () => techniques.id,
      { onDelete: 'set null' },
    ),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('milestones_student_idx').on(t.studentId),
    index('milestones_student_status_idx').on(t.studentId, t.status),
  ],
)

export const masterComments = pgTable(
  'master_comments',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    entityType: commentEntityEnum('entity_type').notNull(),
    entityId: uuid('entity_id').notNull(),
    content: text('content').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('master_comments_entity_idx').on(t.entityType, t.entityId),
    index('master_comments_author_idx').on(t.authorId),
  ],
)

export const beltHistory = pgTable(
  'belt_history',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    studentId: uuid('student_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    belt: beltEnum('belt').notNull(),
    stripes: integer('stripes').notNull(),
    awardedAt: date('awarded_at').notNull(),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('belt_history_student_idx').on(t.studentId),
    check('belt_history_stripes_range', sql`${t.stripes} between 0 and 4`),
  ],
)

export type User = typeof users.$inferSelect
export type NewUser = typeof users.$inferInsert
export type Session = typeof sessions.$inferSelect
export type Position = typeof positions.$inferSelect
export type NewPosition = typeof positions.$inferInsert
export type Technique = typeof techniques.$inferSelect
export type NewTechnique = typeof techniques.$inferInsert
export type Proposal = typeof masterStudentProposals.$inferSelect
export type NewProposal = typeof masterStudentProposals.$inferInsert
export type MasterStudentLink = typeof masterStudent.$inferSelect
export type TrainingSession = typeof trainingSessions.$inferSelect
export type NewTrainingSession = typeof trainingSessions.$inferInsert
export type RoleLog = typeof rolesLog.$inferSelect
export type NewRoleLog = typeof rolesLog.$inferInsert
export type SessionTechnique = typeof sessionTechniques.$inferSelect
export type NewSessionTechnique = typeof sessionTechniques.$inferInsert
export type Milestone = typeof milestones.$inferSelect
export type NewMilestone = typeof milestones.$inferInsert
export type MasterComment = typeof masterComments.$inferSelect
export type NewMasterComment = typeof masterComments.$inferInsert
export type BeltHistoryEntry = typeof beltHistory.$inferSelect
export type NewBeltHistoryEntry = typeof beltHistory.$inferInsert
