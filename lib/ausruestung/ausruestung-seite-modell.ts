/**
 * AUSRUESTUNG: SEITEN-MODELL (Phase 2, Schritt 2 „Seiten“, 06.12.). Reine Funktionen fuer den Reiter „Ausruesten“ und den Block der
 * Einsatzliste. Die Seite rechnet NICHTS selbst: jede Zahl kommt aus `ausruestungWirkung` (Spielstand) bzw. `wirkungAusTeilen`
 * (Vorschau „Teil X an Spieler Y“), also aus derselben Funktion, die der Arena-Adapter bucht (gezeigt = gebucht).
 *
 * Mehrspieler: alles bekommt die `teamId` des AKTIVEN Teams; fremde Teams kennt der Browser nur ueber `ausruestung.offen` (Getragenes).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { officialDisciplineWeightMatrix } from "@/lib/player-generator/official-discipline-weights";
import { ATTRIBUT_LABEL, AUSRUESTUNG_ATTRIBUTE, DISZIPLIN_FARBE, DISZIPLIN_LABEL, STUFEN } from "@/lib/ausruestung/ausruestung-katalog";
import {
  aufgestellteSpieler,
  ausruestenGrund,
  einsatzlisteAbgegeben,
  legeAb,
  legeAn,
  traegerVon,
  type AusruestenFehler,
  type Platz,
} from "@/lib/ausruestung/ausruestung-ausruesten";
import { ausruestungRegelFuer, naechsterOffenerSpieltag } from "@/lib/ausruestung/ausruestung-regel";
import {
  ausruestungWirkung,
  getrageneTeileVon,
  wirkungAusTeilen,
  type AusruestungWirkungErgebnis,
  type WirkungsZeile,
  belegungsQuelle,
} from "@/lib/ausruestung/ausruestung-wirkung";
import type { AusruestungAttribut, DisziplinFarbe, Teil, TeamAusruestung } from "@/lib/ausruestung/ausruestung-typen";
import { getSeasonDisciplineScheduleEntry } from "@/lib/season/season-discipline-schedule";

type Env = Record<string, string | undefined>;

/** Sperrgruende der Route und der Hilfen als deutsche Saetze fuer die Seite (mit Umlauten, ohne Fachwoerter). */
export const AUSRUESTEN_GRUND_SATZ: Record<string, string> = {
  gesperrt: "Die Einsatzliste ist abgegeben: bis nach dem Spieltag bleibt die Ausrüstung, wie sie ist.",
  lager_voll: "Das Lager ist voll: erst ein Teil zerlegen.",
  familie_doppelt: "Dieser Spieler trägt schon ein Teil dieser Familie (höchstens eins je Familie). Anderen Platz wählen tauscht es.",
  spieler_nicht_im_kader: "Dieser Spieler gehört nicht zu deinem Kader.",
  teil_unbekannt: "Dieses Teil gibt es bei dir nicht.",
  wirkung_aus: "Ausrüsten ist in dieser Regel nicht aktiv.",
  schon_getragen: "Dieses Teil sitzt schon dort.",
  nichts_zu_tun: "Nichts zu tun: kein Teil bringt hier noch etwas.",
  platz_ungueltig: "Ungültiger Platz.",
  team_unbekannt: "Team nicht gefunden.",
  nicht_aktiv: "Die Ausrüstung ist in diesem Spielstand nicht aktiv.",
  network_error: "Keine Verbindung zum Server.",
  not_available: "Nur lesbar.",
};

export function grundSatz(grund: string | null | undefined, rueckfall = "Das ging nicht."): string {
  return grund ? AUSRUESTEN_GRUND_SATZ[grund] ?? rueckfall : rueckfall;
}

const KURZ: Record<string, string> = {
  tdm: "TDM",
  "mini-dm": "MDM",
  battlefield: "BAT",
  gewichtheben: "GEW",
  climbing: "CLI",
  staffel: "STA",
  "time-trial": "TTR",
  spurt: "SPU",
  tennis: "TEN",
  hockey: "HOC",
  showcase: "SHO",
  "speed-schach": "SCH",
  "takeshis-castle": "TAK",
  breaking: "BRK",
  wettessen: "WET",
  basketball: "BAS",
  football: "FOO",
  eiskunstlauf: "EIS",
  fechten: "FEC",
  "i-spy": "ISP",
};

