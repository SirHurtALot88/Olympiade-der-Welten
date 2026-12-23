/**
 * DIE FUELLREGEL (Abschnitt 9.3): sammeln, bewerten, Aufmacher zuerst, Abwechslung, nie leer, eine Zeitung je Liga.
 * Die Ausgabe wird nicht gespeichert: sie entsteht bei jedem Aufruf gleich aus den gebuchten Zahlen. Die Ausgaben davor werden
 * mitgerechnet, damit kein Baustein zweimal hintereinander am selben Platz steht.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { alsKlartext, fassungsWahl, type Kandidat, type Lage, type Vorgeschichte } from "@/lib/zeitung/baustein";
import { buntKandidaten, z57 } from "@/lib/zeitung/bausteine-bunt";
import { sonderKandidaten } from "@/lib/zeitung/bausteine-sonder";
import { sportKandidaten } from "@/lib/zeitung/bausteine-sport";
import { ladeSaison, tabelle, type Saison, type Tag } from "@/lib/zeitung/lage";
import { streu } from "@/lib/zeitung/sprache";
import type { Ausgabe, AusgabeArt, Meldung, Platz } from "@/lib/zeitung/typen";

/** Reihenfolge des Fuellens: Tabelle, Aufmacher, Mitte, Kasten, Geruechte, Welt, Kurz notiert. */
const FOLGE: Platz[] = ["B", "A", "C", "C", "C", "F", "D", "D", "E", "E", "G", "G"];

type Wahl = { k: Kandidat; platz: Platz; fest?: boolean };

/** Was in den Sonderausgaben sicher steht, wenn es etwas zu melden gibt. Der Rest fuellt sich wie gewohnt. */
const PFLICHT: Record<AusgabeArt, Array<[Platz, string]>> = {
  normal: [],
  halbzeit: [["A", "Z16"], ["B", "Z01"], ["C", "Z15"], ["C", "Z30"], ["F", "Z33"], ["G", "Z58"]],
  saisonende: [["A", "Z16"], ["B", "Z01"], ["C", "Z25"], ["C", "Z10"], ["C", "Z15"], ["E", "Z49"], ["F", "Z59"], ["G", "Z56"], ["G", "Z18"]],
};

export function ausgabeArt(saison: Pick<Saison, "halbzeit" | "letzterSpieltag">, nr: number): AusgabeArt {
  return nr === saison.letzterSpieltag ? "saisonende" : nr === saison.halbzeit ? "halbzeit" : "normal";
}

function baueLage(saison: Saison, tag: Tag, vorher8: Vorgeschichte): Lage {
  const i = saison.tage.indexOf(tag);
  const davor = i > 0 ? saison.tage[i - 1]! : null;
  return {
    saison,
    tag,
    nr: tag.nr,
    tabelle: tabelle(saison, saison.klubs, tag.nr),
    vorher: davor ? tabelle(saison, saison.klubs, davor.nr) : null,
    w: fassungsWahl(saison.saveId, saison.nummer, tag.nr, vorher8.texte),
    vorher8,
    art: ausgabeArt(saison, tag.nr),
  };
}

