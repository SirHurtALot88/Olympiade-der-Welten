# KI als Käufer (Scheibe S6, Stempel `kiKaeufer`, 21.12.)

Lesen: bei jeder Änderung daran, wie KI-Klubs Angebote machen, nachbessern, in Raten zahlen, Klauseln bieten oder aussteigen. Baut auf `verhandlung-spielraum.md`, `verhandlung-klauseln.md`, `abloese-raten.md` und `angebote.md` auf (setzt `verhandlungSpielraum` und `kiAngebote` voraus).

**Chris, 21.12. (gekürzt):** KI-Klubs verhandeln wie der Mensch, mit echtem Hin und Her, ohne eigene Logiken zu erfinden; Richtschnur Football Manager. Raten oder Geld sofort nach der Vorliebe des Verkäufers. Klauseln aus S7/S8, wo es sinnvoll ist. Handgeld nur bei ablösefreien Wechseln (steht schon im Stempel `handgeldNurFrei`). Messung nur nach Chris' Ja. **Alle Zahlen sind Vorschläge, ungemessen** (`KI_KAEUFER` in `lib/market/ki-kaeufer.ts`).

## Verhältnis zu `kiAngebote` (V3, `ki-angebote.md`)

S6 setzt `kiAngebote` **und** `verhandlungSpielraum` voraus. Sind beide neu, legt nur S6 Angebote an; `OLY_KI_KAEUFER=alt` fällt auf das einfache V3-Angebot zurück, `OLY_KI_ANGEBOTE=alt` stellt alle KI-Angebote ab. Aus V3 übernommen: nie über die Liquiditätsreserve (`kiKaeuferBudget`), kein Angebot bei vollem Kader oder wenn der Spieler nicht zu haben ist. Unterschied zu V3: S6 nutzt auch Gebote früherer Spieltage derselben Saison (verteilt über die Abschlüsse), V3 nur die des laufenden.

## Ablauf

1. **Anlegen** (`lib/market/ki-kaeufer-ablauf.ts`, Hook `legeKiAngeboteImAbschluss` im Spieltagsabschluss, vor `fuehreAngeboteAus`): jedes Gebot aus `seasonState.kiGebote` (KB1a) eines KI-Klubs wird ein echtes Angebot (`anbieterart: "ki"`), **höchstens eines je Klub und Abschluss** (die Gebote kommen zu den Fenstern; so verteilen sich die Angebote über die Abschlüsse), **höchstens zwei neue je menschlichem Verkäufer und Abschluss** (Postfach nicht fluten). Nie zweimal derselbe Klub für denselben Spieler in einer Saison (ein gescheiterter Versuch bleibt gescheitert). Das Angebot merkt die **Zahlungsbereitschaft** des Klubs (`kiZahlung`, Sofortgeld) und einen kurzen **Verlauf** (`kiVerlauf`, höchstens 12 Zeilen).
2. **Eröffnung** unter dem Richtpreis: Richtpreis × (0,90 + 0,07 × Eifer), Eifer = wie weit das Gebot zwischen Richtpreis und Zahlungsbereitschaft liegt; auf 0,5 abgerundet (`kiEroeffnung`). Der Verkäufer antwortet wie immer (KI sofort, Mensch im Postfach).
3. **Antwort auf die Gegenforderung** (`kiKaeuferAntwortet`, `kiKaeuferEntscheidung`, im Durchgang von `verwalteAngebote`: Verkäufer-KI und Käufer-KI wechseln sich ab, höchstens 8 Schritte je Durchgang; beim menschlichen Verkäufer antwortet die KI im nächsten Abschluss):
   - Forderung (in Sofortgeld) **innerhalb der Zahlungsbereitschaft:** annehmen, wenn es das „letzte Angebot“ ist, die dritte Runde läuft oder nur noch 1 % Abstand bleibt; sonst **auf halber Strecke entgegenkommen**.
   - **Darüber:** ein Talent mit kleiner Lücke bietet sein Maximum **plus Weiterverkaufsanteil** (S7: 5 bis 20 %, kleinster Anteil, der die Lücke deckt; nur mit Stempel `verhandlungKlauseln` und nur, wenn die Marktwert-Prognose einen Gewinn erwartet). Sonst nennt er **einmal sein Maximum**, danach (oder beim letzten Angebot) **geht er** (`abgelehnt`, Grund `ki_zu_teuer` bzw. `ki_keine_kasse`).
   - **Höchstens zwei eigene Nachbesserungen** (Runde 1 → 2 → 3). Das Ausschlagen des „letzten Angebots“ sperrt das Paar wie bei einem Menschen einen Spieltag.
   - Annehmen prüft wie beim Menschen Budget und Vorstandsrahmen (sonst Absage `ki_keine_kasse`, damit der Kauf nicht erst im Fenster scheitert).
