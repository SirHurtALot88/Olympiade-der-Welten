-- Berichtszeitraum und organische Zahlen je Artikel aus dem Kampagnenbericht (Review 02.12.2026, T5, T6, T8)
ALTER TABLE "Article" ADD COLUMN "trafficFrom" DATETIME;
ALTER TABLE "Article" ADD COLUMN "organicClicks" INTEGER;
ALTER TABLE "Article" ADD COLUMN "organicImpressions" INTEGER;
ALTER TABLE "Article" ADD COLUMN "organicSold" INTEGER;
