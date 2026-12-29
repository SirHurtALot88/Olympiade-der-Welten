# Karriereende und Wiedergeburt (Stempel `karriereEnde`, Scheibe A4, Chris 21.12.)

**Anlass und Wortlaut (Chris 21.12.):** Der Charakter entscheidet **am Spieltag 10** (Saisonmitte), ob er noch eine Saison dranhängt oder sein **Karriereende** erreicht. Wiedergeburt **mit 18 zum Saisonwechsel, gleicher Name als „Leben 2“**. **Kein festes Höchstalter**, nur eine mit jedem Zusatzjahr sinkende Chance (Grundsatz keine Hardcaps). **Überall das Wort „Karriereende“**, nie „hört auf“ oder „Rücktritt“. Konzept `/mnt/project-files/alter/konzept.md` Abschnitt 8, Entwurf der Übersicht `/mnt/project-files/abnahme/saisonende-uebersicht-21-12/bericht.md`.

## Ablauf (je Saison genau einmal, Buch `seasonState.karriereBuch`)

| Wann | Was | Funktion |
|---|---|---|
| Spieltag 10 (nach `mittelSpieltagNummer`, im Spieltagsabschluss) | wer sein verdecktes Karriereende-Alter (`playerLifecycle[].karriereEnde`) erreicht oder überschritten hat, zieht „weiter“ oder „Karriereende“; gilt für Kader, Pool und Ausland gleich | `entscheideKarriereEnden` (Haken `fuehreKarriereEntscheidungenAus`) |
| Saisonende, Schritt Spielerentwicklung, nach Entwicklung und Marktwert-Freeze, vor dem Vertrags-Tick | Vertrag endet **ohne Zahlung** (kein Ablösewert, kein Restgehalt, Ereignis `contract_expired_exit` mit `decisionReason: karriere_ende`, Wert 0); Spieler verlässt Kader und Auslandsklub | `fuehreKarriereEndenAus` |
| Saisonwechsel (Pre-Season-Workflow) | neues Leben mit 18 im Pool; mit Teil `nachfolger` ein eigener Nachfolger (unten) | `gebeWiedergeburtenMitNeuberechnung` (Rechnung `gebeWiedergeburten`) |

Fehlt die Entscheidung (Spielstand erst nach der Mitte geladen), holt das Saisonende sie nach.

## Zahlen (Regler `KARRIERE_ZAHLEN` in `lib/alter/karriere-ende.ts`)

- **Chance auf ein Zusatzjahr:** 0,45 im ersten Jahr am Karriereende-Alter, je weiteres Zusatzjahr × 0,6 (0,45 / 0,27 / 0,16 / 0,10 …), immer zwischen 0,02 und 0,85. Dazu Ehrgeiz (±0,12 um 50), Professionalität (±0,08), Verlaufstyp (Dauerläufer +0,08, Frühabbau −0,08), Verletzung −0,10, Team im oberen Drittel +0,05, unteres −0,03, gehaltene Zusage „große Saison“ +0,10 (Stempel `menschenRegel`, Teil `karriere`, `docs/regeln/menschen.md`). **Noch nicht drin:** Moral und Einsätze (eigene Scheibe), Mentor, Abschiedsspiel.
- **Wiedergeburt:** neues Potenzial = altes + 10 % Zug zum Schnitt aller Spieler ± 15, zwischen 35 und 95. Start 55 bis 72 % des neuen Potenzials (Gesamtwert), gleiche Form der zwölf Attribute, je Attribut ± 6, Obergrenzen je Attribut rücken um denselben Abstand. Neue Entwicklungs- und Verlaufstypen, Frisch: Müdigkeit 0, Verletzung des alten Lebens endet. Bleibt: Name, Optik, Rasse, Klasse, Gesinnung, Eigenschaften, Akte. `fruehere` im Lebenslauf hält das alte Leben (Saison, Alter, Team, letzte Stärke).
- **Wiedergeburt unter `entwicklungsRegel` neu8 (21.12.):** Form aus den Obergrenzen (Original, nicht der abgebaute Endstand), Potenzial-Zug 0,5, ±10, Start 62 bis 80 %, 0,4 % Wunderkinder mit Potenzial 90 bis 99; Rückweg `OLY_ENTWICKLUNG=neu7`. Zahlen `KARRIERE_ZAHLEN.neu8` und `.wunder`, Doku `docs/design/entwicklung-neu8-21-12.md`.
- Die Zufallsziehungen sind deterministisch (Spielstand-Kennung, Saison, Spieler), nie `Math.random`.

