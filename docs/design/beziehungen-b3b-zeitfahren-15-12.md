# Persönlichkeit und Beziehungen im Zeitfahren (B3b, Bau, 15.12.)

Konzept: `docs/design/beziehungen-15-12.md` (Abschnitte 5 Wirkung, 6 Arena), Datenkern B1 (`beziehungen-b1-bau-15-12.md`), Buchung B2 (`beziehungen-b2-bau-15-12.md`), Rundfahrt `zeitfahren-rundfahrt-14-12.md` (Abschnitte 19 und 20). Dieser Bau macht im **Zeitfahren und in der Rundfahrt** sichtbar, wer wie fährt (Persönlichkeit) und wer wen mag oder nicht mag (Beziehung). Er ist die Arena-Scheibe B3b für eine Disziplin, die erste.

## Was der Zuschauer sieht

1. **Persönlichkeit als Wort.** Der Typ steht in den Einblendern bei Angriff, Mitgehen, Nachjagen und Ablösung („Draufgänger Tidesprinter greift an“, „Bollwerk Johanna geht aus dem Wind“) und klein über dem Kopf im Etikett (ANGRIFF, MIT, JAGD, ABLÖSUNG). Beim Anschieben und Hochziehen (Kontakt) steht er als Zeile „Typ“ im Einblender („Beschützer“, „Bollwerk“). Sechs Wörter: Draufgänger, Duellant, Schleicher, Beschützer, Bollwerk, Opportunist (aus `kontaktProfilEinheit(u).pers`, derselbe Typ wie bei den Kontakt-Reglern).
2. **Beziehung als Faden.** Zwischen zwei Figuren läuft 2,6 Anzeige-Sekunden ein gestrichelter, wandernder Faden als dünner Bogen von Brust zu Brust (der Bogen hebt sich über die Mitte, damit er auch bei fast aufeinander stehenden Figuren lesbar bleibt), mit einem kleinen Wort knapp unter dem Scheitel (FREUND, BUND, RIVALE, ERZFEIND). **Freund und Bund hellblau `#4da3ff`** (Chris 15.12.: „Bund = unser helles Blau“; der Auftrag fasst Freund und Bund in Blau, das Konzept hatte Freund noch grün), **Rivale und Erzfeind rot `#e5484d`**; Bund und Erzfeind sind dicker. Im Iso-Zeitfahren überall (auch im einzelnen Zeitfahren), aber nur wenn **beide Figuren ganz im Bild** stehen (kein Faden ins Leere). In der Totale gibt es nur die Linie, das Wort steht dann im Einblender (`wortMinFh` 48; ebenso keine Persönlichkeitszeile über den Etiketten).
3. **Beziehung als Einblender.** Bei Mitgehen, Ablösung und (Nachjagen) hängt der bestehende Einblender die Zeile „Beziehung: Freund/Rivale/…“ an. Bei einem **Kontakt** (Tackle, Sturz, Abprall, Anschieben, Hochziehen) zwischen zwei Menschen mit Beziehung kommt ein **eigener Einblender** (Art `freund` blau, `rivale` rot, im HUD `.zfeinb.freund/.rivale`) mit Zeile Typ und Abstand. Höchstens alle 5 Anzeige-Sekunden ein Beziehungs-Einblender, je Paar alle 7 Sekunden ein neuer Faden. **Kamera:** Anschieben und Hochziehen halten die Kamera 2,2 Anzeige-Sekunden auf den beiden Figuren (`ZF_KO_HALT`, Titel „Anschieben“/„Hilfe“; ein laufender Sturz- oder Rausschub-Halt wird nicht überschnitten), damit Akteur und Ziel des Einblenders im Bild stehen. Beim Hochziehen und Anschieben ohne Beziehung gibt es einen grünen Einblender mit dem Persönlichkeitswort.

## Was es bewirkt (leicht, nur Rundfahrt-Feld)

Alles hinter dem bestehenden Stempel `zeitfahrenRundfahrt` und nur in **Feld-Etappen** (`zfRfGridAn()`); im einzelnen Zeitfahren und in der Zeitfahr-Etappe bleibt die Rechnung Zeichen für Zeichen dieselbe. Kein neuer Stempel, keine Prozessvariable.

