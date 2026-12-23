/**
 * AWARDS-VERGABE (29.11., docs/design/awards-historie-24-11.md Abschnitt 11.3; Bau: docs/design/awards-historie-bau-29-11.md).
 *
 * EINE Rechenstelle fuer die Spieler-Awards mit Stufen. Sie liest dieselbe Quelle wie die Medaillen (`baueSaisonModell`, das Leaders-Modell
 * der ganzen Saison: PP-Buchungen je Spieler, Disziplin und Spieltag), dazu die Schnappschuesse der Vorsaisons (Rookie, Neuzugang), die
 * Verletzungshistorie der Spieler (Eisernes Herz, Comeback) und die Marketing-Uebersicht (Fan-Liebling). Keine zweite Wertung: alles ist
 * oeffentlich, kein Scouting-Nebel (Chris 24.11., Entscheidung 8).
 *
 * Gebucht wird einmal je Saison (`bucheAwards`, idempotent, in der Sponsor-Abrechnung des Saisonendes direkt nach den Medaillen) nach
 * `seasonState.awardsVergabe`; der Saisonabschluss kopiert sie ins Archiv (`SeasonSnapshotRecord.awardsVergabe`). Awards aendern keine
 * Wertung und keine PP. Die Wirkung auf Moral und Werbewert (Konzept 11.4) liest `awardsMoralZuschlag` / `awardsWerbewertFuer` und gilt nur
 * mit gueltigem Stempel (`awardsWirkungAktiv`).
 *
 * NICHT vergeben (Datenquelle fehlt, Bau-Doku Abschnitt „Was fehlt"): Kapitaen der Saison (kein Startplatz-Bezug je Kapitaen im Spielstand; Comeback ist vergeben),
 * Sprung der Saison (kein Kaderstaerke-Rang am Saisonstart gestempelt), Moral +1 je Tagesbester sofort.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { SPIELER_AWARDS, AWARDS_DECKEL, awardDef } from "@/lib/awards/awards-katalog";
import { awardsAktiv } from "@/lib/awards/awards-regel";
import type { AwardsFarbe, AwardsStufe, AwardsVergabe, AwardsWirkung, AwardsZeile } from "@/lib/awards/awards-typen";
import type { LeadersModell } from "@/lib/foundation/leaders-modern";
import { marketingAktiv } from "@/lib/marketing/marketing-regel";
import { marketingTeamUebersicht } from "@/lib/marketing/marketing-team";
import { baueSaisonModell } from "@/lib/medaillen/medaillen-modell";
import { leseSaisonSchnappschuesse } from "@/lib/persistence/foundation-season-history-projection";
import { getSnapshotPlayerPerformances } from "@/lib/foundation/snapshot-player-performance";

const FARBEN: readonly AwardsFarbe[] = ["pow", "spe", "men", "soc"];
const FARB_NAME: Record<AwardsFarbe, string> = { pow: "Power", spe: "Speed", men: "Mental", soc: "Social" };
const r1 = (v: number) => Math.round(v * 10) / 10;
const r2 = (v: number) => Math.round(v * 100) / 100;

/** Saisonnummer aus der Saison-ID („season-2" oder „S2" -> 2); 1 ohne Ziffer. */
export function saisonNummerVon(seasonId: string): number {
  const m = /(\d+)\s*$/.exec(seasonId);
  return m ? Number(m[1]) : 1;
}

type Roh = { id: string; wert: number; zweit?: number };

/** Volle Rangfolge je Schlüssel (Award-ID, All-Star je Farbe „allstar-spe“). Optionaler Ausgang von `berechneAwards`, wird nie gespeichert. */
export type AwardsRangfolge = Record<string, Array<{ id: string; wert: number }>>;

/** So weit reicht die gespeicherte Rangliste je Award (die Ehrung bleibt bei den besten drei). */
export const RANGLISTE_LAENGE = 25;

/** Alle nach `wert` (dann `zweit`), nur positive Werte. */
function sortiert(liste: readonly Roh[]): Roh[] {
  return liste
    .filter((x) => Number.isFinite(x.wert) && x.wert > 0)
    .sort((a, b) => b.wert - a.wert || (b.zweit ?? 0) - (a.zweit ?? 0) || a.id.localeCompare(b.id));
}

export type AwardsEingang = {
  gameState: GameState;
  modell: LeadersModell;
};

