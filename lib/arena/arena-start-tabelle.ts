/**
 * START-STADION UND START-FANBASIS JE TEAM AUS EINER DATEI (18.12., Teil A des Einnahmen-Konzepts, Chris 18.12. 22:09/22:10).
 *
 * Quelle: `data/source/team-arena-start.json` (Plaetze Steh/Sitz/Loge und Start-Fanbasis je Team, aus der Team-Tabelle des Konzepts
 * `docs/design/arena-start-18-12.md`). Die Datei ersetzt die Wuerfel-Formel (`startStadionFuer`, `fanbasisStart`) nur fuer neue Spiele
 * (Stempel `seasonState.arenaStart`, `lib/resolve/arena-start.ts`); die Formel bleibt als Rueckfall fuer jedes Team ohne Eintrag.
 *
 * Seit 24.12. steht je Team zusaetzlich `weit`: dieselben Zahlen weiter auseinander (Stempel `seasonState.arenaSpreizung`, nur neue Spiele,
 * `lib/resolve/arena-spreizung.ts`). Die Werte oben sind der Stand vom 18.12. und der Rueckweg.
 *
 * Reine Daten, keine Wertung: Stadion und Start-Fans beruehren Wertung und PP nicht (nur Tickets).
 */
import tabelleQuelle from "@/data/source/team-arena-start.json";
import type { ArenaPlaetze } from "@/lib/arena/arena-typen";

export type ArenaStartEintrag = {
  teamId: string;
  steh: number;
  sitz: number;
  loge: number;
  fanbasis: number;
  /** Geplante Liga laut Tabelle („Liga nachher“); nur fuer den Waechter, die Liga im Spiel haengt am Startbudget. */
  liga: 1 | 2;
  hinweis: string;
  /** Start-Werte der Spreizung vom 24.12. (Stempel `arenaSpreizung` = "neu"). */
  weit: { steh: number; sitz: number; loge: number; fanbasis: number };
};

export const ARENA_START_TABELLE: readonly ArenaStartEintrag[] = tabelleQuelle as ArenaStartEintrag[];

const NACH_TEAM = new Map<string, ArenaStartEintrag>(ARENA_START_TABELLE.map((e) => [e.teamId, e]));

/** Der Tabelleneintrag eines Teams; `null` ohne Eintrag (dann gilt die Formel). */
export function arenaStartEintragFuer(teamId: string): ArenaStartEintrag | null {
  return NACH_TEAM.get(teamId) ?? null;
}

/** Start-Plaetze und Start-Fanbasis aus der Tabelle; `null` ohne Eintrag. Gibt immer frische Objekte zurueck. */
export function arenaStartAusTabelle(teamId: string, spreizung: "alt" | "neu" = "alt"): { plaetze: ArenaPlaetze; fanbasis: number } | null {
  const eintrag = NACH_TEAM.get(teamId);
  if (!eintrag) return null;
  const e = spreizung === "neu" ? eintrag.weit : eintrag;
  return { plaetze: { steh: e.steh, sitz: e.sitz, loge: e.loge }, fanbasis: e.fanbasis };
}
