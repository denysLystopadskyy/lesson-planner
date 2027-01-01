ALTER TABLE "groups" ADD COLUMN "color" integer;--> statement-breakpoint
ALTER TABLE "groups" ADD COLUMN "letters" text;--> statement-breakpoint
ALTER TABLE "groups" ADD CONSTRAINT "groups_color_check" CHECK ("groups"."color" between 1 and 8);--> statement-breakpoint
ALTER TABLE "groups" ADD CONSTRAINT "groups_letters_check" CHECK (char_length("groups"."letters") between 1 and 2
        and btrim("groups"."letters") = "groups"."letters");