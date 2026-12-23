# Wirtschaftssystem der Welt (Entscheid Chris, 20.12.)

Lesen: bei jeder Änderung an Transfers, Ablöse, Verträgen, Gehalt, Handgeld, Krediten, Kassen von Klubs (auch im Ausland) und beim Alter.
Quelle der Entscheide: Konzept `wirtschaftssystem-fable-20-12.md` (Projektordner `transferwelt/`, Abschnitt 15 bis 15.9 gilt vor den älteren Abschnitten 5 und 13) und Chris' Antworten vom 20.12. Recherche zum Football Manager: `fm-bausteine-20-12.md` (dort sind die überholten Urteile als „ENTSCHIEDEN“ markiert).

**Status W1 (20.12., gebaut, Stempel `geldKreislauf`, Rückweg `OLY_GELD_KREISLAUF=alt`, gilt neu ab Saison 1, im laufenden Spiel ab dem nächsten Saisonwechsel):** (1) Abgaben der Auslandsklubs an den freien Pool (Ersetzen, Rückfederung, Notverkauf) bringen 0 statt 36 % Marktwert; wer einen Spieler mit laufendem Vertrag loswird, zahlt `ABFINDUNG_FAKTOR` (0,5) mal Restgehalt (Rest mindestens ein halbes Jahr), das Geld geht an niemanden (`poolAbgabe` in `lib/schatten/schatten-kern.ts`); eine Notverkauf-Entlassung je Klub und Jahr. Die Verhandlung je Spieler (Faktor 0,25 bis 1,0) kommt mit W3. (2) Vertragsende ist ablösefrei (`lib/contracts/vertragsende-abloese.ts`, Ausnahme `istDraftPickFestkonditionen`: erster Draft-Vertrag der Saison 1); Buchung (`buildContractExitValue`) und Auslauf-Tabelle lesen dieselbe Frage. (3) Beim Verkauf fällt kein Restgehalt mehr an (`resolveOpenBuyoutCostForRoster`, Auslauf-Tabelle); eine Auflösung läuft eigene Wege und bleibt unberührt. Nicht angefasst, bewusst: der Vertragswert W der KI (`ABGANGS_FAKTOR` 0,89 in `lib/contracts/vertragswert.ts`) rechnet noch mit Abgangswert am Vertragsende, das gehört in die Scheibe der Verlängerungslogik (W3); „Verkauf an den freien Markt“ und „Notfall-Kasse der KI“ bleiben als Löcher im Kontobuch unserer Teams bis W4. Messung am Abbild (`scripts/schatten/kontobuch.ts --geld-kreislauf=alt|neu`): Löcher der Welt 1.260 C je Saison → 0, Abfindung als Senke 1.360 C. Benchmark `docs/regeln/wirtschafts-benchmark.md`.

**Status Abgabe ohne Käufer (21.12., gebaut, Stempel `abgabeAufloesung`, Rückweg `OLY_ABGABE_AUFLOESUNG=alt`, nur neue Spiele):** Eine Abgabe an den freien Markt ohne Käufer bringt kein Geld mehr, sie ist eine Vertragsauflösung gegen die halbe Restgehalt-Abfindung (Senke); Verkauf an einen Klub bleibt normal. Details `docs/regeln/abgabe-aufloesung.md`.

**Status Auslands-Buchung (20.12., gebaut, Stempel `auslandBuchung`, Rückweg `OLY_AUSLAND_BUCHUNG=alt`):** Auslandsklubs buchen wie unsere Teams: Ersetzte werden verkauft (Ablöse), nur ohne Käufer Pool mit Abfindung; Einnahmen als Sponsor-Topf je Liga (Ligagehälter ±6 % je Saison plus fester Überschuss). Details und Messung `docs/regeln/schatten-welt.md`, Abschnitt „Gleiche Buchung für alle 200 Klubs“.

