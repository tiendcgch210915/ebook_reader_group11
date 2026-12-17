ALTER TABLE "pending_registrations"
ALTER COLUMN "name" DROP NOT NULL,
ALTER COLUMN "password_hash" DROP NOT NULL;
