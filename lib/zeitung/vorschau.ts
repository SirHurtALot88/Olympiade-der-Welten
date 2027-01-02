/**
 * VORSCHAU (Z14). 02.01. (Chris: „die spielen gegeneinander, da kann ich auch in den Spieltag gucken“): eine Ansetzung allein ist
 * keine Meldung. Gedruckt wird nur, wenn es einen Anlass gibt, den man nicht aus Tabelle und Spielplan liest: ein Wiedersehen, eine
 * Rechnung aus dieser Saison, der beste Mann fehlt oder kehrt zurueck. Gibt es keinen, bleibt der Platz der naechsten Meldung.
 * Nur Oeffentliches (Ergebnisse, Einsaetze, PP, Verletzungen, Wechsel).
 */
import { klub, zeile, type Kandidat, type Lage } from "@/lib/zeitung/baustein";
import type { Klub, Spieler } from "@/lib/zeitung/lage";
import { komma, satz, zahl } from "@/lib/zeitung/sprache";
import type { Text } from "@/lib/zeitung/typen";

type Anlass = { wert: number; art: "wiedersehen" | "ausfall" | "rueckkehr" | "rechnung"; titel: Text; text: Text; klubs: [string, string]; spieler: string[] };

const pkt = (n: number) => (Number.isInteger(n) ? zahl(n) : komma(n, 1));

/** PP der Saison je Spieler und Klub bis Spieltag `nr`. */
function ppJe(lage: Lage) {
  const je = new Map<string, Map<string, number>>();
  for (const t of lage.saison.tage) {
    if (t.nr > lage.nr) break;
    for (const a of t.alleAuftritte) {
      const m = je.get(a.klubId) ?? new Map<string, number>();
      m.set(a.spielerId, (m.get(a.spielerId) ?? 0) + a.pp);
      je.set(a.klubId, m);
    }
  }
  return je;
}

/** Bis einschliesslich welchem Spieltag ein Spieler fehlt (nur diese Saison). */
function ausBis(lage: Lage) {
  const gs = lage.saison.gameState;
  const bis = new Map<string, number>();
  for (const e of gs.seasonState.injuryEvents ?? []) {
    if (e.seasonId !== gs.season.id || e.result !== "injured") continue;
    const tag = gs.season.matchdayIds.indexOf(e.matchdayId) + 1;
    if (tag < 1 || tag > lage.nr) continue;
    const ende = (e.unavailableUntil ? gs.season.matchdayIds.indexOf(e.unavailableUntil) + 1 : 0) || tag + (e.unavailableForMatchdays ?? 1);
    if (ende > (bis.get(e.playerId) ?? 0)) bis.set(e.playerId, ende);
  }
  return bis;
}

