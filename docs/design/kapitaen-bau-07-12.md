# Kapitän neu: Profil aus acht Wirkungen (Bau, 07.12.)

Konzept und Mockup: `docs/design/kapitaen-konzept-07-12.md`, `public/mockups/kapitaen-07-12.html`. Freigabe Chris 07.12.: „ja neues
kapitänsmockup viel besser! … übernimm deine vorschläge direkt mit“ (alle Empfehlungen der offenen Fragen: Wertung ja, klein nur als Form;
negative Stufen bis −2; Vize mitbauen; Wechsel mitten in der Saison einmal mit Moralpreis; Rolle wie heute; ganzer Kader wählbar; Strahlkraft
auf den Team-Anteil am Werbegeld; volle Form nur mit dem Kapitän auf dem Platz). Dazu: „Bitte auch darauf achten dass "SEIN/IHR" korrekt
genutzt wird da wir einige weibliche charaktere haben!“

## 1. Gebaut

| Teil | Ort |
|---|---|
| EINE Rechenstelle des Profils (Stufen −2 … +5, Rollen-Bonus, Traits, Teampassung, Gesamtdeckel 24, Vize-Kombination, Halbierung, Form-Deckel) | `lib/morale/kapitaens-profil-rechner.ts` |
| Binde je Team: Kapitän, Vize, Vertretung (verletzt oder abgewandert), Vorschlag (KI-Wahl = Vorschlag für Menschen), Schnappschuss, Wirkorte | `lib/morale/kapitaens-binde.ts` |
| Form im Formkanal (Spielplan: Kapitäns-Karte für ihre Farbträger; Nervenstärke: alle Aufgestellten im Rivalen-Duell), Moment | `lib/morale/kapitaens-form.ts`, Faktoren `data/generated/kapitaens-form-faktoren.json` |
| Bilanz nach dem Spieltag (Anzeige der Kachel) und Nachführen der Datensätze | `lib/morale/kapitaens-bilanz.ts`, Haken in `legacy-matchday-result-apply-service.ts` |
| Postfach der Kabine | `lib/morale/kapitaens-postfach.ts`, Zweig in `game-inbox-service.ts` |
| Ansicht (Zeilen, Sortierung, Klartext, Kachel) | `lib/morale/kapitaens-ansicht.ts`, `kapitaens-moment-text.ts` |
| Geschlechtsrichtige Texte (m/f, neutral ohne Pronomen) | `lib/morale/kapitaens-sprache.ts` |
| Dialog „Kapitän wählen“ | `app/foundation/team-modern/KapitaenWahl.tsx`, `kapitaen.css` |
| Reiter „Kapitän“ der Team-Seite (Kachel) | `app/foundation/team-modern/TeamKapitaen.tsx`, Reiter in `TeamKopf.tsx` |
| Kapitäns-Moment (Bauchbinde) in der Arena-Vorstellung | `arena-vorstellung-tafel.ts` (`kapitaensMoment`), `ArenaVorraum.tsx`, `arena-vorstellung.css` |
| Schritt „Binde“ in der Arena-Wert-Aufschlüsselung und im Arena-Wert der Einsatzliste | `arena-wert-rechnung.ts`, `arena-wert-aufschluesselung.ts`, `EinsatzlisteModern.tsx` |
| Profil-Zeile im Team-Profil | `TeamProfil.tsx` |
| Datenfehler „Maniupulative“ | Quelle `data/generated/oly-player-stats.json` korrigiert, Lade-Migration `lib/data/trait-tippfehler.ts` |

**Die drei Formel-Kopien** (team-captain-service, `selectTeamCaptain`, ai-player-demand-fulfillment) rufen jetzt `baueKapitaensDatensatz`;
die alte Führungsformel steht nur noch als `fuehrungswertAlt` (Rückweg und Spalte „Führung alt“). Der Erklärsatz verspricht nur, was wirkt
(keine Team-Power, kein Rivalitäts-Druck).

## 2. Wirkorte (alle nur mit Regel „profil“)

