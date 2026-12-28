# Olympiade der Welten — Kontext für Agenten

## Pflege

- **Höchstgröße 25.000 Zeichen** (Wächter `tests/claude-md-groesse.test.ts`). Jeder Agent liest sie ganz; Fachliches in `docs/regeln/*.md`.
- **Neue Stände ersetzen alte.** Verlauf und Überholtes wandern nach `docs/CLAUDE-ALT.md`.
- **Keine Messprotokolle und keine Fingerabdruck-Historie in der Wurzel.** Fachdetails gehören in `docs/regeln/*.md`; die Wurzel hat Kurzform und Verbote.
- **Kein `@`-Import in irgendeiner CLAUDE.md**. Unterordner-CLAUDE.md sind 2 bis 5 Zeilen mit Verweis auf die Fachregel.
- Neue Chris-Regel: wörtlich mit Datum ins passende `docs/regeln/*.md`, hier höchstens ein Einzeiler; neue Fachdatei unten ins Verzeichnis.

## Grundsatz: keine harten Deckel (Chris, 20.12.)

- **Keine Hardcaps.** Alles dynamisch, über Bremsen und Boosts ausbalanciert; Ausreißer sind gewollt (Wunderkinder explodieren, andere werden nur ordentlich, nicht jeder erreicht sein Potenzial). Jedes neue Spiel entwickelt sich anders, auch der Draft (`docs/design/spiel-bibel.md`, Abschnitt „Grundsatz“).

## Server und Spielstände (Details: `docs/regeln/server-betrieb.md`)

Die Olympiade läuft **ausschließlich** auf dem Hetzner-Server `OlympiadeServer` (IPv4 `135.181.102.2`, Benutzer `root`). PC-Spiel: `docs/regeln/pc-abgleich.md`; Spielstand am Server.
App `https://olympiade.duckdns.org/foundation`, Healthcheck `/api/health`, Repo dort `/root/Olympiade-der-Welten`, Spielstand `/app/data/persistence/oly-app.sqlite` (Volume `oly-data`), `deploy/hetzner/docker-compose.yml`, Dienst `oly-app`. Zugang und `deploy/hetzner/.env` hat Chris, nie im Repo.
- **Per SSH kommen Agenten nicht an den Server, per HTTPS schon**. Vor „komme nicht ran“ neu messen. Die App steht hinter `/login`. **Kein Agent nutzt Mitspieler-Konten:** ansehen mit Prüfer-Token, schreibend testen nur mit Chris' Ja (`server-betrieb.md`, „Eigene Passwörter“).
- **Befehle für Chris immer ohne nachgestellte `#`-Kommentare** (seine Shell ist zsh); Erklärungen in den Fließtext.
- **Spielstände holen:** `git fetch origin live-save`, dann `git show origin/live-save:data/online-saves/hetzner-live.sqlite.gz > /tmp/abbild.gz`, `gunzip -c /tmp/abbild.gz > /tmp/abbild.sqlite`, Werkzeuge mit `OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite` auf die **Kopie** richten. Macht der SessionStart-Hook.
- **Chris' In-Game-Meldungen** (Flagge im Spiel) liegen auf dem Branch `bug-reports`: `git fetch origin bug-reports`, `git ls-tree -r --name-only origin/bug-reports`, `git show origin/bug-reports:data/bug-reports/<datei>.json`. Vor jeder Runde einmal lesen (`docs/BUGFIXING_AGENT.md`).
- **Zuerst prüfen:** `npx tsx scripts/pruefe-spiegel-frische.ts`. Reparatur nur durch Chris auf dem Server: `bash deploy/hetzner/spiegel-reparieren.sh`.
- **`npm run dev` lokal nur so:** `OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 npm run dev` (sonst pusht der Auto-Export Spielstände auf `main`).
- **Sichtprüfung immer am aktuellen Spielstand** (Chris, 01.12.): Abbild aus `live-save` holen, Seiten als Chris' aktives Team ansehen, nicht an einem frischen Testspiel (Details `docs/regeln/ui-stil.md`).
- **Zurückspielen auf den Server nur über `deploy/hetzner/pull-repaired-save.sh`** (WAL-Dateien!), Kader auffüllen nur über `deploy/hetzner/kader-auffuellen.sh` (ohne Schalter nur Bericht).
- **Deploy:** `auto-deploy.sh` pollt `main` (`--ff-only`); gebaut wird per GitHub-Workflow `oly-image.yml` bzw. `lec-image.yml` (GHCR), nicht auf dem Server (3,7 GB RAM). „No space left“: zuerst `df -h /mnt/HC_Volume_106761772`.

