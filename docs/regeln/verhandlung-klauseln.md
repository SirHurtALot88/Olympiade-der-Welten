# Klauseln und Prämien wie im FM (Scheiben S7 und S8, Stempel `verhandlungKlauseln`, 21.12.)

Lesen: bei jeder Änderung an Weiterverkaufsanteil, Einsatz-Bonus, Ausstiegsklausel, Einsatzprämie, am Angebotskasten (Klauseln-Regler), am Spielergespräch (Forderung) und an den Klausel-Buchungen. Baut auf `verhandlung-geduld.md`, `verhandlung-spielraum.md` und `verhandlung-spieler.md` auf (setzt `verhandlungSpielraum` voraus).

**Chris, 21.12. (gekürzt):** Regler statt Zahlen tippen (Ablöse und Boni in 0,5er-Schritten, Weiterverkauf in 5-%-Schritten). Startbedingungen je Spieler (Ausstiegsklausel, Prämie „erste 10 Spiele“) und je Klub (Raten zum Planen, Cash sofort). Ausstiegsklauseln fordern nur Spieler aus stärkerem Umfeld. Handgeld nur bei ablösefreien Wechseln (schon in S3: `handgeldNurFrei`). PM-Entscheid: Weiterverkaufsanteil nur vom Gewinn. **Alle Zahlen sind Vorschläge, ungemessen** (Mess-Regel: nur nach Chris' Ja).

## S7: Klauseln im Klub-Angebot (`lib/market/klauseln.ts`, `klauseln-wert.ts`)

Im Angebotskasten (`AngebotMachen.tsx`, Block `spr-angebot-klauseln`) drei Regler, nur mit Stempel:

- **Weiterverkaufsanteil** 0 bis 30 % in 5-%-Schritten, **nur vom Gewinn** (Verkaufspreis des Käufers minus Kaufpreis, nie negativ). Gilt 5 Saisons, einmalig beim ersten späteren Verkauf des Spielers durch den Käufer (`transferHistory`, Art `sell`, `fromTeamId` = Käufer, nach dem Wechsel).
- **Einsatz-Bonus**: nach X Einsätzen (5er-Schritte bis 30) zahlt der Käufer einen Betrag (0,5er-Schritte, höchstens 30 % des Marktwerts, mindestens 2 C möglich). Gilt 2 Saisons; zählt die Einsätze seit dem Wechsel (`buildPlayerSeasonPerformance.appearances`); verfällt, wenn der Spieler den Käufer-Kader verlässt.

**Wert für den Verkäufer** (`klauselnWertFuer`): Weiterverkauf = Anteil × max(0, Marktwert-Prognose in 2 Saisons − Kaufpreis) × 0,6; die Prognose (`marktwertPrognoseFuer`) steigt bei Jungen mit Potenzial, fällt bei Alten. Bonus = Betrag × Wahrscheinlichkeit (0,2 bis 0,9 nach Rang im Käuferkader, erwartete Einsätze je Meilenstein) × Zeitwert 0,95. Der Verkäufer senkt den verlangten Richtpreis um den Klauselwert, **höchstens 25 %** (`richtpreisMitKlauseln`); er nimmt also ein niedrigeres Bargeldgebot an. Der Nutzer sieht dazu nur WORTE (kaum, etwas, spürbar, viel; `klauselWorte` aus `wunsch`), nie Zahlen (Nebel).

**Buchung** (`lib/finance/klauseln-buchung.ts`, Hook `bucheKlauselnImAbschluss` im Spieltagsabschluss neben `bucheFaelligeAbloeseRaten`): Verträge in `seasonState.klauselVertraege` (Art `weiterverkauf`, `einsatz_bonus`, `einsatz_praemie`), idempotent über `gebucht` und `erledigt`. Kontobuch/Kontoauszug: neue Arten `weiterverkauf_anteil`, `einsatz_bonus`, `einsatz_praemie` (Transfer-Chronik gruppiert sie; `kontobuch-uns`: Umlauf, die Spieler-Prämie ist eine Senke). Die Kasse darf durch eine Klausel unter 0 gehen (kein Geisterstopp im Abschluss).

**Seit 22.12.:** Bonus je Spieltag mit Einsatz und die Wahl der Schwelle stehen in `einsatz-boni.md` (Stempel `einsatzBoni`).

## S8: Forderungen des Spielers im Gespräch (`lib/market/spieler-klauseln.ts`)

Im Spielergespräch (S5) fordert ein Spieler **höchstens eine** zusätzliche Bedingung, deterministisch (Hash aus Spieler, Käufer, Saison; kein Würfel):

- **Ausstiegsklausel** nur, wenn die Herkunft stärker ist (`herkunftStaerker`: Verkäufer in `liga1`, Käufer in `liga2`; ohne Liga-Split: die besten sechs des Verkäufers ≥ 1,2 × die des Käufers). Chance 35 %, +50 % bei ehrgeizig, egomanisch, divenhaft, söldnerhaft. **Höhe** = Vielfaches von **max(Marktwert, gezahlter Ablöse)**, nie darunter (PM-Sichtung 21.12.: die Klausel muss über dem liegen, was für ihn gezahlt wurde): 1,3 bis 2,0 (`AUSSTIEG` in `klauseln.ts`, auf 0,5 C gerundet); **gilt über die ganze Vertragslaufzeit** (1 bis 5 Saisons, Chris 21.12.: ein größerer Verein soll ihn in den nächsten Jahren rauskaufen können; `ausstiegBisSaisonNr`, Beginn mit der Saison des Wechsels, im Fenster zum Saisonwechsel mit der nächsten). **Der Spieler hat einen Wunsch** (`ausstiegWunschFuer`: 1,3 + 0,1 für stärkeres Umfeld + bis 0,4 je nachdem, wie weit er über dem Schnitt der besten sechs des Käufers liegt + 0,1 bei ehrgeizig/geldgierig), und **der Käufer verhandelt die Höhe** mit einem Regler (0,1er-Schritte). Rabatt auf sein Gehalt: 3 % bei seinem Wunsch, je 0,1 darunter +0,5 %, je 0,1 darüber −1 %, zwischen 0 und 8 % (`ausstiegRabatt`; Chris, 25.12.: umgedreht für Draft und Kauf, eine niedrige Klausel nützt dem Spieler, eine hohe nur dem Klub; fertige Verträge bleiben).
- **Einsatzprämie**: je Einsatz in den ersten 10 Einsätzen 0,5 % seines Jahresgehalts (mindestens 0,05 C). Chance 25 %, +50 % bei Söldnern, Fleißigen, Motivierten, Besessenen.
- **Preis:** der Kasten zeigt Satz und Folge. Gewährt: sein Gehalt −3 % (Ausstiegsklausel: nach der Höhe, siehe oben). Abgelehnt: +4 bis +8 % (je Spieler gestreut). Der Faktor multipliziert den Rollen-Faktor (`rollenFaktor`, im Kauf auf 0,85 bis 1,2 geklemmt). Der Wechsel des Schalters beginnt die Runde sachlich neu (wie ein Rollenwechsel).
- **Wirkung nach dem Wechsel** (`fuehreEinsAus`, `mitGewaehrterForderung`): Ausstiegsklausel am neuen Kadereintrag (`RosterEntry.ausstiegsKlausel`: Betrag, bis Saison, Saison); Prämie als Klausel-Vertrag (Zahler = Käufer, kein Empfänger-Team). Nicht gewährt = nichts davon, nur der Aufschlag im Gehalt.
- **Auslösung der Ausstiegsklausel** (`legeAngebotAn`): bietet ein Klub mindestens den Klauselbetrag **sofort** (keine Raten) und gilt sie noch, ist das Angebot gleich `angenommen` (`ausstieg: true`), ohne Antwort des Verkäufers; danach redet der Spieler wie gewohnt mit (S5). Der Kasten zeigt die Klausel und den Knopf „Klausel ziehen“ (setzt Gesamtbetrag, keine Raten).

**Pronomen:** alle Gesprächstexte (S5 und S8) folgen `player.gender` (`pronomen()`, `rollenNameFuer` macht aus „Stammspieler“ bei Frauen „Stammspielerin“); die Rollen-Sätze in `KADERROLLEN` sind neutral formuliert. Auch die S3-Sätze zu Mitbietern, Wechselwunsch und Ehrgeiz (`angebot-interessen.ts`, `mitbieterSatz`, `wechselSaetze`) folgen dem Geschlecht.

## Stempel

`seasonState.verhandlungKlauseln`, **nur neue Spiele** (`ursprung: "neu"`), setzt `verhandlungSpielraum` voraus (`lib/resolve/verhandlung-klauseln.ts`). Rückweg `OLY_VERHANDLUNG_KLAUSELN=alt` (ab dem nächsten gewerteten Spieltag: keine Klausel-Regler, keine Forderung, Klauseln wirken nicht mehr), Notbremse `alt-sofort` (auch die Buchung im Abschluss hält an). Abfrage nur `verhandlungKlauselnAktivFuer` bzw. `verhandlungKlauselnAktiv` (`angebot-vorgang.ts`). Verdrahtet in `neues-spiel-regelstand.ts`, `save-repository.ts`, `legacy-matchday-result-apply-service.ts`, `scripts/pruefe-saisonwechsel-stempel.ts`, `deploy/hetzner/docker-compose.yml` und `.env.example`.

## Tests, Messung

`tests/verhandlung-klauseln.test.ts` (S7: Form, Wert, Preisnachlass, Buchung, Kontoauszug), `tests/verhandlung-klauseln-spieler.test.ts` (Forderung nach Herkunft und Traits, Faktor, Wirkung, Auslösung ohne Verhandlung, Rückweg), `tests/verhandlung-klauseln-gespraech.test.ts` (Gespräch mit Schalter, Einigung, Ausführung), `tests/verhandlung-klauseln-stempel.test.ts`. **Keine Messläufe.** Messen später: wie oft Klauseln und Forderungen vorkommen, Preisnachlass durch Klauseln beim Verkäufer, Anteil Ausstiegs-Wechsel.

## Nicht gebaut / Folgen (ehrlich)

- **KI als Käufer (S6)** zieht keine Ausstiegsklausel und bietet keine Klauseln; sie kauft weiter zu festen Standardbedingungen. Menschen können Klauseln der KI-Spieler ziehen.
- Die Klauseln des **Käufers** hängen am Kadereintrag: eine Verlängerung am Verhandlungstisch ersetzt sie durch die neue Vereinbarung (`vertrags-punkte.md`), ohne Tisch bleiben sie; mit einem neuen Kadereintrag sind sie weg.
- Weiterverkaufsanteil zahlt **einmalig** beim ersten Weiterverkauf; kein Anteil an Leihen oder Weiter-Weiterverkäufen.
- `sortiereAngebote` (Postfach eines Menschen als Verkäufer) ordnet nach Betrag und ignoriert den Klauselwert.
- Menschlicher Verkäufer bekommt bei einem Ausstiegs-Wechsel keine eigene Postfach-Meldung, nur den Eintrag im Verlauf des Wechsels.
- Spieler-Geduld über mehrere Spieltage und Scheitern innerhalb des Kaders (S9) bleiben offen; auch „Werbeklausel wählbar“.
- Klauselbeträge, Chancen und Prozente (`KLAUSELN`, `SPIELER_KLAUSELN`) sind ungemessen; Stellschrauben stehen nur in diesen beiden Modulen.