| Wo | Was | Größe |
|---|---|---|
| Mitgehen (R6), Nachbar höchstens 2,5 m hinter dem Angreifer | Freund und Rivale vorn: Wahrscheinlichkeit des Mitgehens plus Posten | +0,1 bis +0,3 |
| Ablösung (R7), Nächster höchstens 2,0 m dahinter | Freund hinter mir: ich löse früher ab, Rivale hinter mir: später, nie verweigert (leere Kraft gibt ab) | Führungszeit ×(1 − Posten), also 0,7 bis 1,3 |
| Ablösung, Persönlichkeit | Beschützer ×1,15, Bollwerk ×1,10, Duellant und Draufgänger ×1,0, Opportunist ×0,90, Schleicher ×0,85 | ±15 % der Führungszeit (4 s) |

Der **Posten** ist der Konzept-Posten: Rivale/Freund 0,1 (Wert 30), gleitend bis 0,3 bei Erzfeind/Bund (Wert 60 und mehr). Gerichtet: es zählt, was der Handelnde vom anderen hält (`bz[Name]` des Handelnden). **Nur bei echter Nähe:** die beiden Entscheidungen prüfen die Nähe ohnehin (2,5 m bzw. 2,0 m, aus den Füßen im Bild); eine Beziehung erzeugt nie Nähe. **Nicht gebaut** (Absicht): Revanche beim Nachjagen. Der Jäger steht bis zu 14 m hinter dem Angreifer, das wäre eine Wirkung auf Distanz ohne Bild; sie kommt, wenn es echte Zweikämpfe gibt (R8).

**Kontakt (Tackle, Anschieben, Hilfe)** wird in dieser Scheibe **nicht** von der Beziehung verändert (das ist B4/B5 mit eigenem Stempel und Messung); die Beziehung zeigt dort nur Faden und Einblender, sofern die Figuren höchstens 2,0 m auseinander sind.

## Wie die Daten in die Arena kommen

`buildArenaTeam()` (`lib/foundation/battle-arena/arena-kader-adapter.ts`) hängt jedem Spieler `bz` an: Name → Wert für alle Beziehungen mit |Wert| ≥ 30, **nur wenn** `spielerBeziehungenRegelAktivFuer(gameState)` gilt und es solche Beziehungen gibt. Sonst fehlt das Feld und der Kader ist Byte für Byte der alte (Test `tests/arena-kader-beziehungen.test.ts`). Server-Standard der Regel ist aus (`OLY_SPIELER_BEZIEHUNGEN`, B1), also ändert sich ohne Freischaltung nichts. Der Motor liest `p.bz` über `kontaktSpielerMap` (kein Feld am Läufer).

## Code (Modul 61-12, Abschnitt B3b am Ende)

`zfBzWert/zfBzPosten/zfBzPers/zfBzFuehrFaktor` (Rechnung), `zfBzMelde/zfBzKontakt/zfBzHilfeEinblender` (Faden und Einblender, nur Anzeige, bei `stumm` nichts), `zfBzZeichnen` (Faden, wird aus `zfRfSchattenAlle` mitgezeichnet; `65-02` führt die Figurenliste jetzt auch im einzelnen Zeitfahren, wenn ein Faden läuft). Haken: Mitgehen/Ablösung/Etiketten in R6 und R7 (61-12), Kontakt-Meldungen und Einblender-Rang in `64-06`. Sonden: `zfBeziehungen()` (Paare mit Wert und Posten, laufende Fäden, Zähler, Persönlichkeit je Läufer), Messhebel `beziehungenQa({karte:{Name:{Anderer:Wert}}} | {dicht:true} | {aus:true} | null)` (`dicht` = jeder hält von jedem etwas, nur Aufnahme und Test), `zfFeldLauf(saat,{laut:true})` fährt das Feld nicht stumm und liefert die Einblender mit.

## Wertung und Fingerabdruck

Die **Persönlichkeit** wirkt immer in Feld-Etappen (Führungszeit), auch ohne Beziehungen: deshalb ändert sich die Gruppe **ZEITFAHREN-RUNDFAHRT** (`ef91638c954a` → `55dff26ad2ee`) und zwei Zeilen `spieleBahn time-trial/rundfahrt` (Saat 1: `315a58feadb1` → `f4f6c67136a8`, Saat 7: `1697f8a299c6` → `50c4cc152ea6`; Saat 42 unverändert). Alle anderen Gruppen, auch Zeitfahren, Zeitfahr-Etappe und GESAMT-Zeilen, sind unverändert. Soll neu geschrieben (`--soll-schreiben`). Die Rundfahrt ist auf dem Server ausgeschaltet. **Keine Messläufe** (Auftrag): ob Dauer und rho der Rundfahrt-Feldetappe durch die Führungszeit wandern, ist ungemessen und gehört in R8.