## Abnahme jeder Disziplin (Details und Werkzeuge: `docs/regeln/abnahme-arena.md`)

- **Ein Spiel, nicht eine Saison, für alle zwanzig Disziplinen** (Chris, 02.09.): Die Abnahmezahl ist **rho in EINEM Spiel: harte Mindestschranke 0,75 (seit 17.11.), Ziel über 0,80, angestrebt 0,85.** Gemessen nur gegen die **reine Eignung** (ohne Form, Moral, Formkarten, Ausrüstung, Zurufe; Chris, 22.11.).
- **Mehr Ereignisse helfen fast nie; wer rho heben will, arbeitet an der Validität (Rezept, Kanäle), nicht an der Uhr.** Sonden `scripts/miss-alle-disziplinen.mjs` (`--node`), Wächter `scripts/pruefe-rangtreue-schranke.mjs`; weitere in `abnahme-arena.md`.
- **Sonden messen symmetrisch** (Gast wie Heim nach Disziplinwert, Standard seit 07.12.; alte Sonde nur `--gast-unsortiert`); maßgeblich ist die sym-Zahl (Regel `abnahme-arena.md`).
- **Pp-Abweichung ≤ 25 (Pflichtschranke), Optimum < 15**, zwei unabhängige Saatstämme, Messung `scripts/messe-arena-einfluss.mjs` / `einflussVon(dId,n)`. Bei Konflikt hat rho Vorrang vor der Pp-Zahl.
- **Spieldauer:** höchstens 3, eher 2 Minuten (Chris 26.12.), bei k=6; **keine Zeitlupe**, Abspieltempo überall gleich. Messung `scripts/miss-spieldauer-gebucht.mjs`.
- **Fingerabdruck der Wertung:** `env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen`. **Aktuelle Sollwerte: `data/generated/wertung-fingerabdruck-soll.json`.** Absichtliche Wertungsänderung: mit `--soll-schreiben` neu schreiben, geänderte Zeilen im PR nennen. **Reine Anzeige darf ihn nicht bewegen; neue Felder an Läufer-/Spielerobjekten in eine WeakMap bzw. modulweite Arrays.** Läuft Minuten: im Hintergrund.
- **Bild = Wertung, Kontakte nur bei echter Nähe** (Chris, 13.12.): Tackle, Sturz, Hilfe, Windschatten u. a. gibt es nur, wenn beide Figuren in Rechnung UND Bild direkt beieinander sind (Zeitfahren höchstens 1,4 m); Messhebel erzwingen nie Nähe (`docs/regeln/abnahme-arena.md`).
- **Sicht-Wächter „Bild = Wertung“** (Chris, 13.12.): Nähe, Blickrichtung, Kamera, Weg laufen in der CI (`tests/arena-sicht-waechter.test.ts`) und gehören in jede Disziplin-Abnahme; bekannte Fehler nur mit Grund in `ERWARTET_ROT`; `docs/regeln/sicht-waechter.md`.
- **Format wird je Spiel gezogen** (`FORMAT_VARIANTEN`, Abfrage nur `formatVarianteFuer`); jedes Format hat Rückweg-Schalter, Stempel und Schutzsumme.
- **TDM-Format (Chris, 13.12.):** Hauptformat Respawn (4:00, Rückkehr nach 5 s, letzte 30 s ohne Rückkehr, Team = Ausschaltungen), nicht je Spiel gezogen; Stempel `tdmFormat`, Rückweg `OLY_TDM_FORMAT=alt`/`alt-sofort` (= Best of 3); `docs/design/tdm-benchmark-bau-13-12.md` (P7).

## Eignungsmatrix gesperrt (endgültig, alle 20 Disziplinen; Details `docs/regeln/abnahme-arena.md`)

