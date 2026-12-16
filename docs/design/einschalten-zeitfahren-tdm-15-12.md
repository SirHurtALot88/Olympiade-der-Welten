# Zeitfahren und TDM im Spiel einschalten (15.12.)

Auftrag (Chris, 15.12.): Die neuen Funktionen von Zeitfahren (Rundfahrt) und TDM sollen im echten Spiel auf dem Server sichtbar sein, damit er sie in Ruhe ansehen und beurteilen kann. Keine Messläufe. Messung und Feinabnahme folgen, wenn alle Funktionen drin sind.

## 1. Welche Schalter jetzt auf „an“ stehen

Der Weg: Der Server-Standard steht in `deploy/hetzner/docker-compose.yml` (Zeichen `:-` hinter dem Namen). Eine Datei `deploy/hetzner/.env` auf dem Server hat Vorrang, **wenn dort ein nicht leerer Wert steht**. `auto-deploy.sh` holt `main` und startet den Dienst neu, ohne dass jemand per SSH etwas tun muss.

| Schalter | Standard vorher | Standard jetzt | Wirkung | Rückweg (in `.env`) |
|---|---|---|---|---|
| `OLY_ZEITFAHREN_RUNDFAHRT` | leer (aus) | `rundfahrt` | Zeitfahren als Rundfahrt aus drei Etappen (1 Zeitfahren + 2 Feld-Etappen), Windschatten, Hauptfeld, Ablösung | `OLY_ZEITFAHREN_RUNDFAHRT=aus` |
| `OLY_STRECKEN_ABSCHNITTE` | leer (aus) | `abschnitte` | größere Karte, Abschnitte, breiter Start (nur zusammen mit Rundfahrt) | `OLY_STRECKEN_ABSCHNITTE=aus` |
| `OLY_TDM_FORMAT` | `alt` | `neu` | TDM als Respawn (4:00, Rückkehr nach 5 s) mit Rollen, Front, Heilern, größerer Fläche, Pappwand und Stachelfalle | `OLY_TDM_FORMAT=alt` |
| `OLY_SPIELER_BEZIEHUNGEN` | `alt` | `neu` | Freundschaften und Rivalitäten werden gebucht und in Zeitfahren und TDM gezeigt, wertungsneutral | `OLY_SPIELER_BEZIEHUNGEN=alt` |

Notbremsen (wirken sofort, auch mitten in der Saison): jeweils `aus-sofort` bzw. `alt-sofort` laut Kopf der Moduldatei in `lib/resolve/`.

TDM-Front, TDM-Fläche und TDM-Hindernisse haben keinen eigenen Schalter, sie gehören zum Respawn-Format. Der Schiri (`OLY_SCHIRI`) ist seit 16.12. ebenfalls **an** (siehe Abschnitt 4).

Nicht eingeschaltet (nicht verlangt): `OLY_FECHTEN_PLANKE`, `OLY_JURY`, die KI-Vorstandsverhandlung.

## 2. Wann sieht Chris es? (wichtig)

Alle vier Regeln gelten für ein **neues Spiel ab Saison 1**. Ein **laufender Spielstand bekommt sie erst ab dem nächsten Saisonwechsel** (`neuErstAbSaisonwechsel`; so soll kein gebuchter Spieltag nachträglich anders gewertet werden).

Der echte Stand CF1 (`new-game-1796654869247-gnyyyw`) steht nach dem Abbild vom 15.12. 20:40 Uhr in **Saison 1** und trägt für alle vier Regeln noch keinen Stempel. Folge:

