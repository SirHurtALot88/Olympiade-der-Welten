/**
 * DER VERLETZUNGSSTAND DER WIEDERGABE KOMMT VOM SERVER (23.12., Fund "Goal-Line: Endschirm 0:5, gebucht 2:2").
 *
 * Der Verletzungswurf eines Spieltags haengt an der Belastung jedes Spielers, und die rechnet mit seinem Attribut-Bogen
 * (Resistenz des Platzes, Belastungsregel v2). Die Bögen fremder Teams fehlen in der Browser-Fassung des Spielstands mit
 * Absicht (`foundation-initial-compact-state.ts`). Wuerfelte der Browser selbst, kam fuer Gegner eine andere Belastung
 * heraus: ein gewertet Verletzter lief in der Wiedergabe mit voller Staerke, und das gezeigte Spiel war ein anderes als
 * das gebuchte.
 *
 * Deshalb rechnet der Server auf dem vollen Spielstand, mit derselben Funktion wie Vorlauf, Eingabe-Hash und Buchung
 * (`ermittleArenaVerletzungsstand`), und schickt nur das Ergebnis: welche Spieler der gezeigten Teams an diesem Spieltag
 * angeschlagen oder gesperrt sind (mit Regel `verletzungsMoment` auch der Plan: ab wann, wie stark, welcher Name). Kein Attribut, keine Belastung, kein Risiko und kein Wurf verlaesst den Server.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import type { ArenaVerletzungsPlan } from "@/lib/verletzung/verletzungs-moment";
import { ermittleArenaVerletzungsstand, type ArenaVerletzungsstand } from "@/lib/fatigue/fatigue-injury-service";

/** Je Spieltag die Schluessel `teamId::playerId`, nur fuer die angefragten Teams. */
export type ArenaVerletzungsstandAntwort = Record<string, { heuteVerletzt: string[]; gesperrt: string[]; momente?: Array<[string, ArenaVerletzungsPlan]> }>;

export function baueArenaVerletzungsstandAntwort(input: {
  gameState: GameState;
  saveId: string;
  matchdayIds: readonly string[];
  teamIds: readonly string[];
}): ArenaVerletzungsstandAntwort {
  const { gameState, saveId } = input;
  const teams = new Set(input.teamIds);
  const nurAngefragte = (schluessel: ReadonlySet<string>) => [...schluessel].filter((key) => teams.has(key.split("::")[0]!)).sort();
  const antwort: ArenaVerletzungsstandAntwort = {};
  for (const matchdayId of new Set(input.matchdayIds)) {
    const stand = ermittleArenaVerletzungsstand({ gameState, saveId, seasonId: gameState.season.id, matchdayId });
    const momente = [...(stand.momente ?? [])].filter(([key]) => teams.has(key.split("::")[0]!)).sort(([a], [b]) => a.localeCompare(b));
    antwort[matchdayId] = {
      heuteVerletzt: nurAngefragte(stand.heuteVerletzt),
      gesperrt: nurAngefragte(stand.gesperrt),
      ...(momente.length > 0 ? { momente } : {}),
    };
  }
  return antwort;
}

export function leseArenaVerletzungsstand(antwort: ArenaVerletzungsstandAntwort, matchdayId: string): ArenaVerletzungsstand | null {
  const eintrag = antwort[matchdayId];
  if (!eintrag) return null;
  return {
    heuteVerletzt: new Set(eintrag.heuteVerletzt) as ArenaVerletzungsstand["heuteVerletzt"],
    gesperrt: new Set(eintrag.gesperrt) as ArenaVerletzungsstand["gesperrt"],
    ...(eintrag.momente ? { momente: new Map(eintrag.momente) as ArenaVerletzungsstand["momente"] } : {}),
  };
}
