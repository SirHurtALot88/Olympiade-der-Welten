# Olympiade der Welten — Kontext für Agenten

## Pflege dieser Datei

- **Höchstgröße 25.000 Zeichen** (Wächter `tests/claude-md-groesse.test.ts`). Jeder Agent liest diese Datei bei jedem Auftrag komplett; was nicht jeder Auftrag braucht, steht in `docs/regeln/*.md`.
- **Neue Stände ersetzen alte.** Verlauf und Überholtes wandern nach `docs/CLAUDE-ALT.md` (zum Nachschlagen, wird nie automatisch geladen).
- **Keine Messprotokolle und keine Fingerabdruck-Historie in der Wurzel.** Fachdetails gehören in `docs/regeln/*.md`; die Wurzel hat Kurzform und Verbote.
- **Kein `@`-Import in irgendeiner CLAUDE.md** (er würde alles wieder immer laden). Unterordner-CLAUDE.md sind 2 bis 5 Zeilen mit Verweis auf die Fachregel.
- Neue Chris-Regel: ins passende `docs/regeln/*.md` wörtlich mit Datum, hier höchstens ein Einzeiler; neue Fachdatei im Verzeichnis ganz unten eintragen.

## Server und Spielstände (Details: `docs/regeln/server-betrieb.md`)

Die Olympiade läuft **ausschließlich** auf dem Hetzner-Server `OlympiadeServer` (IPv4 `135.181.102.2`, IPv6 `2a01:4f9:c012:9009::`, Benutzer `root`). Nichts wird lokal gespielt oder gespeichert; „der Spielstand“ ist der auf dem Server.
App `https://olympiade.duckdns.org/foundation`, Healthcheck `https://olympiade.duckdns.org/api/health`, Repo dort `/root/Olympiade-der-Welten`, Spielstand `/app/data/persistence/oly-app.sqlite` (Volume `oly-data`), `deploy/hetzner/docker-compose.yml`, Dienst `oly-app`. Zugang und `deploy/hetzner/.env` hat Chris, nie im Repo.
- **Per SSH kommen Agenten nicht an den Server, per HTTPS schon**. Vor jeder Aussage „komme nicht ran“ neu messen. Die App steht hinter `/login`; Testbenutzer **Franky** (Passwort bei Chris, nie ins Repo). Live-Tests legen echte Spielstände an: eigene Kartenschmiede-Testabende danach löschen (`DELETE /api/kartenschmiede/spielstaende/<id>`, nur `gespeichertVon: "Franky"`).
- **Befehle für Chris immer ohne nachgestellte `#`-Kommentare** (seine Shell ist zsh); Erklärungen in den Fließtext.
- **Spielstände holen:** `git fetch origin live-save`, dann `git show origin/live-save:data/online-saves/hetzner-live.sqlite.gz > /tmp/abbild.gz`, `gunzip -c /tmp/abbild.gz > /tmp/abbild.sqlite`, Werkzeuge mit `OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite` auf die **Kopie** richten. Der SessionStart-Hook macht das; ein Store mit Spielständen wird nie überschrieben.
- **Chris' In-Game-Meldungen** (Flagge im Spiel) liegen auf dem Branch `bug-reports`: `git fetch origin bug-reports`, `git ls-tree -r --name-only origin/bug-reports`, `git show origin/bug-reports:data/bug-reports/<datei>.json`. Vor jeder Runde einmal lesen (`docs/BUGFIXING_AGENT.md`).
- **Zuerst prüfen:** `npx tsx scripts/pruefe-spiegel-frische.ts`. Ein veraltetes Abbild sieht aus wie ein gültiger Spielstand. Reparatur nur durch Chris auf dem Server: `bash deploy/hetzner/spiegel-reparieren.sh`.
- **`npm run dev` lokal nur so:** `OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 npm run dev` (sonst committet und pusht der Auto-Export Spielstände auf `main`).
- **Sichtprüfung immer am aktuellen Spielstand** (Chris, 01.12.): Abbild aus `live-save` holen, Seiten als Chris' aktives Team ansehen, nicht an einem frischen Testspiel (Details `docs/regeln/ui-stil.md`).
- **Zurückspielen auf den Server nur über `deploy/hetzner/pull-repaired-save.sh`** (WAL-Dateien!), Kader auffüllen nur über `deploy/hetzner/kader-auffuellen.sh` (ohne Schalter nur Bericht).
- **Deploy:** `auto-deploy.sh` pollt `main` (`--ff-only`); gebaut wird per GitHub-Workflow `oly-image.yml` bzw. `lec-image.yml` (GHCR), nicht auf dem Server (3,7 GB RAM). „No space left“: zuerst `df -h /mnt/HC_Volume_106761772`.

