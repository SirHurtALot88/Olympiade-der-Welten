/**
 * DERBY (26.12., Spur Menschen M4). Chris: Derby wirkt auf Moral und Fans, fuer alle Klubs gleich, ohne Extrapunkte.
 *
 * EINE Quelle fuer "wer ist mein Rivale" (Zuschauer, Planung, Marketing, Moral, Stimmung): `derbyMatrix` aus dem
 * Rivalitaeten-Ledger. EINE Quelle fuer den Ausgang: die Tagespunkte beider Klubs, wie die Spieltagswertung sie zeigt.
 * Moral und Stimmung wirken nur in Spielen mit dem Teil "derby" der Regel `menschenRegel`.
 */
import type { DerbyEintrag, DerbyPokal, GameState } from "@/lib/data/olyDataTypes";
import { aktuelleSaisonId, aktuellerSpieltag } from "@/lib/ereignisse/buch";
import { klubWert } from "@/lib/klub/klub-beziehung";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { buildTeamRivalryLedger } from "@/lib/rivalries/team-rivalries";
import { sindNachbarn } from "@/lib/welt/klub-heimat";

/** Ab dieser Intensitaet ist eine Paarung ein Derby (Zuschauer, Fest vor dem Derby, Moral und Stimmung). */
export const DERBY_AB_INTENSITAET = 2;
/** Moral des Kaders nach Sieg bzw. Niederlage (Vorschlag aus dem Bauplan, ungemessen). */
export const DERBY_MORAL_PUNKTE = 2;
/** Nach so vielen Spieltagen ist der Derby-Nachhall verblasst (linear). */
export const DERBY_MORAL_DAUER = 4;
/** So viel staerker zaehlt der Ergebnis-Anteil der Fan-Stimmung. */
export const DERBY_STIMMUNG_FAKTOR = 1.5;

/*
 * LEBENDIGE DERBYS (28.12., Teil `derby-lebendig`). Die feste Tabelle ist der Startwert, Nachbarn starten gereizt unter der
 * Schwelle, echte Ereignisse (Zuendstoff, gebucht in `derby-lage.ts`) heben die Staerke, ohne neuen Zuendstoff kuehlt sie ab.
 * Alle Zahlen ungemessene Startwerte. Ohne den Teil rechnet alles wie vorher.
 */
export const DERBY_LEBENDIG = {
  /** Staerke zweier Nachbarn, die sich nicht moegen, ohne jeden Vorfall (Schwelle 2). */
  nachbarStart: 1.2,
  /** Unter Nachbarn zaehlt jeder Vorfall so viel mehr. */
  nachbarFaktor: 1.5,
  /** Zuendstoff je Vorfall, weich gebremst (`zuendstoffDazu`). */
  zuendstoff: { eng: 0.8, weggeschnappt: 1.2, wortbruch: 2.5 },
  /** Je gewertetem Spieltag bleibt so viel Zuendstoff. */
  abkuehlen: 0.95,
  /** Jedes weitere Derby eines Klubs in derselben Saison wirkt schwaecher: 1 / (1 + n × diesen Wert). */
  abnutzung: 0.2,
  /** Klubs moegen sich, wenn beide Richtungen mindestens so hoch stehen (Skala −5 bis +5). */
  freundAb: 1,
  /** Zuschauerfaktor eines Nachbarschaftstreffens unter Freunden. */
  freundFaktor: 1.2,
  /** Wanderpokal: Moral fuer Sieger und Verlierer, zusaetzlicher Ergebnis-Anteil der Fan-Stimmung. */
  pokalMoral: 1,
  pokalStimmung: 0.25,
} as const;

const L = DERBY_LEBENDIG;

export function derbyLebendig(gameState: GameState, matchdayId?: string | null): boolean {
  return menschenTeilAktiv(gameState, "derby-lebendig", matchdayId);
}

export function derbyPaar(teamA: string, teamB: string): string {
  return teamA < teamB ? `${teamA}|${teamB}` : `${teamB}|${teamA}`;
}

/** Moegen sich die beiden? Dann gibt es zwischen ihnen keinen Zuendstoff. */
export function sindDerbyFreunde(gameState: GameState, teamA: string, teamB: string): boolean {
  return klubWert(gameState, teamA, teamB) >= L.freundAb && klubWert(gameState, teamB, teamA) >= L.freundAb;
}

