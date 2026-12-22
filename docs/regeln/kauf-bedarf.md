# Kauf nach Bedarf: Spezialisten, Talente, Nachfolger

Stempel `seasonState.kaufBedarf`, nur neue Spiele, Rückweg `OLY_KAUF_BEDARF=alt`, Notbremse `alt-sofort`. Abfrage `kaufBedarfAktivFuer(gameState)` (`lib/resolve/kauf-bedarf.ts`). Die Käufe im Ausland brauchen dazu `auslandMarkt`.

## Chris' Vorgaben (22.12.)

- „also 16-17 wurden aus L1 und L2 von uns gekauft? bisschen wenig oder?“
- KI soll gezielt die Besten in POW, SPE, MEN, SOC holen, auch unsere KI-Klubs.
- „KI darf nur das sehen was ein Spieler auch sehen darf.“

## Was die Regel tut

**Auslandsklubs** (`lib/schatten/bedarf.ts`, `bedarf-runde.ts`): nach der Welle nach Marktwert (unverändert) geht jeder Klub seine Lücken durch, die reichsten zuerst. Keine feste Zahl an Angeboten: die Menge folgt aus Lücken, Geld, Gehalt und Kaderplatz.

| Bedarf | Wann | Gesucht |
|---|---|---|
| Nachfolge | Topklub (Aurelien, Solmara Liga 1), ein Spieler der besten sechs ist ab 32, kein Nachfolger im Kader; höchstens einer je Fenster | bis 27 Jahre, mindestens 90 % seines Marktwerts |
| Spezialist | Schnitt der drei Besten in POW, SPE, MEN oder SOC unter 90 % des Liga-Medians; höchstens die zwei größten Lücken je Fenster | der höchste Kernwert, der die eigene Stärke anhebt |
| Talent | weniger als zwei Spieler bis 23 | bis 23 Jahre, mindestens so viel wert wie der Schwächste; bei unseren Teams nie einer der besten sechs |

Die Zahlen (32, 27, 90 %, 90 %, 23) sind Startwerte (`BEDARF_REGELN`), keine Zahlen von Chris. Bei einem Bedarfskauf entfällt die Prüfung „zu schwach für diesen Klub“; Geld, Gehalt, Kappe und Kaderplatz gelten wie bei jedem Kauf. Der Spieler wechselt nur für mindestens 15 % mehr Gehalt (`auslandMarkt`).

Sie läuft an drei Stellen: als Angebot an unsere Spieler in jeder Welle (nach Spieltag 3, Saisonmitte, Saisonwechsel) und als eigener Durchgang nach jedem Handel unter den Auslandsklubs (Saisonmitte, Saisonende).

**Unsere Teams** sind geschützt wie bei der Welle: Angebote und Verkäufe je Team und Fenster, Mindestkader, keine Verletzten. Zusätzlich fragt ein Klub mit Bedarf nicht nach einem der besten sechs eines Teams, wenn schon einer von dessen besten sechs in diesem Fenster gefragt ist. Beim Saisonwechsel kaufen die KI-Klubs danach noch einmal nach (`lib/ai/nachkauf-nach-ausland.ts`); zur Saisonmitte läuft der KI-Kauflauf ohnehin erst nach den Auslandsangeboten. Wer verkauft, entscheidet weiter der Verkäufer (`kiAntwortAufAngebot`).

**Unsere KI-Klubs** (`lib/ai/kaeufer-bedarf.ts`): liegt ein Klub in einem Kernwert unter seiner Liga, zählen passende Ziele in der Zielliste 1,5-fach. Nur eine Reihenfolge, kein erzwungener Kauf.

**Wissen:** Marktwert, Alter und Kernwerte fremder Spieler kommen aus `lib/schatten/fremde-werte.ts`. Heute sind das die wahren Werte; für Auslandsklubs gibt es noch keinen Scouting-Speicher. Die Schätzung wird genau dort eingehängt.
