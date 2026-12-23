/**
 * BERICHT DES EIN-SAISON-TESTS (Chris, 21.12.): aus den Kontrollpunkten eines echten Saisonlaufs (`scripts/messe-saisonlauf-echt.ts`) wird EIN Bericht gebaut,
 * der je Kontrollpunkt (nach Draft, nach Mittelfenster, Saisonende, Start der nächsten Saison) und je Team, Liga und Gebiet (Olympiade L1/L2, Ausland je Gebiet und Liga)
 * zeigt: Kasse, Vermögen (Kasse plus Marktwert des Kaders), Gehalt zu festen Einnahmen, Kadergröße, Marktwert-Entwicklung, Spielerentwicklung nach Quelle,
 * Gebäude und Transfers mit Grund. Oben steht eine Ampel. Reine Messung: liest nur, schreibt nichts in den Spielstand.
 *
 * Dieses Modul ist rein (kein Zugriff auf Umgebung oder Datenbank), damit `tests/saisonlauf-bericht.test.ts` es mit Kunstdaten prüfen kann. Alles, was Spielregeln
 * liest (Liga eines Teams, feste Einnahmen, gebuchte Trainingstage), kommt über `Lesehilfen` aus dem Skript.
 *
 * ENTWICKLUNG NACH QUELLE: der Trainingsverlauf (`player.seasonTrainingAccumulator.verlauf`) kennt je Tag nur Training T, Einsätze L und Abbau A. Die Aufteilung auf
 * Einrichtung, Anlage, Team, Entfaltung und Alter nimmt `gebuchteQuellen` mit den Faktoren, die der Spieler am Anfang des Abschnitts hatte (`referenzQuellenFuerSpieler`);
 * die Summen T, L, A bleiben die gebuchten. Was die echte Attributänderung darüber hinaus bewegt (Saisonabschluss-Buchung, Saisonwechsel, Obergrenze), steht als „nicht aus
 * dem Verlauf“. Wechselt ein Spieler im Abschnitt das Team, zählt der Abschnitt für sein Team am Ende. Das Ausland und der freie Pool haben keinen Verlauf: dort steht nur die
 * Attribut- und Stärkeänderung.
 */
import type { GameState, Player, SeasonState } from "@/lib/data/olyDataTypes";
import { addiereQuellen, gebuchteQuellen, leereQuellen, type GebuchterTag, type TagesQuellen, type ZuwachsQuellen } from "@/lib/training/zuwachs-quellen";

export const ATTRIBUTE = ["power", "health", "stamina", "intelligence", "awareness", "determination", "speed", "dexterity", "charisma", "will", "spirit", "torment"] as const;

/** Schwellen der Ampel (Annahmen des Berichts, nicht Spielregeln; hier an einer Stelle änderbar). */
export const AMPEL_SCHWELLEN = {
  /** Kader 12 bis 16 (Mindestkader 12, Chris 22.12.). Grün: alle Teams drin; gelb: bis 10 % der Teams draußen; rot: mehr. */
  kaderMin: 12,
  kaderMax: 16,
  kaderAusserhalbGelb: 0.1,
  /** Gehalt zu festen Einnahmen (Liga-Mittel, %): 100 = Zielquote, 110 = harte Sperre des Vorstands (`GEHALT_HARTE_SPERRE`). */
  gehaltZuFestGruen: 100,
  gehaltZuFestGelb: 110,
  /** Anteil der Teams mit Kasse unter 0: grün 0, gelb bis 10 %, rot darüber. */
  minusGelb: 0.1,
  /** Änderung gegenüber dem ersten Punkt in % (Vermögen, Marktwert gleicher Spieler): grün ab −5, gelb ab −15, darunter rot. */
  verlustGruen: -5,
  verlustGelb: -15,
  /** Ø Änderung der Spielerstärke (rating) je Spieler und Saison: Korridor −1 bis +1 grün, bis ±2 gelb (Regel „Korridor“ der Entwicklung). */
  staerkeGruen: 1,
  staerkeGelb: 2,
  /** Anteil der echten Attributänderung, den der Trainingsverlauf erklärt (%): grün ab 80, gelb ab 50. */
  erklaertGruen: 80,
  erklaertGelb: 50,
} as const;

export type Farbe = "gruen" | "gelb" | "rot" | "grau";
export type PunktTyp = "draft" | "mitte" | "ende" | "start";

/** Was das Skript über das Spiel wissen muss, ohne dass dieses Modul Spiellogik lädt. */
export type Lesehilfen = {
  /** Liga unseres Teams, `null` wenn unbekannt. */
  ligaVon: (g: GameState, teamId: string) => "liga1" | "liga2" | null;
  /** Feste Einnahmen je Saison eines unserer Teams (C). */
  festeEinnahmen: (g: GameState, teamId: string) => number;
};

export type TeamPunkt = {
  teamId: string;
  name: string;
  gruppe: string;
  mensch: boolean;
  n: number;
  kasse: number;
  kaderMw: number;
  vermoegen: number;
  gehalt: number;
  fest: number | null;
  gehaltZuFestPct: number | null;
  /** Gebäudestufen je Gebäude (`null` im Ausland: dort gibt es keine Gebäude). */
  stufen: Record<string, number> | null;
};

export type SpielerPunkt = {
  id: string;
  /** Team (Olympiade oder Ausland), `null` = freier Pool. */
  team: string | null;
  gruppe: string;
  mw: number;
  rating: number;
  /** Summe der zwölf Attribute, `null` ohne vollen Bogen. */
  attr: number | null;
};

export type WechselZeile = {
  art: "buy" | "sell" | "contract_exit";
  quelle: string;
  grund: string | null;
  ablöse: number;
  /** Gruppe des Teams, das kauft bzw. verkauft bzw. den Vertrag beendet. */
  gruppe: string;
};

export type EntwTeam = { spieler: number; mitFaktoren: number; quellen: ZuwachsQuellen };

export type Punkt = {
  label: string;
  typ: PunktTyp;
  /** Saisonnummer, zu der der Punkt gehört (der Punkt „Start“ nach Saison s trägt s + 1). */
  saisonNr: number;
  saisonId: string;
  phase: string;
  spieltag: string | null;
  teams: TeamPunkt[];
  spieler: SpielerPunkt[];
  /** Transfers der Olympiade-Teams seit dem letzten Punkt (aus `transferHistory`). */
  wechsel: WechselZeile[];
  /** Laufende Gebäudebauten (Teams mit mindestens einem Bau). */
  laufendeBauten: number;
  /** Ausland: Handel der Saison laut Welt (`schattenWelt.handel`), falls vorhanden. */
  handelAusland: { saison: number; intern: number; internVolumen: number; vonUns: number; vonUnsVolumen: number } | null;
  /** Entwicklung nach Quelle je Olympiade-Team seit dem letzten Punkt (`null` am ersten Punkt). */
  entwicklung: Record<string, EntwTeam> | null;
};

const r1 = (x: number, n = 1) => Math.round(x * 10 ** n) / 10 ** n;
const summe = (a: number[]) => a.reduce((x, y) => x + y, 0);
const mittel = (a: number[]) => (a.length ? summe(a) / a.length : 0);

export function gruppeOly(liga: "liga1" | "liga2" | null): string {
  return liga === "liga1" ? "OLY-L1" : liga === "liga2" ? "OLY-L2" : "OLY-L?";
}

