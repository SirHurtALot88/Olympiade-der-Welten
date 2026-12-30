/**
 * VERMITTLER MIT ZUSAGE (22.12., Stempel `vermittlerAngebot`, Doku `docs/regeln/spielervermittler.md`).
 *
 * Findet der Vermittler eines Menschen einen Klub, liegt ein echtes Angebot im Postfach (Betrag und Wechseltermin stehen fest): annehmen oder
 * ablehnen. Ohne Zusage verkauft er nichts mehr von selbst. Klubs unserer Ligen laufen ueber den Angebots-Vorgang (`legeAngebotAn`, Feld
 * `vermittler`), Auslandsklubs ueber deren Angebote. Je Auftrag liegt hoechstens ein Angebot offen; wer abgelehnt wurde, kommt nicht wieder.
 * KI-Auftraege bleiben wie bisher.
 */
import type { AngebotVorgangRecord, GameState } from "@/lib/data/olyDataTypes";
import { angebotVorgangAktiv, legeAngebotAn } from "@/lib/market/angebot-vorgang";
import { zusageHindernis } from "@/lib/market/handschlag-pruefung";
import { angebotLebt, hatZugesagtenWechsel } from "@/lib/market/angebot-lesen";
import { verkaufsWurf } from "@/lib/market/verkaufs-chance";
import { abloeseRatenAktivFuer } from "@/lib/resolve/abloese-raten";
import { verkaufsWegeAktivFuer } from "@/lib/resolve/verkaufs-wege";
import { vermittlerAktiv } from "@/lib/market/spielervermittler";
import { vermittlerAngebotStand } from "@/lib/market/vermittler-stand";
import { legeVermittlerAuslandsAngebot } from "@/lib/schatten/auslands-angebote";
import { vermittlerAngebotRegelFuer as stempelFuer } from "@/lib/resolve/vermittler-angebot";

export { vermittlerAngebotStand };

/** Ab diesem Anteil an der Kasse des Kaeufers kommen Raten in Betracht. */
const RATEN_AB_KASSEN_ANTEIL = 0.3;

/** Gilt „erst fragen, dann verkaufen“? Nur zusammen mit dem Vermittler und dem Angebots-Vorgang (sonst gibt es kein Annehmen). */
export function verkauftNurNachZusage(gameState: GameState): boolean {
  // Mit dem Spieltag gefragt: sonst gaebe es Angebote, die das Postfach (es fragt je Spieltag) noch nicht zeigt.
  const md = gameState.matchdayState?.matchdayId ?? null;
  return stempelFuer(gameState, md) === "neu" && vermittlerAktiv(gameState, md) && angebotVorgangAktiv(gameState, md);
}

const eigene = (gameState: GameState, teamId: string, playerId: string): AngebotVorgangRecord[] =>
  (gameState.seasonState.angebote ?? []).filter((a) => a.vermittler && a.seasonId === gameState.season.id && a.verkaeuferTeamId === teamId && a.playerId === playerId);

const auslandEigene = (gameState: GameState, teamId: string, playerId: string) =>
  (gameState.seasonState.auslandsAngebotListe ?? []).filter(
    (a) => a.verkaufsweg?.art === "vermittler" && a.seasonId === gameState.season.id && a.teamId === teamId && a.playerId === playerId,
  );

/** VERKAUFSWEGE: ist die Ablöse für den Käufer viel Geld, bietet er manchmal einen Teil in Raten (Regel `abloeseRaten`). */
function ratenVorschlag(gameState: GameState, kaeuferTeamId: string, playerId: string, preis: number): { raten?: number; sofort?: number } {
  if (!verkaufsWegeAktivFuer(gameState) || !abloeseRatenAktivFuer(gameState)) return {};
  const kasse = gameState.teams.find((t) => t.teamId === kaeuferTeamId)?.cash ?? 0;
  if (preis <= kasse * RATEN_AB_KASSEN_ANTEIL || verkaufsWurf(gameState, playerId, `raten:${kaeuferTeamId}`) >= 0.5) return {};
  return { raten: 2, sofort: Math.round(preis * 50) / 100 };
}

const vermittlerGebot = (gameState: GameState, kaeuferTeamId: string, playerId: string, preis: number, zb?: number | null) => ({
  kaeuferTeamId,
  playerId,
  betrag: preis,
  anbieterart: "ki" as const,
  vermittler: true,
  ...(zb != null ? { kiZahlung: Math.max(zb, preis) } : {}),
  ...ratenVorschlag(gameState, kaeuferTeamId, playerId, preis),
});

/**
 * KANN DIESER KLUB ÜBERHAUPT KÄUFER SEIN (30.12.)? `null` = ja, sonst der Grund. Keine zweite Regel: es ist ein Probe-Anlegen (`legeAngebotAn`) mit
 * derselben Prüfung wie beim Annehmen (`zusageHindernis`). Rein, gespeichert wird nichts. Wer hier scheitert, wird gar nicht erst als Käufer genannt.
 */
