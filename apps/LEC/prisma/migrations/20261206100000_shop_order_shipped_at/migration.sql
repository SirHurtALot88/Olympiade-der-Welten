-- Versanddatum der Bestellung (Billbee ShippedAt): Lieferdatum fuer den Steuertag. Rein additiv.
ALTER TABLE "ShopOrder" ADD COLUMN "shippedAt" DATETIME;
