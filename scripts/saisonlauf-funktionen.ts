/**
 * JE SAISON: WAS IST UEBERHAUPT PASSIERT, UND DIE FESTEN KENNZAHLEN (29.12., `docs/regeln/messweg-saisonlauf.md`). Gezaehlt wird am Spielstand:
 * nach jeder Woche, jedem Spieltag und jedem Kontrollpunkt werden die Eintraege der Buecher eingesammelt (viele leben nur eine Saison).
 * Eine Funktion mit 0 wird auffaellig markiert. Rein (nur lesen), mit Kunstdaten pruefbar (`tests/saisonlauf-funktionen.test.ts`).
 */
import { istLinienTraeger, philosophieFuer } from "@/lib/ai/klub-philosophie";
import { paarStufen } from "@/lib/beziehungen/spieler-beziehungen";
import type { GameState } from "@/lib/data/olyDataTypes";

import { ATTRIBUTE } from "./saisonlauf-bericht";

type Obj = Record<string, any>;
const liste = (x: unknown): any[] => (Array.isArray(x) ? x : x && typeof x === "object" ? Object.values(x as Obj) : []);
const schluessel = (e: unknown): string => {
  const o = e as Obj;
  return typeof e === "string" ? e : String(o?.id ?? o?.loanId ?? JSON.stringify(e));
};

/** Die Auslandswertung der laufenden Saison; bis zum ersten Spieltag steht noch die der Vorsaison im Stand. */
function auslandsWertung(g: GameState) {
  const w = g.schattenWelt?.wertung;
  return w && w.saison === Number(/(\d+)/.exec(g.season.id)?.[1] ?? Number.NaN) ? w : null;
}

export type Funktion = { name: string; lese: (g: GameState, ss: Obj) => any[] };

const buch = (feld: string) => (_g: GameState, ss: Obj) => liste(ss[feld]);
const klausel = (art: string) => (_g: GameState, ss: Obj) => liste(ss.klauselVertraege).filter((v) => v.art === art);
const transfer = (quelle: string) => (g: GameState) => (g.transferHistory as unknown as Obj[]).filter((e) => e.source === quelle);

/** Jedes Spielerpaar, das gerade mindestens befreundet bzw. verfeindet ist (beide Sichten wie in der Akte). */
function beziehungsPaare(g: GameState, art: "freund" | "rivale"): string[] {
  const stand = g.seasonState.spielerBeziehungen;
  const paare = new Set<string>();
  for (const [a, ziele] of Object.entries(stand?.von ?? {})) {
    for (const b of Object.keys(ziele)) {
      const k = a < b ? `${a}|${b}` : `${b}|${a}`;
      if (!paare.has(k) && paarStufen(stand, a, b).includes(art)) paare.add(k);
    }
  }
  return [...paare];
}

