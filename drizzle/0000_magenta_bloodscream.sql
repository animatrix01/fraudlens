CREATE TYPE "public"."entity_type" AS ENUM('upi', 'phone', 'url', 'domain');--> statement-breakpoint
CREATE TYPE "public"."report_status" AS ENUM('pending', 'verified', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."verdict" AS ENUM('safe', 'caution', 'scam');--> statement-breakpoint
CREATE TABLE "api_key" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"prefix" text NOT NULL,
	"key_hash" text NOT NULL,
	"rate_limit" integer DEFAULT 60 NOT NULL,
	"calls" integer DEFAULT 0 NOT NULL,
	"last_used" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "api_key_key_hash_unique" UNIQUE("key_hash")
);
--> statement-breakpoint
CREATE TABLE "detection" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"tactic" text NOT NULL,
	"severity" integer NOT NULL,
	"quote" text,
	"at_second" integer
);
--> statement-breakpoint
CREATE TABLE "guard_session" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"call_sid" text,
	"source" text DEFAULT 'browser' NOT NULL,
	"from_number" text,
	"transcript" text,
	"verdict" "verdict",
	"score" integer,
	"bullets" text,
	"advice" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "report" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entity_id" uuid NOT NULL,
	"category" text NOT NULL,
	"evidence_text" text,
	"reporter_label" text,
	"city" text,
	"status" "report_status" DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "scam_entity" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" "entity_type" NOT NULL,
	"value" text NOT NULL,
	"display_name" text,
	"risk_score" integer DEFAULT 0 NOT NULL,
	"report_count" integer DEFAULT 0 NOT NULL,
	"is_flagged" boolean DEFAULT false NOT NULL,
	"first_seen" timestamp with time zone DEFAULT now() NOT NULL,
	"last_reported" timestamp with time zone,
	CONSTRAINT "scam_entity_value_unique" UNIQUE("value")
);
--> statement-breakpoint
ALTER TABLE "detection" ADD CONSTRAINT "detection_session_id_guard_session_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."guard_session"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "report" ADD CONSTRAINT "report_entity_id_scam_entity_id_fk" FOREIGN KEY ("entity_id") REFERENCES "public"."scam_entity"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "detection_session_idx" ON "detection" USING btree ("session_id");--> statement-breakpoint
CREATE INDEX "report_entity_idx" ON "report" USING btree ("entity_id");--> statement-breakpoint
CREATE INDEX "scam_entity_value_idx" ON "scam_entity" USING btree ("value");