export const disziplinKurz = (id: string): string => KURZ[id] ?? id.slice(0, 3).toUpperCase();
export const disziplinName = (id: string): string => DISZIPLIN_LABEL[id] ?? id;

export type TagDisziplin = {
  id: string;
  name: string;
  kurz: string;
  farbe: DisziplinFarbe | null;
  /** Spieler-Ids, die dort aufgestellt sind (Einsatzliste, sonst Prognose nach Eignung). */
  aufgestellt: string[];
};

/** Die zwei Disziplinen des naechsten Spieltags mit den Aufgestellten dieses Teams. */
export function tagDisziplinen(gameState: GameState, teamId: string, matchdayId?: string | null, opts: { ohneAufstellung?: boolean } = {}): TagDisziplin[] {
  const tag = matchdayId ?? naechsterOffenerSpieltag(gameState);
  if (!tag) return [];
  let ids: string[] = [];
  try {
    const plan = getSeasonDisciplineScheduleEntry(gameState, tag);
    ids = [plan?.discipline1?.disciplineId, plan?.discipline2?.disciplineId].filter((x): x is string => !!x);
  } catch {
    ids = [];
  }
  // Fremde Teams: ihre Aufstellung ist nicht unsere Sache, nur das Getragene ist offen (Konzept §54).
  const auf = new Map(opts.ohneAufstellung ? [] : aufgestellteSpieler(gameState, teamId, tag).map((a) => [a.disziplinId, a.spielerIds] as const));
  if (ids.length === 0) ids = [...auf.keys()];
  return ids.map((id) => ({ id, name: disziplinName(id), kurz: disziplinKurz(id), farbe: DISZIPLIN_FARBE[id] ?? null, aufgestellt: auf.get(id) ?? [] }));
}

function spielerVon(gameState: GameState, playerId: string) {
  return gameState.players.find((p) => p.id === playerId) ?? null;
}

/** Die getragenen Teile eines Spielers in Platzreihenfolge, `null` = leer. Eigenes Team: `teams`, fremdes: `offen`. */
export function platzTeile(gameState: GameState, teamId: string, playerId: string, matchdayId?: string | null): [Teil | null, Teil | null] {
  const q = belegungsQuelle(gameState, teamId, matchdayId);
  const b = q?.belegung?.[playerId] ?? [null, null];
  const liste = q?.getragen ?? [];
  const hol = (id: string | null) => (id ? liste.find((t) => t.id === id) ?? null : null);
  return [hol(b[0] ?? null), hol(b[1] ?? null)];
}

export type KaderZeile = {
  playerId: string;
  name: string;
  klasse: string;
  rasse: string;
  plaetze: [Teil | null, Teil | null];
  /** Aufschlag je Disziplin des Spieltags (gebuchte Zahl) und ob der Spieler dort aufgestellt ist. */
  jeDisziplin: Array<{ disziplinId: string; delta: number; aufgestellt: boolean }>;
  /** Summe ueber die Disziplinen, in denen er aufgestellt ist (Sortierhilfe). */
  imEinsatz: number;
  aufgestelltIn: string | null;
};

/** Der Kader eines Teams fuer die linke Spalte. Rein aus dem Spielstand. */
export function kaderZeilen(gameState: GameState, teamId: string, disz: readonly TagDisziplin[], matchdayId?: string | null): KaderZeile[] {
  const out: KaderZeile[] = [];
  for (const r of gameState.rosters ?? []) {
    if (r.teamId !== teamId) continue;
    const p = spielerVon(gameState, r.playerId);
    if (!p) continue;
    const jeDisziplin = disz.map((d) => ({
      disziplinId: d.id,
      delta: ausruestungWirkung(gameState, teamId, p.id, d.id, matchdayId).eignungDelta,
      aufgestellt: d.aufgestellt.includes(p.id),
    }));
    out.push({
      playerId: p.id,
      name: p.name,
      klasse: p.className,
      rasse: p.race,
      plaetze: platzTeile(gameState, teamId, p.id, matchdayId),
      jeDisziplin,
      imEinsatz: jeDisziplin.filter((j) => j.aufgestellt).reduce((s, j) => s + j.delta, 0),
      aufgestelltIn: disz.find((d) => d.aufgestellt.includes(p.id))?.id ?? null,
    });
  }
  return out;
}