/** Nachbarn, die sich moegen: mehr Zuschauer, kein Hass. Nur mit dem Teil `derby-lebendig`. */
export function nachbarschaftsFreunde(gameState: GameState, teamA: string, teamB: string): boolean {
  return derbyLebendig(gameState) && sindNachbarn(teamA, teamB) && sindDerbyFreunde(gameState, teamA, teamB) && derbyIntensitaetZwischen(gameState, teamA, teamB) < DERBY_AB_INTENSITAET;
}

/** Ab der Schwelle ganze Stufen (die Zuschauertabelle kennt nur 2 bis 5), darunter zwei Nachkommastellen. */
function stufe(wert: number): number {
  return wert >= DERBY_AB_INTENSITAET ? Math.floor(wert) : Math.round(wert * 100) / 100;
}

const DERBY_MEMO = new WeakMap<object, { lage: unknown; beziehung: unknown; lebendig: boolean; matrix: Map<string, number> }>();
export function derbyMatrix(gameState: GameState): Map<string, number> {
  const lebendig = derbyLebendig(gameState);
  const lage = lebendig ? gameState.seasonState.derbyLage : null;
  const beziehung = lebendig ? gameState.seasonState.klubBeziehung : null;
  const gemerkt = DERBY_MEMO.get(gameState.teams);
  if (gemerkt && gemerkt.lebendig === lebendig && gemerkt.lage === lage && gemerkt.beziehung === beziehung) return gemerkt.matrix;
  const matrix = new Map<string, number>();
  DERBY_MEMO.set(gameState.teams, { lage, beziehung, lebendig, matrix });
  const setze = (a: string, b: string, wert: number) => {
    matrix.set(`${a}|${b}`, wert);
    matrix.set(`${b}|${a}`, wert);
  };
  const tabelle = new Map<string, number>();
  for (const e of buildTeamRivalryLedger(gameState)) tabelle.set(derbyPaar(e.teamAId, e.teamBId), e.intensity);
  if (!lebendig) {
    for (const [paar, wert] of tabelle) setze(...(paar.split("|") as [string, string]), wert);
    return matrix;
  }
  const ids = gameState.teams.map((t) => t.teamId);
  for (let i = 0; i < ids.length; i += 1) {
    for (let j = i + 1; j < ids.length; j += 1) {
      const a = ids[i]!;
      const b = ids[j]!;
      const paar = derbyPaar(a, b);
      let basis = tabelle.get(paar) ?? 0;
      if (basis < L.nachbarStart && sindNachbarn(a, b) && !sindDerbyFreunde(gameState, a, b)) basis = L.nachbarStart;
      const wert = basis + (lage?.paare[paar]?.z ?? 0);
      if (wert > 0) setze(a, b, stufe(wert));
    }
  }
  return matrix;
}

/** Derby-Intensitaet zweier Teams, dieselbe Erkennung wie beim Heimspiel (auch fuer das Fest vor dem Derby, Marketing-Aktionen). */
export function derbyIntensitaetZwischen(gameState: GameState, teamId: string, gegnerId: string): number {
  return derbyMatrix(gameState).get(`${teamId}|${gegnerId}`) ?? 0;
}

/**
 * War diese Paarung an einem GEWERTETEN Spieltag ein Derby? Mit lebendigen Derbys kann sich die Staerke seitdem geaendert
 * haben, dann gilt das Buch; sonst die Erkennung.
 */
export function derbyGewesen(gameState: GameState, teamId: string, gegnerId: string, matchdayId: string): boolean {
  if (derbyLebendig(gameState)) {
    const saison = aktuelleSaisonId(gameState);
    return (gameState.seasonState.derbyBuch ?? []).some((e) => e.seasonId === saison && e.matchdayId === matchdayId && e.teamId === teamId && e.rivaleTeamId === gegnerId);
  }
  return derbyIntensitaetZwischen(gameState, teamId, gegnerId) >= DERBY_AB_INTENSITAET;
}