- `lib/player-generator/official-discipline-weights.ts` bleibt **unangetastet**; **nicht mehr nachfragen** (Chris, 21.09.). Einziger legitimer Weg bei abweichender Gewichtung: Override auf tieferer Ebene (Muster `lib/player-generator/spiel-eignung-overrides.ts`), dokumentiert je Disziplin.
- **Die Matrixgewichte müssen in der Mechanik auch ankommen** (Budget-Methode, Pp-Abweichung ≤ 25 als Pflichtprüfung für jede Disziplin, jede neue Mechanik, jedes Rezept).
- **Ausgleichspflicht nur bei ausdrücklicher Chris-Freigabe:** jedes der zwölf Attribute summiert sich über 20 Disziplinen auf 166 oder 167 und **MUSS so bleiben**; vorher Stand sichern (`docs/design/matrix-backups/`), Erhöhung bei anderen Disziplinen ausgleichen (`docs/design/matrix-ausgleichspflicht-15-11.md`).
- **Mehrere Wege zum Erfolg** (Design-Leitlinie): Primärweg plus Nebenweg(e) über andere Attribute, wo ohnehin neu gebaut wird; kein Auftrag, alles anzufassen.

## Regel-Stempel-Muster (gilt für jede neue Regel)

- **Die Regel steht im Spielstand (`seasonState.<regel>`), nie in einer Prozessvariable.** Jeder Rechenweg fragt die `…Fuer(gameState)`-Funktion des Moduls in `lib/resolve/`, nie `process.env`.
- Neues Spiel: ab Saison 1; laufender Spielstand: ab dem nächsten Saisonwechsel (bzw. Spieltag, wie im Modul dokumentiert); gebuchte Spieltage behalten ihre Regel.
- **Rückweg-Schalter `OLY_…=alt` bzw. `=aus`, Notbremse `=aus-sofort`/`…-sofort`**, nur Server (compose + `deploy/hetzner/.env`; `NEXT_PUBLIC_*` nur wo nötig, dann auch Dockerfile und GHCR-Workflow).
- **Ligaregeln nur befristet** (wenige Spieltage bis höchstens eine Saison) als Stempel, nie dauerhaft im Code; ligaweite Ereignisse treffen alle Teams gleich.
- Gezeigt = gebucht: Anzeige und Buchung lesen dieselbe Funktion.
- **Neue Regel anlegen:** `node scripts/neue-regel.mjs <name> --env OLY_… [--umschlag] [--build-arg] [--trocken]` (Kern `lib/resolve/regel-stempel-kern.ts`); er druckt die verbleibenden Handstellen als Checkliste (`docs/regeln/regel-stempel-vorlage.md`).

## Wertung der Spieler (Details `docs/regeln/wertung-spieler.md`)

