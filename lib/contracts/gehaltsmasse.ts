/**
 * KI VERLAENGERT MIT MASS (28.12., Stempel `kiVertragsMass`, Doku `docs/regeln/vertrags-mitte.md`).
 *
 * Beim Verlaengern zaehlt fuer einen KI-Klub die ganze Gehaltssumme der naechsten Saison gegen seine festen Einnahmen, nicht nur der eine
 * Spieler. Keine harte Kappe: Ruecklagen duerfen voruebergehend drueber tragen, Wichtige bekommen etwas mehr Raum, und ein kleiner Kader
 * verlaengert immer. Zahlen sind Vorschlaege.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { abgabeMerker } from "@/lib/contracts/vertrags-mitte-merker";
import { festeEinnahmenFuer } from "@/lib/finance/gehalt-nach-einnahmen";
import { kasseVorSpieltagsbuchungen } from "@/lib/finance/finanzen-je-spieltag";
import { kiVertragsMassFuer } from "@/lib/resolve/ki-vertrags-mass";

export const GEHALTSMASSE = {
  /** Grenze als Vielfaches der festen Einnahmen. */
  quote: 1.0,
  /** Zusaetzlicher Raum fuer die wichtigsten Spieler. */
  wichtigZuschlag: 0.1,
  /** Kasse ueber diesem Anteil der festen Einnahmen ist Ruecklage ... */
  ruecklageSockel: 0.5,
  /** ... und traegt so viel davon als Ueberhang. */
  ruecklageAnteil: 0.5,
  /** So viele Spieler hat ein Klub mindestens: bis dahin wird immer verlaengert; fehlende Plaetze kosten Anteil x Durchschnittsgehalt. */
  kaderMin: 12,
  fuellAnteil: 0.5,
} as const;

/** Geht die Gehaltssumme der naechsten Saison mit diesem neuen Gehalt ueber das, was sich der Klub leisten kann? Rein. */
export function sprengtEinnahmen(
  gameState: GameState,
  input: { teamId: string; playerId: string; neuesGehalt: number; wichtig: boolean },
): boolean {
  if (kiVertragsMassFuer(gameState) !== "neu") return false;
  const kader = gameState.rosters.filter((r) => r.teamId === input.teamId);
  const vertrag = kader.find((r) => r.playerId === input.playerId);
  if (!vertrag || kader.length <= GEHALTSMASSE.kaderMin || !(input.neuesGehalt > (vertrag.salary ?? 0) + 0.005)) return false;
  const fest = festeEinnahmenFuer(gameState, input.teamId);
  if (!(fest > 0)) return false;
  // Die Summe, die der Kader naechste Saison traegt: neue Gehaelter, wo schon verlaengert; wen der Klub schon abgibt, zaehlt nicht. Ein noch
  // offener Vertrag zaehlt mit dem heutigen Gehalt, weil sein Platz wieder besetzt werden muss.
  const abgabe = new Set(abgabeMerker(gameState).filter((m) => m.teamId === input.teamId).map((m) => m.playerId));
  const bleibt = kader.filter((r) => r.playerId !== input.playerId && !abgabe.has(r.playerId));
  const gebunden = bleibt.reduce(
    (summe, r) => summe + (r.inSaisonVerlaengerung?.seasonId === gameState.season.id ? r.inSaisonVerlaengerung.neuesGehalt : (r.salary ?? 0)),
    0,
  );
  const schnitt = kader.reduce((summe, r) => summe + (r.salary ?? 0), 0) / kader.length;
  const fehlt = Math.max(0, GEHALTSMASSE.kaderMin - bleibt.length - 1);
  const kasse = kasseVorSpieltagsbuchungen(gameState, input.teamId, gameState.teams.find((t) => t.teamId === input.teamId)?.cash ?? 0);
  const ruecklage = Math.max(0, kasse - GEHALTSMASSE.ruecklageSockel * fest) * GEHALTSMASSE.ruecklageAnteil;
  const grenze = fest * (GEHALTSMASSE.quote + (input.wichtig ? GEHALTSMASSE.wichtigZuschlag : 0)) + ruecklage;
  return gebunden + input.neuesGehalt + fehlt * GEHALTSMASSE.fuellAnteil * schnitt > grenze + 0.005;
}
