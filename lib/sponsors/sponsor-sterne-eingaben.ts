/**
 * SPONSOREN MIT STERNEN: EINGABEN AUS DEM SPIELSTAND (07.12.). Sammelt, was die reine Rechenschicht (`sponsor-sterne-modell.ts`) braucht:
 * Ruf je Team (Saison 1: Philosophie nach GM; danach Erfolg, Werbewert, Beliebtheit, Ruhm, Verlaesslichkeit), Farb-Staerke (Philosophie und
 * Kader als Liga-Platz) und die Risikobereitschaft fuer die KI-Wahl. Gerechnet wird im Modell.
 */
import type { GameState, TeamIdentity } from "@/lib/data/olyDataTypes";
import { getTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";
import { applyGeneralManagerIdentityEffect, getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { gueltigerSponsorStempel } from "@/lib/resolve/sponsor-regel";
import { gueltigeWirtschaftsRegeln } from "@/lib/resolve/wirtschafts-regeln";
import { zBeliebtheit } from "@/lib/sponsors/sponsor-topf-modell";
import { istErsteSaison, kaderBeliebtheit, ligaVonAlle, werbegeldMittel } from "@/lib/sponsors/sponsor-topf-eingaben";
import {
  FARBEN,
  SPONSOR_STERNE,
  farbStaerkeMischung,
  farbenNachStaerke,
  rufAbSaison2,
  rufSaison1,
  rufStufen,
} from "@/lib/sponsors/sponsor-sterne-modell";
import { farbStaerkeWerte } from "@/lib/sponsors/sponsor-topf-wahl";
import type { SponsorBlick, SponsorFarbe, SponsorRufStand } from "@/lib/sponsors/sponsor-topf-typen";

/** Team-Identitaet NACH der GM-Anpassung (idempotent: eine schon angepasste Identitaet bleibt). */
export function philosophieVon(gameState: GameState, teamId: string): TeamIdentity | null {
  const id = gameState.teamIdentities.find((i) => i.teamId === teamId) ?? null;
  if (!id) return null;
  const gm = getTeamGeneralManager(gameState, teamId);
  return gm ? applyGeneralManagerIdentityEffect(id, gm.profile, gm.assignment.influencePct) : id;
}

function raengeJeLiga(werte: Record<string, Record<SponsorFarbe, number>>, ligen: Record<string, number>): Record<string, Record<SponsorFarbe, number>> {
  const aus: Record<string, Record<SponsorFarbe, number>> = {};
  for (const liga of new Set(Object.values(ligen))) {
    const ids = Object.keys(werte).filter((id) => ligen[id] === liga);
    for (const f of FARBEN) {
      [...ids].sort((a, b) => werte[b]![f] - werte[a]![f] || a.localeCompare(b)).forEach((id, i) => {
        (aus[id] ??= { pow: 0, spe: 0, men: 0, soc: 0 })[f] = i + 1;
      });
    }
  }
  return aus;
}

export type FarbStaerkeTeam = {
  /** Gemischter Liga-Platz je Farbe (kleiner = besser). */
  rang: Record<SponsorFarbe, number>;
  /** Farben nach Staerke, beste zuerst. */
  reihenfolge: SponsorFarbe[];
  philosophieWert: Record<SponsorFarbe, number>;
  philosophieRang: Record<SponsorFarbe, number>;
  kaderRang: Record<SponsorFarbe, number> | null;
  gewichtPhilosophie: number;
  ligaGroesse: number;
};

const farbCache = new WeakMap<object, Record<string, FarbStaerkeTeam>>();

/**
 * Farb-Staerke aller Teams (Konzept 5.2): Philosophie (vier Achsen nach GM) und Kader (Top-6-Eignung) je als Platz in der eigenen Liga,
 * gemischt 100 % Philosophie ohne Kader, sonst 40 / 60. Dieselbe Zahl fuer Anzeige, KI-Farbwahl, Marken-Suche und Farb-Ziel.
 */
export function farbStaerkeAlle(gameState: GameState): Record<string, FarbStaerkeTeam> {
  const hit = farbCache.get(gameState);
  if (hit) return hit;
  const ligen = ligaVonAlle(gameState);
  const philo: Record<string, Record<SponsorFarbe, number>> = {};
  for (const t of gameState.teams) {
    const p = philosophieVon(gameState, t.teamId);
    philo[t.teamId] = { pow: p?.pow ?? 5, spe: p?.spe ?? 5, men: p?.men ?? 5, soc: p?.soc ?? 5 };
  }
  const philoRang = raengeJeLiga(philo, ligen);
  const kaderWerte = farbStaerkeWerte(gameState);
  const kaderRang = raengeJeLiga(kaderWerte, ligen);
  const kaderGroesse = new Map<string, number>();
  for (const r of gameState.rosters) kaderGroesse.set(r.teamId, (kaderGroesse.get(r.teamId) ?? 0) + 1);
  const aus: Record<string, FarbStaerkeTeam> = {};
  for (const t of gameState.teams) {
    const mitKader = (kaderGroesse.get(t.teamId) ?? 0) >= SPONSOR_STERNE.farbKaderAb;
    const m = farbStaerkeMischung(philoRang[t.teamId]!, mitKader ? kaderRang[t.teamId]! : null);
    aus[t.teamId] = {
      rang: m.rang,
      reihenfolge: farbenNachStaerke(m.rang, philo[t.teamId]),
      philosophieWert: philo[t.teamId]!,
      philosophieRang: philoRang[t.teamId]!,
      kaderRang: mitKader ? kaderRang[t.teamId]! : null,
      gewichtPhilosophie: m.gewichtPhilosophie,
      ligaGroesse: gameState.teams.filter((x) => ligen[x.teamId] === ligen[t.teamId]).length,
    };
  }
  farbCache.set(gameState, aus);
  return aus;
}

export { verlaesslichkeitAusStempel } from "@/lib/sponsors/sponsor-sterne-modell";

function perzentilJeLiga(werte: Record<string, number>, ligen: Record<string, number>): Record<string, number> {
  const aus: Record<string, number> = {};
  for (const liga of new Set(Object.values(ligen))) {
    const ids = Object.keys(werte).filter((id) => ligen[id] === liga).sort((a, b) => werte[a]! - werte[b]! || a.localeCompare(b));
    ids.forEach((id, i) => { aus[id] = ids.length > 1 ? Math.round((i / (ids.length - 1)) * 100) : 50; });
  }
  return aus;
}

/**
 * Ruf aller Teams, OHNE Stempel-Kurzschluss (Saisonwechsel und Anlegen frieren ihn mit `stempleRuf` ein). Saison 1 (oder ohne
 * Vorjahresplatz): Philosophie. Danach: Erfolg (Vorjahresplatz ueber beide Ligen), Werbewert (Werbegeld des Kaders gegen das Liga-Mittel),
 * Beliebtheit, Ruhm (verdienter Ruhm im Liga-Vergleich) und Verlaesslichkeit (zugesagte Termine der Vorsaison).
 */
export function berechneRuf(gameState: GameState, verlaesslichkeit: Record<string, number> = {}): Record<string, SponsorRufStand> {
  const ligen = ligaVonAlle(gameState);
  const vorjahr = gueltigeWirtschaftsRegeln(gameState)?.vorjahr ?? null;
  const ersteSaison = istErsteSaison(gameState) || !vorjahr || Object.keys(vorjahr).length === 0;
  const roh: Record<string, Omit<SponsorRufStand, "stufe" | "platz">> = {};
  if (ersteSaison) {
    for (const t of gameState.teams) {
      const p = philosophieVon(gameState, t.teamId);
      roh[t.teamId] = rufSaison1({ beliebtheit: p?.popularity ?? 5, ambition: p?.ambition ?? 5 });
    }
  } else {
    const mittel = werbegeldMittel(gameState);
    const ruhm: Record<string, number> = {};
    for (const t of gameState.teams) {
      const h = gameState.ausruestung?.teams?.[t.teamId]?.ruhmHerkunft;
      ruhm[t.teamId] = h ? h.antritt + h.punkte + h.favorit : 0;
    }
    const ruhmPerz = perzentilJeLiga(ruhm, ligen);
    const n1 = gameState.teams.filter((t) => ligen[t.teamId] === 1).length;
    for (const t of gameState.teams) {
      const p = philosophieVon(gameState, t.teamId);
      const liga = ligen[t.teamId]!;
      const n = gameState.teams.filter((x) => ligen[x.teamId] === liga).length;
      const anteil = vorjahr?.[t.teamId];
      // Platz ueber beide Ligen: Liga 1 = 1..n1, Liga 2 = n1+1..32 (Aufsteiger zaehlen als Letzter der neuen Liga, Absteiger als Erster).
      const gesamt = anteil == null ? (gameState.teams.length - 1) / 2 : (liga === 1 ? 0 : n1) + Math.min(1, Math.max(0, anteil)) * Math.max(0, n - 1);
      const erfolg = 100 * (1 - gesamt / Math.max(1, gameState.teams.length - 1));
      const werbewert = 50 + 50 * zBeliebtheit(kaderBeliebtheit(gameState, t.teamId), mittel[liga]);
      roh[t.teamId] = rufAbSaison2({
        erfolg,
        werbewert,
        beliebtheit: (p?.popularity ?? 5) * 10,
        ruhm: ruhmPerz[t.teamId] ?? 50,
        verlaesslichkeit: verlaesslichkeit[t.teamId] ?? 50,
      });
    }
  }
  const stufen = rufStufen(gameState.teams.map((t) => ({ teamId: t.teamId, liga: ligen[t.teamId]!, wert: roh[t.teamId]!.wert })));
  return Object.fromEntries(gameState.teams.map((t) => [t.teamId, { ...roh[t.teamId]!, ...stufen[t.teamId]! }]));
}

const rufCache = new WeakMap<object, Record<string, SponsorRufStand>>();

/** Der Ruf dieser Saison: eingefroren im Stempel, sonst live gerechnet (Vorschau). */
export function rufFuer(gameState: GameState): Record<string, SponsorRufStand> {
  const s = gueltigerSponsorStempel(gameState);
  if (s?.ruf && Object.keys(s.ruf).length > 0) return s.ruf;
  const hit = rufCache.get(gameState);
  if (hit) return hit;
  const r = berechneRuf(gameState);
  rufCache.set(gameState, r);
  return r;
}

/**
 * Friert den Ruf der Saison in den Stempel ein. Idempotent; nur unter "sterne". Laeuft VOR dem Erzeugen der Angebote (`ensureSeasonSponsorOffers`,
 * `regenerateSponsorOffersForSeason`) und in `stempleVorlaeufig`, damit Angebote, Anzeige und Vorab-Zusage denselben Ruf lesen. Die Verlaesslichkeit
 * hat der Saisonwechsel aus den Terminen der Vorsaison in den Stempel geschrieben (`sponsorRegelFuerNeueSaison`).
 */
export function stempleRuf(gameState: GameState): GameState {
  const s = gueltigerSponsorStempel(gameState);
  if (!s || s.version !== "sterne" || (s.ruf && Object.keys(s.ruf).length > 0)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, sponsorRegel: { ...s, ruf: berechneRuf(gameState, s.verlaesslichkeit ?? {}) } } };
}

/**
 * Die staerkste Seite des Teams fuer den "Griff nach oben": welche Marke (Blick) am ehesten anklopft. Saison 1: Beliebtheit -> Werbewert,
 * Ambition -> Erfolg, Finanzwert -> Solidität; danach der groesste Ruf-Baustein.
 */
export function staerksteSeite(gameState: GameState, teamId: string, ruf: SponsorRufStand | undefined): SponsorBlick {
  const p = philosophieVon(gameState, teamId);
  const kandidaten: Array<[SponsorBlick, number]> = [];
  if (!ruf || ruf.saison1) {
    kandidaten.push(["werbewert", p?.popularity ?? 5], ["erfolg", p?.ambition ?? 5], ["soliditaet", (p?.finances ?? 5) - 0.5]);
  } else {
    const wert = (k: SponsorRufStand["teile"][number]["key"]) => ruf.teile.find((t) => t.key === k)?.wert ?? 0;
    kandidaten.push(
      ["erfolg", Math.max(wert("erfolg"), wert("ruhm"))],
      ["werbewert", Math.max(wert("werbewert"), wert("beliebtheit"))],
      ["treue", wert("verlaesslichkeit") - 10],
      ["soliditaet", (p?.finances ?? 5) * 10 - 5],
    );
  }
  return kandidaten.sort((a, b) => b[1] - a[1])[0]![0];
}

/**
 * Risikobereitschaft 0..1 fuer die Vertragsart: DIESELBE Formel wie `kreditRisikoBereitschaft` (lib/ai/ai-loan-decision-service.ts; GM-/Strategie-
 * Bias und Finanzwert, neutral 0,5). Hier nachgebaut statt importiert, weil die Sponsorenseite im Browser rechnet und der Kredit-Dienst
 * Server-Module (SQLite) mitzieht; `tests/sponsor-sterne.test.ts` haelt beide gleich.
 */
export function sponsorRisiko(gameState: GameState, teamId: string): number {
  const bias = getTeamStrategyProfile(gameState, teamId)?.bias;
  const identity = gameState.teamIdentities.find((entry) => entry.teamId === teamId) ?? null;
  const finanzwert = Number.isFinite(identity?.finances) ? Number(identity?.finances) : 5;
  const finanz10 = finanzwert > 10 ? finanzwert / 10 : finanzwert;
  const r = 0.5 + 0.07 * ((bias?.riskTolerance ?? 5) - 5) - 0.06 * ((bias?.cashPriority ?? 5) - 5) + 0.03 * ((bias?.starPriority ?? 5) - 5) + 0.02 * (finanz10 - 5);
  return Math.min(1, Math.max(0, r));
}