## Abnahme jeder Disziplin (Details und Werkzeuge: `docs/regeln/abnahme-arena.md`)

- **Ein Spiel, nicht eine Saison, für alle zwanzig Disziplinen** (Chris, 02.09.): Die Abnahmezahl ist **rho in EINEM Spiel: harte Mindestschranke 0,75 (seit 17.11.), Ziel über 0,80, angestrebt 0,85.** Gemessen nur gegen die **reine Eignung** (ohne Form, Moral, Formkarten, Ausrüstung, Zurufe; Chris, 22.11.).
- **Mehr Ereignisse helfen fast nie; wer rho heben will, arbeitet an der Validität (Rezept, Kanäle), nicht an der Uhr.** Ehrlicher als nackte Rangkorrelation: Star auf Rang 1 und Paartreue mit Abstand. Sonden: `scripts/miss-alle-disziplinen.mjs [spiele] [disziplin ...]` (`--node` ohne Chromium), `scripts/miss-feldspiel-rangtreue.mjs`, `scripts/miss-rangtreue-nach-rolle.mjs`; Stand `docs/design/stand-aller-disziplinen.md`. Wächter: `scripts/pruefe-rangtreue-schranke.mjs`.
- **Sonden messen symmetrisch** (Gast wie Heim nach Disziplinwert, Standard seit 07.12.; alte Sonde nur `--gast-unsortiert`); maßgeblich ist die sym-Zahl (Regel `abnahme-arena.md`).
- **Pp-Abweichung ≤ 25 (Pflichtschranke), Optimum < 15**, zwei unabhängige Saatstämme, Messung `scripts/messe-arena-einfluss.mjs` / `einflussVon(dId,n)`. Bei Konflikt hat rho Vorrang vor der Pp-Zahl.
- **Spieldauer:** 3 bis 5 Minuten, Ziel etwa 4, bei vollem Kader (k=6); **keine Zeitlupe**, Abspieltempo überall natürlich und gleich. Messung `scripts/miss-spieldauer-gebucht.mjs`.
- **Fingerabdruck der Wertung:** `env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen`. **Aktuelle Sollwerte: `data/generated/wertung-fingerabdruck-soll.json`.** Wer die Wertung absichtlich ändert, schreibt sie mit `--soll-schreiben` neu und nennt im PR die geänderten Zeilen. **Reine Anzeige darf ihn nicht bewegen; neue Felder an Läufer-/Spielerobjekten in eine WeakMap bzw. modulweite Arrays, nicht ans Objekt.** Läuft mehrere Minuten: in den Hintergrund, nur das Ende lesen.
- **Bild = Wertung, Kontakte nur bei echter Nähe** (Chris, 13.12.): Tackle, Sturz, Hilfe, Windschatten u. a. gibt es nur, wenn beide Figuren in Rechnung UND Bild direkt beieinander sind (Zeitfahren höchstens 1,4 m); Messhebel erzwingen nie Nähe (`docs/regeln/abnahme-arena.md`).
- **Sicht-Wächter „Bild = Wertung“** (Chris, 13.12.): Nähe, Blickrichtung, Kamera, Weg laufen in der CI (`tests/arena-sicht-waechter.test.ts`) und gehören in jede Disziplin-Abnahme; bekannte Fehler nur mit Grund in `ERWARTET_ROT`; `docs/regeln/sicht-waechter.md`.
- **Format wird je Spiel gezogen** (`FORMAT_VARIANTEN`, Abfrage nur `formatVarianteFuer`); jedes Format hat Rückweg-Schalter, Stempel und Schutzsumme.
- **TDM-Format (Chris, 13.12.):** Hauptformat Respawn (4:00, Rückkehr nach 5 s, letzte 30 s ohne Rückkehr, Team = Ausschaltungen), nicht je Spiel gezogen; Stempel `tdmFormat`, Rückweg `OLY_TDM_FORMAT=alt`/`alt-sofort` (= Best of 3, Schutzsumme `TDM-SERIE-ALT`); `docs/design/tdm-benchmark-bau-13-12.md` (P7).