/** Rechnet die Spieler-Awards einer Saison. Rein, ohne zu buchen. */
export function berechneAwards({ gameState, modell: m }: AwardsEingang, opts?: { rang?: AwardsRangfolge }): Omit<AwardsVergabe, "seasonId" | "gebuchtAm" | "wirkung"> {
  const seasonId = gameState.seasonState?.seasonId ?? gameState.season.id;
  const nummer = saisonNummerVon(seasonId);
  const teamVon = new Map(m.spieler.map((s) => [s.id, s.teamId] as const));
  const achseVon = new Map(m.disziplinen.map((d) => [d.id, d.achse] as const));

  const pp = new Map<string, number>();
  const einsaetze = new Map<string, number>();
  const tage = new Map<string, Set<number>>();
  const farbe = new Map<string, Record<AwardsFarbe, number>>();
  const jeTag = new Map<number, Map<string, number>>();
  for (const b of m.buchungen) {
    pp.set(b.playerId, (pp.get(b.playerId) ?? 0) + b.pp);
    einsaetze.set(b.playerId, (einsaetze.get(b.playerId) ?? 0) + 1);
    (tage.get(b.playerId) ?? tage.set(b.playerId, new Set()).get(b.playerId)!).add(b.spieltag);
    const f = farbe.get(b.playerId) ?? { pow: 0, spe: 0, men: 0, soc: 0 };
    const a = achseVon.get(b.disziplinId);
    if (a) f[a] += b.pp;
    farbe.set(b.playerId, f);
    if (b.spieltag > 0) {
      const tag = jeTag.get(b.spieltag) ?? new Map<string, number>();
      tag.set(b.playerId, (tag.get(b.playerId) ?? 0) + b.pp);
      jeTag.set(b.spieltag, tag);
    }
  }
  const ranglisten: NonNullable<AwardsVergabe["ranglisten"]> = {};
  /** Merkt die Rangliste des Awards und gibt die besten drei zurück. */
  const top3 = (awardId: string, liste: readonly Roh[]): Array<Roh & { stufe: AwardsStufe }> => {
    const alle = sortiert(liste);
    if (opts?.rang) opts.rang[awardId] = alle.map((x) => ({ id: x.id, wert: x.wert }));
    if (alle.length > 0) ranglisten[awardId] = alle.slice(0, RANGLISTE_LAENGE).map((x) => [x.id, r2(x.wert)]);
    return alle.slice(0, 3).map((x, i) => ({ ...x, stufe: (i + 1) as AwardsStufe }));
  };
  const spieler = [...pp.keys()];
  const proEinsatz = (id: string) => (pp.get(id) ?? 0) / Math.max(1, einsaetze.get(id) ?? 1);
  const aus: AwardsZeile[] = [];
  const neu = (awardId: string, id: string, stufe: AwardsStufe, wert: number, text: string, extra?: { farbe?: AwardsFarbe }) =>
    aus.push({ awardId, playerId: id, stufe, wert: r2(wert), text, teamId: teamVon.get(id) ?? null, ...(extra?.farbe ? { farbe: extra.farbe } : {}) });

  // MVP: hoechste PP-Summe, Gleichstand PP je Einsatz.
  for (const t of top3("mvp", spieler.map((id) => ({ id, wert: pp.get(id) ?? 0, zweit: proEinsatz(id) })))) {
    neu("mvp", t.id, t.stufe, t.wert, `${r1(t.wert)} PP in der Saison`);
  }

  // Farb-Awards (Bester in Power/Speed/Mental/Social): PP in den Disziplinen der Farbe, Klasse egal.
  for (const f of FARBEN) {
    for (const t of top3(f, spieler.map((id) => ({ id, wert: farbe.get(id)?.[f] ?? 0 })))) {
      neu(f, t.id, t.stufe, t.wert, `${r1(t.wert)} PP in den ${FARB_NAME[f]}-Disziplinen`);
    }
  }

  // All-Star: jeder Spieler sitzt einmal, in seiner staerksten Farbe; je Farbe sechs Plaetze (zwei je Team: First, Second, Third).
  {
    const kandidaten: Array<{ id: string; f: AwardsFarbe; wert: number }> = [];
    for (const id of spieler) for (const f of FARBEN) kandidaten.push({ id, f, wert: farbe.get(id)?.[f] ?? 0 });
    kandidaten.sort((a, b) => b.wert - a.wert || a.id.localeCompare(b.id));
    const belegt = new Set<string>();
    const platz = new Map<AwardsFarbe, number>();
    for (const k of kandidaten) {
      if (k.wert <= 0 || belegt.has(k.id)) continue;
      const n = platz.get(k.f) ?? 0;
      if (n >= 6) continue;
      platz.set(k.f, n + 1);
      belegt.add(k.id);
      const stufe = (Math.floor(n / 2) + 1) as AwardsStufe;
      neu("allstar", k.id, stufe, k.wert, `${stufe === 1 ? "First" : stufe === 2 ? "Second" : "Third"} Team ${FARB_NAME[k.f]} · ${r1(k.wert)} PP`, { farbe: k.f });
    }
    // Rangfolge je Farbe: erst die Sitze (Reihenfolge der Vergabe), dann alle übrigen nach ihrer stärksten Farbe.
    const rang = opts?.rang;
    if (rang) {
      for (const f of FARBEN) rang[`allstar-${f}`] = aus.filter((z) => z.awardId === "allstar" && z.farbe === f).map((z) => ({ id: z.playerId, wert: farbe.get(z.playerId)?.[f] ?? 0 }));
      const gesehen = new Set<string>();
      for (const k of kandidaten) {
        if (gesehen.has(k.id)) continue;
        gesehen.add(k.id);
        if (k.wert > 0 && !belegt.has(k.id)) rang[`allstar-${k.f}`]!.push({ id: k.id, wert: k.wert });
      }
    }
  }

  // Allrounder: PP-Summe in der schwaechsten der vier Farben.
  for (const t of top3("allrounder", spieler.map((id) => ({ id, wert: Math.min(...FARBEN.map((f) => farbe.get(id)?.[f] ?? 0)) })))) {
    neu("allrounder", t.id, t.stufe, t.wert, `${r1(t.wert)} PP in der schwächsten Farbe`);
  }

  // Spieler des Spieltags: Tage als Tagesbester (alle Gleichen zaehlen), Zweitwertung Tage als Bester des eigenen Teams.
  const tageZaehler: AwardsVergabe["tage"] = {};
  for (const [, tag] of jeTag) {
    const werte = [...tag.entries()].filter(([, w]) => w > 0);
    if (werte.length === 0) continue;
    const spitze = Math.max(...werte.map(([, w]) => r2(w)));
    for (const [id, w] of werte) if (r2(w) === spitze) (tageZaehler[id] ??= { tag: 0, team: 0 }).tag += 1;
    const jeTeam = new Map<string, number>();
    for (const [id, w] of werte) {
      const t = teamVon.get(id);
      if (t) jeTeam.set(t, Math.max(jeTeam.get(t) ?? 0, r2(w)));
    }
    for (const [id, w] of werte) {
      const t = teamVon.get(id);
      if (t && r2(w) === jeTeam.get(t)) (tageZaehler[id] ??= { tag: 0, team: 0 }).team += 1;
    }
  }
  for (const t of top3("spieltag", Object.entries(tageZaehler).map(([id, z]) => ({ id, wert: z.tag, zweit: z.team })))) {
    const z = tageZaehler[t.id]!;
    neu("spieltag", t.id, t.stufe, z.tag, `${z.tag}× Tagesbester, ${z.team}× Teambester`);
  }

  // Rookie und Neuzugang (ab Saison 2): aus den Schnappschuessen der Vorsaisons.
  const vor = leseSaisonSchnappschuesse(gameState).filter((s) => s.seasonId !== seasonId).sort((x, y) => x.seasonId.localeCompare(y.seasonId, "de", { numeric: true }));
  const letzte = vor[vor.length - 1];
  if (nummer >= 2) {
    const frueher = new Set<string>();
    for (const s of vor) for (const z of getSnapshotPlayerPerformances(s)) frueher.add(z.playerId);
    const teamLetzte = new Map<string, string | null>();
    if (letzte) for (const z of getSnapshotPlayerPerformances(letzte)) teamLetzte.set(z.playerId, z.teamId ?? null);
    if (vor.length > 0) {
      for (const t of top3("rookie", spieler.filter((id) => !frueher.has(id)).map((id) => ({ id, wert: pp.get(id) ?? 0 })))) {
        neu("rookie", t.id, t.stufe, t.wert, `${r1(t.wert)} PP in der ersten Saison`);
      }
      for (const t of top3("neuzugang", spieler.filter((id) => teamLetzte.has(id) && teamLetzte.get(id) !== (teamVon.get(id) ?? null)).map((id) => ({ id, wert: pp.get(id) ?? 0 })))) {
        neu("neuzugang", t.id, t.stufe, t.wert, `${r1(t.wert)} PP als Neuzugang`);
      }
    }
  }

  // Schnaeppchen: PP je 1 C Saisongehalt, mindestens die Haelfte der gespielten Spieltage im Einsatz.
  {
    const gehalt = new Map(gameState.rosters.map((r) => [r.playerId, r.salary] as const));
    const halb = Math.ceil(Math.max(1, m.gespielteSpieltage.length) / 2);
    const liste = spieler
      .filter((id) => (tage.get(id)?.size ?? 0) >= halb && (gehalt.get(id) ?? 0) > 0)
      .map((id) => ({ id, wert: (pp.get(id) ?? 0) / (gehalt.get(id) ?? 1) }));
    for (const t of top3("schnaeppchen", liste)) neu("schnaeppchen", t.id, t.stufe, t.wert, `${r2(t.wert)} PP je C Gehalt`);
  }

  // Most Improved Player: rohes OVR jetzt minus rohes OVR bei der Vergabe der Vorsaison (`awardsVergabe.ovrRoh`). Warum nicht „seit Saisonbeginn“:
  // das OVR bewegt sich in diesem Spiel nur in der Saisonende-Entwicklung (Schritt `player_development`, NACH der Ehrung); Training je Spieltag
  // veraendert die Attribute, nicht das gebuchte OVR (Messung 29.11.: nach 10 Spieltagen 0 von 2984 Spielern veraendert). Der Zuwachs, den ein Spieler
  // in die Saison mitbringt, ist der Zuwachs, den die Entwicklung gebucht hat. Das OVR im Schnappschuss ist liga-relativ normalisiert und taugt
  // nicht zum Vergleich mit `Player.ovr`. Oeffentlich (Chris 24.11., Entscheidung 8). Ab Saison 2.
  const basis = letzte?.awardsVergabe?.ovrRoh ?? null;
  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  const ovrRoh: Record<string, number> = {};
  for (const id of spieler) {
    const p = spielerVon.get(id);
    const v = p ? (p.ovr ?? p.rating) : null;
    if (v != null && Number.isFinite(v)) ovrRoh[id] = Math.round(v * 100) / 100;
  }
  if (basis) {
    const liste: Roh[] = [];
    for (const [id, jetzt] of Object.entries(ovrRoh)) {
      if (basis[id] != null) liste.push({ id, wert: jetzt - basis[id]!, zweit: pp.get(id) ?? 0 });
    }
    for (const t of top3("mip", liste)) neu("mip", t.id, t.stufe, t.wert, `OVR +${r1(t.wert)} gegenüber der Vorsaison`);
  }

  // Eisernes Herz und Comeback: aus der Verletzungshistorie der Spieler.
  {
    const verletzt = new Map<string, Array<{ md: number; fehlt: number }>>();
    const spieltagVon = new Map((gameState.season.matchdayIds ?? []).map((id, i) => [id, i + 1] as const));
    for (const p of gameState.players) {
      for (const h of p.injuryHistory ?? []) {
        if (h.seasonId !== seasonId) continue;
        (verletzt.get(p.id) ?? verletzt.set(p.id, []).get(p.id)!).push({ md: spieltagVon.get(h.matchdayId) ?? 0, fehlt: h.matchdaysMissed });
      }
    }
    const spieltage = m.gespielteSpieltage.length;
    for (const t of top3("eisern", spieler.filter((id) => !verletzt.has(id)).map((id) => ({ id, wert: Math.min(20, einsaetze.get(id) ?? 0), zweit: pp.get(id) ?? 0 })))) {
      neu("eisern", t.id, t.stufe, t.wert, `${t.wert} von ${Math.min(20, spieltage * 2 || 20)} Einsätzen ohne Verletzung`);
    }
    // Comeback: beste PP je Einsatz NACH einer Verletzung von mindestens 3 Spieltagen, mindestens 5 Einsaetze danach.
    const comeback: Roh[] = [];
    for (const [id, liste] of verletzt) {
      const lang = liste.filter((v) => v.fehlt >= 3 && v.md > 0).sort((a, b) => b.md - a.md)[0];
      if (!lang) continue;
      const ab = lang.md + lang.fehlt;
      const danach = m.buchungen.filter((b) => b.playerId === id && b.spieltag > ab);
      if (danach.length < 5) continue;
      comeback.push({ id, wert: danach.reduce((s, b) => s + b.pp, 0) / danach.length });
    }
    for (const t of top3("comeback", comeback)) neu("comeback", t.id, t.stufe, t.wert, `${r2(t.wert)} PP je Einsatz nach der Verletzung`);
  }

  // Fan-Liebling: hoechstes Werbegeld der Saison (nur mit Marketing-Regel).
  try {
    if (marketingAktiv(gameState)) {
      const liste: Roh[] = [];
      for (const team of gameState.teams) {
        for (const z of marketingTeamUebersicht(gameState, team.teamId).zeilen) liste.push({ id: z.playerId, wert: z.ergebnis.werbegeld });
      }
      for (const t of top3("fanliebling", liste)) neu("fanliebling", t.id, t.stufe, t.wert, `${r2(t.wert)} C Werbegeld`);
    }
  } catch {
    /* ohne Marketing-Stand keine Fan-Liebling-Wertung */
  }

  // Nur Spieler, die es noch gibt (der Katalog kennt die Vergabe).
  const vergeben = new Set(SPIELER_AWARDS.filter((a) => a.vergeben).map((a) => a.id));
  return { spieler: aus.filter((z) => vergeben.has(z.awardId)), ranglisten: Object.fromEntries(Object.entries(ranglisten).filter(([id]) => vergeben.has(id))), tage: tageZaehler, ovrRoh };
}

