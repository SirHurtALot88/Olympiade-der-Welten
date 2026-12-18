-- Protokoll der Hintergrundläufe (18.12.2026): Name, Start, Dauer, Ergebnis, Fehler. Rein additiv, neue Tabelle.
CREATE TABLE "Hintergrundlauf" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "startedAt" DATETIME NOT NULL,
    "dauerMs" INTEGER NOT NULL,
    "ok" BOOLEAN NOT NULL,
    "ergebnis" TEXT,
    "fehler" TEXT
);

CREATE INDEX "Hintergrundlauf_name_startedAt_idx" ON "Hintergrundlauf"("name", "startedAt");
CREATE INDEX "Hintergrundlauf_startedAt_idx" ON "Hintergrundlauf"("startedAt");
