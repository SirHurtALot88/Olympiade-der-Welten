# LEC: Übergabe an eine neue Sitzung (Stand 13.12.2026, 01:30)

Für den nächsten Agenten: alles, was die neue Sitzung wissen muss, ohne den alten Gesprächsverlauf. Antworten an Chris auf Deutsch.
Olympiade-Themen gehören nicht in die LEC-Sitzung.

## 1. Betrieb und Ablauf

- App `https://leccards.duckdns.org` (Login mit Passwort, das hat Chris; nie speichern, Cookie-Datei nach Gebrauch löschen).
  Health: `/api/health` (Feld `version` = kurzer Commit). Deploy: Merge auf `main` → GitHub-Workflow `lec-image.yml` baut das Image →
  Server zieht es (zusammen etwa 10 bis 15 Minuten).
- PR-Ablauf (seit 28.12.2026, `docs/enterich-cards/CI_SCHNELL.md`): vor dem Push `bash apps/LEC/scripts/schnell-pruefen.sh`
  (Typen + betroffene Tests, ca. 25 s). PR nur mit Dateien unter `apps/LEC/` bzw. `docs/enterich-cards/` (gemischt = rot),
  als Entwurf anlegen, sofort `…/pulls/N/ccr/ready_for_review` und `…/pulls/N/ccr/auto_merge` (`-X PUT -f merge_method=squash`)
  setzen, nicht pollen. Geprüft wird in EINEM Job `test-and-smoke` (`lec-ci.yml`: Typen, alle Tests, Build, Rauchtest).
- Tests: `cd apps/LEC && npx vitest run --pool=forks --maxWorkers=2` (Stand: 1411 grün), `npx tsc --noEmit -p .`.
- In Agenten-Aufträgen die Wörter „Konzept“ und „Mockup“ meiden (Hook „Vision-Wächter“).

## 2. Feste Regeln von Chris (gelten weiter)

- Nie Passwörter, Schlüssel, `.env`, Widget-Schlüssel, Keystore, Finanzamt-Nummern, Rentenunterlagen, Rechnungsbilder oder die Wohnadresse ins Repo.
- Keine Kosten erzeugen; kein Cloudflare-Umgehen bei Cardmarket; Preise in 1-€-Stufen (x,99).
- eBay: LEC ändert **nur den Anzeigensatz**, nie Preis oder Bestand; keine Preise aus Konkurrenzdaten; die alte Kampagne nie automatisch beenden
  (nur Knopf mit Bestätigung).
- Samstag-Aufgaben ab 16:05.
- Steuer-Stichtag (12.12.): alles § 25a außer nie verkaufte Altbestände und neu eingestellte Display-Ware; zugekaufte Bestandskarten sind privat,
  außer Chris sagt anderes (Schalter „privat gekauft“ im Drawer).
- EK-Regel (13.12.): neu eingestellte Artikel **mit EK** sind privat gekauft (§ 25a), am Stichtag und als Vorschlag ab 2027; Display-Karten
  tragen in Billbee keinen EK (Chris). Der Haken „privat gekauft“ zeigt den echten Topf; gegen die Regel gesetzt gilt er von Hand
  (`steuer.privatGekauft` bzw. `steuer.ustGekauft`), Schalter im Code `NEU_MIT_EK_IST_PRIVAT` (`src/lib/tax/lots.ts`).

## 3. Anzeigensätze (Hauptthema 12.12.)

