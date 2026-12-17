ALTER TABLE "notes" ADD COLUMN "source_offset" INTEGER, ADD COLUMN "request_id" UUID;

CREATE UNIQUE INDEX "notes_user_id_request_id_key" ON "notes"("user_id", "request_id");
