ALTER TABLE "words" ADD COLUMN "pronunciation" jsonb;--> statement-breakpoint
ALTER TABLE "words" ADD COLUMN "pronunciation_status" text DEFAULT 'none' NOT NULL;--> statement-breakpoint
ALTER TABLE "words" ADD COLUMN "pronunciation_updated_at" timestamp with time zone;