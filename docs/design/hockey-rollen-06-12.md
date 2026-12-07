# Hockey-Rollen „bringt / kostet“ in der Einsatzliste (06.12., überarbeitet 07.12.)

## Vorgabe

Chris am 07.12.: „kannst du die information so anpassen dass dort dinge stehen die wirklich einen unterschied machen? nichts
schreiben wenn es nicht gilt, ansonsten nur zeigen bei der speziellen variante“.

## Was der Motor je Rolle wirklich anders rechnet

Quelle: `arena-engine/31-07-hockey-rollen.js` (`HK_ROLLEN_KONSTANTE`, `hkDZiel`, `hkAbwehrWert`), `34-01` (Schuss-Schwelle und
Pass-Neigung je Rolle), `31-01` (Formation), `33-01` (`hkWertTeile`, Spielerwert). Messung: `docs/design/hockey-rollen-bau-28-11.md`
Abschnitt 3 (derselbe Star nacheinander in jeder Rolle).

| Rolle | Was der Motor ändert | Spürbar im Ergebnis? | Anzeige |
|---|---|---|---|
| Scorer (Slot Finisher, Power Forward) | Schuss-Schwelle −0,06, vorn in der Formation | nein: gegenüber Playmaker +6 % Schüsse, +5 % Tore, Wert innerhalb ±3 % | kein Block |
| Playmaker (Playmaker, Transition) | Pass-Neigung +0,12, Mitte der Formation | nein: siehe Scorer | kein Block |
| Torwart | Torwart-Regel (`31-06`), gilt unter „neu“ genauso | nicht rollenabhängig | kein Block |
| **Defensive** (Defensive Wall) | Abwehrstärke 50 % ABWEHR + 50 % KÖRPER (Health 50, Power 35, Torment 15) bei Block, Schusslinie, Check; torseitig am Mann in der Schusslinie; Angriff je Feldgröße (`dJe`, `dSchwelle2`/`dPass2`); ohne Torwart `xgvLeer` 2,5 | ja: ein Drittel der Tore, zwei Drittel der Schüsse, doppelter xGV; Körper-Attribute entscheiden mit | Block |

Primär-/Nebenweg der Rollentabelle liest der Motor nur bei der Defensiven (KÖRPER); bei den anderen ist er Beschriftung. Die
Spielwertung ist für alle Rollen dieselbe Formel: Abwehr und erwartete Vorlagen zählen für jeden gleich.

## Gestrichen (Fassung 06.12.)

- Scorer: „Steht vorn und schießt früh“, „Tore und Nahschüsse zählen für ihn voll“, „Keine Abwehrarbeit“: Wirkung im Ergebnis
  vernachlässigbar; „zählen für ihn voll“ und „keine Abwehrarbeit“ stimmen nicht (Wertung ist für alle gleich).
- Playmaker: „Sucht den Pass und legt Tore auf“, „Erwartete Vorlagen zählen auch ohne Treffer“, „Schießt seltener“: vernachlässigbar
  bzw. gilt für jeden Spieler.
- Torwart: „Hält den Kasten“, „Spielt nicht im Feld“: Floskel, nicht rollenabhängig.
- Defensive: „Blocks, Checks und verhinderte Tore zählen, auch wenn der Schuss fällt“: gilt für jeden.
- Zusatzzeile 2 je Seite „haben beide denselben Fokus, spielt der mit der höheren Abwehr-Güte defensiv“: in der Einsatzliste sind
  die zwei Plätze immer Scorer und Defensive, der Fall tritt nicht ein.
- „Schießt nur frei“ bei 2, 3 und 4 je Seite: gilt dort nicht (`dJe` bzw. `dSchwelle2`: sie schießt dort mit).

## Was bleibt (nur auf dem Platz der Defensiven, nur unter „rollen“)

- **Abwehrstärke** bei Block, Schusslinie und Check: 50 % Abwehr, 50 % Körper; darunter Health 50 %, Power 35 %, Torment 15 % mit
  dem Wert des eingesetzten Spielers (Zeilen wie „Was hier zählt“).