## Eignungsmatrix gesperrt (endgültig, alle 20 Disziplinen; Details `docs/regeln/abnahme-arena.md`)

- `lib/player-generator/official-discipline-weights.ts` bleibt **unangetastet**; **nicht mehr nachfragen** (Chris, 21.09.). Einziger legitimer Weg bei abweichender Gewichtung: Override auf tieferer Ebene (Muster `lib/player-generator/spiel-eignung-overrides.ts`), dokumentiert je Disziplin.
- **Die Matrixgewichte müssen in der Mechanik auch ankommen** (Budget-Methode, Pp-Abweichung ≤ 25 als Pflichtprüfung für jede Disziplin, jede neue Mechanik, jedes Rezept).
- **Ausgleichspflicht nur bei ausdrücklicher Chris-Freigabe:** jedes der zwölf Attribute summiert sich über 20 Disziplinen auf 166 oder 167 und **MUSS so bleiben**; vorher Stand sichern (`docs/design/matrix-backups/`), Erhöhung durch Senkung desselben Attributs bei anderen Disziplinen ausgleichen, Zeilensumme nachrechnen (`docs/design/matrix-ausgleichspflicht-15-11.md`).
- **Mehrere Wege zum Erfolg** (Design-Leitlinie): Primärweg plus Nebenweg(e) über andere Attribute, wo ohnehin neu gebaut wird; kein Auftrag, alles anzufassen.

## Regel-Stempel-Muster (gilt für jede neue Regel)

- **Die Regel steht im Spielstand (`seasonState.<regel>`), nie in einer Prozessvariable.** Jeder Rechenweg fragt die `…Fuer(gameState)`-Funktion des Moduls in `lib/resolve/`, nie `process.env`.
- Neues Spiel: ab Saison 1; laufender Spielstand: ab dem nächsten Saisonwechsel (bzw. Spieltag, wie im Modul dokumentiert); gebuchte Spieltage behalten ihre Regel.
- **Rückweg-Schalter `OLY_…=alt` bzw. `=aus`, Notbremse `=aus-sofort`/`…-sofort`**, nur Server (compose + `deploy/hetzner/.env`; `NEXT_PUBLIC_*` nur wo nötig, dann auch Dockerfile und GHCR-Workflow).
- **Ligaregeln nur befristet** (wenige Spieltage bis höchstens eine Saison) als Stempel, nie dauerhaft im Code; ligaweite Ereignisse treffen alle Teams gleich. Ligaformat vorerst 2×16.
- Gezeigt = gebucht: Anzeige und Buchung lesen dieselbe Funktion.
- **Neue Regel anlegen:** `node scripts/neue-regel.mjs <name> --env OLY_… [--umschlag] [--build-arg] [--trocken]` (Kern `lib/resolve/regel-stempel-kern.ts`); er druckt die verbleibenden Handstellen als Checkliste (`docs/regeln/regel-stempel-vorlage.md`).

## Wertung der Spieler (Details `docs/regeln/wertung-spieler.md`)

