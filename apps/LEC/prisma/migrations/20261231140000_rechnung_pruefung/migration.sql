-- Rechnungs-Abgleich (31.12.2026): Rechnungsnummer und Lexoffice-Markierung je Bestellung. Rein additiv.
ALTER TABLE "ShopOrder" ADD COLUMN "invoiceNo" TEXT;
ALTER TABLE "ShopOrder" ADD COLUMN "invoiceDate" DATETIME;
ALTER TABLE "ShopOrder" ADD COLUMN "lexware" TEXT;
ALTER TABLE "ShopOrder" ADD COLUMN "invoiceChecked" DATETIME;
