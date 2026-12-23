/**
 * ERINNERUNGSFOTOS BAUEN (29.11., docs/design/saisonende-feier-bau-29-11.md, Aufstellungsregel "v1" aus dem Mockup
 * `public/mockups/saisonende-feier-29-11.html`). Rein, ohne React, ohne Zufall: dieselbe Eingabe ergibt immer denselben Datensatz.
 *
 * WER BEKOMMT EIN FOTO (Chris, 29.11.: „Der Meister bekommt das Foto … fehlende Figuren werden jetzt erstmal noch nicht ergaenzt"):
 *   1. Siegerehrung Liga 1 und Siegerehrung Liga 2: der Meister mit dem GANZEN Kader und Pokal bzw. Schale, Platz 2 und 3 links und
 *      rechts als Abordnung der fuenf PP-besten Spieler.
 *   2. Mannschaftsfoto JEDES menschlichen Teams (Chris, Franky, Ramona), egal auf welchem Platz. KI-Teams haben nur ihre Siegerehrung.
 *
 * FIGUREN: Es wird nichts nachbestellt. Wer keine PixelLab-Figur hat, steht als Portrait-Aufsteller im Bild; der Datensatz haelt nur den
 * Slug und den Platz fest, beim ZEICHNEN gilt der aktuelle Figuren-Index. Die Aufstellung (vorn kleine Figuren und Aufsteller, hinten
 * grosse Figuren) rechnet mit dem Index von HEUTE und friert die Plaetze ein.
 */
import { aufAbErgebnis } from "@/lib/season/auf-abstieg";
import { LEAGUE_SIZE } from "@/lib/season/league-split";
import type { LeagueMovementPlayoffRecord } from "@/lib/data/olyDataTypes";
import fussabdruckJson from "@/data/generated/figuren-fussabdruck.json";
import { getFigurSpriteBySlug } from "@/lib/data/figurenSprites";
import type {
  ErinnerungsFigur,
  ErinnerungsFoto,
  ErinnerungsGruppe,
  ErinnerungsRequisit,
  FeierKaderSpieler,
  FeierTabellenZeile,
} from "@/lib/feier/feier-typen";

/** `[Canvas, links, oben, rechts, unten]` der Standpose in Quellpixeln (`scripts/baue-figuren-fussabdruck.py`). */
export type FigurFussabdruck = readonly [number, number, number, number, number];

const FUSSABDRUECKE = fussabdruckJson as unknown as Record<string, FigurFussabdruck>;

/** Namensteil der Spieler-ID: `player-0001-umbros` -> `umbros`. Passt eine ID nicht, gilt sie selbst (klein geschrieben). */
export function slugVonSpielerId(playerId: string): string {
  const treffer = playerId.toLowerCase().match(/^player-\d+-(.+)$/);
  return treffer ? treffer[1]! : playerId.toLowerCase();
}

/** Der Fussabdruck der Standpose, wenn es heute eine Figur zu diesem Slug gibt; sonst `null` (Aufsteller). */
export function figurFussabdruck(slug: string): FigurFussabdruck | null {
  if (!getFigurSpriteBySlug(slug)) return null;
  return FUSSABDRUECKE[slug] ?? null;
}

const runde1 = (x: number) => Math.round(x * 10) / 10;

type Eintrag = { sp: FeierKaderSpieler; slug: string; bx: FigurFussabdruck | null };

/** Vorn: kleine Figuren, dann Aufsteller (hoechstens die Haelfte des Kaders). Hinten: grosse Figuren (Canvas ab 128) und der Rest. */
function reihen(pl: Eintrag[], maxHinten: number): [Eintrag[], Eintrag[]] {
  const klein = pl.filter((p) => p.bx && p.bx[0] < 128);
  const auf = pl.filter((p) => !p.bx);
  const gross = pl.filter((p) => p.bx && p.bx[0] >= 128);
  const kand = klein.concat(auf);
  const nV = Math.min(kand.length, Math.ceil(pl.length / 2));
  let vorn = kand.slice(0, nV);
  const hinten = gross.concat(kand.slice(nV));
  while (hinten.length > maxHinten) vorn.push(hinten.pop()!);
  if (!vorn.length && hinten.length > 3) vorn = hinten.splice(Math.ceil(hinten.length / 2));
  return [vorn, hinten];
}

