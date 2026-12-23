/**
 * DIE BEDARFSRUNDE (22.12., Stempel `kaufBedarf`, Doku `docs/regeln/kauf-bedarf.md`): jeder Klub geht seine Luecken durch (`bedarf.ts`) und versucht je Luecke
 * den am besten passenden Spieler zu bekommen. Keine feste Zahl an Kaeufen: wie viele es werden, folgt aus Luecken, Geld, Gehalt und Kaderplatz.
 * Dieselbe Runde fuer Angebote an unsere Spieler und fuer den Handel unter den Auslandsklubs; was "versuchen" heisst, bestimmt der Aufrufer.
 */
import { gmVonKlub } from "@/lib/schatten/auslands-gm";
import { bedarfVon, bedarfWert, ligaMedianKern, type Bedarf, type SpielerBild } from "@/lib/schatten/bedarf";
import type { FremdBild } from "@/lib/schatten/fremde-werte";
import type { SchattenTeam } from "@/lib/schatten/schatten-typen";

/** So viele der am besten Passenden fragt ein Klub je Luecke an, bevor er aufgibt (Rechenzeit). */
export const BEDARF_VERSUCHE = 40;

const istTopklub = (team: SchattenTeam) => team.liga === 1 && (team.k === "AUR" || team.k === "SOL");

export function bedarfsRunde(input: {
  teams: readonly SchattenTeam[];
  bild: FremdBild;
  /** Spieler, die ueberhaupt in Frage kommen. */
  ziele: readonly string[];
  /** Der Klub, wie er JETZT dasteht (er kann in dieser Runde schon gekauft oder verkauft haben). */
  aktuell: (klubId: string) => SchattenTeam;
  /** Prueft Verfuegbarkeit, Geld, Gehalt und Platz und haelt das Angebot bzw. den Kauf fest; `false`, wenn es mit diesem Spieler nicht geht. */
  versuche: (team: SchattenTeam, spielerId: string, bedarf: Bedarf) => boolean;
}): void {
  const kaderBild = (team: SchattenTeam): SpielerBild[] => team.spieler.flatMap((v) => input.bild(team.id, v.p) ?? []);
  const liga = new Map<string, SpielerBild[][]>();
  for (const team of input.teams) liga.set(`${team.k}-${team.liga}`, [...(liga.get(`${team.k}-${team.liga}`) ?? []), kaderBild(team)]);
  const median = new Map([...liga].map(([schluessel, kader]) => [schluessel, ligaMedianKern(kader)] as const));
  // Die Reichsten zuerst: sie bekommen die Besten.
  for (const { id: klubId } of [...input.teams].sort((a, b) => b.kasse - a.kasse || (a.id < b.id ? -1 : 1))) {
    const anfang = new Set(input.aktuell(klubId).spieler.map((v) => v.p));
    const start = input.aktuell(klubId);
    for (const bedarf of bedarfVon(kaderBild(start), median.get(`${start.k}-${start.liga}`)!, istTopklub(start), gmVonKlub(start))) {
      const team = input.aktuell(klubId);
      const kader = kaderBild(team);
      // Ein frueherer Kauf dieser Runde kann die Luecke schon geschlossen haben.
      if (bedarf.art === "spezialist" && kader.some((s) => !anfang.has(s.id) && s.kern[bedarf.kern] > bedarf.ab)) continue;
      const eigene = new Set(kader.map((s) => s.id));
      const passende = input.ziele
        .flatMap((id) => {
          if (eigene.has(id)) return [];
          const bild = input.bild(team.id, id);
          const wert = bild ? bedarfWert(bedarf, kader, bild) : null;
          return wert == null ? [] : [{ id, wert }];
        })
        .sort((a, b) => b.wert - a.wert || (a.id < b.id ? -1 : 1));
      for (const ziel of passende.slice(0, BEDARF_VERSUCHE)) {
        if (input.versuche(team, ziel.id, bedarf)) break;
      }
    }
  }
}