- **Form, Moral, Formkarten** sind scharf (Schalter `OLY_FORM_MORAL`, `OLY_FORMKARTEN_FARBREGEL`, `OLY_FORMKARTEN_PLUSMINUS`). **Eine Wahrheit für Kartenwerte:** `calculateFormModifierForSide` über `formkartenZerlegungFuerSpieler`; ein Pfad, der selbst x2 rechnet, ist ein Fehler. Gelegte Karte zählt in allen 20; Farbbonus = Klassenfarbe gleich Kartenfarbe.
- **Mutator = Form, keine Punkte** (kein Score, keine PP im Battle-Modus). Moral als Gesicht in Farbe plus Zahl, nicht als Herz oder Emoji.
- **Verletzt heißt: nicht einsetzbar** (nicht manuell, nicht von der KI, nicht per Auto-Auffüllen, nicht gewertet) und 50 % der Basisleistung in der Verletzungs-Disziplin; nie als bloßer Formabzug anzeigen.
- **PP:** Leistungsmaß, Top-Spieler um 5 je Disziplin; Skala C2, Ergebnisskala E1, Tagesanker (Stempel `seasonState.wertungsSkalen`, `ppSkalaModus(gameState)`, `ppTagesankerFuer`). Gleicher Platz im Feld = ähnlich viele PP in jeder Disziplin (22.12., Stempel `ppTagesverteilung`, nur neue Spiele). Jede PP-Änderung muss alle Abnehmer kennen. **Platz und Medaillen folgen den gebuchten PP** (22.12., Stempel `platzLeistung`, nur neue Spiele). **MVS** (Chris, 22.12.; Stempel `mvsSkala`): Kurve 20 → 0,5 bis Saisonrang 50 über beide Ligen; wer den MVS als Betrag verrechnet, liest `mvsBetrag`.
- **Training wirkt je Spieltag**, Ziel-Disziplin mit Primär-/Nebenweg, Matrix nur gelesen; Verletzte trainieren nicht. **Alter gibt es** (Chris, 18.12.; Stempel `alterRegel`). Vorlieben: je Saison 2 Lieblings-, 1 ungeliebte Disziplin (Stempel, `trainingsVorliebenAktivFuer`). **Leicht < Mittel < Hart immer** (Chris, 07.12.): der Intensitätswunsch ist nur ein kleiner Trainingsfaktor, wirkt über Moral (Stempel `trainingsWunsch`).
- **Drei Punkte (Chris, 13.12.):** Ein Sieg in einer Disziplin mit 5 oder 6 Slots bringt 3 statt 2 Punkte (Remis 1, Niederlage 0); Bilanzspalte überall **3P-2P-U-N**, 5er/6er gold; Stempel `dreiPunkte` (`siegPunkteFuer`), Rückweg `OLY_DREI_PUNKTE=alt`.
- **Entwicklung** je Saison nach Verteilung 10/20/40/20/10 %, aus Ursachen, nicht Würfel. **Spiele zählen** (20.12.): Entfaltung 60 % fest, 40 % Einsatz (`entfaltungEinsatz`, Rückweg `OLY_ENTFALTUNG_EINSATZ=alt`). **Korridor** (21.12.): Welt-Schnitt der Stärke (`welt-staerke.ts`), Spitze eng; Stempel `entwicklungsRegel` „neu8“ (nur neue Spiele, **weiche Bremse statt Deckel**; Rückweg `OLY_ENTWICKLUNG=neu7`).
- **Entwicklung wird immer über alle 200 Teams abgestimmt** (Chris, 28.12.; Wächter `ausland-entwicklung-verteilung`).
- **Wachstum** (Chris, 22.12.): (Training + Leistung nach MVS-Rang der Klasse) × Alter × Potenzial, kein eigener Talentposten; Stempel `wachstumsFormel`, nur neue Spiele (`docs/regeln/wachstums-formel.md`).

## Wirtschaft: harte Vorgaben (Wortlaut, Stempel und Rückwege in `docs/regeln/wirtschaft.md`)

Neue Regeltexte: `docs/regeln/wirtschaft.md`, „Kurzregeln aus der Wurzel“.

