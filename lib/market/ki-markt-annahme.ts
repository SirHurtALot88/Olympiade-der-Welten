/**
 * KI_MARKT_LISTE, DIE ABWAEGUNG BEIM ANGEBOT (22.12., Doku `docs/regeln/ki-markt-liste.md`).
 *
 * Chris 22.12.: „Das ist immer Kosten, Nutzen, Risiko.“ Die Liste ist nur ein Signal. Erst beim konkreten Angebot rechnet der gelistete KI-Klub neu:
 * wie dringend will er den Spieler los sein, wie viel Verlust nimmt sein Manager hin, was kostet ihn der Ersatz bei dem Kader, den er dann noch hat.
 * Ergebnis ist eine Untergrenze hoechstens beim ausgeschriebenen Preis: wer den Preis bietet, bekommt den Spieler weiterhin.
 */
import { kiFensterPlanAktivFuer } from "@/lib/resolve/ki-fenster-plan";
import { zuHabenAktivFuer } from "@/lib/resolve/zu-haben";
import { MARKT_RUNDEN, marktRundeVon, marktRundenAktiv } from "@/lib/season/markt-runden-stand";
import { kalenderFuer } from "@/lib/season/saison-kalender";
import type { GameState, TeamGeneralManagerArchetype } from "@/lib/data/olyDataTypes";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { resolvePlannerRosterTargets } from "@/lib/foundation/roster-limits";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { abloeseFuer, KI_LISTE_GELDNOT_AB } from "@/lib/market/abloese-modell";
import { istAuslandKlubId } from "@/lib/market/ausland-direktkauf";
import { kaderZielVon } from "@/lib/schatten/schatten-kern";
import { mitLohnKlassen } from "@/lib/schatten/schatten-lohn";
import { KADER_MIN } from "@/lib/schatten/schatten-parameter";
import { schattenBremseFuer } from "@/lib/resolve/schatten-bremse";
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
  nachlassJeDrang: 0.1,
  /** So viel mehr je Spieltag ohne Kaeufer. */
  nachlassJeSpieltag: 0.01,
  /** Weiter geht kein Manager unter seinen ausgeschriebenen Preis: die Liste bleibt bei etwa 90 bis 100 % (Chris: „ein bisschen unter Marktwert“). */
  nachlassMax: 0.12,
  /** Echte Geldnot ist der klare Grund, deutlich billiger zu geben. */
  geldnotNachlassJeDrang: 0.3,
  geldnotNachlassMax: 0.35,
  /** Verkaeufe aus der Liste: so weit darf ein Klub dabei unter seinen Zielkader fallen (nie unter den Mindestkader). */
  unterZiel: 2,
  /** Wer nur wegen der starken Form anbietet, gibt kaum nach. */
  nachlassHochImKurs: 0.05,
  /** Erwarteter Aufpreis fuer den Ersatz (Anteil vom Marktwert), wenn der Kader danach unter dem Wunschkader laege. */
  ersatzAufpreis: 0.15,
  /** ZU_HABEN, Geldnot: so weit unter den ausgeschriebenen Preis (90 % Verkaufswert) faellt er bis zum Deadline Day (dann rund 65 %). */
  geldnotFallBisDeadline: 0.28,
  /** ... so viele Marktrunden nach der ersten liegt der Deadline Day. */
  geldnotFallRunden: 2,
  /** ... so viel des Falls geht auch der vorsichtigste Manager mit. */
  geldnotFallMindestens: 0.6,
  /** ... in der Saison zaehlen so viele Spieltage auf der Liste wie eine Runde (hoechstens eine Runde). */
  geldnotSpieltageJeRunde: 4,
  /** Ab dieser Vermittler-Chance nimmt der Klub nicht weniger, als der Vermittler ihm netto braechte. */
  vermittlerSicherAb: 0.6,
} as const;

export function gmVerkaufslust(gameState: GameState, teamId: string): number {
  const art = getTeamGeneralManager(gameState, teamId)?.profile.archetype;
  return art ? GM_VERKAUFSLUST[art] : 1;
}