| Wirkung | je Stufe | Wirkort |
|---|---|---|
| Rückhalt | 1 Moralpunkt je negativem Ereignis (Forderungen, Bank, Teamerfolg unter Erwartung), nicht für den Träger selbst | `player-morale-service.ts` (`bucheKapitaensMoral`); alter Puffer nur mit „alt“ |
| Aufrichten | 0,5 Moral für den ganzen Kader, solange der letzte gebuchte Spieltag verloren ist | dto. |
| Kabinenfrieden | 6 % weniger Ärger aus verfehlten Forderungen und Bankfrust | dto. |
| Draht zum Vorstand | 0,4 Dämpfung des gefühlten Drucks (−0,8 … +2,0) | `team-season-objectives-service.ts` (`captainDampProfil`) |
| Strahlkraft | 1 Prozentpunkt Team-Anteil, Posten „Kapitän“ (innerhalb 15 … 70 %) | `marketing-modell.ts`, `marketing-kontext.ts` |
| Spielplan | 0,4 Form × Disziplin-Faktor für die Farbträger der Kapitäns-Karte | Aufstellungs-Adapter (Formkanal), Motor unberührt |
| Nervenstärke | 0,3 Form × Disziplin-Faktor für alle Aufgestellten im Rivalen-Duell | dto. |
| Härte | 1,5 % weniger Erschöpfungs-Aufbau je Einsatz | `fatigue-injury-service.ts` (Last), Einsatzlisten-Vorschau dieselbe Zahl |

Form: zusammen −1,4 … +3,0 je Spieler und Disziplin, voll nur mit dem Träger auf dem Platz, sonst halb; am ersten Spieltag nach einem Wechsel
halbiert schon das Profil. Kein Stapeln mit dem C der Einsatzliste. Gezeigt = gebucht: Adapter, Einsatzliste, Wert-Aufschlüsselung,
Vorstellung und Bilanz lesen `kapitaensFormSeite` / `kapitaensFormVorschau`.

**Browser und Server rechnen dieselbe Zahl:** der kompakte Payload streicht die Attributblätter fremder Teams. Deshalb trägt jeder Kapitäns-
Datensatz einen Schnappschuss der Stufen (`profilStand`), den der Server beim Laden, bei der Ernennung und nach jedem Spieltag frisch rechnet
(Training zählt). Jedes Team hat in einer „profil“-Saison einen Datensatz; fehlt er, setzt der Server den Vorschlag (Quelle `auto_vorschlag`).

## 3. Stempel, Rückweg, Mensch und KI

- `seasonState.kapitaensProfil = { seasonId, regel: "profil" | "alt" }`, `lib/resolve/kapitaens-profil.ts`, Abfrage nur `kapitaensProfilFuer(gameState)`.
  Neues Battle-Spiel ab Saison 1 (`stempleKapitaensProfilBeimAnlegen`), laufender Spielstand „alt“ bis zum nächsten Saisonwechsel
  (Lade-Migration, geprüft mit `scripts/pruefe-saisonwechsel-stempel.ts stempel`: CF1 lädt „alt“), Saisonwechsel über
  `kapitaensProfilFuerNeueSaison`. Manager-Modus bleibt „alt“ (der Legacy-Pfad kennt den Formkanal nicht).
- Rückweg `OLY_KAPITAENS_PROFIL=alt` (neue Saisons), Notbremse `=alt-sofort` (sofort), nur Server (compose und `.env.example`).
- KI und Mensch wählen mit `kapitaensVorschlag` (gewichtete Summe; Vorstands-Druck hoch: Vorstand doppelt, Rivale: Nervenstärke doppelt, Kasse
  knapp: Strahlkraft doppelt; Vize = bestes kombiniertes Profil). Neuer Delegationsbereich „Kapitän und Vize“. Schreiben nur über
  `assign-team-captain` mit `authorizeServerRoomWrite` (neu: `rolle: "vize"`; ein zweiter Wechsel in der Saison wird mit Grund abgelehnt).

## 4. Abnahme Wertung

- **Fingerabdruck:** `env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen` gleich Soll (GESAMT `f9631712c6ab`).
  Erwartet, weil der Motor nicht angefasst ist und die Form nur mit Stempel „profil“ in den Aufstellungseintrag kommt.
- **rho / Pp:** unberührt (gemessen gegen die reine Eignung ohne Form).

## 5. Einfluss-Messung und Entscheidung

Werkzeug `scripts/miss-kapitaens-form.mjs --node` (Kaderfamilie des Live-Abbilds, echte Paarungen, Seitentausch, Siegquote W + ½ U über die
Summe der Spielerwerte). Die Form wird als Eignungs- und Attributschritt angelegt (der Motor bietet keinen Mess-Eingang für `place.form` und
bleibt unberührt), Größenordnung wie im Spiel. Gemessen ist der **schlimmste Fall**: die volle Form auf allen Aufgestellten.

