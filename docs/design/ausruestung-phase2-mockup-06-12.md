# Ausrüstung Phase 2: Ausrüsten mit echter Wirkung. Mockup und Erklärung (06.12.)

Mockup: `public/mockups/ausruestung-phase2-modern-06-12.html` (im Browser unter `/mockups/ausruestung-phase2-modern-06-12.html`).
Grundlage: deine Entscheidung vom 02.12. (Phase 2 direkt nach dem Ruhm-Umbau), der Bauplan `docs/design/ausruestung-pilot-bauplan-22-11.md` und das Konzept `docs/design/zwischen-den-spieltagen-22-11.md` (§14, §26, §31, §55, §64, §66).
Es ist nichts am Spiel geändert. Gebaut wird erst nach deinem „bau das“.

## Was du siehst

Drei Ansichten, oben über die Reiter oder die Mockup-Leiste zu erreichen. Alle drei rechnen mit derselben Funktion, darum stehen überall dieselben Zahlen.

### 1. Reiter „Ausrüsten“ (die Ausrüstungsseite)

| Bereich | Was er zeigt |
|---|---|
| **Kader** (links) | Alle elf Spieler mit ihren Plätzen (eckig: Ausrüstung, rund: Verbrauch, später) und dem, was die Ausrüstung am nächsten Spieltag bringt: eine Spalte je Disziplin. Blass heißt: dort nicht aufgestellt. Sortierbar. |
| **Spieler** (Mitte oben) | Bild in der Mitte, links und rechts die zwei Plätze. Jeder Platz zeigt das Teil, seine Attribut-Punkte und was es in den zwei Disziplinen des Spieltags bringt. |
| **Vergleich** (Mitte, Leiste) | Teil im Lager anklicken: der Platz zeigt es als Vorschau, die Leiste sagt, ob es angelegt, getauscht oder umgehängt wird, und was sich ändert. Knöpfe: Anlegen, Tauschen, Umhängen, Ablegen, Zerlegen. |
| **Attribute** (Mitte unten links) | Alle zwölf Attribute des Spielers mit dem Aufschlag aus der Ausrüstung und dem Gewicht der gewählten Disziplin. |
| **Eignung je Disziplin** (Mitte unten rechts) | Eignung, Ausrüstung, bei Vorschau die neue Zahl mit Unterschied, und der Wert. Oben die zwei Disziplinen des Spieltags, darunter die fünf, in denen die Ausrüstung am meisten bringt. |
| **Lager** (rechts) | Teile nach Nutzen für den gewählten Spieler sortiert. „Alle Teile“ zeigt auch Getragenes mit Träger. Oben „Automatisch ausrüsten“ und „Rückgängig“. Unten der Teile-Zähler. |

Bedienung: Spieler anklicken, Teil anklicken, Platz anklicken. Ein getragenes Teil anklicken wählt es zum Ablegen. Trägt ein anderer das Teil, wird es umgehängt. Ein zweites Teil derselben Familie lässt sich nicht anlegen, die Leiste nennt den Grund.

### 2. „In der Einsatzliste“ (Kurzansicht)

Die Einsatzliste bekommt zwei Spalten: **Ausrüstung** (die Teile als kleine Symbole) und **bringt** (der Aufschlag in genau dieser Disziplin). Die Summenzeile zeigt den Aufschlag des Teams getrennt; Kaderstärke und Ränge bleiben ohne Ausrüstung.
Rechts steht für den angeklickten Spieler die Rechnung je Affix (zum Beispiel „+5 Power × 28 % = +1,40“). Affixe, die hier nicht zählen, sind blass und sagen warum. Darunter steht, welche Teile aus dem Lager diesem Spieler hier noch helfen würden.
Darunter „Dieselbe Zahl an drei Stellen“: Ausrüstungsseite, Einsatzliste und Arena (Vorraum und Auflösung) zeigen denselben Wert.

### 3. „Wirkung und Regeln“

Die Zahlen des Vorschlags, der Vergleich mit Form und Formkarte, die Grenzen, die Kette „eine Zahl, drei Stellen“, KI und Mehrspieler (mit umschaltbarer Delegation), wofür Teile dienen, und die offenen Fragen.

## Was echt ist und was Beispiel

- **Echt** (Abbild `live-save` vom 06.12., dein Spielstand, Death Peaches, Saison 2): die elf Spieler mit Klasse, Rasse, Attributen und Eignung in allen zwanzig Disziplinen, Spieltag 2 mit Gewichtheben (5) und Schach (3), Form 0 bei allen, die Matrixgewichte, der Katalog (Familien, Stufen, Affix-Werte, Zerlegen, Lager 16).
- **Beispiel:** der Besitz. Dein Lager ist heute leer (18 Ruhm, ein Holz-Gutschein). Die elf Teile im Mockup sind erfunden; neun davon liegen mit genau diesem Namen und diesen Affixen bei anderen Teams deiner Liga, die zwei epischen sind nach dem Katalog gebildet. Die Aufstellung ist jeweils die beste nach Eignung.
- **Gerechnet:** jede Wirkungszahl, im Mockup nach der Formel des Bauplans.