export const GRUPPEN_REIHE = ["OLY-L1", "OLY-L2", "AUR-L1", "AUR-L2", "SOL-L1", "SOL-L2", "BRU-L1", "BRU-L2", "VES-L1", "VES-L2"];

function attributSumme(p: Player): number | null {
  const stats = p.attributeSheetStats as unknown as Record<string, number | null | undefined> | undefined;
  if (!stats) return null;
  let s = 0;
  for (const a of ATTRIBUTE) {
    const w = stats[a];
    if (typeof w !== "number" || !Number.isFinite(w)) return null;
    s += w;
  }
  return s;
}

/** Liest einen Kontrollpunkt aus dem Spielstand. `historie` = die Transfers seit dem letzten Punkt. */
export function liesPunkt(
  g: GameState,
  opt: { label: string; typ: PunktTyp; saisonNr: number; hilfen: Lesehilfen; historie: GameState["transferHistory"]; entwicklung: Record<string, EntwTeam> | null },
): Punkt {
  const ss = g.seasonState as SeasonState;
  const mw = new Map(g.players.map((p) => [p.id, p.marketValue ?? 0] as const));
  const gehalt = new Map<string, number>();
  const kader = new Map<string, string[]>();
  for (const e of g.rosters) {
    gehalt.set(e.teamId, (gehalt.get(e.teamId) ?? 0) + (e.salary ?? 0));
    kader.set(e.teamId, [...(kader.get(e.teamId) ?? []), e.playerId]);
  }
  const fac = (ss.teamFacilities ?? {}) as Record<string, { facilities?: Record<string, { level?: number }> }>;
  const gruppeVon = new Map<string, string>();
  const teams: TeamPunkt[] = g.teams.map((t) => {
    const gruppe = gruppeOly(opt.hilfen.ligaVon(g, t.teamId));
    gruppeVon.set(t.teamId, gruppe);
    const ids = kader.get(t.teamId) ?? [];
    const kaderMw = summe(ids.map((i) => mw.get(i) ?? 0));
    const geh = gehalt.get(t.teamId) ?? 0;
    const fest = opt.hilfen.festeEinnahmen(g, t.teamId);
    const stufen: Record<string, number> = {};
    for (const [id, f] of Object.entries(fac[t.teamId]?.facilities ?? {})) stufen[id] = f.level ?? 0;
    return {
      teamId: t.teamId,
      name: t.name,
      gruppe,
      mensch: Boolean(t.humanControlled),
      n: ids.length,
      kasse: t.cash ?? 0,
      kaderMw,
      vermoegen: (t.cash ?? 0) + kaderMw,
      gehalt: geh,
      fest: fest > 0 ? fest : null,
      gehaltZuFestPct: fest > 0 ? (100 * geh) / fest : null,
      stufen,
    };
  });
  const ortVon = new Map<string, { team: string; gruppe: string }>();
  for (const e of g.rosters) ortVon.set(e.playerId, { team: e.teamId, gruppe: gruppeVon.get(e.teamId) ?? "OLY-L?" });
  const sw = g.schattenWelt;
  if (sw) {
    for (const t of sw.teams) {
      const gruppe = `${t.k}-L${t.liga}`;
      gruppeVon.set(t.id, gruppe);
      const ids = t.spieler.map((v) => v.p);
      const kaderMw = summe(ids.map((i) => mw.get(i) ?? 0));
      const geh = summe(t.spieler.map((v) => v.g ?? 0));
      teams.push({ teamId: t.id, name: t.id, gruppe, mensch: false, n: ids.length, kasse: t.kasse, kaderMw, vermoegen: t.kasse + kaderMw, gehalt: geh, fest: null, gehaltZuFestPct: null, stufen: null });
      for (const v of t.spieler) ortVon.set(v.p, { team: t.id, gruppe });
    }
  }
  const spieler: SpielerPunkt[] = g.players.map((p) => {
    const ort = ortVon.get(p.id);
    return { id: p.id, team: ort?.team ?? null, gruppe: ort?.gruppe ?? "frei", mw: p.marketValue ?? 0, rating: p.rating ?? 0, attr: attributSumme(p) };
  });
  const wechsel: WechselZeile[] = opt.historie.map((e) => {
    const team = e.transferType === "sell" || e.transferType === "contract_exit" ? e.fromTeamId : e.toTeamId;
    return { art: e.transferType, quelle: e.source ?? "?", grund: e.grund ?? null, ablöse: e.fee ?? 0, gruppe: gruppeVon.get(team ?? "") ?? "OLY-L?" };
  });
  const bauten = (ss.gebaeudeBauten ?? {}) as Record<string, Record<string, unknown>>;
  const handel = sw?.handel?.length ? sw.handel[sw.handel.length - 1]! : null;
  return {
    label: opt.label,
    typ: opt.typ,
    saisonNr: opt.saisonNr,
    saisonId: g.season.id,
    phase: String(g.gamePhase),
    spieltag: g.matchdayState?.matchdayId ?? null,
    teams,
    spieler,
    wechsel,
    laufendeBauten: Object.values(bauten).filter((b) => Object.keys(b ?? {}).length > 0).length,
    handelAusland: handel ? { saison: handel.saison, intern: handel.intern, internVolumen: handel.internVolumen, vonUns: handel.vonUns, vonUnsVolumen: handel.vonUnsVolumen } : null,
    entwicklung: opt.entwicklung,
  };
}

/**
 * Verfolgt die gebuchten Trainingstage je Spieler von Punkt zu Punkt und teilt sie je Olympiade-Team nach Quelle auf (siehe Kopf).
 * `erfasse` immer an jedem Kontrollpunkt aufrufen, der erste Aufruf legt nur die Basis (Rückgabe `null`).
 */
export class EntwicklungsVerfolger {
  private stand = new Map<string, { gezaehlt: number; faktoren: TagesQuellen | null }>();
  private erster = true;

