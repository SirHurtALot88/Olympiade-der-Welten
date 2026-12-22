/**
 * KREDITE DER AUSLANDSKLUBS (22.12., Stempel `kaderSicherung`), reiner Teil: Restschuld, Jahresraten und Bedienung am Jahresabschluss.
 * Die Konditionen (Zins, Annuitaet, Laufzeit) sind unsere Bankkonditionen und werden beim Aufnehmen gerechnet (`schatten-kader-sicherung.ts`).
 * Ein Auslandsklub bucht einmal im Jahr, darum ist die Rate eine Jahresrate.
 */
import { bucheKonto } from "./kontobuch";
import type { SchattenTeam } from "./schatten-typen";

const rund = (wert: number): number => Math.round(wert * 100) / 100;

export function schattenRestschuld(team: Pick<SchattenTeam, "kredite">): number {
  return rund((team.kredite ?? []).reduce((a, k) => a + k.rest, 0));
}

/** Was der Klub in diesem Jahr an Zins und Tilgung zahlen muss. */
export function schattenJahresRaten(team: Pick<SchattenTeam, "kredite">): number {
  return rund((team.kredite ?? []).reduce((a, k) => a + (k.raten <= 1 ? k.rest * (1 + k.zins) : k.rate), 0));
}

/** Zahlt je Kredit die Jahresrate aus der Kasse (die letzte Rate den ganzen Rest). Aendert `team` an Ort und Stelle. */
export function bedieneKredite(team: SchattenTeam): void {
  if (!team.kredite?.length) return;
  const offen: NonNullable<SchattenTeam["kredite"]> = [];
  for (const kredit of team.kredite) {
    const zins = rund(kredit.rest * kredit.zins);
    const tilgung = kredit.raten <= 1 ? kredit.rest : Math.min(kredit.rest, Math.max(0, rund(kredit.rate - zins)));
    bucheKonto(team.id, "kredit_zins", -zins);
    bucheKonto(team.id, "kredit_tilgung", -tilgung);
    team.kasse = rund(team.kasse - zins - tilgung);
    const rest = rund(kredit.rest - tilgung);
    if (rest > 0) offen.push({ ...kredit, rest, raten: kredit.raten - 1 });
  }
  if (offen.length > 0) team.kredite = offen;
  else delete team.kredite;
}
