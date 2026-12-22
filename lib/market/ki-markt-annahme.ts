/**
 * KI_MARKT_LISTE, DIE ABWAEGUNG BEIM ANGEBOT (22.12., Doku `docs/regeln/ki-markt-liste.md`).
 *
 * Chris 22.12.: „Das ist immer Kosten, Nutzen, Risiko.“ Die Liste ist nur ein Signal. Erst beim konkreten Angebot rechnet der gelistete KI-Klub neu:
 * wie dringend will er den Spieler los sein, wie viel Verlust nimmt sein Manager hin, was kostet ihn der Ersatz bei dem Kader, den er dann noch hat.
 * Ergebnis ist eine Untergrenze hoechstens beim ausgeschriebenen Preis: wer den Preis bietet, bekommt den Spieler weiterhin.
 */
import type { GameState, TeamGeneralManagerArchetype } from "@/lib/data/olyDataTypes";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { resolvePlannerRosterTargets } from "@/lib/foundation/roster-limits";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { abloeseFuer } from "@/lib/market/abloese-modell";
import { listenEintragFuer } from "@/lib/market/transferliste";
import { VERMITTLER_GEBUEHR, VERMITTLER_VW_SCHAETZUNG } from "@/lib/market/verkaufs-chance";
import { kiMarktListeAktivFuer } from "@/lib/resolve/ki-markt-liste";

/** Wie viel Risiko und Verlust ein Manager-Typ beim Verkaufen hinnimmt (1 = neutral; Auslandsklubs haben noch keine Manager und sind neutral). */
export const GM_VERKAUFSLUST: Record<TeamGeneralManagerArchetype, number> = {
  risk_gambler: 1.3,
  bargain_hunter: 1.15,
  star_chaser: 1.15,
  elite_curator: 1.1,
  facility_architect: 1.1,
  systems_tinkerer: 1.05,
  rivalry_hawk: 1,
  talent_builder: 0.9,
  depth_spammer: 0.85,
  culture_keeper: 0.7,
};

export const KI_MARKT = {
  /** Anteil unter dem ausgeschriebenen Preis bei voller Dringlichkeit und neutralem Manager. */
  nachlassJeDrang: 0.3,
  /** So viel mehr je Spieltag ohne Kaeufer. */
  nachlassJeSpieltag: 0.01,
  /** Weiter geht kein Manager unter seinen ausgeschriebenen Preis (Chris: „ich waere nicht bereit, nur 50% zu akzeptieren“). */
  nachlassMax: 0.35,
  /** Wer nur wegen der starken Form anbietet, gibt kaum nach. */
  nachlassHochImKurs: 0.05,
  /** Erwarteter Aufpreis fuer den Ersatz (Anteil vom Marktwert), wenn der Kader danach unter dem Wunschkader laege. */
  ersatzAufpreis: 0.15,
  /** Ab dieser Vermittler-Chance nimmt der Klub nicht weniger, als der Vermittler ihm netto braechte. */
  vermittlerSicherAb: 0.6,
} as const;

export function gmVerkaufslust(gameState: GameState, teamId: string): number {
  const art = getTeamGeneralManager(gameState, teamId)?.profile.archetype;
  return art ? GM_VERKAUFSLUST[art] : 1;
}

/** Zugesagte, noch nicht vollzogene Verkaeufe: sie fehlen im Kader, mit dem gerechnet wird. */
function zugesagteAbgaenge(gameState: GameState, teamId: string): number {
  return (gameState.seasonState.angebote ?? []).filter((a) => a.seasonId === gameState.season.id && a.verkaeuferTeamId === teamId && a.status === "angenommen").length;
}

export function spieltageSeit(gameState: GameState, seit: string | null, seasonId: string): number {
  const ids = gameState.season.matchdayIds ?? [];
  const jetzt = ids.indexOf(gameState.matchdayState.matchdayId ?? "");
  const damals = seasonId === gameState.season.id ? ids.indexOf(seit ?? "") : 0;
  return jetzt < 0 || damals < 0 ? 0 : Math.max(0, jetzt - damals);
}

/**
 * Ab welchem Betrag nimmt der gelistete KI-Klub an? Nie ueber dem ausgeschriebenen Preis. Ohne Regel, ohne KI-Eintrag oder bei Menschen
 * bleibt es beim ausgeschriebenen Preis.
 */
export function listenAnnahmeAb(gameState: GameState, teamId: string, playerId: string, ausgeschrieben: number): number {
  if (!kiMarktListeAktivFuer(gameState)) return ausgeschrieben;
  const eintrag = listenEintragFuer(gameState, teamId, playerId);
  if (!eintrag || eintrag.quelle !== "ki") return ausgeschrieben;
  const drang = eintrag.drang ?? 0.4;
  const lust = gmVerkaufslust(gameState, teamId);
  const nachlass =
    eintrag.grund === "hoch-im-kurs"
      ? KI_MARKT.nachlassHochImKurs
      : Math.min(KI_MARKT.nachlassMax, drang * lust * KI_MARKT.nachlassJeDrang + spieltageSeit(gameState, eintrag.seit, eintrag.seasonId) * KI_MARKT.nachlassJeSpieltag);
  let grenze = ausgeschrieben * (1 - nachlass);

  // Ersatz: faellt der Kader durch diesen Verkauf unter den Wunschkader, kostet das Nachkaufen. Wer Geld braucht, rechnet das nicht mit.
  const kader = gameState.rosters.filter((r) => r.teamId === teamId);
  const platz = gameState.rosters.find((r) => r.id === eintrag.activePlayerId);
  if (platz && eintrag.grund !== "geld") {
    const ziel = resolvePlannerRosterTargets(gameState, teamId).playerOpt;
    if (kader.length - zugesagteAbgaenge(gameState, teamId) - 1 < ziel) {
      const mw = marktwertFuer(gameState, gameState.players.find((p) => p.id === playerId));
      grenze += mw * KI_MARKT.ersatzAufpreis * Math.max(0, 1 - drang);
    }
  }
  // Verlust gegenueber dem Kaufpreis: je dringender und risikofreudiger, desto mehr davon ist hinnehmbar.
  const gezahlt = platz?.purchasePrice;
  if (typeof gezahlt === "number" && gezahlt > 0) {
    grenze = Math.max(grenze, gezahlt * (1 - Math.min(0.6, 0.15 + drang * lust * 0.5)));
  }
  // Die Alternative: findet der Vermittler sehr wahrscheinlich jemanden, unterschreitet der Klub nicht dessen Nettoerloes (Preise der Verkaufswege).
  if (platz && (eintrag.chance ?? 0) >= KI_MARKT.vermittlerSicherAb) {
    const spieler = gameState.players.find((p) => p.id === playerId);
    const vw = spieler ? abloeseFuer(gameState, spieler, platz, { ohneStempel: true })?.richtpreis : null;
    if (vw != null) grenze = Math.max(grenze, vw * VERMITTLER_VW_SCHAETZUNG * (1 - VERMITTLER_GEBUEHR));
  }
  return Math.round(Math.min(ausgeschrieben, grenze) * 100) / 100;
}
