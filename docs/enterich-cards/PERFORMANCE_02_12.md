# Performance: Sortiment und Bestellungen (02.12.2026)

Anlass (Chris): „kannst du schauen, dass die Sortiment- und Bestellungen-Seite irgendwie performanter werden?“

## Gemessen (Produktionsbau, Demo-Datenbank mit 1.500 Artikeln, 15.000 Verkäufen, 122 Bestellungen)
| Schritt | Zeit |
|---|---:|
| Alle Artikel mit Fenstern, Marktpreisen, Verkäufen laden (`loadArticleAggregates`) | 160 bis 220 ms |
| Zeilen bauen (`buildFullSortiment`) | 135 bis 170 ms |
| Bestellungen: dieselbe Rechnung noch einmal, nur für die Positionen | 330 bis 390 ms je Aufruf |
| Sortiment-Zeilen als JSON (Daten an den Browser) | 3,4 MB roh, 250 KB gzip |

Die echte Datenbank hat ca. 4.100 Artikel (1.914 aktiv, 2.185 ausgelaufen), also gut das 2,7-Fache.

## Was gebaut ist
- **Gemeinsamer Zwischenspeicher** (`src/lib/dashboard/sortimentCache.ts`): Die Rechnung hinter beiden Seiten läuft einmal und gilt, solange sich die Datenbank nicht ändert. Gültigkeit über `dbSignature` (Änderungszeit und Größe der SQLite-Datei und ihres WAL, `src/lib/db/signature.ts`): jede Schreibaktion macht den Speicher ungültig, ohne dass eine Schreibstelle davon wissen muss. Höchstens 5 Minuten (Zeilen hängen von der Uhrzeit ab). Ein Fehler bleibt nicht hängen; wird während des Ladens geschrieben, gilt der Stand beim nächsten Aufruf als veraltet. Beide Seiten (`/sortiment`, `/bestellungen` samt Bestellung) lesen daraus.
- **Gemessen danach** (Produktionsbau, `next start`):

| Seite | vorher (kalt) | danach (warm) |
|---|---:|---:|
| Bestellungen | 0,42 s | **0,06 bis 0,08 s** |
| Sortiment | 0,86 s | 0,30 bis 0,37 s |

  Nach einem Datenbank-Schreibzugriff ist der erste Aufruf wieder kalt, danach warm.

## Was bleibt (Empfehlung, nicht gebaut)
Beim Sortiment bleibt die Zeit für das Verpacken und Komprimieren der 3,4 MB (echt etwa 9 MB) Zeilen. Der größte Hebel: **ausgelaufene Artikel (53 %) nicht mehr mitschicken**, sondern erst beim Einblenden nachladen. Das ändert Zähler und Doppelt-Erkennung der Seite (sie zählen heute über alle Zeilen, auch ausgelaufene) und braucht deshalb eine eigene Runde: erst serverseitig die Zähler und Doppelten bilden, dann die Zeilen nachladen, dazu Direktlinks auf einen ausgelaufenen Artikel (`?artikel=`) mitliefern.
Kleiner: Zahlen auf vier Stellen runden spart nur etwa 8 % (gzip 17 %).
Dazu steht im Dev-Browser eine Hydration-Warnung aus dem Überblick (`PreisUeberblick`, Attribut-Abweichung zwischen Server und Browser); sie schadet nicht, kostet aber im Browser Zeit und sollte separat gefunden werden.
