/**
 * KONKURRENZ UM EINEN SPIELER (22.12., Chris: „es müsste klar sein, ob andere Teams auch auf ihn bieten“). Reine Anzeige für alle Spielstände: gezählt wird
 * nur, was im Spielstand steht (offene Vorverträge, offene Angebote, KI-Gebote der Saison, Kauf-Vormerkungen) — nichts wird erfunden. Klubnamen, soweit
 * der Spielstand sie nennt; fremde Beträge bleiben immer verdeckt, es gibt nur eine Tendenz. Browser-tauglich (keine schweren Abhängigkeiten).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { angebotLebt } from "@/lib/market/angebot-lesen";
import { vorvertragOffeneAngebote } from "@/lib/market/vorvertrag-lesen";
import type { Pronomen } from "@/lib/text/pronomen";

export type Konkurrenz = {
  /** Klubs, die man beim Namen kennt. */
  namen: string[];
  /** Weitere Interessenten ohne Namen. */
  weitere: number;
  /** Liegt ein anderes Angebot vor meinem? `null`, wenn ich (noch) keins habe oder es sich nicht vergleichen lässt. */
  andereVorn: boolean | null;
  /** Ein Satz dazu, ohne Zahlen. */
  tendenz: string | null;
};

const klubName = (gameState: GameState, teamId: string) => gameState.teams.find((t) => t.teamId === teamId)?.name ?? teamId;

function ergebnis(namen: string[], weitere: number, andereVorn: boolean | null, tendenz: string | null): Konkurrenz | null {
  return namen.length === 0 && weitere <= 0 ? null : { namen, weitere: Math.max(0, weitere), andereVorn, tendenz };
}

/** Vorvertrag: wer sonst hat dem Spieler ein Angebot gemacht (er vergleicht sie nach Wechselwille und Gehalt, `vorvertragPunkte`)? */
export function konkurrenzVorvertrag(gameState: GameState, teamId: string, playerId: string): Konkurrenz | null {
  const offen = vorvertragOffeneAngebote(gameState, playerId);
  const andere = offen.filter((v) => v.zielTeamId !== teamId);
  if (andere.length === 0) return null;
  const mein = offen.find((v) => v.zielTeamId === teamId) ?? null;
  const beste = andere.reduce((b, v) => (v.punkte > b.punkte ? v : b));
  // Gleichstand entscheidet wie beim Spieler das ältere Angebot (Reihenfolge der Liste).
  const vorn = mein ? beste.punkte > mein.punkte || (beste.punkte === mein.punkte && offen.indexOf(beste) < offen.indexOf(mein)) : null;
  const tendenz =
    vorn == null || !mein
      ? null
      : !vorn
        ? "Dein Angebot liegt im Moment vorn."
        : beste.gehalt > mein.gehalt
          ? "Ein anderes Angebot liegt höher."
          : "Ein anderes Angebot gefällt ihm besser, obwohl das Gehalt nicht höher ist.";
  return ergebnis(andere.map((v) => v.ausland?.name ?? klubName(gameState, v.zielTeamId)), 0, vorn, tendenz);
}

/** Klubwechsel gegen Ablöse: offene Angebote anderer Teams (mit Namen) und die KI-Gebote der Saison (ohne Namen). */
export function konkurrenzAngebot(gameState: GameState, teamId: string, playerId: string, verkaeuferTeamId: string): Konkurrenz | null {
  const saison = gameState.season.id;
  const offene = (gameState.seasonState.angebote ?? []).filter(
    (a) => a.seasonId === saison && angebotLebt(a) && a.playerId === playerId && a.verkaeuferTeamId === verkaeuferTeamId,
  );
  const fremde = offene.filter((a) => a.kaeuferTeamId !== teamId);
  const namen = [...new Set(fremde.map((a) => klubName(gameState, a.kaeuferTeamId)))];
  const gebote = gameState.seasonState.kiGebote;
  const gebot = gebote && gebote.seasonId === saison ? (gebote.gebote.find((g) => g.playerId === playerId && g.besitzerTeamId === verkaeuferTeamId) ?? null) : null;
  // `mitbieter` zählt die Unterlegenen neben dem Sieger; Deckel 4 wie `INTERESSEN.mitbieterMax`. Schon namentlich genannte KI-Klubs nicht doppelt zählen.
  const ki = gebot ? Math.min(4, gebot.teamId === teamId ? gebot.mitbieter : 1 + gebot.mitbieter) : 0;
  const weitere = Math.max(0, ki - new Set(fremde.filter((a) => a.anbieterart === "ki").map((a) => a.kaeuferTeamId)).size);
  const mein = offene.find((a) => a.kaeuferTeamId === teamId) ?? null;
  const hoechstes = Math.max(0, ...fremde.map((a) => a.betrag), gebot && gebot.teamId !== teamId ? gebot.betrag : 0);
  const vorn = mein && hoechstes > 0 ? hoechstes > mein.betrag : null;
  return ergebnis(namen, weitere, vorn, vorn == null ? null : vorn ? "Ein anderes Angebot liegt höher." : "Dein Angebot liegt im Moment vorn.");
}

/** Vertragslose: andere Teams, die ihn für das nächste Fenster vorgemerkt haben. */
export function konkurrenzVormerkung(gameState: GameState, teamId: string, playerId: string): Konkurrenz | null {
  const teams = new Set(
    (gameState.seasonState.kaufVormerkungen ?? []).filter((v) => v.seasonId === gameState.season.id && v.playerId === playerId && v.teamId !== teamId).map((v) => v.teamId),
  );
  return ergebnis([], teams.size, null, null);
}

function aufzaehlung(namen: string[]): string {
  return namen.length <= 1 ? (namen[0] ?? "") : `${namen.slice(0, -1).join(", ")} und ${namen[namen.length - 1]}`;
}

/** „A und B bieten auch für ihn.“ / „Zwei weitere Klubs sind dran.“ */
export function konkurrenzSatz(k: Konkurrenz, pr: Pronomen): string {
  const zahl = (n: number) => (n === 1 ? "ein weiterer Klub" : n === 2 ? "zwei weitere Klubs" : "mehrere weitere Klubs");
  if (k.namen.length === 0) {
    const satz = zahl(k.weitere);
    return `${satz.charAt(0).toUpperCase()}${satz.slice(1)} ${k.weitere === 1 ? "ist" : "sind"} dran.`;
  }
  const kern = `${aufzaehlung(k.namen)} ${k.namen.length === 1 ? "bietet" : "bieten"} auch für ${pr.ihn}`;
  return k.weitere > 0 ? `${kern}, dazu ${zahl(k.weitere)}.` : `${kern}.`;
}
