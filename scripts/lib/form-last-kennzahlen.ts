/**
 * KENNZAHLEN „FORM, LAST, KADERGROESSE" (28.11., docs/design/form-last-kadergroesse-28-11.md).
 *
 * Reine Auswertung eines Spielstands am Ende der Spieltage einer Saison (VOR dem Saisonwechsel, der den
 * Form-Verlauf leert). Wird vom Messlauf `scripts/miss-teamfinanzen-saison.ts --kader-messung` und vom
 * Abbild-Vergleich genutzt; liest nur, schreibt nichts.
 *
 * Kennzahlen je Team und fuer die Liga:
 *   - Form: Mittel ueber alle Spieler-Spieltage des Verlaufs, Ende-Mittel, Anteil Spieler-Spieltage mit Form <= 42,5
 *     (Anzeige ▼ oder ▼▼), Verteilung (p10/Median/p90)
 *   - Verletzungen: Faelle (Beginn einer Verletzungsserie im Verlauf) und verletzte Spieler-Spieltage
 *   - Einsaetze je Spieler und Spieltag, Erschoepfungs-Bremsen, Trainings-Ueberlastungen
 *   - Flexibilitaet: Anteil der Disziplin-Auftritte (Team x Spieltag x Seite), die voll besetzt waren, getrennt fuer
 *     Disziplinen mit 10 oder mehr Plaetzen („die 12er")
 */
import type { GameState } from "@/lib/data/olyDataTypes";

const r1 = (v: number) => Math.round(v * 10) / 10;
const r3 = (v: number) => Math.round(v * 1000) / 1000;
const mittel = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const quantil = (xs: number[], p: number) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))];
};

export const FORM_SCHLECHT_GRENZE = 42.5;
/** Spieltage mit zusammen so vielen Plaetzen (beide Disziplinen) gelten als „gross" (10er bis 12er). */
export const GROSSE_DISZIPLIN_AB = 10;

export type FormLastTeam = {
  teamId: string;
  kader: number;
  formMittel: number;
  formEnde: number;
  anteilSchlecht: number;
  verletzungsFaelle: number;
  verletzteSpielerTage: number;
  einsaetzeJeSpieler: number;
  einsaetzeJeSpielerUndTag: number;
  erschoepfungsBremsen: number;
  ueberlastungen: number;
  auftritte: number;
  vollBesetzt: number;
  auftritteGross: number;
  vollBesetztGross: number;
  fehlendePlaetze: number;
};

export type FormLastKennzahlen = {
  seasonId: string;
  spieltage: number;
  liga: {
    formMittel: number;
    formEnde: number;
    anteilSchlecht: number;
    formP10: number;
    formMedian: number;
    formP90: number;
    verletzungsFaelleJeTeam: number;
    verletzteSpielerTageJeTeam: number;
    einsaetzeJeSpielerUndTag: number;
    erschoepfungsBremsenJeTeam: number;
    ueberlastungenJeTeam: number;
    anteilVollBesetzt: number;
    anteilVollBesetztGross: number;
    fehlendePlaetzeJeTeam: number;
    kaderMittel: number;
  };
  teams: FormLastTeam[];
};

