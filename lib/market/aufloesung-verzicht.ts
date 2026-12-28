/**
 * AUFLOESEN MIT VERZICHT (28.12., Schritt 9 der Lebendigen Welt, Doku `docs/regeln/aufloesung-verzicht.md`). Teil `verzicht` der Spur Menschen.
 *
 * Chris 28.12.: 80 % Restgehalt bleibt der Standard. Verzicht nur, wenn er den Klub mag, aber nicht zufrieden ist oder kaum spielt, oder wenn er dringend
 * spielen will und ein neuer Klub wartet (dann hoechstens so viel, wie der neue ihm zahlt). Wer nur sauer ist, schenkt nichts. Zufriedene wollen nicht weg.
 *
 * EINE Funktion fuer Vorschau, Buchung, Spielerwunsch-Angebot und KI. Nichts wird gespeichert. Ein neuer Klub wird nur aus Daten gelesen, die es wirklich gibt
 * (Angebot, Vorvertrag, Auslandsangebot, KI-Gebot, Wunsch im Klub-Plan), nie erfunden. Der Browser kennt den Klub-Plan nicht: gebucht wird nur auf dem Server.
 */
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import type { GameState, Player, RosterEntry } from "@/lib/data/olyDataTypes";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { klubBuchVon, klubWert } from "@/lib/klub/klub-buch";
import { aufloesungsKostenFuer, marktAbgabeFuer, type AufloesungsKosten } from "@/lib/market/abgabe-aufloesung";
import { angebotLebt } from "@/lib/market/angebot-lesen";
import { vorvertragOffeneAngebote } from "@/lib/market/vorvertrag-lesen";
import { istVerletzt } from "@/lib/marketing/marketing-kontext";
import { resolveDissolutionWaiverShare } from "@/lib/morale/aufloesung-verzicht-anteil";
import { assessPlayerMorale } from "@/lib/morale/player-morale-service";
import { persoenlichkeitVon } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { aufloesungOhneMarktwertAktivFuer } from "@/lib/resolve/aufloesung-ohne-marktwert";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { vertragAufloesenAktivFuer } from "@/lib/resolve/vertrag-aufloesen";
import { gebuchteSpieltage } from "@/lib/schatten/auslands-moral";
import { spielerSagtJa } from "@/lib/wechsel/zwei-ja-spielstand";

export const VERZICHT_TEIL = "verzicht";

/** Alle Zahlen an einer Stelle (ungemessene Vorschlaege). */
export const VERZICHT_ZAHLEN = {
  /** Ab diesem Klub-Verhaeltnis "mag" er den Klub (Stufe Wohlgesonnen). */
  magKlubAb: 12,
  /** Treue (LOY) ab der auch ein neutrales Verhaeltnis nach einer Saison reicht. */
  treueAb: 63,
  unzufriedenUnter: 45,
  zufriedenAb: 60,
  /** Einsatzanteil darunter = "spielt kaum", ab so vielen gebuchten Spieltagen. */
  kaumAnteil: 0.25,
  kaumAbSpieltagen: 5,
  dringendEhrAb: 55,
  dringendBisAlter: 23,
  /** Moral-Abzug, wenn man das Angebot eines Spielers ablehnt, der den Klub mag (sonst gilt der volle Abzug). */
  ablehnAbzugMagKlub: 5,
} as const;

export type VerzichtLage = "mag_klub" | "will_spielen" | "nicht_sauer" | "sauer" | "zufrieden" | "abgelehnt";

export type Verzicht = {
  lage: VerzichtLage;
  /** Anteil der Abfindung, den er erlaesst (0 = kein Verzicht). */
  anteil: number;
  /** Nur "will_spielen": Gehalt je Saison beim wartenden Klub (Obergrenze des Verzichts). */
  neuesGehalt?: number;
  neuerKlub?: string;
  /** Seine Antwort, fuer das Fenster. */
  satz: string;
};

/** Gilt die Regel? Nur mit Teil `verzicht`, mit "Aufloesen geht immer" und ohne Verkaufserloes. */
export function verzichtAktiv(gameState: GameState): boolean {
  return menschenTeilAktiv(gameState, VERZICHT_TEIL) && vertragAufloesenAktivFuer(gameState) && aufloesungOhneMarktwertAktivFuer(gameState);
}