/** Der Aufschlag EINES Teils allein fuer einen Spieler in einer Disziplin (mit Deckel und Regler der Regel). */
export function einzelNutzen(gameState: GameState, teil: Teil, disziplinId: string, matchdayId?: string | null, env: Env = process.env): number {
  const regel = ausruestungRegelFuer(gameState, matchdayId ?? naechsterOffenerSpieltag(gameState), env);
  return wirkungAusTeilen([teil], disziplinId, regel).eignungDelta;
}

export type LagerTeilZeile = { teil: Teil; traeger: { playerId: string; name: string; platz: Platz } | null; jeDisziplin: number[]; sortWert: number; familieBlockiert: boolean };

/**
 * Lager rechts: die Teile des Lagers (und mit `alle` auch das Getragene mit Traeger), nach Nutzen fuer den gewaehlten Spieler in den
 * Disziplinen sortiert, in denen er aufgestellt ist (steht er in keiner, zaehlen beide).
 */
export function lagerZeilen(
  gameState: GameState,
  teamId: string,
  spielerId: string | null,
  disz: readonly TagDisziplin[],
  alle: boolean,
  matchdayId?: string | null,
  env: Env = process.env,
): LagerTeilZeile[] {
  const a = gameState.ausruestung?.teams?.[teamId];
  if (!a) return [];
  const teile: Teil[] = a.lager.flatMap((p) => (p.art === "teil" ? [p.teil] : []));
  if (alle) teile.push(...(a.getragen ?? []));
  const getragen = spielerId ? platzTeile(gameState, teamId, spielerId) : [null, null];
  const gewicht = disz.map((d) => (spielerId && d.aufgestellt.includes(spielerId) ? 1 : spielerId && disz.some((x) => x.aufgestellt.includes(spielerId)) ? 0 : 1));
  const zeilen = teile.map((teil) => {
    const tr = traegerVon(a, teil.id);
    const jeDisziplin = disz.map((d) => einzelNutzen(gameState, teil, d.id, matchdayId, env));
    return {
      teil,
      traeger: tr ? { playerId: tr.playerId, name: spielerVon(gameState, tr.playerId)?.name ?? tr.playerId, platz: tr.platz } : null,
      jeDisziplin,
      sortWert: jeDisziplin.reduce((s, x, i) => s + x * (gewicht[i] ?? 1), 0),
      familieBlockiert: getragen.some((g) => g && g.id !== teil.id && g.familie === teil.familie),
    };
  });
  return zeilen.sort((x, y) => y.sortWert - x.sortWert || x.teil.id.localeCompare(y.teil.id));
}

export type AttributZeile = { attribut: AusruestungAttribut; label: string; wert: number; delta: number; gewicht: number };

/** Die zwoelf Attribute eines Spielers mit dem Aufschlag aus der Wirkung und dem Matrixgewicht der Disziplin (Matrix nur gelesen). */
export function attributZeilen(gameState: GameState, playerId: string, disziplinId: string, wirkung: AusruestungWirkungErgebnis): AttributZeile[] {
  const p = spielerVon(gameState, playerId);
  const matrix = officialDisciplineWeightMatrix[disziplinId as keyof typeof officialDisciplineWeightMatrix] ?? {};
  const stats = (p?.attributeSheetStats ?? {}) as Partial<Record<string, number | null>>;
  return AUSRUESTUNG_ATTRIBUTE.map((attribut) => ({
    attribut,
    label: ATTRIBUT_LABEL[attribut],
    wert: Math.round(Number(stats[attribut] ?? 0)),
    delta: wirkung.attributDelta[attribut] ?? 0,
    gewicht: matrix[attribut] ?? 0,
  }));
}

