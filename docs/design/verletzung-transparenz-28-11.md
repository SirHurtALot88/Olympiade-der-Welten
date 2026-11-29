# Verletzung in der Simulation sichtbar, Boni und Mali transparent (28./29.11.)

Chris: „verletzungen müssen sich ingame in der sim auch auswirken weil der spieler ja in der eignung 50% verliert und sichtbar sein
mit hinweis etc.“ Dazu: welche Boni und Mali (Form, Moral, Formkarte, Kapitän, Verletzung, Mutator) wirken wie stark auf einen
Spieler in dieser Disziplin.

Grundlage: `docs/design/verletzung-regel-18-11.md` (Regel 1–3, Lücken A–D).

## 1. Befund: wirkt die Verletzung im Motor?

**Ja, seit 18.11. (Lücke D/B).** Der Wurf fällt vor dem Motorlauf (`ermittleArenaVerletzungsstand`, derselbe deterministische Wurf wie
die Buchung). `buildArenaTeam` (Kader-Adapter) skaliert Eignung `d` und Attribute `a` eines heute Verletzten mit
`INJURY_PERFORMANCE_MULTIPLIER` = 0,5, nach Form und Moral. Ein aus einem Vorspieltag Gesperrter fehlt im Kader und in der
Aufstellung. Vorlauf (Chromium und Node), Arena-Eingabe-Hash und Bühne (`FoundationBattleArenaHost`) bekommen denselben Stand. In
arena-gebuchten Disziplinen ist die Buchung das Motorergebnis, also gezeigt = gebucht. Das ist im neuen Test noch einmal festgehalten:
Faktor der Buchung (`buildInjuryPerformanceMapForTeam`) = Faktor im Kader, und die Eignung im Kader ist exakt die der Aufschlüsselung.

**Eine Lücke gefunden: der Captain.** Seit #1763 legt der Aufstellungs-Adapter dem Captain `Faktor × Disziplin-Eignung` in den
Formkanal, gerechnet aus der **vollen** Eignung. Verletzte sich der Captain an diesem Spieltag, trat er im Motor mit halber Eignung
an, bekam aber den Zuschlag der vollen. Der Zuschlag ist auf „Beitrag ≈ ×1,5“ kalibriert; auf halbe Attribute obendrauf war das
deutlich mehr. Die Legacy-Wertung rechnet den Captain-Bonus auf den schon halbierten Beitrag.

## 2. Fix

### 2.1 Captain verletzt: Zuschlag aus der halben Eignung (Stempel-Regel)

- `kapitaenArenaZuschlagFuer` (`lib/foundation/battle-arena/arena-wert-rechnung.ts`) ist die eine Rechenstelle für den Zuschlag.
  Aufstellungs-Adapter, Vorstellungs-Tafel und Einsatzliste lesen sie.
- `buildArenaAufstellung(gameState, teamId, matchdayId, verletzungsstand?)` und `buildArenaAufstellungBeide(…, verletzungsstand?)`
  bekommen den Verletzungsstand. Gelesen wird nur `heuteVerletzt`, und nur für den Captain. Runner (Duell, Mini-DM, Bahn-Pod,
  Battlefield-Pod), Arena-Eingabe-Hash (alle vier) und Host reichen denselben Stand durch, den sie schon `buildArenaTeam` geben.
- **Das ändert die Buchung** (nur bei einem heute verletzten Captain). Deshalb hängt es am Saison-Stempel: `seasonState.kapitaenRegel`
  bekommt das Feld `verletzung: "halb"`. `kapitaenRegelFuerNeueSaison` setzt es für jede neue Saison mit Regel „an“, also für ein neues
  Spiel ab Saison 1 und für einen laufenden Spielstand ab dem nächsten Saisonwechsel. Ein Stempel „an“ ohne das Feld (vor dem 29.11.
  angelegt) behält für seine Saison den alten Zuschlag. Abfrage nur über `kapitaenVerletzungHalbiert(gameState)`. Rückweg wie bisher
  `OLY_KAPITAEN_ARENA=aus` bzw. `aus-sofort`. Es gibt keinen eigenen Schalter: das Feld ist eine Korrektur der Captain-Regel, kein
  eigenes System.
