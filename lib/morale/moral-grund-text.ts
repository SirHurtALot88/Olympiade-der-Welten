/**
 * MORALGRUND IN VERSTAENDLICHEM DEUTSCH, NUR ANZEIGE.
 *
 * Gebuchte Gruende tragen im Spielstand den Text, den die Regel damals geschrieben hat (aeltere Staende: „erfuellt“, „Season“, „Traits“).
 * Gespeichert wird nichts neu: diese Funktion uebersetzt nur beim Zeigen, je `reasonId`. Unbekannte Gruende bleiben, wie sie sind.
 */

/** Feste Gruende: ein Satz je Schluessel. Zeilen mit Namen oder Zahlen (Kapitaen, Forderungen, Team-Stimmung) stehen unten. */
const TEXT: Readonly<Record<string, string>> = {
  ambition_match: "Ehrgeiz passt zum Anspruch des Teams",
  depth_not_used: "Als Ergänzung im Kader, aber ohne Einsatz",
  elite_personal_performance: "Spielt eine starke Saison",
  good_personal_performance: "Bringt sportlich Leistung",
  strong_pps_rank: "Sammelt in dieser Saison viele Punkte",
  good_pps_rank: "Sammelt in dieser Saison ordentlich Punkte",
  poor_personal_performance: "Die eigene Saison läuft schwach",
  good_team_chemistry: "Passt gut ins Team",
  negative_team_fit: "Passt schlecht ins Team",
  hard_training_load: "Hartes Training",
  light_training_load: "Leichtes Training",
  harmony_trait_friction: "Wesenszüge stören die Harmonie",
  manners_trait_friction: "Wesenszüge passen nicht zum guten Ton",
  strict_harmony_profile: "Das strenge Team stört sich am Ego",
  relative_role_fulfilled: "Die Rolle passt zur Stärke",
  stable_positive_traits: "Gute Wesenszüge",
  volatile_negative_traits: "Schwierige Wesenszüge",
  star_not_used: "Stammplatz zugesagt, aber nie gespielt",
  team_axis_fit: "Stärken passen zum Stil des Teams",
  team_axis_mismatch: "Stärken passen nicht zum Stil des Teams",
  team_captain_role_boost: "Trägt die Kapitänsbinde",
  team_captain_morale_buffer: "Der Kapitän fängt Ärger ab",
  team_success: "Das Team ist stark",
  team_title_contender: "Das Team spielt um den Titel",
  team_underperforming: "Das Team bleibt hinter den Erwartungen",
  underpaid_vs_expectation: "Verdient weniger als erwartet",
  well_paid: "Fühlt sich gut bezahlt",
};

export function moralGrundText(reasonId: string, label: string): string {
  const fest = TEXT[reasonId];
  if (fest) return fest;
  const stimmung = reasonId === "team_stimmung_wuensche" ? label.match(/(\d+) von (\d+)/) : null;
  if (stimmung) return `Trainingswünsche im Team: ${stimmung[1]} von ${stimmung[2]} erfüllt`;
  const einsaetze = reasonId.startsWith("player_demand_pressure_appearances") ? label.match(/(\d+)\/(\d+) Eins/) : null;
  if (einsaetze) return `Wartet auf Einsätze: ${einsaetze[1]} von ${einsaetze[2]}`;
  return label.replace("erfuellt", "erfüllt").replace("Kapitaen", "Kapitän").replace("Traegt", "Trägt");
}
