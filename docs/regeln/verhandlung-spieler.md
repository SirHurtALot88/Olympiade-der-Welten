# Der Spieler redet mit: Gespräch nach der Klub-Einigung, Kaderrollen (Scheibe S5, Stempel `verhandlungSpieler`, 21.12.)

Lesen: bei jeder Änderung am Angebotskasten im Spielerprofil, am Spielergespräch, an Kaderrollen und Einsätze-Forderungen. Baut auf `verhandlung-geduld.md`, `verhandlung-spielraum.md` und `verhandlung-interessen.md` auf (setzt `verhandlungSpielraum` voraus).

**Chris, 21.12. (gekürzt):** Verhandlungen auf Football-Manager-Niveau, mit dem Spieler selbst. Dieselben Rollen-Tags wie im FM (Star, Schlüsselspieler, Stammspieler, Rotation, Ersatz, Reserve), jede mit erwarteter Einsatzzahl: ein Stammspieler oder Star erwartet zu spielen (außer verletzt), ein Ersatz ist mit drei, vier Einsätzen die Saison zufrieden. Die echten Einsätze gegen das Versprechen entscheiden über Zufriedenheit und ob er bleibt. PM-Entscheid 21.12.: nach der Klub-Einigung darf er selten nein sagen.

## Ablauf (nur Käufe eines Menschen von einem anderen Team)

1. Der Verkäufer nimmt an („Klubs einig“, Status `angenommen`, Geld bleibt reserviert). Im Kasten erscheint das **Spielergespräch** (`SpielerGespraech.tsx`, Route `angebote` mit den Aktionen `spieler_lesen`, `spieler_bieten`, `spieler_gegen_annehmen`, `spieler_standard`).
2. Der Mensch bietet **Gehalt je Saison, Laufzeit und Kaderrolle**. Antwort kommt aus der BESTEHENDEN Verhandlung (`previewLocalTransfermarktBuy` → `buildContractNegotiationPreview`: Wechselwille W, Geld-Schwelle, Trotz, Erwiderung, Affront) und dem Verhandlungsgedächtnis (`contractNegotiationDrafts`, Zustände wie am Tisch): Zusage, Gegenforderung (Geld oder Laufzeit/Form), Lowball, zu kurze Laufzeit.
3. Einigung: Phase `einig`. **Gebucht wird erst im offenen Fenster** (Saisonmitte, Saisonwechsel) und **zu seinen Bedingungen** (Gehalt, Laufzeit, Form, `promisedRole` in der alten vierstufigen Form für die bestehenden Bausteine). Danach steht das **Rollen-Versprechen** am Kadereintrag (`RosterEntry.rollenVersprechen`: Rolle, Quote, Saison, Spieltag).
4. **Ohne Gespräch** (Fallback, weicht vom Review ab, dort „verfällt“): bei offenem Fenster wartet er `SPIELER_GESPRAECH_FRIST` = 2 Spieltagsabschlüsse, dann nimmt er die Standard-Konditionen wie bisher, **ohne Rollenzusage**. Ein Spieltag wartet nie auf einen Menschen. Der Knopf „Ohne Gespräch“ geht sofort auf Standard.
5. **Delegierte Teams und KI-Käufer reden nie mit ihm** (Standard-Konditionen), Mehrspieler: nur der Käufer-Mensch redet.

## Kaderrollen (`lib/market/kaderrolle.ts`, alle Zahlen Vorschläge, ungemessen)

| Rolle | Quote (Anteil der Spieltage) | Einsätze bei 20 Spieltagen | Moral bei Bruch / Erfüllung |
|---|---|---|---|
| Star | 0,75 | 15 | −16 / +8 |
| Schlüsselspieler | 0,65 | 13 | −14 / +8 |
| Stammspieler | 0,50 | 10 | −12 / +8 |
| Rotation | 0,35 | 7 | −8 / +6 |
| Ersatzspieler | 0,20 | 4 | −5 / +6 |
| Reservespieler | 0,08 | 2 | −3 / +6 |

Je Spieltag zählt ein Spieler nur einmal, also höchstens ein Einsatz je Spieltag; `sollEinsaetze(quote, spieltage)` = Quote × Spieltage, mindestens 1, höchstens die Zahl der Spieltage (26.12., Chris: vorher standen Stamm 20 und Star 30 da, die Rechnung nahm zwei Einsätze je Spieltag an).

- **Erwartete Rolle** (`erwarteteRolleFuerWechsel`): Rang seiner Stärke (`getPlayerRosterStrength`) im Kader des Käufers mit ihm, nach Anteil: ≤ 8 % Star, ≤ 22 % Schlüssel, ≤ 44 % Stamm, ≤ 65 % Rotation, ≤ 87 % Ersatz, sonst Reserve. **Egomane, Diva, Ehrgeiziger** erwarten eine Stufe mehr. Die erwartete Rolle wird beim ersten Gespräch festgehalten und bleibt (`spieler.erwartet`), damit kein Kaderwechsel mitten in der Runde den Preis verschiebt.
- **Rollen-Preis** (`rollenFaktor`, wirkt auf SEINE Forderung, nie auf das gebotene Gehalt): je Stufe mehr als erwartet −3 % (höchstens 2 Stufen), je Stufe weniger +10 % (höchstens 5 Stufen, Bescheidene/Loyale/Flexible nur halb; Chris 21.12.: „in der Realität würde der mehr fordern“, Vorbild FM: ein Stammspieler, dem man Reserve anbietet, verlangt rund die Hälfte mehr oder geht). Im Kauf auf 0,85 bis 1,6 geklemmt (`rollenFaktorKauf` in `transfermarkt-local-service.ts`, geht in den Cache-Schlüssel ein). Wer einem Reservisten „Star“ verspricht, spart jetzt und zahlt später über die Moral.
- **Rollenwechsel mitten im Gespräch:** sein letztes Geld-Wort fällt weg (Entwurf `accepted_pending_confirm`, `lastCounterSalary` null), der Trotz bleibt.

