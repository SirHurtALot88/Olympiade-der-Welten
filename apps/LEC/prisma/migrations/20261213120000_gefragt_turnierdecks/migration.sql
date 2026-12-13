-- AlterTable
ALTER TABLE "GefragtKarte" ADD COLUMN "decks" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "GefragtKarte" ADD COLUMN "kopien" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "GefragtKarte" ADD COLUMN "decksGesamt" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "GefragtKarte_decks_idx" ON "GefragtKarte"("decks");