/** Zugesagte, noch nicht vollzogene Verkaeufe: sie fehlen im Kader, mit dem gerechnet wird. */
/** Zugesagt, aber noch nicht vollzogen: Liga-Angebote, Auslandsangebote und Vermittler-Auftraege. */
export function zugesagteAbgaenge(gameState: GameState, teamId: string, ohnePlayerId?: string): number {
  const ids = new Set<string>();
  for (const a of gameState.seasonState.angebote ?? []) if (a.seasonId === gameState.season.id && a.verkaeuferTeamId === teamId && a.status === "angenommen") ids.add(a.playerId);
  for (const a of gameState.seasonState.auslandsAngebotListe ?? []) if (a.seasonId === gameState.season.id && a.teamId === teamId && a.status === "angenommen") ids.add(a.playerId);
  for (const v of gameState.seasonState.verkaufVormerkungen ?? []) if (v.seasonId === gameState.season.id && v.teamId === teamId && v.vermittler) ids.add(v.playerId);
  if (ohnePlayerId) ids.delete(ohnePlayerId);
  return ids.size;
}

export function listenKaderGroesse(gameState: GameState, teamId: string): number {
  if (istAuslandKlubId(teamId)) {
    const klub = gameState.schattenWelt?.teams.find((t) => t.id === teamId);
    if (klub) return klub.spieler.length;
  }
  return gameState.rosters.filter((r) => r.teamId === teamId).length;
}

const auslandsZiele = new WeakMap<object, Map<string, number>>();

/** Zielkader des Klubs; Auslandsklubs mit ihren Stempeln gerechnet (ohne `mitLohnKlassen` kaeme das alte, kleinere Ziel heraus). */
export function listenKaderZiel(gameState: GameState, teamId: string): number {
  const welt = gameState.schattenWelt;
  if (!istAuslandKlubId(teamId) || !welt) return resolvePlannerRosterTargets(gameState, teamId).playerOpt;
  let ziele = auslandsZiele.get(welt);
  if (!ziele) {
    const bremse = schattenBremseFuer(gameState);
    ziele = mitLohnKlassen(gameState, () => new Map(welt.teams.map((k) => [k.id, kaderZielVon(k.k, bremse, k)] as const)));
    auslandsZiele.set(welt, ziele);
  }
  return ziele.get(teamId) ?? KADER_MIN;
}

/**
 * Obergrenze fuer Verkaeufe aus der Liste: je Fenster hoechstens die Ueberzahl ueber dem Zielkader plus `unterZiel`, nie unter den Mindestkader.
 * `true`, wenn neben allen zugesagten Abgaengen noch dieser eine geht.
 */
export function listenKaderFrei(gameState: GameState, teamId: string, playerId?: string): boolean {
  const boden = Math.max(KADER_MIN, Math.ceil(listenKaderZiel(gameState, teamId)) - KI_MARKT.unterZiel);
  return listenKaderGroesse(gameState, teamId) - zugesagteAbgaenge(gameState, teamId, playerId) - 1 >= boden;
}

/** Darf dieser gelistete Spieler eines KI-Klubs noch gehen? Ohne Regel, ohne KI-Eintrag und bei Menschen immer. */
export function listenVerkaufFrei(gameState: GameState, teamId: string, playerId: string): boolean {
  if (!kiMarktListeAktivFuer(gameState)) return true;
  const eintrag = listenEintragFuer(gameState, teamId, playerId);
  return !eintrag || eintrag.quelle !== "ki" || listenKaderFrei(gameState, teamId, playerId);
}

export function spieltageSeit(gameState: GameState, seit: string | null, seasonId: string): number {
  const ids = gameState.season.matchdayIds ?? [];
  const jetzt = ids.indexOf(gameState.matchdayState.matchdayId ?? "");
  const damals = seasonId === gameState.season.id ? ids.indexOf(seit ?? "") : 0;
  return jetzt < 0 || damals < 0 ? 0 : Math.max(0, jetzt - damals);
}

/**
 * ZU_HABEN: Zeit, in der kein Spieltag vergeht, aber der Markt laeuft: in der Winterpause jede Woche, im Sommer jede Marktrunde
 * (die Woche nach dem Deadline Day, solange das Fenster noch offen ist, zaehlt wie die letzte Runde).
 */
export function marktRundenZeit(gameState: GameState): number {
  if (!zuHabenAktivFuer(gameState)) return 0;
  const woche = kalenderFuer(gameState)?.aktuell;
  if (woche?.art === "winterpause") return woche.imBlock - 1;
  if (woche?.art !== "preseason" || !marktRundenAktiv(gameState)) return 0;
  if (woche.imBlock === 2) return (marktRundeVon(gameState) ?? 1) - 1;
  return woche.imBlock === 3 ? MARKT_RUNDEN - 1 : 0;
}

