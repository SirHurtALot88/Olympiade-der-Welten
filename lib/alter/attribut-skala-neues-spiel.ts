/**
 * STRECKUNG BEIM ANLEGEN EINES NEUEN SPIELS (21.12., Stempel `attributSkala`, Doku `docs/regeln/attribut-skala.md`).
 *
 * `streckeNeuesSpiel` laeuft einmal, nachdem das Spiel den Stempel `gestreckt` bekommen hat und BEVOR die ersten Lebenslaeufe, Marktwerte und Entwicklungen gerechnet werden:
 *  1. misst die neun Knoten des Schnitts der zwoelf Attribute an allen Spielern der Welt (Kader, Ausland, Pool),
 *  2. streckt Attribute und Obergrenzen je Spieler (`streckeSpielerWerte`, rangtreu, Zacken geglaettet),
 *  3. rechnet die Eignung je Disziplin neu (Rang in der Liga, `rebuildLeagueDisciplineRatings`; nur die Zacken-Glaettung bewegt sie),
 *  4. misst dieselben Stellen am Gesamtwert (alt/neu), damit Potenzial (auf der alten Skala) und Gesamtwert (gestreckt) vergleichbar bleiben, und schreibt den Anker.
 * Ohne gueltige Knoten (zu wenige Spieler, Knoten nicht streng wachsend) bleibt alles, wie es ist, und es gibt keinen Anker (= alte Skala).
 *
 * Das Potenzial (`hiddenPotentialScore`, Sterne) bleibt auf der alten Skala: es haengt an der Eignung (Rang), nicht an den Attributen; wo es mit dem Gesamtwert verglichen wird,
 * rechnen die Leser ueber `gesamtwertAufAlteSkala` zurueck.
 */
import type { GameState, Player, PlayerPotentialRecord } from "@/lib/data/olyDataTypes";
import { anteilWert, ATTRIBUT_SKALA_ANTEILE, ATTRIBUT_SKALA_ZIELE, knotenGueltig, mittelAttribute, mittlereSteigung, messeKnoten, streckeSpielerWerte, type Attribute } from "@/lib/alter/attribut-streckung";
import { attributSkalaFuer, type AttributSkalaAnker } from "@/lib/resolve/attribut-skala";
import { rebuildLeagueDisciplineRatings } from "@/lib/player-formulas/discipline-rating-engine";
import { gesamtwertAusAttributen } from "@/lib/training/entwicklung-alter";
import { matrixStandFuer } from "@/lib/player-generator/matrix-stand";

function stats(player: Pick<Player, "attributeSheetStats">): Attribute | null {
  const s = player.attributeSheetStats as unknown as Attribute | undefined | null;
  return mittelAttribute(s) == null ? null : (s as Attribute);
}

/** Die Knoten des Gesamtwerts an denselben Stellen der Welt (aufsteigend sortiert, rein). */
function gesamtKnoten(werte: readonly number[]): number[] {
  const sortiert = [...werte].sort((a, b) => a - b);
  return ATTRIBUT_SKALA_ANTEILE.map((a) => anteilWert(sortiert, a));
}

/** Streckt ein NEUES Spiel (Stempel `gestreckt`), schreibt den Anker. Idempotent: mit Anker passiert nichts. Rein. */
export function streckeNeuesSpiel<T extends GameState>(gameState: T): T {
  if (attributSkalaFuer(gameState) !== "gestreckt") return gameState;
  if (gameState.seasonState?.attributSkalaAnker) return gameState;
  const mittel: number[] = [];
  const gesamtAlt: number[] = [];
  for (const p of gameState.players ?? []) {
    const s = stats(p);
    if (!s) continue;
    mittel.push(mittelAttribute(s) as number);
    gesamtAlt.push(gesamtwertAusAttributen(s));
  }
  const mittelAlt = messeKnoten(mittel);
  if (!mittelAlt) return gameState;
  const streckung = { mittelAlt, mittelNeu: [...ATTRIBUT_SKALA_ZIELE] };

  const potenzialVon = new Map((gameState.playerPotential ?? []).map((r) => [r.playerId, r] as const));
  const neuePotenziale = new Map<string, PlayerPotentialRecord>();
  const gesamtNeu: number[] = [];
  const spielerNeu = (gameState.players ?? []).map((p) => {
    const s = stats(p);
    if (!s) return p;
    const record = potenzialVon.get(p.id);
    const ergebnis = streckeSpielerWerte(s, record?.hiddenAttributeCeiling ?? null, streckung);
    if (!ergebnis) return p;
    gesamtNeu.push(gesamtwertAusAttributen(ergebnis.werte));
    if (record?.hiddenAttributeCeiling && ergebnis.decken) neuePotenziale.set(p.id, { ...record, hiddenAttributeCeiling: ergebnis.decken });
    return { ...p, attributeSheetStats: { ...p.attributeSheetStats, ...ergebnis.werte } } as Player;
  });

  const gesamtAltKnoten = gesamtKnoten(gesamtAlt);
  const gesamtNeuKnoten = gesamtKnoten(gesamtNeu);
  if (!knotenGueltig(gesamtAltKnoten) || !knotenGueltig(gesamtNeuKnoten)) return gameState;

  const anker: AttributSkalaAnker = {
    mittelAlt: streckung.mittelAlt,
    mittelNeu: streckung.mittelNeu,
    gesamtAlt: gesamtAltKnoten,
    gesamtNeu: gesamtNeuKnoten,
    faktor: Math.round(mittlereSteigung(streckung) * 1000) / 1000,
  };
  return {
    ...gameState,
    players: rebuildLeagueDisciplineRatings(spielerNeu, matrixStandFuer(gameState)),
    ...(neuePotenziale.size > 0 ? { playerPotential: (gameState.playerPotential ?? []).map((r) => neuePotenziale.get(r.playerId) ?? r) } : {}),
    seasonState: { ...gameState.seasonState, attributSkalaAnker: anker },
  } as T;
}