- Ohne Verletzungsstand oder ohne Verletzung ist die Aufstellung Zeichen für Zeichen die alte (Test).

### 2.2 Sichtbar: „verletzt · ×50 %“

| Ort | Was | Wann |
|---|---|---|
| Vorstellungs-Tafel (`ArenaVorraum`, Zelle) | rote Marke „verletzt · ×50 %“ mit dem vorhandenen Verletzungs-Symbol (`/sprites/icons/postfach/verletzung.png`), Symbol oben rechts an der Figur, Figur leicht entsättigt | alle Teams |
| Einsatzliste (Platzkarte) | rote Marke „verletzt · ×50 %“ auf der Oberkante (wie die Marke „eingespielt“), Tooltip mit der Regel | eigenes Team |
| Arena (Motor) | Marke über dem Kopf der Figur: rot umrandeter Kreis mit dem Verletzungs-Symbol, ohne Bild ein rotes Kreuz. In jeder Disziplin, die Figuren über `zeichneSprite` zeichnet (alle Chassis). | alle Teams |

**Wann sichtbar.** Der Wurf hängt an der Aufstellung (Erschöpfung nach dem Einsatz). Vor dem Sperren der Einsatzliste darf ihn keine
Anzeige verraten, sonst ließe sich der Spieler herausnehmen. `heuteVerletztSichtbar` (in `arena-wert-aufschluesselung.ts`): sichtbar,
sobald der Wurf gebucht ist (`injuryEvents`) oder die Einsatzliste des Teams gesperrt bzw. gewertet ist. Die Einsatzliste zeigt die
Marke ab dem gebuchten Wurf (D1-Teil-Commit bzw. Spieltag gewertet), vorher steht dort wie bisher das Verletzungsrisiko in Prozent.
Der Motor rechnet unabhängig davon immer mit dem vollen Stand.

**Arena-Marke ist reine Anzeige.** `zeichneSprite` ist jetzt eine Hülle: sie ruft den bisherigen Körper (`zeichneSpriteKoerper`) und
zeichnet danach die Marke, wenn der Name in `__olyArenaKader.meta.verletzt` steht. Die Liste setzt der Host aus
`sichtbarVerletzteNamen`. Kein Spielerobjekt bekommt ein Feld, `meta` gehört nicht zur Signatur der Nutzlast. Ohne Liste (Messläufe,
Mockup) wird nichts gezeichnet. Keine neue Animation, kein neues Asset.