## Geprüft

- `tests/arena-kader-beziehungen.test.ts`: `bz` nur mit Regel, nur ab 30, Notbremse und „alt“ geben den alten Kader.
- `tests/zeitfahren-beziehungen-b3b.test.ts` (Node-Motor): ohne Beziehungen ist `{karte:{}}` und `{aus:true}` gleich dem Rennen ohne Hebel; Persönlichkeit steht in Angriff-, Mitgehen- und Ablösung-Titeln; mit Beziehungen gibt es die Zeile „Beziehung“, Posten liegen zwischen 0,1 und 0,3, Fäden entstehen, das Rennen laut und stumm hat gleiche Positionen (die Anzeige rechnet nicht), die Beziehungen verändern das Rennen leicht; Kontakt (Hebel `qa`) liefert Beziehungs-Einblender mit Abstand höchstens 2,0 m.
- Sonden-Schlüssel (`beziehungenQa`, `zfBeziehungen` nachgetragen), Rundfahrt-Motor, Kamera-Wächter Feld, Begegnungen durchreichen: grün.

## Aufnahme

Bilder aus der echten App (Produktions-Build, Spielstand-Kopie, 1920×1080): `/mnt/project-files/zf-persoenlichkeit/`, Skript `scripts/aufnahme-zeitfahren-beziehungen-app.mjs` (Rezept im Kopf, `beziehungenQa({dicht:true})`, weil der Spielstand noch keine Beziehungen hat).

## Ehrliche Grenzen

- Ohne Freischaltung der Regel (Server) sieht man im Spiel noch keinen Faden; die Persönlichkeitswörter gibt es sofort (nur in der Rundfahrt-Feld-Etappe, die selbst hinter ihrem Stempel steht, und beim Anschieben/Hochziehen im Kontakt-System).
- Windschatten selbst (R5) bleibt unverändert; die Beziehung wirkt über Mitgehen und Ablösung, nicht über den Sog.
- Der Faden ist nur zu sehen, wenn beide Figuren im Bild sind. Die Regie zeigt Mitgehen und Ablösung ohnehin zusammen (Zweier-Einstellung); beim Kontakt hält der Kontakt-Halt beide im Bild.
- TDM, Hockey und die anderen Disziplinen sind nicht angeschlossen (B4 bis B6).

- Aufnahmen entstehen mit dem Messhebel `beziehungenQa({dicht:true})` und `bahnKontakt("qa")`; dort sind Kontakte und Beziehungen viel häufiger als im echten Spiel, deshalb liegen zwei Einblender und Halts oft dicht beieinander. Wenn ein Kamera-Halt (Anschieben) läuft, während ein Angriffs-Einblender einer anderen Figur erscheint, zeigt die Kamera den Halt; im echten Spiel ist das selten, eine Rangfolge der Kamera-Halts wäre ein eigener Schritt.
- Nachjagen: die Beziehung wirkt dort bewusst nicht (Jäger sind bis 14 m entfernt, Wirkung ohne Bild wäre gegen die Nähe-Regel).

- **PM-Sichtung 15.12. (behoben im selben PR):** (1) Beziehungs-Einblender und Faden erscheinen bei Kontakt nur, wenn der Kamera-Halt genau dieses Paar zeigt (`zfBzKontakt` prüft `zfKontaktHalt()`, die Kamera wird vorher gesetzt). (2) Eine Meldung je Moment: im Kontakt-Halt zeigt der Einblender nur das Halt-Paar (Ereignisse tragen `paar`, `zfEinbLegen` in 64-06), alles andere wartet bis nach dem Halt (Entscheidungen Rang 4/5 ausgenommen), ein laufender fremder Einblender weicht, der Kontakt-Einblender endet mit dem Halt; gezeichnet wird nur der Faden des Halt-Paars, sonst nur der neueste. (3) Einblender sitzt mit Gruppenleiste direkt unter der Tafel (`.zfeinb` 19,3 r statt 23,6 r in `arena-hud-erlebnis.css`). (4) Aufnahmeskript nutzt den Prüfkader mit Bild (`scripts/lib/pruefkader.mjs`, `AV_FAMILIE`), keine kahlen Figuren mehr.