/** Moral und Werbewert je Spieler aus den Zeilen, mit Deckel je Saison (Konzept 11.4). */
export function wirkungAusZeilen(zeilen: readonly AwardsZeile[]): Record<string, AwardsWirkung> {
  const roh = new Map<string, { moral: number; werbewert: number; teile: string[] }>();
  for (const z of zeilen) {
    const def = awardDef(z.awardId);
    if (!def) continue;
    const moral = def.moral?.[z.stufe - 1] ?? 0;
    const werbewert = def.werbewert?.[z.stufe - 1] ?? 0;
    if (moral === 0 && werbewert === 0) continue;
    const e = roh.get(z.playerId) ?? { moral: 0, werbewert: 0, teile: [] };
    e.moral += moral;
    e.werbewert += werbewert;
    e.teile.push(`${def.label} ${z.stufe === 1 ? "Gold" : z.stufe === 2 ? "Silber" : "Bronze"}`);
    roh.set(z.playerId, e);
  }
  const aus: Record<string, AwardsWirkung> = {};
  for (const [id, e] of roh) {
    aus[id] = { moral: Math.min(AWARDS_DECKEL.moral, e.moral), werbewert: Math.min(AWARDS_DECKEL.werbewert, e.werbewert), text: `Awards: ${e.teile.join(", ")}` };
  }
  return aus;
}