/** Die feste Liste: auch was nie vorkommt, steht mit 0 da. */
export const FUNKTIONEN: Funktion[] = [
  { name: "Marktrunde der KI: Schritte gerechnet", lese: (_g, ss) => (ss.kiMarktRunden?.erledigt ?? []).map((s: string) => `${ss.kiMarktRunden.seasonId}:${s}`) },
  { name: "Marktrunde der KI: Wechsel", lese: (_g, ss) => Object.values(ss.kiMarktRunden?.wechsel ?? {}).flat() as any[] },
  { name: "KI legt nach (nach Absage)", lese: buch("kiNachfassen") },
  { name: "KI-Leihen: Durchgang gelaufen", lese: (_g, ss) => ss.leihBuch?.kiLauf ?? [] },
  { name: "Leih-Vorschlaege zwischen zwei Menschen (nicht die KI-Leihen)", lese: (_g, ss) => ss.leihBuch?.angebote ?? [] },
  // Die KI-Leihen selbst: beendete (Verlauf) und laufende (am Kadereintrag).
  { name: "Leihen laufend", lese: (g) => (g.rosters as unknown as Obj[]).filter((r) => r.leihe) },
  { name: "Leihen beendet (zurueck oder gekauft)", lese: (_g, ss) => ss.leihBuch?.verlauf ?? [] },
  { name: "Klub-Wochen: Abmachungen", lese: (_g, ss) => ss.klubHandel?.abmachungen ?? [] },
  { name: "Klub-Wochen: Anrufe an Menschen (ohne delegierte Transfers)", lese: (_g, ss) => ss.klubHandel?.anrufe ?? [] },
  { name: "Rueckkaufklausel vereinbart (nur Mensch am Tisch)", lese: klausel("rueckkauf") },
  { name: "Rueckkaufrecht gezogen (braucht eine Klausel)", lese: (_g, ss) => liste(ss.angebote).filter((a) => a.rueckkaufVertragId) },
  { name: "Weiterverkaufsklausel vereinbart", lese: klausel("weiterverkauf") },
  { name: "Einsatz- und Spieltagsbonus vereinbart", lese: (_g, ss) => liste(ss.klauselVertraege).filter((v) => /bonus|praemie/.test(v.art)) },
  { name: "Gehaltszuschuss vereinbart (nur Mensch am Tisch)", lese: klausel("gehalt_zuschuss") },
  { name: "Angebote zwischen Klubs", lese: buch("angebote") },
  { name: "Angebote aus dem Ausland", lese: buch("auslandsAngebotListe") },
  { name: "Vorvertraege", lese: buch("vorvertraege") },
  { name: "Vertragsaufloesung: Antraege", lese: buch("contractDissolutions") },
  { name: "Vertragsaufloesung: angenommen", lese: (_g, ss) => liste(ss.contractDissolutions).filter((e) => e.decision !== "declined") },
  { name: "Vertragsereignisse (Verlaengern, Auslauf, …)", lese: buch("contractEvents") },
  { name: "Transfers: Kader auffuellen (KI)", lese: transfer("ai_roster_fill") },
  { name: "Transfers: Angebots-Vorgang", lese: transfer("angebot_vorgang") },
  { name: "Transfers: Ausland kauft bei uns", lese: transfer("auslandsangebot") },
  { name: "Transfers: Spielervermittler", lese: transfer("spielervermittler") },
  { name: "Transfers: Vorvertrag", lese: transfer("vorvertrag") },
  { name: "Transfers: vorgemerkter Verkauf", lese: transfer("verkauf_vormerkung") },
  { name: "Transfers: KI-Nachwuchs", lese: transfer("ai_nachwuchs") },
  { name: "Vorstandsgespraeche (Klubs mit Zusage oder Eintrag)", lese: (_g, ss) => Object.entries((ss.vorstandGespraeche ?? {}) as Obj).filter(([, v]) => v.zusagen?.length || v.protokoll?.length || v.genutzt).map(([t, v]) => `${v.seasonId}:${t}`) },
  { name: "Manager-Wechsel", lese: buch("managerWechsel") },
  { name: "Kredite neu", lese: buch("loans") },
  { name: "Ereignis-Briefe", lese: (_g, ss) => ss.ereignisBuch?.eintraege ?? [] },
  { name: "Ansprachen", lese: buch("ansprachen") },
  { name: "Ansagen vor dem Spieltag", lese: buch("ansagen") },
  { name: "Derbys", lese: buch("derbyBuch") },
  { name: "Verletzungswuerfe mit Verletzung", lese: (_g, ss) => liste(ss.injuryEvents).filter((e) => e.injured !== false && e.injuryTier !== "none") },
  { name: "Karriereenden", lese: (_g, ss) => (ss.karriereBuch?.entscheidungen ?? []).map((e: Obj) => `${ss.karriereBuch.seasonId}:${e.playerId}`) },
  { name: "Aufstiegsspiele", lese: (_g, ss) => (ss.aufstiegPlayoffErgebnis?.duelle ?? []).map((_d: Obj, i: number) => `${ss.aufstiegPlayoffErgebnis.seasonId}:${i}`) },
  { name: "Disziplin-Medaillen vergeben", lese: (_g, ss) => (ss.medaillenVergabe ? [`${ss.medaillenVergabe.seasonId ?? "?"}:medaillen`] : []) },
  { name: "Saison-Auszeichnungen vergeben", lese: (_g, ss) => (ss.awardsVergabe ? [`${ss.awardsVergabe.seasonId ?? "?"}:awards`] : []) },
  { name: "Apron-Abrechnung", lese: buch("apronSettlementLogs") },
  { name: "Gebaeude gebaut oder ausgebaut", lese: buch("facilityEvents") },
  { name: "Sponsor-Ereignisse", lese: buch("sponsorEvents") },
  { name: "Streit im eigenen Team", lese: buch("frustBuch") },
  // Zustand statt Buch: je Paar und Stufe einmal, gezaehlt wird, was in der Saison neu dazukommt.
  { name: "Freundschaften und Buende (Spielerpaare)", lese: (g) => beziehungsPaare(g, "freund") },
  { name: "Rivalitaeten (Spielerpaare)", lese: (g) => beziehungsPaare(g, "rivale") },
  { name: "Bestechungsfaelle", lese: (_g, ss) => ss.bestechungsBuch?.faelle ?? [] },
  { name: "Neid auf ein Gehalt", lese: buch("neidStimmungen") },
  { name: "Geruechte (Scouting)", lese: buch("scoutGeruechte") },
  { name: "Wechselwuensche", lese: (_g, ss) => liste(ss.wechselWuensche).map((w) => `${w.teamId}:${w.playerId}:${w.seit ?? ""}`) },
  { name: "Gehaltsgespraech/Beschwerde unter vier Augen (Brief S91)", lese: (_g, ss) => (ss.ereignisBuch?.eintraege ?? []).filter((e: Obj) => e.katalogNr === "S91") },
  { name: "Karten (Gelb, Zeitstrafe, Rot)", lese: (_g, ss) => (ss.kartenStrafenStand?.strafen ?? []).map((k: Obj) => `${k.s}:${k.m}:${k.d}:${k.p}:${k.art}`) },
  { name: "Sperren (Karten oder Bestechung)", lese: (_g, ss) => ss.kartenKonto?.sperren ?? [] },
  { name: "Nachfolger nach Karriereende (Wiedergeburt)", lese: (_g, ss) => Object.entries((ss.ehemalige ?? {}) as Obj).filter(([, e]) => e.nachfolgerId).map(([id]) => id) },
  { name: "Aufsteiger", lese: (_g, ss) => liste(ss.leagueMovementLogs).flatMap((l) => (l.promotedTeamIds ?? []).map((t: string) => `${l.seasonId}:${t}`)) },
  { name: "Absteiger", lese: (_g, ss) => liste(ss.leagueMovementLogs).flatMap((l) => (l.relegatedTeamIds ?? []).map((t: string) => `${l.seasonId}:${t}`)) },
  { name: "Ausland: Spieler mit Einsatz", lese: (g) => (auslandsWertung(g)?.spieler ?? []).map((z) => `${g.season.id}:${z[0]}`) },
];