- **Form, Moral, Formkarten** sind scharf (Schalter `OLY_FORM_MORAL`, `OLY_FORMKARTEN_FARBREGEL`, `OLY_FORMKARTEN_PLUSMINUS`). **Eine Wahrheit für Kartenwerte:** `calculateFormModifierForSide` über `formkartenZerlegungFuerSpieler`; ein Pfad, der selbst x2 rechnet, ist ein Fehler. Gelegte Karte zählt in allen 20 Disziplinen. Farbbonus = Klassenfarbe des Spielers gleich Kartenfarbe.
- **Mutator = Form, keine Punkte** (kein Score, keine PP im Battle-Modus). Moral als Gesicht in Farbe plus Zahl, nicht als Herz oder Emoji.
- **Verletzt heißt: nicht einsetzbar** (nicht manuell, nicht von der KI, nicht per Auto-Auffüllen, nicht gewertet) und 50 % der Basisleistung in der Verletzungs-Disziplin; nie als bloßer Formabzug anzeigen.
- **PP:** Leistungsmaß, Top-Spieler um 5 je Disziplin; Skala C2, Ergebnisskala E1, Tagesanker (Stempel `seasonState.wertungsSkalen`, `ppSkalaModus(gameState)`, `ppTagesankerFuer`). Jede PP-Änderung muss alle Abnehmer kennen.
- **Training wirkt je Spieltag**, Ziel-Disziplin mit Primär-/Nebenweg, Matrix nur gelesen; Verletzte trainieren nicht; kein Alter. Vorlieben: je Saison 2 Lieblings-, 1 ungeliebte Disziplin (Stempel, `trainingsVorliebenAktivFuer`). **Leicht < Mittel < Hart immer** (Chris, 07.12.): der Intensitätswunsch ist nur ein kleiner Trainingsfaktor und wirkt über Moral/Team-Stimmung (Stempel `trainingsWunsch`).
- **Drei Punkte (Chris, 13.12.):** Ein Sieg in einer Disziplin mit 5 oder 6 Slots bringt 3 statt 2 Punkte (Remis 1, Niederlage 0); Bilanzspalte überall **3P-2P-U-N**, 5er/6er grün markiert; Stempel `dreiPunkte` (`siegPunkteFuer`), laufender Spielstand ab nächster Saison, Rückweg `OLY_DREI_PUNKTE=alt`; `docs/regeln/wertung-spieler.md`.
- **Entwicklung** je Saison nach Verteilung 10/20/40/20/10 % (OVR-Änderung), aus Ursachen, nicht aus dem Würfel; Stempel `entwicklungsRegel`. **Korridor** (Chris, 13.12.): Liga-Schnitt der Netto-Entwicklung −1 bis +1, Spitze etwa +15, selten über +20; Stempel `entwicklungsRegel` „neu5“ (14.12.: auch nach unten gebremst, kaum jemand unter −15; Rückweg `OLY_ENTWICKLUNG=neu4`/`neu3`/`neu2`), **Saison-Deckel 20** als Sicherung (Stempel `saisonZuwachsDeckel`, Rückweg `OLY_SAISON_ZUWACHS_DECKEL=alt`); `docs/design/entwicklung-balance-22-11.md` Abschnitt 12.

## Wirtschaft: harte Vorgaben (Details `docs/regeln/wirtschaft.md`)

