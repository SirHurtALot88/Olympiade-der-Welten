# Verhandlungstisch für Angebote (26.12.)

Chris 26.12.: „zwischen zusage und absage fehlt verhandeln! nicht einfach was anderes fordern -> echte verhandlung“. Fünf große Geduldspunkte unter dem
Gegenüber, der Preis jeder Aktion steht vor dem Klick, gefährdete Punkte sind schraffiert, gezeigt = gebucht. Den Tauschspieler sucht man selbst aus dem
Kader der Gegenseite aus, jeder Spieler hat eine Chance. Vorlage: Mockup Saisonphasen (26.12., Ja von Chris 22:24).

## Regel-Stempel

`seasonState.angebotsTisch`, Schalter `OLY_ANGEBOTS_TISCH` (`lib/resolve/angebots-tisch.ts`). **Nur neu angelegte Spiele** (`ursprung: "neu"`), laufende
Spielstände bleiben unverändert. Voraussetzung: Angebotsvorgang „neu“ und `verhandlungSpielraum`.

## Ein Weg für jede Angebotskarte

`oeffneAngebotsTisch({ angebotId })` oder `({ playerId })` aus `lib/foundation/angebots-tisch-ruf.ts`; ob es den Tisch gibt:
`angebotsTischMoeglich`. Das Fenster (`app/foundation/verhandlung/AngebotsTisch.tsx`) hängt einmal in der Spielhülle. Eingebaut: Postfach
(„Verhandeln“ statt bloßer Gegenforderung) und das Kauf-Fenster („An den Tisch“). Server: `tisch_ansicht` und `tisch_zug` in
`/api/transfermarkt/angebote`. Regeln und Rechnung: `lib/market/angebots-tisch.ts` (auch im Browser) und `angebots-tisch-zug.ts`.
Gegenüber ist immer die KI; Angebote zwischen zwei Menschen bleiben im Postfach.

## Geduld

5 Punkte (je 20 Geduld). Ein Nein kostet 1 Punkt bis 8 % Abstand, 2 bis 20 %, sonst 3; wer nicht nachgibt, zahlt 1 extra. Höchstens 0,5 % Abstand:
sie schlagen ein. Sind die Punkte weg: über 25 % Abstand stehen sie auf (Sperre wie beim Abbruch), sonst kommt ihr letztes Angebot.

## Die vier Züge

- **Nachfragen** (Zahlweise, Weiterverkauf, Spielraum, Tauschwunsch): die erste ist frei, danach 1 Punkt.
- **Druck machen:** einmal je Verhandlung; beim Verkauf mit zwei Bietern kostenlos („zwei Bieter ausspielen“).
- **Klub zahlt Gehalt bis Sommer** (nur Kauf, Gehalt je Spieltag, vor der Saisonmitte): der abgebende Klub trägt 50 % vom Wechsel bis Saisonende,
  gebucht je Spieltag als Klausel `gehalt_zuschuss`.
- **Tauschspieler:** zählt 0,95 × Mitte des sichtbaren Marktwerts (Scouting-Nebel), in beiden Richtungen gibt ihn der Käufer
  ab (`tauschAbgangPlayerId`). Chance je Spieler: beim Verkauf sinkt sie mit der Wichtigkeit im Kader der Gegenseite, beim Kauf steigt sie, je
  stärker er im Vergleich zu ihrem Kader ist. Gewürfelt wird mit derselben Zahl; ein Nein kostet 1 Punkt.

Klauseln und Raten sind die vorhandenen (`verhandlung.md`, `vertrags-punkte.md`); es gibt keine zweite Kauf-Rechnung. Gebucht wird wie bisher im
Transferfenster.
