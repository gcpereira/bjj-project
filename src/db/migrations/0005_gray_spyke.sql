CREATE TYPE "public"."comment_entity" AS ENUM('role', 'session', 'milestone', 'technique');--> statement-breakpoint
CREATE TYPE "public"."milestone_status" AS ENUM('active', 'achieved', 'dropped');--> statement-breakpoint
CREATE TABLE "master_comments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"author_id" uuid NOT NULL,
	"entity_type" "comment_entity" NOT NULL,
	"entity_id" uuid NOT NULL,
	"content" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "milestones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"created_by" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"target_date" date,
	"status" "milestone_status" DEFAULT 'active' NOT NULL,
	"linked_position_id" uuid,
	"linked_technique_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "master_comments" ADD CONSTRAINT "master_comments_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_student_id_users_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_linked_position_id_positions_id_fk" FOREIGN KEY ("linked_position_id") REFERENCES "public"."positions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_linked_technique_id_techniques_id_fk" FOREIGN KEY ("linked_technique_id") REFERENCES "public"."techniques"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "master_comments_entity_idx" ON "master_comments" USING btree ("entity_type","entity_id");--> statement-breakpoint
CREATE INDEX "master_comments_author_idx" ON "master_comments" USING btree ("author_id");--> statement-breakpoint
CREATE INDEX "milestones_student_idx" ON "milestones" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "milestones_student_status_idx" ON "milestones" USING btree ("student_id","status");