/**
 * KREDITE DER AUSLANDSKLUBS (22.12., Stempel `kaderSicherung`), reiner Teil: Restschuld, Jahresraten und Bedienung am Jahresabschluss.
 * Die Konditionen (Zins, Annuitaet, Laufzeit) sind unsere Bankkonditionen und werden beim Aufnehmen gerechnet (`schatten-kader-sicherung.ts`).
 * Ein Auslandsklub bucht einmal im Jahr, darum ist die Rate eine Jahresrate.
 */
import { bucheKonto } from "./kontobuch";
import type { KlubDarlehenBuchung, SchattenTeam } from "./schatten-typen";

const rund = (wert: number): number => Math.round(wert * 100) / 100;

export function schattenRestschuld(team: Pick<SchattenTeam, "kredite">): number {
  return rund((team.kredite ?? []).reduce((a, k) => a + k.rest, 0));
}

/** Was der Klub in diesem Jahr an Zins und Tilgung zahlen muss. */
export function schattenJahresRaten(team: Pick<SchattenTeam, "kredite">): number {
  return rund((team.kredite ?? []).reduce((a, k) => a + (k.raten <= 1 ? k.rest * (1 + k.zins) : k.rate), 0));
}

/** Auf 0,1 gerundet: in dieser Stufung fuehrt unser Kontoauszug, so gehen Zahlungen an unser Team auf beiden Seiten auf. */
const zehntel = (wert: number): number => Math.round(wert * 10) / 10;

/**
 * Zahlt je Kredit die Jahresrate aus der Kasse (die letzte Rate den ganzen Rest). Aendert `team` an Ort und Stelle.
 * Rueckgabe: was davon an eines unserer Teams geht (Stempel `geldverleiher`), noch zu buchen.
 */
export function bedieneKredite(team: SchattenTeam, saison = 0): KlubDarlehenBuchung[] {
  const anUns: KlubDarlehenBuchung[] = [];
  if (!team.kredite?.length) return anUns;
  const offen: NonNullable<SchattenTeam["kredite"]> = [];
  for (const kredit of team.kredite) {
    const stufe = kredit.geber ? zehntel : rund;
    const zins = stufe(kredit.rest * kredit.zins);
    const tilgung = kredit.raten <= 1 ? kredit.rest : Math.min(kredit.rest, Math.max(0, stufe(kredit.rate - zins)));
    if (kredit.geber) {
      const gegen = { gegenpartei: `uns:${kredit.geber}` };
      bucheKonto(team.id, "klubkredit_zins", -zins, gegen);
      bucheKonto(team.id, "klubkredit_tilgung", -tilgung, gegen);
      if (zins > 0) anUns.push({ geber: kredit.geber, klub: team.id, art: "zins", betrag: zins, saison });
      if (tilgung > 0) anUns.push({ geber: kredit.geber, klub: team.id, art: "tilgung", betrag: tilgung, saison });
    } else {
      bucheKonto(team.id, "kredit_zins", -zins);
      bucheKonto(team.id, "kredit_tilgung", -tilgung);
    }
    team.kasse = rund(team.kasse - zins - tilgung);
    const rest = rund(kredit.rest - tilgung);
    if (rest > 0) offen.push({ ...kredit, rest, raten: kredit.raten - 1 });
  }
  if (offen.length > 0) team.kredite = offen;
  else delete team.kredite;
  return anUns;
}
