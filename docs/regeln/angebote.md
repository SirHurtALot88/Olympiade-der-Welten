# Angebote zwischen Teams (V1, Chris 19.12./20.12.)

Stempel `seasonState.angebotVorgang` (`lib/resolve/angebot-vorgang.ts`, `angebotVorgangFuer(gameState)`; Wächter-Abfrage `angebotVorgangAktiv` in `lib/market/angebot-vorgang.ts`), Rückweg `OLY_ANGEBOT_VORGANG=alt` (nur Server, compose + `deploy/hetzner/.env`). Gilt in jedem Spielmodus; neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten gewerteten Spieltag. Wirkt nur zusammen mit `verhandlungRegel` „neu“ und `transferImmer` (Oberschalter `OLY_VERHANDLUNG`).

**Chris, wörtlich (19.12.):** „KI kann auch immer Angebote machen und erhalten und annehmen … GENAU wie der Spieler“. V1 ist der Vorgang für den Menschen als Käufer und für die KI als Verkäufer; die KI als Käufer (V3) kommt danach.

Auslandsklubs sind im selben Vorgang Verkäufer (Stempel `auslandDirektkauf`): `docs/regeln/ausland-direktkauf.md`.

## Regel
- **Vorgang** `seasonState.angebote` (`AngebotVorgangRecord`): ein Team bietet einen Betrag für einen Spieler MIT Vertrag bei einem anderen Team, **jederzeit**, höchstens 3 offene je Käufer, höchstens 4 × Marktwert, nie auf eigene oder in dieser Saison verkaufte Spieler (Verkaufssperre bleibt), nicht auf Spieler im letzten Vertragsjahr (`vertrag_endet`: er wird ablösefrei, also warten).
- **Reservierung:** der Betrag steht im Budget des Käufers (`angebotReserviert`, zählt in `kaufReserviert`, damit Kauf-Vormerkungen und Angebote sich nicht gegenseitig überziehen). **Der Vorstand zählt mit** (`kaufRahmen`, dieselbe Zahl wie die harte Sperre im Kaufweg): ein Gebot über dem freien Investitionstopf wird nicht angelegt (`vorstand_budget`). Probe 20.12.: im Abbild hatten 25 von 40 Teams 0 C freigegeben, ohne diese Prüfung scheiterten fast alle Angebote erst im Fenster.
- **Antwort der Verkäufer-KI** im Spieltagsabschluss (und sofort, wenn das Fenster schon offen ist), ohne Würfel: Betrag ≥ Richtpreis = **Annahme**; ab 85 % des Richtpreises = **Gegenforderung** in Höhe des Richtpreises (der Käufer nimmt an oder lehnt ab); darunter **Absage** („zu niedrig“). Absage auch bei „nicht zu haben“ und beim Mindestkader. Richtpreis = Ablöse-Modell (`abloeseFuerMitStufe`) und mit `kaeuferVerfuegbarkeit` nach Verfügbarkeit (gelistet billiger, nicht gelistet teurer); Rechenstelle `lib/market/angebot-preis.ts`. Der Richtpreis bleibt dem Käufer verdeckt, bis das Team antwortet.
- **Mehrere Runden, Geduld, letztes Angebot, Scheitern** (Stempel `verhandlungGeduld`, 21.12.): siehe `docs/regeln/verhandlung-geduld.md`. Mit dem Stempel macht das Team zuerst seinen Wunschvorschlag (der Richtpreis ist dann sichtbar), die Antwort oben (Annahme, Gegenforderung, Absage) gilt nur noch für den Rückweg.
- **Mensch als Verkäufer:** Postfach-Meldung (Annehmen, Gegenfordern, Ablehnen). Unbeantwortet verfällt der Vorgang nach 2 Spieltagsabschlüssen (`ANGEBOT_FRIST_ABSCHLUESSE`), nie wartet ein Spieltag. Hat der Mensch den Bereich Transfers an die KI delegiert, antwortet die KI für ihn.
- **Ausführung nur im offenen Fenster** (Saisonmitte, Saisonwechsel; kein Sofort, kein Abschlag): Höchstgebot zuerst, bei Gleichstand der Mensch vor der KI. Zwei echte Buchungen wie beim Spielervermittler (`docs/regeln/spielervermittler.md`): Verkauf zum Betrag (Erlös abzüglich Restgehalt wie jeder Verkauf), Kauf zum selben Betrag (Kasse, Vorstand, Kaderplatz, Gehalt wie jeder Kauf, Quelle `angebot_vorgang`). Geht der Kauf nicht, wird der Verkauf zurückgenommen (Snapshot), der Vorgang fällt mit Grund weg (`vorstand_budget`, `vorstand_gehalt`, `budget_reicht_nicht`, `kader_voll`, `ueberboten`, `spieler_nicht_mehr_im_kader`). Beteiligt sich ein Mensch, steht eine Zeile im Verlauf.
- **Anzeige:** im Profil eines fremden Spielers der Kasten „Angebot machen“ (`AngebotMachen.tsx`), Zeilen in der Liste „Vorgemerkt“ (Zurücknehmen, Gegenforderung annehmen/ablehnen), Postfach-Kacheln (`lib/foundation/inbox-angebote.ts`). Route `app/api/transfermarkt/angebote`, Schreibweg je Team über `authorizeServerRoomWrite`.

## Rückweg
`OLY_ANGEBOT_VORGANG=alt` stellt ab dem nächsten gewerteten Spieltag auf den Stand davor: keine neuen Angebote, Kasten aus. Bestehende Vorgänge bleiben im Spielstand liegen und verfallen mit der Saison.

## Noch nicht gebaut (V2/V3)
- **V3 gebaut (21.12.):** die KI legt aus `seasonState.kiGebote` selbst Angebote an, auch an Menschen (Postfach), und beantwortet Gegenforderungen; Stempel `kiAngebote`, nur neue Spiele, siehe `docs/regeln/ki-angebote.md`. Mit Stempel `kiKaeufer` (S6) verhandelt sie dabei mit Hin und Her, siehe `ki-kaeufer.md`. Ohne beide verfällt eine Gegenforderung an einen KI-Käufer weiter mit „keine Antwort“.
- **V2:** (Zusage des Spielers ist mit S5, Klauseln mit S7/S8 gebaut, siehe `verhandlung-spieler.md` und `verhandlung-klauseln.md`) offen: „Preis anfragen“ (Richtpreis mit Scouting-Nebel).
- Mehrere Angebote auf einen Spieler werden nur nach Höchstgebot geordnet (Teamerfolg als zweites Kriterium fehlt).
- Gehaltsbudget des Vorstands wird erst beim Wechsel geprüft (Gehalt ist beim Anlegen unbekannt).
- Messung der Wirkung (Messläufe nur nach Chris' Ja). Probe: `scripts/probe-angebot-vorgang.ts` (immer auf eine Kopie zeigen, schreibt).
