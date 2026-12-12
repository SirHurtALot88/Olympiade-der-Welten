# Bereichs-Steckbriefe

Chris, 12.12.: Nicht jeder kleine Agent soll alles lesen müssen. Sobald aber etwas für ihn relevant ist, muss er genau wissen, was zu tun ist.

Ein Steckbrief ist eine Seite (höchstens ca. 60 Zeilen) je Bereich. Er sagt, was für diesen Bereich gilt: Ziel, Bibel-Leitplanken, Chris-Entscheidungen, Stand, offene Aufgaben, Dateien, Verbote. Wer einen Auftrag in einem Bereich bekommt, liest `CLAUDE.md`, `docs/regeln/agent-grundregeln.md` und den Steckbrief, nicht die ganze Bibel. Die Bibel (`docs/design/spiel-bibel.md`) ist nur bei Konzept-, Design- und Disziplin-Aufträgen Pflicht.

## Index

| Steckbrief | Bereich |
|---|---|
| `kern-kampf-kontakt.md` | gemeinsamer Kern: Rollen, Verhalten, Körperkontakt, Trefferfeedback, Pilot TDM |
| `arena-buehne-kamera-hud.md` | 2,5D für alle 20, Kamera, HUD, F1-Übertragung, Ton |
| `kommentar-stimmen.md` | Kabine Gorrak + Vex, Halle Silas + Werbesprecher, Texte, Stimmen |
| `dreck-schiri-strafen-doping.md` | Schiedsrichter, Liga-Strafen, Doping, Bestechung, Revanche, Verletzungen |
| `zwischen-den-spieltagen.md` | Inbox, Spielerakte, Liga-News, Zeitung, Gebäude, Saisonende |
| `ki-gm.md` | KI nach gleichen Regeln, Nebel, Schwierigkeitsgrade, Liga-News |
| `wirtschaft-sponsoren.md` | Finanzen, Verträge, Vorstand, Sponsoren, Transfers |
| `kader-training-entwicklung.md` | Kader, Wertung der Spieler, Training, Entwicklung, Kapitän |
| `mehrspieler.md` | bis zu drei Menschen gleichzeitig, Delegation, Duelle, Rechenreihenfolge |
| `assets-pixellab.md` | Figuren, Animationen, Kulissen, Requisiten, Bestellregeln |
| `disziplinen-uebersicht.md` | die 20 Disziplinen mit Varianten-Stand und Team/Solo |

## Aufbau (fest)

Ziel, Bibel-Leitplanken (mit Abschnittsverweis), Chris-Entscheidungen (mit Datum), Stand, Offene Aufgaben, Wichtige Dateien und Regeln, Was ein Agent hier NIE tun darf. Was offen ist, steht als „offen“ da; nichts wird erfunden.

## Pflegeregel

- **Der PM hält die Steckbriefe aktuell.** Eine neue Chris-Entscheidung kommt in den Steckbrief UND in die Bibel (`docs/design/spiel-bibel.md`) bzw. das Interview (`docs/design/spiel-bibel-interview.md`, wörtlich, mit Datum). Im Zweifel gilt das Interview.
- Neuer Stand ersetzt alten; Verlauf gehört nicht hierher. Höchstens ca. 60 Zeilen.
- Agenten ändern keinen Steckbrief eigenmächtig. Sie melden dem PM, was fehlt oder veraltet ist.
- Aufträge baut `node scripts/agent-auftrag.mjs <bereich> "<aufgabe>"` (Grundregeln + Steckbrief + Aufgabe). Neuer Bereich: Steckbrief hier anlegen und im Index eintragen; das Skript findet ihn von selbst (Test `tests/agent-auftrag.test.ts` prüft Index, Gliederung und höchstens 60 Zeilen).
