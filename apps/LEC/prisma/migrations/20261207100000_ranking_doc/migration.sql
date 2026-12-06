-- Game Ranking (Reiter „Game Ranking“): Dokumentenspeicher fuer Chris' Spiele-Rangliste. Rein additiv.
CREATE TABLE "RankingDoc" (
    "path" TEXT NOT NULL PRIMARY KEY,
    "data" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL
);