export type SaisonKennzahlen = {
  saison: number;
  /** C: Einnahmen aus Verkaeufen ins Ausland minus Kaeufe von dort. */
  nettoAusland: number;
  verkaufInsAusland: number;
  kaufAusDemAusland: number;
  weltStaerke: { attributSumme: number; rating: number; spieler: number };
  gehaltZuEinnahmen: Record<string, number>;
  klassen: { unsere: Record<string, number>; ausland: Record<string, number>; frei: Record<string, number> };
  ausland: { spielerMitEinsatz: number; einsaetze: number; playerPunkte: number; bisSpieltag: number };
  marktwerte: Record<string, { n: number; aktiv: number; median: number; bestesZehntel: number }>;
  /** Klub-Linie (`docs/regeln/klub-philosophie.md`): T von L Klubs mit Linie in den Top 5; F standen am Start nicht dort. */
  linien?: { mitLinie: number; steht: number; startOffen: number; neuStehend: number; kaeufeLinie: number };
  /** Die Staerksten der Welt zum Start: Wechsel zwischen unseren Ligen und dem Ausland. */
  starke?: { zuUns: number; insAusland: number; netto: number; beiUns: number };
};

/** So viele Spieler gelten als stark (Attributsumme, weltweit), wie beim Liga-Ansehen. */
const STARKE = 300;