Design und Entscheidungen: `ANZEIGENSATZ_JE_ARTIKEL_KONZEPT_12_12.md`, Abschnitte 3a bis 3d (mit Chris' Zitaten).

- **Live seit 12.12.:** eigene Kampagne „LEC Satz je Angebot“ (feste Sätze je Angebot), alle 1.603 aktiven Angebote dort, keine doppelt.
  Alte Kampagnen „Kampagne für Alle“ (dynamisch, Deckel 11 %) und „Kampagne 16.07.2024“ laufen leer weiter (Angebote ohne Bestand), nicht beendet.
- **Startsätze relativ** (`lib/ads/startsaetze.ts`, Charge `runde-2026-12-12`, `prevRate` = alter eBay-Satz): Verkäufer nach organischem Anteil
  5/7/8/10 %, Ladenhüter 13–15 % (ab 30 € höchstens 13, ab 60 € höchstens 11), Übrige 9/10 %. Umsatzgewichtet 10,55 % → 8,40 %.
- **Regelwerk** (`lib/ads/regelwerk.ts`, `regelwerkLoad.ts`): Montagsrunden ab 14.12., 14-Tage-Frist, Bewertung nach 2 vollen Wochen gegen
  Vergleichsgruppe (bei zu kleiner Gruppe der ganze Shop), „zurück“ bei Einbruch, 60-Tage-Sperre in beide Richtungen. Erste Bewertung der
  Startsätze ab **28.12.** (Wochen 14.12./21.12. gegen 23.11./30.11.).
- **Automatik** (`lib/ads/anzeigenAutomatik.ts`, an): Montag ab 10 Uhr Runde übernehmen und alle Angebote abgleichen; nachts 1–5 Uhr Abgleich
  inkl. neuer Angebote; nie 6–9 Uhr. Protokoll und Ergebnis auf `/anzeigen/wochen` (Karte „Sätze bei eBay setzen“).
- **Bekannt offen:** 47 Angebote meldet eBay als beendet, LEC hält sie bis zum nächsten Shop-Abgleich für aktiv; sie erscheinen jede Nacht als
  „Fehler“. Erledigt (Branch `claude/lec-beendete-angebote-13-12`): Status „beendet“ (Textmatch `istBeendetMeldung`, Fehlercode nicht belegt), Angebot bekommt `ebayActive=false`, zählt nicht als Fehler.
- **Reste in der alten Kampagne (14.12.):** 57 Angebote steckten noch in „Kampagne für Alle“ (nicht in den LEC-Zielen, z. B. ohne Bestand). Die Automatik holt jetzt
  solche Angebote mit Startsatz 9 % in die LEC-Kampagne (`waisenUebernehmen`, Hinweis „nicht in LEC geführt“); Umzugsdatum steht im Protokoll auf `/anzeigen/wochen`.
  Für die Bewertung 21./28.12. gilt: diese Angebote ohne Satzverlauf aus der Vergleichsrechnung lassen.
- Bewusst so gelassen (siehe 3d): Gesamtbremse mit festem Basiswert 7,4; 1 Angebot mit erfundenem Vorher-Satz 9 %; Knopf „Runde“ und
  Automatik nicht atomar gegeneinander gesichert.

## 4. Geschwindigkeit (12./13.12.)

Gemessen nach dem Update (zweiter Aufruf, Server warm):

| Seite | vorher | jetzt |
|---|---|---|
| Startseite | 3,7 s, 1 MB gepackt (10,6 MB HTML) | 0,9 s, 8 KB |
| Heute | 8–9 s | 2,4 s (Marktliste 1,7 s) |
| Sortiment | 2,5 s, 1,15 MB gepackt | 1,5 s, 0,76 MB |
| Bestellungen | 4,3 s | 4,5 s (offen) |
| Steuer | 7 s | 7 s (offen) |

Die Seiten Steuer und Bestellungen zeigen unten ihre Ladezeiten je Teil (`lib/messung.ts`). **Nächste Baustellen:**
- Bestellungen: „Monatsplan“ 6,0 s und „Monate“ 5,9 s (`loadMonthPlan`, `loadMonthRows`).
- Steuer: „EU-Schwelle“ 3,2 s (`euYearGross`, zweimal je Jahr) und „Differenzbesteuerung“ 2,7 s (`loadDifferenzJahr`).
- Erster Aufruf nach einem Neustart ist langsamer (Zwischenspeicher leer, Startseite 4,8 s); ein Vorwärmen beim Start wäre möglich.

## 5. Geplante Erinnerungen (laufen noch in die alte Sitzung `session_012bnJ9pdeP2EwJY1X8bYxCS`)

| ID | wann | was |
|---|---|---|
| `trig_01SiJmnwftexNe13FjMXR6sd` | 28.12. | privat gekaufte neue Artikel vor dem Stichtag (Schalter ist gebaut; nur noch prüfen, dass Chris ihn gesetzt hat) |
| `trig_01TSyRqAuvuf5d971phTDC6C` | (abgeschaltet 29.12.) | Kampagnenbericht als CSV hochladen: überholt, LEC holt die Zahlen täglich per API; auf Chris' Wunsch deaktiviert |
| `trig_01Jx2bQci63rfBmMLT9wphju` | 30.12. | erste Runden des Regelwerks auswerten |
| `trig_015dFnUNn3yrNWh5mprgmU8E` | 01.01.2027 | Steuerumstellung prüfen |
| `trig_01F572ZsNv7RmC51XjnRoXRM` | 14.06.2027 | Halbjahres-Check Differenzbesteuerung |

Wird die alte Sitzung beendet, die Erinnerungen mit `update_trigger` bzw. neu mit `persistent_session_id` der neuen Sitzung anlegen.

## 5a. Finanzen, Steuer, Finanzamt (privat)

Persönliche Zahlen (EÜR je Jahr, Totalgewinnprognose, Einkommensteuer, Finanzamt-Korrespondenz, Anlagen) stehen **nicht** im Repo, sondern im privaten
Claude-Dokument „Übergabe Finanzen und Steuer“ (Stand 13.12.2026; Link bei Chris bzw. in seiner Artifact-Liste) und den dort verlinkten privaten
Unterlagen „LEC EÜR und Forecast“ (Tabelle) und „Steuer-Eckdaten und Nachzahlung 2026 bis 2028“. Die neue Sitzung liest es, bevor sie Steuer- oder
Finanzfragen beantwortet.

## 6. Offene Entscheidungen von Chris

- Händlerrechnungen (`HAENDLERRECHNUNG_ZUORDNUNG_KONZEPT_12_12.md`): Vorschlagsliste mit Bestätigung oder direkt ändern? Schlüssel wo hinterlegen?
- Stufe 3 Steuer (Zahllast aus den Töpfen) vor dem 10.04.2027.

## 7. Neu: Einkauf „Gefragt und fehlt“ (13.12., Branch `claude/lec-gefragt-fehlt-13-12`)

Eigene Seite `/einkauf/gefragt` (Sidebar „Gefragt und fehlt“, im Radar nur ein Verweis mit Zähler): Top 50 der beliebtesten Karten (YGOPRODeck, Aufrufe gesamt), die nicht vorrätig sind und einen Druck mit Cardmarket-Trend 1 bis 10 € haben, je Seltenheit ein Preis. Dazu „Kartennamen einfügen“ (zweite Quelle, gleiche Auswertung). Daten dauerhaft in Tabelle `GefragtKarte` (Migration `20261213110000_gefragt_karte`, additiv), nachts 1 Uhr neu gebaut (`src/lib/reorder/gefragtSync.ts`, Takt in `instrumentation-node.ts`), Knopf „Jetzt aktualisieren“ (frühestens eine Stunde nach dem letzten Lauf). Bestand wird bei jedem Aufruf frisch gegengerechnet. `viewsweek` ist unbrauchbar (nur 231 von 14.734 Karten über 0), deshalb `views`.

## 8. Neu: § 25a-Aufzeichnung, Topf-Pflicht, Monatsabschluss (13.12., Branch `claude/project-thread-wjy86u`)

- **Dateien** (Steuerseite, Karte „§ 25a-Aufzeichnung“, Route `/api/tax/export`): `art=verkaeufe&q=2027-Q1` je Verkauf Steuertag, Bestellung, Artikel, Topf, Besteuerung, EK, VK, Differenz, Bemessungsgrundlage, Steuer plus Summen (`src/lib/tax/aufzeichnung25a.ts`, Laden `aufzeichnungLoad.ts`); `art=zugaenge` Wareneingänge je Quartal mit Topf; `art=stichtag` Stichtagsliste, beim Festschreiben in `AppSetting` `steuer.stichtag.liste` eingefroren (vorher Vorschau). Nur ganz-§-25a-Bestellungen laufen differenzbesteuert, gemischte mit 19 %; fehlender EK zählt als 0; Versand eigene Zeile mit EK 0.
- **Topf-Pflicht beim Wareneingang:** `StockLot.topfBestaetigt` (Migration `20261213120000_topf_bestaetigt`, additiv). Jeder Zugang ab 2027 steht als offen auf „Heute“, bis Chris „mit USt-Rechnung“ (19 %) oder „ohne“ (§ 25a) klickt (Karte „Wareneingang“ auf der Steuerseite). Belegquote des Jahres als Zahl auf „Heute“ (ab 2027).
- **Monatsabschluss** (`src/lib/tax/monatsabschluss.ts`, Häkchen in `AppSetting` `steuer.monatsabschluss`): ab Dezember 2026, am 1. bis 5. des Folgemonats; Wareneingänge prüft LEC selbst, sechs Punkte von Hand. Offene Monate stehen auf „Heute“. Das Rücklagekonto führt Chris selbst, LEC erinnert nur.

## 6. Protokoll der Hintergrundläufe (18.12.2026)

Tabelle `Hintergrundlauf` (Name, Start, Dauer, ok, Ergebnis, Fehler; 30 Tage aufbewahrt), Helfer `protokolliere(...)` und `laufEintragen(...)` in `src/lib/protokoll/lauf.ts`,
Seite Einstellungen > Protokoll. Zwei Fehler in Folge desselben Laufs schicken eine Meldung aufs Handy. Neue Takte in `instrumentation-node.ts` immer über `protokolliere` laufen lassen
(kein `.catch(() => undefined)`). Der eBay-Shop-Abruf (HTTP 403) ist aus; Schalter `LEC_EBAY_SHOP_ABRUF=an`. Bilder kommen weiter von YGOPRODeck.
