/**
 * AUSLANDSLIGEN ANZEIGEN (20.12., nur Anzeige): ein Lesemodul fuer Saisonstand, Spielplan und Bestenliste. Es liest AUSSCHLIESSLICH die
 * Lesefunktionen der Schnell-Wertung (`schattenTabelle`, `schattenPaarungen`, Rohzahlen der Wertung) und rechnet nichts neu: gezeigt = gebucht.
 * Vorlage: `public/mockups/schatten-ligen-teamprofil-19-12.html` (Saisonstand mit Kontinent- und Liga-Auswahl). Rein, auch im Browser lauffaehig.
 *
 * Nebel: gezeigt werden nur Ergebnisse (Punkte, PP, Duelle), nie OVR, Potenzial oder Marktwert fremder Klubs und Spieler.
 */
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";
import { ligaDesKlubs, stammDerWelt } from "@/lib/schatten/ausland-liga";
import { auslandsVerletzungsText } from "./schatten-verletzungen";
import { auslandsGm, saeulenMitGm } from "./auslands-gm";
import { SAEULEN, SAEULEN_NAME, schattenProfil } from "./schatten-profil";
import type { GameState } from "@/lib/data/olyDataTypes";
import { siegPunkteFuer } from "@/lib/resolve/drei-punkte";
import { SCHATTEN_KONTINENTE, SCHATTEN_STAMM } from "./schatten-spielstand";
import { schattenPaarungen, schattenTabelle, wertungDieserSaison, wechselVon, type SchattenTabellenZeile } from "./schatten-wertung-spielstand";
import { plaetzeAusTabelle } from "./schatten-wertung";
import type { KontinentId, SchattenTeamStamm } from "./schatten-typen";

/** Die eigene Welt heisst in der Auswahl `OLY` (Olympiade), die Auslandswelten tragen die Kontinent-Kennung. */
export type WeltId = "OLY" | KontinentId;

export type WeltLigaInfo = { stufe: 1 | 2; name: string };
export type WeltKontinent = { id: KontinentId; name: string; staerke: "stark" | "schwach"; farbe: string; ligen: WeltLigaInfo[] };

// Erst beim ersten Zugriff bauen: beim Laden des Moduls kann SCHATTEN_STAMM in einem Import-Kreis noch fehlen.
let stammNachId: Map<string, { s: (typeof SCHATTEN_STAMM)[number]; index: number }> | null = null;
const STAMM_NACH_ID = {
  get: (id: string) => (stammNachId ??= new Map(SCHATTEN_STAMM.map((s, index) => [s.id, { s, index }] as const))).get(id),
};

/** Welt-Auswahl ohne die eigene Welt; leer ohne Auslandswelt im Spielstand (dann zeigen die Seiten keine Auswahl). */
export function weltKontinente(gameState: Pick<GameState, "schattenWelt">): WeltKontinent[] {
  if (!gameState.schattenWelt) return [];
  return SCHATTEN_KONTINENTE.map((k) => ({
    id: k.id,
    name: k.name,
    staerke: k.staerke,
    farbe: k.farben[0],
    ligen: k.ligen.map((l, i) => ({ stufe: (i === 0 ? 1 : 2) as 1 | 2, name: l.name })),
  }));
}

/** Letzter gewerteter Spieltag der Auslandsklubs in dieser Saison (0 = noch keiner oder Wertung aus). */
export function weltGewertetBis(gameState: Pick<GameState, "schattenWelt" | "season">): number {
  return wertungDieserSaison(gameState)?.bisSpieltag ?? 0;
}

/** Plaetze der zuletzt abgeschlossenen Saison (Index wie in `SCHATTEN_STAMM`); vor dem ersten Spieltag der neuen Saison steht sie noch als Wertung im Spielstand. */
function vorsaisonPlaetze(gameState: Pick<GameState, "schattenWelt" | "season">): number[] | null {
  const w = gameState.schattenWelt?.wertung;
  if (!w) return null;
  if (!wertungDieserSaison(gameState) && w.bisSpieltag > 0) return plaetzeAusTabelle(w.tabelle, stammDerWelt(SCHATTEN_STAMM, gameState.schattenWelt, w.saison));
  return w.vorsaison?.platz ?? null;
}

export function weltKlub(klubId: string): SchattenTeamStamm | null {
  return STAMM_NACH_ID.get(klubId)?.s ?? null;
}