/**
 * Bucht die Awards der laufenden Saison in den Spielstand. Idempotent (eine gebuchte Vergabe dieser Saison bleibt). Ohne gueltige
 * Regel unveraendert. `modell` darf der Aufrufer reichen (Tests), sonst wird es aus dem Spielstand gebaut.
 */
export function bucheAwards(gameState: GameState, opts?: { saveId?: string | null; modell?: LeadersModell; jetzt?: string }): GameState {
  if (!awardsAktiv(gameState)) return gameState;
  const seasonId = gameState.seasonState.seasonId ?? gameState.season.id;
  if (gameState.seasonState.awardsVergabe?.seasonId === seasonId) return gameState;
  const modell = opts?.modell ?? baueSaisonModell(gameState, opts?.saveId);
  const roh = berechneAwards({ gameState, modell });
  const vergabe: AwardsVergabe = { seasonId, ...roh, wirkung: wirkungAusZeilen(roh.spieler), gebuchtAm: opts?.jetzt ?? new Date().toISOString() };
  return { ...gameState, seasonState: { ...gameState.seasonState, awardsVergabe: vergabe } };
}

/** Beim Saisonwechsel: Moral und Werbewert der abgelaufenen Vergabe wandern in den Stempel der neuen Saison. */
export function awardsWirkungFuerSaisonwechsel(gameState: GameState): Record<string, AwardsWirkung> {
  const v = gameState.seasonState?.awardsVergabe;
  const seasonId = gameState.seasonState?.seasonId ?? gameState.season?.id;
  return v && v.seasonId === seasonId ? { ...v.wirkung } : {};
}
