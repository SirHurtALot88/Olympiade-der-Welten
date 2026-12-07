# Inventar: dauerhafte Erklärblöcke, ⓘ-Infofenster und Tutorial (07.12.)

Chris, 07.12., über die Vorstandsseite, wörtlich: „was nie zur debatte steht ist eher was fürs tutorial oder ein infofenster bzw hover aber nicht was ständig da steht genauso die info für mehrspieler etc auf anderen seiten“.

**Bau:** Texte an einer Stelle in `lib/foundation/seiten-info.ts` (`SEITEN_INFO`, `seitenInfoFuer`, reine Daten, `**fett**`), Komponente `components/foundation/info-fenster/SeitenInfo.tsx` (ⓘ-Knopf im Regieband über `InfoSlot`, Fenster per Klick daneben, ✕ und Escape schließbar). Das Tutorial importiert dieselben Texte.

Spalte „Stand“: **umgebaut** = Block ist weg, Text steht im Infofenster. **bleibt** = bewusst auf der Seite. **Vorstand** = gehört dem Mockup-Umbau, hier nur erfasst. **offen** = Kandidat, noch nicht umgebaut (Folgeschritt).

| Seite | Datei | Block | Ziel | Stand |
|---|---|---|---|---|
| Office → Prämien | `office/OfficePraemienTab.tsx` | Liste „Regeln“ (Gehaltstopf, nur wer spielt, gebucht je Spieltag, „Je Team getrennt“ als Mehrspieler-Hinweis) | ⓘ | umgebaut (`office.praemien`) |
| Office → Prämien | dito | Kasten „Prämien bewegen die Moral, nie direkt die Leistung“ | ⓘ | umgebaut |
| Office → Prämien | dito | Absätze je Prämie, Sperre-hart-Meldung, Fußzeile „Gilt ab dem nächsten Spieltag“ | bleibt (hängt direkt an der Wahl, Fehlermeldung) | bleibt |
| Finanzen | `finances/FinanzenModern.tsx` | Block „Gezeigt = gebucht“ | ⓘ | umgebaut (`finanzen`) |
| Finanzen | dito | Satz „Die Sperre ist hart …“ unter den Budgets | ⓘ | umgebaut; die Zahl „X C bleiben auf dem Konto“ bleibt als Statuszeile |
| Finanzen | dito | „Über dem Budget: keine neuen Verträge …“ | bleibt (Status, nur bei Überschreitung) | bleibt |
| Finanzen | dito | Hinweis „Kein Sponsor-Vertrag“, Leerzustände | bleibt | bleibt |
| Finanzen → Kredite | `finances/FinanzenKredite.tsx` (342, 347) | Raten-/Ablöse-Erklärung | ⓘ | offen |
| Finanzen → Arena | `finances/ArenaAnsicht.tsx` (104), `facilities-v2/GebaeudeArena.tsx` (131) | „Die neue Arena gilt ab der nächsten Saison“ | bleibt (Stempel-Status des Spielstands) | bleibt |
| Sponsoren | `sponsors-v2/SponsorenModern.tsx` | „Drei Vertragsarten, eine Marke“, Passungs-Erklärung, „Vertragsart und Marke sind fest …“ | ⓘ | umgebaut (`sponsoren`) |
| Sponsoren | dito | Topf-Erklärung mit Zahlen, Werkstermin, „Aus dem alten System übernommen“ | bleibt (hängt an Zahlen und Zustand) | bleibt |
| Sponsoren | dito | Leerzustand „Noch kein Sponsorenvertrag“ | bleibt | bleibt |
| Marketing | `marketing/MarketingModern.tsx` | „Farbe der Fans“-Satz und Kasten „Die Regel“ (10/15/20 %, 6 Punkte) | ⓘ | umgebaut (`marketing`) |
| Marketing | dito, `AushaengeschildAnsicht.tsx` | „gilt in dieser Saison noch nicht“, „Einmal je Saison …“ | bleibt (Stempel-Status) / ⓘ für die Regelzeile | offen (Regelzeile 265) |
| Merkliste | `merkliste-v2/MerklisteClient.tsx` | Untertitel „… Die Liste gehört dir allein — im Koop führt jeder seine eigene“ | ⓘ (Mehrspieler) | umgebaut (`merkliste`) |
| Transfermarkt | `transfermarkt-modern/TransfermarktModern.tsx` | Nebel-Zeile in der Fußzeile (die Streifen-Legende der Disziplin-Leiste bleibt, sie hängt am Umschalter) | ⓘ | umgebaut (`transfermarkt`) |
| Transfermarkt → Verkauf | `transfermarkt-modern/VerkaufsTisch.tsx` | „Verkäufe unter Marktwert sind erlaubt …“, „Verkaufen ist immer erlaubt …“ | ⓘ | umgebaut |
| Transfermarkt | `TransfermarktModern.tsx` (400, 796), `KaderAnsichten.tsx` (371, 382), `VerhandlungsTisch.tsx` (931), `VerkaufsEinschaetzung.tsx` (150) | kleine „hin“-Zeilen am Tisch | Hover am Element | offen |
| Team → Tiefe | `team-modern/TeamDepthChart.tsx` | „Fähig misst gegen den Liga-Schnitt …“ | ⓘ | umgebaut (`team.tiefe`) |
| Team → Verträge/Profil/Transfers/Liga | `team-modern/TeamVertraege.tsx`, `TeamProfil.tsx`, `TeamTransfers.tsx`, `TeamLiga.tsx` | `tsv-satz`, `tsv-hinweis`, `tsl-hinweis`, Fußzeilen | Hover bzw. ⓘ; Sätze über „fremde Teams nicht öffentlich“ bleiben als Status | offen |
| Einsatzliste → Gegner | `legacy-lineup-lab/EinsatzlisteGegnerTab.tsx` | drei Fußnoten `gg-fuss` | ⓘ | umgebaut (`einsatzliste.gegner`) |
| Einsatzliste | `legacy-lineup-lab/FormMoralBausteine.tsx` (288, 302) | Farbbonus-Erklärung | Hover/ⓘ | offen |
| Draft | `draft-modern/DraftHinweis.tsx`, `LigaDraftSeite.tsx` (411–419) | Beschreibung der beiden Startwege, „Der Draft pausiert …“ | bleibt (Entscheidungstext im Dialog) | bleibt |
| Draft | `draft-modern/DraftAnsichten.tsx`, `DraftLive.tsx` | Statuszeilen „KI pickt im Hintergrund“, „Klick wählt aus“ | bleibt / Hover | offen |
| Ausrüstung | `ausruestung/AusruestenAnsicht.tsx` | „So geht es“-Leiste, Platz 3 Verbrauch, KI-Statuszeile (delegiert), „Nur ansehen“ | „So geht es“ → ⓘ; KI-Zeile bleibt (nur bei Voll KI) | offen |
| Gebäude | `facilities-v2/GebaeudeArena.tsx` `KiHinweis` | „Gebäude sind an die KI delegiert …“ | bleibt (erscheint nur, wenn `delegiert`) | bleibt |
| Saisonende | `season-v2/FoundationSeasonFinalePanel.tsx` | Schritt-Erklärungen (Verträge, Sponsor, Start), KI-Zeile | bleibt (Handlungsanleitung je Schritt) | bleibt |
| Saisonende-Feier | `saisonende-feier/SaisonendeFeier.tsx` (385, 438, 718–720) | Erklärkästen zu Fotos und Aufstellern | ⓘ | offen |
| Spieler | `spieler-modern/SpielerModern.tsx` (213, 1105, 1299) | Rang-Erklärung, Nebel-Absatz | ⓘ | offen |
| Scouting | `scouting-modern/ScoutingModern.tsx` | Leerzustände, „Nebel aus“-Status | bleibt | bleibt |
| Form-Bilanz | `form-bilanz/FormBilanzModern.tsx` (167, 352, 377) | Erklärung der Bilanz-Bausteine | ⓘ | offen |
| Liga-Besten | `league-leaders-v2/LeagueLeadersNewLook.tsx` (1398, 1588, 1858) | Beschreibungsabsätze je Reiter | ⓘ | offen |
| Sponsoren (Liga-Rechnung) | `sponsors-v2/SponsorenLigaRechnung.tsx` (315) | Formel „Ergebnis = Grundbetrag …“ | Hover an der Zahl | offen |
| Einstellungen | `einstellungen-modern/EinstellungenModern.tsx` | `ein-hinw`-Absätze | bleibt (Einstellungen brauchen die Erklärung am Schalter) | bleibt |
| Cockpit (Dev) | `cockpit-v2/FoundationCockpitPanel.tsx` | viele Erklärabsätze | bleibt (Werkzeugseite, nicht Spieler) | bleibt |
| Office → Transfer-Bilanz | `office/OfficeTransferBilanzTab.tsx` (475, 526, 818, 823, 857) | Regel- und Mehrspielerabsätze („Jeder Manager sieht von den anderen Teams nur diesen Rang“) | ⓘ | offen (grenzt an die Vorstandsseite, mit dem Umbau abstimmen) |
| **Vorstand** | `office/OfficeGespraechTab.tsx` (199, 431) | Kasten „Was nie zur Debatte steht“; gestrichelter Kasten „Mehrspieler: jedes Team führt seine eigenen zwei Gespräche …“; Satz „Der Vorstand antwortet fest, ohne Würfel“ (171) | ⓘ + Tutorial | **Vorstand**, nicht umgebaut |
| **Vorstand** | `office/BudgetGespraech.tsx` (235, 286, 297, 307, 321, 330, 344) | `regel`, `unter`, `hin`-Zeilen | ⓘ / Hover | **Vorstand**, nicht umgebaut |
| **Vorstand** | `office/OfficeVorstandTab.tsx` (361) | „Der Vorstand nimmt nichts weg …“ | ⓘ | **Vorstand**, nicht umgebaut |

Texte für die Vorstandsseite, die mit dem Umbau ins Info-Modul wandern: Keine Geldstrafen; er nimmt nichts weg; Gehaltstopf mindestens 75 %; Pflichtkader 8 ist nie gesperrt; Verkaufserlöse sind zu 100 % frei; Mehrspieler-Hinweis (je Team zwei eigene Gespräche, KI spricht nach denselben Regeln, Vereinbartes überschreibt sie nicht).
