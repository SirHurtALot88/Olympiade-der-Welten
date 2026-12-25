import type { GameState } from "@/lib/data/olyDataTypes";
import { bereichGrenzenRelativ, bereichLigaGrenzen, bereichSkalaFuer } from "@/lib/foundation/bereich-relativ";
import { ligaStufenGrenzen7FuerMarkt } from "@/lib/foundation/stufen-farbe";
import { scoutLigaSpieler } from "@/lib/scouting/scout-auftraege-ansicht";

/**
 * Sieben-Stufen-Grenzen der Scouting-Seiten (Farbkonzept, Chris 18.12.: Vergleichsgruppe = Spieler in den Kadern der EIGENEN Liga).
 * Schluessel „pow“ bis „soc“ und `d:<disziplin>`. Einmal je Spielerliste und Team gerechnet (die Seiten rendern oft).
 */
type Grenzen = Readonly<Record<string, readonly number[]>>;
const ABLAGE = new WeakMap<object, { kader: unknown; je: Map<string, Grenzen> }>();

export function scoutStufenGrenzen(gameState: GameState, teamId: string | null | undefined): Grenzen {
  if (!teamId) return {};
  let eintrag = ABLAGE.get(gameState.players);
  if (!eintrag || eintrag.kader !== gameState.rosters) ABLAGE.set(gameState.players, (eintrag = { kader: gameState.rosters, je: new Map() }));
  const alt = eintrag.je.get(teamId);
  if (alt) return alt;
  // POW bis SOC stehen relativ da (wie im Spielerprofil); ihre Farbe vergleicht mit den besten sechs je Kader der eigenen Liga.
  const neu = {
    ...bereichGrenzenRelativ(bereichSkalaFuer(gameState), ligaStufenGrenzen7FuerMarkt(scoutLigaSpieler(gameState, teamId), gameState.disciplines.map((d) => d.id))),
    ...bereichLigaGrenzen(gameState, teamId),
  } as Grenzen;
  eintrag.je.set(teamId, neu);
  return neu;
}
