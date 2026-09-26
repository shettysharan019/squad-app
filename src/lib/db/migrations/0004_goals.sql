CREATE TABLE "goals" (
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"squad_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"r2_key" text NOT NULL,
	"content_type" text NOT NULL,
	"bytes" integer NOT NULL,
	"caption" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "goals_squad_id_user_id_pk" PRIMARY KEY("squad_id","user_id"),
	CONSTRAINT "goals_id_unique" UNIQUE("id"),
	CONSTRAINT "goals_r2_key_unique" UNIQUE("r2_key")
);
--> statement-breakpoint
ALTER TABLE "goals" ADD CONSTRAINT "goals_member_fk" FOREIGN KEY ("squad_id","user_id") REFERENCES "public"."squad_members"("squad_id","user_id") ON DELETE cascade ON UPDATE no action;