/** Vergleichsstand vom Saisonbeginn (bzw. vom Ende der Vorsaison, damit das Fenster dazwischen mitzaehlt). */
export type SaisonStart = { offen: string[]; transferIds: string[]; starkeUnsere: string[]; starkeAusland: string[] };

const attributSumme = (p: GameState["players"][number]) => ATTRIBUTE.reduce((a, k) => a + Number((p.attributeSheetStats as unknown as Obj | undefined)?.[k] ?? 0), 0);
const kaderUnsere = (g: GameState) => new Set(g.rosters.map((r) => r.playerId));
const kaderAusland = (g: GameState) => new Set((g.schattenWelt?.teams ?? []).flatMap((t) => t.spieler.map((s) => s.p)));

export function saisonStart(g: GameState): SaisonStart {
  const unsere = kaderUnsere(g);
  const ausland = kaderAusland(g);
  const starke = g.players.map((p) => ({ id: p.id, s: attributSumme(p) })).sort((a, b) => b.s - a.s || a.id.localeCompare(b.id)).slice(0, STARKE);
  return {
    offen: g.teams.filter((t) => philosophieFuer(g, t.teamId)?.steht === false).map((t) => t.teamId),
    transferIds: (g.transferHistory as unknown as Obj[]).map((e) => schluessel(e)),
    starkeUnsere: starke.filter((x) => unsere.has(x.id)).map((x) => x.id),
    starkeAusland: starke.filter((x) => ausland.has(x.id)).map((x) => x.id),
  };
}

function linienUndStarke(g: GameState, start: SaisonStart): Pick<SaisonKennzahlen, "linien" | "starke"> {
  const linien = g.teams.flatMap((t) => {
    const ph = philosophieFuer(g, t.teamId);
    return ph ? [{ teamId: t.teamId, steht: ph.steht }] : [];
  });
  const offen = new Set(start.offen);
  const alt = new Set(start.transferIds);
  const kaeufeLinie = (g.transferHistory as unknown as Obj[]).filter(
    (e) => !alt.has(schluessel(e)) && e.transferType === "buy" && offen.has(e.toTeamId) && istLinienTraeger(g, e.toTeamId, e.playerId),
  ).length;
  const unsere = kaderUnsere(g);
  const ausland = kaderAusland(g);
  const zuUns = start.starkeAusland.filter((id) => unsere.has(id)).length;
  const insAusland = start.starkeUnsere.filter((id) => ausland.has(id)).length;
  return {
    linien: { mitLinie: linien.length, steht: linien.filter((l) => l.steht).length, startOffen: offen.size, neuStehend: linien.filter((l) => l.steht && offen.has(l.teamId)).length, kaeufeLinie },
    starke: { zuUns, insAusland, netto: zuUns - insAusland, beiUns: saisonStart(g).starkeUnsere.length },
  };
}

export type Kohorten = Record<"jung_unsere" | "jung_ausland" | "alt_unsere" | "alt_ausland", string[]>;

const r1 = (x: number) => Math.round(x * 10) / 10;
const perzentil = (w: number[], p: number) => {
  const s = [...w].sort((a, b) => a - b);
  return s.length ? r1(s[Math.floor(p * (s.length - 1))]!) : 0;
};

export type Helfer = {
  ligaVon: (g: GameState, teamId: string) => string | null;
  festeEinnahmen: (g: GameState, teamId: string) => number;
  alter: (g: GameState, playerId: string) => number | null;
  marktwert: (g: GameState, playerId: string) => number;
};

/** Junge (bis 22, Marktwert unter 20) und alte Stars (ab 31, ab 50), einmal am Anfang festgelegt. */
export function bildeKohorten(g: GameState, h: Helfer): Kohorten {
  const unsere = new Set(g.rosters.map((r) => r.playerId));
  const ausland = new Set((g.schattenWelt?.teams ?? []).flatMap((t) => t.spieler.map((s) => s.p)));
  const k: Kohorten = { jung_unsere: [], jung_ausland: [], alt_unsere: [], alt_ausland: [] };
  for (const p of g.players) {
    const wo = unsere.has(p.id) ? "unsere" : ausland.has(p.id) ? "ausland" : null;
    if (!wo) continue;
    const alter = h.alter(g, p.id);
    if (alter == null) continue;
    const mw = h.marktwert(g, p.id);
    if (alter <= 22 && mw < 20) k[`jung_${wo}`].push(p.id);
    if (alter >= 31 && mw >= 50) k[`alt_${wo}`].push(p.id);
  }
  return k;
}

