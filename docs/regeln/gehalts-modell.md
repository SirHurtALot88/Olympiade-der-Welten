# Gehalt aus der Lage (Scheiben G0 und G1, 19.12.)

Quelle: Konzept `transferwelt/gehalt-rework/gehalt-rework-19-12.md` (PR #2594). Anlass (Chris 19.12.): Gehaltskurve, Aufschläge und Handgeld drehen nur am Marktwert. Junge Aufsteiger mit Billigvertrag sollen unzufrieden werden und nachverhandeln, Altstars mit sinkenden Werten Abstriche machen (nur begründet, höchstens 20 % zusammen), teure schwache Altstars nicht ewig am Markt hängen. Nicht jede Forderung ist bekannt (Scheibe N1, noch nicht gebaut).

## Stand: nur Rechnung und Anzeige, die Spielregeln ändern sich nicht

- Stempel `seasonState.gehaltsModell` (`alt` | `lage`), Abfrage nur `gehaltsModellFuer(gameState)` bzw. `gehaltsModellAktivFuer` (`lib/resolve/gehalts-modell.ts`). Server-Schalter `OLY_GEHALTSMODELL`: leer oder `alt` = heute (**Standard**), `lage` = neu, `alt-sofort` = Notbremse. Wirkt nur unter `OLY_VERHANDLUNG=neu`. Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten gewerteten Spieltag.
- **Kein Spielcode außer der Anzeige liest die Rechenstellen.** Kauf, Verlängerung und Moral bleiben bei G3. Gelesen wird von der Anzeige G2 (unten), `scripts/gehalts-lage-tabelle.ts` und den Tests.
- **Server-Standard seit 19.12. (Chris: „Wirtschaft an“):** `docker-compose.yml` setzt `OLY_GEHALTSMODELL` leer = `lage`; Rückweg `OLY_GEHALTSMODELL=alt`, Notbremse `alt-sofort`. Sichtbar wird die Anzeige nur zusammen mit dem Oberschalter `OLY_VERHANDLUNG=neu` (der steht weiter auf alt).
- Keine Wertungsänderung (Arena und Fingerabdruck unberührt, keine Messläufe).

## Rechenstellen

| Datei | Inhalt |
|---|---|
| `lib/contracts/gehalts-lage.ts` | rein: Gehaltsleiter (`baueGehaltsLeiter`, `gehaltsLeiterWert`), Marktgehalt (`marktgehaltFuer`), Forderung an ein Team (`forderungFuerTeam`, mit Zeilen und Grund je Zeile), Gehaltslücke (`gehaltsLueckeFuer`). Alle Zahlen in `GEHALTS_LAGE`. |
| `lib/contracts/gehalts-lage-spielstand.ts` | Anbindung: `gehaltsLageFuer(gameState, player, teamId, optionen)` liefert `null`, solange der Stempel alt ist. |

- **Marktgehalt** = Leiter(Marktwert) × Leistung × Verlauf. Die Leiter ist die Liste „Marktwert ergibt Gehalt“, geeicht aus den heutigen Forderungen **mit Gehaltskurve L1** und **auf die Gehaltssumme der Spieler unter Vertrag** (diese Spieler sind im Schnitt etwa 7 % günstiger als ihre Marktwert-Nachbarn, am Abbild vom 19.12.). Leistung aus `bracketLeistungsFaktor` (praktisch 0,9125 bis 1,15), Verlauf aus halber Marktwert-Änderung der Vorsaison plus Alter (±15 %).
- **Forderung** = (Marktgehalt + Stolz × Überschuss des alten Gehalts) × Reiz × (1 + Nachfrage + Ego) × Standzeit, Rahmen 0,55 bis 1,60 × Marktgehalt, ein echtes Gegenangebot darf darüber.
- **Besitzstand-Zeile** (Chris 19.12.): wird erst ab 5 % des Marktgehalts als eigener Grund genannt; darunter rechnet er mit, steht aber nicht als Zeile da (sonst sieht es aus, als hänge jeder am alten Gehalt). Der Stolz schmilzt mit der Standzeit (Runde 3 bis 7), die Tabelle zeigt je Spieler die „Untergrenze“ nach 3 und nach 7 Marktrunden ohne Angebot (gilt für Vereinslose und Gelistete, nicht mitten im laufenden Vertrag).
- **Waage große gegen kleine Teams** (Chris 19.12.: „heute zahlen kleine Teams mehr als große, das muss sich die Waage halten“): neuer Reiz-Grund **Einsatzzeit** bis −10 % (nur wer spielen will, Ehrgeiz ab 60 und kein Ego-Typ; nur mit Stammplatz, Platz 1 bis 4; gemessen an seinem Rang im stärksten Team: je 6 Plätze besser volle 10 %). Wer spielen will, bekommt den Stammplatz-Rabatt nur in dieser Zeile (nicht doppelt), auf der Bank wird er in „Ruf und Spielzeit“ trotzdem teurer. Ein zu kleines Team schlägt nur halb so stark auf (`rufAufschlagAnteil` 0,5), das Schmerzensgeld allein für ein zu kleines Team ist aus (`schmerzKlein` 0), „unzufrieden bzw. will weg“ bleibt bei +6 %. Rabatte zusammen weiter höchstens 20 %.
- **Auslegungen** (das Konzept ließ es offen): Ego-Typ = Rampenlicht ≥ 60 und Teamgeist ≤ 40. Stolz 0,8 Ego, 0,4 genügsam (Ehrgeiz ≤ 40) oder loyal ohne Ehrgeiz, sonst 0,6 (Beispiel Altstar „ehrgeizig und loyal“ rechnet mit 0,6). Ego-Aufschlag bis +15 % ab Ehrgeiz und Rampenlicht 60, voll bei 80. Ruf-Abstand: Platzhalter, Kaderstärke-Rang des Teams minus Marktwert-Rang des Spielers (bis Ruf-Skala R1b).
- **Nicht gerechnet, weil es die Daten noch nicht gibt:** Marktwert der Vorsaison und Bestwert der letzten drei Saisons (Titelhunger, Entwicklung), Alter (`age` ist leer), Interessenten und Standzeit-Zähler (G4). Die Eingänge sind da und mit Tests belegt, das Skript lässt sie leer.

## Tabelle am Abbild

`npx tsx scripts/gehalts-lage-tabelle.ts --abbild /tmp/abbild.sqlite [--team <id>] [--leistung aus] [--md]` (Abbild-Kopie, nur lesen). Zeigt Leiter, Liga-Überblick (Summe, Lücken-Stufen, Teams über den Apron-Linien), den Kader des menschlichen Teams mit Forderung an das eigene, ein Spitzen- und ein kleines Team samt Untergrenze (nach 3 / nach 7 Runden) und zuletzt die Waage: Ø Forderung ÷ Marktgehalt an die 10 stärksten gegen die 10 schwächsten Teams (Abbild vom 19.12.: alle +0,6 %, Stars +0,7 %, „will spielen“ +3,1 %, übrige −0,5 %, Ziel ungefähr gleich, große Teams für Stars eher leicht teurer). Ergebnis vom 19.12. (Spielstand „CF new“, Saison 1, 3 gewertete Spieltage): `/mnt/project-files/transferwelt/gehalt-rework/gehalts-lage-tabelle-19-12.md`.

## G2: Anzeige für eigene Spieler (19.12.)

Spielerprofil, Reiter Vertrag, Tafel „Gehalt“, Block „Gehalt aus der Lage“ (`app/foundation/spielerprofil/GehaltAusLage.tsx`, Modell `gehaltsLage` in `use-spielerprofil-modell.ts`): Marktgehalt, Forderung an das eigene Team, je Grund eine Zeile mit Vorzeichen (teurer rot, billiger grün; Zeilen unter 0,05 % bleiben weg) und die Gehaltslücke als Kästchen in Stufenfarbe (gut bezahlt grün gefüllt, zufrieden ohne Farbe, unterbezahlt orange Rahmen, nachverhandeln orange gefüllt, dringend rot gefüllt; Farbkonzept). Rechnung und Gründe stehen nur im Hover (`title`). Nur eigene Spieler des aktiven Teams (`activeManagerTeamId`); fremde zeigen nichts, bis N1 (Zahl oder Spanne) steht. Ohne Stempel `lage` bzw. Oberschalter bleibt der Block unsichtbar. Test `tests/gehalt-aus-lage-anzeige.test.tsx`, Bilder `/mnt/project-files/abnahme/gehalt-lage-g2-19-12/`.

## Offen (nächste Scheiben, Konzept Abschnitt 10)

N1/N2 Bekanntheit und Anfrage, G3 scharf bei Kauf und Verlängerung (alle Gehalts-Aufrufer auf die eine Funktion, L1/L2/V4-Talent stumm), G4 Standzeit, G5 Lücke als Moral, G6 Nachverhandlung, G7 KI, G8 Alter, G9 Gegenprobe (nur nach Chris' Ja). Die Leiter wird erst in G3 zum Saisonbeginn eingefroren; bis dahin rechnet `gehaltsLeiterFuer` frisch.
