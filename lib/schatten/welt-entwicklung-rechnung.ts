/**
 * ENTWICKLUNG DER SPIELER OHNE KADER, Stempel `weltEntwicklung` = "neu" (21.12.2026, Doku `docs/regeln/schatten-welt.md`).
 *
 * Befund (Messlauf 3 Saisons, PR #2836): die Auslandsspieler (~1.800) veraenderten sich zu 0 %, vom freien Pool nur 18 bis 25 %. Die alte Rechnung
 * (`entwickleNichtGefuehrteSpieler`) liess die Engine fuer Spieler ohne Training und Leistung laufen (im Mittel nur Abbau) und rechnete den Schnitt
 * auf 0 zurueck: Alterskurve und Potenzial kamen nicht an, Junge wuchsen nicht, Alte bauten nicht ab.
 *
 * "neu": dieselbe Entwicklung wie bei unseren Spielern, soweit sie fuer Spieler ohne Kader Sinn hat (kein Training, keine PP-Leistung):
 *  - Entfaltung und Altersabbau der Saison aus `alterSaisonFuer` (Alterskurve, Verlaufstyp, Potenzial, Lebenslauf), verteilt wie bei uns
 *    (`verteileEntfaltung` nach Luft zur Obergrenze, `verteileAltersAbbau` nach Koerper-Gewicht), nie ueber die Potenzial-Decke je Attribut;
 *  - Stufe "neu7": dieselbe weiche Bremse auf den Zuwachs (`bremseWeichNeu7`), kein harter Deckel;
 *  - AUSLAND: Einsatzfaktor aus der Einsatzquote seiner Auslandsliga (Schnell-Wertung der Saison, Stempel `entfaltungEinsatz`), wie bei uns 60 % fest, 40 % Einsatz;
 *    ohne Wertung dieser Saison zaehlt das Liga-Mittel (Faktor 1);
 *  - FREIER POOL (ohne Klub): Entfaltung nur zu 2/3 (Talente ohne Klub schliessen etwa 3,6 statt 5,4 % ihrer Potenzial-Luecke je Saison); der Altersabbau gilt voll.
 * Kein Nachregeln des Schnitts: die Welt darf wachsen und schrumpfen wie die Alterskurve es ergibt. Wer keinen Lebenslauf hat, bleibt unveraendert.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { entfaltungEinsatzFuer } from "@/lib/resolve/entfaltung-einsatz";
import { entwicklungAlterStufeFuer } from "@/lib/resolve/entwicklung-regel";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";
import { resolvePlayerPotentialRecordForProgression } from "@/lib/scouting/player-potential-ceiling-service";
import { PROGRESSION_ATTRIBUTE_ORDER } from "@/lib/training/class-progression-config";
import { alterSaisonFuer } from "@/lib/training/entwicklung-alter-tag";
import { bremseWeichNeu7, einsatzFaktor, einsatzQuote, verteileAltersAbbau, verteileEntfaltung } from "@/lib/training/entwicklung-alter";

type Attribute = Partial<Record<string, number>>;

/** Anteil der Entfaltung im freien Pool (ohne Klub): 3,6 / 5,4 % der Potenzial-Luecke je Saison. */
export const POOL_ENTFALTUNG_ANTEIL = 3.6 / 5.4;

export type OhneKaderEntwicklung = {
  gameState: GameState;
  ids: string[];
  vorher: Map<string, Record<string, number>>;
  mittelRoh: number;
  mittelNach: number;
};

/**
 * Einsatzquote je Auslandsspieler der abgeschlossenen Saison aus der Schnell-Wertung der Auslandsligen (Einsaetze / gewertete Spieltage, mit dem Liga-Mittel als Vorwissen).
 * Leer, wenn die Welt keine Wertung dieser Saison hat (dann Faktor 1).
 */