export function berechneFormLastKennzahlen(gs: GameState): FormLastKennzahlen {
  const seasonId = gs.season.id;
  const kader = new Map<string, number>();
  for (const r of gs.rosters) kader.set(r.teamId, (kader.get(r.teamId) ?? 0) + 1);

  // Form aus dem Verlauf (Team = Team am Saisonende laut playerFormState).
  const formJeTeam = new Map<string, { werte: number[]; ende: number[]; fall: number; vTage: number; eB: number; ueb: number }>();
  for (const z of gs.playerFormState ?? []) {
    if (z.lastSeasonId !== seasonId || !(z.verlauf?.length)) continue;
    const t = formJeTeam.get(z.teamId) ?? { werte: [], ende: [], fall: 0, vTage: 0, eB: 0, ueb: 0 };
    let vorherVerletzt = false;
    for (const e of z.verlauf) {
      t.werte.push(e.f);
      // v1: Bremse "v" an jedem verletzten Spieltag; v2 (lib/resolve/form-regel.ts): Bremse nur am ersten, Marke w an jedem gesperrten.
      const verletzt = e.b?.a === "v" || e.w === 1;
      if (verletzt) t.vTage += 1;
      if (verletzt && !vorherVerletzt) t.fall += 1;
      vorherVerletzt = verletzt;
      if (e.b?.a === "e") t.eB += 1;
      if ((e.u ?? 0) > 0) t.ueb += 1;
    }
    t.ende.push(z.form);
    formJeTeam.set(z.teamId, t);
  }

  // Einsaetze und Besetzung aus den gebuchten Leistungszeilen.
  const ergebnisse = (gs.seasonState.matchdayResults ?? []).filter((e) => e.seasonId === seasonId);
  const tagVon = new Map(ergebnisse.map((e) => [e.id, e.matchdayId]));
  const plaetze = new Map<string, number>(); // matchdayId|d1 -> playerCount
  for (const eintrag of gs.seasonState.disciplineSchedule ?? []) {
    if (eintrag.seasonId && eintrag.seasonId !== seasonId) continue;
    const mId = eintrag.matchdayId;
    if (!mId) continue;
    if (eintrag.discipline1?.playerCount) plaetze.set(`${mId}|d1`, eintrag.discipline1.playerCount);
    if (eintrag.discipline2?.playerCount) plaetze.set(`${mId}|d2`, eintrag.discipline2.playerCount);
  }
  const besetzt = new Map<string, Set<string>>(); // teamId|matchdayId|side -> Spieler
  const einsatz = new Map<string, Set<string>>(); // teamId -> player|matchday
  for (const p of gs.seasonState.playerDisciplinePerformances ?? []) {
    const tag = tagVon.get(p.matchdayResultId);
    if (!tag) continue;
    const key = `${p.teamId}|${tag}|${p.disciplineSide}`;
    (besetzt.get(key) ?? besetzt.set(key, new Set()).get(key)!).add(p.playerId);
    (einsatz.get(p.teamId) ?? einsatz.set(p.teamId, new Set()).get(p.teamId)!).add(`${p.playerId}|${tag}`);
  }
  const gespielteTage = [...new Set(ergebnisse.map((e) => e.matchdayId))];

  const teams: FormLastTeam[] = gs.teams.map((team) => {
    const f = formJeTeam.get(team.teamId) ?? { werte: [], ende: [], fall: 0, vTage: 0, eB: 0, ueb: 0 };
    let auftritte = 0, voll = 0, auftritteGross = 0, vollGross = 0, fehlend = 0;
    // Ein Auftritt = Team x Spieltag (beide Disziplinen zusammen). Voll = jede Seite hat alle Plaetze besetzt.
    // „Gross" = Spieltage mit zusammen mindestens GROSSE_DISZIPLIN_AB Plaetzen (die 10er bis 12er Spieltage).
    for (const tag of gespielteTage) {
      let sollTag = 0;
      let fehltTag = 0;
      for (const seite of ["d1", "d2"]) {
        const soll = plaetze.get(`${tag}|${seite}`);
        if (!soll) continue;
        const ist = besetzt.get(`${team.teamId}|${tag}|${seite}`)?.size ?? 0;
        sollTag += soll;
        fehltTag += Math.max(0, soll - ist);
      }
      if (!sollTag) continue;
      auftritte += 1;
      fehlend += fehltTag;
      if (fehltTag === 0) voll += 1;
      if (sollTag >= GROSSE_DISZIPLIN_AB) {
        auftritteGross += 1;
        if (fehltTag === 0) vollGross += 1;
      }
    }
    const k = kader.get(team.teamId) ?? 0;
    const eins = einsatz.get(team.teamId)?.size ?? 0;
    return {
      teamId: team.teamId,
      kader: k,
      formMittel: r1(mittel(f.werte)),
      formEnde: r1(mittel(f.ende)),
      anteilSchlecht: r3(f.werte.filter((x) => x <= FORM_SCHLECHT_GRENZE).length / Math.max(1, f.werte.length)),
      verletzungsFaelle: f.fall,
      verletzteSpielerTage: f.vTage,
      einsaetzeJeSpieler: r1(eins / Math.max(1, k)),
      einsaetzeJeSpielerUndTag: r3(eins / Math.max(1, k) / Math.max(1, gespielteTage.length)),
      erschoepfungsBremsen: f.eB,
      ueberlastungen: f.ueb,
      auftritte,
      vollBesetzt: voll,
      auftritteGross,
      vollBesetztGross: vollGross,
      fehlendePlaetze: fehlend,
    };
  });

  const alleWerte = [...formJeTeam.values()].flatMap((t) => t.werte);
  const alleEnde = [...formJeTeam.values()].flatMap((t) => t.ende);
  const n = Math.max(1, teams.length);
  const summe = (k: keyof FormLastTeam) => teams.reduce((a, t) => a + (t[k] as number), 0);
  return {
    seasonId,
    spieltage: gespielteTage.length,
    liga: {
      formMittel: r1(mittel(alleWerte)),
      formEnde: r1(mittel(alleEnde)),
      anteilSchlecht: r3(alleWerte.filter((x) => x <= FORM_SCHLECHT_GRENZE).length / Math.max(1, alleWerte.length)),
      formP10: r1(quantil(alleWerte, 0.1)),
      formMedian: r1(quantil(alleWerte, 0.5)),
      formP90: r1(quantil(alleWerte, 0.9)),
      verletzungsFaelleJeTeam: r1(summe("verletzungsFaelle") / n),
      verletzteSpielerTageJeTeam: r1(summe("verletzteSpielerTage") / n),
      einsaetzeJeSpielerUndTag: r3(mittel(teams.map((t) => t.einsaetzeJeSpielerUndTag))),
      erschoepfungsBremsenJeTeam: r1(summe("erschoepfungsBremsen") / n),
      ueberlastungenJeTeam: r1(summe("ueberlastungen") / n),
      anteilVollBesetzt: r3(summe("vollBesetzt") / Math.max(1, summe("auftritte"))),
      anteilVollBesetztGross: r3(summe("vollBesetztGross") / Math.max(1, summe("auftritteGross"))),
      fehlendePlaetzeJeTeam: r1(summe("fehlendePlaetze") / n),
      kaderMittel: r1(mittel(teams.map((t) => t.kader))),
    },
    teams,
  };
}