export class FunktionsZaehler {
  private gesehen = new Map<string, Set<string>>();
  /** Stand vor der ersten Saison dieses Laufs: was schon da war, zaehlt nicht. */
  private vorher = new Set<string>();
  private ausland: SaisonKennzahlen["ausland"] = { spielerMitEinsatz: 0, einsaetze: 0, playerPunkte: 0, bisSpieltag: 0 };

  constructor(anfang?: GameState) {
    if (!anfang) return;
    this.sammle(anfang);
    for (const [name, s] of this.gesehen) for (const k of s) this.vorher.add(`${name}|${k}`);
    this.gesehen.clear();
  }

  /** Nach jeder Woche, jedem Spieltag, jedem Kontrollpunkt. */
  sammle(g: GameState): void {
    const ss = g.seasonState as unknown as Obj;
    const trage = (name: string, eintraege: any[]) => {
      let s = this.gesehen.get(name);
      if (!s) this.gesehen.set(name, (s = new Set()));
      for (const e of eintraege) {
        const k = schluessel(e);
        if (!this.vorher.has(`${name}|${k}`)) s.add(k);
      }
    };
    for (const f of FUNKTIONEN) trage(f.name, f.lese(g, ss));
    // Weitere Quellen, die nicht in der festen Liste stehen, erscheinen von selbst.
    for (const e of g.transferHistory as unknown as Obj[]) trage(`Alle Transfers: ${e.source ?? "?"} ${e.transferType ?? "?"}`, [e]);
    for (const e of liste(ss.contractEvents)) trage(`Vertragsereignis: ${e.eventType}`, [e]);

    const w = auslandsWertung(g);
    if (w && w.bisSpieltag >= this.ausland.bisSpieltag) {
      this.ausland = {
        spielerMitEinsatz: w.spieler.length,
        einsaetze: w.spieler.reduce((a, z) => a + z[2], 0),
        playerPunkte: r1(w.spieler.reduce((a, z) => a + z[1], 0)),
        bisSpieltag: w.bisSpieltag,
      };
    }
  }

  /** Schliesst die Saison ab: Zaehler je Funktion; die naechste Saison zaehlt nur noch Neues. */
  schliesseSaison(zusatz: Record<string, number>): { zaehler: Array<{ name: string; n: number }>; ausland: SaisonKennzahlen["ausland"] } {
    const zaehler = [...Object.entries(zusatz), ...[...this.gesehen].map(([name, s]) => [name, s.size] as [string, number])].map(([name, n]) => ({ name, n }));
    for (const f of FUNKTIONEN) if (!zaehler.some((z) => z.name === f.name)) zaehler.push({ name: f.name, n: 0 });
    for (const [name, s] of this.gesehen) for (const k of s) this.vorher.add(`${name}|${k}`);
    this.gesehen.clear();
    const ausland = this.ausland;
    this.ausland = { spielerMitEinsatz: 0, einsaetze: 0, playerPunkte: 0, bisSpieltag: 0 };
    return { zaehler, ausland };
  }
}

