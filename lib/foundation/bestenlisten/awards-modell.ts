/**
 * BESTENLISTE, AWARDS: je Saison die Vergabe (Spieler-Awards, All-Star, Disziplin-Medaillen und Preisgeld).
 *
 * KEINE NEUE WERTUNG (gezeigt = gebucht): abgeschlossene Saisons aus dem Schnappschuss (`awardsVergabe`, `medaillenVergabe`), die laufende
 * aus der gebuchten Vergabe des Spielstands oder, davor, als Zwischenstand mit GENAU den Funktionen, die am Saisonende buchen
 * (`berechneAwards`, `berechneVergabe`). Eine Saison ohne Vergabe ist `null` („nicht vergeben“), nie leer als 0.
 */
import { awardsAktiv } from "@/lib/awards/awards-regel";
import { berechneAwards } from "@/lib/awards/awards-vergabe";
import type { AwardsZeile } from "@/lib/awards/awards-typen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { baueSaisonModell, berechneVergabe } from "@/lib/medaillen/medaillen-modell";
import { medaillenAktiv } from "@/lib/medaillen/medaillen-regel";
import type { FarbMeisterZeile, MedaillenZeile } from "@/lib/medaillen/medaillen-typen";
import type { BlSaisonKopf, BlSaisons } from "@/lib/foundation/bestenlisten/saisons";
import type { BlSpielerModell } from "@/lib/foundation/bestenlisten/spieler-modell";

export type BlMedaillen = {
  medaillen: MedaillenZeile[];
  farbMeister: FarbMeisterZeile[];
  geldJeTeam: Record<string, { medaillen: number; farbe: number }>;
};

export type BlAwardSaison = {
  nr: number;
  seasonId: string;
  laufend: boolean;
  /** `null` = in dieser Saison nicht vergeben (Regel aus oder vor der Awards-Regel). */
  spieler: AwardsZeile[] | null;
  medaillen: BlMedaillen | null;
  /** Ist der Stand schon gebucht (sonst: wäre heute Schluss)? */
  medaillenGebucht: boolean;
  /** Spieltage mit Wertung je Disziplin (nur laufende Saison; 2 = fertig). */
  gespieltJeDisziplin: Record<string, number> | null;
};

/** Die Saisons für die Auswahl: alle mit Ergebnis, die laufende immer (auch vor dem ersten Spieltag). */
export function awardSaisonKoepfe(gameState: GameState, saisons: BlSaisons): BlSaisonKopf[] {
  const liste = [...saisons.liste];
  if (!liste.some((s) => s.nr === saisons.aktuelleNr)) liste.push({ nr: saisons.aktuelleNr, seasonId: gameState.season.id, laufend: true, schnappschuss: null });
  return liste.sort((a, b) => a.nr - b.nr);
}

export function baueAbgeschlosseneAwardSaison(kopf: BlSaisonKopf): BlAwardSaison {
  const s = kopf.schnappschuss;
  const v = s?.medaillenVergabe ?? null;
  return {
    nr: kopf.nr,
    seasonId: kopf.seasonId,
    laufend: false,
    spieler: s?.awardsVergabe?.spieler ?? null,
    medaillen: v ? { medaillen: v.medaillen, farbMeister: v.farbMeister, geldJeTeam: v.geldJeTeam } : null,
    medaillenGebucht: Boolean(v),
    gespieltJeDisziplin: null,
  };
}

export function baueLaufendeAwardSaison(gameState: GameState, nr: number): BlAwardSaison {
  const seasonId = gameState.season.id;
  const seasonKey = gameState.seasonState.seasonId ?? seasonId;
  const gebuchteAwards = gameState.seasonState.awardsVergabe?.seasonId === seasonKey ? gameState.seasonState.awardsVergabe : null;
  const gebuchteMedaillen = gameState.seasonState.medaillenVergabe?.seasonId === seasonKey ? gameState.seasonState.medaillenVergabe : null;
  const awardsAn = Boolean(gebuchteAwards) || awardsAktiv(gameState);
  const medaillenAn = Boolean(gebuchteMedaillen) || medaillenAktiv(gameState);
  // Das Modell der ganzen Saison nur bauen, wenn noch etwas zu rechnen ist (dasselbe wie bei der Buchung).
  const modell = (awardsAn && !gebuchteAwards) || (medaillenAn && !gebuchteMedaillen) ? baueSaisonModell(gameState) : null;

  const spieler = gebuchteAwards?.spieler ?? (awardsAn && modell ? berechneAwards({ gameState, modell }).spieler : null);
  const roh = gebuchteMedaillen ?? (medaillenAn && modell ? berechneVergabe(gameState, modell) : null);

  let gespielt: Record<string, number> | null = null;
  if (modell) {
    const tage = new Map<string, Set<number>>();
    for (const e of modell.einsaetze) (tage.get(e.disziplinId) ?? tage.set(e.disziplinId, new Set()).get(e.disziplinId)!).add(e.spieltag);
    gespielt = Object.fromEntries([...tage].map(([id, t]) => [id, t.size]));
  }
  return {
    nr,
    seasonId,
    laufend: true,
    spieler,
    medaillen: roh ? { medaillen: roh.medaillen, farbMeister: roh.farbMeister, geldJeTeam: roh.geldJeTeam } : null,
    medaillenGebucht: Boolean(gebuchteMedaillen),
    gespieltJeDisziplin: gespielt,
  };
}

/** Awards, deren Wert die PP der ganzen Saison sind. */
const SAISON_PP_AWARDS = new Set(["mvp", "rookie", "neuzugang"]);

/**
 * MVP, Rookie und Neuzugang zeigen die Saison-PP aus derselben Quelle wie die Spieler-Liste und die Rekorde, damit
 * derselbe Spieler nirgends mit zwei Zahlen steht. Sieger und Reihenfolge bleiben wie vergeben.
 */
export function mitSaisonPp(saison: BlAwardSaison, modell: BlSpielerModell): BlAwardSaison {
  if (!saison.spieler) return saison;
  const pp = new Map<string, number>();
  for (const s of modell.spieler) for (const x of s.saisons) if (x.nr === saison.nr) pp.set(s.playerId, x.pp);
  return { ...saison, spieler: saison.spieler.map((z) => (SAISON_PP_AWARDS.has(z.awardId) && pp.has(z.playerId) ? { ...z, wert: pp.get(z.playerId)! } : z)) };
}
