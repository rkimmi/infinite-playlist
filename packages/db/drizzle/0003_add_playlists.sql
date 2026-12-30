CREATE TABLE "playlist" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "track" (
	"id" uuid PRIMARY KEY NOT NULL,
	"isrc" text NOT NULL,
	"name" text NOT NULL,
	"artist_name" text NOT NULL,
	"album_name" text NOT NULL,
	"provider_ids" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "track_isrc_unique" UNIQUE("isrc")
);
--> statement-breakpoint
CREATE TABLE "playlist_track" (
	"id" uuid PRIMARY KEY NOT NULL,
	"playlist_id" uuid NOT NULL,
	"track_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "playlist_user" (
	"playlist_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"role" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "playlist_user_playlist_id_user_id_pk" PRIMARY KEY("playlist_id","user_id"),
	CONSTRAINT "playlist_user_role_check" CHECK ("playlist_user"."role" in ('owner', 'maintainer', 'spectator'))
);
--> statement-breakpoint
CREATE TABLE "playlist_provider" (
	"playlist_id" uuid NOT NULL,
	"provider" text NOT NULL,
	"user_id" text NOT NULL,
	"provider_playlist_id" text NOT NULL,
	"last_synced_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "playlist_provider_playlist_id_provider_pk" PRIMARY KEY("playlist_id","provider"),
	CONSTRAINT "playlist_provider_provider_check" CHECK ("playlist_provider"."provider" in ('spotify', 'tidal', 'apple_music'))
);
--> statement-breakpoint
ALTER TABLE "playlist_track" ADD CONSTRAINT "playlist_track_playlist_id_playlist_id_fk" FOREIGN KEY ("playlist_id") REFERENCES "public"."playlist"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "playlist_track" ADD CONSTRAINT "playlist_track_track_id_track_id_fk" FOREIGN KEY ("track_id") REFERENCES "public"."track"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "playlist_user" ADD CONSTRAINT "playlist_user_playlist_id_playlist_id_fk" FOREIGN KEY ("playlist_id") REFERENCES "public"."playlist"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "playlist_user" ADD CONSTRAINT "playlist_user_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "playlist_provider" ADD CONSTRAINT "playlist_provider_playlist_id_playlist_id_fk" FOREIGN KEY ("playlist_id") REFERENCES "public"."playlist"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "playlist_provider" ADD CONSTRAINT "playlist_provider_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "playlist_track_playlist_position_idx" ON "playlist_track" USING btree ("playlist_id","position");--> statement-breakpoint
CREATE INDEX "playlist_track_track_idx" ON "playlist_track" USING btree ("track_id");--> statement-breakpoint
CREATE INDEX "playlist_user_user_idx" ON "playlist_user" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "playlist_provider_user_idx" ON "playlist_provider" USING btree ("user_id");--> statement-breakpoint
CREATE FUNCTION "set_updated_at"() RETURNS trigger AS $$
BEGIN
	NEW."updated_at" = now();
	RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER "playlist_set_updated_at" BEFORE UPDATE ON "playlist" FOR EACH ROW EXECUTE FUNCTION "set_updated_at"();
--> statement-breakpoint
CREATE TRIGGER "track_set_updated_at" BEFORE UPDATE ON "track" FOR EACH ROW EXECUTE FUNCTION "set_updated_at"();
--> statement-breakpoint
CREATE TRIGGER "playlist_track_set_updated_at" BEFORE UPDATE ON "playlist_track" FOR EACH ROW EXECUTE FUNCTION "set_updated_at"();
--> statement-breakpoint
CREATE TRIGGER "playlist_user_set_updated_at" BEFORE UPDATE ON "playlist_user" FOR EACH ROW EXECUTE FUNCTION "set_updated_at"();
--> statement-breakpoint
CREATE TRIGGER "playlist_provider_set_updated_at" BEFORE UPDATE ON "playlist_provider" FOR EACH ROW EXECUTE FUNCTION "set_updated_at"();
