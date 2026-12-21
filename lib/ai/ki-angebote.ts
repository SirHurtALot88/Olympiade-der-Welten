/**
 * KI LEGT ANGEBOTE AN (V3 des Angebots-Vorgangs, 21.12., Doku `docs/regeln/ki-angebote.md`, Stempel `lib/resolve/ki-angebote.ts`).
 *
 * Befund (Ein-Saison-Test, Messweg): alle KI-Wechsel liefen ueber den freien Markt, es gab keinen direkten Wechsel von Team zu Team. Die Gebote der KI-Teams
 * (`seasonState.kiGebote`, KB1a/KB1b) wurden gerechnet, aber von nichts gebucht. Dieses Modul schliesst die Luecke auf dem fertigen Angebots-Vorgang (V1):
 *   Abschluss rechnet die Gebote  ->  hier wird je Gebot ein Angebot angelegt (anbieterart "ki")  ->  Verkaeufer-KI antwortet (oder der Mensch im Postfach)
 *   ->  Gegenforderung beantwortet die KI als Kaeufer selbst (bis zu ihrer Zahlungsbereitschaft)  ->  Ausfuehrung im offenen Fenster, Hoechstgebot zuerst.
 *
 * Nur die kleinste Loesung: gleiche Gebote wie KB1a (kein neuer Preis), gleiche Deckel wie der Vorgang (3 offene je Kaeufer, Vorstandsrahmen, Kasse minus Reserviertes);
 * dazu die Liquiditaetsreserve der KI (`resolveSimulatedPlannerSpendableCash`, dieselbe Zahl wie beim Kauf im Fenster), damit der Wechsel nicht erst im Fenster an `insufficient_cash` scheitert.
 * Gebucht wird nie hier, sondern vom Vorgang im offenen Fenster. Ohne den Stempel (nur neue Spiele, Rueckweg `OLY_KI_ANGEBOTE=alt`) bleiben die Gebote ein Stand ohne Buchung.
 */
import { resolveSimulatedPlannerSpendableCash } from "@/lib/ai/ai-market-slot-plan-service";
import { kaeuferGebotAktiv } from "@/lib/ai/kaeufer-gebot";
import { istKiTeam } from "@/lib/ai/ki-merkliste";
import type { GameState, KiGebot } from "@/lib/data/olyDataTypes";
import { angebotLebt, angebotReserviert } from "@/lib/market/angebot-lesen";
import { angebotVorgangAktiv, fuehreAngeboteAus, legeAngebotAn } from "@/lib/market/angebot-vorgang";
import { kiAngeboteAktivFuer } from "@/lib/resolve/ki-angebote";
import type { PersistenceService } from "@/lib/persistence/types";

/** Kleinster Betrag eines Angebots (C); darunter lohnt kein Vorgang. */
export const KI_ANGEBOT_MIN_BETRAG = 0.1;

/** Gilt die Regel? Angebots-Vorgang, Kaeufer-Bewertung (liefert die Gebote) UND der eigene Stempel `kiAngebote` muessen „neu“ sein. */
export function kiAngeboteAktiv(gameState: GameState, matchdayId?: string | null): boolean {
  return angebotVorgangAktiv(gameState, matchdayId) && kaeuferGebotAktiv(gameState, matchdayId) && kiAngeboteAktivFuer(gameState, matchdayId);
}

export type KiAngebotAuslassung = "gebot_alt" | "kein_ki_team" | "nicht_zu_haben" | "schon_geboten" | "kasse_reicht_nicht" | "vorgang_lehnt_ab";

export type KiAngeboteErgebnis = {
  gameState: GameState;
  angelegt: number;
  /** Warum Gebote keine Angebote wurden (Anzahl je Grund), fuer Probe und Messung. */
  ausgelassen: Partial<Record<KiAngebotAuslassung, number>>;
};

/** Was das Team jetzt wirklich ausgeben darf: Liquiditaetsreserve der KI (wie beim Kauf im Fenster) minus alles, was in Vormerkungen und Angeboten schon festgehalten ist. */
function freiesBudget(gameState: GameState, teamId: string): number {
  const team = gameState.teams.find((eintrag) => eintrag.teamId === teamId);
  if (!team) return 0;
  const kader = gameState.rosters.filter((eintrag) => eintrag.teamId === teamId).length;
  const ausgebbar = resolveSimulatedPlannerSpendableCash({ gameState, teamId, teamCash: team.cash, simulatedRosterCount: kader });
  const vormerkungen = (gameState.seasonState.kaufVormerkungen ?? [])
    .filter((eintrag) => eintrag.teamId === teamId)
    .reduce((summe, eintrag) => summe + Math.max(0, eintrag.reserviert ?? 0), 0);
  return ausgebbar - vormerkungen - angebotReserviert(gameState, teamId);
}

function istFrisch(gameState: GameState, gebote: NonNullable<GameState["seasonState"]["kiGebote"]>): boolean {
  return gebote.seasonId === gameState.season.id && (gebote.matchdayId ?? null) === (gameState.matchdayState?.matchdayId ?? null);
}