/** Wie stark ein Derby dieses Klubs an diesem Spieltag noch wirkt (1 = das erste der Saison). */
export function derbyAbnutzung(gameState: GameState, teamId: string, matchdayId: string | null | undefined): number {
  if (!matchdayId || !derbyLebendig(gameState)) return 1;
  const tage: string[] = gameState.season?.matchdayIds ?? [];
  const heute = tage.indexOf(matchdayId);
  if (heute < 0) return 1;
  const saison = aktuelleSaisonId(gameState);
  const vorher = (gameState.seasonState.derbyBuch ?? []).filter((e) => e.teamId === teamId && e.seasonId === saison && tage.indexOf(e.matchdayId) < heute).length;
  return 1 / (1 + vorher * L.abnutzung);
}

/** Der Wanderpokal dieser Paarung, falls es ihn gibt. */
export function derbyPokal(gameState: GameState, teamA: string, teamB: string): DerbyPokal | null {
  if (!derbyLebendig(gameState)) return null;
  return gameState.seasonState.derbyLage?.paare[derbyPaar(teamA, teamB)]?.pokal ?? null;
}

/** Ungerundete Staerke einer Paarung (nur zum Sortieren der Anzeige). */
export function derbyHitze(gameState: GameState, teamId: string, gegnerId: string): number {
  const stufe = derbyIntensitaetZwischen(gameState, teamId, gegnerId);
  const z = derbyLebendig(gameState) ? (gameState.seasonState.derbyLage?.paare[derbyPaar(teamId, gegnerId)]?.z ?? 0) : 0;
  return stufe + z / 100;
}

/** Ab dieser Stufe heisst ein Rivale aus der Ferne „Erzrivale“. */
export const ERZRIVALE_AB = 4;

/**
 * Wie die Paarung heisst. Mit lebendigen Derbys ist „Derby“ nur das Duell unter Nachbarn, weiter entfernte Klubs sind
 * „Erzrivale“ bzw. „Rivale“ nach Staerke. Nur die Bezeichnung: die Wirkung ist fuer alle gleich.
 */
export function derbyBezeichnung(gameState: GameState, teamId: string, gegnerId: string): "Derby" | "Erzrivale" | "Rivale" {
  if (!derbyLebendig(gameState) || sindNachbarn(teamId, gegnerId)) return "Derby";
  return derbyIntensitaetZwischen(gameState, teamId, gegnerId) >= ERZRIVALE_AB ? "Erzrivale" : "Rivale";
}

/** Alle Teams, gegen die ein Derby zaehlt, die schaerfsten zuerst. */
export function derbyGegner(gameState: GameState, teamId: string): string[] {
  return gameState.teams
    .map((t) => ({ teamId: t.teamId, name: t.name, intensitaet: derbyIntensitaetZwischen(gameState, teamId, t.teamId) }))
    .filter((t) => t.teamId !== teamId && t.intensitaet >= DERBY_AB_INTENSITAET)
    .sort((a, b) => b.intensitaet - a.intensitaet || a.name.localeCompare(b.name, "de"))
    .map((t) => t.teamId);
}

/** Der Derby-Gegner aus dem Spielplan dieses Spieltags, sonst `null` (Ankuendigung vor dem Spiel und Buchung lesen dieselbe Funktion). */
export function derbyGegnerAm(gameState: GameState, teamId: string, matchdayId: string): string | null {
  const paarung = (gameState.seasonState.schedule ?? []).find(
    (f) => f.matchdayId === matchdayId && (f.homeTeamId === teamId || f.awayTeamId === teamId),
  );
  if (!paarung) return null;
  const gegnerId = paarung.homeTeamId === teamId ? paarung.awayTeamId : paarung.homeTeamId;
  if (!gegnerId || gegnerId === teamId || derbyIntensitaetZwischen(gameState, teamId, gegnerId) < DERBY_AB_INTENSITAET) return null;
  return gegnerId;
}

