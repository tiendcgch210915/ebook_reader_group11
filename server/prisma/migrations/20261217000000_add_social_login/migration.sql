-- AlterTable (chạy lại an toàn: cột/chỉ mục đã có thì bỏ qua)
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "facebook_id" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "google_id" TEXT;
ALTER TABLE "users" ALTER COLUMN "password_hash" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "users_google_id_key" ON "users"("google_id");
CREATE UNIQUE INDEX IF NOT EXISTS "users_facebook_id_key" ON "users"("facebook_id");