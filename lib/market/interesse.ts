/**
 * WER WILL DIESEN SPIELER? (27.12., Paket KM3, Stempel `interesseStufen`, Doku `docs/regeln/interesse-stufen.md`). NUR SERVER: liest den geheimen Klub-Plan.
 *
 * Eine Liste, vier Stufen. Sie liest nur, was im Spielstand steht, und erfindet nichts:
 *   bietet        offenes Angebot, Vorvertrags-Angebot, Auslandsangebot oder Gebot im KI-Markt
 *   will          Wunsch im Klub-Plan, mit Geld oder Weg dorthin und passendem Höchstpreis
 *   interessiert  Wunsch im Klub-Plan, Geld erst später
 *   beobachtet    der Scout eines KI-Klubs hat ihn gefunden, oder er steht auf dessen Merkliste
 *
 * SCHUTZ. Scouting und Merkliste eines Menschen kommen nie vor. Das Gebot eines Menschen zählt nur, wenn eine KI zahlt (`zahlerTeamId`): sonst könnten
 * sich zwei Menschen gegenseitig den Preis hochtreiben.
 */
import { kiMerklisteFuerTeam } from "@/lib/ai/ki-merkliste-lesen";
import { klubPlanVon } from "@/lib/ai/klub-plan-lesen";
import type { GameState, KlubPlan, KlubPlanWunsch } from "@/lib/data/olyDataTypes";
import { isSeasonEndPhase } from "@/lib/season/season-transition-chain";
import { gemerktJe } from "@/lib/foundation/rechen-merker";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { abloeseFuerMitStufe } from "@/lib/market/abloese-modell";
import { angebotLebt } from "@/lib/market/angebot-lesen";
import { interesseAufschlag, INTERESSE_REIHE, type InteresseAufschlag, type InteresseStufe, type InteresseZahlen } from "@/lib/market/interesse-aufschlag";
import { vorvertragOffeneAngebote } from "@/lib/market/vorvertrag-lesen";
import { pronomen, type Pronomen } from "@/lib/text/pronomen";

/**
 * Ab diesem Anteil des Verkaufswerts liegt der Höchstpreis eines Klubs in Verhandlungsreichweite („will ihn“). Der Höchstpreis beruht auf der
 * Schätzung des Klubs (Scouting-Nebel) und liegt im Schnitt unter dem wahren Wert; bei 0,9 bliebe fast niemand ernst.
 */
export const INTERESSE_PASSEND_AB = 0.75;

export type InteresseKlub = {
  /** Team-Kennung; bei einem Auslandsklub dessen Kennung. */
  teamId: string;
  name: string;
  ausland: boolean;
  stufe: InteresseStufe;
  /** Satz ohne Beträge: warum. */
  grund: string;
};

export type InteresseLage = {
  klubs: InteresseKlub[];
  /** Unterlegene Bieter im KI-Markt, die der Spielstand nicht mit Namen nennt. */
  weitereBieter: number;
};

export type InteresseFrage = {
  playerId: string;
  besitzerTeamId: string | null;
  /** Wer zahlen würde; zählt selbst als ein ernster Klub und nie als zusätzlicher. */
  zahlerTeamId?: string | null;
};

function istKi(gameState: GameState, teamId: string): boolean {
  const team = gameState.teams.find((t) => t.teamId === teamId);
  if (!team) return false;
  return (getTeamControlSettings(gameState, teamId)?.controlMode ?? (team.humanControlled ? "manual" : "ai")) === "ai";
}

const rang = (stufe: InteresseStufe) => INTERESSE_REIHE.indexOf(stufe);

/** Verkaufswert heute ohne Nachfrage (die Grundlage, auf die der Aufschlag kommt); `null` ohne Kaderplatz oder ablösefrei. */
export function verkaufswertHeute(gameState: GameState, playerId: string): number | null {
  const eintrag = gameState.rosters.find((r) => r.playerId === playerId);
  const spieler = gameState.players.find((p) => p.id === playerId);
  if (!eintrag || !spieler) return null;
  const erg = abloeseFuerMitStufe(gameState, spieler, eintrag, { ohneStempel: true });
  return erg && !erg.ergebnis.abloesefrei ? erg.ergebnis.richtpreis : null;
}

