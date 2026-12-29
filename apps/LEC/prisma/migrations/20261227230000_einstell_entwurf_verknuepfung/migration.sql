-- Entwurf kann einen bestehenden LEC-Artikel fortführen (27.12.2026): neue eBay-Nummer wird am alten Artikel hinterlegt. Rein additiv.
ALTER TABLE "EinstellEntwurf" ADD COLUMN "verknuepfArtikelId" TEXT;