export function anlaesse(lage: Lage, H: Klub, G: Klub): Anlass[] {
  const aus: Anlass[] = [];
  const klubs: [string, string] = [H.id, G.id];
  const pp = ppJe(lage);
  const bis = ausBis(lage);
  const kader = lage.saison.gameState.rosters;
  const name = (p: Spieler) => p.n;

  for (const [K, A] of [[H, G], [G, H]] as const) {
    // Wiedersehen: wer heute bei K ist und in dieser Saison noch fuer A antrat.
    const alte = kader
      .filter((r) => r.teamId === K.id && (pp.get(A.id)?.get(r.playerId) ?? 0) > 0)
      .sort((a, b) => pp.get(A.id)!.get(b.playerId)! - pp.get(A.id)!.get(a.playerId)!);
    const alt = alte[0] ? lage.saison.spieler(alte[0].playerId) : null;
    if (alt)
      aus.push({
        wert: 100,
        art: "wiedersehen",
        klubs,
        spieler: [alt.id],
        titel: satz`${name(alt)} trifft auf den alten Klub.`,
        text: satz`${name(alt)} hat in dieser Saison noch für ${A.akk} gepunktet (${pkt(pp.get(A.id)!.get(alt.id)!)} PP) und steht jetzt bei ${K.dat}.`,
      });

    // Der beste Mann des Klubs fehlt oder kehrt zurueck.
    const beste = [...(pp.get(K.id) ?? [])].sort((a, b) => b[1] - a[1])[0];
    const B = beste && kader.some((r) => r.playerId === beste[0] && r.teamId === K.id) ? lage.saison.spieler(beste[0]) : null;
    if (B && beste) {
      const ende = bis.get(B.id) ?? 0;
      if (ende > lage.nr)
        aus.push({
          wert: 90,
          art: "ausfall",
          klubs,
          spieler: [B.id],
          titel: satz`${K.Nom} ${K.v("muss", "müssen")} ${A.bei} ohne ${name(B)} ran.`,
          text: satz`${name(B)} ist mit ${pkt(beste[1])} PP bisher der Beste bei ${K.dat} und fehlt verletzt.`,
        });
      else if (ende === lage.nr && ende > 0)
        aus.push({
          wert: 70,
          art: "rueckkehr",
          klubs,
          spieler: [B.id],
          titel: satz`${name(B)} ist rechtzeitig zurück.`,
          text: satz`Nach der Verletzungspause kann ${K.nom} gegen ${A.akk} wieder mit ${name(B)} planen, mit ${pkt(beste[1])} PP bisher die Nummer eins im Klub.`,
        });
    }
  }

  // Rechnung aus dieser Saison: nur knapp, unentschieden oder gegen die heutige Reihenfolge.
  const frueher = lage.saison.tage
    .filter((t) => t.nr <= lage.nr)
    .flatMap((t) => t.paarungen.map((p) => ({ ...p, nr: t.nr })))
    .filter((p) => (p.a === H.id && p.b === G.id) || (p.a === G.id && p.b === H.id))
    .pop();
  if (frueher) {
    const [h, g] = frueher.a === H.id ? [frueher.punkteA, frueher.punkteB] : [frueher.punkteB, frueher.punkteA];
    if (h === g)
      aus.push({ wert: 60, art: "rechnung", klubs, spieler: [], titel: satz`Das ${pkt(h)}:${pkt(g)} ist noch offen.`, text: satz`Am Spieltag ${frueher.nr} trennten sich ${H.nom} und ${G.nom} ${pkt(h)}:${pkt(g)}. Jetzt steht das Wiedersehen an.` });
    else {
      const [W, L, sw, sl] = h > g ? ([H, G, h, g] as const) : ([G, H, g, h] as const);
      const ueberraschend = (zeile(lage, L.id)?.rang ?? 99) < (zeile(lage, W.id)?.rang ?? 99);
      if (sw - sl <= 1 || ueberraschend)
        aus.push({
          wert: ueberraschend ? 80 : 55,
          art: "rechnung",
          klubs,
          spieler: [],
          titel: satz`${L.Nom} ${L.v("will", "wollen")} das ${pkt(sl)}:${pkt(sw)} wettmachen.`,
          text: satz`Am Spieltag ${frueher.nr} verlor ${L.nom} ${pkt(sl)}:${pkt(sw)} gegen ${W.akk}${ueberraschend ? `, obwohl ${L.nom} in der Tabelle besser dasteht` : ", denkbar knapp"}.`,
        });
    }
  }
  return aus;
}

export function z14(lage: Lage): Kandidat[] {
  const matchdayId = lage.saison.gameState.season.matchdayIds[lage.nr];
  if (!matchdayId) return [];
  const spiele = lage.saison.gameState.seasonState.schedule.filter((f) => f.matchdayId === matchdayId && lage.saison.klubs.has(f.homeTeamId));
  const alle = spiele.flatMap((f) => {
    const H = klub(lage, f.homeTeamId);
    const G = klub(lage, f.awayTeamId);
    return anlaesse(lage, H, G).map((a) => ({ ...a, wert: a.wert + (H.mensch || G.mensch ? 15 : 0), H, G }));
  });
  const a = alle.sort((x, y) => y.wert - x.wert)[0];
  if (!a) return [];
  const plan = lage.saison.gameState.seasonState.disciplineSchedule?.find((s) => s.matchdayId === matchdayId);
  const dz = [plan?.discipline1?.disciplineId, plan?.discipline2?.disciplineId].filter((d): d is string => Boolean(d)).map((d) => lage.saison.disziplinName(d).name).join(" und ");
  return [
    {
      z: "Z14",
      rubrik: `Vorschau auf Spieltag ${lage.nr + 1}`,
      plaetze: ["F", "G"],
      punkte: 34,
      klubs: a.klubs,
      spieler: a.spieler,
      baue: () => ({
        titel: a.titel,
        text: [a.text],
        fakten: [
          { feld: "Nächstes Spiel", wert: `Spieltag ${lage.nr + 1}${dz ? ` (${dz})` : ""}: ${a.H.name} gegen ${a.G.name}` },
          { feld: "Anlass", wert: a.art },
        ],
      }),
    },
  ];
}