HUD-Spielerkarten (#1779) sind noch nicht auf main. Sobald sie kommen, gehört dieselbe Marke an die Karte (Quelle: `meta.verletzt`).

### 2.3 Aufschlüsselung je Spieler und Disziplin

`rechneArenaWert` (`lib/foundation/battle-arena/arena-wert-rechnung.ts`) rechnet in der Reihenfolge des Motors und zeigt in der
gewünschten Reihenfolge:

**Basis-Eignung → Form → Moral → Formkarte → Captain → Verletzung → Mutator → Arena-Wert**

- **Basis**: `player.disciplineRatings[disziplin]`, dieselbe Zahl, mit der der Kader-Adapter `d` füttert.
- **Form, Moral**: ein gemeinsamer Multiplikator (`buildFormMoralMultipliers`, nur mit `isFormMoralEnabled()`), skaliert wie
  `scaleArenaPlayerByMultiplier` (Deckel 0..100, zwei Nachkommastellen). Die Anzeige teilt seinen Beitrag nach `formPct : moralePct`.
- **Verletzung**: ×0,5 auf den Wert nach Form und Moral (wie der Kader-Adapter).
- **Formkarte, Captain**: der Formkanal des Aufstellungs-Adapters (Kartenwert je Spieler aus `calculateFormModifierForSide` +
  `kapitaenArenaZuschlagFuer`).
- **Mutator**: Treffer gegen den Spieltagswurf × 3,5 (`arenaMutatorTreffer`, Spiegel von `mutatorTreffer()` im Motor).
- **Arena-Wert** = Eignung im Kader + Formkanal + Mutator: der **Eingang** in die Simulation in Eignungspunkten, nicht ihr Ergebnis.
  Den Slot-Aufschlag der Rolle rechnet der Motor dazu, die Tafel nennt ihn unter der Tabelle.

Die Summe der Zeilen ist der Arena-Wert (Test, für jeden Spieler der Seite). Der Arena-Wert ist Kader-Eignung + `place.form` +
Mutator der echten Adapter (Test).

- **Vorstellungs-Tafel**: Knopf „Arena 12,9“ unter der Eignung, Klick öffnet die Tabelle über der Zelle (nur eigenes Team, Gegner
  bleiben ohne Tagesmodifikatoren wie bisher). Daten aus `baueArenaWertJeSpieler`, also gespeicherter Entwurf + Adapter.
- **Einsatzliste**: Marke „A 12,9“ in der Zahlenzeile jeder Platzkarte, Tooltip mit der Kurzform, Klick öffnet den Reiter
  „Form & Moral“ mit der Tabelle „Arena-Wert · Disziplin“ über dem Warum-Block. Gerechnet mit der aktuellen Auswahl (auch ungespeichert:
  Karte aus `kartenWirkungJeSeite`, Captain aus der Auswahl, Form/Moral nach `context.formMoralRegeln`).
- Die Captain-Marke „C +x“ in Einsatzliste und Tafel kommt jetzt aus derselben Rechnung (Schritt „Captain“), bei einem verletzten
  Captain also die halbe Zahl.

## 3. Fingerabdruck

`node scripts/pruefe-wertung-fingerabdruck.mjs --node` vorher (origin/main 9f5d49775) und nachher: **GESAMT e829a3e4995b (93 Einträge),
alle Schutzsummen gleich** (CLIMBING-STANDARD 164b3d846334, BATTLEFIELD-ORTE3 6413fbdc4641, BATTLEFIELD-D5 67f50700444b,
HOCKEY-TORWART-ALT cdc62aeea8e4, BASKETBALL-PUSTE-ALT 77aa7158ff0d, BREAKING-GAUNTLET 031655024229, EIN-MASS-ALT 452d4b4e64e0,
WERTUNGSMODUS-ANDERS ad9614a0d5fd, WERTUNGSMODUS-HEUTE 0d7c32589c92, TDM-GEFECHT 4f5a6af94a46). Die vollständigen Ausgaben sind
zeilengleich. Erwartet: die Messläufe haben keine Saison-Verletzung und keinen Captain, die Motoränderung ist reine Anzeige.

## 4. Sichtprüfung (1920×1080)

Bilder unter `docs/design/verletzung-transparenz-28-11/`. Grundlage ist eine Wegwerf-Kopie eines lokalen Spielstands (Saison 2,
Spieltag 10, Climbing in D1): ein D1-Spieler des eigenen Teams (Jorund) ist Captain und hat einen gebuchten Wurf „verletzt“, die
Einsatzlisten sind gesperrt, Kapitän-Regel „an“ mit „halb“. Ein zweiter Spieler (Lulu) ist im Spielstand selbst verletzt.

| Bild | Quelle | Befund |
|---|---|---|
| `einsatzliste-1920.png` | echte App (Dev-Server) | Marken „verletzt · ×50 %“ an Jorund und Lulu, „A 12,9“ / „A 1,9“ rot. Fund: Marke saß auf der Oberkante, „C +2“ lief aus dem 19-px-Kreis. |
| `einsatzliste-aufschluesselung-1920.png` | echte App | Reiter „Form & Moral“: Basis 25,2 · Form +0,4 · Moral +0,1 · Formkarte −2,0 · Captain +2,0 (halbe Eignung) · Verletzung −12,8 · Mutator ±0,0 = 12,9. |
| `einsatzliste-platzkarte-css-probe.png` | Nachbau der Platzkarte mit dem echten `einsatzliste-modern.css` | Korrektur: Captain als Pille „C +2,0“ (vorher Text aus dem Kreis), Marke auf der Oberkante rechts wie „eingespielt“ links. Ein Versuch innerhalb der Kopfzeile verdeckte den Rollennamen und wurde verworfen. |
| `vorstellung-1920.png` | echte Komponente `ArenaVorstellung` (esbuild-Bündel) mit der Tafel aus `baueVorstellungsTafel` | Marke an Jorund und Lulu, Symbol an der Figur, „Arena 12,9“ unter der Eignung, „C +2“ halbiert. Kein Seitenscroll. |
| `vorstellung-aufschluesselung-1920.png` | dito | Fund: die Tabelle wurde von `overflow:hidden` der Zelle abgeschnitten. Korrektur: offene Zelle und Zeile `overflow:visible` + `z-index` (`.pop-an`). Danach ganz sichtbar über der Nachbarzeile. |
| `arena-marke-tdm-1920.png`, `arena-marke-tdm-zoom.png` | Motor-Seite `battle-mode.html` mit dem echten Umschlag (Kader, Aufstellung aus den Adaptern) | Marke über dem Kopf. Fund: erst zu hoch (y−62), korrigiert auf y−52 dicht über dem Kopf. Für TDM sind zwei Namen zusätzlich in `meta.verletzt` gesetzt, weil Jorund nur in Climbing aufgestellt ist (Probe der Zeichnung, keine Spielstand-Aussage). |
| `arena-climbing-1920.png` | Motor-Seite, echter Umschlag | Climbing-Canyon: die Regie-Kamera folgt der Spitze, Jorund ist im Bild hinten. Die Figuren laufen über denselben `zeichneSprite`-Weg. |

**Warum nicht alles aus der echten App.** Der Dev-Server lief einmal (Einsatzliste). Beim Wechsel in die Arena-Ansicht wurde er
wegen Speichermangel beendet, und der gewählte Spieltag war schon gewertet (die Ansicht zeigt dann keine Vorstellung). Nach der
Vorgabe „Dev-Server nur einmal“ sind Tafel und Arena deshalb aus der echten Komponente bzw. der Motor-Seite mit echten
Adapter-Daten aufgenommen. Die beiden Korrekturen an der Einsatzliste (Pille, Markenposition) sind reines CSS und mit dem echten
Stylesheet geprüft. Offen: eine Aufnahme der Arena-Vorstellung im laufenden Spieltag aus der App, sobald ein Spielstand mit offenem
Battle-Spieltag lokal vorliegt.

## 5. Tests

`tests/verletzung-transparenz-28-11.test.ts` (echter Spielstand, Verletzung im echten Wurf erzwungen wie in
`verletzung-regel-18-11.test.ts`, Form und Moral gesetzt):

- Derselbe Wurf wie die Buchung: der Faktor der Buchung (0,5) ist der Faktor im Kader, angewandt auf den Wert nach Form und Moral.
- Kader-Adapter: Eignung des Verletzten im Motor = `eignungImKader` der Aufschlüsselung, für jeden Spieler der Seite.
- Summe der Zeilen = Arena-Wert = Kader-Eignung + `place.form` + Mutator × 3,5.
- Ohne Verletzungsstand ist die Aufstellung unverändert.
- Sichtbarkeit: vor dem Sperren weder Marke noch Verletzungszeile, danach beides; die Tafel zeigt exakt `baueArenaWertJeSpieler`.
- Captain: neuer Stempel trägt „halb“; mit „halb“ Zuschlag aus 43 statt 86; Stempel ohne Feld behält den vollen Zuschlag.

Mitgelaufen und grün: `verletzung-regel-18-11`, `kapitaen-arena-aufstellung`, `verletzte-sperre-alle-wege`,
`arena-vorstellung-tafel`, `formkarten-*`, `breaking-waffen-aufstellung`, `battlefield-rollen-je-kadergroesse`,
`battle-mutator-organisch`, `arena-eingabe-stabil`, `arena-eingabe-instabil`, `arena-fluss-training-buchungsweg`, `pp-tagesanker`.

`tsc`: keine Fehler in `lib/` und `app/`. Auf main bricht `tsc --noEmit` schon an einem Syntaxfehler in
`scripts/screenshot-training-kompakt.ts` (Zeile 106, Anführungszeichen) ab; geprüft mit einer temporären Konfiguration ohne diese Datei.
Die übrigen Meldungen dort liegen in bestehenden Tests und Skripten.
