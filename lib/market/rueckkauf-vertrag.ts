/**
 * RUECKKAUFRECHT EINLOESEN (KM7, Stempel `klauselRueckkauf`, Doku `docs/regeln/klausel-rueckkauf.md`).
 *
 * Das Recht ist ein Klausel-Vertrag (`klauselVertraege`, Art `rueckkauf`; Zahler = neuer Klub, Empfaenger = alter Klub), es haengt nicht am Kadereintrag und uebersteht jede Verlaengerung.
 * Gezogen wird in Postseason Woche 2: daraus wird ein fertig ZUGESAGTES Angebot zum festen Preis (der neue Klub kann nicht ablehnen). Alles Weitere ist der normale Weg:
 * ein Mensch spricht mit dem Spieler, der auch Nein sagen kann, und gewechselt und bezahlt wird im naechsten Fenster.
 */
import type { AngebotVorgangRecord, GameState, KlauselVertrag } from "@/lib/data/olyDataTypes";
import { abloeseSaisonNr } from "@/lib/finance/abloese-raten";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { angebotLebt, angeboteDerSaison } from "@/lib/market/angebot-lesen";
import { kasseFreiFuerKauf, kiAntwortetFuer, vorstandGibtAbloeseFrei } from "@/lib/market/angebot-vorgang";
import { wechselWilleFuer } from "@/lib/market/angebots-tisch-zug";
import { frischVerlaengertGrund } from "@/lib/market/verlaengert-sperre";
import { klauselRueckkaufAktivFuer } from "@/lib/resolve/klausel-rueckkauf";
import { kalenderFuer } from "@/lib/season/saison-kalender";

export type RueckkaufRecht = { vertragId: string; playerId: string; spielerName: string; klubId: string; preis: number; marktwert: number; bisSaisonNr: number };

export type RueckkaufGrund = "regel_aus" | "nicht_jetzt" | "kein_recht" | "lohnt_nicht" | "frisch_verlaengert" | "laeuft_schon" | "will_nicht" | "budget_reicht_nicht" | "vorstand_budget";

/** Gezogen wird in Postseason Woche 2 (der grosse Abend). */
export function rueckkaufWocheOffen(gameState: GameState): boolean {
  const woche = kalenderFuer(gameState)?.aktuell;
  return woche?.art === "postseason" && woche.imBlock === 2;
}

function offeneVertraege(gameState: GameState): KlauselVertrag[] {
  const saisonNr = abloeseSaisonNr(gameState.season.id);
  return (gameState.seasonState.klauselVertraege ?? []).filter((v) => v.art === "rueckkauf" && !v.erledigt && saisonNr <= v.bisSaisonNr);
}

/** Warum dieses Recht gerade nicht gezogen werden kann, sonst `null`. */
function hindernis(gameState: GameState, saveId: string, v: KlauselVertrag): RueckkaufGrund | null {
  if (!gameState.rosters.some((r) => r.playerId === v.playerId && r.teamId === v.zahlerTeamId)) return "kein_recht";
  const spieler = gameState.players.find((p) => p.id === v.playerId);
  // Nur wenn er heute mehr wert ist als der feste Preis.
  if (!spieler || marktwertFuer(gameState, spieler) <= (v.betrag ?? 0)) return "lohnt_nicht";
  if (angeboteDerSaison(gameState).some((a) => a.playerId === v.playerId && (a.rueckkaufVertragId === v.id && (angebotLebt(a) || a.status === "gescheitert")))) return "laeuft_schon";
  if (frischVerlaengertGrund(gameState, v.playerId)) return "frisch_verlaengert";
  if (wechselWilleFuer(gameState, saveId)(v.empfaengerTeamId!, v.playerId, v.betrag ?? 0)) return "will_nicht";
  return null;
}

/** Die Rechte eines Klubs, die sich heute ziehen lassen (sonst keine Karte). */
export function rueckkaufKarten(gameState: GameState, saveId: string, teamId: string): RueckkaufRecht[] {
  if (!klauselRueckkaufAktivFuer(gameState) || !rueckkaufWocheOffen(gameState)) return [];
  return offeneVertraege(gameState)
    .filter((v) => v.empfaengerTeamId === teamId && hindernis(gameState, saveId, v) == null)
    .map((v) => {
      const spieler = gameState.players.find((p) => p.id === v.playerId)!;
      return { vertragId: v.id, playerId: v.playerId, spielerName: spieler.name, klubId: v.zahlerTeamId, preis: v.betrag ?? 0, marktwert: Math.round(marktwertFuer(gameState, spieler) * 10) / 10, bisSaisonNr: v.bisSaisonNr };
    });
}