/** Mitte zuerst: der PP-Beste steht in der Mitte, die anderen abwechselnd nach aussen (links vor rechts). */
function mitteZuerst(off: number[]): number[] {
  return off
    .map((o, i) => [Math.abs(o), o, i] as const)
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])
    .map((x) => x[1]);
}

type AufstellungOpt = { cx: number; dx: number; breite: number; yV: number; yH: number; luecke?: number; maxHinten?: number };

function stelleAuf(pl: Eintrag[], o: AufstellungOpt): ErinnerungsFigur[] {
  const [vorn, hinten] = reihen(pl, o.maxHinten ?? 9);
  const fig: ErinnerungsFigur[] = [];
  let offV = vorn.map((_, i) => {
    if (!o.luecke) return (i - (vorn.length - 1) / 2) * o.dx;
    const li = Math.ceil(vorn.length / 2);
    return i < li ? -(o.luecke + o.dx * i) : o.luecke + o.dx * (i - li);
  });
  const dxH = hinten.length > 1 ? Math.min(o.dx, o.breite / (hinten.length - 1)) : o.dx;
  let offH = hinten.map((_, i) => (i - (hinten.length - 1) / 2) * dxH);
  // Reihen auf Luecke: stehen beide Reihen gleich, rueckt jede um ein Viertel zur Seite.
  if (!o.luecke && vorn.length && hinten.length && vorn.length % 2 === hinten.length % 2) {
    offV = offV.map((x) => x - o.dx / 4);
    offH = offH.map((x) => x + dxH / 4);
  }
  const punkt = (p: Eintrag, x: number, y: number, r: 0 | 1): ErinnerungsFigur => {
    const f: ErinnerungsFigur = { s: p.slug, n: p.sp.name, pp: runde1(p.sp.pp), e: p.sp.einsaetze, x: runde1(o.cx + x), y, r };
    if (p.sp.portraitStamm && p.sp.portraitStamm !== p.slug) f.p = p.sp.portraitStamm;
    return f;
  };
  mitteZuerst(offV).forEach((x, i) => fig.push(punkt(vorn[i]!, x, o.yV, 0)));
  mitteZuerst(offH).forEach((x, i) => fig.push(punkt(hinten[i]!, x, o.yH, 1)));
  return fig;
}

function alsEintraege(kader: readonly FeierKaderSpieler[]): Eintrag[] {
  return [...kader]
    .sort((a, b) => b.pp - a.pp || a.name.localeCompare(b.name, "de") || a.playerId.localeCompare(b.playerId))
    .map((sp) => {
      const slug = slugVonSpielerId(sp.playerId);
      return { sp, slug, bx: figurFussabdruck(slug) };
    });
}

const STUFE = ["gold", "silber", "bronze"] as const;
const pokal = (liga: number) => (liga === 1 ? "feier/pokal-liga1" : "feier/schale-liga2");

export type ErinnerungsfotoEingabe = {
  saison: string;
  nr: number | null;
  tabelle: readonly FeierTabellenZeile[];
  kader: (teamId: string) => readonly FeierKaderSpieler[];
  /** Menschliche Teams in fester Reihenfolge (jedes bekommt sein Mannschaftsfoto). */
  menschlicheTeamIds: readonly string[];
  /** Playoff-Saison: die Duelle (`playoffErgebnisFuer`); fehlt/`null` = 3 Aufsteiger. */
  playoff?: readonly LeagueMovementPlayoffRecord[] | null;
};

function gruppe(zeile: FeierTabellenZeile, k: number, kader: readonly FeierKaderSpieler[], opt: AufstellungOpt, nur?: number): ErinnerungsGruppe {
  const eintraege = alsEintraege(kader);
  return {
    team: zeile.teamId,
    code: zeile.teamCode,
    name: zeile.teamName,
    rang: zeile.rank ?? 0,
    punkte: zeile.points ?? 0,
    k,
    figuren: stelleAuf(nur ? eintraege.slice(0, nur) : eintraege, opt),
  };
}

function baueSiegerehrung(e: ErinnerungsfotoEingabe, liga: number, plaetze: FeierTabellenZeile[]): ErinnerungsFoto {
  const gruppen = plaetze.map((z, i) =>
    gruppe(
      z,
      i === 0 ? 0.8 : 0.7,
      e.kader(z.teamId),
      i === 0
        ? { cx: 0, dx: 25, luecke: 19, breite: 178, yV: 212, yH: 196 }
        : { cx: i === 1 ? -141 : 141, dx: 20, breite: 40, yV: 211, yH: 199 },
      i === 0 ? undefined : 5,
    ),
  );
  return {
    id: `foto__${e.saison}__liga${liga}`,
    v: 1,
    regel: "v1",
    saison: e.saison,
    nr: e.nr,
    art: "siegerehrung",
    liga,
    buehne: liga === 1 ? "buehne-banner" : "buehne-liga2",
    gruppen,
    requisiten: [{ bild: pokal(liga), x: 0, y: 222, b: 32 }],
  };
}