/**
 * RANGTREUE AUS DEM SAISONLAUF (29.11., docs/design/kadergroesse-messung2-29-11.md). Je Paarung (Fixture) und Disziplin-Seite die
 * Spearman-Korrelation zwischen Erwartung (`baseValue`, die Eignung vor Form/Mutator) und Leistung (`finalPlayerScore`) ueber die
 * Spieler beider Teams; „ohne Form" zieht den gebuchten Form-Anteil (`formSystematisch`) vorher ab (Chris 22.11.: die Schranke gilt
 * gegen die reine Eignung). Pods (vier Teams) werden je Paarung gezaehlt. Nur Spiele mit mindestens `minSpieler` Spielern.
 */
export type RhoDisziplin = { spiele: number; rhoMittel: number; rhoMedian: number; rhoOhneFormMittel: number; spielerJeSpiel: number };

function spearman(xs: number[], ys: number[]): number | null {
  const n = xs.length;
  if (n < 3) return null;
  const raenge = (v: number[]) => {
    const idx = v.map((x, i) => [x, i] as const).sort((a, b) => a[0] - b[0]);
    const r = new Array<number>(n);
    for (let i = 0; i < n; ) {
      let j = i;
      while (j + 1 < n && idx[j + 1]![0] === idx[i]![0]) j += 1;
      for (let k = i; k <= j; k += 1) r[idx[k]![1]] = (i + j) / 2 + 1;
      i = j + 1;
    }
    return r;
  };
  const rx = raenge(xs);
  const ry = raenge(ys);
  const mx = mittel(rx);
  const my = mittel(ry);
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i += 1) {
    sxy += (rx[i]! - mx) * (ry[i]! - my);
    sxx += (rx[i]! - mx) ** 2;
    syy += (ry[i]! - my) ** 2;
  }
  return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : null;
}

export function berechneRhoJeDisziplin(gs: GameState, minSpieler = 4): { liga: { rhoMittel: number; rhoOhneFormMittel: number; spiele: number }; disziplinen: Record<string, RhoDisziplin> } {
  const seasonId = gs.season.id;
  const ergebnisse = (gs.seasonState.matchdayResults ?? []).filter((e) => e.seasonId === seasonId);
  const tagVon = new Map(ergebnisse.map((e) => [e.id, e.matchdayId]));
  const fixtureVon = new Map<string, string>();
  for (const f of gs.seasonState.schedule ?? []) {
    fixtureVon.set(`${f.matchdayId}|${f.homeTeamId}`, f.id);
    fixtureVon.set(`${f.matchdayId}|${f.awayTeamId}`, f.id);
  }
  const gruppen = new Map<string, { d: string; x: number[]; y: number[]; y0: number[] }>();
  for (const p of gs.seasonState.playerDisciplinePerformances ?? []) {
    const tag = tagVon.get(p.matchdayResultId);
    if (!tag) continue;
    const fx = fixtureVon.get(`${tag}|${p.teamId}`) ?? p.teamId;
    const key = `${tag}|${fx}|${p.disciplineSide}`;
    const g = gruppen.get(key) ?? { d: p.disciplineId, x: [], y: [], y0: [] };
    g.x.push(p.baseValue);
    g.y.push(p.finalPlayerScore);
    g.y0.push(p.finalPlayerScore - (p.formSystematisch ?? 0));
    gruppen.set(key, g);
  }
  const je = new Map<string, { r: number[]; r0: number[]; n: number[] }>();
  for (const g of gruppen.values()) {
    if (g.x.length < minSpieler) continue;
    const r = spearman(g.x, g.y);
    const r0 = spearman(g.x, g.y0);
    if (r == null || r0 == null) continue;
    const e = je.get(g.d) ?? { r: [], r0: [], n: [] };
    e.r.push(r);
    e.r0.push(r0);
    e.n.push(g.x.length);
    je.set(g.d, e);
  }
  const disziplinen: Record<string, RhoDisziplin> = {};
  for (const [d, e] of [...je.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    disziplinen[d] = { spiele: e.r.length, rhoMittel: r3(mittel(e.r)), rhoMedian: r3(quantil(e.r, 0.5)), rhoOhneFormMittel: r3(mittel(e.r0)), spielerJeSpiel: r1(mittel(e.n)) };
  }
  const werte = Object.values(disziplinen);
  return {
    liga: { rhoMittel: r3(mittel(werte.map((w) => w.rhoMittel))), rhoOhneFormMittel: r3(mittel(werte.map((w) => w.rhoOhneFormMittel))), spiele: werte.reduce((a, w) => a + w.spiele, 0) },
    disziplinen,
  };
}