/**
 * Tabelle einer Auslandsliga. Vor dem ersten gewerteten Spieltag stehen die Klubs nach Ruf mit Nullen (`gewertet: false`),
 * danach kommt die Reihenfolge unveraendert aus `schattenTabelle`.
 */
export function weltTabelle(gameState: Pick<GameState, "schattenWelt" | "season">, kontinent: KontinentId, stufe: 1 | 2): { zeilen: SchattenTabellenZeile[]; gewertet: boolean } {
  const echt = schattenTabelle(gameState, kontinent, stufe);
  if (echt.length > 0) return { zeilen: echt, gewertet: true };
  const vorher = vorsaisonPlaetze(gameState);
  const leer = stammDerWelt(SCHATTEN_STAMM, gameState.schattenWelt, parseSeasonNumber(gameState.season.id))
    .map((s, index) => ({ s, index }))
    .filter(({ s }) => s.kontinent === kontinent && s.ligaStufe === stufe)
    .sort((x, y) => y.s.ruf - x.s.ruf || x.index - y.index)
    .map(({ s, index }, pos): SchattenTabellenZeile => ({
      platz: pos + 1,
      klubId: s.id,
      index,
      kuerzel: s.kuerzel,
      name: s.name,
      spiele: 0,
      punkte: 0,
      siege3: 0,
      siege2: 0,
      remis: 0,
      niederlagen: 0,
      verhaeltnis: 0,
      platzVorsaison: vorher?.[index] || null,
      // Vor dem ersten gewerteten Spieltag ist gerade dann zu sehen, wer die Liga gewechselt hat.
      wechsel: wechselVon(gameState.schattenWelt, s.id, parseSeasonNumber(gameState.season.id)),
    }));
  // Wer gewechselt ist, hat seinen Vorjahresplatz in der anderen Liga: dann steht nur der Wechsel.
  for (const z of leer) if (z.wechsel === "aufsteiger" || z.wechsel === "absteiger") z.platzVorsaison = null;
  return { zeilen: leer, gewertet: false };
}

export type WeltSpielerZeile = {
  rang: number;
  spielerId: string;
  name: string;
  klasse: string;
  portrait: string | null;
  klubId: string;
  klubKuerzel: string;
  klubName: string;
  klubFarbe: string;
  kontinent: KontinentId;
  stufe: 1 | 2;
  summe: number;
  einsaetze: number;
  schnitt: number;
  bester: number;
  /** Verletzt: fehlt am naechsten Spieltag (Stempel `auslandsVerletzungen`); Text mit Diagnose und restlicher Pause, sonst `null`. */
  verletzt: string | null;
};

/**
 * PP-Bestenliste der Auslandsspieler einer Welt (alle Ligen) oder einer Liga, absteigend nach PP-Summe der Saison; Spieler ohne Einsatz fehlen.
 * Der Klub ist der heutige Klub des Spielers (Wechsel im Lauf der Saison bleiben aus der Summe unberuehrt).
 */
export function weltSpielerListe(gameState: Pick<GameState, "schattenWelt" | "season" | "players">, kontinent: KontinentId, stufe: 1 | 2 | null, limit = 100): WeltSpielerZeile[] {
  const welt = gameState.schattenWelt;
  const w = wertungDieserSaison(gameState);
  if (!welt || !w) return [];
  const klubVon = new Map<string, string>();
  for (const t of welt.teams) {
    if (t.k !== kontinent || (stufe != null && ligaDesKlubs(welt, STAMM_NACH_ID.get(t.id)!.s, w.saison) !== stufe)) continue;
    for (const v of t.spieler) klubVon.set(v.p, t.id);
  }
  const roh = w.spieler.filter((z) => z[2] > 0 && klubVon.has(z[0])).sort((a, b) => b[1] - a[1] || b[3] - a[3] || a[0].localeCompare(b[0]));
  const kopf = roh.slice(0, limit);
  const gesucht = new Set(kopf.map((z) => z[0]));
  const spielerVon = new Map(gameState.players.filter((p) => gesucht.has(p.id)).map((p) => [p.id, p] as const));
  return kopf.map((z, i) => {
    const klub = STAMM_NACH_ID.get(klubVon.get(z[0])!)!.s;
    const p = spielerVon.get(z[0]);
    return {
      rang: i + 1,
      spielerId: z[0],
      name: p?.name ?? z[0],
      klasse: p?.className ?? "",
      portrait: p?.portraitUrl ?? p?.portraitPath ?? null,
      klubId: klub.id,
      klubKuerzel: klub.kuerzel,
      klubName: klub.name,
      klubFarbe: klub.farben[0],
      kontinent: klub.kontinent,
      stufe: ligaDesKlubs(welt, klub, w.saison),
      summe: Math.round(z[1] * 10) / 10,
      einsaetze: z[2],
      schnitt: Math.round((z[1] / z[2]) * 100) / 100,
      bester: Math.round(z[3] * 10) / 10,
      verletzt: auslandsVerletzungsText(w, z[0]),
    };
  });
}

