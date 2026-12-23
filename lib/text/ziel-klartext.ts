/**
 * Saisonziele nennen die vier Achsen im Spielstand mit Kürzeln („SPE-Achse“, „Power Top 8“). Nur für die Anzeige
 * werden daraus die Disziplin-Gruppen in Worten; gespeichert und gebucht wird unverändert.
 */
const GRUPPE: Record<string, string> = {
  POW: "Kraft",
  Power: "Kraft",
  SPE: "Tempo",
  Speed: "Tempo",
  MEN: "Mental",
  Mental: "Mental",
  SOC: "Sozial",
  Social: "Sozial",
};

export function zielKlartext(text: string): string {
  return text
    .replace(/über deine (POW|SPE|MEN|SOC)-Achse/g, (_, a: string) => `in deinen ${GRUPPE[a]}-Disziplinen`)
    .replace(/(POW|SPE|MEN|SOC)-Achse stark abschlie(?:ss|ß)en/g, (_, a: string) => `Stark in den ${GRUPPE[a]}-Disziplinen abschneiden`)
    .replace(/\b(Power|Speed|Mental|Social) Top (\d+)/g, (_, a: string, n: string) => `${GRUPPE[a]}-Disziplinen: Top ${n}`)
    .replace(/Alle Achsen obere H(?:ae|ä)lfte/g, "In allen vier Disziplin-Gruppen obere Hälfte")
    .replace(/auf dieser Achse/g, "in diesen Disziplinen")
    .replace(/\b(POW|SPE|MEN|SOC)-(?:Achse|Spezialisten)\b/g, (treffer: string, a: string) => `${GRUPPE[a]}-${treffer.endsWith("Spezialisten") ? "Spezialisten" : "Disziplinen"}`);
}
