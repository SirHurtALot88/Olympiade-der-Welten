# KI-Klubs geben ihr Geld aus (Stempel `kiGeldNutzen`)

Chris 22.12.: „für den Draft ist alles freigegeben, bis auf den Sicherheitsanteil“, „gerade beim Draft ist es ja nur fair, wenn die Teams versuchen, an ihr Maximum zu gehen“, „dass die irgendwo vielleicht bei 20 bis 30 rauskommen und nicht bei 100“, „alle Teams dürfen 16 Spieler haben plus 2 junge Nachwuchsspieler“.

Nur neue Spiele (`ursprung: "neu"`). Rückweg `OLY_KI_GELD=alt`, Notbremse `alt-sofort`. Abfrage nur `kiGeldNutzenAktivFuer(gameState)`.

## Startdraft

- Keine harte Gehaltssperre; frei ist die Kasse über der Rücklage, Gehalt über den Einnahmen zahlt die Kasse mit (Apron eingerechnet). Mensch und KI gleich.
- Rücklage je GM-Charakter und Finanzwert (`lib/ai/gm-reserve.ts`), Kaderziel 16 für KI-Klubs (`lib/ai/ki-geld-ziel.ts`); in neuen Spielen nur, wenn die Startkasse es trägt (`ki-draft-plan.md`).
- **Offensive GMs** (Star-Jäger, Zocker, Rivalen; dazu Tüftler, Talentbauer, Baumeister, Breitensammler ab Ehrgeiz 7) planen auf die Kasse am Saisonende: Ziel 22 C, nie unter 12 C nach dem Draft, geschätzte Einnahmen = planbar zu Draft-Beginn plus 14 C. Je Pick höherer Mindestpreis.
- **Sparer** (`bargain_hunter`, z. B. Cash Creators): Gehaltssumme bleibt unter der geschätzten 2. Apron-Linie (Chris 22.12.); 16 Spieler gehen vor. Neue Spiele mit `draftApron` (29.12.): Grenze an der 1. Linie für alle KI-Klubs, `ki-draft-plan.md`.
- Bekannt: Klubs, deren Stars besonders viel Sponsorengeld bringen (Mayhem Mavericks), enden trotzdem höher (rund 49 C). Der Sponsor ist beim Draft noch nicht gewählt.

## Gebäude

- In Saison 1 bindet jede Zusage für Arena und Gebäude nur ein Drittel (15 → 5 %, 10 → 3 %), Mensch wie KI (Chris 22.12.: „in Season 1 sind es dann halt 5 % oder so“).
- Nach dem Startdraft bauen KI-Klubs (und delegierte Gebäude-Bereiche) aus dem gebundenen Geld, höchstens zwei Häuser, die Rücklage bleibt stehen (`lib/ai/ki-draft-bau.ts`).
- Wurde nichts gebaut, entfällt die Bindung (keine Vertrauensstrafe).

## Offen

Verkaufserlöse in den Fenstern wieder anlegen und Überschuss nach Fenstern verbauen (eigene Aufgabe).

## Anzeige im Startdraft (23.12.)

`gehalt.gesamt` ist im Startdraft nur der Sperrwert (Vorstandsbetrag + ganze freie Kasse) und wird nie so gezeigt. Office, Budget-Gespräch, Vereinbarung und Draft-Seite lesen `lib/finance/draft-kassen-anzeige.ts`: Gehaltstopf = Vorstandsbetrag, Transfertopf = freie Kasse, dazu der Satz, dass Ablösen und Gehälter über dem Sockel (`haltbarFeste`) aus derselben Kasse kommen. Die Rücklage heißt dort „X im Draft, danach Y“. Sperren und Buchungen unverändert.