- **+** Deckt torseitig am Mann und steht in der Schusslinie: blockt öfter und verhindert mehr Tore (immer).
- **−** Bleibt im Angriff hinten und schießt nur frei, sonst spielt er ab: wenige eigene Tore (nur 5 und 6 je Seite).
- **+** Bei 3 bzw. 4 je Seite rückt er im Angriff auf und schießt mit wie ein Stürmer (nur dort).
- **+** Kein Torwart: Er ist letzter Mann, verhinderte Tore zählen 2,5-fach; **+** folgt dem Angriff hinter der Scheibe und schießt
  mit (nur 2 je Seite).

## Wann der Block erscheint (gezeigt = gebucht)

- Nur bei Hockey, nur wenn `hockeyFormatFuer(gameState, matchdayId) === "rollen"` (dieselbe Funktion, die den Kader-Umschlag füllt),
  nur auf dem Slot `defensivewall`. Unter „neu“ (laufende Saison ohne Stempel) und „alt“ (Rückweg) und bei jeder anderen Disziplin:
  kein Block, keine Leerzeile.
- Die Feldgröße ist die Platzzahl der Disziplin an diesem Spieltag (dieselbe, aus der `resolveSlotRoleShortId` die Rolle liest).
- `HOCKEY_ROLLEN_TAFEL` spiegelt `FELDSPIEL_ROLLEN.hockey`, `HOCKEY_DEFENSIVE_MOTOR` die Werte der Defensiven aus
  `HK_ROLLEN_KONSTANTE`; `tests/hockey-rollen-anzeige.test.ts` liest beide aus dem Node-Motor (`feldspielRollen()`,
  `hockeyRollenKonstante()`) und vergleicht Eintrag für Eintrag. Wertung unberührt (reine Anzeige), Fingerabdruck gleich Soll.

## Nicht Teil dieses Baus

- „Beste Rolle für diesen Spieler“, das Basketball-Gegenstück (Konzept `basketball-konzept-28-11.md`, Help Defense).
- Die Rollenkarte darüber („Defensive Wall: Schliesst Raeume über Health und Spirit“) bleibt, weil sie stimmt: Sie beschreibt den
  Slot-Aufschlag, den der Motor in jedem Format bucht (`slotAufschlag`, `arena-engine/20-03`, Profil der Defensive Wall mit Health
  20,8 und Spirit 16 vorn, gleicher Text in `SLOTS_JE_DISC.hockey` und `matchday-slot-roles.ts`). KÖRPER (Health, Power, Torment)
  ist ein zweiter, nur unter „rollen“ gebuchter Weg und steht deshalb nur im Block „Bringt / kostet“. Würde die Rollenkarte
  Health, Power und Torment nennen, wäre sie unter „neu“ und „alt“ falsch und widerspräche dem Slot-Aufschlag.

## Bilder

`docs/design/hockey-rollen-06-12/`: Kopie des Live-Spielstands (`live-save` 07.12. 11:20, Save `…nzr0z9`, Saison 2 Spieltag 2,
aktives Team D-P Death Peaches). Auf der Kopie Hockey auf den aktuellen Spieltag gelegt (Tausch mit Gewichtheben) und die
KI-Aufstellung geschrieben; Stempel einmal „rollen“, einmal wie im echten Spielstand „neu“.

- `app-hockey-d-3jeseite-1920.png`, `app-hockey-d-3jeseite-2560.png`: Regel „rollen“, 3 je Seite, Platz der Defensiven.
- `app-hockey-d-6jeseite-1920.png`: Regel „rollen“, 6 je Seite (Zeile „schießt nur frei“ statt „rückt auf“).
- `app-hockey-scorer-1920.png`: Regel „rollen“, Platz des Scorers: kein Block.
- `app-hockey-regel-neu-1920.png`: Regel „neu“ (wie im echten Spielstand), Platz der Defensiven: kein Block.
