-- Anzeigendaten je Artikel aus dem Kampagnenbericht (Chris, 02.12.2026)
ALTER TABLE "Article" ADD COLUMN "adImpressions" INTEGER;
ALTER TABLE "Article" ADD COLUMN "adClicks" INTEGER;
ALTER TABLE "Article" ADD COLUMN "adSold" INTEGER;
ALTER TABLE "Article" ADD COLUMN "adRevenue" REAL;
ALTER TABLE "Article" ADD COLUMN "adFees" REAL;