## Stempel

`seasonState.karriereEnde` (`lib/resolve/karriere-ende.ts`, Abfrage nur `karriereEndeFuer` bzw. `karriereEndeAktivFuer`), **nur neue Spiele** (Marke `ursprung: "neu"`, Muster Lohnklassen). Rückweg `OLY_KARRIERE_ENDE=alt`, Notbremse `alt-sofort` (keine Entscheidung, kein Karriereende, keine neue Wiedergeburt; gebuchte bleiben). Wirkt nur mit `alterRegel` = neu und Lebenslauf. **Keine Messung der Karriereenden je Saison ohne Chris' Ja** (Konzept: etwa 170 je Saison, Olympiade etwa 25).

## Abschiedssaison (Teil `abschiedssaison` von `menschenRegel`, 28.12., Lebendige Welt 10b)

**Chris (28.12.):** Nicht jeder kündigt sein Karriereende an; vor der eigenen Ankündigung verrät nichts im Spiel das nahende Ende, auch nicht dem eigenen Klub über die Vorzeichen (KV1) hinaus.

- Die Entscheidung fällt wie bisher am Spieltag 10 (gleiche Ziehung). Jedes Karriereende bekommt eine `ansage` aus Rampensau (RAM) und Loyalität (LOY), eigener Zufallsstrom (`ABSCHIED_ZAHLEN`, ungemessene Vorschläge): **öffentlich** (ab `ansageAb`, Spieltag 10 bis 14; der eigene Klub weiß es sofort), **klub** (nur der eigene Klub), **still** (wortlos; ohne Klub auch alle, die sonst „klub“ wären). Mit dem Saisonende (`ausgefuehrt`) ist alles öffentlich.
- **Regeln fragen `istLetzteSaison(gameState, playerId, teamId?)`**: ohne `teamId` die Öffentlichkeit. Unangekündigte behandelt das Spiel wie alle anderen (Verlängern, Vorvertrag, Gebote). Fällt so ein Wechsel aus, geht gezahltes Geld zurück (`transfer-geld-sofort.md`).
- **Browser** (`lib/alter/abschiedssaison-sicht.ts`, läuft in `nebelKasseFuerBrowser`): das verdeckte Karriereende-Alter fährt nie mit (99), bis zum Saisonende nur bekannte Karriereenden, keine „weiter“-Ziehungen. Der Server gewinnt beim Speichern. Wächter `tests/abschiedssaison.test.ts`.
- Zur Saisonmitte sagt die Klub-Meldung bei Vorzeichen-Spielern, die wortlos gehen, „will dazu nichts sagen“; dasselbe tun etwa 20 % derer, die bleiben.
- Der Altersabbau stoppt mit diesem Teil nicht mehr am verdeckten Karriereende-Alter (wer drangehängt hat, baut weiter ab). Damit das in Spielen mit der alten Abbau-Bremse nicht zu hart wird, gilt dort mit dem Teil für alle im Abbau die Bremse neuer Spiele (`abbauBremseFuer`).
- **Wechsel nach der Ansage:** Es zählt der Klub von heute (`klubHeute`): „nur Klub“ weiß der neue, die Zeitung schreibt vom neuen, ein menschlicher neuer Klub bekommt nach dem Spieltag eine Meldung.
- Zeitung: Ansage am Spieltag, Saisonende mit Applaus beim letzten Heimspiel; wortlos Gegangene erst am Saisonende.
- Kommt per Nachrüsten beim nächsten Saisonwechsel in markierte Spiele. Aus: `OLY_MENSCHEN_AUS=abschiedssaison`.

## Nachfolger statt Wiedergeburt (Teil `nachfolger` von `menschenRegel`, 28.12., K0)

**Chris (28.12., 21:48 UTC):** „das ist actually ne gute idee dann haben wir sogar verschiedene versionen von nachfolgern die aber zur lore passen ja!“

