# Laufende Aufträge

Register der Hauptsitzung (Regel: `docs/regeln/arbeitsweise.md`, „Parallel arbeiten“). Jeder Auftrag mit Ort, Branch und
Stand. Erledigtes wandert mit PR-Nummer in die letzte Tabelle.

## Laufend

Stand 07.12. 04:10.

| Auftrag | Ort | Branch | Stand |
|---|---|---|---|
| Basketball: kommt der Formkanal (Formkarten, Captain, Ausrüstung) an? | Agent lokal | `claude/basketball-formkanal-07-12` | Diagnose läuft (Befund aus der Regler-Messung) |
| Sponsoren und Spieltag-Ergebnis zeigen im Live-Spiel die Alt-Seiten (Sichtprüfung Funde 7, 8) | Agent lokal | `claude/sponsoren-ergebnis-altansicht-07-12` | Diagnose läuft |
| Ausrüstung: Regler-Messung (Empfehlung 0,4) | PR #1983 | `claude/ausruestung-regler-messung-07-12` | CI läuft; Regler-Wert entscheidet Chris |
| Hockey-Rollen „Bringt / kostet“ in der Einsatzliste | PR #1967 | `claude/hockey-rollen-bringt-kostet-06-12` | grün, wartet auf Chris' Blick |

## Warteschlange

| Auftrag | Warum wartet |
|---|---|
| Ausrüstungs-Regler auf 0,4 (`OLY_AUSRUESTUNG_REGLER`) | Entscheidung Chris; Server-`.env` |
| `OLY_AUSRUESTUNG` in der Server-`.env`? | Antwort Chris |
| Verkaufsfenster: Board-Bilanz „Verkaufen X · Halten Y“ zurück? | Entscheidung Chris (Fund aus #1965) |
| Training: Band „Zur Taktik“ gekappt (Rest aus #1982) | eigene Entscheidung zum Band |
| Einsatzliste: Formkarten-Knopfnamen gekappt (Rest aus #1982) | nächster Layout-Auftrag |
| Fremde Kasse serverseitig (Slice, Filter, Schreibsperre) | Plan im Backlog (#1961), 2 bis 3 Tage, zusammen mit #13/#16 |
| Verkaufs-Einschätzung alter Stil, Verhandlungstisch-Lücken | nächster Transfermarkt-Auftrag |
| `player-portrait-map.json` aus dem Client, Seite `/foundation` (965 KB) | Rest von #17 (`docs/design/bundle-groessen-06-12.md`) |
| HUD-Funktionen der Engine je Disziplin | letzter geteilter Rest der Engine |
| Breaking: Einsatzliste bei 1080 eng | erledigt 07.12. (siehe `docs/design/breaking-einsatzliste-rest-07-12/`) |
| I-Spy bei k=2: rho 0,68 | eigene Runde für Feldgröße 2 |

## Erledigt (07.12.)

| Auftrag | PR |
|---|---|
| Register Stand 06.12. abends | #1970 |
| Team-Seite: Verträge-Tabelle vollständig (Klassenkollision), Kader-Kachel | #1971 |
| Ausrüstung Phase 2, Kern: Wirkung, Ausrüsten, KI, Stempel | #1972 |
| Gewichtheben: „braucht X kg“ nennt Sinclair (#29) | #1973 |
| Seiten-Wächter: Prüfskript über alle Ansichten (#3) | #1974 |
| Hockey-Shootout-HUD wie im Mockup | #1975 |
| Ausrüstung Phase 2, Seiten: Ausrüsten, Einsatzliste-Spalten, Wirkung an | #1976 |
| Seiten-Wächter-Funde: gekappter Text Home/Marketing/Depth Chart, Ruhm-Plus | #1977 |
| Sichtprüfung 07.12.: Wächter repariert, Lauf über alle Ansichten | #1980 |
| Sichtprüfung-Funde: Inbox-Namen, Spielplan, Tastenkonflikt Shootout, Heben-Bedarf, Verkauf-Vorschau | #1981 |
| Sichtprüfung-Funde Layout: Seitenscroll 32 → 0, gekappte Namen, Plus/Minus-Farbe | #1982 |

## Erledigt (06.12.)

| Auftrag | PR |
|---|---|
| Arena: Bühnen-Tafeln weichen den Spielerkarten aus | #1915 |
| Hockey kürzer (3 × 40 s, Torwart nach Güte; Pp 15,8/23,3, rho k=6 0,829) | #1924 |
| Regel Parallelarbeit, dieses Register | #1927 |
| TDM-Serie: Kantersiege laufen bis zur Mindestdauer (höchstens 7 Gefechte) | #1928 |
| Mini-DM: lange Rollenrunden und Finale (Dauer-Regel neu2) | #1931 |
| I-Spy: Rezept näher an die Matrix (Pp 12,7/9,5, rho k=6 0,860) | #1932 |
| Spurt-Mischung: Hatz und HYROX näher an die Matrix (Pp 8,3/6,4) | #1933 |
| Sichtprüfung: Takeshi-Kameralabel, Goal-Line-Kopfzeile, Hatz | #1934 |
| Takeshi: Rezept für den weiten Kurs (Pp 8,5/8,3, rho k=6 0,890) | #1935 |
| Arena: Wiederholung gebuchter Spiele zeigt das gebuchte Spiel | #1936 |
| Einsatzliste: Feldkasten ragt bei 1920 nicht mehr in die Regler | #1937 |
| Gewichtheben: Duell-Leiste zeigt Paarung und Urteil des Motors | #1938 |
| Arena Bahn: Bahnfläche beginnt unter den Spielerkarten | #1939 |
| Arena-Engine: Module je Disziplin (161 Module, Monolith bytegleich) | #1940 |
| Hockey 0:0 / „Ergebnis 2 : 4“: Diagnose → Lücke beim Wiederabspielen, behoben in #1936 | – |
| Register Stand 06.12. | #1941 |
| Messcache je Disziplin (#24) | #1942 |
| Einsatzliste Breaking: Waffenplan als Blatt | #1943 |
| Mini-DM freigegeben (Chris 06.12.), Abnahme je Kampfrunde | #1945 |
| Engine Phase 2: Funktionen je Disziplin, Bühnen-, Bahn-, Feldspiel-Zweige, Sonden, Anleitung | #1949, #1954, #1956, #1957, #1958, #1959 |
| Gewichtheben: Bühnenzeile nennt kg und Sinclair | #1955 |
| Backlog-Kleinkram, toter newGame-Code, Porträt Lakshmi Ekelemann | #1960 |
| Befund und Plan fremde Kasse serverseitig | #1961 |
| Bundle: Spielerdaten aus dem Browser-Paket (/foundation −54 %), Messwerkzeug (#17/#18) | #1962 |
| Ausrüstung Phase 2: Mockup und Erklärung | #1964 |
| Alter Verkaufs-Host entfernt, Wächter auf den Verkaufstisch, drei Funde behoben | #1965 |