/** Einsaetze und PP eines Auslandsspielers in dieser Saison, dieselben Zahlen wie in der Bestenliste; `null`, wenn es keine Wertung gibt. */
export function weltSpielerStand(gameState: Pick<GameState, "schattenWelt" | "season">, spielerId: string): { einsaetze: number; pp: number } | null {
  const zeile = wertungDieserSaison(gameState)?.spieler.find((z) => z[0] === spielerId);
  return zeile && zeile[2] > 0 ? { einsaetze: zeile[2], pp: Math.round(zeile[1] * 10) / 10 } : null;
}

export type WeltDisziplin = { id: string; name: string; spieler: number; siegPunkte: number };
export type WeltDuell = { disziplinNr: 0 | 1; verhaeltnis: number; gewinner: "heim" | "gast" | "remis"; punkteHeim: number; punkteGast: number };
export type WeltPaarung = { heim: SchattenTeamStamm; gast: SchattenTeamStamm; duelle: WeltDuell[]; punkteHeim: number; punkteGast: number };
export type WeltSpieltag = { spieltag: number; gewertet: boolean; disziplinen: WeltDisziplin[]; paarungen: WeltPaarung[] };

/** Die zwei Disziplinen des Spieltags aus dem Saison-Spielplan, wie ihn auch die Wertung der Auslandsklubs liest (Name, Plaetze, Siegpunkte). */
export function weltDisziplinen(gameState: Pick<GameState, "season" | "seasonState" | "scenarioMeta">, spieltag: number): WeltDisziplin[] {
  const matchdayId = (gameState.season.matchdayIds ?? [])[spieltag - 1];
  const eintrag = matchdayId ? gameState.seasonState.disciplineSchedule?.find((e) => e.matchdayId === matchdayId) : null;
  if (!eintrag) return [];
  return [eintrag.discipline1, eintrag.discipline2]
    .filter((d): d is NonNullable<typeof d> => Boolean(d?.disciplineId))
    .map((d) => {
      const slots = d.playerCount ?? d.legacyScorePlayerCount ?? 0;
      return { id: d.disciplineId, name: d.displayName ?? d.disciplineId, spieler: slots, siegPunkte: siegPunkteFuer(gameState as GameState, matchdayId, slots) };
    });
}

/** Alle Paarungen einer Auslandsliga an einem Spieltag, mit Duellen (je Disziplin Sieger, Verhaeltnis, Punkte), sobald gewertet. */
export function weltSpieltag(gameState: GameState, kontinent: KontinentId, stufe: 1 | 2, spieltag: number): WeltSpieltag {
  const w = wertungDieserSaison(gameState);
  const gewertet = !!w && spieltag >= 1 && spieltag <= w.bisSpieltag;
  const disziplinen = weltDisziplinen(gameState, spieltag);
  const duelleVon = new Map<string, WeltDuell[]>();
  if (w && gewertet) {
    for (let i = 0; i + 4 < w.duelle.length; i += 5) {
      if (w.duelle[i] !== spieltag) continue;
      const nr: 0 | 1 = w.duelle[i + 1] === 1 ? 1 : 0;
      const v = w.duelle[i + 4]!;
      const sp = disziplinen[nr]?.siegPunkte ?? 2;
      const gewinner: WeltDuell["gewinner"] = v > 0 ? "heim" : v < 0 ? "gast" : "remis";
      const duell: WeltDuell = { disziplinNr: nr, verhaeltnis: v, gewinner, punkteHeim: v > 0 ? sp : v === 0 ? 1 : 0, punkteGast: v < 0 ? sp : v === 0 ? 1 : 0 };
      const schluessel = `${w.duelle[i + 2]}:${w.duelle[i + 3]}`;
      const liste = duelleVon.get(schluessel) ?? [];
      liste.push(duell);
      duelleVon.set(schluessel, liste);
    }
  }
  const paarungen: WeltPaarung[] = [];
  for (const p of schattenPaarungen(gameState, kontinent, stufe, spieltag)) {
    const heim = STAMM_NACH_ID.get(p.a);
    const gast = STAMM_NACH_ID.get(p.b);
    if (!heim || !gast) continue;
    const duelle = (duelleVon.get(`${heim.index}:${gast.index}`) ?? []).sort((x, y) => x.disziplinNr - y.disziplinNr);
    paarungen.push({
      heim: heim.s,
      gast: gast.s,
      duelle,
      punkteHeim: duelle.reduce((s, d) => s + d.punkteHeim, 0),
      punkteGast: duelle.reduce((s, d) => s + d.punkteGast, 0),
    });
  }
  return { spieltag, gewertet, disziplinen, paarungen };
}

