# Laufende Aufträge

Register der Hauptsitzung (Regel: `docs/regeln/arbeitsweise.md`, „Parallel arbeiten“). Jeder Auftrag mit Ort, Branch und
Stand. Erledigtes wandert mit PR-Nummer in die letzte Tabelle.

## Laufend

Stand 07.12. 07:35.

| Auftrag | Ort | Branch | Stand |
|---|---|---|---|
| Mess-Sonden: rho und Pp mit symmetrischer Gast-Aufstellung | Cloud-Sitzung | `claude/sonden-gast-symmetrie-07-12` | rho fertig (Tennis, I-Spy, Basketball unter 0,75), Pp-Läufe rechnen |
| Tennis: rho bei symmetrischer Aufstellung über 0,75 | Cloud-Sitzung | `claude/tennis-rho-sym-07-12` | läuft |
| I-Spy: rho bei symmetrischer Aufstellung über 0,75 | Cloud-Sitzung | `claude/ispy-rho-sym-07-12` | läuft |
| Basketball: rho bei symmetrischer Aufstellung über 0,75 | Cloud-Sitzung | `claude/basketball-rho-sym-07-12` | läuft |
| Hockey-Rollen „Bringt / kostet“ in der Einsatzliste | PR #1967 | `claude/hockey-rollen-bringt-kostet-06-12` | grün, wartet auf Chris' Blick |

## Warteschlange

| Auftrag | Warum wartet |
|---|---|
| Ausrüstungs-Regler auf 0,35 (`OLY_AUSRUESTUNG_REGLER`, Nachmessung #1987) | Entscheidung Chris; Server-`.env` |
| Nebel-Kasse Schritt 2/3 (Auslieferung filtern, Schreibweg absichern) | Fragen an Chris: Transfers/GuV fremder Teams, Historie, Lobby-Startbudget, Cockpit |
| `OLY_AUSRUESTUNG` in der Server-`.env`? | Antwort Chris |
| HUD-Funktionen der Engine je Disziplin | letzter geteilter Rest der Engine |

## Erledigt (07.12.)

| Auftrag | PR |
|---|---|
| Register Stand 06.12. abends | #1970 |
| Verkaufsfenster: Board-Bilanz „Verkaufen X · Halten Y“ zurück: erledigt, Chris ok 07.12. | Branch `claude/verkauf-board-bilanz-07-12` |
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
| Ausrüstung: Regler-Messung (Erstmessung) | #1983 |
| Register Stand 07.12. früh | #1984 |
| Spieltagsergebnis: Alt-Ansicht raus, Tageswertung mit Verletzungsmarke | #1985 |
| Transfermarkt: Verkaufs-Einschätzung neu, Verhandlungstisch mit Apron und erwarteten PP | #1986 |
| Regler-Nachmessung (Gastkopie korrigiert, Empfehlung 0,35), Basketball-Formkanal ist Messartefakt | #1987 |
| Layout-Reste: „Zur Taktik“, Formkarten-Namen, Gegner-Reiter | #1988 |
| Bundle: Porträt-Karte aus dem Browser-Paket (471 → 142 KB) | #1989 |
| Einsatzliste Breaking: Folter-Kette lässt Beschriftung frei | #1990 |
| Nebel-Kasse Schritt 1: Finanz-Slice je Betrachter, Inventur | #1991 |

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
