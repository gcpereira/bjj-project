CREATE TYPE "public"."role_result" AS ENUM('won', 'lost', 'draw');--> statement-breakpoint
CREATE TYPE "public"."session_type" AS ENUM('class', 'open_mat');--> statement-breakpoint
ALTER TYPE "public"."sub_category" ADD VALUE 'none';--> statement-breakpoint
CREATE TABLE "roles_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"result" "role_result" NOT NULL,
	"end_position_id" uuid NOT NULL,
	"submission_category" "sub_category" NOT NULL,
	"submission_id" uuid,
	"partner_description" text,
	"notes" text,
	"audio_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "training_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"date" date NOT NULL,
	"academy_name" text NOT NULL,
	"type" "session_type" NOT NULL,
	"notes" text,
	"audio_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "roles_log" ADD CONSTRAINT "roles_log_session_id_training_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."training_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roles_log" ADD CONSTRAINT "roles_log_end_position_id_positions_id_fk" FOREIGN KEY ("end_position_id") REFERENCES "public"."positions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roles_log" ADD CONSTRAINT "roles_log_submission_id_submissions_id_fk" FOREIGN KEY ("submission_id") REFERENCES "public"."submissions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "training_sessions" ADD CONSTRAINT "training_sessions_student_id_users_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "roles_log_session_idx" ON "roles_log" USING btree ("session_id");--> statement-breakpoint
CREATE INDEX "roles_log_position_idx" ON "roles_log" USING btree ("end_position_id");--> statement-breakpoint
CREATE INDEX "roles_log_submission_idx" ON "roles_log" USING btree ("submission_id");--> statement-breakpoint
CREATE INDEX "training_sessions_student_date_idx" ON "training_sessions" USING btree ("student_id","date");