  erfasse(
    g: GameState,
    hilfen: { tageVon: (g: GameState, p: Player) => GebuchterTag[]; faktoren: (g: GameState, ids: readonly string[]) => Map<string, TagesQuellen> | null },
    naechsteFaktoren: boolean,
  ): Record<string, EntwTeam> | null {
    const teamVon = new Map(g.rosters.map((e) => [e.playerId, e.teamId] as const));
    const ergebnis: Record<string, EntwTeam> = {};
    const basis = this.erster;
    for (const p of g.players) {
      const tage = hilfen.tageVon(g, p);
      const st = this.stand.get(p.id);
      const team = teamVon.get(p.id);
      if (!basis && team) {
        const neu = tage.slice(st?.gezaehlt ?? 0);
        const z = (ergebnis[team] ??= { spieler: 0, mitFaktoren: 0, quellen: leereQuellen() });
        z.spieler += 1;
        if (st?.faktoren) z.mitFaktoren += 1;
        z.quellen = addiereQuellen(z.quellen, gebuchteQuellen(neu, st?.faktoren ?? null));
      }
      this.stand.set(p.id, { gezaehlt: tage.length, faktoren: st?.faktoren ?? null });
    }
    const faktoren = naechsteFaktoren ? hilfen.faktoren(g, [...teamVon.keys()]) : null;
    for (const [id, s] of this.stand) s.faktoren = faktoren?.get(id) ?? null;
    this.erster = false;
    return basis ? null : ergebnis;
  }
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------------------
// Auswertung
// ---------------------------------------------------------------------------------------------------------------------------------------------------------------

export type GruppenZeile = {
  gruppe: string;
  punkt: string;
  teams: number;
  kaderMittel: number;
  kaderMin: number;
  kaderMax: number;
  ausserhalbKader: number;
  kasseMittel: number;
  kasseMin: number;
  kasseSumme: number;
  imMinus: number;
  kaderMwMittel: number;
  vermoegenMittel: number;
  vermoegenSumme: number;
  gehaltMittel: number;
  festMittel: number | null;
  gehaltZuFestPct: number | null;
  teamsUeberSperre: number | null;
};

export type MarktwertZeile = {
  von: string;
  nach: string;
  gruppe: string;
  kaderMwVorSumme: number;
  kaderMwNachSumme: number;
  gleicheSpieler: number;
  gleicheDelta: number;
  gleichePct: number;
  zugaenge: number;
  zugangMw: number;
  abgaenge: number;
  abgangMw: number;
};

export type EntwicklungsZeile = {
  von: string;
  nach: string;
  gruppe: string;
  /** Spieler, die in beiden Punkten in der Gruppe bzw. im Team sind. */
  spieler: number;
  dAttrJeSpieler: number;
  dStaerkeJeSpieler: number;
  /** Quellen je Spieler (Attributpunkte), nur Olympiade. */
  quellenJeSpieler: ZuwachsQuellen | null;
  quellenNetto: number | null;
  /** Attributänderung, die der Verlauf nicht erklärt (je Spieler), nur Olympiade. */
  nichtAusVerlauf: number | null;
  erklaertPct: number | null;
  mitFaktorenPct: number | null;
};

export type GebaeudeZeile = {
  von: string;
  nach: string;
  gruppe: string;
  teamsMitBau: number;
  stufenNeu: number;
  stufenSummeMittel: number;
  jeGebaeude: Array<{ id: string; teamsMitStufe: number; stufenSumme: number; neueStufen: number; teamsGebaut: number }>;
  gebaut: Array<{ team: string; gebaeude: string; von: number; nach: number }>;
};

export type TransferZeile = { gruppe: string; art: string; quelle: string; grund: string; anzahl: number; ablöseSumme: number };

export type BewegungZeile = { gebiet: string; von: string; nach: string; art: string; grundAbgeleitet: string; anzahl: number };

export type AmpelZeile = { gruppe: string; kader: Farbe; gehaltZuFest: Farbe; kasse: Farbe; vermoegen: Farbe; marktwert: Farbe; entwicklung: Farbe; erklaert: Farbe };
export type Befund = { farbe: Farbe; gruppe: string; kennzahl: string; punkt: string; text: string };

export type Bericht = {
  meta: Record<string, unknown>;
  punkte: Array<{ label: string; typ: PunktTyp; saisonNr: number; saisonId: string; phase: string; spieltag: string | null }>;
  gruppen: GruppenZeile[];
  teams: Array<{ punkt: string } & TeamPunkt>;
  marktwert: MarktwertZeile[];
  marktwertTeams: Array<{ von: string; nach: string; teamId: string; gruppe: string; kaderMwVor: number; kaderMwNach: number; gleicheDelta: number; gleichePct: number; zugangMw: number; abgangMw: number }>;
  entwicklung: EntwicklungsZeile[];
  entwicklungTeams: Array<{ saisonNr: number; teamId: string; gruppe: string } & EntwicklungsZeile>;
  /** Erster bis letzter Punkt: Änderung von Attributen und Stärke derselben Spieler über den ganzen Lauf (ohne Quellen). */
  entwicklungGesamt: EntwicklungsZeile[];
  gebaeude: GebaeudeZeile[];
  transfers: Array<{ punkt: string; zeilen: TransferZeile[] }>;
  bewegungen: Array<{ von: string; nach: string; zeilen: BewegungZeile[] }>;
  handelAusland: Array<{ punkt: string } & NonNullable<Punkt["handelAusland"]>>;
  ampel: AmpelZeile[];
  befunde: Befund[];
  luecken: string[];
};

function gruppenZeile(gruppe: string, punkt: string, t: TeamPunkt[]): GruppenZeile {
  const n = t.map((x) => x.n);
  const fest = t.filter((x) => x.fest != null);
  const ausserhalb = t.filter((x) => x.n < AMPEL_SCHWELLEN.kaderMin || x.n > AMPEL_SCHWELLEN.kaderMax).length;
  return {
    gruppe,
    punkt,
    teams: t.length,
    kaderMittel: r1(mittel(n)),
    kaderMin: n.length ? Math.min(...n) : 0,
    kaderMax: n.length ? Math.max(...n) : 0,
    ausserhalbKader: ausserhalb,
    kasseMittel: r1(mittel(t.map((x) => x.kasse))),
    kasseMin: t.length ? r1(Math.min(...t.map((x) => x.kasse))) : 0,
    kasseSumme: r1(summe(t.map((x) => x.kasse))),
    imMinus: t.filter((x) => x.kasse < 0).length,
    kaderMwMittel: r1(mittel(t.map((x) => x.kaderMw))),
    vermoegenMittel: r1(mittel(t.map((x) => x.vermoegen))),
    vermoegenSumme: r1(summe(t.map((x) => x.vermoegen))),
    gehaltMittel: r1(mittel(t.map((x) => x.gehalt))),
    festMittel: fest.length ? r1(mittel(fest.map((x) => x.fest!))) : null,
    gehaltZuFestPct: fest.length ? r1((100 * mittel(fest.map((x) => x.gehalt))) / Math.max(1e-9, mittel(fest.map((x) => x.fest!)))) : null,
    teamsUeberSperre: fest.length ? fest.filter((x) => (x.gehaltZuFestPct ?? 0) > AMPEL_SCHWELLEN.gehaltZuFestGelb).length : null,
  };
}

function marktwertZeilen(vor: Punkt, nach: Punkt): { gruppen: MarktwertZeile[]; teams: Bericht["marktwertTeams"] } {
  const vorSp = new Map(vor.spieler.map((s) => [s.id, s] as const));
  const nachSp = new Map(nach.spieler.map((s) => [s.id, s] as const));
  const teamsNach = new Map(nach.teams.map((t) => [t.teamId, t] as const));
  const teamsVor = new Map(vor.teams.map((t) => [t.teamId, t] as const));
  // Je Team: Spieler vorher und nachher (nach Teamzugehörigkeit des jeweiligen Punkts).
  const imTeam = (p: Punkt) => {
    const m = new Map<string, SpielerPunkt[]>();
    for (const s of p.spieler) if (s.team) m.set(s.team, [...(m.get(s.team) ?? []), s]);
    return m;
  };
  const vorTeam = imTeam(vor);
  const nachTeam = imTeam(nach);
  const teamZeilen: Bericht["marktwertTeams"] = [];
  const gruppenAkku = new Map<string, MarktwertZeile>();
  const leer = (gruppe: string): MarktwertZeile => ({ von: vor.label, nach: nach.label, gruppe, kaderMwVorSumme: 0, kaderMwNachSumme: 0, gleicheSpieler: 0, gleicheDelta: 0, gleichePct: 0, zugaenge: 0, zugangMw: 0, abgaenge: 0, abgangMw: 0 });
  for (const [teamId, tn] of teamsNach) {
    const jetzt = nachTeam.get(teamId) ?? [];
    const frueher = vorTeam.get(teamId) ?? [];
    const vorIds = new Set(frueher.map((s) => s.id));
    const nachIds = new Set(jetzt.map((s) => s.id));
    let gleicheDelta = 0;
    let gleicheMwVor = 0;
    let gleiche = 0;
    let zugang = 0;
    let zugangMw = 0;
    for (const s of jetzt) {
      if (vorIds.has(s.id)) {
        gleiche += 1;
        gleicheDelta += s.mw - (vorSp.get(s.id)?.mw ?? s.mw);
        gleicheMwVor += vorSp.get(s.id)?.mw ?? s.mw;
      } else {
        zugang += 1;
        zugangMw += s.mw;
      }
    }
    let abgang = 0;
    let abgangMw = 0;
    for (const s of frueher) {
      if (!nachIds.has(s.id)) {
        abgang += 1;
        abgangMw += nachSp.get(s.id)?.mw ?? s.mw;
      }
    }
    const kaderMwVor = teamsVor.get(teamId)?.kaderMw ?? 0;
    teamZeilen.push({ von: vor.label, nach: nach.label, teamId, gruppe: tn.gruppe, kaderMwVor: r1(kaderMwVor), kaderMwNach: r1(tn.kaderMw), gleicheDelta: r1(gleicheDelta), gleichePct: gleicheMwVor > 0 ? r1((100 * gleicheDelta) / gleicheMwVor) : 0, zugangMw: r1(zugangMw), abgangMw: r1(abgangMw) });
    const a = gruppenAkku.get(tn.gruppe) ?? leer(tn.gruppe);
    a.kaderMwVorSumme += kaderMwVor;
    a.kaderMwNachSumme += tn.kaderMw;
    a.gleicheSpieler += gleiche;
    a.gleicheDelta += gleicheDelta;
    a.gleichePct += gleicheMwVor; // Zwischenwert: Summe der Marktwerte der gleichen Spieler vorher, unten in Prozent gewandelt
    a.zugaenge += zugang;
    a.zugangMw += zugangMw;
    a.abgaenge += abgang;
    a.abgangMw += abgangMw;
    gruppenAkku.set(tn.gruppe, a);
  }
  const gruppen = [...gruppenAkku.values()].map((a) => ({
    ...a,
    kaderMwVorSumme: r1(a.kaderMwVorSumme),
    kaderMwNachSumme: r1(a.kaderMwNachSumme),
    gleicheDelta: r1(a.gleicheDelta),
    gleichePct: a.gleichePct > 0 ? r1((100 * a.gleicheDelta) / a.gleichePct) : 0,
    zugangMw: r1(a.zugangMw),
    abgangMw: r1(a.abgangMw),
  }));
  return { gruppen: gruppen.sort((x, y) => GRUPPEN_REIHE.indexOf(x.gruppe) - GRUPPEN_REIHE.indexOf(y.gruppe)), teams: teamZeilen };
}

function jeSpieler(q: ZuwachsQuellen, n: number): ZuwachsQuellen {
  const d = Math.max(1, n);
  const o = {} as ZuwachsQuellen;
  // Nur die Zahlen mitteln; `formel` (Faktoren der Wachstumsformel) ist je Spieler und kein Summand.
  for (const [k, v] of Object.entries(q)) if (typeof v === "number") (o as unknown as Record<string, number>)[k] = r1(v / d, 2);
  return o;
}

export function nettoQuellen(q: ZuwachsQuellen): number {
  return q.einsaetze + q.training + q.einrichtung + q.anlage + q.team + q.entfaltung - q.abbauAlter - q.abbauRest;
}

function entwicklungsZeilen(vor: Punkt, nach: Punkt, mitQuellen = true): { gruppen: EntwicklungsZeile[]; teams: Array<{ teamId: string; gruppe: string } & EntwicklungsZeile> } {
  const vorSp = new Map(vor.spieler.map((s) => [s.id, s] as const));
  type Akku = { n: number; dAttr: number; dStaerke: number; quellen: ZuwachsQuellen; entwN: number; mitFaktoren: number; hatEntw: boolean };
  const neuAkku = (): Akku => ({ n: 0, dAttr: 0, dStaerke: 0, quellen: leereQuellen(), entwN: 0, mitFaktoren: 0, hatEntw: false });
  const jeGruppe = new Map<string, Akku>();
  const jeTeam = new Map<string, Akku & { gruppe: string }>();
  for (const s of nach.spieler) {
    const v = vorSp.get(s.id);
    if (!v || v.attr == null || s.attr == null) continue;
    const gruppe = s.gruppe;
    const a = jeGruppe.get(gruppe) ?? neuAkku();
    a.n += 1;
    a.dAttr += s.attr - v.attr;
    a.dStaerke += s.rating - v.rating;
    jeGruppe.set(gruppe, a);
    if (s.team && gruppe.startsWith("OLY")) {
      const t = jeTeam.get(s.team) ?? { ...neuAkku(), gruppe };
      t.n += 1;
      t.dAttr += s.attr - v.attr;
      t.dStaerke += s.rating - v.rating;
      jeTeam.set(s.team, t);
    }
  }
  const ent = mitQuellen ? nach.entwicklung : null;
  if (ent) {
    for (const [teamId, e] of Object.entries(ent)) {
      const t = jeTeam.get(teamId);
      if (!t) continue;
      t.quellen = addiereQuellen(t.quellen, e.quellen);
      t.entwN += e.spieler;
      t.mitFaktoren += e.mitFaktoren;
      t.hatEntw = true;
      const a = jeGruppe.get(t.gruppe);
      if (a) {
        a.quellen = addiereQuellen(a.quellen, e.quellen);
        a.entwN += e.spieler;
        a.mitFaktoren += e.mitFaktoren;
        a.hatEntw = true;
      }
    }
  }
  const zeile = (gruppe: string, a: Akku): EntwicklungsZeile => {
    const q = a.hatEntw ? a.quellen : null;
    const net = q ? nettoQuellen(q) : null;
    // Vergleich je Spieler: Attributänderung der gleichen Spieler gegen den Verlauf aller Kaderspieler des Abschnitts (die Mengen weichen nur bei Zu- und Abgängen ab).
    const dAttrMittel = a.dAttr / Math.max(1, a.n);
    const netMittel = net != null ? net / Math.max(1, a.entwN) : null;
    const nichtAus = netMittel != null ? dAttrMittel - netMittel : null;
    const erklaert = netMittel != null && Math.abs(dAttrMittel) > 1e-9 ? Math.max(0, 100 - (100 * Math.abs(dAttrMittel - netMittel)) / Math.abs(dAttrMittel)) : null;
    return {
      von: vor.label,
      nach: nach.label,
      gruppe,
      spieler: a.n,
      dAttrJeSpieler: r1(a.dAttr / Math.max(1, a.n), 2),
      dStaerkeJeSpieler: r1(a.dStaerke / Math.max(1, a.n), 2),
      quellenJeSpieler: q ? jeSpieler(q, a.entwN) : null,
      quellenNetto: netMittel != null ? r1(netMittel, 2) : null,
      nichtAusVerlauf: nichtAus != null ? r1(nichtAus, 2) : null,
      erklaertPct: erklaert != null ? r1(erklaert) : null,
      mitFaktorenPct: a.entwN > 0 ? r1((100 * a.mitFaktoren) / a.entwN) : null,
    };
  };
  return {
    gruppen: [...jeGruppe.entries()].map(([gruppe, a]) => zeile(gruppe, a)).sort((x, y) => GRUPPEN_REIHE.indexOf(x.gruppe) - GRUPPEN_REIHE.indexOf(y.gruppe)),
    teams: [...jeTeam.entries()].map(([teamId, a]) => ({ teamId, ...zeile(a.gruppe, a) })),
  };
}

function gebaeudeZeilen(vor: Punkt, nach: Punkt): GebaeudeZeile[] {
  const vorT = new Map(vor.teams.map((t) => [t.teamId, t] as const));
  type Akku = GebaeudeZeile & { _ids: Map<string, { teams: number; summe: number; neu: number; gebaut: number }>; _stufen: number[] };
  const jeGruppe = new Map<string, Akku>();
  for (const t of nach.teams) {
    if (!t.stufen) continue;
    const frisch: Akku = { von: vor.label, nach: nach.label, gruppe: t.gruppe, teamsMitBau: 0, stufenNeu: 0, stufenSummeMittel: 0, jeGebaeude: [], gebaut: [], _ids: new Map(), _stufen: [] };
    const z = jeGruppe.get(t.gruppe) ?? frisch;
    const alt = vorT.get(t.teamId)?.stufen ?? {};
    let gebaut = false;
    for (const [id, stufe] of Object.entries(t.stufen)) {
      const e = z._ids.get(id) ?? { teams: 0, summe: 0, neu: 0, gebaut: 0 };
      if (stufe > 0) e.teams += 1;
      e.summe += stufe;
      const vorher = alt[id] ?? 0;
      if (stufe > vorher) {
        gebaut = true;
        e.neu += stufe - vorher;
        e.gebaut += 1;
        z.stufenNeu += stufe - vorher;
        z.gebaut.push({ team: t.teamId, gebaeude: id, von: vorher, nach: stufe });
      }
      z._ids.set(id, e);
    }
    if (gebaut) z.teamsMitBau += 1;
    z._stufen.push(summe(Object.values(t.stufen)));
    jeGruppe.set(t.gruppe, z);
  }
  return [...jeGruppe.values()]
    .map((z) => ({
      von: z.von,
      nach: z.nach,
      gruppe: z.gruppe,
      teamsMitBau: z.teamsMitBau,
      stufenNeu: z.stufenNeu,
      stufenSummeMittel: r1(mittel(z._stufen)),
      jeGebaeude: [...z._ids.entries()].map(([id, e]) => ({ id, teamsMitStufe: e.teams, stufenSumme: e.summe, neueStufen: e.neu, teamsGebaut: e.gebaut })).sort((a, b) => b.stufenSumme - a.stufenSumme),
      gebaut: z.gebaut,
    }))
    .sort((x, y) => GRUPPEN_REIHE.indexOf(x.gruppe) - GRUPPEN_REIHE.indexOf(y.gruppe));
}

function transferZeilen(p: Punkt): TransferZeile[] {
  const m = new Map<string, TransferZeile>();
  for (const w of p.wechsel) {
    // Kauf-Gründe tragen „<Kaderplan-Grund> kader/opt“: für die Zählung nur der Kaderplan-Grund.
    const grund = w.grund ? (w.art === "buy" ? w.grund.split(" kader ")[0]! : w.grund) : "(ohne Grund)";
    const k = `${w.gruppe}|${w.art}|${w.quelle}|${grund}`;
    const z = m.get(k) ?? { gruppe: w.gruppe, art: w.art, quelle: w.quelle, grund, anzahl: 0, ablöseSumme: 0 };
    z.anzahl += 1;
    z.ablöseSumme = r1(z.ablöseSumme + w.ablöse);
    m.set(k, z);
  }
  return [...m.values()].sort((a, b) => GRUPPEN_REIHE.indexOf(a.gruppe) - GRUPPEN_REIHE.indexOf(b.gruppe) || b.anzahl - a.anzahl);
}

/** Wechsel zwischen zwei Punkten aus den Teamzugehörigkeiten; das Ausland führt keinen Grund, deshalb nur die abgeleitete Art. */
function bewegungsZeilen(vor: Punkt, nach: Punkt): BewegungZeile[] {
  const vorSp = new Map(vor.spieler.map((s) => [s.id, s] as const));
  const m = new Map<string, BewegungZeile>();
  for (const s of nach.spieler) {
    const v = vorSp.get(s.id);
    if (v && v.team === s.team) continue;
    const vonG = v ? v.gruppe : "neu";
    const nachG = s.gruppe;
    const gebiet = (g: string) => (g === "frei" ? "frei" : g.startsWith("OLY") ? "OLY" : g.slice(0, 3));
    const vg = gebiet(vonG);
    const ng = gebiet(nachG);
    let art: string;
    let grund: string;
    if (vg === "neu") {
      art = "neu in der Welt";
      grund = "Wiedergeburt oder neu erzeugter Spieler";
    } else if (vg === "frei") {
      art = "freier Markt → Team";
      grund = "Zugang aus dem Pool (Kauf, Füller oder Vertrag)";
    } else if (ng === "frei") {
      art = "Team → freier Markt";
      grund = "Abgang in den Pool (Vertragsende, Entlassung oder Verkauf an den Markt)";
    } else if (vg === ng && vg === "OLY") {
      art = "Team → Team (Olympiade)";
      grund = "direkter Handel unter Olympiade-Teams";
    } else if (vg === "OLY") {
      art = "Olympiade → Ausland";
      grund = "Auslandsangebot (Verkauf von uns)";
    } else if (ng === "OLY") {
      art = "Ausland → Olympiade";
      grund = "Kauf von einem Auslandsklub";
    } else if (vg === ng) {
      art = "Team → Team (im Gebiet)";
      grund = "Handel unter Klubs desselben Gebiets";
    } else {
      art = "Gebiet → Gebiet";
      grund = "Handel zwischen Gebieten";
    }
    const gebietZeile = ng === "frei" || ng === "neu" ? vg : ng;
    const k = `${gebietZeile}|${vonG}|${nachG}`;
    const z = m.get(k) ?? { gebiet: gebietZeile, von: vonG, nach: nachG, art, grundAbgeleitet: grund, anzahl: 0 };
    z.anzahl += 1;
    m.set(k, z);
  }
  // Spieler, die nicht mehr in der Welt sind (Karriereende o. ä.), zählen auch als Abgang aus ihrem Team.
  const nachIds = new Set(nach.spieler.map((s) => s.id));
  for (const v of vor.spieler) {
    if (nachIds.has(v.id) || !v.team) continue;
    const gebiet = v.gruppe.startsWith("OLY") ? "OLY" : v.gruppe.slice(0, 3);
    const k = `${gebiet}|${v.gruppe}|weg`;
    const z = m.get(k) ?? { gebiet, von: v.gruppe, nach: "weg", art: "Team → aus der Welt", grundAbgeleitet: "Karriereende oder Löschung", anzahl: 0 };
    z.anzahl += 1;
    m.set(k, z);
  }
  return [...m.values()].sort((a, b) => a.gebiet.localeCompare(b.gebiet) || b.anzahl - a.anzahl);
}

const RANG: Record<Farbe, number> = { grau: -1, gruen: 0, gelb: 1, rot: 2 };
function schlechter(a: Farbe, b: Farbe): Farbe {
  return RANG[b] > RANG[a] ? b : a;
}
function verlustFarbe(pct: number): Farbe {
  return pct >= AMPEL_SCHWELLEN.verlustGruen ? "gruen" : pct >= AMPEL_SCHWELLEN.verlustGelb ? "gelb" : "rot";
}
function betragFarbe(x: number, gruen: number, gelb: number): Farbe {
  const a = Math.abs(x);
  return a <= gruen ? "gruen" : a <= gelb ? "gelb" : "rot";
}

export function baueBericht(punkte: Punkt[], meta: Record<string, unknown> = {}): Bericht {
  const luecken: string[] = [
    "Ausland: keine Gebäude (nicht modelliert), keine festen Einnahmen (Gehalt zu fest nur Olympiade), kein Trainingsverlauf (nur Attribut- und Stärkeänderung), Handel ohne Grundfeld (Grund aus dem Weg abgeleitet).",
    "Entwicklung nach Quelle: gebuchte Tage kennen nur Training/Einsätze/Abbau, die Feinaufteilung nutzt die Faktoren am Anfang des Abschnitts (Näherung). „nicht aus Verlauf“ = echte Attributänderung minus Verlauf.",
  ];
  const gruppen: GruppenZeile[] = [];
  const teams: Bericht["teams"] = [];
  for (const p of punkte) {
    const namen = [...new Set(p.teams.map((t) => t.gruppe))].sort((a, b) => GRUPPEN_REIHE.indexOf(a) - GRUPPEN_REIHE.indexOf(b));
    for (const gr of namen) gruppen.push(gruppenZeile(gr, p.label, p.teams.filter((t) => t.gruppe === gr)));
    for (const t of p.teams) teams.push({ punkt: p.label, ...t });
  }
  const marktwert: MarktwertZeile[] = [];
  const marktwertTeams: Bericht["marktwertTeams"] = [];
  const entwicklung: EntwicklungsZeile[] = [];
  const entwicklungTeams: Bericht["entwicklungTeams"] = [];
  const gebaeude: GebaeudeZeile[] = [];
  const bewegungen: Bericht["bewegungen"] = [];
  for (let i = 1; i < punkte.length; i += 1) {
    const vor = punkte[i - 1]!;
    const nach = punkte[i]!;
    const mw = marktwertZeilen(vor, nach);
    marktwert.push(...mw.gruppen);
    marktwertTeams.push(...mw.teams);
    const ent = entwicklungsZeilen(vor, nach);
    entwicklung.push(...ent.gruppen);
    for (const t of ent.teams) entwicklungTeams.push({ saisonNr: vor.saisonNr, ...t });
    gebaeude.push(...gebaeudeZeilen(vor, nach));
    bewegungen.push({ von: vor.label, nach: nach.label, zeilen: bewegungsZeilen(vor, nach) });
  }
  const entwicklungGesamt = punkte.length > 1 ? entwicklungsZeilen(punkte[0]!, punkte[punkte.length - 1]!, false).gruppen : [];
  const typVon = new Map(punkte.map((p) => [p.label, p.typ] as const));
  const transfers = punkte.map((p) => ({ punkt: p.label, zeilen: transferZeilen(p) }));
  const handelAusland = punkte.filter((p) => p.handelAusland).map((p) => ({ punkt: p.label, ...p.handelAusland! }));

  // Ampel: je Gruppe der schlechteste Wert über alle Punkte, dazu die Befunde (alles, was nicht grün ist).
  const befunde: Befund[] = [];
  const ampel: AmpelZeile[] = [];
  const erster = gruppen.filter((z) => z.punkt === punkte[0]?.label);
  const alleGruppen = [...new Set(gruppen.map((z) => z.gruppe))].sort((a, b) => GRUPPEN_REIHE.indexOf(a) - GRUPPEN_REIHE.indexOf(b));
  const melde = (farbe: Farbe, gruppe: string, kennzahl: string, punkt: string, text: string) => {
    if (farbe === "gelb" || farbe === "rot") befunde.push({ farbe, gruppe, kennzahl, punkt, text });
  };
  for (const gr of alleGruppen) {
    const z: AmpelZeile = { gruppe: gr, kader: "gruen", gehaltZuFest: "grau", kasse: "gruen", vermoegen: "gruen", marktwert: "gruen", entwicklung: "grau", erklaert: "grau" };
    const start = erster.find((x) => x.gruppe === gr);
    for (const x of gruppen.filter((y) => y.gruppe === gr)) {
      const anteil = x.teams ? x.ausserhalbKader / x.teams : 0;
      const kaderF: Farbe = x.ausserhalbKader === 0 ? "gruen" : anteil <= AMPEL_SCHWELLEN.kaderAusserhalbGelb ? "gelb" : "rot";
      z.kader = schlechter(z.kader, kaderF);
      melde(kaderF, gr, "Kader 10 bis 16", x.punkt, `${x.ausserhalbKader} von ${x.teams} Teams außerhalb (Min ${x.kaderMin}, Max ${x.kaderMax}, Ø ${x.kaderMittel})`);
      if (x.gehaltZuFestPct != null) {
        const f: Farbe = x.gehaltZuFestPct <= AMPEL_SCHWELLEN.gehaltZuFestGruen ? "gruen" : x.gehaltZuFestPct <= AMPEL_SCHWELLEN.gehaltZuFestGelb ? "gelb" : "rot";
        z.gehaltZuFest = schlechter(z.gehaltZuFest === "grau" ? "gruen" : z.gehaltZuFest, f);
        melde(f, gr, "Gehalt zu festen Einnahmen", x.punkt, `Ø ${x.gehaltZuFestPct} % (Ziel ≤ ${AMPEL_SCHWELLEN.gehaltZuFestGruen} %, Sperre ${AMPEL_SCHWELLEN.gehaltZuFestGelb} %), ${x.teamsUeberSperre} Teams darüber`);
      }
      const minusAnteil = x.teams ? x.imMinus / x.teams : 0;
      const kasseF: Farbe = x.imMinus === 0 ? "gruen" : minusAnteil <= AMPEL_SCHWELLEN.minusGelb ? "gelb" : "rot";
      z.kasse = schlechter(z.kasse, kasseF);
      melde(kasseF, gr, "Kasse im Minus", x.punkt, `${x.imMinus} von ${x.teams} Teams, schlechteste Kasse ${x.kasseMin}`);
      if (start && x.punkt !== start.punkt && start.vermoegenSumme > 0) {
        const pct = (100 * (x.vermoegenSumme - start.vermoegenSumme)) / start.vermoegenSumme;
        const f = verlustFarbe(pct);
        z.vermoegen = schlechter(z.vermoegen, f);
        melde(f, gr, "Vermögen seit Start", x.punkt, `${r1(pct)} % (Summe ${x.vermoegenSumme} gegen ${start.vermoegenSumme})`);
      }
    }
    const mwZeilen = marktwert.filter((m) => m.gruppe === gr);
    for (const m of mwZeilen) {
      const f = verlustFarbe(m.gleichePct);
      z.marktwert = schlechter(z.marktwert, f);
      melde(f, gr, "Marktwert gleicher Spieler", `${m.von} → ${m.nach}`, `${m.gleichePct} % (${m.gleicheDelta} bei ${m.gleicheSpieler} Spielern)`);
    }
    for (const e of entwicklungGesamt.filter((y) => y.gruppe === gr)) {
      const f = betragFarbe(e.dStaerkeJeSpieler, AMPEL_SCHWELLEN.staerkeGruen, AMPEL_SCHWELLEN.staerkeGelb);
      z.entwicklung = schlechter(z.entwicklung === "grau" ? "gruen" : z.entwicklung, f);
      melde(f, gr, "Stärke je Spieler (rating)", `${e.von} → ${e.nach}`, `${e.dStaerkeJeSpieler} je Spieler (Korridor ±${AMPEL_SCHWELLEN.staerkeGruen}), Attribute ${e.dAttrJeSpieler}, ${e.spieler} Spieler`);
    }
    for (const e of entwicklung.filter((y) => y.gruppe === gr && (typVon.get(y.nach) === "mitte" || typVon.get(y.nach) === "ende"))) {
      if (e.erklaertPct != null) {
        const ef: Farbe = e.erklaertPct >= AMPEL_SCHWELLEN.erklaertGruen ? "gruen" : e.erklaertPct >= AMPEL_SCHWELLEN.erklaertGelb ? "gelb" : "rot";
        z.erklaert = schlechter(z.erklaert === "grau" ? "gruen" : z.erklaert, ef);
        melde(ef, gr, "Entwicklung aus Verlauf erklärt", `${e.von} → ${e.nach}`, `${e.erklaertPct} % erklärt, nicht aus Verlauf ${e.nichtAusVerlauf} Punkte je Spieler`);
      }
    }
    ampel.push(z);
  }
  befunde.sort((a, b) => RANG[b.farbe] - RANG[a.farbe]);
  return {
    meta,
    punkte: punkte.map((p) => ({ label: p.label, typ: p.typ, saisonNr: p.saisonNr, saisonId: p.saisonId, phase: p.phase, spieltag: p.spieltag })),
    gruppen,
    teams,
    marktwert,
    marktwertTeams,
    entwicklung,
    entwicklungTeams,
    entwicklungGesamt,
    gebaeude,
    transfers,
    bewegungen,
    handelAusland,
    ampel,
    befunde,
    luecken,
  };
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------------------
// Markdown
// ---------------------------------------------------------------------------------------------------------------------------------------------------------------

const ZEICHEN: Record<Farbe, string> = { gruen: "🟢 grün", gelb: "🟡 gelb", rot: "🔴 rot", grau: "⚪ –" };

function tab(zeilen: Array<Record<string, unknown>>): string {
  if (!zeilen.length) return "(leer)\n";
  const k = Object.keys(zeilen[0]!);
  return `| ${k.join(" | ")} |\n|${k.map(() => "---").join("|")}|\n${zeilen.map((r) => `| ${k.map((x) => String(r[x] ?? "–")).join(" | ")} |`).join("\n")}\n`;
}

export function berichtAlsMarkdown(b: Bericht): string {
  const aus: string[] = [];
  const ende = b.punkte[b.punkte.length - 1]?.label ?? "";
  aus.push("# Ein-Saison-Test: Bericht", "");
  aus.push(`Punkte: ${b.punkte.map((p) => `\`${p.label}\` (Saison ${p.saisonNr}, ${p.phase}, ${p.spieltag ?? "–"})`).join(" → ")}`, "");
  for (const [k, v] of Object.entries(b.meta)) aus.push(`- ${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`);
  aus.push("", "## Ampel (schlechtester Wert über alle Kontrollpunkte)", "");
  aus.push(tab(b.ampel.map((a) => ({ Gruppe: a.gruppe, Kader: ZEICHEN[a.kader], "Gehalt/fest": ZEICHEN[a.gehaltZuFest], Kasse: ZEICHEN[a.kasse], Vermögen: ZEICHEN[a.vermoegen], Marktwert: ZEICHEN[a.marktwert], Stärke: ZEICHEN[a.entwicklung], "Verlauf erklärt": ZEICHEN[a.erklaert] }))));
  aus.push(`Schwellen: Kader ${AMPEL_SCHWELLEN.kaderMin} bis ${AMPEL_SCHWELLEN.kaderMax}; Gehalt/fest ≤ ${AMPEL_SCHWELLEN.gehaltZuFestGruen} % grün, ≤ ${AMPEL_SCHWELLEN.gehaltZuFestGelb} % gelb; Vermögen und Marktwert ≥ ${AMPEL_SCHWELLEN.verlustGruen} % grün, ≥ ${AMPEL_SCHWELLEN.verlustGelb} % gelb; Stärke je Spieler ±${AMPEL_SCHWELLEN.staerkeGruen} grün, ±${AMPEL_SCHWELLEN.staerkeGelb} gelb; Verlauf erklärt ≥ ${AMPEL_SCHWELLEN.erklaertGruen} % grün, ≥ ${AMPEL_SCHWELLEN.erklaertGelb} % gelb. Das sind Annahmen des Berichts (\`AMPEL_SCHWELLEN\`), keine Spielregeln.`, "");
  aus.push("### Befunde (nicht grün)", "");
  aus.push(b.befunde.length ? tab(b.befunde.map((x) => ({ Farbe: ZEICHEN[x.farbe], Gruppe: x.gruppe, Kennzahl: x.kennzahl, Punkt: x.punkt, Wert: x.text }))) : "Keine.\n");
  aus.push("## Lücken des Berichts", "", ...b.luecken.map((l) => `- ${l}`), "");

  aus.push("## Liga und Gebiet je Kontrollpunkt (Kasse, Vermögen = Kasse + Marktwert Kader, Gehalt, Kader)", "");
  for (const p of b.punkte) {
    aus.push(`### ${p.label}`, "");
    aus.push(tab(b.gruppen.filter((z) => z.punkt === p.label).map((z) => ({ Gruppe: z.gruppe, Teams: z.teams, "Kader Ø": z.kaderMittel, "Kader min–max": `${z.kaderMin}–${z.kaderMax}`, "außerhalb 10–16": z.ausserhalbKader, "Kasse Ø": z.kasseMittel, "Kasse min": z.kasseMin, "im Minus": z.imMinus, "Kader-MW Ø": z.kaderMwMittel, "Vermögen Ø": z.vermoegenMittel, "Gehalt Ø": z.gehaltMittel, "fest Ø": z.festMittel, "Gehalt/fest %": z.gehaltZuFestPct, "Teams > Sperre": z.teamsUeberSperre }))));
  }
  aus.push("## Marktwert-Entwicklung (Kader-Marktwert, gleiche Spieler getrennt von Zu- und Abgängen)", "");
  for (let i = 1; i < b.punkte.length; i += 1) {
    const von = b.punkte[i - 1]!.label;
    const nach = b.punkte[i]!.label;
    aus.push(`### ${von} → ${nach}`, "");
    aus.push(tab(b.marktwert.filter((m) => m.von === von && m.nach === nach).map((m) => ({ Gruppe: m.gruppe, "Kader-MW vorher": m.kaderMwVorSumme, "Kader-MW nachher": m.kaderMwNachSumme, "gleiche Spieler": m.gleicheSpieler, "Δ gleiche": m.gleicheDelta, "Δ gleiche %": m.gleichePct, Zugänge: `${m.zugaenge} (${m.zugangMw})`, Abgänge: `${m.abgaenge} (${m.abgangMw})` }))));
  }
  aus.push("## Spielerentwicklung nach Quelle (Attributpunkte je Spieler, Summe der zwölf Attribute)", "");
  for (let i = 1; i < b.punkte.length; i += 1) {
    const von = b.punkte[i - 1]!.label;
    const nach = b.punkte[i]!.label;
    aus.push(`### ${von} → ${nach}`, "");
    aus.push(tab(b.entwicklung.filter((e) => e.von === von && e.nach === nach).map((e) => ({ Gruppe: e.gruppe, Spieler: e.spieler, "Δ Attribute": e.dAttrJeSpieler, "Δ Stärke": e.dStaerkeJeSpieler, Training: e.quellenJeSpieler?.training, Einsätze: e.quellenJeSpieler?.einsaetze, Einrichtung: e.quellenJeSpieler?.einrichtung, Anlage: e.quellenJeSpieler?.anlage, "Team-Ausrichtung": e.quellenJeSpieler?.team, Entfaltung: e.quellenJeSpieler?.entfaltung, "Alter (−)": e.quellenJeSpieler?.abbauAlter, "übriger Abbau (−)": e.quellenJeSpieler?.abbauRest, "Netto Verlauf": e.quellenNetto, "nicht aus Verlauf": e.nichtAusVerlauf, "erklärt %": e.erklaertPct, "mit Faktoren %": e.mitFaktorenPct }))));
  }
  if (b.entwicklungGesamt.length) {
    aus.push(`### Gesamt ${b.punkte[0]!.label} → ${ende} (dieselben Spieler, je Spieler)`, "");
    aus.push(tab(b.entwicklungGesamt.map((e) => ({ Gruppe: e.gruppe, Spieler: e.spieler, "Δ Attribute": e.dAttrJeSpieler, "Δ Stärke": e.dStaerkeJeSpieler }))));
  }
  const typVon = new Map(b.punkte.map((p) => [p.label, p.typ] as const));
  const saisonNrn = [...new Set(b.entwicklungTeams.map((e) => e.saisonNr))];
  for (const s of saisonNrn) {
    aus.push(`### Je Team, Saison ${s} (Summe der Abschnitte bis Saisonende, Attributpunkte je Spieler)`, "");
    const jeTeam = new Map<string, { gruppe: string; n: number; dAttr: number; dSt: number; q: ZuwachsQuellen; mitQ: boolean }>();
    for (const e of b.entwicklungTeams.filter((x) => x.saisonNr === s && (typVon.get(x.nach) === "mitte" || typVon.get(x.nach) === "ende"))) {
      const t = jeTeam.get(e.teamId) ?? { gruppe: e.gruppe, n: e.spieler, dAttr: 0, dSt: 0, q: leereQuellen(), mitQ: false };
      t.dAttr += e.dAttrJeSpieler;
      t.dSt += e.dStaerkeJeSpieler;
      if (e.quellenJeSpieler) {
        t.q = addiereQuellen(t.q, e.quellenJeSpieler);
        t.mitQ = true;
      }
      jeTeam.set(e.teamId, t);
    }
    aus.push(tab([...jeTeam.entries()].sort((a, c) => a[1].gruppe.localeCompare(c[1].gruppe) || a[0].localeCompare(c[0])).map(([id, t]) => ({ Team: id, Gruppe: t.gruppe, Spieler: t.n, "Δ Attribute": r1(t.dAttr, 2), "Δ Stärke": r1(t.dSt, 2), Training: r1(t.q.training, 2), Einsätze: r1(t.q.einsaetze, 2), Einrichtung: r1(t.q.einrichtung, 2), Anlage: r1(t.q.anlage, 2), "Team-Ausrichtung": r1(t.q.team, 2), Entfaltung: r1(t.q.entfaltung, 2), "Alter (−)": r1(t.q.abbauAlter, 2), "übriger Abbau (−)": r1(t.q.abbauRest, 2) }))));
  }
  aus.push("## Gebäude (Stufen je Gebäude, neu gebaut seit dem letzten Punkt)", "");
  for (let i = 1; i < b.punkte.length; i += 1) {
    const von = b.punkte[i - 1]!.label;
    const nach = b.punkte[i]!.label;
    aus.push(`### ${von} → ${nach}`, "");
    const zeilen = b.gebaeude.filter((x) => x.von === von && x.nach === nach);
    aus.push(tab(zeilen.map((x) => ({ Gruppe: x.gruppe, "Teams mit Bau": x.teamsMitBau, "neue Stufen": x.stufenNeu, "Stufensumme Ø": x.stufenSummeMittel }))));
    for (const x of zeilen) {
      aus.push(`**${x.gruppe}** je Gebäude`, "", tab(x.jeGebaeude.map((e) => ({ Gebäude: e.id, "Teams mit Stufe ≥ 1": e.teamsMitStufe, Stufensumme: e.stufenSumme, "neue Stufen": e.neueStufen, "Teams gebaut": e.teamsGebaut }))));
      if (x.gebaut.length) aus.push(`Gebaut: ${x.gebaut.map((g) => `${g.team} ${g.gebaeude} ${g.von}→${g.nach}`).join(", ")}`, "");
    }
  }
  aus.push("Ausland: keine Gebäude (nicht modelliert).", "", "## Transfers mit Grund (Olympiade-Teams, aus dem Transferverlauf; Grund nur bei KI-Kaderplanung)", "");
  for (const t of b.transfers) {
    aus.push(`### bis ${t.punkt}`, "", tab(t.zeilen.map((z) => ({ Gruppe: z.gruppe, Art: z.art, Quelle: z.quelle, Grund: z.grund, Anzahl: z.anzahl, "Ablöse Σ": z.ablöseSumme }))));
  }
  aus.push("## Spielerwechsel je Gebiet (aus Teamzugehörigkeit; Ausland führt keinen Grund, die Spalte „Grund“ ist aus dem Weg abgeleitet)", "");
  for (const bw of b.bewegungen) {
    aus.push(`### ${bw.von} → ${bw.nach}`, "", tab(bw.zeilen.map((z) => ({ Gebiet: z.gebiet, Von: z.von, Nach: z.nach, Art: z.art, "Grund (abgeleitet)": z.grundAbgeleitet, Anzahl: z.anzahl }))));
  }
  if (b.handelAusland.length) {
    aus.push("### Handel im Ausland laut Welt (letzte Saison im Spielstand)", "", tab(b.handelAusland.map((h) => ({ Punkt: h.punkt, Saison: h.saison, "unter Klubs": h.intern, "Volumen intern": h.internVolumen, "von uns": h.vonUns, "Volumen von uns": h.vonUnsVolumen }))));
  }
  aus.push(`## Je Team (Olympiade) am letzten Punkt \`${ende}\``, "");
  aus.push(tab(b.teams.filter((t) => t.punkt === ende && t.gruppe.startsWith("OLY")).map((t) => ({ Team: t.teamId, Gruppe: t.gruppe, Mensch: t.mensch ? "ja" : "", Kader: t.n, Kasse: r1(t.kasse), "Kader-MW": r1(t.kaderMw), Vermögen: r1(t.vermoegen), Gehalt: r1(t.gehalt), fest: t.fest != null ? r1(t.fest) : null, "Gehalt/fest %": t.gehaltZuFestPct != null ? r1(t.gehaltZuFestPct) : null }))));
  aus.push("Je Team an allen Punkten (auch Ausland) und je Team Marktwert- und Entwicklungsabschnitte stehen im JSON (`teams`, `marktwertTeams`, `entwicklungTeams`).", "");
  return aus.join("\n");
}