/**
 * Legt aus den Geboten dieses Abschlusses Angebote an (rein, schreibt nichts). Je Gebot hoechstens ein Angebot; der Vorgang prueft Fenster, Kasse minus Reserviertes,
 * Vorstandsrahmen, 3 offene je Kaeufer und die Verkaufssperre. Ein Gebot, das schon in diesem Abschluss zu einem Angebot wurde, wird nicht doppelt gelegt.
 */
export function legeKiAngeboteAn(gameState: GameState): KiAngeboteErgebnis {
  const ausgelassen: KiAngeboteErgebnis["ausgelassen"] = {};
  const zaehle = (grund: KiAngebotAuslassung) => {
    ausgelassen[grund] = (ausgelassen[grund] ?? 0) + 1;
  };
  const gebote = gameState.seasonState.kiGebote;
  if (!kiAngeboteAktiv(gameState) || !gebote || !istFrisch(gameState, gebote)) return { gameState, angelegt: 0, ausgelassen };
  const jetzt = gameState.matchdayState?.matchdayId ?? null;
  let arbeit = gameState;
  let angelegt = 0;
  // Reihenfolge: je Team das staerkere Gebot zuerst (Nutzen), sonst nach Betrag; stabil nach Kennung.
  const geordnet: KiGebot[] = [...gebote.gebote].sort((a, b) => (a.teamId < b.teamId ? -1 : a.teamId > b.teamId ? 1 : b.betrag - a.betrag || (a.playerId < b.playerId ? -1 : 1)));
  for (const gebot of geordnet) {
    if (!istKiTeam(arbeit, gebot.teamId)) {
      zaehle("kein_ki_team");
      continue;
    }
    if (gebot.verfuegbarkeit === "nicht-zu-haben") {
      zaehle("nicht_zu_haben");
      continue;
    }
    const schon = (arbeit.seasonState.angebote ?? []).some(
      (eintrag) => eintrag.seasonId === arbeit.season.id && eintrag.kaeuferTeamId === gebot.teamId && eintrag.playerId === gebot.playerId && (eintrag.gestelltAm ?? null) === jetzt,
    );
    if (schon) {
      zaehle("schon_geboten");
      continue;
    }
    // Der Betrag darf die Liquiditaetsreserve nicht sprengen; bleibt weniger als das Gebot, wird das Gebot auf das Frei gedeckelt (nie ueber die eigene Zahlungsbereitschaft).
    const betrag = Math.min(gebot.betrag, Math.floor(freiesBudget(arbeit, gebot.teamId) * 100) / 100);
    if (!(betrag >= KI_ANGEBOT_MIN_BETRAG) || betrag + 1e-9 < gebot.richtpreis * 0.85) {
      // Unter dem Band des Verkaeufers (85 % des Richtpreises) waere es eine sichere Absage: gar nicht erst anlegen.
      zaehle("kasse_reicht_nicht");
      continue;
    }
    const ergebnis = legeAngebotAn(arbeit, { kaeuferTeamId: gebot.teamId, playerId: gebot.playerId, betrag, anbieterart: "ki", zahlungsbereitschaft: gebot.zahlungsbereitschaft });
    if (!ergebnis.ok) {
      zaehle("vorgang_lehnt_ab");
      continue;
    }
    arbeit = ergebnis.gameState;
    angelegt += 1;
  }
  return { gameState: arbeit, angelegt, ausgelassen };
}

/** Der Teil der Gebote, der noch offen ist, damit die Probe zeigt, wie viele von welcher Art lebten. */
export function kiAngeboteOffen(gameState: GameState): number {
  return (gameState.seasonState.angebote ?? []).filter((eintrag) => eintrag.seasonId === gameState.season.id && eintrag.anbieterart === "ki" && angebotLebt(eintrag)).length;
}

/**
 * Hook des Spieltagsabschlusses (vor `fuehreAngeboteAus`): legt die Angebote an und schreibt den Stand. Nie beim Klick; ohne Regel, ohne frische Gebote oder
 * ohne Angebot ein No-Op ohne Schreiben. Der Aufrufer faengt Fehler ab (ein Fehler kippt den bereits persistierten Spieltagswechsel nicht).
 */
export function fuehreKiAngeboteAn(input: { saveId: string; persistence: PersistenceService }): KiAngeboteErgebnis | null {
  const save = input.persistence.getSaveById(input.saveId);
  if (!save) return null;
  const ergebnis = legeKiAngeboteAn(save.gameState);
  if (ergebnis.angelegt === 0) return ergebnis;
  input.persistence.saveSingleplayerState(input.saveId, ergebnis.gameState, { status: save.status });
  return ergebnis;
}

/** Anlegen und gleich verwalten (Antwort der Verkaeufer-KI, Ausfuehrung im offenen Fenster): die zwei Schritte des Abschlusses in einem Aufruf, fuer Proben. */
export function fuehreKiAngeboteAnUndAus(input: { saveId: string; persistence: PersistenceService }) {
  const angelegt = fuehreKiAngeboteAn(input);
  const ausfuehrungen = fuehreAngeboteAus({ saveId: input.saveId, persistence: input.persistence, abschluss: true });
  return { angelegt, ausfuehrungen };
}
