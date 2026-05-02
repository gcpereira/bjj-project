CREATE TYPE "public"."technique_kind" AS ENUM('submission', 'technique');--> statement-breakpoint
ALTER TABLE "techniques" DROP CONSTRAINT "techniques_created_by_users_id_fk";
--> statement-breakpoint
ALTER TABLE "techniques" ALTER COLUMN "created_by" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "techniques" ADD CONSTRAINT "techniques_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "techniques" ADD COLUMN "kind" "technique_kind" DEFAULT 'technique' NOT NULL;--> statement-breakpoint
ALTER TABLE "techniques" ADD COLUMN "category" "sub_category";--> statement-breakpoint
ALTER TABLE "techniques" ADD COLUMN "allowed_from_belt" "belt";--> statement-breakpoint
ALTER TABLE "techniques" ADD COLUMN "is_seed" boolean DEFAULT false NOT NULL;--> statement-breakpoint
INSERT INTO "techniques" (id, name, description, kind, category, allowed_from_belt, is_seed, created_by, created_at, updated_at)
SELECT id, name, description, 'submission'::technique_kind, category, allowed_from_belt, is_seed, created_by, created_at, updated_at
FROM "submissions";--> statement-breakpoint
ALTER TABLE "roles_log" DROP CONSTRAINT "roles_log_submission_id_submissions_id_fk";
--> statement-breakpoint
ALTER TABLE "roles_log" ADD CONSTRAINT "roles_log_submission_id_techniques_id_fk" FOREIGN KEY ("submission_id") REFERENCES "public"."techniques"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
DROP TABLE "submissions";--> statement-breakpoint
CREATE INDEX "techniques_kind_idx" ON "techniques" USING btree ("kind");--> statement-breakpoint
CREATE UNIQUE INDEX "techniques_submission_name_key" ON "techniques" USING btree ("name") WHERE "techniques"."kind" = 'submission';--> statement-breakpoint
CREATE INDEX "techniques_category_idx" ON "techniques" USING btree ("category") WHERE "techniques"."category" is not null;--> statement-breakpoint
CREATE INDEX "techniques_allowed_idx" ON "techniques" USING btree ("allowed_from_belt") WHERE "techniques"."allowed_from_belt" is not null;