- **Verkaufen ist immer erlaubt, keine Kadergrößen-Bremse** (Chris, 24.11., „für immer“); **Zwei Fenster (Saisonmitte, Saisonwechsel), sonst Verkauf und Kauf nur vormerken, kein Sofort, kein Abschlag** (Chris, 18./19.12.; Stempel `transferMitte`/`transferWechsel`, Rückweg `OLY_TRANSFER_MITTE|WECHSEL=alt`; `docs/regeln/transfer-mitte.md`, `transfer-wechsel.md`); Verkauf unter Marktwert erlaubt, Entscheidung ist Kosten-Nutzen. Vertragsende ist ein Verkauf zum aktuellen Verkaufswert (VK = MW × Faktor; Chris, 07.12.).
- **Kein harter Gehaltsdeckel** (`OLY_SALARY_CEILING_V2` aus). **Der Vorstand verhängt keine Geldstrafen**, er gibt nur weniger Budget frei (Stufen nach Vertrauen); die Sperre ist hart, für Mensch und KI gleich; Rücklage nach Finanzwert ist weich.
- **Transfer-Bilanz des Vorstands (Chris, 07.12.):** wirkt klein aufs Vertrauen (höchstens ±0,30 je Saison, Halbzeit höchstens ±0,15), nie Geldstrafe oder Verkaufssperre; Stempel `transferBilanzRegel`, Rückweg `OLY_TRANSFER_BILANZ=aus`/`aus-sofort`; Details `docs/regeln/wirtschaft.md`.
- **Gebäude haben Bauzeit (Chris, 07.12.):** Stufe 1 bis 5 = 1/2/3/5/7 gebuchte Spieltage, bezahlt beim Baubeginn, Wirkung erst bei Fertigstellung, je Gebäude ein Bau; Stempel `bauzeitRegel`, Rückweg `OLY_BAUZEIT=aus`/`aus-sofort`; Arena-Ausbauten ohne Bauzeit; Details `docs/regeln/wirtschaft.md`.
- **Kisten: nur für Ruhm oder als Belohnung, nie für Geld** (`docs/design/zwischen-den-spieltagen-22-11.md`; Neufassung `docs/design/ruhm-truhen-rework-konzept-02-12.md`).
- **Vertragswert W** (`lib/contracts/vertragswert.ts`), Laufzeit 1–5 für jeden Spieler, **kein vorzeitiges Verlängern, keine Rollen-Etiketten**; Restgehalt zahlt der Verkäufer.
- **Gehaltsanzeige:** groß je Saison, klein je Spieltag, nie umgekehrt. Einheit C. Kaderstärke über die besten 6.
- **Rangregel:** Rang 1 ist immer der beste (bei Kosten das günstigste Team).
- **Scouting-Nebel:** nie „~Zahl“ um den wahren Wert, Sortieren und Filtern verraten nichts Verdecktes; Marktwert immer exakt sichtbar.
- **Scouting-Aufträge (Chris, 13.12.):** erster Auftrag gratis auch ohne Office, jeder weitere kostet je Spieltag ein bisschen, günstiger mit höherer Office-Stufe; Stempel `scoutAuftragRegel`, Rückweg `OLY_SCOUT_AUFTRAEGE=aus`; Zahlen nur in `lib/scouting/scout-auftrag-tabelle.ts` (Details `docs/regeln/wirtschaft.md`).
- Test- und Messläufe: 32 KI-Teams von Anfang an, kein Preset mit nachträglich auf KI umgestelltem Menschenteam.
- **Liga-Faktor wirkt auf alle Einnahmen, kein Kader-Ersatz** (Chris 07.12., nur neue Spiele; Rückweg `OLY_LIGA_FAKTOR=alt`).
- **KI-Teams fragen beim Spieler Kredite an (Chris, 17.12.):** Ablehnen oder Verfall schickt es zum nächstbesten Angebot, nie wartet ein Spieltag; Stempel `kiKreditAnfrage`, Rückweg `OLY_KI_KREDIT_ANFRAGE=alt`; `docs/regeln/wirtschaft.md`.
- **Vorstandsgespräch neu (Chris, 13.12.):** Stempel `vorstandGespraechRegel`, Rückweg `OLY_VORSTAND_GESPRAECH=alt`/`alt-sofort`; `docs/design/vorstand-gespraech-bau-13-12.md`.
- **Vorstandsgespräch Balance (Chris, 13.12.):** Vertrauen zählt ×1,25 statt ×2, jede Bitte hat je Vorstands-Typ (Antreiber, Kaufmann, Kassenwart) einen eigenen Preis, der Vorstand macht Gegenvorschläge; Stempel `vorstandVerhandlung` (nur zusammen mit `vorstandGespraechRegel` „neu“), Rückweg `OLY_VORSTAND_VERHANDLUNG=alt`/`alt-sofort`; `docs/design/vorstand-verhandlung-13-12.md`.
- Sponsor-Topf (seit 07.12. mit Sternen, Version `sterne`, Rückweg `OLY_SPONSOR_STERNE=alt`), Marketing, Arena-Einnahmen, Medaillen, Saisonende-Feier: je ein Stempel (`sponsorRegel`, `marketingRegel`, `arenaRegel`/`medaillenRegel`, `feierRegel`), Rückweg `OLY_SPONSOR_REGEL`, `OLY_MARKETING`, `OLY_ARENA`, `OLY_MEDAILLEN`, `OLY_FEIER` jeweils `=aus`.

## Stil und Bau (Details `docs/regeln/ui-stil.md`)

