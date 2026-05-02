CREATE TABLE "belt_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"belt" "belt" NOT NULL,
	"stripes" integer NOT NULL,
	"awarded_at" date NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "belt_history_stripes_range" CHECK ("belt_history"."stripes" between 0 and 4)
);
--> statement-breakpoint
ALTER TABLE "belt_history" ADD CONSTRAINT "belt_history_student_id_users_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "belt_history_student_idx" ON "belt_history" USING btree ("student_id");