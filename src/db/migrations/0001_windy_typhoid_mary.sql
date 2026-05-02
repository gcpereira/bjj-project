CREATE TYPE "public"."position_side" AS ENUM('top', 'bottom', 'neutral');--> statement-breakpoint
CREATE TYPE "public"."sub_category" AS ENUM('choke', 'armlock', 'leglock', 'other');--> statement-breakpoint
CREATE TABLE "positions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"side" "position_side" NOT NULL,
	"description" text,
	"is_seed" boolean DEFAULT false NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "submissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"category" "sub_category" NOT NULL,
	"allowed_from_belt" "belt" NOT NULL,
	"description" text,
	"is_seed" boolean DEFAULT false NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "techniques" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"position_id" uuid,
	"video_url" text,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "positions" ADD CONSTRAINT "positions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "techniques" ADD CONSTRAINT "techniques_position_id_positions_id_fk" FOREIGN KEY ("position_id") REFERENCES "public"."positions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "techniques" ADD CONSTRAINT "techniques_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "positions_name_side_key" ON "positions" USING btree ("name","side");--> statement-breakpoint
CREATE INDEX "positions_side_idx" ON "positions" USING btree ("side");--> statement-breakpoint
CREATE UNIQUE INDEX "submissions_name_key" ON "submissions" USING btree ("name");--> statement-breakpoint
CREATE INDEX "submissions_category_idx" ON "submissions" USING btree ("category");--> statement-breakpoint
CREATE INDEX "submissions_allowed_idx" ON "submissions" USING btree ("allowed_from_belt");--> statement-breakpoint
CREATE INDEX "techniques_position_idx" ON "techniques" USING btree ("position_id");