/** Anteil der Spieltage mit Einsatz; zu Saisonbeginn zaehlt die Vorsaison, ohne Daten `null`. */
function einsatzAnteil(gameState: GameState, playerId: string): number | null {
  const form = (gameState.playerFormState ?? []).find((z) => z.playerId === playerId);
  if (!form) return null;
  const gebucht = gebuchteSpieltage(gameState);
  if (form.lastSeasonId === gameState.season.id) return gebucht >= VERZICHT_ZAHLEN.kaumAbSpieltagen ? Math.min(1, form.appearances / gebucht) : null;
  const nummer = (id: string | null | undefined) => Number(/\d+/.exec(id ?? "")?.[0] ?? 0);
  const spieltage = gameState.season.matchdayIds?.length ?? 0;
  if (nummer(form.lastSeasonId) === nummer(gameState.season.id) - 1 && gebucht === 0 && spieltage > 0) return Math.min(1, form.appearances / spieltage);
  return null;
}

/** Ein Klub, der ihn wirklich will und bei dem er Ja sagen wuerde; `null` sonst. */
function wartenderKlub(gameState: GameState, teamId: string, player: Player): { name: string; gehalt: number } | null {
  const saison = gameState.season.id;
  const markt = resolvePlayerEconomyContract({ player, rosterEntry: null }).salary ?? 0;
  const teamName = new Map(gameState.teams.map((t) => [t.teamId, t.name] as const));
  const bekannt = new Map<string, { name: string; gehalt: number; inland: boolean }>();
  const merke = (id: string, gehalt: number | null | undefined, name?: string) => {
    if (id === teamId) return;
    const g = gehalt != null && gehalt > 0 ? gehalt : markt;
    const da = bekannt.get(id);
    if (g > 0 && (!da || g > da.gehalt)) bekannt.set(id, { name: name ?? teamName.get(id) ?? id, gehalt: g, inland: teamName.has(id) });
  };
  for (const a of gameState.seasonState.auslandsAngebotListe ?? []) {
    if (a.seasonId === saison && a.playerId === player.id && a.teamId === teamId && a.status === "offen") merke(a.kaeuferId, a.gehaltDort, a.kaeuferName);
  }
  for (const v of vorvertragOffeneAngebote(gameState, player.id)) merke(v.zielTeamId, v.gehalt, v.ausland?.name);
  for (const a of gameState.seasonState.angebote ?? []) {
    if (a.seasonId === saison && a.playerId === player.id && angebotLebt(a)) merke(a.kaeuferTeamId, null);
  }
  const gebote = gameState.seasonState.kiGebote;
  if (gebote?.seasonId === saison) for (const g of gebote.gebote) if (g.playerId === player.id) merke(g.teamId, null);
  for (const [id, plan] of Object.entries(gameState.seasonState.klubPlan ?? {})) {
    if (plan.seasonId !== saison) continue;
    // Nur wer jetzt zahlen kann: wer erst im Sommer Geld hat oder auf das Vertragsende wartet, wartet nicht auf eine Aufloesung.
    if (plan.wuensche.some((w) => w.playerId === player.id && (w.weg === "kasse" || w.weg === "raten"))) merke(id, null);
  }
  const sortiert = [...bekannt.entries()].sort((a, b) => b[1].gehalt - a[1].gehalt || a[0].localeCompare(b[0]));
  for (const [id, k] of sortiert) {
    if (!k.inland || spielerSagtJa(gameState, { playerId: player.id, teamId: id, gehaltNeu: k.gehalt, gehaltMarkt: markt })) return { name: k.name, gehalt: k.gehalt };
  }
  return null;
}

const nein = (lage: VerzichtLage, satz: string): Verzicht => ({ lage, anteil: 0, satz });