function baueMannschaftsfoto(e: ErinnerungsfotoEingabe, zeile: FeierTabellenZeile): ErinnerungsFoto {
  const liga = zeile.liga ?? 1;
  const rang = zeile.rank ?? 0;
  const requisiten: ErinnerungsRequisit[] = [];
  if (rang === 1) requisiten.push({ bild: pokal(liga), x: 0, y: 222, b: 40 });
  else if (rang >= 2 && rang <= 3) requisiten.push({ bild: `awards/meister-${STUFE[rang - 1]}`, x: 0, y: 221, b: 27 });
  requisiten.push({ bild: "feier/scheinwerfer", x: -166, y: 221, b: 20 }, { bild: "feier/scheinwerfer", x: 166, y: 221, b: 20, sp: 1 });
  const foto: ErinnerungsFoto = {
    id: `foto__${e.saison}__team-${zeile.teamId}`,
    v: 1,
    regel: "v1",
    saison: e.saison,
    nr: e.nr,
    art: "mannschaftsfoto",
    liga,
    buehne: liga === 1 ? "buehne-banner" : "buehne-liga2",
    gruppen: [
      gruppe(zeile, 0.86, e.kader(zeile.teamId), { cx: 0, dx: 35, luecke: rang >= 1 && rang <= 3 ? 26 : 0, breite: 250, yV: 214, yH: 191, maxHinten: 8 }),
    ],
    requisiten,
  };
  // Aufstieg nach Tabelle bzw. Playoff (`lib/season/auf-abstieg.ts`); die Auf- und Abstiegsbuchung kommt erst danach.
  if (liga === 2 && rang >= 1 && aufAbErgebnis({ liga, rank: rang, ligaGroesse: LEAGUE_SIZE, teamId: zeile.teamId, playoff: e.playoff }).aufstieg) foto.aufstieg = true;
  return foto;
}

/**
 * Alle Erinnerungsfotos einer abgeschlossenen Saison: Siegerehrung Liga 1, Siegerehrung Liga 2, danach das Mannschaftsfoto jedes
 * menschlichen Teams. Fehlt eine Liga (kein Liga-Split) oder ist die Tabelle leer, entfaellt die jeweilige Siegerehrung.
 */
export function baueErinnerungsfotos(e: ErinnerungsfotoEingabe): ErinnerungsFoto[] {
  const mitRang = e.tabelle.filter((z) => z.rank != null && z.rank >= 1);
  const fotos: ErinnerungsFoto[] = [];
  for (const liga of [1, 2]) {
    const plaetze = mitRang
      .filter((z) => z.liga === liga && z.rank! <= 3)
      .sort((a, b) => a.rank! - b.rank! || a.teamId.localeCompare(b.teamId));
    if (plaetze.length > 0 && plaetze[0]!.rank === 1) fotos.push(baueSiegerehrung(e, liga, plaetze));
  }
  for (const teamId of e.menschlicheTeamIds) {
    const zeile = mitRang.find((z) => z.teamId === teamId);
    if (zeile && e.kader(teamId).length > 0) fotos.push(baueMannschaftsfoto(e, zeile));
  }
  return fotos;
}

/** Wie viele Spieler im Bild stehen als echte Figur und wie viele als Aufsteller (Stand HEUTE, nicht beim Speichern). */
export function zaehleFiguren(foto: Pick<ErinnerungsFoto, "gruppen">): { figur: number; aufsteller: number } {
  let figur = 0;
  let aufsteller = 0;
  for (const g of foto.gruppen) {
    for (const q of g.figuren) {
      if (figurFussabdruck(q.s)) figur += 1;
      else aufsteller += 1;
    }
  }
  return { figur, aufsteller };
}

/** Ungefaehre Groesse des Datensatzes in Byte (JSON), fuer die Anzeige im Album. */
export function fotoGroesseByte(foto: ErinnerungsFoto): number {
  return JSON.stringify(foto).length;
}
