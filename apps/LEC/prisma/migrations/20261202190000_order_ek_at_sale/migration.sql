-- AlterTable
ALTER TABLE "ShopOrderItem" ADD COLUMN "ekAtSale" REAL;

-- Bestehende Positionen: der heutige EK des Artikels gilt ab jetzt als festgeschrieben.
UPDATE "ShopOrderItem" SET "ekAtSale" = (SELECT "currentEk" FROM "Article" WHERE "Article"."id" = "ShopOrderItem"."articleId" AND "Article"."currentEk" > 0) WHERE "articleId" IS NOT NULL;