**Status der übrigen Scheiben:** Entschieden, aber noch nicht gebaut. Gebaut wird in Scheiben W0 bis W7 (Konzept Abschnitt 12 und 15.10). Bis eine Scheibe steht, gilt im Code die jeweilige alte Regel mit ihrem Stempel; neue Regeln kommen als Stempel mit Rückweg (`docs/regeln/regel-stempel-vorlage.md`). Wer eine alte Regel in `wirtschaft.md` liest, die hier ersetzt ist, folgt dieser Datei.

## Fest (Chris, 20.12.)

- **Geschlossenes Geldsystem mit Kontoauszug je Klub** (Kasse im Profil sichtbar). Jede Buchung hat eine Gegenseite; kein Geld aus dem Nichts (nicht die 36 % Marktwert bei Notverkauf oder Rückfederung).
- **Fünf Kontinente, Reihenfolge der Stärke AUR > SOL > wir > BRU > VES.** Die ersten Ligen sind stärker als die zweiten.
- **Keine harten Kappen** (nicht „6 Verkäufe und 3 %“, nicht die Top-6-Kappe). Das Gleichgewicht kommt aus Gehaltsbudget, Kredit und Preisen, dazu Wächter, die nur melden.
- **Kader 12 bis 16 überall** (auch bei allen Auslandsklubs; Mindestkader 12 seit 22.12., `kader-minimum.md`). Wer unter 12 fällt, füllt auf; wer 16 hat und kaufen will, schafft vorher Platz.
- **Vereinslose kosten keine Ablöse** (Chris, 20.12., Stempel `vereinslosAbloese`, Rückweg `OLY_VEREINSLOS_ABLOESE=alt`, `docs/regeln/vereinslos-abloese.md`): nur im Draft kostet ein Spieler seinen Marktwert; wer keinen Verein hat, kostet nur Handgeld. Ablöse gibt es nur, wenn man jemanden aus einem Vertrag herauskauft.
- **Vertragsende ist ablösefrei, überall.** Einzige Ausnahme: der erste Vertrag aus dem Draft bringt am Ende noch seinen Wert. Seit 22.12. entfällt in neuen Spielen auch diese Ausnahme (`vertragsende-ohne-geld.md`). Das ersetzt „Vertragsende ist ein Verkauf zum Verkaufswert“ vom 07.12. Klubs verkaufen deshalb vor dem Ende.
- **Käufer übernimmt den Vertrag ab dem Wechsel** (auch zur Saisonmitte); der Verkäufer zahlt danach nichts mehr. Das ersetzt „Restgehalt zahlt der Verkäufer“ vom 25.11. Ausnahme: eine **Auflösung** kostet eine verhandelte Abfindung (Restgehalt mal Faktor 0,25 bis 1,0, je Spieler anders, bis zu drei Verhandlungsrunden).
- **Kein Restgehalt beim Verkauf, wo das Gehalt je Spieltag gebucht wird** (Chris 22.12.: „wenn man dorga raus kauft muss man ja nicht ihr jahresgehalt zahlen sondern in dem fall 0,5 weil nur 0,5 übrig sind vom laufenden vertrag zum wechselfenster“): gilt auch in laufenden Spielen ohne Stempel `geldKreislauf`, für Verkauf, Spielervermittler und Angebote. Der Verkäufer hat jeden Spieltag im Kader schon bezahlt, der neue Klub zahlt die übrigen. Bereits gebuchte Verkäufe bleiben.
- **Gehalt, dynamisch (Chris, 20.12. 09:28):** Das Grundniveau gilt weltweit, aber die Forderung je Spieler ist nicht starr: Manche sind geldgierig (gehen auch zu einem Geldklub, „Saudi-Arabien“), andere nehmen weniger. Sie hängt von der **Persönlichkeit** des Spielers (gierig oder bescheiden) und vom **Reiz des Klubs** ab (Prestige gegen Geld, z. B. verlangt ein mittlerer Spieler für eine reiche, aber prestigearme zweite Liga etwa 10 bis 20 % mehr als für ein Prestige-Team). **Keine feste Regel** dafür, es soll sich ergeben, und die Forderung ist **nicht an Marktwert oder Ablöse gekoppelt** (der Marktwert war nur der Weg zu einem Basiswert; ein Spieler ohne Klub hat Ablöse 0).
- **Gehaltsniveau:** das Gehaltsniveau gilt weltweit, auch für unsere 40 Teams; neue Verträge liegen im Modell rund ein Viertel unter der heutigen Forderung, laufende Verträge bleiben. Gehalt = Forderung × Welt-Lohnindex, gleiches Grundniveau für alle 200 Klubs. Gehaltsbudget 72 bis 84 % der Einnahmen (Ziel bei uns 78 bis 80 %, heute 96 %).
- **Handgeld gestaffelt nach Marktwert** (Anteil an einem Jahresgehalt, gezahlt in Raten je Saison; Verkauf oder Entlassung macht den Rest fällig, will der Spieler selbst weg, verfällt er):

