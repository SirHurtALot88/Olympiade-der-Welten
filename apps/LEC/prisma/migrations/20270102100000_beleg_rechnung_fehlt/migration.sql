-- Display-/Händlerkauf ohne Rechnung (02.01.2027): Beleg mit Vermerk „Rechnung fehlt“. Rein additiv.
ALTER TABLE "TaxVoucher" ADD COLUMN "rechnungFehlt" BOOLEAN NOT NULL DEFAULT false;