/** Seine Antwort auf "Verzichtest du auf etwas?". `moral` mitgeben, wenn die Anzeige sie schon hat. */
export function verzichtFuer(gameState: GameState, teamId: string, playerId: string, optionen: { moral?: number | null } = {}): Verzicht {
  const player = gameState.players.find((p) => p.id === playerId) ?? null;
  if (!player) return nein("nicht_sauer", "Er verzichtet auf nichts.");
  const log = (gameState.seasonState as { contractDissolutions?: Array<{ playerId: string; teamId: string; seasonId: string; decision: string }> }).contractDissolutions ?? [];
  const abgelehnt = log.some(
    (e) => e.playerId === playerId && e.teamId === teamId && e.seasonId === gameState.season.id && e.decision === "declined",
  );
  if (abgelehnt) return nein("abgelehnt", "Du hast sein Angebot abgelehnt. Diese Saison verzichtet er auf nichts.");
  const moral = optionen.moral ?? assessPlayerMorale({ gameState, playerId, teamId })?.morale ?? null;
  const anteilEinsatz = einsatzAnteil(gameState, playerId);
  const kaum = anteilEinsatz != null && anteilEinsatz < VERZICHT_ZAHLEN.kaumAnteil && !istVerletzt(gameState, playerId, teamId);
  const unzufrieden = moral != null && moral < VERZICHT_ZAHLEN.unzufriedenUnter;
  if (!kaum && moral != null && moral >= VERZICHT_ZAHLEN.zufriedenAb) return nein("zufrieden", "Er ist zufrieden und will nicht weg.");

  const paar = klubBuchVon(gameState)?.paare[playerId]?.[teamId] ?? null;
  const wert = paar ? klubWert(paar) : 0;
  const wesen = persoenlichkeitVon(player).werte;
  const magKlub = wert >= VERZICHT_ZAHLEN.magKlubAb || (wesen.LOY >= VERZICHT_ZAHLEN.treueAb && wert > 0 && (paar?.s ?? 0) >= 1);
  const alter = alterVonSpieler(gameState, playerId);
  const dringend = kaum && (wesen.EHR >= VERZICHT_ZAHLEN.dringendEhrAb || (alter != null && alter <= VERZICHT_ZAHLEN.dringendBisAlter) || unzufrieden);
  const anteil = resolveDissolutionWaiverShare({ player, morale: moral ?? VERZICHT_ZAHLEN.unzufriedenUnter, previouslyDeclined: false });

  const klub = dringend ? wartenderKlub(gameState, teamId, player) : null;
  const mag: Verzicht | null =
    magKlub && (kaum || unzufrieden)
      ? { lage: "mag_klub", anteil, satz: `Er hängt am Klub, ${kaum ? "spielt aber kaum" : "ist aber nicht zufrieden"}. Er kommt dir entgegen.` }
      : null;
  if (klub) {
    return { lage: "will_spielen", anteil, neuesGehalt: klub.gehalt, neuerKlub: klub.name, satz: `Er will spielen, und ${klub.name} wartet auf ihn. Er verzichtet, aber nicht mehr, als er dort verdient.` };
  }
  if (mag) return mag;
  if (moral != null && moral < VERZICHT_ZAHLEN.unzufriedenUnter && !magKlub) return nein("sauer", "Er ist sauer auf den Klub. Er schenkt dir nichts.");
  return nein("nicht_sauer", "Er sieht keinen Grund, auf etwas zu verzichten.");
}

export type KostenMitVerzicht = Required<AufloesungsKosten> & {
  /** Was nach dem Verzicht je Spielzeit wirklich faellig wird (Zahlweg und Raten). `jahre` bleibt der Standard. */
  zahlJahre: number[];
  verzicht?: { betrag: number; standard: number; satz: string; lage: VerzichtLage };
};

const runde = (x: number) => Number(x.toFixed(2));

/** DIE Kosten einer Aufloesung: der Standard (`aufloesungsKostenFuer`), minus Verzicht, wenn die Regel gilt. `null` ohne "Aufloesen geht immer". */
export function aufloesungMitVerzicht(
  gameState: GameState,
  rosterEntry: RosterEntry,
  optionen: { moral?: number | null } = {},
): KostenMitVerzicht | null {
  const kosten = aufloesungsKostenFuer(gameState, rosterEntry);
  if (!kosten) return null;
  if (!verzichtAktiv(gameState) || kosten.abfindung <= 0) return { ...kosten, zahlJahre: kosten.jahre };
  const v = verzichtFuer(gameState, rosterEntry.teamId, rosterEntry.playerId, optionen);
  const gehalt = Number(rosterEntry.salary) || 0;
  const zahlJahre = kosten.jahre.map((jahr, i) => {
    let erlass = jahr * v.anteil;
    if (v.neuesGehalt != null) {
      // Im ersten Jahr nur der Rest der Saison: der neue Klub zahlt ihm auch nur diesen Teil.
      const teil = i === 0 && gehalt > 0 && kosten.anteil > 0 ? Math.min(1, jahr / kosten.anteil / gehalt) : 1;
      erlass = Math.min(erlass, v.neuesGehalt * teil);
    }
    return runde(jahr - erlass);
  });
  const abfindung = runde(zahlJahre.reduce((a, x) => a + x, 0));
  return { ...kosten, abfindung, zahlJahre, verzicht: { betrag: runde(kosten.abfindung - abfindung), standard: kosten.abfindung, satz: v.satz, lage: v.lage } };
}

/** Die Abgabe ohne Kaeufer (`marktAbgabeFuer`) zum selben Betrag, den die Buchung nach seinem Verzicht zahlt; `null` = ein Verkauf. */
export function marktAbgabeMitVerzicht(gameState: GameState, rosterEntry: RosterEntry): AufloesungsKosten | null {
  const abgabe = marktAbgabeFuer(gameState, rosterEntry);
  return abgabe ? (aufloesungMitVerzicht(gameState, rosterEntry) ?? abgabe) : null;
}
