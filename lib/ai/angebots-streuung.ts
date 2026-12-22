/**
 * ANGEBOTS_STREUUNG (Stempel `angebotsStreuung`, Doku `docs/regeln/angebots-streuung.md`): an jedem Spieltag AUSSERHALB eines Transferfensters schaut sich ein wechselnder Teil der
 * KI-Klubs um und bietet hoechstens einmal. Geantwortet und geeinigt wird sofort, gewechselt im naechsten Fenster (`fuehreAngeboteAus`). Ohne Regel, im Fenster oder ausserhalb der
 * Saison ein No-Op ohne Schreiben. Ein Fehler kippt nie den Spieltagsabschluss (der Aufrufer faengt ihn ab).
 */
import { aktualisiereKaeuferGebote, kaeuferGebotAktiv } from "@/lib/ai/kaeufer-gebot";
import { istKiTeam } from "@/lib/ai/ki-merkliste";
import type { GameState } from "@/lib/data/olyDataTypes";
import { angebotLebt, angeboteDerSaison } from "@/lib/market/angebot-lesen";
import { angebotVorgangAktiv, fuehreAngeboteAus, kiAntwortetFuer, kiKaeuferAktiv } from "@/lib/market/angebot-vorgang";
import { legeKiAngeboteImAbschluss } from "@/lib/market/ki-kaeufer-ablauf";
import { istMittelFensterOffen, mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";
import { istWechselFensterOffen } from "@/lib/market/transfer-wechsel-fenster";
import type { PersistenceService } from "@/lib/persistence/types";
import { angebotsStreuungAktivFuer } from "@/lib/resolve/angebots-streuung";
import { gebuchteSpieltage } from "@/lib/schatten/auslands-moral";

export const STREUUNG = {
  /** So viele KI-Klubs schauen sich an einem gewoehnlichen Spieltag um … */
  klubsJeSpieltag: 5,
  /** … und so viele in den letzten Spieltagen vor einem Fenster (Saisonmitte, Saisonende). */
  klubsVorFenster: 10,
  vorFensterSpieltage: 3,
} as const;

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Wie viele Klubs am Spieltag `nr` (gerade anstehender Spieltag, 1-basiert) bieten. */
export function streuMenge(nr: number, mitte: number | null, anzahlSpieltage: number): number {
  const vor = (fenster: number | null) => fenster != null && nr <= fenster && nr > fenster - STREUUNG.vorFensterSpieltage;
  return vor(mitte) || vor(anzahlSpieltage) ? STREUUNG.klubsVorFenster : STREUUNG.klubsJeSpieltag;
}

/** Die Klubs dieses Spieltags: ohne laufendes oder zugesagtes eigenes Angebot, in fester, je Spieltag anderer Reihenfolge (kein Wuerfel). */
export function streuKlubs(gameState: GameState, nr: number): string[] {
  const gebunden = new Set(
    angeboteDerSaison(gameState)
      .filter(angebotLebt)
      .map((a) => a.kaeuferTeamId),
  );
  return gameState.teams
    .map((t) => t.teamId)
    .filter((id) => istKiTeam(gameState, id) && kiAntwortetFuer(gameState, id) && !gebunden.has(id))
    .sort((a, b) => hash(`${gameState.season.id}:${nr}:${a}`) - hash(`${gameState.season.id}:${nr}:${b}`) || (a < b ? -1 : 1))
    .slice(0, streuMenge(nr, mittelSpieltagNummer(gameState), gameState.season.matchdayIds?.length ?? 0));
}

/** Eine Streu-Runde. Gibt die Zahl neuer Angebote zurueck. */
export function fuehreStreuRunde(input: { saveId: string; persistence: PersistenceService }): number {
  const save = input.persistence.getSaveById(input.saveId);
  if (!save) return 0;
  const gs = save.gameState;
  if (!angebotsStreuungAktivFuer(gs) || !angebotVorgangAktiv(gs, gs.matchdayState?.matchdayId ?? null) || !kiKaeuferAktiv(gs) || !kaeuferGebotAktiv(gs)) return 0;
  if ((gs.gamePhase ?? "season_active") !== "season_active" || istMittelFensterOffen(gs) || istWechselFensterOffen(gs)) return 0;
  const klubs = streuKlubs(gs, gebuchteSpieltage(gs) + 1);
  if (klubs.length === 0) return 0;
  const neu = aktualisiereKaeuferGebote(gs, input.saveId, false, klubs);
  // Je Klub nur sein dringendstes Gebot: die Menge kommt aus den vielen Spieltagen, nicht aus einem.
  const schon = new Set<string>();
  const gebote = (neu.seasonState.kiGebote?.gebote ?? []).filter((g) => !schon.has(g.teamId) && Boolean(schon.add(g.teamId)));
  if (neu === gs || gebote.length === 0) return 0;
  input.persistence.saveSingleplayerState(input.saveId, { ...neu, seasonState: { ...neu.seasonState, kiGebote: { ...neu.seasonState.kiGebote!, gebote } } }, { status: save.status });
  const angelegt = legeKiAngeboteImAbschluss(input);
  if (angelegt > 0) fuehreAngeboteAus({ ...input, abschluss: false });
  return angelegt;
}