export function vermittlerKaeuferGrund(gameState: GameState, verkaeuferTeamId: string, kaeuferTeamId: string, playerId: string, preis: number, zb?: number | null): string | null {
  // Ohne die schon liegenden Vermittler-Angebote für ihn: sonst schlösse sich der heutige Bieter selbst aus.
  const angebote = (gameState.seasonState.angebote ?? []).filter((a) => !(a.vermittler && a.verkaeuferTeamId === verkaeuferTeamId && a.playerId === playerId && a.status === "offen"));
  const ohne: GameState = { ...gameState, seasonState: { ...gameState.seasonState, angebote } };
  const probe = legeAngebotAn(ohne, vermittlerGebot(ohne, kaeuferTeamId, playerId, preis, zb));
  if (!probe.ok) return probe.grund;
  const hindert = zusageHindernis(probe.gameState, probe.angebot);
  return hindert === "kader_voll" ? "kaeufer_kein_platz" : hindert ? "kaeufer_kein_geld" : null;
}

/** Offene Vermittler-Angebote, die der Käufer inzwischen nicht mehr halten kann, verfallen. Ohne Fall dieselbe Referenz. */
export function verfalleUnhaltbareVermittlerAngebote(gameState: GameState): GameState {
  if (!verkauftNurNachZusage(gameState)) return gameState;
  const weg = new Map<string, string>();
  for (const a of gameState.seasonState.angebote ?? []) {
    if (!a.vermittler || a.status !== "offen" || a.seasonId !== gameState.season.id) continue;
    const hindert = zusageHindernis(gameState, a);
    if (hindert) weg.set(a.id, hindert === "kader_voll" ? "kaeufer_kein_platz" : "kaeufer_kein_geld");
  }
  if (weg.size === 0) return gameState;
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      angebote: (gameState.seasonState.angebote ?? []).map((a) => (weg.has(a.id) ? { ...a, status: "verfallen" as const, grund: weg.get(a.id)!, reserviert: 0 } : a)),
    },
  };
}

/**
 * Fuer jeden Auftrag eines Menschen ohne laufendes Angebot das beste neue ins Postfach legen (aus `vermittler.angebote`, beste zuerst).
 * Rein; ohne Aenderung dieselbe Referenz.
 */
export function legeVermittlerAngebote(gameState: GameState): GameState {
  if (!verkauftNurNachZusage(gameState)) return gameState;
  let stand = gameState;
  for (const v of gameState.seasonState.verkaufVormerkungen ?? []) {
    if (v.vermittler?.quelle !== "mensch") continue;
    if (vermittlerAngebotStand(stand, v.teamId, v.playerId) || hatZugesagtenWechsel(stand, v.teamId, v.playerId)) continue;
    const abgelehnt = new Set([
      ...eigene(stand, v.teamId, v.playerId).filter((a) => a.status === "abgelehnt").map((a) => a.kaeuferTeamId),
      ...auslandEigene(stand, v.teamId, v.playerId).filter((a) => a.status !== "offen").map((a) => a.kaeuferId),
    ]);
    for (const bieter of v.vermittler.angebote ?? []) {
      if (abgelehnt.has(bieter.teamId)) continue;
      if (bieter.ausland) {
        const neu = legeVermittlerAuslandsAngebot(stand, { teamId: v.teamId, activePlayerId: v.activePlayerId, klubId: bieter.teamId, preis: bieter.preis });
        if (!neu) continue;
        stand = neu;
        break;
      }
      const gebot = vermittlerGebot(stand, bieter.teamId, v.playerId, bieter.preis, bieter.zb);
      if (vermittlerKaeuferGrund(stand, v.teamId, bieter.teamId, v.playerId, bieter.preis, bieter.zb)) continue;
      const ergebnis = legeAngebotAn(stand, gebot);
      if (!ergebnis.ok) continue;
      stand = ergebnis.gameState;
      break;
    }
  }
  return stand;
}

/** Auftrag zurueckgenommen: noch unbeantwortete Angebote des Vermittlers enden (eine Zusage bleibt bestehen). */
export function zieheVermittlerAngeboteZurueck(gameState: GameState, teamId: string, activePlayerId: string): GameState {
  const offen = (a: AngebotVorgangRecord) => a.vermittler && a.verkaeuferTeamId === teamId && a.activePlayerId === activePlayerId && angebotLebt(a) && a.status !== "angenommen";
  const angebote = gameState.seasonState.angebote ?? [];
  const liste = gameState.seasonState.auslandsAngebotListe ?? [];
  const offenDort = (a: (typeof liste)[number]) => a.verkaufsweg?.art === "vermittler" && a.teamId === teamId && a.activePlayerId === activePlayerId && a.status === "offen";
  if (!angebote.some(offen) && !liste.some(offenDort)) return gameState;
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      angebote: angebote.map((a) => (offen(a) ? { ...a, status: "verfallen" as const, grund: "vermittler_zurueck", reserviert: 0 } : a)),
      auslandsAngebotListe: liste.filter((a) => !offenDort(a)),
    },
  };
}