/** Hover am Derby-Schild: was auf dem Spiel steht. */
export function derbyAnsage(gameState: GameState, teamId: string, gegnerId: string | null, matchdayId?: string | null): string {
  const pokal = gegnerId ? derbyPokal(gameState, teamId, gegnerId) : null;
  const punkte = !menschenTeilAktiv(gameState, "derby")
    ? 0
    : Math.round(DERBY_MORAL_PUNKTE * derbyAbnutzung(gameState, teamId, matchdayId) * 10) / 10;
  const zahl = (wert: number) => wert.toLocaleString("de-DE");
  const moral = punkte ? ` Sieg: Kader +${zahl(punkte)} Moral, Niederlage: −${zahl(punkte)}.` : "";
  return `${gegnerId ? derbyBezeichnung(gameState, teamId, gegnerId) : "Derby"}.${moral}${pokal ? ` Es geht um: ${pokal.name}.` : ""}`;
}

export type DerbyErgebnis = { rivaleTeamId: string; ausgang: DerbyEintrag["ausgang"] };

/** Das gewertete Derby eines Teams an diesem Spieltag; `null` ohne Rivalen als Gegner oder ohne Wertung. */
export function derbyAm(gameState: GameState, teamId: string, matchdayId: string): DerbyErgebnis | null {
  const rivaleTeamId = derbyGegnerAm(gameState, teamId, matchdayId);
  if (!rivaleTeamId) return null;
  const saison = aktuelleSaisonId(gameState);
  const wertungen = new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter((r) => r.seasonId === saison && r.matchdayId === matchdayId && r.status === "preview_applied")
      .map((r) => r.id),
  );
  let eigene: number | null = null;
  let fremde: number | null = null;
  for (const z of gameState.seasonState.disciplineResults ?? []) {
    if (!wertungen.has(z.matchdayResultId)) continue;
    if (z.teamId === teamId) eigene = (eigene ?? 0) + (z.teamPoints ?? 0);
    else if (z.teamId === rivaleTeamId) fremde = (fremde ?? 0) + (z.teamPoints ?? 0);
  }
  if (eigene == null || fremde == null) return null;
  return { rivaleTeamId, ausgang: eigene > fremde ? "sieg" : eigene < fremde ? "niederlage" : "remis" };
}

/**
 * Faktor auf den Ergebnis-Anteil der Fan-Stimmung (`stimmungNachSpieltag`). 1 ohne Regel, ohne Derby, beim Remis und wenn die
 * eigenen Tagespunkte in die andere Richtung zeigen als das Derby (Vierergruppen): ein verlorenes Derby hebt nie mehr.
 */
export function derbyStimmungFaktor(gameState: GameState, teamId: string, matchdayId: string, deltaPunkte: number | null): number {
  if (deltaPunkte == null) return 1;
  const mitDerby = menschenTeilAktiv(gameState, "derby", matchdayId);
  if (!mitDerby && !derbyLebendig(gameState, matchdayId)) return 1;
  const derby = derbyAm(gameState, teamId, matchdayId);
  const passt = (derby?.ausgang === "sieg" && deltaPunkte > 2) || (derby?.ausgang === "niederlage" && deltaPunkte < 2);
  if (!derby || !passt) return 1;
  const pokal = derbyPokal(gameState, teamId, derby.rivaleTeamId) ? L.pokalStimmung : 0;
  return 1 + ((mitDerby ? DERBY_STIMMUNG_FAKTOR - 1 : 0) + pokal) * derbyAbnutzung(gameState, teamId, matchdayId);
}

/** Aktueller Moral-Nachhall der Derbys eines Teams in dieser Saison (linear verblassend). */
export function derbyMoralPunkte(gameState: GameState, teamId: string): number {
  const buch = gameState.seasonState.derbyBuch;
  if (!buch?.length || (!menschenTeilAktiv(gameState, "derby") && !derbyLebendig(gameState))) return 0;
  const saison = aktuelleSaisonId(gameState);
  const heute = aktuellerSpieltag(gameState);
  let summe = 0;
  for (const e of buch) {
    if (e.teamId !== teamId || e.seasonId !== saison) continue;
    // Gebucht am Ende seines Spieltags, voll wirksam am naechsten (Index ab 0, Spieltage ab 1).
    const alter = Math.max(0, heute - ((gameState.season?.matchdayIds?.indexOf(e.matchdayId) ?? -1) + 2));
    if (alter < DERBY_MORAL_DAUER) summe += e.moral * (1 - alter / DERBY_MORAL_DAUER);
  }
  return Math.round(summe * 10) / 10;
}
