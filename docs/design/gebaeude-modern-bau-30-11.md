# Gebäude im neuen Stil: Bau und Abgleich (30.11.)

Auftrag Chris, 30.11.: „Ja, bau die Mockups ein, mit Review“. Vorlage `public/mockups/gebaeude-modern-30-11.html`, Entwurf `docs/design/gebaeude-modern-30-11.md`.
Bilder: `docs/design/gebaeude-modern-bau-30-11/` (`mockup-*` | `app-*`, 1920x1080, 2560x1440, 1710x1112; `*-arena-1920` mit geplantem Ausbau).

## Entscheidungen zu den offenen Fragen

1. **Arena-Ausbau** steht auf der Gebäude-Seite (Steh, Sitz, Loge) und weiter auf der Finanzseite; beide rufen dieselbe Funktion (`arenaAktion` der Shell, `POST /api/arena`, `bauArenaAus`). Das Gebäude „Arena Upgrade“ entfällt in der Liste und in den Summen, solange die Arena-Regel gilt (dann zahlt und kostet es nichts, `lib/arena/arena-gebaeude.ts`). Ohne Regel (alter Spielstand bis zum Saisonwechsel) steht es wie bisher in der Liste und der Arena-Block erklärt das.
2. **Wartung** frei aus der Kasse, nicht von der Quote betroffen (im Blatt so gesagt).
3. **Rückbau**: Erstattung ein Viertel der Katalog-Baukosten der Stufe (wie `previewFacilityUpgrade`), nicht von der Quote betroffen. Das Mockup hatte 50 % erfunden.
4. **Plan** ist eine Anzeige (Summe bis zur Zielstufe); ein Klick bucht genau eine Stufe, Vorschau mit Token, dann bestätigen.
5. **Zahlen** aus echten Daten (Kasse, Investitionstopf, Zustand, Wartungskosten, Fanbasis, Stimmung, Beliebtheit, Dauerkarten). Entfallen: Fan-Stimmung als Wort, Auslastung der Heimspiele als Wert (nur aus gebuchten Spielen), „Derby“ beim nächsten Heimspiel.

## Aufbau im Code

| Datei | Inhalt |
|---|---|
| `app/foundation/facilities-v2/GebaeudeModern.tsx` | Kopf mit Kennzahlen, sortierbare Liste/Karten, Filter, Sprung von außen (`facilityPanelTarget`) |
| `GebaeudeBlatt.tsx` | Blatt rechts: Ausbau, Wartung, Rückbau, Variante des Specialist Wing, Radar |
| `GebaeudeArena.tsx` | Arena-Block, Plan der Schritte, Blatt „Ausbau planen“ |
| `gebaeude-modell.ts` | Rechenteil: Zustand, Summen, Freigabe, Sperrgrund, Radar |
| `gebaeude-bits.tsx`, `gebaeude-modern.css` | Symbole, Freigabe-Karte, Stil (Einheit `--u` = rem des Mockups) |

Die Freigabe läuft über `pruefeGebaeudeGegenStand` (neu, aus `pruefeGebaeudeGegenVorstandFreigabe` herausgezogen): Anzeige, rote Preise, Radar, Sperrgrund und die harte Sperre im Schreibweg sind dieselbe Funktion. Entfernt: `FacilitiesV2NewLook`, `facility-ui-shared`, `facilities-overview-v2` (war nirgends gerendert) und die zugehörigen CSS-Regeln in `globals.css`.

## Live-Abgleich (Spielstand-Kopie, Dev-Server)

- Ausbau gebucht: Recovery Center 0 → 1 für 7,0 C: Kasse 150,0 → 143,0 C, Investitionstopf frei 113,4 → 106,4 C, Unterhalt −0,3 → −1,0 C, Erholung 28 → 32.
- Arena-Ausbau gebucht (2 × Steh, 1 × Sitz, 3,8 C): Kasse 143,0 → 139,2 C, frei 106,4 → 102,6 C, Unterhalt +0,4 C.
- Sperrfall (Kasse 18,5 C, Topf frei 0,0 C): Gebäude und Arena zeigen „Der Vorstand gibt 0,0 C frei, der Ausbau kostet … Es fehlen …“, Knopf gesperrt, Radar leer.
- Neu gefunden: Bau und Wartung gehen serverseitig nur im Management-Fenster (`facility_apply`); die Seite zeigt das als Hinweis im Blatt statt erst nach dem Prüfen. Der Arena-Ausbau hat diese Sperre nicht (Regel von 22.11.).

## Mockup-Abgleich: drin / angepasst / fehlt

- **Drin:** Kopf mit sechs Kennzahlen und Investitionstopf, sortierbare Liste (alle Spalten außer Wirkung und Plan), Filter mit Zählern, Liste/Karten, Stufen-Striche mit Plan-Umriss, rote Preise bei Sperre, Arena-Schema, drei Platzart-Zeilen mit Schritt-Zähler, Fans, Blatt mit Stufenleiter, Vorher/Nachher, Freigabe-Balken, Radar, Knopf in zwei Stufen, Specialist-Wing-Variante, Hinweis bei KI-Delegation.
- **Angepasst:** Team-Umschalter im Kopf entfällt (das Team folgt dem aktiven Manager der Shell, nie `teams[0]`); „Zustand/Effizienz“ und Wartungskosten aus dem Spielstand; Freigabe-Balken zeigt Anteile an der Kasse (dieser Ausbau, frei danach, nicht freigegeben); Rückbau 25 % statt 50 %; Reihenfolge der Liste ist die des Katalogs bis zum ersten Klick auf einen Kopf; Zeile „Rechnet sich nach“ nennt auch den Wert bei vollem Haus; Erfolgsmeldung der Shell nennt „C“ statt „Mio“.
- **Fehlt (ehrlich):** Fan-Stimmung als Text, Derby-Hinweis, Kosten-Kurven (ersetzt durch die Stufenleiter mit Zahlen), Liga-Vergleich der Gebäude (Frage 7 bleibt offen).
