/**
 * LEBENDIGE DERBYS, FORTSCHREIBUNG (28.12., Teil `derby-lebendig`). Einmal je gewertetem Spieltag (Schritt „derby“ der Spur
 * Menschen): Zuendstoff kuehlt ab, neue Vorfaelle kommen dazu, Wanderpokale entstehen und wandern. Gebucht wird nur, was im
 * Spielstand steht: enge direkte Spiele, weggeschnappte Spieler (Angebote zwischen Klubs) und gebrochene Zusagen (`klubHandel`).
 * Gelesen wird die Staerke ausschliesslich ueber `derby.ts`. Menschen und KI gleich, auch KI gegen KI. Kein Geld.
 */
import type { DerbyGrund, DerbyPaarLage, DerbyPokal, GameState } from "@/lib/data/olyDataTypes";
import { aktuelleSaisonId } from "@/lib/ereignisse/buch";
import { DERBY_AB_INTENSITAET, DERBY_LEBENDIG, derbyIntensitaetZwischen, derbyPaar, sindDerbyFreunde } from "@/lib/rivalries/derby";
import { pokalName } from "@/lib/rivalries/derby-texte";
import { sindNachbarn } from "@/lib/welt/klub-heimat";

const L = DERBY_LEBENDIG;
/** Darunter ist der Zuendstoff verraucht und der Eintrag (ohne Pokal) faellt weg. */
const VERRAUCHT = 0.1;
/**
 * „Eng“: hoechstens ein Tagespunkt UND in der Wertung hoechstens 3 % auseinander. Tagespunkte allein sind zu grob (am Live-Stand
 * 28.12. endeten 47 % der Partien mit hoechstens einem Punkt Abstand, mit beiden Bedingungen 6 %).
 */
export const ENG_BIS_PUNKTE = 1;
export const ENG_BIS_ANTEIL = 0.03;

type Vorfall = { id: string | null; grund: DerbyGrund; a: string; b: string };

/** Weiche Bremse: je mehr schon brennt, desto weniger legt ein Vorfall dazu. Kein Deckel. */
export function zuendstoffDazu(bisher: number, betrag: number): number {
  return Math.round((bisher + betrag / (1 + bisher / 3)) * 1000) / 1000;
}

type Tageswertung = Map<string, { punkte: number; wertung: number }>;

function tagesPunkte(gameState: GameState, matchdayId: string, saison: string): Tageswertung {
  const wertungen = new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter((r) => r.seasonId === saison && r.matchdayId === matchdayId && r.status === "preview_applied")
      .map((r) => r.id),
  );
  const punkte: Tageswertung = new Map();
  for (const z of gameState.seasonState.disciplineResults ?? []) {
    if (!wertungen.has(z.matchdayResultId)) continue;
    const bisher = punkte.get(z.teamId) ?? { punkte: 0, wertung: 0 };
    punkte.set(z.teamId, { punkte: bisher.punkte + (z.teamPoints ?? 0), wertung: bisher.wertung + (z.totalScore ?? 0) });
  }
  return punkte;
}

function engeSpiele(gameState: GameState, matchdayId: string, saison: string, punkte: Tageswertung): Vorfall[] {
  const spieltag = (gameState.season.matchdayIds ?? []).indexOf(matchdayId) + 1;
  return (gameState.seasonState.schedule ?? [])
    .filter((f) => f.matchdayId === matchdayId)
    .flatMap((f): Vorfall[] => {
      const h = punkte.get(f.homeTeamId);
      const g = punkte.get(f.awayTeamId);
      if (!h || !g || f.homeTeamId === f.awayTeamId || Math.abs(h.punkte - g.punkte) > ENG_BIS_PUNKTE) return [];
      if (Math.abs(h.wertung - g.wertung) > ENG_BIS_ANTEIL * Math.max(h.wertung, g.wertung)) return [];
      const [heim, gast] = [h.punkte, g.punkte];
      const [von, gegen] = gast > heim ? [f.awayTeamId, f.homeTeamId] : [f.homeTeamId, f.awayTeamId];
      const stand: [number, number] = gast > heim ? [gast, heim] : [heim, gast];
      return [{ id: null, a: f.homeTeamId, b: f.awayTeamId, grund: { art: "eng", seasonId: saison, spieltag, vonTeamId: von, gegenTeamId: gegen, punkte: stand } }];
    });
}

/** Wer im Gebot um denselben Spieler den Kuerzeren gezogen hat, ist dem Kaeufer gram. */
function weggeschnappt(gameState: GameState, saison: string, ligaKlubs: ReadonlySet<string>): Vorfall[] {
  const angebote = (gameState.seasonState.angebote ?? []).filter((a) => a.seasonId === saison && ligaKlubs.has(a.kaeuferTeamId));
  const vorfaelle: Vorfall[] = [];
  for (const kauf of angebote) {
    if (kauf.status !== "ausgefuehrt") continue;
    for (const verlierer of angebote) {
      if (verlierer.playerId !== kauf.playerId || verlierer.kaeuferTeamId === kauf.kaeuferTeamId || verlierer.status === "zurueckgenommen") continue;
      const [a, b] = [kauf.kaeuferTeamId, verlierer.kaeuferTeamId];
      vorfaelle.push({ id: `weg:${kauf.id}:${b}`, a, b, grund: { art: "weggeschnappt", seasonId: saison, vonTeamId: a, gegenTeamId: b, playerId: kauf.playerId } });
    }
  }
  return vorfaelle;
}