function fuelle(lage: Lage, vorige: ReadonlyMap<string, Platz>): Wahl[] {
  const andere = tabelle(lage.saison, lage.saison.andere, lage.nr);
  const alle = [...sportKandidaten(lage, andere), ...buntKandidaten(lage), ...sonderKandidaten(lage)];
  const gewaehlt: Wahl[] = [];
  const offeneSlots = [...FOLGE];
  for (const [platz, z] of PFLICHT[lage.art]) {
    const k = alle.find((c) => c.z === z && c.plaetze.includes(platz) && !gewaehlt.some((g) => g.k === c));
    if (!k) continue;
    gewaehlt.push({ k, platz, fest: true });
    offeneSlots.splice(offeneSlots.indexOf(platz), 1);
  }
  const zMal = () => new Set(gewaehlt.map((g) => g.k.z));
  const zuOft = (k: Kandidat, ohne?: Wahl) => {
    const rest = gewaehlt.filter((g) => g !== ohne);
    return (
      k.klubs.some((id) => rest.filter((g) => g.platz !== "B" && g.k.klubs.includes(id)).length >= 2) ||
      k.spieler.some((id) => rest.filter((g) => g.k.spieler.includes(id)).length >= 2)
    );
  };
  const wert = (k: Kandidat) => k.punkte + (streu(`${lage.saison.saveId}:${k.z}:${lage.nr}`) % 16) - (vorige.has(k.z) ? 14 : 0);
  for (const platz of offeneSlots) {
    const benutzt = zMal();
    const offen = alle.filter((k) => k.plaetze.includes(platz) && !benutzt.has(k.z) && !zuOft(k));
    if (platz === "G" && !benutzt.has("Z57")) {
      const anzeige = z57(lage, new Map(gewaehlt.map((g) => [g.k.z, g.k.klubs])));
      if (anzeige) offen.push(anzeige);
    }
    const frisch = platz === "B" ? offen : offen.filter((k) => vorige.get(k.z) !== platz);
    const beste = (frisch.length ? frisch : offen).sort((a, b) => wert(b) - wert(a))[0];
    if (beste) gewaehlt.push({ k: beste, platz });
  }
  // Jede Ausgabe hat mindestens eine Meldung ueber jeden Klub eines Menschen in dieser Liga.
  for (const k of [...lage.saison.klubs.values()].filter((x) => x.mensch)) {
    if (gewaehlt.some((g) => g.platz !== "B" && g.k.klubs.includes(k.id))) continue;
    const tausch = gewaehlt
      .filter((g) => !g.fest && (g.platz === "C" || g.platz === "G") && !g.k.klubs.some((id) => lage.saison.klubs.get(id)?.mensch))
      .sort((a, b) => wert(a.k) - wert(b.k));
    for (const alt of tausch) {
      const benutzt = zMal();
      const neu = alle
        .filter((c) => c.klubs.includes(k.id) && c.plaetze.includes(alt.platz) && (!benutzt.has(c.z) || c.z === alt.k.z) && !zuOft(c, alt))
        .sort((a, b) => Number(vorige.get(a.z) === alt.platz) - Number(vorige.get(b.z) === alt.platz) || wert(b) - wert(a))[0];
      if (neu) {
        gewaehlt[gewaehlt.indexOf(alt)] = { k: neu, platz: alt.platz };
        break;
      }
    }
  }
  return gewaehlt;
}

/** Alles Lesbare einer Meldung: damit merkt sich die naechste Ausgabe, was schon dastand. */
function lesetext(m: Meldung): string {
  return [m.titel, m.unter, ...m.text, m.zitat?.text].map(alsKlartext).join("\n");
}

export function baueAusgabe(gameState: GameState, input: { saveId: string; teamId: string | null; nr?: number | null }): Ausgabe {
  const saison = ladeSaison(gameState, input);
  const verfuegbar = saison.tage.map((t) => t.nr);
  const nr = input.nr != null && verfuegbar.includes(input.nr) ? input.nr : (verfuegbar[verfuegbar.length - 1] ?? 0);
  let vorige = new Map<string, Platz>();
  const vorher8: Vorgeschichte = { texte: [], geruechte: [] };
  let meldungen: Meldung[] = [];
  for (const tag of saison.tage) {
    if (tag.nr > nr) break;
    const wahl = fuelle(baueLage(saison, tag, vorher8), vorige);
    vorige = new Map(wahl.map((g) => [g.k.z, g.platz]));
    meldungen = wahl.map(({ k, platz }) => ({
      ...k.baue(platz),
      z: k.z,
      platz,
      rubrik: platz === "A" ? `Aufmacher · ${k.rubrik}` : k.rubrik,
      klubs: k.klubs,
      spieler: k.spieler,
    }));
    vorher8.texte = [...vorher8.texte, meldungen.map(lesetext).join("\n")].slice(-8);
    const geruechte = meldungen.filter((m) => m.z === "Z31").map((m) => ({ klubId: m.klubs[0]!, spielerId: m.spieler[0]! }));
    vorher8.geruechte = [...vorher8.geruechte, geruechte].slice(-8);
  }
  const art = ausgabeArt(saison, nr);
  return { art, halbzeit: saison.halbzeit, nummer: nr + 1, saison: saison.nummer, spieltag: nr, liga: saison.liga, verfuegbar, meldungen };
}