| Fall | Handgeld |
|---|---|
| Verlängerung beim eigenen Klub | keins |
| Kauf mit Ablöse | keins unter MW 40, darüber 10 % |
| Vertragsloser, MW unter 20 | 5 % |
| Vertragsloser, MW 20 bis 40 | 15 % |
| Vertragsloser, MW 40 bis 75 | 30 % |
| Vertragsloser, MW ab 75 | 50 % |
| Mehrere Bieter | je weiterem 25 Punkte mehr, höchstens ein volles Jahresgehalt |

- **Ablöse in Raten, Football-Manager-Logik (Chris 21.12., ersetzt „höchstens 3 Raten, ein Drittel sofort“):** Raten sind ein Baustein im Kaufangebot, frei sind Sofortbetrag (auch 0) und 1 bis 5 jährliche Raten; erste Rate zur Saisonmitte der laufenden Saison (nach der Mitte: nächste Saison). Im Topf zählt je Saison nur Sofortbetrag plus die Rate dieser Saison. Der Verkäufer rechnet Raten nach seiner Kassenlage ab (Sofortgeld mehr wert, längere Raten höhere Gesamtforderung, bei Geldnot nur Sofortzahlung). **Gebaut 21.12. (Stempel `abloeseRaten`, nur neue Spiele, Angebotsweg), Details `docs/regeln/abloese-raten.md`.**
- **Anteil am Verkaufserlös = gleiche Prozente wie die Vorstands-Freigaben** (Stufen nach Vertrauen, siehe `wirtschaft.md`), kein eigener Satz.
- **TV-Geld ist Sponsorengeld.** Der Sponsor-Topf der Liga deckt die Gehälter, dazu ein fester Überschuss (Modell 25 C je Team in Liga 1, 21 C in Liga 2).
- **KI-Gebote verteilen sich über die ganze Saison.** Kein Ballen in Spieltag 1 und 2, keine Verdichtung vor Fensterende.
- **Höchstens 1 Spieler je Team unverkäuflich.** Gebaut 22.12. für den ersten Fall, Chris wörtlich: „Nula gilt für P-S als unverkäuflich“. Eine Prüfstelle für alle Verkaufs-, Angebots- und Gebotswege: `lib/market/unverkaeuflich.ts` (kein Stempel, weil die Maskottchen-Regel Nula ohnehin zurückholt).
- **Kredite wie bei uns:** Bank am teuersten, Klubs leihen einander günstiger (auch über Kontinente), Cash Creators für alle offen. Wer Budget braucht, bittet zuerst den Vorstand, dann Kredit, dann Verkauf; das gilt für KI und Mensch gleich. **Investor-Rettung nur am Limit.**
- **Preise gehen in beide Richtungen** (im Modell im Schnitt 0,92 bis 0,98 × Marktwert); ein Angebot aus einer reichen Liga ist kein Selbstläufer.
- **Alter gibt es** (Konzept 18.12., Stempel `alterRegel`, Entwicklung `neu6`). Alterung je Rasse und Karriereende nach Leistung kommen noch; der Bibelsatz „Kein Alter“ gilt nicht mehr. **Die Rasse verschiebt nur die Tendenz des Verlaufs** (länger stark, schneller stark, schneller Abbau, Chris 20.12.: z. B. hält ein Voidborn länger), nicht Marktwert und nicht Vertragslänge; der Marktwert folgt weiter den Attributen.
- **Kein Schutz gegen Schein-Mitbieten** (Chris, 20.12.): Wer bietet, kann den Spieler auch bekommen.
- **Zinsen (Chris, 20.12.):** angelehnt an die heutigen Sätze, nicht deutlich höher oder niedriger. Cash Creators dürfen auch Auslandsteams Kredit geben, werden aber nicht belagert und behalten genug Geld für sich (die Kreditsumme wird nie komplett freigegeben). Bei Kreditanfragen an unsere Teams bleibt eine echte Notreserve, und die Anfrage muss zur Vision des Teams passen. **Ausgestaltung noch offen und nicht zu komplex:** als Vorschlag eine Obergrenze je Geber (Anteil seiner freien Kasse) und je Anfrage; ob ein extra Topf für Anfragen an unsere Teams nötig ist oder die Anfrage angenommen oder abgelehnt wird, ist noch zu entscheiden.