- **Verkaufen ist immer erlaubt, keine Kadergrößen-Bremse** (Chris, 24.11.); Verkauf unter Marktwert erlaubt. **Zwei Fenster (Saisonmitte, Saisonwechsel), sonst Verkauf vormerken, Kauf verbindlich einigen (`kauf-zusage.md`), kein Sofort, kein Abschlag**; Geld fließt schon mit der Einigung (`transfer-geld-sofort.md`) (Chris, 18./19.12.; Ausnahme Vertragslose: immer). **Vertragsende ist ablösefrei**, Vorvertrag ab Mitte.
- **Frisch verlängert, kein Wechsel im nächsten Fenster** (Chris, 23.12.; auflösen bleibt; `docs/regeln/verlaengert-sperre.md`).
- **KI verlangt nie über 2 × Marktwert**, ab 50 C 1,6 × (Chris, 28.12.; `verhandlung.md`).
- **Kein harter Gehaltsdeckel.** **Der Vorstand verhängt keine Geldstrafen**, er gibt nur weniger Budget frei; die Sperre ist hart, für Mensch und KI gleich; Rücklage nach Finanzwert ist weich.
- **Transfer-Bilanz:** nur kleines Vertrauen, nie Strafe oder Sperre. **Gebäude haben Bauzeit** (Arena-Ausbauten nicht); `gebaeude-werte.md` (Geld).
- **Kisten: nur für Ruhm oder als Belohnung, nie für Geld**.
- **Vertragswert W** (`lib/contracts/vertragswert.ts`), Laufzeit 1–5, **keine Rollen-Etiketten**. Verlängern: `frueh-verlaengern.md`, `vertrags-mitte.md`.
- **Forderung aus der Lage des Spielers, keine Pauschalen** (höchstens ±30 %; 28.12., neue Spiele; `forderung-aufschlag.md`).
- **Gehaltsanzeige:** groß je Saison, klein je Spieltag. Einheit C. Kaderstärke: die besten 6. Messläufe: 32 KI-Teams von Anfang an.
- **Rangregel:** Rang 1 ist immer der beste (bei Kosten das günstigste Team).
- **Scouting-Nebel:** nie „~Zahl“ um den wahren Wert, Sortieren/Filtern verraten nichts; Marktwert Fremder = Spanne. Scouting: neue Spiele Punkte statt Gebühren (`scouting-kraft.md`, Stempel `scoutKraft`), alte Stände: erster Auftrag gratis, weitere kosten.
- **Wirtschaftssystem der Welt** (Chris, 20.12.; `docs/regeln/wirtschaftssystem-welt.md`): geschlossenes Geld, Kader 12–16; **Käufer übernimmt den Vertrag ab dem Wechsel**; Handgeld gestaffelt, Ablöse in Raten; **Gehalt dynamisch**. **Messung vor jedem Scharfschalten:** `scripts/wirtschafts-benchmark/lauf.ts`; jede Wirtschafts-PR zieht nach.
- **Weltfaktor wirkt aufs Cash, nicht auf Marktwerte**; der Liga-Faktor wirkt auf alle Einnahmen. **Geldregel** (`geld-rest.md`, `OLY_GELD_REST`): Einnahmen beider Ligen = Kosten + (Faktor−1)×Kassen; TV/Sponsor zahlen den Rest, 1,75:1, Löhne +1,5 %/J. VK und Preis-Brackets entfallen (`vk-weg.md`). 16 + 2 Entwicklungsplätze bis 23.
- **Kleine Notreserve statt Horten** (`not-reserve.md`). Rücklage sperrt nie Verlängern oder Vertragslose (`kader-sicherung.md`), **Kader überall mindestens 12** (`kader-minimum.md`). KI-Kredit: je einer in Saison und Übergangsfenster (`saison-kredit.md`); C-C verleiht Geld (`geldverleiher.md`). KI-Klubs geben ihr Geld aus (`ki-geld-nutzen.md`, Startdraft `ki-draft-plan.md`). Kasse ins Gehalt: `gehalt-aus-kasse.md`.

## Stil und Bau (Details `docs/regeln/ui-stil.md`)

- **Neuer Stil überall, Seite für Seite neu bauen, nicht mischen** (Chris, 18.11.): eigene Komponente, CSS im Mockup-Stil, alte Fassung fliegt raus (Plan `docs/design/seiten-umbau-fahrplan-18-11.md`). Verbindliche Mockups `public/mockups/{basketball-ui-mockup,einsatzliste-modern,oly-start-modern}-17-11.html`.
- **Größere Konzepte immer zuerst Mockup + Erklärung**, erst nach Chris' „bau das“ bauen.
- **Assets und sichtbare Änderungen gelten erst nach selbst angesehener Aufnahme bzw. Darstellung im Spiel als fertig** (Chris, 12.12.; `docs/regeln/arbeitsweise.md`, `pixellab.md`).
- **Jeder Bau endet mit Abgleich gegen das Mockup:** Aufnahmen aus der echten App bei 1920×1080 und 2560×1440 neben dem Mockup, Liste drin / angepasst / fehlt, Korrekturschleife; Aufnahmen unter `flock /tmp/oly-aufnahme.lock`. Kein Seitenscroll, keine Überlappung, kein abgeschnittener Text, kein Platzhaltertext.
- **Arena: Was Chris an einer Disziplin bemängelt, gilt für alle 20 und jedes Format** (Liste und Kontaktbogen-Pflicht: `docs/regeln/ui-stil.md`, Abschnitt „Arena: eine Regel für alle 20“, 07.12.); nie „überall fertig“ ohne Kontaktbogen.
- **Zielbildschirme:** Hauptziel 32"-4K-Monitor in 16:9 (2560×1440 und 1920×1080 zuerst), dann MacBook 15" M4 (1710×1112). Jeder Screen nutzt so viel Bildschirm wie möglich, die Arena jeden cm; keine zentrierte Schmalspalte.
- **Arena immer 2D-isometrisch** (Iso-Raute mit Höhenstufen, Welt größer als der Schirm, Regie-Kamera; `docs/design/iso-alle-20-konzept-12-12.md`, Mockup `public/mockups/iso-alle-20-12-12.html`): nie eine flache Seiten- oder Draufsicht bauen, auch nicht im Mockup; an der alten flachen Bühne nur echte Blocker beheben (Chris, 13.12.).
- **Schrift:** RaniraSeason für Überschriften und Namen, Barlow Condensed für Fließtext, Zahlen, Labels, beide lokal (`--schrift-haus`, `--schrift-zahl`).
- Alle Tabellen sortierbar; steht eine Zahl, keine Notenstufe daneben; Klassen immer in Klassenfarbe.

