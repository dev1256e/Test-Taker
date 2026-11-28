ALTER TYPE "public"."proctor_event_type" ADD VALUE 'MULTI_TAB';--> statement-breakpoint
ALTER TYPE "public"."proctor_event_type" ADD VALUE 'HEARTBEAT_MISSING';--> statement-breakpoint
ALTER TYPE "public"."proctor_event_type" ADD VALUE 'LARGE_INSERT';--> statement-breakpoint
CREATE TABLE "rate_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	"window_start" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "attempts" ADD COLUMN "server_flag_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "attempts" ADD COLUMN "last_heartbeat_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "attempts" ADD COLUMN "heartbeat_flagged_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "attempts" ADD COLUMN "last_instance_id" text;--> statement-breakpoint
ALTER TABLE "attempts" ADD COLUMN "prev_instance_id" text;