Mit dem Teil kommt beim Saisonwechsel statt „Leben 2“ ein neuer Spieler (`lib/alter/nachfolger.ts`, `machNachfolger`). Neue Spiele sofort, Spiele mit `nachruesten`-Marke ab dem Saisonwechsel, alte Stände unverändert. Aus: `OLY_MENSCHEN_AUS=nachfolger`.

- **Werte** rechnet weiter `gebeWiedergeburten` (gleiche Stärke der Welt). Der Nachfolger bekommt neue ID `player-<neue Nummer>-<slug>`, das Bild des Alten, Charakter wie der Alte, Beziehungen auf ein Viertel, leeres Klub-Buch, kleinen Herz-Nachlass beim Klub des Vorgängers (`HERZ.vaterKlub`). Er verrät nichts über sein Potenzial.
- **Der Alte** verlässt `players` und liegt als Akte in `seasonState.ehemalige`. Voll nur, wer je in unseren Klubs war; alle anderen behalten nur Name, Bild, Volk, Alter und Marktwert (Profil zeigt die Kurzakte). Alte Grundwerte wandern zum Nachfolger, Lebenslauf und Beziehungen bleiben nur bei unseren. Merklisten, Transferliste und offene Angebote für ihn werden entfernt. Ziel: höchstens 0,2 MB je Saison.
- **Rückblicke** (Bestenliste, Rekorde, Profil, Zeitung, Feier) lesen über `mitEhemaligen(gameState)` (`lib/alter/ehemalige.ts`). Nur zum Anzeigen, nie speichern. Neue Rückblick-Seiten müssen das auch tun.
- **Namen** nach Volk: `lib/alter/nachfolger-namen.ts`. Der Zusatz hängt immer am Stammnamen, ab der 3. Generation zählt die Reihe weiter, verdiente Titel fallen weg, Herrschertitel bleiben, nie ein schon vergebener Name.
- **Gesprochene Namen:** ohne eigene Aufnahme ruft der Kommentar den Stammnamen (`komStamm`, `arena-engine/70-02`).
- Akte: „Nachfolger von …“ und „Nachfolger: …“; Zeitung Z25 „Neues Gesicht“ in der ersten Ausgabe der Saison.

## Assistent-Schritt „Karriereenden“ (Scheibe 2, 21.12.)

- Neue Phase und neuer Schritt `karriereenden` in `lib/season/season-transition-steps.ts` und `-chain.ts`: nach `player_development`, vor `season_end_management` (Verträge). Die Ausführung (`fuehreKarriereEndenAus`) läuft weiter im Hop `player_development`; der Schritt zeigt nur an und bestätigt.
- **Halt:** `advanceSeasonTransitionToTransferWindow` bleibt in der Phase `karriereenden` stehen, wenn es mindestens ein Karriereende gibt (`karriereendenZeigen`); der nächste Klick („Weiter zu den Verträgen“) läuft ohne Halt weiter. Ohne Karriereende (alter Stempel, Notbremse) läuft die Kette durch wie früher.
- Bildschirm `app/foundation/karriereenden/KarriereendenUebersicht.tsx` (Daten `lib/alter/karriereenden-uebersicht.ts`, reine Funktionen, Test `tests/karriereenden-uebersicht.test.ts`): Reiter Karriereenden (Filter Liga-Welt, Liga, Entscheidung; Logo-Leiste und Kasten „Dein Team“ in der Olympiade; Abschiedskarte) und Wiedergeburten. Gründe und Chance nur für eigene Spieler (Nebel). Auslandsklub des Spielers steht seit dieser Scheibe in `KarriereEndeEntscheidung.auslandKlubId`.
- Aufnahmen: `scripts/screenshot-karriereenden.ts` (Rezept im Kopf des Skripts; Saisonende-Feier und Tutorial werden vorher weggeklickt).

## Offen (Folge-Scheiben)

Meldungen (News, Inbox „X ist zurück“), „Letzte Saison“ in Profil und Inbox (`istLetzteSaison`), Reiter „Auch zum Saisonende“, Pool-Entwicklung der Wiedergeborenen (A6), Mess-Lauf im Rechenmodell.

**Tutorial-Satz:** kein Tutorial-Satz betroffen (der Schritt hat keinen Coach-Text, er ist selbsterklärend).