/** Die festen Kennzahlen am Saisonende (nach dem Fenster zum Saisonwechsel, vor der neuen Saison). */
export function kennzahlen(input: {
  g: GameState;
  saison: number;
  seasonId: string;
  kohorten: Kohorten;
  ausland: SaisonKennzahlen["ausland"];
  /** Gehalt zu Einnahmen je Liga, gemessen waehrend der Saison (vor Auf-/Abstieg). */
  gehaltZuEinnahmen: Record<string, number>;
  helfer: Helfer;
  start?: SaisonStart;
}): SaisonKennzahlen {
  const { g, helfer: h } = input;
  const unsereTeams = new Set(g.teams.map((t) => t.teamId));
  const auslandKlubs = new Set((g.schattenWelt?.teams ?? []).map((t) => t.id));
  let verkauf = 0;
  let kauf = 0;
  for (const e of g.transferHistory as unknown as Obj[]) {
    if (e.seasonId !== input.seasonId) continue;
    if (e.transferType === "sell" && auslandKlubs.has(e.zielKlubId) && unsereTeams.has(e.fromTeamId)) verkauf += e.fee ?? 0;
    if (e.transferType === "buy" && auslandKlubs.has(e.fromTeamId) && unsereTeams.has(e.toTeamId)) kauf += e.fee ?? 0;
  }
  const attribute = g.players.map((p) => ATTRIBUTE.reduce((a, k) => a + Number((p.attributeSheetStats as unknown as Obj | undefined)?.[k] ?? 0), 0));
  const unsereSpieler = new Set(g.rosters.map((r) => r.playerId));
  const auslandSpieler = new Set((g.schattenWelt?.teams ?? []).flatMap((t) => t.spieler.map((s) => s.p)));
  const klassen: SaisonKennzahlen["klassen"] = { unsere: {}, ausland: {}, frei: {} };
  for (const p of g.players) {
    const wo = unsereSpieler.has(p.id) ? "unsere" : auslandSpieler.has(p.id) ? "ausland" : "frei";
    const c = String(p.className ?? "?");
    klassen[wo][c] = (klassen[wo][c] ?? 0) + 1;
  }
  const vorhanden = new Set(g.players.map((p) => p.id));
  const marktwerte: SaisonKennzahlen["marktwerte"] = {};
  for (const [name, ids] of Object.entries(input.kohorten)) {
    const aktiv = ids.filter((id) => vorhanden.has(id) && (unsereSpieler.has(id) || auslandSpieler.has(id)));
    const mw = aktiv.map((id) => h.marktwert(g, id));
    marktwerte[name] = { n: ids.length, aktiv: aktiv.length, median: perzentil(mw, 0.5), bestesZehntel: perzentil(mw, 0.9) };
  }
  return {
    saison: input.saison,
    nettoAusland: r1(verkauf - kauf),
    verkaufInsAusland: r1(verkauf),
    kaufAusDemAusland: r1(kauf),
    weltStaerke: {
      attributSumme: r1(attribute.reduce((a, b) => a + b, 0) / Math.max(1, attribute.length)),
      rating: r1(g.players.reduce((a, p) => a + (p.rating ?? 0), 0) / Math.max(1, g.players.length)),
      spieler: g.players.length,
    },
    gehaltZuEinnahmen: input.gehaltZuEinnahmen,
    klassen,
    ausland: input.ausland,
    marktwerte,
    ...(input.start ? linienUndStarke(g, input.start) : {}),
  };
}

/** Gehaltssumme zu festen Einnahmen je Liga in Prozent; Ausland aus dem eigenen Verlauf (Gehaltsquote je Gebiet). */
export function gehaltZuEinnahmenJeLiga(g: GameState, h: Helfer): Record<string, number> {
  const gehalt: Record<string, number> = {};
  const fest: Record<string, number> = {};
  for (const t of g.teams) {
    const liga = h.ligaVon(g, t.teamId) ?? "?";
    gehalt[liga] = (gehalt[liga] ?? 0) + g.rosters.filter((r) => r.teamId === t.teamId).reduce((a, r) => a + (r.salary ?? 0), 0);
    fest[liga] = (fest[liga] ?? 0) + h.festeEinnahmen(g, t.teamId);
  }
  const aus = Object.fromEntries(Object.keys(gehalt).map((l) => [l, r1((100 * gehalt[l]!) / Math.max(1e-9, fest[l]!))]));
  const verlauf = (g.schattenWelt?.verlauf ?? []) as unknown as Array<{ saison: number; k: string; gehaltsquote: number }>;
  const letzte = Math.max(0, ...verlauf.map((v) => v.saison));
  for (const v of verlauf.filter((x) => x.saison === letzte)) aus[`ausland ${v.k}`] = r1(100 * v.gehaltsquote);
  return aus;
}