/**
 * Ab welchem Betrag nimmt der gelistete KI-Klub an? Nie ueber dem ausgeschriebenen Preis. Ohne Regel, ohne KI-Eintrag oder bei Menschen
 * bleibt es beim ausgeschriebenen Preis. `rundeFrueher`: was er eine Marktrunde vorher wollte (nur Anzeige, "vorher X C").
 */
export function listenAnnahmeAb(gameState: GameState, teamId: string, playerId: string, ausgeschrieben: number, opt: { rundeFrueher?: boolean } = {}): number {
  if (!kiMarktListeAktivFuer(gameState)) return ausgeschrieben;
  const eintrag = listenEintragFuer(gameState, teamId, playerId);
  if (!eintrag || eintrag.quelle !== "ki") return ausgeschrieben;
  const drang = eintrag.drang ?? 0.4;
  const lust = gmVerkaufslust(gameState, teamId);
  const geldnot = eintrag.grund === "geld" && drang >= KI_LISTE_GELDNOT_AB;
  const runden = Math.max(0, marktRundenZeit(gameState) - (opt.rundeFrueher ? 1 : 0));
  const tage = spieltageSeit(gameState, eintrag.seit, eintrag.seasonId);
  // ZU_HABEN, Geldnot (Konzept 4.10): der Preis faellt mit der Zeit auf einer weichen Kurve (0 bis 1), am Deadline Day am tiefsten.
  // Nur mit dem Stempel der Marktrunden: Spiele, die schon mit „Zu haben“ laufen, behalten ihre Preisregel.
  const faellt = eintrag.grund === "geld" && zuHabenAktivFuer(gameState) && kiFensterPlanAktivFuer(gameState);
  const zeit = Math.min(1, Math.max(runden, Math.min(1, tage / KI_MARKT.geldnotSpieltageJeRunde)) / KI_MARKT.geldnotFallRunden);
  const kurve = faellt ? zeit * zeit * (3 - 2 * zeit) : 0;
  const nachlass = faellt
    ? KI_MARKT.geldnotFallBisDeadline * Math.min(1, Math.max(KI_MARKT.geldnotFallMindestens, drang * lust)) * kurve
    : eintrag.grund === "hoch-im-kurs"
      ? KI_MARKT.nachlassHochImKurs
      : Math.min(
          geldnot ? KI_MARKT.geldnotNachlassMax : KI_MARKT.nachlassMax,
          drang * lust * (geldnot ? KI_MARKT.geldnotNachlassJeDrang : KI_MARKT.nachlassJeDrang) + (tage + runden) * KI_MARKT.nachlassJeSpieltag,
        );
  let grenze = ausgeschrieben * (1 - nachlass);
  /** Eine Untergrenze unten; wer Geld braucht, haelt mit jeder Runde weniger an ihr fest. */
  const halte = (boden: number) => {
    if (boden > grenze) grenze = boden - (boden - grenze) * kurve;
  };

  // Ersatz: faellt der Kader durch diesen Verkauf unter den Wunschkader, kostet das Nachkaufen. Wer Geld braucht, rechnet das nicht mit.
  const platz = gameState.rosters.find((r) => r.id === eintrag.activePlayerId);
  if (platz && eintrag.grund !== "geld") {
    if (listenKaderGroesse(gameState, teamId) - zugesagteAbgaenge(gameState, teamId) - 1 < listenKaderZiel(gameState, teamId)) {
      const mw = marktwertFuer(gameState, gameState.players.find((p) => p.id === playerId));
      grenze += mw * KI_MARKT.ersatzAufpreis * Math.max(0, 1 - drang);
    }
  }
  // Verlust gegenueber dem Kaufpreis: je dringender und risikofreudiger, desto mehr davon ist hinnehmbar.
  const gezahlt = platz?.purchasePrice;
  if (typeof gezahlt === "number" && gezahlt > 0) {
    halte(gezahlt * (1 - Math.min(0.6, 0.15 + drang * lust * 0.5)));
  }
  // Die Alternative: findet der Vermittler sehr wahrscheinlich jemanden, unterschreitet der Klub nicht dessen Nettoerloes (Preise der Verkaufswege).
  if (platz && (eintrag.chance ?? 0) >= KI_MARKT.vermittlerSicherAb) {
    const spieler = gameState.players.find((p) => p.id === playerId);
    const vw = spieler ? abloeseFuer(gameState, spieler, platz, { ohneStempel: true })?.richtpreis : null;
    if (vw != null) halte(vw * VERMITTLER_VW_SCHAETZUNG * (1 - VERMITTLER_GEBUEHR));
  }
  return Math.round(Math.min(ausgeschrieben, grenze) * 100) / 100;
}
