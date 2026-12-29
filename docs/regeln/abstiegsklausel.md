# Abstiegsklausel (Stempel `abstiegsKlausel`, Rückweg `OLY_ABSTIEGSKLAUSEL=alt`)

Chris 29.12.: „dann würden auf jeden Fall solche Abstiegsklauseln helfen, wenn die Gehälter reduziert werden, wenn man absteigt.“

- Jeder neu geschlossene Vertrag trägt die Klausel (Draft, Verlängerung, Kauf, Vorvertrag, Nachwuchs), für Menschen und KI gleich. Laufende Spiele: Verträge von vor der Regel bleiben ohne (`ohneAbstiegsKlausel`), bis neu unterschrieben wird.
- Beim Abstieg sinkt das Gehalt um 25 % ab der neuen Saison (`salary`, Jahresplan, Jahresgehalt). Die Abstiegssaison bleibt unverändert. Beim Wiederaufstieg gilt wieder das alte Gehalt. Nie doppelt.
- Gebucht in `applyLeagueMovementOnce`, also nach allen Buchungen der alten Saison. Wer nach dem letzten Spieltag unterschreibt (`klauselAbSaisonNach`), hat den Abstieg schon eingepreist und wird dafür nicht gekürzt.
- Vor dem Abstieg zugesagte Käufe und Vorverträge beginnen gekürzt. Bei Leihen zählt die Liga des Verleihers.
- Sichtbar: Verhandlungstisch, Vertrag im Profil, Reiter Verträge, Brief im Postfach. Keine zusätzliche Unzufriedenheit.
- KI im Abstiegskampf (Liga 1, ab Gefahrenzone, ab 3 gewerteten Spieltagen): `sprengtEinnahmen` rechnet mit Liga-2-Einnahmen und gekürzten Gehältern (nur mit `kiVertragsMass`).
- Code: `lib/contracts/abstiegs-klausel.ts`, `lib/resolve/abstiegs-klausel.ts`.
