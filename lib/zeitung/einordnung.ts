/**
 * EINORDNUNG EINES SPIELERS (Chris, 23.12.: „dass man so ein Gefühl für die Spieler bekommt und nicht einfach nur … ja, da ist
 * ein Name“). Fuer alle Zeitungsmeldungen, nicht nur Verletzungen, und auch fuer Spieler im Ausland. Nur oeffentliche Werte
 * aus gebuchten Ergebnissen: Einsaetze, PP, Raenge. Nie Eignung, Attribute, Potenzial, Vertrag oder Moral.
 */
import type { Auftritt, Saison } from "@/lib/zeitung/lage";
import { getLeagueOf } from "@/lib/season/league-split";
import { weltSpielerStand } from "@/lib/schatten/schatten-anzeige";

export type SpielerRolle = "leistungstraeger" | "stammkraft" | "ergaenzung";

export type SpielerEinordnung = {
  spielerId: string;
  /** Klub, fuer den er bis zu diesem Spieltag zuletzt angetreten ist, sonst sein Klub; im Ausland die Klub-Kennung der Welt. */
  klubId: string;
  ausland: boolean;
  rolle: SpielerRolle;
  /** Spieltage mit Einsatz und Spieltage seines Klubs (im Ausland: Einsaetze und die meisten Einsaetze im Klub). */
  einsaetze: number;
  klubSpieltage: number;
  /** PP der Saison (bei uns bis zum Spieltag, im Ausland der gewertete Stand). */
  pp: number;
  /** Nur wenn er gespielt hat. */
  rangImTeam: number | null;
  rangInLiga: number | null;
  /** Disziplin mit den meisten PP; im Ausland gibt es keine Aufschluesselung. */
  staerksteDisziplin: { id: string; pp: number } | null;
  /** Schnitt der letzten drei Einsatz-Spieltage gegen den Saisonschnitt (ab vier Einsatz-Spieltagen). */
  form: "stark" | "normal" | "schwach" | null;
  /** Mitspieler, der ihn am ehesten ersetzt: beste PP in seiner staerksten Disziplin, sonst insgesamt. Nur bei uns. */
  ersatzId: string | null;
};

/** Rolle aus Rang im Klub und Einsatzquote. */
export function rolleAus(rangImTeam: number | null, einsaetze: number, klubSpieltage: number): SpielerRolle {
  if (!einsaetze || rangImTeam == null) return "ergaenzung";
  if (rangImTeam <= 3 && einsaetze * 2 >= klubSpieltage) return "leistungstraeger";
  return einsaetze >= klubSpieltage * 0.6 ? "stammkraft" : "ergaenzung";
}

const rang = (summen: Map<string, number>, id: string) => {
  const eigen = summen.get(id);
  return eigen == null ? null : 1 + [...summen.values()].filter((v) => v > eigen).length;
};

const summiere = (auftritte: Auftritt[]) => {
  const aus = new Map<string, number>();
  for (const a of auftritte) aus.set(a.spielerId, (aus.get(a.spielerId) ?? 0) + a.pp);
  return aus;
};

function imAusland(saison: Saison, spielerId: string): SpielerEinordnung | null {
  const welt = saison.gameState.schattenWelt;
  const klub = welt?.teams.find((t) => t.spieler.some((v) => v.p === spielerId));
  if (!welt || !klub) return null;
  const stand = (id: string) => weltSpielerStand(saison.gameState, id);
  const eigen = stand(spielerId);
  const imKlub = klub.spieler.map((v) => ({ id: v.p, ...(stand(v.p) ?? { einsaetze: 0, pp: 0 }) }));
  const gespielt = (liste: Array<{ id: string; pp: number; einsaetze: number }>) => new Map(liste.filter((e) => e.einsaetze > 0).map((e) => [e.id, e.pp]));
  const liga = welt.teams
    .filter((t) => t.k === klub.k && t.liga === klub.liga)
    .flatMap((t) => t.spieler.map((v) => ({ id: v.p, ...(stand(v.p) ?? { einsaetze: 0, pp: 0 }) })));
  const rangImTeam = rang(gespielt(imKlub), spielerId);
  const einsaetze = eigen?.einsaetze ?? 0;
  const klubSpieltage = Math.max(0, ...imKlub.map((e) => e.einsaetze));
  return {
    spielerId,
    klubId: klub.id,
    ausland: true,
    rolle: rolleAus(rangImTeam, einsaetze, klubSpieltage),
    einsaetze,
    klubSpieltage,
    pp: eigen?.pp ?? 0,
    rangImTeam,
    rangInLiga: rang(gespielt(liga), spielerId),
    staerksteDisziplin: null,
    form: null,
    ersatzId: null,
  };
}