function wortbrueche(gameState: GameState, saison: string, ligaKlubs: ReadonlySet<string>): Vorfall[] {
  const saisonNr = Number(/(\d+)$/.exec(saison)?.[1] ?? 1) || 1;
  return (gameState.seasonState.klubHandel?.wortbruch ?? [])
    .filter((w) => w.seasonNr === saisonNr && ligaKlubs.has(w.teamId) && ligaKlubs.has(w.beiTeamId))
    .map((w) => ({
      id: `bruch:${w.teamId}>${w.beiTeamId}:${w.seasonNr}:${w.satz}`,
      a: w.teamId,
      b: w.beiTeamId,
      grund: { art: "wortbruch" as const, seasonId: saison, vonTeamId: w.teamId, gegenTeamId: w.beiTeamId },
    }));
}

function pokalNachDuell(pokal: DerbyPokal, a: string, b: string, punkte: Tageswertung, saison: string, matchdayId: string): DerbyPokal {
  const pa = punkte.get(a)!.punkte;
  const pb = punkte.get(b)!.punkte;
  const sieger = pa > pb ? a : pb > pa ? b : null;
  const stand: [number, number] = [Math.max(pa, pb), Math.min(pa, pb)];
  return {
    ...pokal,
    halterTeamId: sieger ?? pokal.halterTeamId,
    seasonId: saison,
    matchdayId,
    ereignis: sieger == null ? "remis" : sieger === pokal.halterTeamId ? "verteidigt" : "gewonnen",
    punkte: stand,
  };
}

export function derbyLageNachSpieltag(gameState: GameState, matchdayId: string): GameState {
  const saison = aktuelleSaisonId(gameState);
  const vorher = gameState.seasonState.derbyLage;
  const gebucht = new Set(vorher && vorher.seasonId === saison ? vorher.gebucht : []);
  const paare: Record<string, DerbyPaarLage> = {};
  // 1. Abkuehlen.
  for (const [paar, lage] of Object.entries(vorher?.paare ?? {})) {
    const z = Math.round(lage.z * L.abkuehlen * 1000) / 1000;
    paare[paar] = { ...lage, z: z < VERRAUCHT ? 0 : z };
  }

  const punkte = tagesPunkte(gameState, matchdayId, saison);
  // 2. Die Pokale wechseln im heutigen direkten Duell den Platz.
  for (const f of gameState.seasonState.schedule ?? []) {
    if (f.matchdayId !== matchdayId || !punkte.has(f.homeTeamId) || !punkte.has(f.awayTeamId)) continue;
    const paar = derbyPaar(f.homeTeamId, f.awayTeamId);
    const lage = paare[paar];
    if (lage?.pokal) paare[paar] = { ...lage, pokal: pokalNachDuell(lage.pokal, f.homeTeamId, f.awayTeamId, punkte, saison, matchdayId) };
  }

  // 3. Neuer Zuendstoff.
  const ligaKlubs = new Set(gameState.teams.map((t) => t.teamId));
  const vorfaelle = [...engeSpiele(gameState, matchdayId, saison, punkte), ...weggeschnappt(gameState, saison, ligaKlubs), ...wortbrueche(gameState, saison, ligaKlubs)];
  const angeheizt = new Set<string>();
  for (const v of vorfaelle) {
    if (v.id) {
      if (gebucht.has(v.id)) continue;
      gebucht.add(v.id);
    }
    if (!ligaKlubs.has(v.a) || !ligaKlubs.has(v.b) || v.a === v.b) continue;
    // Klubs, die sich moegen, bleiben Freunde.
    if (sindDerbyFreunde(gameState, v.a, v.b)) continue;
    const paar = derbyPaar(v.a, v.b);
    const lage = paare[paar] ?? { z: 0 };
    const betrag = L.zuendstoff[v.grund.art] * (sindNachbarn(v.a, v.b) ? L.nachbarFaktor : 1);
    paare[paar] = { ...lage, z: zuendstoffDazu(lage.z, betrag), grund: v.grund };
    angeheizt.add(paar);
  }

  for (const [paar, lage] of Object.entries(paare)) {
    if (!lage.z && !lage.pokal) delete paare[paar];
  }
  const stand: GameState = { ...gameState, seasonState: { ...gameState.seasonState, derbyLage: { seasonId: saison, gebucht: [...gebucht], paare } } };

  // 4. Wer durch einen Vorfall zum Derby geworden ist, bekommt seinen Pokal.
  let neu: typeof paare | null = null;
  const vergeben = new Set(Object.values(paare).flatMap((l) => (l.pokal ? [l.pokal.name] : [])));
  for (const paar of angeheizt) {
    const lage = paare[paar];
    const [a, b] = paar.split("|") as [string, string];
    if (!lage?.grund || lage.pokal || derbyIntensitaetZwischen(stand, a, b) < DERBY_AB_INTENSITAET) continue;
    // Kam der Funke aus einem gewonnenen engen Spiel, steht er gleich beim Sieger.
    const sieger = lage.grund.art === "eng" && lage.grund.punkte && lage.grund.punkte[0] > lage.grund.punkte[1] ? lage.grund.vonTeamId : null;
    neu ??= { ...paare };
    const name = pokalName(stand, a, b, vergeben);
    vergeben.add(name);
    neu[paar] = { ...lage, pokal: { name, halterTeamId: sieger, seasonId: saison, matchdayId, ereignis: "neu" } };
  }
  if (!neu) return stand;
  return { ...stand, seasonState: { ...stand.seasonState, derbyLage: { ...stand.seasonState.derbyLage!, paare: neu } } };
}