- **Neuer Stil überall, Seite für Seite neu bauen, nicht mischen** (Chris, 18.11.): eigene Komponente, eigenes CSS im Mockup-Stil, alte Fassung fliegt raus (Fahrplan `docs/design/seiten-umbau-fahrplan-18-11.md`). Verbindliche Mockups: `public/mockups/basketball-ui-mockup-17-11.html`, `einsatzliste-modern-17-11.html`, `oly-start-modern-17-11.html`; Plan `docs/design/oly-seiten-modern-17-11.md`.
- **Größere Konzepte immer zuerst Mockup + Erklärung**, erst nach Chris' „bau das“ bauen.
- **Assets und sichtbare Änderungen gelten erst nach selbst angesehener Aufnahme bzw. Darstellung im Spiel als fertig** (Chris, 12.12.; `docs/regeln/arbeitsweise.md`, `pixellab.md`).
- **Jeder Bau endet mit Abgleich gegen das Mockup:** Aufnahmen aus der echten App bei 1920×1080 und 2560×1440 neben dem Mockup, Liste drin / angepasst / fehlt, Korrekturschleife; Stichproben über Feldspiel, Bahn, Bühne, Mini-DM/Spurt. Aufnahmen unter `flock /tmp/oly-aufnahme.lock`. Kein Seitenscroll, keine Überlappung, kein abgeschnittener Text, kein Platzhaltertext.
- **Arena: Was Chris an einer Disziplin bemängelt, gilt für alle 20 und jedes Format** (Liste und Kontaktbogen-Pflicht: `docs/regeln/ui-stil.md`, Abschnitt „Arena: eine Regel für alle 20“, 07.12.); nie „überall fertig“ ohne Kontaktbogen.
- **Zielbildschirme:** Hauptziel 32"-4K-Monitor in 16:9 (2560×1440 und 1920×1080 zuerst), dann MacBook 15" M4 (1710×1112). Jeder Screen nutzt so viel Bildschirm wie möglich, die Arena jeden cm; keine zentrierte Schmalspalte.
- **Arena immer 2D-isometrisch** (Iso-Raute mit Höhenstufen, Welt größer als der Schirm, Regie-Kamera; `docs/design/iso-alle-20-konzept-12-12.md`, Mockup `public/mockups/iso-alle-20-12-12.html`): nie eine flache Seiten- oder Draufsicht bauen, auch nicht im Mockup; an der alten flachen Bühne nichts mehr verschönern, nur echte Blocker beheben (Chris, 13.12.).
- **Schrift:** RaniraSeason für Überschriften und Namen, Barlow Condensed für Fließtext, Zahlen, Labels, beide lokal (`--schrift-haus`, `--schrift-zahl`); Seiten tragen keine eigene Schrift ein.
- Alle Tabellen sortierbar; steht eine Zahl, keine Notenstufe daneben; Klassen immer in Klassenfarbe.

## Mehrspieler ist Pflicht (Details `docs/regeln/arbeitsweise.md`)

Es spielen bis zu **drei Menschen**: Chris, Franky, Ramona (`ramona_local`). Jede neue Seite und Mechanik:
- **Nie hart „Chris“, `user_local`, „erstes menschliches Team“ oder `teams[0]`:** aktives Team aus `activeManagerTeamId`, Besitz aus `ownerId` (`canOwnerManageTeam`), Online über `isOnlineSaveMode()`. Schreibwege nur über `authorizeServerRoomWrite` mit `resolveAuthoritativeWriteOwnerId`, frisch vom Server lesen.
- **Zustände je Team/Manager getrennt** (Merkliste, Scouting, Fog of War, Vorstands-Freigabe, Trainingsplan, Formkarten-Plan).
- **Delegierbar** (`isBereichDelegiert`, `lib/foundation/team-delegation.ts`): Voll selbst / Halbautomatik / Voll KI; die KI füllt nur, was der Mensch nicht gesetzt hat; ein Spieltag wartet nie auf einen abwesenden Menschen mit delegiertem Bereich.

## Rollen der Modelle

**Opus führt** (Projektmanagement: Ziele, kleine Fragen selbst entscheiden und dokumentieren, Bugs fixen, Agenten prüfen, committen, PRs bis grün führen und mergen; nur echte Grundsatzfragen an Chris), **Sonnet baut** (Umsetzung nach fertigem Entwurf, Doku, Tests, Screenshots), **Fable berät** (teurer externer Berater: Design, Mockups, Konzepte, Asset-Bestellungen; nicht fürs Ausbauen). Opus als Agent nur für unabhängige Reviews von Wertungsänderungen und heikle Arena-Engine-Eingriffe. Priorität: Assets und HUD/UI vor neuen Posen/Animationen.

**Regel-Wächter (Chris, 08.12.):** höchstens 5 Agenten gleichzeitig, Umsetzung immer Sonnet, Opus/Fable nur mit `Modell-Grund:`-Zeile im Prompt, Konzept-Aufträge nennen `docs/design/spiel-bibel.md`; Hooks in `.claude/settings.json`, Status `node scripts/pm-status.mjs`, Details `docs/regeln/arbeitsweise.md`.

