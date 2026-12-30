/**
 * DIE RECHTE SPALTE „WIE VERKAUFST DU?“ (27.12., Paket KM4): fertige Zahlen für einen eigenen Spieler. NUR SERVER (liest den Klub-Plan).
 * Zurück kommen die eigenen Beträge, die Bieter samt ihrem Ausstiegsbetrag und Zählungen, nie Höchstpreise oder Kassen.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { interessePreisFuer } from "@/lib/market/interesse";
import { mindestVorschlag, vermittlerBieterRegel, vermittlerVersuche } from "@/lib/market/vermittler-bieter";
import { VERMITTLER_GEBUEHR, vermittlerGebuehrAuf } from "@/lib/market/verkaufs-chance";
import { vermittlerAngebotFuer, vermittlerVerkaufswert } from "@/lib/market/spielervermittler";
import { vermittlerAngebotStand } from "@/lib/market/vermittler-stand";
import { verkauftNurNachZusage, vermittlerKaeuferGrund } from "@/lib/market/vermittler-angebot";
import { verkaufsChancen } from "@/lib/schatten/auslands-angebote";

export type BieterZeile = { teamId: string; name: string; ausland: boolean; preis: number; gewinnt: boolean };

export type VermittlerErgebnisAnsicht =
  | { art: "bieter"; bieter: BieterZeile[]; gebuehr: number; netto: number }
  | { art: "keiner"; mindestPreis: number; gefragt: number; ohneBedarf: number; ohneGeld: number; zuTeuer: number; kaderVoll: number; klubNein: number; spielerNein: number; sonstNein: number };

export type VermittlerBieterAnsicht = {
  playerId: string;
  verkaufswert: number;
  mindestVorschlag: number;
  chanceBasis: number;
  ernste: number;
  gebuehrAnteil: number;
  /** Aufträge für ihn in diesem Fenster („es spricht sich herum“). */
  versuche: number;
  /** `null` = noch nicht losgeschickt. */
  ergebnis: VermittlerErgebnisAnsicht | null;
};

/** `null`, wo die Regel nicht gilt: dann zeigt die Oberfläche den bisherigen Weg. */
export function vermittlerBieterAnsicht(gameState: GameState, teamId: string, activePlayerId: string): VermittlerBieterAnsicht | null {
  if (!vermittlerBieterRegel(gameState) || !verkauftNurNachZusage(gameState)) return null;
  const platz = gameState.rosters.find((r) => r.id === activePlayerId && r.teamId === teamId);
  const angebot = platz ? vermittlerAngebotFuer(gameState, activePlayerId) : null;
  if (!platz || !angebot) return null;
  const auftrag = (gameState.seasonState.verkaufVormerkungen ?? []).find((v) => v.teamId === teamId && v.activePlayerId === activePlayerId && v.vermittler);
  // Ein Auftrag von vorher (ohne Mindestpreis) laeuft unveraendert weiter und behaelt seine Anzeige.
  if (auftrag && !auftrag.vermittler?.mindestPreis) return null;
  const verkaufswert = vermittlerVerkaufswert(angebot);
  return {
    playerId: platz.playerId,
    verkaufswert,
    mindestVorschlag: mindestVorschlag(verkaufswert),
    chanceBasis: verkaufsChancen(gameState, [platz.playerId]).get(platz.playerId)?.vermittler ?? 0.5,
    ernste: interessePreisFuer(gameState, { playerId: platz.playerId, besitzerTeamId: teamId }).zahlen.ernste,
    gebuehrAnteil: VERMITTLER_GEBUEHR,
    versuche: vermittlerVersuche(gameState, platz.playerId),
    ergebnis: auftrag ? ergebnisFuer(gameState, teamId, platz.playerId, auftrag.vermittler!) : null,
  };
}

/** Die Klubs, die beim Vermittler gerade für ihn bieten (leer ohne Auftrag oder ohne Angebot). */
export function vermittlerBieterZeilen(gameState: GameState, teamId: string, playerId: string): BieterZeile[] {
  if (!vermittlerBieterRegel(gameState)) return [];
  const auftrag = (gameState.seasonState.verkaufVormerkungen ?? []).find((v) => v.teamId === teamId && v.playerId === playerId && v.vermittler?.mindestPreis);
  if (!auftrag) return [];
  const ergebnis = ergebnisFuer(gameState, teamId, playerId, auftrag.vermittler!);
  return ergebnis.art === "bieter" ? ergebnis.bieter : [];
}

type Auftrag = NonNullable<NonNullable<GameState["seasonState"]["verkaufVormerkungen"]>[number]["vermittler"]>;

function ergebnisFuer(gameState: GameState, teamId: string, playerId: string, auftrag: Auftrag): VermittlerErgebnisAnsicht {
  const da = vermittlerAngebotStand(gameState, teamId, playerId);
  const angebote = auftrag.angebote ?? [];
  if (!da) {
    const u = auftrag.umfrage;
    return { art: "keiner", mindestPreis: auftrag.mindestPreis ?? 0, gefragt: u?.gefragt ?? 0, ohneBedarf: u?.ohneBedarf ?? 0, ohneGeld: (u?.ohneGeld ?? 0) + (u?.keinGeldFrei ?? 0), zuTeuer: u?.zuTeuer ?? 0, kaderVoll: u?.kaderVoll ?? 0, klubNein: u?.klubNein ?? 0, spielerNein: u?.spielerNein ?? 0, sonstNein: u?.sonstNein ?? 0 };
  }
  // Gezeigt = gebucht: der Sieger ist der Klub mit dem Angebot im Postfach, dahinter nur, wer weniger zahlt.
  const name = (id: string, ausland?: string) => ausland ?? gameState.teams.find((t) => t.teamId === id)?.name ?? id;
  const sieger: BieterZeile = { teamId: da.klubId, name: da.klubName, ausland: da.ausland, preis: da.betrag, gewinnt: true };
  const andere = angebote
    .filter((a) => a.teamId !== da.klubId && a.preis <= da.betrag)
    // Wer inzwischen keinen Platz mehr hat, wird nicht mehr als Bieter genannt.
    .filter((a) => da.status !== "offen" || a.ausland || !vermittlerKaeuferGrund(gameState, teamId, a.teamId, playerId, a.preis, a.zb))
    .map((a) => ({ teamId: a.teamId, name: a.ausland ? `${name(a.teamId, a.ausland)} (Ausland)` : name(a.teamId), ausland: Boolean(a.ausland), preis: a.preis, gewinnt: false }));
  const gebuehr = vermittlerGebuehrAuf(da.betrag);
  return { art: "bieter", bieter: [sieger, ...andere], gebuehr, netto: Math.round((da.betrag - gebuehr) * 100) / 100 };
}