function disziplinName(gameState: GameState, id: string | null): string | null {
  return id ? (gameState.disciplines.find((d) => d.id === id)?.name ?? null) : null;
}

/** Stufe und Satz aus einem Wunsch des Klub-Plans. */
function ausWunsch(gameState: GameState, plan: KlubPlan, wunsch: KlubPlanWunsch, grundpreis: number | null, pr: Pronomen): { stufe: InteresseStufe; grund: string } {
  const disziplin = disziplinName(gameState, wunsch.disciplineId);
  const platz = plan.schwaechen.find((s) => s.disciplineId === wunsch.disciplineId)?.rang ?? null;
  // Ein Stern-Platz (Klub-Plan) hat keine Disziplin und ist kein Wunsch nach Breite: der Klub will die Klasse.
  const fuer = wunsch.star ? "suchen einen Star" : disziplin ? `suchen Verstärkung für ${disziplin}${platz ? ` (Platz ${platz} in ihrer Liga)` : ""}` : "suchen Verstärkung in der Breite";
  const passend = grundpreis == null || wunsch.hoechstpreis >= INTERESSE_PASSEND_AB * grundpreis;
  if (passend && wunsch.weg === "kasse") return { stufe: "will", grund: `${fuer} und haben das Geld.` };
  if (passend && wunsch.weg === "raten") return { stufe: "will", grund: `${fuer} und würden in Raten zahlen.` };
  if (passend && wunsch.weg === "erst_verkaufen") return { stufe: "will", grund: `${fuer}; dafür müssen sie erst verkaufen.` };
  if (wunsch.weg === "vertragsende") return { stufe: "interessiert", grund: `${fuer} und warten auf ${pr.sein("")} Vertragsende.` };
  // Nach der Saisonabrechnung ist schon Sommer: dann reicht das Geld schlicht noch nicht.
  if (wunsch.weg === "sommer") return { stufe: "interessiert", grund: isSeasonEndPhase(gameState.gamePhase ?? "season_active") ? `${fuer}, aber das Geld reicht ihnen noch nicht.` : `${fuer}, Geld haben sie erst im Sommer.` };
  return { stufe: "interessiert", grund: `${fuer}, aber ${pr.sein("")} Preis liegt ihnen noch zu hoch.` };
}