export function funktionenAlsMarkdown(saison: number, zaehler: Array<{ name: string; n: number }>): string {
  const nie = zaehler.filter((z) => z.n === 0);
  return [
    `## Saison ${saison}: jede Funktion mit Zaehler`,
    "",
    nie.length ? `**Nie passiert (${nie.length}):** ${nie.map((z) => z.name).join("; ")}` : "Alles kam mindestens einmal vor.",
    "",
    "| Funktion | Zaehler | |",
    "|---|---|---|",
    ...[...zaehler].sort((a, b) => a.n - b.n).map((z) => `| ${z.name} | ${z.n} | ${z.n === 0 ? "**NIE**" : ""} |`),
    "",
  ].join("\n");
}

export function kennzahlenAlsMarkdown(k: SaisonKennzahlen[]): string {
  const tab = (kopf: string[], zeilen: unknown[][]) => [`| ${kopf.join(" | ")} |`, `|${kopf.map(() => "---").join("|")}|`, ...zeilen.map((z) => `| ${z.join(" | ")} |`)].join("\n");
  const spalten = ["", ...k.map((x) => `S${x.saison}`)];
  const zeile = (name: string, wert: (x: SaisonKennzahlen) => unknown) => [name, ...k.map(wert)];
  const schluesselVon = (hole: (x: SaisonKennzahlen) => object) => [...new Set(k.flatMap((x) => Object.keys(hole(x))))].sort();
  return [
    "## Feste Kennzahlen je Saison",
    "",
    tab(spalten, [
      zeile("Netto Ausland (C)", (x) => x.nettoAusland),
      zeile("Verkauf ins Ausland (C)", (x) => x.verkaufInsAusland),
      zeile("Kauf aus dem Ausland (C)", (x) => x.kaufAusDemAusland),
      zeile("Weltstaerke: Attributsumme je Spieler", (x) => x.weltStaerke.attributSumme),
      zeile("Weltstaerke: Rating je Spieler", (x) => x.weltStaerke.rating),
      ...schluesselVon((x) => x.gehaltZuEinnahmen).map((l) => zeile(`Gehalt zu Einnahmen ${l} (%)`, (x) => x.gehaltZuEinnahmen[l] ?? "-")),
      zeile("Klubs mit Linie in den Top 5 ihrer Hauptachse", (x) => (x.linien ? `${x.linien.steht}/${x.linien.mitLinie}` : "-")),
      zeile("Davon am Start noch nicht: jetzt Top 5 / Kaeufe auf der Linie", (x) => (x.linien ? `${x.linien.neuStehend}/${x.linien.startOffen} / ${x.linien.kaeufeLinie}` : "-")),
      zeile("Starke Spieler: aus dem Ausland zu uns / von uns ins Ausland (netto)", (x) => (x.starke ? `${x.starke.zuUns} / ${x.starke.insAusland} (${x.starke.netto})` : "-")),
      zeile(`Von den ${STARKE} Staerksten bei uns`, (x) => x.starke?.beiUns ?? "-"),
      zeile("Ausland: Spieler mit Einsatz", (x) => x.ausland.spielerMitEinsatz),
      zeile("Ausland: Einsaetze", (x) => x.ausland.einsaetze),
      zeile("Ausland: Playerpunkte", (x) => x.ausland.playerPunkte),
      ...schluesselVon((x) => x.marktwerte).flatMap((n) => [
        zeile(`${n}: noch aktiv`, (x) => `${x.marktwerte[n]?.aktiv ?? "-"}/${x.marktwerte[n]?.n ?? "-"}`),
        zeile(`${n}: Marktwert Median / bestes Zehntel`, (x) => `${x.marktwerte[n]?.median ?? "-"} / ${x.marktwerte[n]?.bestesZehntel ?? "-"}`),
      ]),
    ]),
    "",
    "### Klassenverteilung (unsere / Ausland / frei)",
    "",
    tab(spalten, schluesselVon((x) => ({ ...x.klassen.unsere, ...x.klassen.ausland, ...x.klassen.frei })).map((c) => zeile(c, (x) => `${x.klassen.unsere[c] ?? 0} / ${x.klassen.ausland[c] ?? 0} / ${x.klassen.frei[c] ?? 0}`))),
    "",
  ].join("\n");
}
