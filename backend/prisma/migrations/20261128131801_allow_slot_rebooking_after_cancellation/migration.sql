-- DropIndex
DROP INDEX "appointments_slot_id_key";

-- CreateIndex
CREATE INDEX "appointments_slot_id_idx" ON "appointments"("slot_id");