export type WeltWegZeile = { spieltag: number; heim: boolean; gegner: SchattenTeamStamm; gewertet: boolean; duelle: WeltDuell[]; punkte: number; gegnerPunkte: number };

/** Der Weg eines Klubs durch die Saison: je Spieltag Gegner, Heim oder Auswaerts und, sobald gewertet, die Duelle aus SEINER Sicht. */
export function weltWeg(gameState: GameState, klubId: string): WeltWegZeile[] {
  const eintrag = STAMM_NACH_ID.get(klubId);
  if (!eintrag) return [];
  const { s } = eintrag;
  const tage = (gameState.season.matchdayIds ?? []).length;
  const weg: WeltWegZeile[] = [];
  for (let t = 1; t <= tage; t++) {
    const tag = weltSpieltag(gameState, s.kontinent, ligaDesKlubs(gameState.schattenWelt, s, parseSeasonNumber(gameState.season.id)), t);
    const p = tag.paarungen.find((x) => x.heim.id === klubId || x.gast.id === klubId);
    if (!p) continue;
    const heim = p.heim.id === klubId;
    const duelle = p.duelle.map((d) => (heim ? d : { ...d, gewinner: d.gewinner === "heim" ? ("gast" as const) : d.gewinner === "gast" ? ("heim" as const) : d.gewinner, verhaeltnis: -d.verhaeltnis, punkteHeim: d.punkteGast, punkteGast: d.punkteHeim }));
    weg.push({ spieltag: t, heim, gegner: heim ? p.gast : p.heim, gewertet: tag.gewertet, duelle, punkte: heim ? p.punkteHeim : p.punkteGast, gegnerPunkte: heim ? p.punkteGast : p.punkteHeim });
  }
  return weg;
}

export type WeltKlubGm = { name: string; rasse: string; title: string; archetype: string; satz: string; achtetAuf: string; /** Nach einer Entlassung: seit wann er da ist und wer vorher da war. */ wechsel: { seit: number; vorher: string } | null };

/** GM eines Auslandsklubs fuer die Anzeige (Stempel `auslandsGm`); `null` ohne GM. `achtetAuf`: die vier Saeulen, wie der Klub sie mit diesem GM gewichtet. */
export function weltKlubGm(gameState: Pick<GameState, "schattenWelt">, klubId: string): WeltKlubGm | null {
  const team = gameState.schattenWelt?.teams.find((t) => t.id === klubId);
  const gm = auslandsGm(team?.gm);
  const vorher = auslandsGm(team?.gmVorher);
  const stamm = weltKlub(klubId);
  if (!gm || !stamm) return null;
  const saeulen = saeulenMitGm(schattenProfil(stamm).saeulen, gm);
  const achtetAuf = [...SAEULEN]
    .sort((a, b) => saeulen[b] - saeulen[a])
    .map((s) => `${SAEULEN_NAME[s]} ${saeulen[s].toLocaleString("de-DE")}`)
    .join(" · ");
  return { name: gm.name, rasse: gm.rasse, title: gm.title, archetype: gm.archetype, satz: gm.satz, achtetAuf, wechsel: team?.gmSeit && vorher ? { seit: team.gmSeit, vorher: vorher.name } : null };
}