export type EignungZeile = {
  disziplinId: string;
  name: string;
  farbe: DisziplinFarbe | null;
  /** 0/1 = Disziplin des Spieltags (Index), sonst `null`. */
  tagIndex: number | null;
  aufgestellt: boolean;
  basis: number;
  delta: number;
  /** Nur mit Vorschau: die neue Zahl. */
  nachher: number | null;
  gedeckelt: boolean;
};

/**
 * „Eignung je Disziplin“: oben die Disziplinen des Spieltags, darunter die fuenf, in denen die Ausruestung (nach Vorschau, sonst
 * jetzt) am meisten bringt. `vorschauStand` ist der Spielstand nach der geplanten Aktion (aus `berechneVorschau`), sonst `null`.
 */
export function eignungZeilen(
  gameState: GameState,
  teamId: string,
  playerId: string,
  disz: readonly TagDisziplin[],
  vorschauStand: GameState | null,
  matchdayId?: string | null,
): EignungZeile[] {
  const p = spielerVon(gameState, playerId);
  if (!p) return [];
  const zeile = (disziplinId: string): EignungZeile => {
    const jetzt = ausruestungWirkung(gameState, teamId, playerId, disziplinId, matchdayId);
    const dann = vorschauStand ? ausruestungWirkung(vorschauStand, teamId, playerId, disziplinId, matchdayId) : null;
    const k = disz.findIndex((d) => d.id === disziplinId);
    return {
      disziplinId,
      name: disziplinName(disziplinId),
      farbe: DISZIPLIN_FARBE[disziplinId] ?? null,
      tagIndex: k >= 0 ? k : null,
      aufgestellt: k >= 0 && disz[k]!.aufgestellt.includes(playerId),
      basis: Number(p.disciplineRatings?.[disziplinId] ?? 0),
      delta: jetzt.eignungDelta,
      nachher: dann ? dann.eignungDelta : null,
      gedeckelt: (dann ?? jetzt).gedeckelt,
    };
  };
  const tag = disz.map((d) => zeile(d.id));
  const rest = Object.keys(DISZIPLIN_LABEL)
    .filter((id) => !disz.some((d) => d.id === id))
    .map(zeile)
    .sort((a, b) => (b.nachher ?? b.delta) - (a.nachher ?? a.delta) || b.delta - a.delta || b.basis - a.basis)
    .slice(0, 5);
  return [...tag, ...rest];
}

export type VorschauArt = "anlegen" | "tauschen" | "umhaengen" | "ablegen";

export type Vorschau = {
  art: VorschauArt;
  teil: Teil;
  platz: Platz;
  /** Sperrgrund (Code), sonst `null`. */
  grund: AusruestenFehler | null;
  grundText: string | null;
  /** Wer das Teil heute traegt (Umhaengen). */
  vonSpielerName: string | null;
  /** Das Teil, das auf dem Platz liegt und ins Lager geht (Tauschen). */
  altTeil: Teil | null;
  /** Aufschlag je Disziplin des Spieltags: vorher und nachher. */
  jeDisziplin: Array<{ disziplinId: string; vorher: number; nachher: number; aufgestellt: boolean }>;
  /** Spielstand nach der Aktion (nur ohne Grund), fuer Attribute und Eignung der Vorschau. */
  stand: GameState | null;
};

function wirkungenJe(gameState: GameState, teamId: string, spielerId: string, disz: readonly TagDisziplin[], matchdayId?: string | null) {
  return disz.map((d) => ausruestungWirkung(gameState, teamId, spielerId, d.id, matchdayId).eignungDelta);
}

