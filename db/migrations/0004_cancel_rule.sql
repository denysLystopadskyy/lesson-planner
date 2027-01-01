ALTER TABLE "lessons" DROP CONSTRAINT "lessons_status_check";--> statement-breakpoint
ALTER TABLE "lessons" DROP CONSTRAINT "lessons_closed_check";--> statement-breakpoint
ALTER TABLE "lessons" ADD COLUMN "called_off" text;--> statement-breakpoint
ALTER TABLE "lessons" ADD COLUMN "free_for" uuid;--> statement-breakpoint
ALTER TABLE "lessons" ADD COLUMN "free_written_off" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_free_for_fk" FOREIGN KEY ("user_id","free_for") REFERENCES "public"."lessons"("user_id","id") ON DELETE restrict ON UPDATE restrict;--> statement-breakpoint
CREATE INDEX "lessons_user_free_for_idx" ON "lessons" USING btree ("user_id","free_for");--> statement-breakpoint
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_called_off_check" CHECK ("lessons"."called_off" in ('participants', 'participants-late', 'teacher', 'teacher-late'));--> statement-breakpoint
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_called_off_status_check" CHECK ("lessons"."called_off" is null
        or "lessons"."status" in ('postponed', 'moved', 'written_off')
        or ("lessons"."status" = 'cancelled' and "lessons"."still_paid"
          and "lessons"."called_off" = 'participants-late'));--> statement-breakpoint
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_free_written_off_check" CHECK (not "lessons"."free_written_off"
        or "lessons"."called_off" is not distinct from 'teacher-late');--> statement-breakpoint
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_free_for_check" CHECK ("lessons"."free_for" is distinct from "lessons"."id");--> statement-breakpoint
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_free_price_check" CHECK ("lessons"."free_for" is null or coalesce("lessons"."earned_price_minor", 0) = 0);--> statement-breakpoint
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_status_check" CHECK ("lessons"."status" in ('planned', 'completed', 'cancelled', 'postponed', 'moved', 'written_off'));--> statement-breakpoint
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_closed_check" CHECK (num_nonnulls("lessons"."closed_at", "lessons"."earned_price_minor",
            "lessons"."earned_participants", "lessons"."earned_currency")
          = case when "lessons"."status" in ('completed', 'written_off')
                   or ("lessons"."status" = 'cancelled' and "lessons"."still_paid")
                 then 4 else 0 end);