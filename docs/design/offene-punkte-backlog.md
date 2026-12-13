# Offene Punkte (Backlog), bereinigt am 13.12.2026

Stand 13.12., geprüft gegen `origin/main` (Abgleich-Auftrag aus `docs/design/pm-uebergabe-13-12.md` Abschnitt 12, noch auf Branch `origin/claude/pm-uebergabe-final-13-12`, PR #2144). Die alte Fassung (Stand 07.12., 37 KB mit allen erledigten Zeilen) steht in der Git-Historie: `git show ab990ae4d:docs/design/offene-punkte-backlog.md`.

**Regel (Chris, 30.11.):** gefundene Fehler sofort beheben oder hier eintragen (Punkt, Bereich, Schwere, Quelle, Beleg). Beim Beheben die Zeile nach „Erledigt“ verschieben.

**Quellen des Abgleichs:** (1) altes Backlog, (2) `pm-plan-08-12.md` Abschnitte 4 bis 6 (WIP-Branches, Chris' Meldungen 08./09.12.), (3) `pm-uebergabe-12-12.md` („Offene Fragen“, „Nächste Schritte“, „Nachtrag 23:00“), (4) 95 In-Game-Meldungen auf `bug-reports`, (5) offene PRs. Maßstab für „überholt“: Iso-Raute für alle 20 und Kern-Konzept (`kern-konzept-12-12.md`, `iso-alle-20-konzept-12-12.md`), Entscheidungsprotokoll (`entscheidungen-chris.md`), Spiel-Bibel.

**Schwere:** Fehler = etwas tut Falsches oder fehlt als Funktion; Wunsch = neue Funktion oder Politur; Aufräumen = Tempo, toter Code, Doku. **Beleg „unklar“** heißt: ohne laufende App nicht sicher zu klären, Grund steht dabei.

Zählung: 38 offen (O1 bis O38), 5 unklar (K1 bis K5), 31 erledigt (E1 bis E31), 17 überholt (U1 bis U17). Die 95 Meldungen auf `bug-reports` sind in Abschnitt 7 nach Gruppen eingeordnet, nicht einzeln gezählt. Dazu 21 offene PRs (Abschnitt 2) und 10 WIP-Branches (Abschnitt 3), je mit Empfehlung.

## 1. Offen

### 1a. Sicherheit und Mehrspieler (zuerst)

| Nr. | Punkt | Bereich | Schwere | Quelle | Beleg | Vorschlag |
|---|---|---|---|---|---|---|
| O1 | **Ganz-Blob-`PUT /api/singleplayer-state`: ein angemeldeter Mitspieler überschreibt Kader, Namen und Aufstellungen fremder Teams** (gemessen am 07.12.: Franky entfernt einen D-P-Spieler). Geschützt sind nur Kassen, Bilanzen, Erwartungen, Lager. | Mehrspieler, Schreibweg | Fehler (behoben 13.12., gemergt #2151) | Backlog 07.12.; `stabilitaet-07-12.md` Abschnitt 5 (S2); Übergabe 13.12. Abschnitt 12 | `app/api/singleplayer-state/route.ts:344-446`: der PUT übernimmt nur `uebernehmeServerAusruestung` und `uebernehmeServerKassen` (`lib/finance/nebel-kasse-filter.ts:209`) vom Server; weder dort noch in `ausruestung-sicht.ts` kommt `roster`/`lineup` vor. Gegenprobe: 46 API-Dateien nutzen `authorizeServerRoomWrite`, dieser Weg nicht für Kader. | Sonnet-Bau nach dem Muster `uebernehmeServerAusruestung`: für nicht verwaltete Teams (`canOwnerManageTeam`, `resolveAuthoritativeWriteOwnerId`) Kader, Namen, Aufstellungen immer vom Server; Tests Franky gegen Chris-Team, Round-Trip GET→PUT, KI-Teams. Wertung nicht berührt. Zuerst bauen. |
| O2 | **`[auto-server]` TypeError „Cannot read properties of undefined (reading 'map')“ im PUT `/api/singleplayer-state`** (einzige Fehlerprotokoll-Meldung, 07.12. 14:56, aus der Stabilitäts-Testumgebung) | Server, Schreibweg | Fehler | `bug-reports` `bug-2026-12-07T14-56-…` | Stack liegt im Chunk von `app/api/singleplayer-state/route.ts`, Zeile nicht auflösbar; `istSpielstandKoerper` (Zeile ~370) fängt nur das Gerüst ab. Seit 07.12. kamen Nebel-Kasse-Schritt 3 und Transfer-Bilanz dazu, ob der Fehler noch auftritt, ist **unklar**. | Sonnet: PUT mit Teilkörper und alten Spielständen nachstellen (zusammen mit O1, gleiche Route); Fehlerprotokoll der Live-App nach neuen Einträgen fragen. |
| O3 | Online-Raum mit Ramona als dritter Person (Raum kennt Gastgeber und einen Mitspieler) | Mehrspieler, Raum | Wunsch | Backlog; `neues-spiel-modern-30-11.md` Frage 6 | Zurückgestellt (Chris 01.12.: nicht nötig, Chris steuert Ramonas Teams selbst); nicht neu geprüft | Chris-Entscheidung, nur wenn Ramona selbst spielen soll |
| O4 | **Vorstandsgespräch: Vorprüfung und Wirkung rechnen verschieden; das Gespräch wird auch bei Systemablehnung verbraucht** (Chris verliert Gespräche ohne Schuld) | Vorstand | Fehler (behoben 13.12., gemergt #2150) | `pm-plan-08-12.md` Abschnitt 4 (Branch `vorstand-ziel-tausch-konzept-07-12`) | `lib/finance/vorstand-gespraech.ts:200-203` (Vorprüfung nur „irgendein anderes Ziel im Pool“) und `:458-464` (Kommentar „das Gespraech ist trotzdem verbraucht“); Fix-Plan A in `vorstand-ziel-tausch-07-12.md` (nur auf dem Branch/PR-los) | Sonnet-Bau der zwei Sofort-Fixes ohne Stempel (Branch `claude/vorstand-ziel-tausch-konzept-07-12` enthält Mockup und Plan); Umbau des Gesprächs nach Mockup danach Chris-Entscheidung |

### 1b. Fehler

| Nr. | Punkt | Bereich | Schwere | Quelle | Beleg | Vorschlag |
|---|---|---|---|---|---|---|
| O5 | **Arena-Vorspiel: „Weiter: Arena starten“ tut auf der Arena-Seite nichts**, das Ablauf-Fenster öffnet sich über „Zur Battle Arena“ | Arena, Taktgeber | Fehler (behoben 13.12., gemergt #2155) | Backlog; `stabilitaet-07-12.md` Abschnitt 2 (A2) | `lib/foundation/game-flow-controller.ts:928-936` (Schritt `open_arena`); `git grep arena-vorspiel` in `app`/`lib` ohne Treffer, die vorgeschlagene Taktquelle `arena-vorspiel` (`waehleTaktQuelle`) fehlt | Sonnet-Bau nach Vorschlag in `stabilitaet-07-12.md` (Aktion `setPreMatchdayDismissed(true)`); danach Aufnahme. Prüfen, ob der Taktgeber nach dem Spiel „⤓ Zur Seite (Wertung)“ (`ArenaVollflaecheBuehne.tsx:293`) weiterführt (nicht belegt). |
| O6 | **Kontoauszug kennt Startkasse, Kreditaufnahme/-ablösung und Gebäudebau nicht** (Geld stimmt, Zeilen fehlen) | Finanzen, Anzeige | Fehler (behoben 13.12., gemergt #2153)| Backlog; `stabilitaet-07-12.md` Abschnitt 3 | `lib/finance/kontoauszug.ts:17-44`: `KontoauszugArt` hat nur `kaderaufbau`, `kredit_zins/tilgung/eingang_spieltag`, `arena_ausbau`, `gebaeude_unterhalt_spieltag`; kein Startkasse-, Kredit-Aufnahme- oder Gebäudebau-Eintrag | Sonnet-Bau; Gebäudebau jetzt mit Bauzeit (#2036), Zeile beim Baubeginn buchen |
| O7 | Takeshi-/Zeitfahren-Format für Nicht-Battle-Spielstände ableiten | Arena, Formate | Fehler | Backlog „Altlasten“ | nicht neu geprüft; Format-Varianten sind seit 12.12. Teil des Iso-Plans, der Punkt fällt ohnehin in den Takeshi- und Zeitfahren-Umbau | Mit dem Takeshi-/Zeitfahren-Bau abhaken, kein eigener Auftrag |
| O8 | **`nurBattle`-Stempellücke:** Regeln mit `nurBattle` bekommen in Nicht-Battle-Spielständen keinen Stempel | Regel-Stempel | Fehler (behoben 13.12., gemergt #2152)| `pm-plan-08-12.md` Abschnitt 5 (gefunden bei #2035); `pm-uebergabe-12-12.md` „Nächste Schritte“ 5 | `lib/resolve/regel-stempel-kern.ts:51` (Feld `nurBattle`), neuere Regeln setzen es auf `false` (`bauzeit-regel.ts:40`, `gast-rueckfall.ts:61`); kein Commit auf `main` zur Lücke gefunden | Sonnet-Bau: Lücke im Kern nachstellen, Test je `nurBattle`-Regel, Nicht-Battle-Spielstand |
| O9 | Breaking-Arena: Einblendungen „WECHSEL · GANG“ und „GIBT AUF“ liegen übereinander | Arena, Engine-HUD | Fehler (behoben 13.12., PR offen) | Backlog; `stabilitaet-07-12/arena-breaking-einblendungen.jpg` | `arena-engine/43-01-breaking-motor.js:715` und `:756` zeichnen beide Texte, keine Auslöser-Sperre | Mit der Iso-Portierung des Breaking (Kern-Welle 1, Kampf) lösen; sonst kleiner Sonnet-Fix im Modul `43-01` |
| O10 | Kader-Name „Blood Cook Brutta“ in der Arena-Kaderkarte bei 1710 mit „…“ gekappt | Arena-HUD | Fehler (klein) | Backlog; `stabilitaet-07-12.md` Abschnitt 1 | `#kaderL .kkkopf b` in der Engine, nur dokumentiert | Mit dem Iso-HUD erledigen (Turm mit Kürzel statt Kaderkarte, `kern-konzept-12-12.md` Abschnitt 3.5) |
| O11 | **Chris' Meldungen 08./09.12.: Mutator-Chips, Gegner-Aufschlüsselung und Basketball-Skillkarte fehlen seit #2040 im Arena-HUD** | Arena-HUD | Fehler (behoben 13.12., PR offen) | `pm-plan-08-12.md` Abschnitt 5 | `arena-prematch-mutchip` gibt es nur im Vorspiel (`DisciplineStageArena.tsx:3291`); im Arena-HUD-Code (`arena-engine/`) nichts zu „Skillkarte“ oder Gegner-Aufschlüsselung gefunden; Iso-Regel „von den alten Features darf nichts fehlen“ (`entscheidungen-chris.md` 12.12.) | Sonnet: Feature-Inventur je Disziplin gegen das Iso-HUD (Teil der Kontaktbogen-Pflicht), die drei Dinge im neuen HUD einplanen; **Behoben 13.12.:** (1) Mutator-Chips mit Namen, Farbe nach Liste und Trefferzahl in der Arena-Vorstellung (`ArenaVorraum.tsx`, `MutatorChips`) und im Blatt „Leistung“ des HUD (`ArenaOverlayBlaetter.tsx`), Treffer-Chips je eigener Spieler; (2) Gegner-Aufschlüsselung: in der Vorstellung Basis + Rolle (Gegnerzahl ohne Tagesmodifikatoren, Chris 22.11.), im HUD-Blatt „Leistung“ je Spieler beider Teams aufklappbar (Kader-Eignung, Slot, Form, Mutator, Intensität, Summe = `u.eig`, Sonde `__arena.hudDetails`); (3) Basketball-Skillkarte (Bester Fit, neun Sub-Skills mit Herkunft) im Blatt „Leistung“ und in der Engine-Spielerkarte (`arena-engine/71-03-basketball-skillkarte.js`). Alles Anzeige, im Motor-Hash ausgespart (`hash-aus`), Fingerabdruck gleich Soll |
| O12 | Solo/Team-Kennzeichnung in der Aufstellung (Kopfzeile je Disziplin und Einsatz-Zeile) | Einsatzliste | Fehler | `pm-plan-08-12.md` Abschnitt 5 (Chris 09.12.) | `LineupNewLook.tsx:1876` liest `wertungsModusBySide`, die neue `EinsatzlisteModern.tsx` kennt „Modus“ nur als Optimieren/Auffüllen (kein `wertungsModus`); in der Spieltagswertung steht die Marke (`DisciplineStageSpieltagswertung.tsx:409`). Ob `LineupNewLook` im Live-Weg noch gerendert wird, ist **unklar** | Sonnet-Bau, Quelle `lib/resolve/wertungs-modus.ts` (gezeigt = gebucht) |
| O13 | Spieltagswertung zwischen D1 und D2: Gesamt, Rang und Saison-Rang nur als Schloss; Chris will den Zwischenstand (z. B. 3:0) sofort sehen | Spieltagswertung | Wunsch | `pm-plan-08-12.md` Abschnitt 5 (Chris 09.12.); `pm-uebergabe-12-12.md` | `DisciplineStageSpieltagswertung.tsx:417` zeigt „Wird erst mit dem Abpfiff aufgedeckt“; Lesart (vorläufiger Zwischenstand) war „am Samstag mit Chris bestätigen“, keine Bestätigung gefunden | Chris-Entscheidung (Lesart), dann Sonnet; hängt mit WIP `spieltagswertung-sortierung-07-12` zusammen |
| O14 | Trainingstempo: ein Spieler mit +61 Attributpunkten prüfen; Bänder 10/20/40/20/10 mit Abbau in % vom MW nachjustieren? | Training, Entwicklung | Fehler/Frage | `pm-plan-08-12.md` Abschnitt 5 | #2051 (Trainingstempo 1,5) ist auf `main`, ein Folgebefund zum Ausreißer nicht | Sonnet: Ausreißer am Live-Abbild messen; Bänder entscheidet Chris |
| O15 | Formkarten-Plätze: im Code nimmt Platz 1 Plus oder Minus, Platz 2 nur Plus; Chris hatte es umgekehrt beschrieben | Formkarten | Frage | `pm-plan-08-12.md` Abschnitt 5 | Regel in `docs/regeln/wertung-spieler.md` / `formkarten-plusminus-22-11.md`; keine Antwort von Chris im Protokoll | Chris-Entscheidung |

### 1c. Wünsche und Umbau

| Nr. | Punkt | Bereich | Schwere | Quelle | Beleg | Vorschlag |
|---|---|---|---|---|---|---|
| O16 | Eigener Kader: alle Spieler brauchen Figuren; für Franky/Ramona gilt es erst, sobald sie ein Team führen (273 von 439 Kaderplätzen ohne Figur) | PixelLab, Figuren | Wunsch | `figuren-luecken-12-12.md`; Backlog F1 | D-P hat 0 Lücken (`figuren-luecken-12-12.md`, Tabelle); Rahel, Amber, Devlish, Bubblegrim haben Ordner unter `public/sprites/figuren/` | Chris-Entscheidung: Kostenschätzung aus `figuren-luecken-12-12.md` freigeben, sobald Franky/Ramona Teams haben; keine Bestellung ohne Freigabe |
| O17 | Verhandlungstisch: Lücken gegenüber dem Mockup (Kassensturz, Nachher-Gehalt, Potenzial, Einsatzplätze/Depth-Chart-Link, Nebenweg-Etikett, Teamangebote ohne Konzept) | Transfermarkt | Wunsch | Backlog „Altlasten“ | Apron-Balken, erwartete PP, Liga-Rang OVR kamen mit #1986; kein späterer Commit | Chris priorisiert (Teamangebote braucht Konzept) |
| O18 | Hockey-Rollen: „beste Rolle für diesen Spieler“, Basketball-Gegenstück zum Block „Bringt / kostet“ | Einsatzliste | Wunsch | Backlog; `hockey-rollen-06-12.md` | Block „Bringt / kostet“ ist da (#1967), Rest nicht | zurückstellen, geht in Rolle/Waffe-Konzept (#2116) auf |
| O19 | Shootout-HUD: Sichtprüfung in der echten App (Speicherlimit damals) | Arena-HUD | Aufräumen | Backlog | #1975 gemergt (07.12.), Bilder nicht neu geprüft | geht in die Iso-Umbau-Abnahme (Kontaktbogen) auf, kein eigener Auftrag |
| O20 | Neue Ausrüstung: Items per Drag & Drop auf die Plätze ziehen, Pfeil hoch/runter durch die Spieler | Ausrüstung | Wunsch | `pm-plan-08-12.md` Abschnitt 5 (Chris 09.12.) | `git grep draggable` trifft nur Einsatzliste/Cockpit/Formkarten, nicht `app/foundation/ausruestung/` | Sonnet-Bau nach Mockup-Hinweis in `ui-stil.md` (zuerst kleine Skizze) |
| O21 | Spieler-Forderungen sichtbar markieren, Annehmen und Ablehnen | Seiten | Wunsch | `pm-plan-08-12.md` Abschnitt 5 | Forderungs-Zahl in `SpielerModern.tsx:580`, `ContractOfferClient.tsx`; keine Markierung mit Annehmen/Ablehnen gefunden | Sonnet-Bau, Quelle Vertragslogik `lib/contracts/` |
| O22 | Nebel-Stufenfarben auf den **Restseiten** (Spielerlisten, Markt, Draft, Liga-Vergleich) | Scouting-Nebel | Wunsch | `pm-plan-08-12.md` Abschnitt 5; `pm-uebergabe-12-12.md` | Teilweise erledigt in `df3c46c9e` (Stufenfarbe für Werte und Nebel-Bereiche); welche Seiten noch fehlen, ist **unklar** | Sonnet: `scripts/seiten-waechter.mjs` auf die Restseiten laufen lassen |
| O23 | Takeshi neu denken (Wellen zu 4 Figuren, Zwischenzeiten, Geist; Karte füllt halbe Fläche), Bahn-Kontakt, Time-Trial-Fokus per Klick | Arena | Wunsch | `pm-plan-08-12.md` Abschnitt 5 | Konzeptionell in der Iso-Welt aufgegangen (`iso-alle-20-konzept-12-12.md` Takeshi 150×14, Kamera-Modul B2), Bau steht aus; B1 (TDM) und Zeitfahren Z0 bis Z3 (#2132) sind der Anfang | Läuft im Iso-Fahrplan, kein eigener Auftrag; Zeitfahren-Fokus per Klick ist Teil von B2 |
| O24 | Basketball-Countdown (Dreier-Shootout mit knapper Uhr) | Arena | Wunsch | `pm-uebergabe-12-12.md` „Nächste Schritte“ 5 | Branch `claude/basketball-shootout-countdown-07-12` (rho k=2 unter 0,80); Basketball wird als Welle der Iso-Portierung neu gebaut | zurückstellen, mit der Basketball-Welle entscheiden |

### 1d. Aufräumen und Tempo

| Nr. | Punkt | Bereich | Schwere | Quelle | Beleg | Vorschlag |
|---|---|---|---|---|---|---|
| O25 | **Spielstand-Blob zerlegen** (Wachstum etwa 9 MB je Saison, Chris' Stand S3 23,6 MB; `seasonSnapshots`, `persistedSeasonDerivations`) | Persistenz, Tempo | Aufräumen | Backlog Audit 15/16; `stabilitaet-07-12.md` Abschnitt 6 | `lib/persistence/save-repository.ts:760` (`replaceSingleton`), `:1895-1896` schreibt `seasons`/`season_states` komplett; keine Zerlegung auf `main` | **13.12. gemessen und Schritt 1 gebaut**, Plan in `docs/design/spielstand-verkleinern-13-12.md` (gepackt ablegen: Zeile 17 MB → 1,6 MB); Schritte 2 bis 4 offen |
| O26 | Disziplin-/Klassen-/Rassen-Icons verkleinern (69 MB) | Ladezeit | Aufräumen (behoben 13.12., gemergt #2158)| Audit 5 | `public/class-icons` 18 MB, `public/discipline-icons` 31 MB, `public/race-icons` 20 MB; 58 Dateien über 500 KB | Erledigt: alle 58 PNGs auf 384 px (Lanczos, PNG bleibt, oxipng), 71,0 MB auf 7,9 MB (class 18,4 auf 1,9; discipline 32,2 auf 3,8 inkl. SVG; race 20,5 auf 2,2); größte Anzeige ca. 184 px; Verfahren im PR |
| O27 | `globals.css` (1,7 MB, auf jeder Seite) entrümpeln, tote `.nl-`-Klassen | Ladezeit | Aufräumen | Audit 11 | `app/globals.css` 1.675.789 Byte | Sonnet, nach jedem Seitenumbau; mit `knip` kombinieren |
| O28 | Toter Code mit `knip` finden, alte Seiten (`LegacyLineupLabClient`, `*-v2`) mit Tests entfernen | Aufräumen | Aufräumen | Audit 19 | `knip` nicht in `package.json` | Sonnet in Wellen |
| O29 | Seiten-Wächter (`scripts/seiten-waechter.mjs`) in die CI | Qualität | Aufräumen (behoben 13.12., PR offen) | Audit 3, Plan Stufe 2 | Skript da, in `.github/workflows/ci.yml` nur `ci:quelltext-waechter` und `ci:render-waechter` | Sonnet; mit Weiche in der CI (`CLAUDE.md`, CI-Weiche). **Erledigt:** Job `seiten-waechter` in `ci.yml` (Weiche `seiten_laufen`), Tor über Altlastenliste `scripts/seiten-waechter-altlasten.json`, Details `docs/regeln/ui-stil.md` |
| O30 | 25 Browser-Dialoge (`confirm`) durch Rückfragen im neuen Stil ersetzen | UX | Aufräumen | Audit 10 | `git grep` in `app`/`lib`/`components`: 25 Treffer | Sonnet, bei jedem Seitenumbau |
| O31 | Navigation vereinheitlichen, Testwerkzeuge raus | UX | Aufräumen | Audit 9 | nicht neu geprüft; kein Commit seit 07.12. | Sonnet, nach Chris' Wunsch |
| O32 | Tabellen über `BcTable` (Regel „alle sortierbar“) | UX | Aufräumen | Audit 14 | nicht neu geprüft | Sonnet, bei jedem Seitenumbau |
| O33 | Shell entlasten (12.700-Zeilen-Funktion), Spielerdaten-Rest im Browser-Paket | Konflikte, Tempo | Aufräumen | Audit 13, 17 | `FoundationShellRouterBody.tsx`/`use-foundation-shell-router-body-scope.tsx` bestehen; `bundle-groessen-06-12.md` (Rest Porträt-Karte) | Sonnet, große Serie, erst nach Iso-Welle |
| O34 | Spieltag-Auflösung parallel (erst messen) | Tempo | Aufräumen | Audit 25 | `stabilitaet-07-12.md` Abschnitt 6: Median 18,2 s je Spieltag, Vorlauf 7,9 s | zurückstellen, erst bei Beschwerde |
| O35 | Alte Szenen-HTMLs `public/szenen/` (87 MB) | Aufräumen | Aufräumen | Audit 20 | `public/szenen` 87 MB, noch genutzt von `DisciplinePixelScene.tsx` | Fällt mit der Iso-Welt weg; nach jeder portierten Disziplin die Szene löschen |
| O36 | PP-/E1-Anker und -Referenzen nach der ersten vollen Saison aus echten Spielständen neu ziehen (Climbing, Takeshi, Spielzeit, Dauer, TDM-Serie) | Wertung | Aufräumen | Backlog (zwei Zeilen) | wartet auf Saisonende des Live-Spiels (`pp-skala-18-11.md` Abschnitt 8) | Sonnet nach Saisonende; Wertungsänderung (Fingerabdruck, Soll neu) |
| O37 | Takeshi, Zeitfahren, Climbing, Basketball: „im echten Spiel ansehen“ (Sichtabnahme) | Arena, Abnahme | Aufräumen | Backlog | Alte Abnahmen gelten für die alte Bühne, siehe U-Zeile bei Iso | gilt künftig je Disziplin über die Kontaktbogen-Pflicht, kein eigener Auftrag |
| O38 | **Zwei Chris-Server-Schritte:** Sicherungen aufräumen (`sicherungen-aufraeumen.sh`, #26) und tägliches Dropbox-Backup (`docs/regeln/backup.md`, #2139) einrichten, ersten Lauf (`LETZTES-BACKUP.txt`) prüfen | Server | Aufräumen | Backlog Audit 26; Übergabe Abschnitt 8.8 | Skripte auf `main`; ob Cron läuft, ist per HTTPS **nicht prüfbar** | Server-Schritt für Chris (Befehle in `docs/regeln/backup.md`) |
| O39 | Kontoauszug: Kaufzeilen zeigen rohe IDs („player-0606-lilithara (manual_transfermarkt_buy)“) statt Spielername und „Kauf“ | Finanzen, Anzeige | Fehler (behoben 13.12., gemergt #2157) | PM-Sichtprüfung #2153 (13.12.) | `lib/finance/kontoauszug.ts` Zeilentext für `transferHistory`; Aufnahme `aufnahmen-konto/03-kontoauszug-1920.png` | **behoben 13.12.** (Draft-PR): `lib/finance/kontoauszug-texte.ts`, Spielername aus Spielerliste/Verlauf, Transferart und Gegenpartei übersetzt, Gebäude-, Sponsor-, Apron-, Notfall- und Kredit-Zeilen ohne rohe Schlüssel; Test `tests/kontoauszug-texte.test.ts` |
| O40 | Kontoauszug geht in zwei Altständen nicht auf (`new-game-1785823388048-1hf25q` Rest 24,6 C bei S-C, `new-game-1785412846578-h0z7cl` Rest 4,6 C bei P-S) | Finanzen | Prüfen | Abgleich #2153 (13.12.) | aktive und jüngere Stände gehen auf (≤ 0,09 C); vermutlich frühere Buchungsversion | niedrig; nur prüfen, ob noch eine Buchungsart fehlt |
| O41 | `/api/team-settings/ownership` erlaubt ohne Raum jeder angemeldeten Sitzung den Besitzwechsel (war beim Blob-Weg schon so) | Mehrspieler, Sicherheit | Fehler (behoben 13.12., PR in Arbeit: Route nutzt `authorizeTeamDelegationHostFallback`, Test `tests/besitzwechsel-nur-host-o41.test.ts`, gemergt #2156)| Nacharbeit #2151 (13.12.) | `app/api/team-settings/ownership/route.ts` | Sonnet: auf Host des Spielstands (Standard-Besitzer/Ersteller) einengen, Test |
| O42 | Nebel: Ersteller auf `user_local`-Team sieht eigenes Team in einigen Ansichten genebelt (`standings-overview`, `transfermarkt/buy`, KI-Routen `picks-run`, `market-plan-apply`, `roster-fill`) | Mehrspieler, Scouting | Fehler | Nacharbeit #2151 (13.12.) | gemeinsame Regel `ownsTeamAsSaveCreatorOnDefaultSlot` (`lib/foundation/team-control-settings.ts`) dort noch nicht genutzt; heute ohne Folge (alle Stände `created_by` = `user_local`) | Sonnet, wenn Franky eigene Spielstände anlegt |
| O43 | Arena-Vorspiel „Vor dem Anpfiff“ steht als schmale Mittelspalte auf 1920/2560 (Stilregel: jeden cm nutzen) | Arena, Seiten | Fehler | PM-Sichtprüfung #2155 (13.12.) | `app/foundation/discipline-stage/DisciplineStageArena.tsx`, Aufnahme `aufnahmen-vorspiel/1-vorspiel-1920.png` | Mockup-Abgleich, dann Sonnet |
| O44 | Arena-Start: Namensschilder der Läufer stapeln sich übereinander (Takeshi, Startpulk) | Arena, Engine-HUD | Fehler (behoben 13.12., PR offen) | PM-Sichtprüfung #2155 (13.12.) | Aufnahme `aufnahmen-vorspiel/3-arena-laeuft-1920.png`; vermutlich alle Bahn-/Pulk-Disziplinen (Regel „eine für alle 20“) | Sonnet über `arena-engine/`-Module, Kontaktbogen |
| O45 | Seiten-Wächter-Funde (Altlastenliste `scripts/seiten-waechter-altlasten.json`): Seitenscroll auf battleArena, changelog, generator, prize, trainingCompact; Plus/Minus ohne Farbklasse (lineup, marketV2); gekappte Namen (homeV2, players, battleArena, marketV2) | Seiten | Fehler | #2159 (13.12.) | Wächter-Bericht als CI-Artefakt `seiten-waechter` | Sonnet je Seite; behobene Einträge aus der Altlastenliste streichen |
| O46 | Markt, Reiter Verkauf: `POST /api/transfermarkt/sell` schlägt im CI-Abbild fehl (console.error) – im echten Spiel prüfen | Markt | Prüfen | #2159 (13.12.) | im schreibgeschützten Abbild erwartbar | Sonnet: am Live-Abbild (Kopie) verkaufen |
| O47 | Vorspiel-Hinweis „Spieler mit passendem Trait bekommen Bonus-Score und Bonus-PP“ ist im Battle-Modus falsch (Mutator = Form, keine Punkte) | Arena, Text | Fehler (behoben 13.12., PR offen; `lib/battle/mutator-texte.ts`, Text je Modus, Test `tests/mutator-texte-modus.test.ts`) | Bericht O11 (#2160, 13.12.) | `DisciplineStageArena.tsx` ca. 3296; Seite bedient auch den Manager-Modus | Text je Modus |

## 2. Offene PRs: Empfehlung (Stand 13.12.)

| PR | Inhalt | Status | Empfehlung |
|---|---|---|---|
| #2147 | Deploy: neuesten fertigen Zwischenstand ausrollen | Draft, CI läuft, 18 Tests grün | **mergen**, wenn CI grün: löst das Problem „Server stand vier Stunden auf altem Stand“ |
| #2146 | Kommentar: Lacher und Laute, Vorprobe Spott | Draft, CI läuft | **nacharbeiten**: erst Chris' Okay zur Vorprobe, dann neu vertonen; 120 Dateien, danach mergen |
| #2145 | Welten-Illustration: Selfmade-Szenen, Vorlauf Hölle | Draft, CI läuft | **nacharbeiten**: Chris entscheidet Mittelweg oder handgemacht (Abschnitt 11/11a der Übergabe); Drei-Varianten-Mockup mit echter Zeitfahren-Etappe liefern |
| #2144 | PM-Übergabe, finaler Nachtrag | CI läuft | **mergen** (Doku, danach Abschnitt 12 der Übergabe auf diese Liste verweisen) |
| #2143 | Spiel-Bibel: Kommentatoren-Stimmen fest | Draft, 1 Datei | **mergen** (Doku) |
| #2142 | Pilot-Welten-Assets (159 Teile, 10.218 Zeilen) | grün, `clean` | **nacharbeiten, nicht mergen** bis Chris über die Drei-Varianten-Vorlage entschieden hat: sein Urteil war „08/15-Baukasten“; die Teile könnten sonst Altlast werden. Falls Baukasten als Boden bleibt (Liga-Schicht): mergen |
| #2132 | Zeitfahren Iso Z0 bis Z3 (Welt, Regie-Kamera, Karte, Profil) | `unstable`, 16 Jobs grün, 1 läuft | **mergen**, sobald der letzte Job grün ist (reine Anzeige, Fingerabdruck = Soll) |
| #2114 | Bereichs-Steckbriefe, Auftrags-Baukasten | Draft, **Konflikte** (`dirty`) | **nacharbeiten**: main einmergen, Notbehelf „neutrale Bibel-Zeile“ in `agent-auftrag.mjs` entfernen, Wächter-Logik prüft nur Beschreibung und Aufgabe (`pm-uebergabe-12-12.md` Nachtrag 19:10) |
| #2110 | Kapitän neu: Profil aus acht Wirkungen | Draft, **Konflikte**, 81 Dateien | **nacharbeiten**: Bild des Kapitäns-Moments in der Arena fehlt, main einmergen, dann mergen (Branch `claude/kapitaen-bau-07-12`, Wertung berührt, Fingerabdruck-Zeilen im PR nennen) |
| #2034 | Tutorial-Konzept (Mockup) | Draft, `clean` | **Chris-Entscheidung**: ob das Tutorial jetzt kommen soll; Bau-Branch `tutorial-bau-07-12` ohne PR wartet darauf; sonst schließen |
| #2032 | Kapitän-Konzept (Mockup) | Draft, `clean` | **schließen** nach Merge von #2110 (Konzept ist dort umgesetzt) |
| #2024 | Budget-Gespräch: Mockup mit vier Hebeln | Draft | **Chris-Entscheidung**, nicht neu geprüft; sonst schließen (Vorstand-Umbau läuft mit O4) |
| #1968 | Dependabot: 28 Minor/Patch-Updates (npm) | vom 06.12. | **nacharbeiten**: `@dependabot rebase`, CI abwarten, wegen 28 Updates nicht blind mergen |
| #1966 | Dependabot: 9 Action-Updates | vom 06.12. | **mergen** nach grüner CI (klein, ohne Laufzeitrisiko) |
| #1903 | Dependabot: LEC, 4 Updates | vom 05.12. | **mergen** nach grüner CI; LEC hat eigene Weiche |
| #1479 | Football: Spirit↔Awareness-Verschiebung (verworfen) | Draft vom 15.11. | **schließen** (Titel sagt „verworfen“; Football besteht seit 16.11., `stand-aller-disziplinen.md` Zeile 40) |
| #1463 | Football-Rezept nach Budget-Methode (Runde 1) | vom 14.11. | **schließen**: Football ist seit 15./16.11. produktiv geschaltet (Nachtrag in `stand-aller-disziplinen.md`), Rezept anders gelöst |
| #1462 | Football-Rezept-Werkzeug härten | vom 14.11. | **schließen**, falls das Werkzeug (`baue-feldspiel-rezept.mjs`) ohnehin bleibt: Inhalt auf `main` prüfen, sonst Budget-Guard einzeln übernehmen (nicht geprüft) |
| #1441 | Fable-Brainstorm: 20 Disziplinen, Arenen-Fallen | Draft vom 14.11. | **schließen**: im Iso-Konzept und im Hindernis-Baukasten aufgegangen (`iso-alle-20-konzept-12-12.md`) |
| #1439 | Arena-Review: Pixel-Figuren animieren, Duell-Kopfzeile | Draft vom 14.11. | **schließen**: Arena seitdem mehrfach umgebaut, jetzt Iso |
| #1358 | Einsatzliste-Revamp (Mini-Feld, Rollenkarte, Tooltips) | Draft vom 08.11. | **schließen**: `EinsatzlisteModern` (#1994 und Vorgänger) ist der Nachfolger |

## 3. WIP-Branches vom 07.12. (nicht auf `main`)

Geprüft mit `git log origin/main..origin/<branch>`, `git cherry` (Squash-Merges erscheinen als „+“, daher Gegenprüfung: die Testdatei des Branches fehlt auf `main`).

| Branch | Status gegen `main` | Empfehlung |
|---|---|---|
| `claude/kapitaen-bau-07-12` | nicht gemergt (`tests/kapitaens-profil-stempel.test.ts` fehlt), PR #2110 offen | siehe PR #2110 |
| `claude/tutorial-bau-07-12` | nicht gemergt (`tests/tutorial-stand.test.ts` fehlt), 74 Dateien, kein PR | Chris-Entscheidung (siehe #2034); sonst archivieren |
| `claude/punkte-grossdisziplinen-07-12` | nicht gemergt (`tests/punkte-regel-stempel.test.ts` fehlt), kein PR. Wertungsregel 3/1,5/0 bei 5–6 Startern, S1 gemessen: 50,8 % der Punkte aus großen Disziplinen | Chris-Entscheidung (Wertungsänderung); sonst archivieren, nicht rückwirkend einbauen |
| `claude/spieltagswertung-sortierung-07-12` | nicht gemergt (`tests/tabellen-differenz-stempel.test.ts` fehlt), kein PR; Kalibrierung offen | Chris-Entscheidung mit O13 (Messtabelle an Chris) |
| `claude/feldspiel-kamera-07-12` | nicht gemergt, 1 WIP-Commit | **überholt**: Kamera-Modul B2 des Kern-Konzepts (`kern-konzept-12-12.md` Abschnitt 3.4); archivieren |
| `claude/basketball-shootout-countdown-07-12` | nicht gemergt, kein PR | zurückstellen, siehe O24 |
| `claude/arena-spielende-mockup-07-12` | nicht gemergt, Mockup | Chris vorlegen oder verwerfen: der Spielende-Screen gehört in den Iso-Umbau (Regie/Turm, Kern-Konzept 3.5); sonst archivieren |
| `claude/vorstand-ziel-tausch-konzept-07-12` | nicht gemergt, Mockup und Plan; die zwei Fehler sind noch in `main` | siehe O4: Sofort-Fixes bauen, Mockup Chris vorlegen |
| `claude/arena-leiste-oben-07-12` | **gemergt** als #2107 (Squash, `tests/arena-leiste-oben-07-12.test.ts` auf `main`) | Branch löschen |
| `claude/sponsoren-sterne-bau-07-12` | **gemergt** als #2111 | Branch löschen |

## 4. Unklar (nicht ohne App zu klären)

| Nr. | Punkt | Quelle | Grund |
|---|---|---|---|
| K1 | Spieler-/Team-Seite laden beim ersten Aufruf 27,6 / 16,3 MB Bilder | Backlog (`stabilitaet-07-12.md` Abschnitt 6) | `lib/data/mediaAssets.ts:213` kennt eine `thumb`-Variante; ob die Seiten sie nutzen, braucht eine Messung im Browser |
| K2 | Nach „Abrechnung buchen“, „Verträge öffnen“ reagiert die Seite im Testbrowser rund 60 s nicht | Backlog | nur im Browser-Profil messbar |
| K3 | Einsatzliste: „mehr Platz für die Slots, Hover-Infos verdecken keine Karten, Gegner-Aufstellung kompakt daneben“ | `pm-plan-08-12.md` Abschnitt 5 (Chris 08./09.12.) | #1994 (Mitte neu geordnet) kam am 07.12., Chris' Meldung ist neuer; Stand ist nur im Bild erkennbar |
| K4 | Chris' Eichungs-Prozentzahl und Name des Werbesprechers | `pm-uebergabe-12-12.md` „Offene Fragen“ | Prozentzahl (13 % Wochennutzung) steht in der Übergabe; ein Name für den Satyr-Werbesprecher steht nirgends (`spiel-bibel.md` nennt nur die Stimm-ID) |
| K5 | Einzelmeldungen Juli bis August (rund 40 Ein-Zeiler) ohne eigenen Test oder Commit-Beleg, siehe Abschnitt 6 | `bug-reports` | Sonnet-Auftrag: am aktuellen Live-Abbild abhaken, Ergebnis hierher |

## 5. Erledigt (mit Beleg)

| Nr. | Punkt | Beleg |
|---|---|---|
| E1 | Ausrüstung wirkt jetzt (Phase 2: Ausrüsten, Wirkung als flacher Eignungs-Aufschlag, Regler 0,35) | `lib/ausruestung/ausruestung-wirkung.ts`, `ausruestung-ausruesten.ts`; `docs/regeln/wertung-spieler.md:118`; #1993, #1983 |
| E2 | Ruhm-Regel 2, Ausrüstung-Bugs, Verlauf mit Spieltag-Nummer | `ruhm-regel-2-bau-05-12.md`, `tests/ausruestung-verlauf-spieltag.test.ts` |
| E3 | Sponsoren mit Sternen und Liga-Faktor (Ziele neu, Ziel-Beschriftung) | #2111; Branch gemergt |
| E4 | Arena-Steuerleiste oben, Impact unten | #2107, `tests/arena-leiste-oben-07-12.test.ts` |
| E5 | Einsatzliste: Captain gezeigt = gebucht | #2039 |
| E6 | Nebel-Kasse Schritt 1 bis 3 (Slice, gefilterte Auslieferung, Schreibweg `uebernehmeServerKassen`) | `lib/finance/nebel-kasse-filter.ts`, `finanz-vergleich.ts`; Commits `17a01bee8`, `03d9064b9`; `nebel-kasse-schritt2-07-12.md`. Rest „Vorschau-Routen nicht einzeln geprüft“ bleibt dort vermerkt |
| E7 | Vorstands-Transfer-Bilanz | `00aaad8f3`, `4c4587d6c`, `tests/transferbilanz-zaehlt-eigene-transfers.test.ts` |
| E8 | Vertragsende = Verkauf zum VK, Regeltext angepasst | #2031; `CLAUDE.md` Wirtschaft |
| E9 | Gebäude mit Bauzeit | #2036 |
| E10 | Flow nach den Transfers zu Gebäuden und Training | #2033, `tests/flow-gebaeude-training-nach-transfers.test.ts` |
| E11 | Training: Leicht < Mittel < Hart, Trainingstempo 1,5 | #2037, #2051 |
| E12 | Gast-Rückfall symmetrisch | #2035 |
| E13 | er/sie, sein/ihr nach Geschlecht | #2038 |
| E14 | Einlauf-Vorstellung entfernt, neues HUD als Vorgabe | #2040, #2050 |
| E15 | Overlays: Vierergruppen, Parallel-Ergebnisse, Live-Tabelle, Leistung je Spieler | #2047 |
| E16 | Erklärkästen ins ⓘ-Infofenster | #2041 |
| E17 | U gelb, Nebel-Bereiche und Werte in Stufenfarbe, Lager-Vorschau mit Icons | `df3c46c9e` |
| E18 | Tabellen-Wächter und Team-Verträge-Layout, Kader-Delta, Freier-Platz-Kachel, Lakshmi-Porträt, Taktik-Seite 1920 | alte Backlog-Zeilen, erledigt 06.12. (#1906, `tests/team-seite-klassen-kollision.test.ts`) |
| E19 | Gewichtheben-Duell-Leiste und Replay gezeigt = gebucht, Sinclair-Anzeigen | #1938, #1936, `tests/heben-bedarf-06-12.test.ts` |
| E20 | Breaking/I-Spy, Mini-DM, Hockey, TDM Spieldauer; Pp-Abnahmen I-Spy, Takeshi, Spurt | #1907, #1931, #1924, `takeshi-pp-06-12.md`, `spurt-mischung-pp-06-12.md`, `ispy-pp-06-12.md` |
| E21 | Arena-Seite ohne Seitenscroll, Bühnen-Seitenblöcke, Bahn-Seitenrand | `tests/arena-seite-kein-scroll.test.ts`, `tests/arena-seitenrand-vertrag.test.ts` |
| E22 | PixelLab-Kulissen: Climbing (Eisfall, Halle, Übergänge), Takeshi-Burghof, I-Spy-Hallen, Breaking-Folterkeller | `f7c6bd139`, `pixellab-kulissen-07-12.md`, `kulissen-ispy-breaking-07-12.md` |
| E23 | Effizienz-Stufe 1: CLAUDE.md aufgeteilt (#1880), `docs/` aus dem Image (#1879), Lint-Regeln (#1885), Regel-Stempel-Vorlage (#1883), CI nur betroffene Tests (#1881), Messcache (#1942), Engine in Module (#1940 bis #1959), Plus/Minus-Baustein (#1890, #1906), Bundle-Messung | Backlog-Zeilen 1 bis 8, 12, 18, 21, 24 |
| E24 | Server-Stand prüfen, Fehlerprotokoll nach `bug-reports`, Dependabot eingerichtet (Dependabot-PRs laufen), Backup-Skript | `scripts/pruefe-server-stand.ts`, `.github/dependabot.yml`, #2139 |
| E25 | D-P-Kader komplett (alle 14 mit Figur, Rahel/Amber/Devlish/Bubblegrim), 40 neue Tode, Lauf-Streifen | #2042, #2049, `figuren-luecken-12-12.md` |
| E26 | Wächter-Fix und Regel-Wächter | #2100, #2108 |
| E27 | Kommentatoren: Gorrak (Orc Warlock), Vex, Silas v3b, Werbesprecher Satyr, Namen vertont, Tonalität gekoppelt | #2109, #2118, #2131, #2129, #2137; `entscheidungen-chris.md` 12.12. |
| E28 | Diagonal-Animationen, 10 Schiedsrichter-Porträts, Rolle/Waffe-Vorschlag, Figuren-Lücken-Prüfung | #2117, #2116, #2123 |
| E29 | Kern-Konzept, Iso-Konzept, Pilot TDM in der Raute (B1) | #2115, #2124, #2122 |
| E30 | Sound-Recherche, Kommentar-System und Welten-Konzept, Backup-Skript | #2135, #2133, #2134, #2139 |
| E31 | Frühere Fehler aus Meldungen (Ewige Tabelle, Mutatorpunkte in der Saisontabelle, Saisonstand-Rang, Verkaufssperre mit echtem Grund, GuV in laufender Saison, KI-Captain bei negativer Formkarte, Apron) | Wächtertests `tests/ewige-tabelle-medaillen.test.ts`, `ewige-tabelle-nur-abgeschlossene-saisons.test.ts`, `ewige-tabelle-zeigt-den-saison-endstand.test.ts`, `mutatorpunkte-in-der-saisontabelle.test.ts`, `saisonstand-punkte-enthalten-mutator.test.ts`, `saisonstand-rang-hinter-pps.test.ts`, `verkaufssperre-nennt-den-echten-grund.test.ts`, `guv-erscheint-auch-in-der-laufenden-saison.test.ts`, `ai-captain-negative-form-card.test.ts`, `apron-*.test.ts` |

## 6. Überholt (mit Beleg)

| Nr. | Punkt | Grund |
|---|---|---|
| U1 | Alte Arena-Bühnen-Abnahmen und Bildprüfungen (Basketball-Dreier, Bühnen-Durchgänge, Climbing-Wand-Stoßkante, Takeshi-Karte, Shootout-HUD in der alten Bühne) | Iso-Raute für alle 20 (`entscheidungen-chris.md` 12.12.; `iso-alle-20-konzept-12-12.md`); Climbing-Wand steht dort als 20×34-Wand, Abnahme künftig per Kontaktbogen je Disziplin |
| U2 | TDM mit Respawn statt fünf Runden | `kern-konzept-12-12.md` Abschnitt 4.1 (Respawn 5 s, letzte 30 s ohne), Pilot B1 gemergt (#2122), Entscheidung 4 im Konzept |
| U3 | Gewichtheben und Wettessen: komplettes optisches Rework | Kern-Konzept Welle 6 „Neu“ (Strongman-Halle, Tafel als Kampfzone), `spiel-bibel.md` Zeile 66 („keine Altlasten“) |
| U4 | Basketball 1v1 als Format (Konzeptauftrag) | `iso-alle-20-konzept-12-12.md` Zeile 343: Variante 3 Streetball 1 gegen 1, Chris: „passt, wunderschön“; Bau steht in der Basketball-Welle |
| U5 | Feldspiel-Kamera (Branch 07.12.) | Kern-Konzept 3.4 und Baustufe B2 (Kamera-Modul mit Regie, freiem Modus, Zoomstufen) |
| U6 | Time-Trial: Fokus per Klick, selbst scrollen im Höhenprofil | Kern-Konzept 3.4 „Freier Modus“, Streckenleiste; Zeitfahren Z0 bis Z3 in #2132 |
| U7 | Takeshi neu denken (Wellen, Zwischenzeiten, Geist) | Iso-Konzept Takeshi (Welt 150×14), `takeshi-langer-kurs-30-11.md` als Vorgänger |
| U8 | Einblendungs-Schnipsel und Arena-Review-Branches vom 14.11. | #1439, #1441 (Empfehlung: schließen) |
| U9 | Football-Rezept-PRs (#1462, #1463, #1479) | Football produktiv seit 16.11., rho 0,832, Pp 17,6/15,9 (`stand-aller-disziplinen.md:40`) |
| U10 | Probe-Server vor dem Live-Deploy | verworfen (Chris 02.12.) |
| U11 | Alter Seitenmodus des HUDs | #2050 entfernt ihn |
| U12 | Sponsor-Ziele „20 Spieler entwickeln, 6 MW gewinnen“ (Meldung 19.08.) | Ziele mit Sternen und Tracking neu (#2111, `sponsoren-sterne-bau-07-12`) |
| U13 | Mutatorpunkte als Tabellenpunkte (Meldungen 19./22.08.) | Chris' Regel „Mutator = Form, keine Punkte“ (`CLAUDE.md` Wertung); Test `mutatorpunkte-in-der-saisontabelle.test.ts` |
| U14 | Mindestkader als Verkaufsgrund (Meldung 14.08.) | `CLAUDE.md`: Verkaufen immer erlaubt, keine Kadergrößen-Bremse; `verkaufssperre-nennt-den-echten-grund.test.ts` |
| U15 | Wishlist 15 Slots für den Draft (31.07.) | Draft-Neubau (`draft-neubau-kern-18-11.md`), Scouting-Slots je Stufe (`lib/scouting/scouting-wishlist-slots.ts`) |
| U16 | Feldspiel- und Bühnen-Szenen-HTMLs, `DisciplinePixelScene` | Iso-Welt ersetzt sie (siehe O35) |
| U17 | Pilot-Welten-Baukasten als Endform | Chris 13.12.: „08/15-Baukasten“, Drei-Varianten-Vergleich (#2145) |

## 7. In-Game-Meldungen (`bug-reports`, 95 Dateien, 30.07. bis 07.12.)

89 stammen von Chris, 5 von Franky, 1 ist das automatische Fehlerprotokoll (siehe O2). Nach 07.12. kamen keine neuen. Fast alle Notizen stammen aus den Spielstand-Runden Juli bis August; den größten Teil haben die Fix-Runden danach erledigt (Belege E31, U12 bis U15). Einordnung der Gruppen:

| Gruppe (Anzahl ca.) | Beispiele | Stand |
|---|---|---|
| Saisonstand, Rang, Mutatorpunkte, GuV, Ewige Tabelle (16) | Rang falsch, Mutator nicht in Punkten, Medaillen, doppelte Punkte, nur abgeschlossene Saisons | erledigt (E31), Wächtertests |
| Verkauf, Vertragsverlängerung geblockt, Spielerminimum, Saisonübergang blockiert Käufe (6) | „Verkauf geblockt“, „Vertragsverlängerung geblockt“ | erledigt bzw. überholt (U14) |
| KI-Verhalten: Formkarten, Captain, Ermüdung, Training, Kredite, Apron, Gehälter, Gebäude (12) | „Teams setzen Captain trotz negativer Karte“, „KI plant Käufe im Minus“ | teils erledigt (E31 `ai-captain-negative-form-card`); der Rest ist **unklar** (K5), braucht Messung am Live-Spielstand |
| Anzeige-Wünsche Team/Spieler/Saisonstand (Rank-Änderung, Verletzungs-Spalte, Rot bei negativem Cash, Training-Klassen, Portraits größer, PP je Bereich) (18) | | unklar (K5), je Meldung gegen die Seite abhaken |
| Arena und Einsatzliste (Flow hängt, Slot-Reihenfolge, Zeitfahren zu schmal, Sound, Waffen, Tooltips im Endscreen, „Weiter: Training prüfen“) (14) | | Flow-Fixes erledigt (`tests/flow-*`), Waffen/Tooltips/Zeitfahren-Größe gehen in den Iso-Umbau (U1); **Sound** hängt an der Sound-Recherche (#2135, Übergabe 8.6) |
| Gebäude-Rework (Analytics Room, Specialist Wing brauchen einen Zweck) (1) | 04.08. | Analytics Room wirkt seit dem Sponsoren-Umbau auf die Zielachse (`FoundationSponsorsNewLook.tsx:139`); Specialist Wing: **unklar** |
| Awards, Most Improved, Legendäre Spieler ab S2 (3) | | Most-Improved-Erklärung gebaut (`LeagueLeadersNewLook.tsx:186`); Awards/Legendäre: **unklar** |
| Attributbereiche und Filter ohne Scouting (2, 19.11.) | | **unklar**, hängt an Nebel-Stufenfarben (O22) |
| Fehlerprotokoll (1, 07.12.) | `reading 'map'` | O2 |

## 8. Hinweise für die nächste PM-Sitzung

1. Zuerst O1 (Mitspieler überschreibt Kader) und O4 (Vorstandsgespräch verbraucht Gespräche) als Sonnet-Aufträge, beides ohne Wertungsänderung.
2. Dann #2147, #2143, #2144, #2132 mergen (grün abwarten), Konflikt-PRs #2110 und #2114 nacharbeiten lassen.
3. Alte PRs #1462, #1463, #1479, #1441, #1439, #1358 und #2032 (nach #2110) schließen; Branches `arena-leiste-oben-07-12` und `sponsoren-sterne-bau-07-12` löschen.
4. Für Chris bleiben als Entscheidungen: Tutorial (#2034), Budget-Hebel (#2024), Punkte nach Größe, Tabellen-Differenz, Zwischenstand nach D1 (O13), Formkarten-Plätze (O15), Pilot-Welten (#2142/#2145), Blob zerlegen (O25) und die Server-Schritte (O38).
