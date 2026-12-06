ALTER TABLE "words" ADD COLUMN "examples" jsonb;--> statement-breakpoint
ALTER TABLE "words" ADD COLUMN "examples_status" text DEFAULT 'none' NOT NULL;--> statement-breakpoint
ALTER TABLE "words" ADD COLUMN "examples_updated_at" timestamp with time zone;