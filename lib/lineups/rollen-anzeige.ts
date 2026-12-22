/**
 * Deutsche Anzeigenamen der Slot-Rollen (Chris 21.12., `docs/design/einsatzliste-neu-21-12.md`). Die Namen in
 * `matchday-slot-roles.ts` und im Motor bleiben englisch (Kennungen), hier steht nur, was der Spieler liest.
 * Bisher Zeitfahren und Schach; die übrigen Disziplinen folgen mit dem Umbau der Einsatzliste.
 */
const ROLLEN_DEUTSCH: Record<string, string> = {
  Pacer: "Tempomacher",
  "Line Reader": "Linienleser",
  "Aero Drive": "Windbrecher",
  "Split Control": "Zeitwächter",
  "Risk Segment": "Risikofahrer",
  "Finish Kick": "Schlussspurt",
  "Opening Prep": "Eröffnung",
  "Pattern Read": "Mustererkenner",
  "Clock Pressure": "Zeitdruck",
  "Calculation Core": "Variantenrechner",
  "Endgame Anchor": "Endspiel-Anker",
};

export function rollenName(label: string): string {
  return ROLLEN_DEUTSCH[label] ?? label;
}