## Nein (selten)

Nach der Klub-Einigung sagt er nein, wenn: Wechselwille **W < 20** (`SPIELER_NEIN_W`), das Urteil `reject_not_about_money` oder `reject_affront` lautet, oder seine **Geduld** aufgebraucht ist (`GEDULD_SPIELER` in `kaderrolle.ts`, Chris 21.12.). Folge: Status `gescheitert`, Grund `spieler_nein`, `reserviert` 0 (das Geld ist frei), Zeile im Verlauf (Spieler und Grund), Entwurf `rejected_bad_experience`. Der Kasten zeigt einen Satz; danach lässt er nicht mehr mit sich reden. Die Nein-Quote ist ungemessen (W < 20 ist bei den meisten Käufen selten).

### Geduld je Spieler und je Unverschämtheit

- **Start (30 bis 100, `geduldStartFuer`):** Grundwert 90; Egomane/Diva −25, Ehrgeizige/Geldgierige/Söldner −10, Bescheidene/Loyale/Flexible +10; Wechselwille unter 40 −10, ab 70 +5. Die Punkte-Anzeige im Kasten zeigt diesen Start (ein Egomane beginnt mit zwei bis drei von fünf Punkten).
- **Kosten je Runde ohne Einigung (`geduldKosten`):** Unterbietung u = 1 − Gebot/Forderung (0 bis 1). Gegenforderung 6 + 70·u (Gebot 10 % unter Forderung: 13, 30 %: 27), Lowball 30 + 60·u, zu kurze Laufzeit 5 + 4 je fehlendes Jahr. Dazu eine **Rolle unter seinem Wunsch**: +4 je Stufe (Egomanen ×1,5). Runden mit Einigung kosten nichts.

## Versprechen halten (Moral, Wechselwunsch)

Mit Stempel und Versprechen am Kadereintrag baut `buildAppearanceDemand` (`player-demands-service.ts`) die Einsätze-Forderung aus der Rolle: Ziel = `sollEinsaetze`, Quelle `ROLLEN_VERSPRECHEN_QUELLE` (kommt in der Liste zuerst, gilt unabhängig vom Kaderrang), Moral-Werte der Rolle, Text „(Stammspieler, versprochen)“. Die bestehende Auswertung (`evaluateDemandDelta`) bleibt: anteiliges Soll zum Saisonfortschritt, Druck bei Rückstand, „verfehlt“ bei rechnerischer Unerreichbarkeit (höchstens ein Einsatz je Spieltag), Lohn bei Erfüllung. Die Moral wirkt wie bisher auf `contractIntent` („denkt an Wechsel“ unter 34, „will nicht verlängern“ unter 22), und daran hängt der Wechselwunsch aus S3. Ohne Stempel oder ohne Versprechen gilt die alte Rang-Regel unverändert.

## Stempel

`seasonState.verhandlungSpieler`, **nur neue Spiele** (`ursprung: "neu"`), setzt `verhandlungSpielraum` voraus (`lib/resolve/verhandlung-spieler.ts`). Rückweg `OLY_VERHANDLUNG_SPIELER=alt` (ab dem nächsten gewerteten Spieltag: kein Gespräch, Standard-Konditionen, Versprechen wirken nicht mehr), Notbremse `alt-sofort`. Abfrage nur `verhandlungSpielerAktivFuer` bzw. `verhandlungSpielerAktiv` (`angebot-vorgang.ts`). Verdrahtet in `neues-spiel-regelstand.ts`, `save-repository.ts`, `legacy-matchday-result-apply-service.ts`, `scripts/pruefe-saisonwechsel-stempel.ts`, `deploy/hetzner/docker-compose.yml` und `.env.example`.

## Tests, Messung

`tests/verhandlung-spieler.test.ts` (Rollen, Preis, erwartete Rolle, Runden mit Zusage, Gegenforderung, Rollenwechsel, Lowball, Nein-Fälle mit Geldfreigabe, Frist, Ausführung zu seinen Bedingungen mit gespeichertem Versprechen, Forderung), `tests/verhandlung-spieler-stempel.test.ts`. **Keine Messläufe** (Mess-Regel, nur nach Chris' Ja): Quoten, Preise je Stufe und die Nein-Rate sind Vorschläge. Messen später: Verteilung der Rollen beim Wechsel, Anteil Nein und Standard-Fallback, Einsatzquoten gegen Versprechen nach einer Saison.

## Nicht gebaut / Folge

- Ausstiegsklausel, Einsatzprämie und Weiterverkaufsanteil sind mit S7/S8 gebaut (`verhandlung-klauseln.md`); offen: Werbeklausel wählbar. Form kommt nur aus seinen Gegenforderungen.
- Spieler-Geduld über mehrere Spieltage und Scheitern bei Vertragsgesprächen innerhalb des Kaders (S9). Spieler im eigenen Kader bekommen noch keine Rollenversprechen bei Verlängerungen.
- Hinweis im Postfach/Vorgemerkt auf ein offenes Gespräch; KI als Käufer redet nie (S6).
- Versprechen werden nach einer Saison nicht abgebaut oder erneuert; die Forderung folgt dem Versprechen bis zum Wechsel oder Verlassen des Klubs.