## Mehrspieler ist Pflicht (Details `docs/regeln/arbeitsweise.md`)

Es spielen bis zu **drei Menschen**: Chris, Franky, Ramona (`ramona_local`). Jede neue Seite und Mechanik:
- **Nie hart „Chris“, `user_local`, „erstes menschliches Team“ oder `teams[0]`:** aktives Team aus `activeManagerTeamId`, Besitz aus `ownerId` (`canOwnerManageTeam`), Online über `isOnlineSaveMode()`. Schreibwege nur über `authorizeServerRoomWrite` mit `resolveAuthoritativeWriteOwnerId`, frisch vom Server lesen.
- **Zustände je Team/Manager getrennt** (Merkliste, Scouting, Fog of War, Vorstands-Freigabe, Trainingsplan, Formkarten-Plan).
- **Delegierbar** (`isBereichDelegiert`, `lib/foundation/team-delegation.ts`): Voll selbst / Halbautomatik / Voll KI; die KI füllt nur, was der Mensch nicht gesetzt hat; ein Spieltag wartet nie auf einen abwesenden Menschen mit delegiertem Bereich.

## Rollen der Modelle

**Opus führt** (Ziele, kleine Fragen selbst entscheiden, Bugs, Agenten prüfen, PRs grün mergen; nur Grundsatzfragen an Chris), **Sonnet baut** (Umsetzung, Doku, Tests, Screenshots). Design, Mockups, Konzepte: Opus (Chris, 24.12.; Fable ruht bis zu neuem Modell). Als Agent sonst Opus nur für Reviews (Wertung, Arena-Engine). Priorität: Assets und HUD/UI vor neuen Posen.

**Regel-Wächter (Chris, 08.12.):** höchstens 5 Agenten gleichzeitig, Umsetzung immer Sonnet, Opus nur mit `Modell-Grund:`-Zeile im Prompt, Konzept-Aufträge nennen `docs/design/spiel-bibel.md`; Hooks in `.claude/settings.json`, Status `node scripts/pm-status.mjs`.

## PixelLab und Assets (Details `docs/regeln/pixellab.md`)

- **Keine neuen PixelLab-Figuren oder -Animationen ohne ausdrückliche Chris-Freigabe für genau diesen Fall** (auch nicht „nur probeweise“); fehlende Pose vorschlagen mit Umfang- und Kostenschätzung. Requisiten, Kulissen, VFX bleiben frei bestellbar.
- **Eigener Kader (menschliche Teams): alle Figuren mit Basis-Animationen immer vorhanden**, ohne Rückfrage. **Reparaturen an bestehenden Animationen** (falsche Richtung, Drehung zur Kamera, doppelte Waffen) sofort nachbestellen, nie nur beschreiben.
- **Jedes neue sichtbare Asset aus PixelLab** (keine OpenGameArt-/Kenney-Pakete, keine Canvas-Primitive, keine alten Szenen-HTMLs); **REMAKE statt Übertragung**; ein einheitlicher PixelLab-Stil für alle zwanzig Disziplinen. Herkunft in `quellen.json`.
- **Bestellregeln:** Kosten vorher schätzen, `/balance` lesen, `usage.generations` protokollieren, **ein POST nie wiederholen**, `flock /tmp/pixellab-bestell.lock`, Stilprobe zuerst, nichts zur Laufzeit von PixelLab nachladen, alles lokal unter `public/sprites/`. Rahmen und Reserve in `docs/regeln/pixellab.md`.
- Tod-Animationen passend zum Charakter (auch blutig/brutal), kein 0815-Umkippen.

## Weitere Verbote