| Disziplin | +3,0 (Konzept) | ×0,5 (+1,5) | Faktor danach | nach Kalibrierung (20 Spiele) |
|---|---:|---:|---:|---:|
| tdm | 10,0 | 8,3 | 0,25 | 3,3 |
| mini-dm | −1,7 | 5,0 | 0,5 | |
| battlefield | 6,7 | −1,7 | 0,5 | |
| gewichtheben | 13,3 | 11,7 | 0,15 | 5,0 |
| climbing | 23,3 | 14,2 | 0,15 | 3,3 |
| staffel | 8,3 | 5,0 | 0,5 | |
| time-trial ¹ | 1,7 | 0,0 | 0,5 | |
| spurt | 12,5 | 10,8 | 0,15 | 5,0 |
| tennis | 3,3 | 3,3 | 0,5 | |
| hockey | 23,3 | 3,3 | 0,5 | |
| showcase ¹ | 0,0 | 0,0 | 0,5 | |
| speed-schach | 15,0 | 11,7 | 0,15 | 2,5 |
| takeshis-castle | 5,0 | 0,0 | 0,5 | |
| breaking ² | 21,7 | 13,3 | 0,05 | 1,7 |
| wettessen | 30,0 | 16,7 | 0,1 | 3,3 |
| basketball | 5,0 | 0,0 | 0,5 | |
| football | 15,0 | 5,0 | 0,5 | |
| eiskunstlauf ¹ | 0,0 | 0,0 | 0,5 | |
| fechten | 8,3 | 5,0 | 0,5 | |
| i-spy | 11,7 | 5,0 | 0,5 | |

Verschiebung der Siegquote in Prozentpunkten, 10 Spiele × 3 Paarungen × 2 Sitze (SE etwa ±9 pp), Nachmessung 20 Spiele (SE ±6,5 pp).
¹ gesättigt: die Kontrolle gewinnt schon 100 %, die Messung sieht dort keine Wirkung. ² Breaking reagiert in Stufen (F 0,15: 1,7 pp;
0,2: 4,2 pp; 0,3 und 0,5: 6,7 pp).

**Entscheidung (PM 07.12., an Chris gemeldet):** Die Halbierung bleibt (Standard 0,5, Höchstwert +1,75 Form). Ziel ≤ 3 pp, harte Grenze ≤ 5 pp
je Disziplin; Disziplinen über 5 pp bekommen einen eigenen kleineren Faktor (Tabelle oben), die übrigen bleiben bei 0,5. Die Profiltexte sagen
deshalb „bis +1,0 Form“; die gebuchte Zahl je Disziplin steht in Einsatzliste, Vorstellung und Aufschlüsselung. Der reale Saisoneffekt liegt
deutlich unter dem gemessenen Höchstfall, weil Nervenstärke nur in Rivalen-Duellen und Spielplan nur für die Farbträger einer Karte gilt.

## 6. Abweichungen vom Mockup

- Tactician und Templar: das Mockup führte Tactician als MEN; im Spiel (`CLASS_COLOR_MAP`) ist Tactician SOC. Flimmera bekommt deshalb die
  Teampassung und hat Summe +20,9 statt +19,9.
- Umschalter heißt „Die besten 8“ (nach Summe; Kapitän und Vize stehen immer drin) statt „Die 8 von heute“.
- Verlauf der Kachel: Spalte „Binde“ (Träger, Vize-Vertretung) statt „Moral“ (die Kader-Moral je Spieltag ist nicht gespeichert); „Moral
  gepuffert“ zeigt die jetzt wirksamen Kapitäns-Zeilen der Moral im Kader (dieselbe Rechnung wie die Buchung), nicht eine Saisonsumme.
- Postfach der Kabine: echte, abgeleitete Meldungen (Ernennung, Vertretung, Aufrichten, Wechsel) statt der erfundenen Briefe.
- Moment: eine Bauchbinde als eigene Zeile unter der Tafel der Arena-Vorstellung (nichts wird überdeckt), nicht das große Trio-Bild; nur für
  das eigene Team (die Kartenfarbe des Gegners bleibt verdeckt).

## 7. Folgeaufträge

- Kapitäns-Moment im laufenden Spiel (Banner in der Arena selbst) braucht einen Engine-Eingang; nicht gebaut.
- Legacy-Wertung (Manager-Modus) rechnet Spielplan/Nervenstärke nicht; der Stempel bleibt dort „alt“.
- Einfluss-Messung mit echten Spielergebnissen und mehr Spielen (SE heute ±6 bis ±9 pp).