export function auslandsEinsatzQuoten(gameState: Pick<GameState, "schattenWelt" | "season">): ReadonlyMap<string, number> {
  const w = gameState.schattenWelt?.wertung;
  const aus = new Map<string, number>();
  if (!w || w.saison !== parseSeasonNumber(gameState.season.id) || w.bisSpieltag < 1) return aus;
  for (const [id, , einsaetze] of w.spieler) aus.set(id, einsatzQuote(einsaetze, w.bisSpieltag));
  return aus;
}

function zahl(wert: unknown): number | null {
  return typeof wert === "number" && Number.isFinite(wert) ? wert : null;
}

export function entwickleOhneKaderNeu(gameState: GameState, ros: ReadonlySet<string>, ausland: ReadonlySet<string>): OhneKaderEntwicklung {
  const quoten = entfaltungEinsatzFuer(gameState) === "neu" ? auslandsEinsatzQuoten(gameState) : new Map<string, number>();
  const hatWertung = quoten.size > 0;
  const stufe = entwicklungAlterStufeFuer(gameState) ?? "neu6";
  const neueAttribute = new Map<string, Record<string, number>>();
  let summe = 0;
  for (const player of gameState.players) {
    if (ros.has(player.id)) continue;
    const stats = player.attributeSheetStats as unknown as Attribute | undefined | null;
    if (!stats) continue;
    const wert: Attribute = {};
    let vollstaendig = true;
    for (const a of PROGRESSION_ATTRIBUTE_ORDER) {
      const w = zahl(stats[a]);
      if (w == null) {
        vollstaendig = false;
        break;
      }
      wert[a] = w;
    }
    if (!vollstaendig) continue;
    const s = alterSaisonFuer(gameState, player);
    if (!s) continue;
    const imAusland = ausland.has(player.id);
    // Einsatz-Faktor: nur Ausland und nur mit Wertung dieser Saison (ein Auslandsspieler ohne Einsatz hat 0 Einsaetze und bekommt die Vorwissen-Quote).
    const faktor = imAusland ? (hatWertung ? einsatzFaktor(quoten.get(player.id) ?? einsatzQuote(0, 1)) : 1) : POOL_ENTFALTUNG_ANTEIL;
    let entfaltung = s.entfaltung * faktor;
    if (stufe === "neu7") entfaltung = bremseWeichNeu7(entfaltung, s.alter);
    const decke = resolvePlayerPotentialRecordForProgression({ gameState, player })?.hiddenAttributeCeiling ?? null;
    const deckel: Attribute = {};
    for (const a of PROGRESSION_ATTRIBUTE_ORDER) {
      const d = zahl((decke as Record<string, unknown> | null)?.[a]);
      deckel[a] = Math.max(d != null ? Math.min(99, d) : 99, wert[a]!);
    }
    const zuwachs = verteileEntfaltung(entfaltung, wert as never, deckel as never) as Attribute;
    const abbau = verteileAltersAbbau(s.abbau, wert as never) as Attribute;
    const neu: Record<string, number> = {};
    let delta = 0;
    for (const a of PROGRESSION_ATTRIBUTE_ORDER) {
      const n = Math.round(Math.max(1, Math.min(wert[a]! + (zuwachs[a] ?? 0) - (abbau[a] ?? 0), deckel[a]!)) * 100) / 100;
      neu[a] = n;
      delta += n - wert[a]!;
    }
    if (Math.abs(delta) < 0.005) continue;
    summe += delta;
    neueAttribute.set(player.id, neu);
  }
  const vorher = new Map<string, Record<string, number>>();
  const players = gameState.players.map((player: Player) => {
    const neu = neueAttribute.get(player.id);
    if (!neu) return player;
    vorher.set(player.id, { ...(player.disciplineRatings ?? {}) });
    return { ...player, attributeSheetStats: { ...player.attributeSheetStats, ...neu } } as Player;
  });
  return {
    gameState: { ...gameState, players },
    ids: [...neueAttribute.keys()],
    vorher,
    mittelRoh: 0,
    mittelNach: neueAttribute.size > 0 ? summe / neueAttribute.size : 0,
  };
}
