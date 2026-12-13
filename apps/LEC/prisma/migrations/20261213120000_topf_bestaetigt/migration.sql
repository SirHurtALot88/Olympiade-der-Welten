-- Topf beim Wareneingang als Pflicht (13.12.2026): Zeitpunkt, an dem Chris den Topf eines Zugangs-Loses bestätigt hat
-- (Rechnung mit ausgewiesener USt = 19 %, ohne = § 25a). null = noch offen. Rein additiv.
ALTER TABLE "StockLot" ADD COLUMN "topfBestaetigt" DATETIME;
