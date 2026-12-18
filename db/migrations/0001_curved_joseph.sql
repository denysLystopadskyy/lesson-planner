CREATE TABLE "group_months" (
	"user_id" text NOT NULL,
	"group_id" uuid NOT NULL,
	"month" text NOT NULL,
	"price_minor" integer NOT NULL,
	CONSTRAINT "group_months_user_id_group_id_month_pk" PRIMARY KEY("user_id","group_id","month"),
	CONSTRAINT "group_months_month_check" CHECK ("group_months"."month" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
	CONSTRAINT "group_months_price_minor_check" CHECK ("group_months"."price_minor" between 0 and 100000000)
);
--> statement-breakpoint
CREATE TABLE "groups" (
	"user_id" text NOT NULL,
	"id" uuid NOT NULL,
	"name" text NOT NULL,
	"price_minor" integer NOT NULL,
	"currency" text NOT NULL,
	"participants" integer,
	"usual_times" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"usual_minutes" integer DEFAULT 60 NOT NULL,
	"position" integer NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "groups_user_id_id_pk" PRIMARY KEY("user_id","id"),
	CONSTRAINT "groups_name_check" CHECK (btrim("groups"."name") <> ''),
	CONSTRAINT "groups_price_minor_check" CHECK ("groups"."price_minor" between 0 and 100000000),
	CONSTRAINT "groups_currency_check" CHECK ("groups"."currency" collate "C" ~ '^[A-Z]{3}$'),
	CONSTRAINT "groups_participants_check" CHECK ("groups"."participants" between 1 and 500),
	CONSTRAINT "groups_usual_minutes_check" CHECK ("groups"."usual_minutes" between 5 and 1440),
	CONSTRAINT "groups_position_check" CHECK ("groups"."position" >= 0),
	CONSTRAINT "groups_usual_times_check" CHECK (jsonb_typeof("groups"."usual_times") = 'object'
        and "groups"."usual_times" - array['1','2','3','4','5','6','7'] = '{}'::jsonb
        and not jsonb_path_exists("groups"."usual_times",
          'strict $.* ? (@.type() != "string" || !(@ like_regex "^([01][0-9]|2[0-3]):[0-5][0-9]$"))'))
);
--> statement-breakpoint
CREATE TABLE "lessons" (
	"user_id" text NOT NULL,
	"id" uuid NOT NULL,
	"group_id" uuid NOT NULL,
	"local_date" date NOT NULL,
	"start_time" text,
	"minutes" integer NOT NULL,
	"time_zone" text NOT NULL,
	"status" text NOT NULL,
	"moved_to" uuid,
	"charged_month" text NOT NULL,
	"still_paid" boolean DEFAULT false NOT NULL,
	"closed_at" timestamp with time zone,
	"earned_price_minor" integer,
	"earned_participants" integer,
	"earned_currency" text,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "lessons_user_id_id_pk" PRIMARY KEY("user_id","id"),
	CONSTRAINT "lessons_minutes_check" CHECK ("lessons"."minutes" between 5 and 1440),
	CONSTRAINT "lessons_time_zone_check" CHECK ("lessons"."time_zone" <> ''),
	CONSTRAINT "lessons_start_time_check" CHECK ("lessons"."start_time" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
	CONSTRAINT "lessons_status_check" CHECK ("lessons"."status" in ('planned', 'completed', 'cancelled', 'postponed', 'moved')),
	CONSTRAINT "lessons_charged_month_check" CHECK ("lessons"."charged_month" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
	CONSTRAINT "lessons_still_paid_check" CHECK (not "lessons"."still_paid" or "lessons"."status" = 'cancelled'),
	CONSTRAINT "lessons_moved_to_check" CHECK (("lessons"."moved_to" is not null) = ("lessons"."status" = 'moved')
        and "lessons"."moved_to" is distinct from "lessons"."id"),
	CONSTRAINT "lessons_closed_check" CHECK (num_nonnulls("lessons"."closed_at", "lessons"."earned_price_minor",
            "lessons"."earned_participants", "lessons"."earned_currency")
          = case when "lessons"."status" = 'completed'
                   or ("lessons"."status" = 'cancelled' and "lessons"."still_paid")
                 then 4 else 0 end),
	CONSTRAINT "lessons_earned_price_minor_check" CHECK ("lessons"."earned_price_minor" between 0 and 100000000),
	CONSTRAINT "lessons_earned_participants_check" CHECK ("lessons"."earned_participants" between 1 and 500),
	CONSTRAINT "lessons_earned_currency_check" CHECK ("lessons"."earned_currency" collate "C" ~ '^[A-Z]{3}$')
);
--> statement-breakpoint
CREATE TABLE "planners" (
	"user_id" text PRIMARY KEY NOT NULL,
	"time_zone" text NOT NULL,
	"confirm_from" date,
	"revision" integer DEFAULT 0 NOT NULL,
	"moved_at" timestamp with time zone,
	"locked" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "planners_time_zone_check" CHECK ("planners"."time_zone" <> ''),
	CONSTRAINT "planners_revision_check" CHECK ("planners"."revision" >= 0)
);
--> statement-breakpoint
CREATE TABLE "row_history" (
	"user_id" text NOT NULL,
	"id" bigint GENERATED ALWAYS AS IDENTITY (sequence name "row_history_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"table_name" text NOT NULL,
	"row_id" text NOT NULL,
	"body" jsonb NOT NULL,
	"change" text NOT NULL,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "row_history_user_id_id_pk" PRIMARY KEY("user_id","id"),
	CONSTRAINT "row_history_table_name_check" CHECK ("row_history"."table_name" in ('planners', 'groups', 'group_months', 'lessons')),
	CONSTRAINT "row_history_change_check" CHECK ("row_history"."change" in ('update', 'delete'))
);
--> statement-breakpoint
ALTER TABLE "group_months" ADD CONSTRAINT "group_months_group_fk" FOREIGN KEY ("user_id","group_id") REFERENCES "public"."groups"("user_id","id") ON DELETE restrict ON UPDATE restrict;--> statement-breakpoint
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_group_fk" FOREIGN KEY ("user_id","group_id") REFERENCES "public"."groups"("user_id","id") ON DELETE restrict ON UPDATE restrict;--> statement-breakpoint
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_moved_to_fk" FOREIGN KEY ("user_id","moved_to") REFERENCES "public"."lessons"("user_id","id") ON DELETE restrict ON UPDATE restrict;--> statement-breakpoint
CREATE INDEX "lessons_user_group_idx" ON "lessons" USING btree ("user_id","group_id");--> statement-breakpoint
CREATE INDEX "lessons_user_moved_to_idx" ON "lessons" USING btree ("user_id","moved_to");--> statement-breakpoint
CREATE INDEX "lessons_user_date_idx" ON "lessons" USING btree ("user_id","local_date");--> statement-breakpoint
CREATE UNIQUE INDEX "lessons_one_active_per_day" ON "lessons" USING btree ("user_id","group_id","local_date") WHERE "lessons"."status" in ('planned', 'completed');