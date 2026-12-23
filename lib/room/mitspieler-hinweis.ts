/** Der Hinweis „Mitspieler hat etwas getan“ in Worten, die man im Spiel versteht (statt Ereignis- und Ansichtsschlüsseln). */

const BEREICH: Record<string, string> = {
  home: "Übersicht",
  team: "Kader",
  contracts: "Verträge",
  market: "Transfermarkt",
  transfermarkt: "Transfermarkt",
  lineup: "Einsatzliste",
  arena: "Arena",
  matchday: "Spieltag",
  season: "Saison",
  standings: "Tabelle",
  history: "Historie",
  draft: "Draft",
  inbox: "Postfach",
  facilities: "Gebäude",
  training: "Training",
  scouting: "Scouting",
  sponsor: "Sponsoren",
  finances: "Finanzen",
  credits: "Kredite",
  marketing: "Marketing",
  ausruestung: "Ausrüstung",
  teamSettings: "Team-Einstellungen",
  saisonFeier: "Saisonfeier",
};

export function mitspielerAktionText(ereignis: string, ansichten: readonly string[]): string {
  if (ereignis === "matchday_applied") return "Spieltag gewertet";
  if (ereignis === "lineup_updated") return "Aufstellung bestätigt";
  if (ereignis === "transfer_completed") return "Transfer abgeschlossen";
  if (ansichten.includes("draft")) return "im Draft weitergemacht";
  return "etwas geändert";
}

export function mitspielerBereicheText(ansichten: readonly string[]): string {
  const namen = [...new Set(ansichten.map((ansicht) => BEREICH[ansicht]).filter(Boolean))];
  return namen.length > 0 ? `Neu geladen: ${namen.join(", ")}` : "Der Spielstand wurde neu geladen.";
}
