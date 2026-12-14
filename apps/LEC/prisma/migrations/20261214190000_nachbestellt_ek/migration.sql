-- "Gerade nachbestellt" mit neuem Einkaufspreis (Chris 14.12.2026): der Zugang wird mit diesem EK bewertet, solange Billbee den EK nicht selbst geändert hat. Rein additiv.
ALTER TABLE "Article" ADD COLUMN "reorderedEk" REAL;