- **Breaking ist Folter (Schmerz zufügen, aushalten, wechseln bis einer aufgibt), NICHT Breakdance**; nie Breakdance recherchieren.
- **Kein Force-Push** auf `main` oder fremde Branches; PRs nicht ohne grüne CI mergen.
- **Nie Spielstände von Hand zurückspielen** (nur `pull-repaired-save.sh`); nie die Hauptdatei der SQLite ohne WAL/SHM tauschen.
- **Nie Passwörter, Schlüssel oder `.env` ins Repo.**
- **Keine Zeitlupe** zum Strecken: zu kurz heißt mehr Inhalt, zu lang kürzere Abschnitte (Stempel, Neuabnahme).
- **Arena-Engine nie direkt bearbeiten:** Module unter `arena-engine/` ändern, dann `node scripts/engine-zusammensetzen.mjs` (Details `arena-engine/CLAUDE.md`). Welche Module eine Disziplin braucht: `node scripts/engine-zusammensetzen.mjs --liste <disziplin>`.

## PR, Merge, CI

- **Agenten mergen selbst** (Chris, 10.11.): PR grün (CI durchgelaufen, `mergeable_state: clean`, keine offenen Findings), aus dem Draft nehmen und mergen; `auto-deploy.sh` rollt `main` automatisch aus.
- **CI-Weiche:** ein Push/PR nur mit Kartenschmiede-Dateien (`scripts/ci-nur-kartenschmiede.sh`) fährt nur den Job `kartenschmiede`; nur `apps/LEC`/`docs/enterich-cards` nur `lec`. **Jeder neue CI-Job braucht sie** (`needs: weiche`, `if: ${{ !cancelled() && needs.weiche.outputs.nur_kartenschmiede != 'true' }}`), sonst wird `tests/kartenschmiede.test.ts` rot.
- **CI-Stufen** (22.12., `docs/regeln/arbeitsweise.md`): PRs schnell (Auswahl), Kern-/Infra-Dateien oder Label `volle-ci` voll (Entwürfe nur mit Label); `test-and-smoke` wartet auf alle Jobs; nach Merge ohne volle Prüfung die `main`-CI ansehen.
- Speicher ist knapp, Vitest nur gezielt: `npx vitest run <datei> --pool=forks --maxWorkers=2`.

## Fachregeln (nur lesen, wenn das Thema dran ist)