## PixelLab und Assets (Details `docs/regeln/pixellab.md`)

- **Keine neuen PixelLab-Figuren oder -Animationen ohne ausdrückliche Chris-Freigabe für genau diesen Fall** (auch nicht „nur probeweise“); fehlende Pose vorschlagen mit Umfang- und Kostenschätzung. Requisiten, Kulissen, VFX bleiben frei bestellbar (Fable darf selbst bestellen).
- **Eigener Kader (menschliche Teams): alle Figuren mit Basis-Animationen immer vorhanden**, ohne Rückfrage. **Reparaturen an bestehenden Animationen** (falsche Richtung, Drehung zur Kamera, doppelte Waffen) sofort nachbestellen, nie nur beschreiben.
- **Jedes neue sichtbare Asset aus PixelLab** (keine OpenGameArt-/Kenney-Pakete, keine Canvas-Primitive, keine alten Szenen-HTMLs); **REMAKE statt Übertragung**; ein einheitlicher PixelLab-Stil für alle zwanzig Disziplinen. Herkunft in `quellen.json`.
- **Bestellregeln:** Kosten vorher schätzen, `/balance` lesen, `usage.generations` protokollieren, **ein POST nie wiederholen**, `flock /tmp/pixellab-bestell.lock`, Stilprobe zuerst, nichts zur Laufzeit von PixelLab nachladen, alles lokal unter `public/sprites/`. Rahmen und Reserve in `docs/regeln/pixellab.md`.
- Tod-Animationen passend zum Charakter (auch blutig/brutal), kein 0815-Umkippen.

## Weitere Einzeiler-Verbote

- **Breaking ist Folter (Schmerz zufügen, aushalten, wechseln bis einer aufgibt), NICHT Breakdance**; nie Breakdance recherchieren.
- **Kein Force-Push** auf `main` oder fremde Branches; PRs nicht ohne grüne CI mergen.
- **Nie eine Prozess-Variable statt des Spielstand-Stempels abfragen**; nie hart ein Team, einen Benutzer oder `teams[0]` annehmen.
- **Nie Spielstände von Hand zurückspielen** (nur `pull-repaired-save.sh`); nie die Hauptdatei der SQLite ohne WAL/SHM tauschen.
- **Nie Passwörter, Schlüssel oder `.env` ins Repo.**
- **Keine Zeitlupe** zum Strecken einer Disziplin; zu kurz heißt mehr Inhalt, zu lang kürzere Abschnitte (mit Stempel und Neuabnahme).
- **Arena-Engine nie direkt bearbeiten:** Module unter `arena-engine/` ändern, dann `node scripts/engine-zusammensetzen.mjs` (Details `arena-engine/CLAUDE.md`). Welche Module eine Disziplin braucht: `node scripts/engine-zusammensetzen.mjs --liste <disziplin>`.
- **Wertung nicht anfassen bei reiner Anzeige**; absichtliche Wertungsänderung: Soll-Datei neu schreiben und Zeilen im PR nennen.

## PR, Merge, CI

- **Agenten mergen selbst** (Chris, 10.11.): PR grün (CI durchgelaufen, `mergeable_state: clean`, keine offenen Findings), aus dem Draft nehmen und mergen; `auto-deploy.sh` rollt `main` automatisch aus.
- **CI-Weiche:** ein Push/PR nur mit Kartenschmiede-Dateien (`scripts/ci-nur-kartenschmiede.sh`) fährt nur den Job `kartenschmiede`; nur `apps/LEC`/`docs/enterich-cards` nur `lec`. **Jeder neue CI-Job braucht die Weiche** (`needs: weiche`, `if: ${{ !cancelled() && needs.weiche.outputs.nur_kartenschmiede != 'true' }}`), sonst wird `tests/kartenschmiede.test.ts` rot.
- **CI auf PRs wählt Tests aus** (betroffene laut Modulgraph + Wächterliste, Arena/Browser nur bei Arena-Pfaden, `scripts/ci-umfang.sh`); `main` fährt alles. Label `volle-ci` erzwingt die volle Prüfung auf einem PR.
- Speicher ist knapp, Vitest nur gezielt: `npx vitest run <datei> --pool=forks --maxWorkers=2`.