/**
 * Vorschau „Teil an Spieler, Platz“ (Teil aus dem Lager oder getragen = Umhaengen) bzw. „Ablegen“ (`ablegen: true`: das Teil auf dem
 * Platz). Rechnet die echte Aktion auf einer Kopie des Spielstands (`legeAn`/`legeAb`) und liest danach `ausruestungWirkung`: dieselbe
 * Funktion wie die Buchung. Ein Sperrgrund ist der Grund der Hilfen (`ausruestenGrund`, `legeAn`), nie ein eigener.
 */
export function berechneVorschau(
  gameState: GameState,
  teamId: string,
  spielerId: string,
  teilId: string,
  platz: Platz,
  disz: readonly TagDisziplin[],
  opts: { ablegen?: boolean; matchdayId?: string | null; env?: Env } = {},
): Vorschau | null {
  const env = opts.env ?? process.env;
  const a = gameState.ausruestung?.teams?.[teamId];
  if (!a) return null;
  const imLager = a.lager.find((p) => p.art === "teil" && p.teil.id === teilId);
  const teil = imLager && imLager.art === "teil" ? imLager.teil : (a.getragen ?? []).find((t) => t.id === teilId) ?? null;
  if (!teil) return null;
  const vorher = wirkungenJe(gameState, teamId, spielerId, disz, opts.matchdayId);
  const aufgestellt = (i: number) => disz[i]!.aufgestellt.includes(spielerId);
  const sperre = ausruestenGrund(gameState, teamId, env);
  const alt = platzTeile(gameState, teamId, spielerId)[platz];
  const tr = traegerVon(a, teilId);

  const ergebnis = (art: VorschauArt, grund: AusruestenFehler | null, stand: GameState | null, von: string | null): Vorschau => {
    const nachher = stand ? wirkungenJe(stand, teamId, spielerId, disz, opts.matchdayId) : vorher;
    return {
      art,
      teil,
      platz,
      grund,
      grundText: grund ? grundSatz(grund) : null,
      vonSpielerName: von,
      altTeil: art === "tauschen" || art === "umhaengen" ? alt : null,
      jeDisziplin: disz.map((d, i) => ({ disziplinId: d.id, vorher: vorher[i]!, nachher: nachher[i]!, aufgestellt: aufgestellt(i) })),
      stand,
    };
  };

  if (opts.ablegen) {
    // Ablegen haengt nur am Besitz und an der Sperre, nicht an der Wirkung (nach einem Rueckweg bleibt nichts kleben).
    const sperreAb = ausruestenGrund(gameState, teamId, env, { nurBesitz: true });
    if (sperreAb) return ergebnis("ablegen", sperreAb, null, null);
    const r = legeAb(gameState, teamId, spielerId, platz, { env });
    return r.ok ? ergebnis("ablegen", null, r.gameState, null) : ergebnis("ablegen", r.grund, null, null);
  }
  const von = tr && tr.playerId !== spielerId ? spielerVon(gameState, tr.playerId)?.name ?? tr.playerId : null;
  const art: VorschauArt = tr && tr.playerId !== spielerId ? "umhaengen" : alt && alt.id !== teil.id ? "tauschen" : "anlegen";
  if (sperre) return ergebnis(art, sperre, null, von);
  const r = legeAn(gameState, teamId, spielerId, platz, teilId, { env });
  return r.ok ? ergebnis(art, null, r.gameState, von) : ergebnis(art, r.grund, null, von);
}

export const zerlegenTeile = (teil: Teil): number => STUFEN[teil.seltenheit].zerlegenTeile;

/** Darf dieses Team jetzt ausruesten (Regel an, Einsatzliste nicht abgegeben)? `null` = ja. */
export function seitenSperrgrund(gameState: GameState, teamId: string, env: Env = process.env, opts: { nurBesitz?: boolean } = {}): AusruestenFehler | null {
  return ausruestenGrund(gameState, teamId, env, opts);
}

export { einsatzlisteAbgegeben };

/**
 * RUECKGAENGIG: die Befehle, die die Belegung von `jetzt` auf `vorher` zurueckfuehren (erst alles Abweichende ablegen, dann das
 * Fruehere wieder anlegen). Zerlegtes kommt nicht zurueck. Rein, auf Belegungen.
 */
