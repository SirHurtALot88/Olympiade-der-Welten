# Liga-Klausel: Abstieg und Aufstieg (Stempel `abstiegsKlausel`, Rückweg `OLY_ABSTIEGSKLAUSEL=alt`)

Chris 29.12.: „dann würden auf jeden Fall solche Abstiegsklauseln helfen, wenn die Gehälter reduziert werden, wenn man absteigt.“
Chris 29.12.: „Ist das nicht in echt irgendwie so, dass der Standard ist, wenn du aufsteigst, kriegst du, ich glaube, 33% mehr und wenn du absteigst, 25% weniger.“

- Jeder Vertrag hat genau zwei Gehälter, eins je Liga (`ligaGehalt`): Liga 2 = 3/4 von Liga 1. Also beim Abstieg −25 %, beim Aufstieg +33 % (×4/3), für alle Verträge gleich; hin und zurück hebt sich genau auf.
- Jeder neu geschlossene Vertrag trägt die Klausel (Draft, Verlängerung, Kauf, Vorvertrag, Nachwuchs), für Menschen und KI gleich. Laufende Spiele: Verträge von vor der Regel bleiben ohne (Liste `seasonState.abstiegsKlauselAltvertraege`, keine Kaderzeile wird umgeschrieben), bis neu unterschrieben wird.
- Umgestellt wird ab der neuen Saison (`salary`, Jahresplan, Jahresgehalt), gebucht in `applyLeagueMovementOnce`, also nach allen Buchungen der alten Saison. Die Auf- bzw. Abstiegssaison bleibt unverändert.
- Wer nach dem letzten Spieltag unterschreibt, bekommt die Klausel auch. Steht die neue Liga fest, gilt gleich ihr Gehalt, sonst stellt die Buchung um.
- Vor der Buchung zugesagte Käufe und Vorverträge: vereinbart ist das Gehalt der heutigen Liga (`klauselHeimLiga`). Bei Leihen zählt die Liga des Verleihers.
- Abwerben: der Aufschlag von 15 % misst beim Absteiger gegen das volle Gehalt (`gehaltOhneKuerzung`).
- Verhandelt wird nach der Umstellung über das unterschriebene Gehalt (`verhandlungsBasis`), damit die Klausel nicht doppelt wirkt.
- Gehalt nächste Saison: `gehaltNaechsteSaison(gameState, eintrag, liga?)` und `gehaltssummeNaechsteSaison` (eine Funktion für Geldplan und Vorschau).
- Sichtbar: Verhandlungstisch (ein Satz mit beiden Gehältern), Vertrag im Profil, Reiter Verträge, Brief im Postfach. Keine zusätzliche Unzufriedenheit.
- KI (`sprengtEinnahmen`, nur mit `kiVertragsMass`): im Abstiegskampf bzw. mit Aufstiegschance (`ligaLage`, ab 3 gewerteten Spieltagen) wird auch die andere Liga mit deren Gehältern und Einnahmen geprüft.
- Code: `lib/contracts/abstiegs-klausel.ts`, `lib/resolve/abstiegs-klausel.ts`.
