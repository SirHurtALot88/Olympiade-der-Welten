-- CreateTable
CREATE TABLE "GefragtKarte" (
    "ygoId" INTEGER NOT NULL PRIMARY KEY,
    "nameEn" TEXT NOT NULL,
    "nameDe" TEXT,
    "views" INTEGER NOT NULL,
    "viewsWeek" INTEGER NOT NULL,
    "codes" TEXT NOT NULL,
    "drucke" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE INDEX "GefragtKarte_views_idx" ON "GefragtKarte"("views");