/** Zieht das Recht: zugesagtes Angebot zum festen Preis, andere Gebote fuer ihn fallen weg. Rein. */
export function zieheRueckkauf(gameState: GameState, saveId: string, teamId: string, vertragId: string): { ok: true; gameState: GameState; angebot: AngebotVorgangRecord } | { ok: false; grund: RueckkaufGrund } {
  if (!klauselRueckkaufAktivFuer(gameState)) return { ok: false, grund: "regel_aus" };
  if (!rueckkaufWocheOffen(gameState)) return { ok: false, grund: "nicht_jetzt" };
  const v = offeneVertraege(gameState).find((e) => e.id === vertragId && e.empfaengerTeamId === teamId);
  if (!v) return { ok: false, grund: "kein_recht" };
  const grund = hindernis(gameState, saveId, v);
  if (grund) return { ok: false, grund };
  const preis = v.betrag ?? 0;
  if (preis > kasseFreiFuerKauf(gameState, teamId) + 1e-9) return { ok: false, grund: "budget_reicht_nicht" };
  if (!vorstandGibtAbloeseFrei(gameState, teamId, preis)) return { ok: false, grund: "vorstand_budget" };
  const roster = gameState.rosters.find((r) => r.playerId === v.playerId && r.teamId === v.zahlerTeamId)!;
  const jetzt = gameState.matchdayState?.matchdayId ?? null;
  const angebot: AngebotVorgangRecord = {
    id: `angebot-${gameState.season.id}-${teamId}-${v.playerId}-rueckkauf`,
    seasonId: gameState.season.id,
    anbieterart: kiAntwortetFuer(gameState, teamId) ? "ki" : "mensch",
    kaeuferTeamId: teamId,
    verkaeuferTeamId: v.zahlerTeamId,
    playerId: v.playerId,
    activePlayerId: roster.id,
    betrag: preis,
    reserviert: preis,
    status: "angenommen",
    rueckkaufVertragId: v.id,
    // Beide Seiten sind gebunden: niemand muss (oder kann) noch bestaetigen.
    bestaetigtVon: [teamId, v.zahlerTeamId],
    gestelltAm: jetzt,
    aktualisiertAm: jetzt,
    fristAbschluesse: 2,
  };
  const andere = (gameState.seasonState.angebote ?? []).map((a) =>
    a.playerId === v.playerId && a.seasonId === gameState.season.id && angebotLebt(a) ? { ...a, status: "abgelehnt" as const, grund: "ueberboten", reserviert: 0, aktualisiertAm: jetzt } : a,
  );
  return { ok: true, angebot, gameState: { ...gameState, seasonState: { ...gameState.seasonState, angebote: [...andere, angebot] } } };
}

/** Nach dem gebuchten Rueckkauf: das Recht ist verbraucht, und der alte Klub-Verkauf zahlt ihm keinen Weiterverkaufsanteil auf sein eigenes Geld. */
export function loeseRueckkaufEin(gameState: GameState, vertragId: string): GameState {
  const liste = gameState.seasonState.klauselVertraege ?? [];
  const v = liste.find((e) => e.id === vertragId);
  if (!v) return gameState;
  const klauselVertraege = liste.map((e) =>
    e.playerId === v.playerId && e.zahlerTeamId === v.zahlerTeamId && e.empfaengerTeamId === v.empfaengerTeamId && (e.id === v.id || e.art === "weiterverkauf") ? { ...e, erledigt: true } : e,
  );
  return { ...gameState, seasonState: { ...gameState.seasonState, klauselVertraege } };
}

/**
 * Ende von Postseason Woche 1: die KI-Klubs ziehen ihre Rechte (wenn er mehr wert ist als der Preis, er zurueck will und das Geld da ist).
 * Ein gerade frisch verlaengerter Spieler ist gesperrt; das Recht gilt dafuer einen Sommer laenger. Rein.
 */
export function kiZiehtRueckkaeufe(gameState: GameState, saveId: string): GameState {
  if (!klauselRueckkaufAktivFuer(gameState) || !rueckkaufWocheOffen(gameState)) return gameState;
  let stand = gameState;
  const saisonNr = abloeseSaisonNr(gameState.season.id);
  for (const v of offeneVertraege(gameState)) {
    if (v.bisSaisonNr === saisonNr && frischVerlaengertGrund(stand, v.playerId)) {
      stand = { ...stand, seasonState: { ...stand.seasonState, klauselVertraege: (stand.seasonState.klauselVertraege ?? []).map((e) => (e.id === v.id ? { ...e, bisSaisonNr: saisonNr + 1 } : e)) } };
      continue;
    }
    const klub = v.empfaengerTeamId!;
    if (!kiAntwortetFuer(stand, klub)) continue;
    const gezogen = zieheRueckkauf(stand, saveId, klub, v.id);
    if (gezogen.ok) stand = gezogen.gameState;
  }
  return stand;
}
