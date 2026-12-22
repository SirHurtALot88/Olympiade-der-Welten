/**
 * KI-KLUBS IM DIREKTHANDEL MIT DEM AUSLAND (22.12., Stempel `kiDirektAusland`, Doku `docs/regeln/ausland-direktkauf.md`, Abschnitt „KI-Klubs“).
 *
 * Kein zweiter Weg: unsere KI-Klubs bieten wie der Mensch ueber den Angebots-Vorgang (`angebot-vorgang.ts`) beim Auslandsklub. Hier steht nur, was
 * die KI dafuer zusaetzlich braucht: die Spieler der Auslandsklubs als moegliche Ziele, der Mindestkader beim Verkauf und die Warnung fuer den
 * Menschen. WEN ein Klub will, wie viel er bietet und wie oft, entscheidet die Kaeufer-Rechnung (`lib/ai/kaeufer-gebot.ts`).
 */
import { rosterMinFuer } from "@/lib/ai/organic-squad/types";
import type { GameState, Player, RosterEntry } from "@/lib/data/olyDataTypes";
import { auslandDirektkaufMoeglich, istAuslandKlubId, sichtFuerVerein } from "@/lib/market/ausland-direktkauf";
import { kaderMinPlusFuer } from "@/lib/resolve/kader-regel";
import { kiDirektAuslandAktivFuer } from "@/lib/resolve/ki-direkt-ausland";

/** Gilt die Regel UND gibt es den Kaufweg ins Ausland (Stempel `auslandDirektkauf`, Auslandswelt)? */
export function kiKauftImAusland(gameState: GameState): boolean {
  return kiDirektAuslandAktivFuer(gameState) && auslandDirektkaufMoeglich(gameState);
}

/** Alle Spieler unter Vertrag bei Auslandsklubs, in derselben Form wie unsere Kader (nur zum Rechnen, nie speichern). Ohne Regel leer. */
export function auslandsZiele(gameState: GameState, spielerJeId: ReadonlyMap<string, Player>): Array<{ spieler: Player; eintrag: RosterEntry }> {
  if (!kiKauftImAusland(gameState)) return [];
  const ziele: Array<{ spieler: Player; eintrag: RosterEntry }> = [];
  for (const klub of gameState.schattenWelt!.teams) {
    for (const eintrag of sichtFuerVerein(gameState, klub.id).rosters) {
      const spieler = eintrag.teamId === klub.id ? spielerJeId.get(eintrag.playerId) : undefined;
      if (spieler) ziele.push({ spieler, eintrag });
    }
  }
  return ziele;
}

/**
 * BREMSE GEGEN DAS AUSLAND (keine Deckelung): 160 Auslandsklubs haben ein Vielfaches unserer Spieler und wuerden den Handel unter unseren Teams
 * sonst fast ganz verdraengen (Probe 22.12.: 83 von 90 Zugaengen im Fenster aus dem Ausland). Ein KI-Klub geht seine Ziele deshalb abwechselnd durch:
 * auf zwei aus unserer Liga folgt eines aus dem Ausland. Sind die einen aufgebraucht, kommen die anderen ohne Grenze weiter.
 */
export const INLAND_JE_AUSLAND = 2;

export function mischeMitAusland<T extends { besitzerTeamId: string }>(ziele: readonly T[]): T[] {
  const ausland = ziele.filter((ziel) => istAuslandKlubId(ziel.besitzerTeamId));
  if (ausland.length === 0) return [...ziele];
  const inland = ziele.filter((ziel) => !istAuslandKlubId(ziel.besitzerTeamId));
  const gemischt: T[] = [];
  for (let i = 0, a = 0; i < inland.length || a < ausland.length; ) {
    for (let n = 0; n < INLAND_JE_AUSLAND && i < inland.length; n += 1) gemischt.push(inland[i++]!);
    if (a < ausland.length) gemischt.push(ausland[a++]!);
  }
  return gemischt;
}

/** So viele Auslandsspieler rechnet ein KI-Klub genau durch (nach grobem Nutzen zum Marktwert); alle zu rechnen kostet Minuten je Fenster. */
export const AUSLAND_VORAUSWAHL = 150;

/** Die Auslandsspieler, die sich fuer diesen Klub ueberhaupt lohnen koennen: die besten nach `nutzen`. Unsere Spieler bleiben alle dabei. */
export function auslandsVorauswahl<T extends { playerId: string }>(kandidaten: readonly T[], istAusland: (kandidat: T) => boolean, nutzen: (kandidat: T) => number): T[] {
  const fremde = kandidaten.filter(istAusland);
  if (fremde.length <= AUSLAND_VORAUSWAHL) return [...kandidaten];
  const beste = new Set(
    fremde
      .map((kandidat) => ({ kandidat, wert: nutzen(kandidat) }))
      .sort((a, b) => b.wert - a.wert || (a.kandidat.playerId < b.kandidat.playerId ? -1 : 1))
      .slice(0, AUSLAND_VORAUSWAHL)
      .map((zeile) => zeile.kandidat),
  );
  return kandidaten.filter((kandidat) => !istAusland(kandidat) || beste.has(kandidat));
}

/** So viele Spieler muss ein Klub nach einem Verkauf behalten (Chris 22.12.: „kein Team unter 11“); in neuen Spielen 11. */
export function mindestkaderBeimVerkauf(gameState: GameState): number {
  return rosterMinFuer(kaderMinPlusFuer(gameState));
}

/** Untergrenze fuer die Abgaben der Auslandsklubs (Handel untereinander, Rueckfederung); ohne Regel `undefined` (wie bisher). */
export function auslandsAbgabeMindestKader(gameState: GameState): number | undefined {
  return kiDirektAuslandAktivFuer(gameState) ? mindestkaderBeimVerkauf(gameState) : undefined;
}

/**
 * Warnung fuer den Menschen, der selbst verkauft: danach hat er weniger als den Mindestkader. Verkaufen bleibt erlaubt. `null`, wenn es nichts zu
 * warnen gibt oder die Regel nicht gilt.
 */
export function verkaufsWarnung(gameState: GameState, teamId: string): string | null {
  if (!kiDirektAuslandAktivFuer(gameState)) return null;
  const danach = gameState.rosters.filter((eintrag) => eintrag.teamId === teamId).length - 1;
  const minimum = mindestkaderBeimVerkauf(gameState);
  return danach < minimum ? `Danach hast du nur ${danach} Spieler, der Mindestkader ist ${minimum}.` : null;
}
