-- Aktionspreis bei eBay (Chris, 02.12.2026): der Normalpreis bleibt in ebayPrice.
ALTER TABLE "Article" ADD COLUMN "ebaySalePrice" REAL;