4. **Zahlweise nach der Vorliebe des Verkäufers** (`kiZahlweise`, Vorliebe nur als Wort sichtbar, auch Menschen): reicht die freie Kasse und will der Verkäufer Geld jetzt (oder neutral), zahlt er **alles sofort**. Fehlt ihm das Sofortgeld oder bevorzugt der Verkäufer Raten und seine freie Kasse liegt unter dem 1,5-fachen des Preises, zahlt er **Raten** (halbe freie Kasse sofort, Rest auf so wenige Jahresraten wie nötig, Abzinsung des Verkäufers; Wert bleibt in seiner Zahlungsbereitschaft). Ein Verkäufer in Geldnot nimmt keine Raten. `kiRatenGebot` rechnet die erste Rate jetzt mit `ersteRateSaisonFuerAngebot` (Zeitversatz-Fix aus S2 nachgezogen).
5. **Ausstiegsklausel (S8):** hat ein Spieler eine gültige Klausel, die in die Zahlungsbereitschaft und freie Kasse des Klubs passt, bietet der Klub genau den Klauselbetrag **sofort** (keine Raten); das Angebot ist gleich `angenommen`, der Verkäufer wird nicht gefragt. Ein menschlicher Verkäufer sieht den Wechsel im Verlauf (keine eigene Postfach-Meldung, wie bei einem menschlichen Käufer).

Jedes Ergebnis zählt in `seasonState.verhandlungsZaehler` (Angebot, angenommen, abgelehnt, letztes, gescheitert). Die **Klausel-Laufzeit** ändert sich nebenbei (Chris, 21.12.): Ausstiegsklauseln gelten über die **ganze Vertragslaufzeit** (1 bis 5 Saisons), nicht mehr fest 3 Saisons (`ausstiegBisSaisonNr` in `spieler-klauseln.ts`).

## Stempel

`seasonState.kiKaeufer`, **nur neue Spiele** (`ursprung: "neu"`), setzt `verhandlungSpielraum` voraus (`lib/resolve/ki-kaeufer.ts`). Rückweg `OLY_KI_KAEUFER=alt` (ab dem nächsten gewerteten Spieltag das einfache V3-Angebot, ohne Hin und Her), Notbremse `alt-sofort`. Abfrage nur `kiKaeuferAktivFuer` bzw. `kiKaeuferAktiv` (`angebot-vorgang.ts`). Verdrahtet in `neues-spiel-regelstand.ts`, `save-repository.ts`, `legacy-matchday-result-apply-service.ts`, `scripts/pruefe-saisonwechsel-stempel.ts`, `deploy/hetzner/docker-compose.yml` und `.env.example`.

## Tests, Beleg

`tests/ki-kaeufer.test.ts` (Eröffnung, Zahlweise, Anlegen, Einigung, Scheitern, Klausel-Brücke, Ausstiegsklausel, Rückweg), `tests/ki-kaeufer-stempel.test.ts`. Mit `KI_KAEUFER_BELEG=1 npx vitest run tests/ki-kaeufer.test.ts` druckt der Test den Verlauf je Beispiel. **Keine Messläufe.** Messen später (nur nach Chris' Ja): Anteil Einigung/Scheitern/Ausstiegs-Wechsel je Saison über den Zähler, Zahl der KI-Angebote an Menschen je Abschluss, Anteil Raten.

## Nicht gebaut / Folgen (ehrlich)

- Die KI bietet **keinen Einsatz-Bonus** und keine Raten-Klausel; nur den Weiterverkaufsanteil als Brücke (Einsatz-Bonus braucht eine Kaderrang-Bewertung des Käufers, die es nur für den Verkäufer gibt).
- Kein Gespräch mit dem Spieler für KI-Käufer (S5: Standard-Konditionen), keine Forderungen des Spielers an die KI (S8 bleibt beim Menschen).
- **Scheitern ist selten, wenn Zahlungsbereitschaft ≥ Richtpreis gilt** (KB1a baut sie so): echte Abbrüche kommen vor allem aus Mitbietern und Rivalen (S3), die den Richtpreis über das Gebot heben, aus knapper Kasse/Vorstandsrahmen und aus der Geduld des Verkäufers. Ob die Quote passt, zeigt erst eine Messung.
- Die Eröffnung rundet auf 0,5 ab, bei billigen Spielern ist das gröber als bei teuren.
- Ein Angebot der KI an einen Menschen wartet höchstens `ANGEBOT_FRIST_ABSCHLUESSE` Abschlüsse; ein Mensch, der Bereich Transfers an die KI delegiert hat, beantwortet nicht die KI-Käufer-Regel, sondern die Verkäufer-KI.
- `sortiereAngebote` ordnet bei gleichem Wert weiter „Mensch vor KI“; Teamerfolg als Gleichstandsregel fehlt.