## Zahlenvorschlag

**Die Formel bleibt die des Bauplans:** Eignungs-Aufschlag = Summe über alle Affixe (Attribut-Punkte × Matrixgewicht der Disziplin ÷ 100), eine Rundung auf eine Nachkommastelle am Ende. Die Matrix wird nur gelesen.

**Die Werte je Teil bleiben, wie sie heute im Katalog stehen.** In der Liga liegen schon Teile mit diesen Werten in den Lagern; neue Werte würden sie entwerten oder eine Umrechnung verlangen.

| Stufe | Affixe | Punkte je Affix | Eignung, wenn das Teil zur Disziplin passt | Mittel über alle 20 Disziplinen | Ziel Siegquote (Bauplan) |
|---|---:|---:|---:|---:|---:|
| Standard | 1 | 2 bis 3 | +0,4 bis +0,8 | +0,2 | 50,5 bis 52 % |
| Selten | 2 | 3 bis 5 | +1,0 bis +2,0 | +0,7 | 52 bis 54 % |
| Episch | 3 | 4 bis 6 | +2,0 bis +3,5 | +1,2 | 54 bis 57 % |
| Legendär | 4 | 5 bis 8 | +3,0 bis +6,0 | +2,2 | 57 bis 62 % |

Herleitung: „passt“ heißt, die Affixe treffen die schwersten Attribute der Disziplin (Gewichte 12 bis 28 %). Das Mittel ist Punktsumme × 8,3 % (ein Zwölftel). Beides ist gerechnet, nicht am Motor gemessen. Legendäre fallen nach heutiger Regel erst mit den Effekten (Phase 4).

**Einordnung gegen die anderen On-top-Effekte** (Spieler mit Eignung 50):

| Effekt | Größe |
|---|---|
| Form und Moral | bis ±1,4 (±2,7 % der Eignung) |
| Formkarte | Kartenwert 2 bis 8, Spitze 12 |
| Ausrüstung, üblich (ein bis zwei seltene Teile) | +1 bis +4 |
| Ausrüstung, höchstens (zwei passende epische) | etwa +7, Deckel +8 |

Kartenwert und Eignungspunkt sind nicht dieselbe Einheit; der Vergleich zeigt die Größenordnung, nicht mehr. Ob die Zielkorridore der Siegquote getroffen werden, misst der Bau mit Spiegelkadern.

**Grenzen je Spieler:**
- Zwei Plätze, höchstens ein Teil je Familie.
- Deckel **+8,0 Eignung je Spieler und Disziplin** (Vorschlag, Frage 2). Er entspricht der größten normalen Formkarte.
- Ein Abzug (zweischneidiges Affix) zählt voll mit.
- Aus dem Bauplan übernommen: der Captain verdoppelt Ausrüstung nicht; in der Verletzungs-Disziplin zählt sie zur Hälfte.

**Beispiel aus dem Mockup:** Amarie, Gewichtheben, Eignung 52,6. Handschuhe des Bären (+5 Power, +5 Dexterity) bringen 5 × 28 % + 5 × 6 % = +1,7. Dazu der Umhang des Pfaus (+6 Charisma, +5 Spirit, +4 Determination): 6 × 23 % + 4 × 12 % = +1,9. Zusammen +3,6, Wert 56,2. Im Schach bringt dasselbe Paar ihr +1,3.

## KI und Mehrspieler

- **KI-Teams** rüsten mit derselben Funktion aus wie der Knopf „Automatisch ausrüsten“: für die zwei Disziplinen des Spieltags jedes Teil an den aufgestellten Spieler, bei dem es am meisten bringt, mit freiem Platz und ohne Teil derselben Familie. Keine Suche über Kombinationen.
- **Delegation**, Bereich „Ausrüstung“ (gibt es schon für Truhen und Lager): Voll selbst, Halbautomatik (die KI füllt nur freie Plätze der Aufgestellten), Voll KI. Der Spieltag wartet nie.
- **Je Team getrennt:** Lager, Plätze, Delegation. Schreiben nur über den Besitzer des Teams, auf dem Server geprüft.
- **Fremde Teams:** Getragenes ist offen, das Lager bleibt verdeckt (Konzept §54).

## Teile und Zerlegen

Zerlegen bringt 1 / 2 / 4 / 8 Teile je Stufe. Heute werten Teile Truhen auf (8 und 16). Später dient derselbe Zähler der Schmiede (Affix neu würfeln, Stufe heben); das Mockup deutet sie nur an, sie bekommt ein eigenes.

## Offene Fragen an dich

