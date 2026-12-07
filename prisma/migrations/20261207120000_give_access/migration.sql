-- Give access: pages made by an admin (Admin › Users › New page), claimed by Google email or Instagram handle.
ALTER TYPE "SignUpMethod" ADD VALUE 'ADMIN';

ALTER TABLE "User" ADD COLUMN "accessInstagram" TEXT;

CREATE UNIQUE INDEX "User_accessInstagram_key" ON "User"("accessInstagram");