## Fachregeln (nur lesen, wenn das Thema dran ist)

| Thema | Datei | Wann lesen |
|---|---|---|
| Abnahme (rho, Pp), Matrix-Sperre, Spieldauer, Format-Varianten, Breaking, Fingerabdruck und Rückwege | `docs/regeln/abnahme-arena.md` | jede Änderung an Wertung, Mechanik, Rezept, Format, Dauer, Arena-Engine |
| Form, Moral, Formkarten, Verletzung, PP-Skala, Training, Entwicklung, Vorlieben | `docs/regeln/wertung-spieler.md` | alles, was Spielerwerte, Form oder Training berührt |
| Finanzen, KI-Kauf, Verträge, Sponsoren, Marketing, Arena-Einnahmen, Medaillen, Feier, Scouting-Nebel | `docs/regeln/wirtschaft.md` | alles mit Geld, Transfers, Verträgen, Sponsoren |
| PixelLab: Figuren, Animationen, Assets, Bestellregeln, Reserve | `docs/regeln/pixellab.md` | jede Bestellung, jedes neue Bildasset |
| Stil, Mockup-Abgleich, Sichtprüfung, Zielbildschirme, Schrift, Rangregel | `docs/regeln/ui-stil.md` | jeder Seiten-, HUD- oder Arena-Bau |
| Sicht-Wächter (Bild = Wertung): Nähe, Blick, Kamera, Weg, Spur, neue Disziplin anschließen | `docs/regeln/sicht-waechter.md` | jede Disziplin-Abnahme, jede Änderung an Kontakt, Kamera, Blickrichtung |
| Server, Spielstände, Meldungen, Spiegel, Deploy, Volumes, Zurückspielen, Kader auffüllen | `docs/regeln/server-betrieb.md` | jeder Zugriff auf Server, Spielstände, Deploy |
| Modelle, Mehrspieler, PR/Merge, CI-Weiche | `docs/regeln/arbeitsweise.md` | Mehrspieler-Bezug, Mergen, neuer CI-Job |
| ESLint-Regeln aus dieser Datei (Altlastliste, Job `oly-lint`) | `docs/regeln/lint-regeln.md` | wenn `oly/*` meldet oder eine Altlast abgebaut wird |
| Vorlage für neue Regel-Stempel | `docs/regeln/regel-stempel-vorlage.md` | jede neue Spielregel |
| Bereichs-Steckbriefe (Ziel, Leitplanken, Verbote je Bereich); Auftrag: `node scripts/agent-auftrag.mjs <bereich> "<aufgabe>"` | `docs/bereiche/README.md` | vor jedem Agentenauftrag; Agenten lesen nur ihren Steckbrief |
| Sicherungskopie in der Dropbox | `docs/regeln/backup.md` | Backup-Skript, Wiederherstellung, Dropbox-Platz |
| 40 Teams, 2 × 20, Startkasse, `OLY_LIGA_FORMAT` (Stempel = Teamzahl im Spielstand) | `docs/regeln/liga-format-40.md` | Teamzahl, Ligagröße, neues Spiel, Draft |
| Fenster zur Saisonmitte, Verkauf und Kauf vormerken | `docs/regeln/transfer-mitte.md` | Verkäufe |
| Transfer-Neubau, Verhandlungen, Oberschalter `OLY_VERHANDLUNG` (Scheiben V0 bis T) | `docs/regeln/verhandlung.md` | Angebote, Zusagen, Ablöse, Transfer-Stempel |
| Transferfenster Mitte/Wechsel, Vormerken | `docs/regeln/transfer-mitte.md`, `transfer-wechsel.md` | Verkäufe |
| Verlauf, Überholtes, Herleitungen (nie automatisch geladen) | `docs/CLAUDE-ALT.md` | nur zum Nachschlagen |

Unterordner-`CLAUDE.md` (automatisch geladen, sobald dort gelesen wird) verweisen auf dieselben Dateien: `public/mockups/`, `lib/foundation/battle-arena/`, `app/foundation/discipline-stage/`, `app/foundation/`, `lib/resolve/`, `lib/finance/`, `lib/ai/`, `lib/contracts/`, `lib/sponsors/`, `deploy/hetzner/`, `scripts/`.
