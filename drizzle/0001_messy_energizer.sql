CREATE TABLE "photos" (
	"id" text PRIMARY KEY NOT NULL,
	"farm_id" text NOT NULL,
	"mime" text DEFAULT 'image/jpeg' NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"bytes" integer NOT NULL,
	"data" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "farms" ADD COLUMN "cover_photo_id" text;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "photo_id" text;--> statement-breakpoint
ALTER TABLE "photos" ADD CONSTRAINT "photos_farm_id_farms_id_fk" FOREIGN KEY ("farm_id") REFERENCES "public"."farms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "photos_farm_idx" ON "photos" USING btree ("farm_id");--> statement-breakpoint
ALTER TABLE "farms" ADD CONSTRAINT "farms_cover_photo_id_photos_id_fk" FOREIGN KEY ("cover_photo_id") REFERENCES "public"."photos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_photo_id_photos_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."photos"("id") ON DELETE set null ON UPDATE no action;