| Thema | Datei | Wann lesen |
|---|---|---|
| Abnahme (rho, Pp), Matrix-Sperre, Spieldauer, Format-Varianten, Breaking, Fingerabdruck und Rückwege | `docs/regeln/abnahme-arena.md` | Wertung, Mechanik, Rezept, Format, Dauer, Engine |
| Form, Moral, Formkarten, Verletzung, PP-Skala, Training, Entwicklung, Vorlieben | `docs/regeln/wertung-spieler.md` | alles, was Spielerwerte, Form oder Training berührt |
| Finanzen, KI-Kauf, Verträge, Sponsoren, Marketing, Medaillen, Feier, Nebel | `docs/regeln/wirtschaft.md`, `klub-verhaeltnis.md`, `verhandlungstisch.md` | Geld, Transfers, Verträge, Sponsoren |
| PixelLab: Figuren, Animationen, Assets, Bestellregeln, Reserve | `docs/regeln/pixellab.md` | jede Bestellung, jedes neue Bildasset |
| Stil, Mockup-Abgleich, Sichtprüfung, Zielbildschirme, Schrift, Rangregel | `docs/regeln/ui-stil.md` | jeder Seiten-, HUD- oder Arena-Bau |
| Sicht-Wächter, Freund/Rivale, Charakter | `docs/regeln/sicht-waechter.md`, `sozial-baustein.md`, `charakter-anweisungen.md` | Abnahme, Kontakt, Kamera, Blick |
| Server, Spielstände, Meldungen, Spiegel, Deploy | `docs/regeln/server-betrieb.md`, `spieler-ausgaben.md` | jeder Zugriff darauf |
| Modelle, Mehrspieler, PR/Merge, CI-Weiche | `docs/regeln/arbeitsweise.md` | Mehrspieler-Bezug, Mergen, neuer CI-Job |
| ESLint-Regeln, Altlastliste | `docs/regeln/lint-regeln.md` | `oly/*` meldet |
|Kalender, Sommergeld, Tempo|`docs/regeln/saison-kalender.md`, `sommer-geld.md`, `tempo-messen.md`, `tempo-waechter.md`|Zeit|
| Klubs untereinander: Gedächtnis, Gespräch, Leihe, Rückkauf, Interesse, Vermittler, „Zu haben“ | `docs/regeln/klub-*.md`, `leihe.md`, `klausel-rueckkauf.md`, `interesse-stufen.md`, `vermittler-bieter.md`, `zu-haben.md` | Markt |
|I-Spy, Dirty Sport|`docs/regeln/ispy-*.md`, `dirty-sport.md`, `wettessen-gerichte.md`|Streit|
| Start-Ziele: Vorstand, Scouting, Draft, dann Sponsor (nur neue Spiele) | `docs/regeln/start-ziele.md`, `liebling-ziel.md`, `vorstand-ziele.md` | Vorstandsziele, Sponsorwahl |
| Ereignis-Briefe (Welt sperrt „Weiter“), Marketing-Aktionen | `docs/regeln/ereignisse.md`, `marketing-aktionen.md` | Ereignisse, Postfach |
|Arenabote|`docs/regeln/zeitung.md`|jede Zeitungsänderung|
| Bereichs-Steckbriefe; Auftrag: `node scripts/agent-auftrag.mjs <bereich> "<aufgabe>"` | `docs/bereiche/README.md` | vor jedem Agentenauftrag; Agenten lesen nur ihren Steckbrief |
|Backup|`docs/regeln/backup.md`|Dropbox|
|Spieler-Werkstatt|`docs/regeln/spieler-werkstatt.md`|neue Spieler|
| 40 Teams, 2 × 20, `OLY_LIGA_FORMAT` | `docs/regeln/liga-format-40.md` | Teamzahl, Ligagröße, neues Spiel, Draft |
|Schatten-Welt, Auslandsangebote| `docs/regeln/schatten-welt.md`, `ausland-markt.md`, `auslands-gm.md`, `ausland-volle-kader.md`, `ausland-beste-freie.md`, `kauf-bedarf.md`, `kader-nach-bedarf.md` | Ausland, Pool, Angebote |
|Transfer, Verhandlung| `docs/regeln/verhandlung.md`, `vertrags-punkte.md`, `draft-*.md`, `angebots-tisch.md` | Zusagen, Ablöse, Stempel |
|Entwicklungsplätze (2 Plätze U23)| `docs/regeln/entwicklungsplaetze.md` | Kadergröße, Kaufsperre, junge Spieler |
|Weltfaktor, Börse, Weltvermögen| `docs/regeln/welt-boerse.md` | Faktor, Marktwerte, Ausblick |
|Normalpreis = Marktwert (`OLY_NORMALPREIS`)| `docs/regeln/normal-preis.md` | Ablöse, Forderung, KI-Gebote |
|Ligageld, Liga-1-zu-2-Schere, Apron 1,15/1,35| `docs/regeln/ligageld.md`, `geld-verteilung.md` | Sponsor-Topf, Apron, KI-Bauen |
|Notreserve, Kadergeld nicht für Gebäude| `docs/regeln/not-reserve.md`, `kadergeld-ohne-bau.md` | Kasse, Gebäude-Freigabe |
| Transferliste: alle 200 Klubs bieten an (`OLY_KI_MARKT_LISTE`) | `docs/regeln/ki-markt-liste.md`, `transferliste.md` | Liste, KI-Verkauf, Vermittler |
|Transferfenster| `docs/regeln/transfer-mitte.md`, `-wechsel.md`, `-immer.md`, `angebote.md`, `mehr-wechsel.md`, `ki-fehlkauf.md` | Angebote, Menge |
|Spur Menschen (`menschenRegel`)| `docs/regeln/menschen.md` | Beziehungen, Derby, Ansprache, Bewährung, Chronik |
| Stellschrauben (`@stellschraube`) | `docs/regeln/stellschrauben.md` | Rebalancen großer Systeme |
|Leitzins, Dispo (`OLY_ZINSEN`)|`docs/regeln/zinsen.md`|Kredite, Minus|
| KI: Duelle, Klub-Plan, Nachlegen, GM, Marktrunden | `docs/regeln/ki-duell.md`, `ki-training-lage.md`, `klub-plan.md`, `ki-beobachter.md`, `ki-marktrunden.md`, `manager-karussell.md`, `ki-draft-alter.md` | KI |
|Glossar: Kennung ↔ deutscher Name| `docs/regeln/glossar-namen.md` | Chris sagt „Trait“, „Recovery Center“ o. ä.|
