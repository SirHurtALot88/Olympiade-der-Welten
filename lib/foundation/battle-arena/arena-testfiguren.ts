import type { GameState } from "@/lib/data/olyDataTypes";
import { getFigurSpriteForPlayer } from "@/lib/data/figurenSprites";
import type { ArenaSpieler } from "@/lib/foundation/battle-arena/arena-kader-adapter";

/**
 * TESTARENA OHNE KAHLE FIGUREN (Chris, 16.12.): In der Battle-Arena-Testansicht (Reiter ohne Spieltag)
 * treten nur Spieler an, die eine echte PixelLab-Figur haben. Wer im gewaehlten Kader keine hat, wird
 * gegen einen Spieler mit Figur aus einem anderen Team getauscht. Reine Anzeige der Testansicht:
 * der echte Spieltag-Kader, die Buchung und die Wertung bleiben unberuehrt.
 */

export function spielerHatFigur(spielerId: string): boolean {
  return getFigurSpriteForPlayer(spielerId) != null;
}

/** Mittlere Eignung als grobes Staerkemass, um einen passenden Ersatz zu waehlen. */
function mittlereEignung(spieler: ArenaSpieler): number {
  const werte = Object.values(spieler.d);
  return werte.length ? werte.reduce((summe, wert) => summe + wert, 0) / werte.length : 0;
}

/**
 * Teams (ausser den gezeigten), die die meisten Spieler mit Figur im Kader haben: Quelle der Ersatzspieler.
 * Deterministisch (Anzahl absteigend, dann Team-ID).
 */
export function waehleFigurSpenderTeams(gameState: GameState, ausgenommen: readonly string[], maximal = 3): string[] {
  const zaehler = new Map<string, number>();
  for (const eintrag of gameState.rosters) {
    if (ausgenommen.includes(eintrag.teamId)) continue;
    if (!spielerHatFigur(eintrag.playerId)) continue;
    zaehler.set(eintrag.teamId, (zaehler.get(eintrag.teamId) ?? 0) + 1);
  }
  return [...zaehler.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, maximal)
    .map(([teamId]) => teamId);
}

/**
 * Tauscht jeden Spieler ohne Figur gegen den staerkenaehnlichsten noch freien Spender mit Figur.
 * `belegt` (Spieler-IDs und Namen) wird fortgeschrieben, damit derselbe Spender nie zweimal und nie
 * auf beiden Seiten antritt (der Motor kennt Spieler nur nach Namen). Fehlt ein Spender, bleibt der
 * Originalspieler. Die Reihenfolge der Eignung (`d.tdm` absteigend) wie im Kader-Adapter.
 */
export function tauscheSpielerOhneFigur(
  kader: readonly ArenaSpieler[],
  spender: readonly ArenaSpieler[],
  belegt: Set<string>,
): ArenaSpieler[] {
  for (const spieler of kader) {
    belegt.add(spieler.id);
    belegt.add(spieler.n);
  }
  const frei = spender.filter((s) => spielerHatFigur(s.id) && !belegt.has(s.id) && !belegt.has(s.n));
  let getauscht = false;
  const ergebnis = kader.map((spieler) => {
    if (spielerHatFigur(spieler.id)) return spieler;
    const ziel = mittlereEignung(spieler);
    let besterIndex = -1;
    let besterAbstand = Infinity;
    frei.forEach((kandidat, index) => {
      if (belegt.has(kandidat.id) || belegt.has(kandidat.n)) return;
      const abstand = Math.abs(mittlereEignung(kandidat) - ziel);
      if (abstand < besterAbstand) {
        besterAbstand = abstand;
        besterIndex = index;
      }
    });
    if (besterIndex < 0) return spieler;
    const ersatz = frei[besterIndex]!;
    belegt.add(ersatz.id);
    belegt.add(ersatz.n);
    getauscht = true;
    return ersatz;
  });
  if (!getauscht) return kader as ArenaSpieler[];
  return ergebnis.sort((a, b) => (b.d.tdm ?? 0) - (a.d.tdm ?? 0));
}