/** Alle Klubs, die etwas von diesem Spieler wollen, je Klub die höchste Stufe. */
export function interesseFuer(gameState: GameState, frage: InteresseFrage, grundpreis: number | null = verkaufswertHeute(gameState, frage.playerId)): InteresseLage {
  const { playerId, besitzerTeamId } = frage;
  const zahler = frage.zahlerTeamId ?? null;
  const zahlerIstKi = zahler != null && istKi(gameState, zahler);
  const saison = gameState.season.id;
  const pr = pronomen(gameState.players.find((p) => p.id === playerId));
  const teamName = new Map(gameState.teams.map((t) => [t.teamId, t.name] as const));
  const klubs = new Map<string, InteresseKlub>();
  const merke = (teamId: string, stufe: InteresseStufe, grund: string, ausland: string | null = null) => {
    if (teamId === besitzerTeamId) return;
    const vorher = klubs.get(teamId);
    if (vorher && rang(vorher.stufe) >= rang(stufe)) return;
    klubs.set(teamId, { teamId, name: ausland ?? teamName.get(teamId) ?? teamId, ausland: ausland != null, stufe, grund });
  };
  // Ein Mensch kommt nur als Bieter vor, und nur vor einer zahlenden KI (oder als der Zahler selbst).
  const bieterZaehlt = (teamId: string) => istKi(gameState, teamId) || teamId === zahler || zahlerIstKi;

  for (const a of gameState.seasonState.angebote ?? []) {
    if (a.seasonId !== saison || a.playerId !== playerId || !angebotLebt(a) || !bieterZaehlt(a.kaeuferTeamId)) continue;
    merke(a.kaeuferTeamId, "bietet", "haben ein Angebot auf dem Tisch.");
  }
  for (const v of vorvertragOffeneAngebote(gameState, playerId)) {
    if (!v.ausland && !bieterZaehlt(v.zielTeamId)) continue;
    merke(v.zielTeamId, "bietet", `haben ${pr.ihm} einen Vorvertrag angeboten.`, v.ausland?.name ?? null);
  }
  for (const a of gameState.seasonState.auslandsAngebotListe ?? []) {
    if (a.seasonId !== saison || a.playerId !== playerId || a.teamId !== besitzerTeamId || a.status !== "offen") continue;
    merke(a.kaeuferId, "bietet", `bieten aus ${a.kontinentName}.`, a.kaeuferName);
  }
  const gebote = gameState.seasonState.kiGebote;
  const gebot = gebote && gebote.seasonId === saison ? (gebote.gebote.find((g) => g.playerId === playerId && g.besitzerTeamId === besitzerTeamId) ?? null) : null;
  if (gebot && istKi(gameState, gebot.teamId)) merke(gebot.teamId, "bietet", `haben im Markt auf ${pr.ihn} geboten.`);

  const auftraege = gameState.seasonState.scoutAuftraegeByTeamId ?? {};
  for (const team of gameState.teams) {
    const id = team.teamId;
    if (id === besitzerTeamId || !istKi(gameState, id)) continue;
    const plan = klubPlanVon(gameState, id);
    const wunsch = plan?.wuensche.find((w) => w.playerId === playerId) ?? null;
    if (plan && wunsch) {
      const { stufe, grund } = ausWunsch(gameState, plan, wunsch, grundpreis, pr);
      merke(id, stufe, grund);
      continue;
    }
    const gefunden = (auftraege[id]?.auftraege ?? []).some(
      (a) => (a.quelle === "chefscout" || a.quelle === "ki") && !a.pausiert && a.saisonId === saison && a.funde.some((f) => f.playerId === playerId),
    );
    if (gefunden) merke(id, "beobachtet", "hatten einen Scout da.");
    else if (gemerktJe("merkliste-spieler", gameState, id, () => new Set(kiMerklisteFuerTeam(gameState, id).map((e) => e.playerId))).has(playerId)) merke(id, "beobachtet", `haben ${pr.ihn} auf der Merkliste.`);
  }

  // Die Unterlegenen neben dem Sieger eines KI-Gebots sind ernsthafte Klubs ohne Namen; schon genannte ernste nicht doppelt zählen.
  const liste = [...klubs.values()].sort((a, b) => rang(b.stufe) - rang(a.stufe) || a.name.localeCompare(b.name));
  const genannteErnste = liste.filter((k) => rang(k.stufe) >= rang("will") && k.teamId !== gebot?.teamId && k.teamId !== zahler).length;
  const weitereBieter = gebot ? Math.max(0, gebot.mitbieter - genannteErnste - (zahler != null && gebot.teamId !== zahler ? 1 : 0)) : 0;
  return { klubs: liste, weitereBieter };
}

/** Die Zahlen für die Rechnung. Mit Zahler zählt er selbst als ein ernster Klub und sein eigenes Zuschauen nicht. */
export function interesseZahlen(lage: InteresseLage, zahlerTeamId: string | null = null): InteresseZahlen {
  const andere = lage.klubs.filter((k) => k.teamId !== zahlerTeamId);
  return {
    ernste: andere.filter((k) => k.stufe === "will" || k.stufe === "bietet").length + lage.weitereBieter + (zahlerTeamId ? 1 : 0),
    interessiert: andere.filter((k) => k.stufe === "interessiert").length,
    beobachtet: andere.filter((k) => k.stufe === "beobachtet").length,
  };
}

export type InteressePreis = { lage: InteresseLage; zahlen: InteresseZahlen; aufschlag: InteresseAufschlag };

/** Liste, Zahlen und Aufschlag in einem: die EINE Stelle für Preis und Anzeige. */
export function interessePreisFuer(gameState: GameState, frage: InteresseFrage, grundpreis?: number | null): InteressePreis {
  const lage = grundpreis === undefined ? interesseFuer(gameState, frage) : interesseFuer(gameState, frage, grundpreis);
  const zahlen = interesseZahlen(lage, frage.zahlerTeamId ?? null);
  return { lage, zahlen, aufschlag: interesseAufschlag(zahlen) };
}