1. **Zwei freie Plätze oder sechs Körperplätze?** Die Skizze vom 05.12. zeigte sechs (Kopf, Körper, Hände, Füße, Umhang, Hals), deine Entscheidung vom 22.11. waren zwei freie Plätze plus einer für Verbrauch, höchstens ein Teil je Familie. *Empfehlung:* zwei freie Plätze. Sechs wären bis zu 84 Teile im Kader und machten den Stapel je Spieler zu groß.
2. **Deckel bei +8 Eignung je Spieler und Disziplin?** Am 22.11. hieß es „kein Deckel aus der Matrix, Ausreißer gewollt“. *Empfehlung:* Deckel +8. Mit Standard und Selten greift er praktisch nie, er schützt nur vor zwei perfekt passenden epischen oder legendären Teilen. Alternative: kein Deckel, dafür der Umlauf-Wächter aus dem Konzept.
3. **Stärke: Katalogwerte lassen und einen Regler in die Regel legen?** *Empfehlung:* ja, Start 1,0. Liegt die gemessene Siegquote neben dem Korridor, wird der Regler geändert, nicht die Teile in den Lagern.
4. **Verschleiß und Reparatur gleich mitbauen?** Der Bauplan sieht 5 % je Einsatz und Reparatur gegen Geld vor, repariert wird in der Schmiede. *Empfehlung:* erst mit der Schmiede. Ohne sie gingen Teile nur kaputt, und Phase 2 soll zuerst zeigen, dass Ausrüsten benutzt wird.
5. **Bindung an den Spieler bei Verkauf oder Vertragsende?** *Empfehlung:* keine. Das Teil gehört dem Verein und geht zurück ins Lager; ist es voll, wird es zerlegt, mit Nachricht im Postfach (Bauplan C14).
6. **Ein Teil, ein Träger je Spieltag?** Sonst ließe sich ein Teil zwischen erster und zweiter Disziplin umhängen. *Empfehlung:* ja, gesperrt ab Abgabe der Einsatzliste.
7. **Ab wann im laufenden Spiel?** *Empfehlung:* ab dem nächsten Spieltag nach dem Einspielen, für alle 32 Teams zugleich. Die Regel kann je Spieltag wechseln; gebuchte Spieltage bleiben ohne Wirkung. Alternative: erst ab dem Saisonwechsel.
8. **Reiter „Lager“ in „Ausrüsten“ aufgehen lassen?** *Empfehlung:* ja. Es bleiben Ruhm & Truhen, Ausrüsten, Familien.

## Wie es auf den Bauplan passt

| Bauplan | Mockup |
|---|---|
| Eine Wahrheit `ausruestungWirkung(gameState, teamId, playerId, disciplineId, matchdayId) → { attributDelta, eignungDelta, zerlegung }` | Die Funktion `wirkung()` im Mockup hat genau diese Ausgabe; alle Ansichten lesen nur sie. `zerlegung` ist die Rechnung je Affix in der Einsatzliste. |
| Stempel `seasonState.ausruestungRegel`, `wirkung: "keine" \| "attribute"` | Phase 2 setzt `"attribute"` über die Wechselliste. Neu wären Deckel und Regler als Felder des Eintrags (Fragen 2 und 3). Rückweg `OLY_AUSRUESTUNG=besitz`, Notbremse `aus-sofort`. |
| Wirkung im Arena-Kader-Adapter ohne Motoränderung | Der Adapter legt `attributDelta` auf `a` und `eignungDelta` auf `d`, nach Form und Moral. Steht `a` über 100, bleibt es bei 100 und der Rest geht über `eignungDelta` (C3). |
| Effekte reisen im Aufstellungseintrag wie `waffen` | Die Belegung je Spieler wird bei Abgabe der Einsatzliste in den Eintrag geschrieben; die Einsatzzeile ist die Quelle für gebuchte Spieltage (C4, Frage 6). |
| Flach nach dem Captain, Verletzung halbiert (C2) | In „Grenzen“ genannt. |
| Kaderstärke und Ränge ohne Ausrüstung, Bonus getrennt gezeigt (C12) | Eigene Spalte und eigene Summenzeile in der Einsatzliste. |
| Auto-Ausrüsten gierig, dieselbe Funktion für KI und Delegation | Knopf im Lager und in der Einsatzliste, mit Rückgängig. |
| 2+1 Plätze, höchstens eins je Familie | Zwei Plätze, der dritte ist sichtbar und gesperrt. |
| Verschleiß, Reparatur, Verbrauchsteile | Im Mockup nicht gebaut, Frage 4. |
| Besitz in `gameState.ausruestung` | Neu je Team: Belegung `{ [playerId]: [teilId \| null, teilId \| null] }`. Der Typ `Teil` bleibt unverändert. |

**Abnahme beim Bau:** GESAMT des Fingerabdrucks bleibt mit `wirkung: "keine"` gleich, die Summe `AUSRUESTUNG-ATTR` steht außerhalb. rho und Pp werden weiter ohne Ausrüstung gemessen. Dazu die Siegquote je Stufe mit Spiegelkadern und ein Test, der TypeScript und Motorformel über alle zwanzig Disziplinen vergleicht.

## Bilder

Unter `docs/design/ausruestung-phase2-mockup-06-12/`, je bei 1920×1080 und 2560×1440: `ausruesten`, `ausruesten-vorschau` (Umhang des Pfaus für Amarie gewählt), `einsatz`, `regeln`.