/** Wer ist das? Stand nach Spieltag `bisNr`. `null`, wenn er weder bei uns noch im Ausland einem Klub zuzuordnen ist. */
export function einordneSpieler(saison: Saison, spielerId: string, bisNr: number): SpielerEinordnung | null {
  const tage = saison.tage.filter((t) => t.nr <= bisNr);
  const eigene = tage.flatMap((t) => t.alleAuftritte.filter((a) => a.spielerId === spielerId).map((a) => ({ ...a, nr: t.nr })));
  const klubId = eigene[eigene.length - 1]?.klubId || saison.gameState.rosters.find((r) => r.playerId === spielerId)?.teamId;
  if (!klubId) return imAusland(saison, spielerId);

  const alle = tage.flatMap((t) => t.alleAuftritte);
  const imKlub = alle.filter((a) => a.klubId === klubId);
  const liga = getLeagueOf(saison.gameState, klubId);
  const inLiga = summiere(alle.filter((a) => getLeagueOf(saison.gameState, a.klubId) === liga));
  const teamSummen = summiere(imKlub);
  const einsatzTage = [...new Set(eigene.map((a) => a.nr))];
  const klubSpieltage = tage.filter((t) => t.alleAuftritte.some((a) => a.klubId === klubId)).length;
  const rangImTeam = rang(teamSummen, spielerId);

  const jeDisziplin = new Map<string, number>();
  for (const a of eigene) jeDisziplin.set(a.disziplinId, (jeDisziplin.get(a.disziplinId) ?? 0) + a.pp);
  const beste = [...jeDisziplin.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  const staerksteDisziplin = beste && beste[1] > 0 ? { id: beste[0], pp: beste[1] } : null;

  const pp = eigene.reduce((s, a) => s + a.pp, 0);
  let form: SpielerEinordnung["form"] = null;
  if (einsatzTage.length >= 4) {
    const letzte = new Set(einsatzTage.slice(-3));
    const zuletzt = eigene.filter((a) => letzte.has(a.nr)).reduce((s, a) => s + a.pp, 0) / letzte.size;
    const schnitt = pp / einsatzTage.length;
    form = schnitt <= 0 ? null : zuletzt >= schnitt * 1.2 ? "stark" : zuletzt <= schnitt * 0.8 ? "schwach" : "normal";
  }

  // Wer an diesem Spieltag noch ausfaellt, kann niemanden ersetzen.
  const fehlt = new Set(tage.flatMap((t) => t.verletzte.filter((v) => t.nr + v.spieltage >= bisNr + 1).map((v) => v.spielerId)));
  const kandidaten = imKlub.filter((a) => a.spielerId !== spielerId && !fehlt.has(a.spielerId));
  const dort = summiere(kandidaten.filter((a) => a.disziplinId === staerksteDisziplin?.id));
  const summen = dort.size ? dort : summiere(kandidaten);
  const ersatzId = [...summen.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null;

  return {
    spielerId,
    klubId,
    ausland: false,
    rolle: rolleAus(rangImTeam, einsatzTage.length, klubSpieltage),
    einsaetze: einsatzTage.length,
    klubSpieltage,
    pp,
    rangImTeam,
    rangInLiga: rang(inLiga, spielerId),
    staerksteDisziplin,
    form,
    ersatzId,
  };
}