export function rueckgaengigBefehle(
  vorher: Record<string, [string | null, string | null]>,
  jetzt: Record<string, [string | null, string | null]>,
): Array<{ aktion: "ablegen"; spielerId: string; platz: Platz } | { aktion: "anlegen"; teilId: string; spielerId: string; platz: Platz }> {
  const ids = new Set([...Object.keys(vorher), ...Object.keys(jetzt)]);
  const ab: Array<{ aktion: "ablegen"; spielerId: string; platz: Platz }> = [];
  const an: Array<{ aktion: "anlegen"; teilId: string; spielerId: string; platz: Platz }> = [];
  for (const spielerId of [...ids].sort()) {
    for (const platz of [0, 1] as const) {
      const v = vorher[spielerId]?.[platz] ?? null;
      const j = jetzt[spielerId]?.[platz] ?? null;
      if (v === j) continue;
      if (j) ab.push({ aktion: "ablegen", spielerId, platz });
      if (v) an.push({ aktion: "anlegen", teilId: v, spielerId, platz });
    }
  }
  return [...ab, ...an];
}

export type EinsatzRechnung = {
  wirkung: AusruestungWirkungErgebnis;
  /** Zeilen je Teil, in Reihenfolge der getragenen Teile. */
  teile: Array<{ teil: Teil; zeilen: WirkungsZeile[] }>;
  /** Teile aus dem Lager, die diesem Spieler hier noch helfen wuerden (hoechstens vier, Nutzen > 0, Familie frei). */
  helfen: Array<{ teil: Teil; nutzen: number }>;
};

/** Die Rechnung je Affix fuer die Einsatzliste: dieselbe Wirkung, die die Arena bucht. */
export function einsatzRechnung(
  gameState: GameState,
  teamId: string,
  playerId: string,
  disziplinId: string,
  opts: { verletzt?: boolean; matchdayId?: string | null; env?: Env } = {},
): EinsatzRechnung {
  const wirkung = ausruestungWirkung(gameState, teamId, playerId, disziplinId, opts.matchdayId, { verletzt: opts.verletzt, env: opts.env });
  const getragen = getrageneTeileVon(gameState, teamId, playerId, opts.matchdayId);
  const teile = getragen.map((teil) => ({ teil, zeilen: wirkung.zeilen.filter((z) => z.teilId === teil.id) }));
  const a = gameState.ausruestung?.teams?.[teamId];
  const helfen =
    a && wirkung.aktiv
      ? a.lager
          .flatMap((p) => (p.art === "teil" ? [p.teil] : []))
          .filter((t) => !getragen.some((g) => g.familie === t.familie))
          .map((teil) => ({ teil, nutzen: einzelNutzen(gameState, teil, disziplinId, opts.matchdayId, opts.env ?? process.env) }))
          .filter((o) => o.nutzen > 0)
          .sort((x, y) => y.nutzen - x.nutzen || x.teil.id.localeCompare(y.teil.id))
          .slice(0, 4)
      : [];
  return { wirkung, teile, helfen };
}

/** Beitrag als Zahl mit Vorzeichen und zwei Stellen: „+1,40“. */
export function beitragText(x: number, stellen = 2): string {
  if (Math.abs(x) < 0.5 * 10 ** -stellen) return "0";
  return `${x > 0 ? "+" : "−"}${Math.abs(x).toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen })}`;
}

/** Aufschlag als „+1,7“ / „−0,8“ / „±0,0“ (zwei Stellen nur, wenn der Regler sie verlangt). */
export function deltaText(x: number): string {
  const zwei = Math.abs(x * 10 - Math.round(x * 10)) > 1e-6;
  const r = zwei ? Math.round(x * 100) / 100 : Math.round(x * 10) / 10;
  if (r === 0) return "±0,0";
  const n = zwei ? 2 : 1;
  return `${r > 0 ? "+" : "−"}${Math.abs(r).toLocaleString("de-DE", { minimumFractionDigits: n, maximumFractionDigits: n })}`;
}

export type { TeamAusruestung };