## Offen (als offen führen, nicht raten)

- **Geldkraft je Kontinent.** Chris' erste Werte AUR 1,7 / SOL 1,35 / OLY 1 / BRU 0,8 / VES 0,55 bis 0,6 sind überholt; Vorschlag nach dem Beschluss „gleiches Gehalt“ ist 1,45 / 1,22 / 1 / 0,86 / 0,68, Chris' Ja dazu steht aus.
- **Kein fester „Aufschlag reicher Ligen“** (geklärt, Chris 20.12. 09:28): Das Grundniveau ist weltweit gleich, die Abweichung je Spieler entsteht dynamisch aus Persönlichkeit und Klubreiz (siehe oben). Offen ist nur, wie die Forderung daraus gerechnet wird (Konzept 15.6 „gleiches Gehalt für denselben Spieler“ gilt als Grundniveau, nicht als starre Gleichheit).
- **Kredit-Ausgestaltung** (siehe Zinsen oben).
- **Aufpreis der Ablöse-Raten.**
- Weitere FM-Bausteine (Sell-on-Anteil, Fallschirm für Absteiger, 75/25-Verteilung des Liga-Überschusses) sind Vorschläge, nicht entschieden.

## Messung ist Pflicht (Chris, 20.12.)

Vor dem Scharfschalten jeder Scheibe des Wirtschaftssystems wird gemessen (mehrere Saisons, 40 Teams plus Ausland, Geld-Erhaltungs-Probe „Kasse am Ende = Kasse am Anfang + Quellen − Senken“ geht auf null auf). Teure Messläufe laufen nach der Mess-Regel in den Projektanweisungen; Rechenmodell `wirtschaftssystem-fable-20-12-skripte/welt-modell.mjs` ist der Anfang, ersetzt aber die Messung am echten Spiel nicht. Die Auswertung macht eine andere Instanz als die, die misst (Vorschlag: eine günstige Instanz misst, eine zweite wertet aus).

## Was damit überholt ist

- `wirtschaft.md`: „Vertragsende bucht den Verkaufswert“ und „Restgehalt zahlt der Verkäufer“ (dort mit Hinweis versehen). Die Stufen der Vorstands-Freigabe gelten weiter und bestimmen jetzt auch den Anteil am Verkaufserlös.
- Spiel-Bibel: „Kein Alter“.
- Konzept `ausland-wirtschaftssystem-konzept-20-12.md` (Sonnet-Entwurf) ist durch das Fable-Konzept ersetzt.