- In **CF1** erscheinen Rundfahrt, Abschnitte, TDM Respawn und Beziehungen **erst in Saison 2**.
- In einem **neuen Spiel** (32 KI-Teams, Chris' Team) sind sie **ab dem ersten Spieltag** da.

## 3. Prüfen nach dem Deploy

- `https://olympiade.duckdns.org/api/health` zeigt das Feld `commit`: muss der Stand dieses PR (oder neuer) sein.
- Neues Spiel anlegen, im Spielplan eine Zeitfahren-Woche und eine TDM-Woche spielen. Im Kopf der Wertung steht dann „ZEITFAHREN“ bzw. „TDM“ mit Respawn-Text (nicht „BEST OF 3“). Genau das ist die Gegenprüfung für Punkt Z9/T12 der Lückenliste (Scorebug-Beschriftung).
- Hat Chris in `deploy/hetzner/.env` selbst etwas gesetzt, gewinnt dieser nicht leere Wert: `grep -E "OLY_(TDM_FORMAT|SPIELER_BEZIEHUNGEN|ZEITFAHREN_RUNDFAHRT|STRECKEN_ABSCHNITTE|SCHIRI)" deploy/hetzner/.env`.

## 4. Schiri (seit 16.12. an)

Schiri im Zeitfahren (#2357) und im TDM (#2364, nur echter Dreck: Spawn-Camping, Stoß in die Falle, Heiler von hinten) sind gebaut. Chris hat den Strafen-Katalog (#2362) am 16.12. beantwortet, damit ist die Regel freigegeben: **`OLY_SCHIRI` steht im Server-Standard auf `an`** (`deploy/hetzner/docker-compose.yml`, `auto-deploy.sh` rollt `main` aus).

- **Wirkung:** nur neue Spiele ab Saison 1; laufende Spielstände erst ab dem nächsten Saisonwechsel (`neuErstAbSaisonwechsel`, gebuchte Spieltage behalten ihre Regel).
- **Zeitfahren:** Zeitstrafe +5 s, Platzverweis aus der Etappe, nie Punktabzug. **TDM (Respawn):** Gelb, Zeitstrafe 15 s, Rot nur bei Wiederholung; Rempler, Block und Treffer werden nie gepfiffen.
- **Rückweg:** `OLY_SCHIRI=alt` in `deploy/hetzner/.env` auf dem Server (ein nicht leerer Wert dort gewinnt gegen den compose-Standard); Wirkung ab dem nächsten gewerteten Spieltag. Eine leere Zeile genügt nicht, dann gilt der Standard `an`.
- **Fingerabdruck der Wertung:** unverändert (der Stempel steht im Spielstand, die Prüfläufe laufen ohne Schalter).
- **Nicht in dieser Stufe:** Strafen der übrigen 18 Disziplinen (Katalog `docs/design/dreck-katalog-15-12.md`), Beziehungs-Buchung der Fouls, Kommentar, Einsatzlisten-Anzeige, Mini-DM.

## 5. Was danach noch fehlt (Stand aus Lückenliste vom 15.12. und den Bau-Notizen; vor dem Planen einmal gegenprüfen)

**Damit Chris das Ganze beurteilen kann (zuerst):**
1. Schiri-Anzeige in der Einsatzliste, Revanche nach Fouls (Beziehungs-Buchung), Schiri in Mini-DM.
2. Kommentar im TDM (`KOM_DISZIPLINEN` kennt nur das Zeitfahren) und im Zeitfahren sechs fehlende Ereignisse (Windschatten, Ablösung, Angriff, Gesamtstand, Etappenwechsel).
3. Effekt-Paket (#2327) in den Motor verdrahten: `fx_aufprall` im Zeitfahren, Geschosse und Einschläge im TDM.
   **Stand 16.12.: TDM erledigt** (Modul 82-02, nur Anzeige): Geschoss je Waffe (Bogen/Armbrust = Bolzen, Schusswaffe = Kugel, Kanone = Kanonenkugel, Zauber/Stab/Instrument/Heilerkugel = Element der Figur aus `kampfrollen.json`, Tabelle `KAMPFELEMENT` im Generator, Heiler ohne Element Licht, sonst Arkan), Einschlag am Ziel bei Treffer (Element-Einschlag bzw. `fx_aufprall`), `fx_aufprall` auch bei jedem Nahkampf-Treffer, Schwachstelle 30 % größer; Fehlschuss fliegt weiter und blendet aus. Anker aus den deckenden Punkten gemessen (info.json hat bei Eis einen Anker außerhalb des Bildes). Tabelle `TDM_VFX` wird von `tests/tdm-effekte-tabelle.test.ts` gegen info.json geprüft. Aufnahme `scripts/aufnahme-tdm-effekte.mjs`. Offen: `fx_aufprall` im Zeitfahren.
4. Lesbarkeit im TDM: Schwebetexte stapeln, zwei Knäuel in der Mitte, Namenskürzel.
5. Support (Heilen, Abfangen, Anschieben, Führungsarbeit) ins Boxscore und die Spielerakte (nur Climbing füllt es heute).
   **16.12. erledigt für TDM Respawn:** Heilen (je Heiler und Patient eine Hilfe je Spiel, dazu die Lebenspunkte) und Abfangen (je Treffer eine Hilfe, dazu der Schaden) laufen als Boxscore-Feld `support` aus `spieleTdmGefechtMitBeziehungen` in die Laufbahn-Zähler, die Support-Tafel der Karriere-Seite und das Rekordbuch („Hilfsbereitester Spieler der Saison“). Offen: Anschieben und Führungsarbeit im Zeitfahren-Feld; Karten und Sperren als historische Stats (der Schiri ist aus, es gibt noch keine Kartenhistorie im Spielstand).
6. Beziehungen sichtbar in Spielerakte und Aufstellung (B3), Buchung der Schiri-Fouls und der Windschatten-/Ablöse-Begegnungen.
7. Windschatten im Zeitfahren mit Einblender „Im Windschatten“.

**Figuren und Bilder (Chris' Freigabe nötig):**
8. Kaderfiguren ohne Sprite (im TDM-Prüfbild 7 von 12 kahl, JACK-BOT im Zeitfahren), Diagonalen der Aktionsbilder (Angriff, Treffer, Tod).
9. Porträts im Prüfkader (Auftrag des Koordinators, nicht nachgeprüft; PR #2345 hat die kahlen Figuren in den Aufnahmen ersetzt).

**Später, nur nach Chris' Ja (teuer):**
10. Messungen: Zeitfahren R8 (rho, Pp, Dauer, zwei Saatstämme), TDM Respawn (rho, Pp, Heiler-Parität, Dauer).
11. Beziehungen wirken (B5 Bahn: Freund hilft, Rivale rempelt; TDM B6), mit Stempel und Messung.
12. TDM P11 Eingriffe des Managers (Zuruf, Wechsel, Auszeit), Support in der Wertung (T6b), Mini-DM-Variante, Streckenvielfalt (Layout je Arena).
13. PR #2244 „Live-Rennen = Spur“ prüfen und mergen.
