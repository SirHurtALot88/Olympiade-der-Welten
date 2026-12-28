/**
 * VERHANDLUNGSTISCH FÜR ANGEBOTE, Server (26.12., Stempel `angebotsTisch`, Doku `docs/regeln/angebots-tisch.md`).
 *
 * Kein zweites Rechenwerk: beim Kauf urteilt die vorhandene Verkäufer-KI (`antwortDerVerkaeuferKi`), Angebote laufen durch `legeAngebotAn` / `bessereAngebotNach`,
 * die Klauselwerte, Raten und Reservierungen sind die vorhandenen. Neu sind nur die sichtbare Geduld (Preis steht vorher fest), die vier Züge und der Tauschspieler.
 * Am Tisch sitzt nur eine KI als Gegenüber; Angebote zwischen zwei Menschen laufen wie bisher über das Postfach. Rein: `tischZug` gibt einen neuen Spielstand zurück.
 */
import { begrenzeForderung } from "@/lib/market/forderungs-obergrenze";
import { vertragslosHoechstpreis } from "@/lib/market/schnaeppchen-weiterverkauf";
import { gespraechGrund } from "@/lib/market/angebot-gespraech";
import { handschlagFuer } from "@/lib/market/handschlag";
import { zusageHindernis } from "@/lib/market/handschlag-pruefung";
import { wortbruchWarnung } from "@/lib/klub/klub-handel-lesen";
import type { AngebotKlauseln, AngebotTischStand, AngebotVorgangRecord, GameState, Player, RosterEntry } from "@/lib/data/olyDataTypes";
import { abloeseRatenBegrenzen, ersteRateSaisonFuerAngebot, verkaeuferKassenlage } from "@/lib/finance/abloese-raten";
import { istJeSpieltagSaison, spieltageDerSaison } from "@/lib/finance/finanzen-je-spieltag";
import { getPlayerPortraitMediaModel, getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import { gmPortraetPfadNachName } from "@/lib/foundation/gm-aussehen";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { marktwertAnzeigeFuerTeam } from "@/lib/marktwert/marktwert-sicht";
import { marktwertAnzeigeVon } from "@/lib/marktwert/marktwert-anzeige";
import { mitSpannenSaat } from "@/lib/resolve/spannen-saat";
import { scoutFundWissensStufe } from "@/lib/scouting/scout-auftraege";
import {
  kasseFreiFuerKauf,
  vorstandAbloeseFrei,
  ANGEBOT_FRIST_ABSCHLUESSE,
  ANGEBOT_MAX_VIELFACHES_MW,
  angebotVorgangAktiv,
  antwortDerVerkaeuferKi,
  antworteAlsVerkaeufer,
  bessereAngebotNach,
  einsatzBoniAktiv,
  kaufReserviertGesamt,
  kiAntwortetFuer,
  kiKaeuferBudget,
  kontextFuer,
  legeAngebotAn,
  preisFuerKaeufer,
  ratenFuerAngebot,
  verhandlungKlauselnAktiv,
  verhandlungSpielraumAktiv,
  verhandlungsWunschFuer,
} from "@/lib/market/angebot-vorgang";
import { angebotGrundText, angebotLebt, angeboteDerSaison, zahlweiseText } from "@/lib/market/angebot-lesen";
import { VERHANDLUNG, aufRaster, hash01, schreibeVerhandlungsStand, verhandlungsAbstand, verhandlungsStandFuer } from "@/lib/market/angebot-verhandlung";
import { vorliebeHinweis } from "@/lib/market/angebot-verhandlung-text";
import {
  TISCH,
  tischBetrag,
  tischFragePreis,
  tischKlauselWert,
  tischNeinFolge,
  tischPaketWert,
  tischPreis,
  type TischPaket,
  type TischRaten,
  type TischRichtung,
  type TischTausch,
  type TischWerte,
} from "@/lib/market/angebots-tisch";
import { istAuslandKlubId, sichtFuerSpieler, sichtFuerVerein, vereinsName } from "@/lib/market/ausland-direktkauf";
import { scoutPlanEinordnungFuer } from "@/lib/scouting/scout-plan-ansicht";
import { verkaeuferSicht } from "@/lib/market/ki-kaeufer";
import { bonusMaxFuer, klauselnBegrenzen, klauselWertWort } from "@/lib/market/klauseln";
import { klauselnWertFuer, rueckkaufPotenzialFuer } from "@/lib/market/klauseln-wert";
import { RUECKKAUF, rueckkaufAnteil, rueckkaufBegrenzen, rueckkaufSatz } from "@/lib/market/rueckkauf";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { klauselRueckkaufAktivFuer } from "@/lib/resolve/klausel-rueckkauf";
import { verschleiereWunsch } from "@/lib/market/richtpreis-nebel";
import { istUnverkaeuflich } from "@/lib/market/unverkaeuflich";
import { SPIELER_NEIN_W } from "@/lib/market/kaderrolle";
import { kaufAntwortDesSpielers } from "@/lib/market/transfermarkt-local-service";
import { frischVerlaengertGrund } from "@/lib/market/verlaengert-sperre";
import { mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";
import { angebotsTischAktivFuer } from "@/lib/resolve/angebots-tisch";
import { kartenPreis } from "@/lib/market/karten-preis";
import { istKiTeam } from "@/lib/ai/ki-merkliste";
import { mehrWechselAktivFuer } from "@/lib/resolve/mehr-wechsel";
import { kiOhneTauschAktivFuer } from "@/lib/resolve/ki-ohne-tausch";

const r2 = (wert: number) => Math.round(wert * 100) / 100;
const halbe = (wert: number) => Math.round(wert * 2) / 2;

export type TischZiel = { angebotId?: string | null; playerId?: string | null };

export type TischFrage = "zahlung" | "weiterverkauf" | "spielraum" | "tauschwunsch";

export type TischZugEingabe =
  | { art: "legen"; paket: TischPaket }
  | { art: "einschlagen" }
  | { art: "aufstehen" }
  | { art: "nachfragen"; frage: TischFrage }
  | { art: "druck" }
  | { art: "tausch_fragen"; playerId: string };

export type TischGrund =
  | "regel_aus"
  | "angebot_unbekannt"
  | "nicht_dein_angebot"
  | "kein_ki_gegenueber"
  | "nicht_mehr_offen"
  | "letztes_angebot"
  | "keine_punkte"
  | "schon_gefragt"
  | "nicht_verfuegbar"
  | string;

export type Lage = {
  richtung: TischRichtung;
  playerId: string;
  /** Ich. */
  meinTeamId: string;
  gegenueberTeamId: string;
  kaeuferTeamId: string;
  verkaeuferTeamId: string;
  angebot: AngebotVorgangRecord | null;
};

/** Sitzt für dieses Geschäft ein Tisch bereit? Nur neue Spiele, nur KI als Gegenüber. */
export function tischLage(gameState: GameState, meinTeamId: string, ziel: TischZiel): { ok: true; lage: Lage } | { ok: false; grund: TischGrund } {
  if (!angebotsTischAktivFuer(gameState) || !angebotVorgangAktiv(gameState) || !verhandlungSpielraumAktiv(gameState)) return { ok: false, grund: "regel_aus" };
  let angebot: AngebotVorgangRecord | null = null;
  if (ziel.angebotId) {
    angebot = angeboteDerSaison(gameState).find((e) => e.id === ziel.angebotId) ?? null;
    if (!angebot) return { ok: false, grund: "angebot_unbekannt" };
  } else if (ziel.playerId) {
    angebot = angeboteDerSaison(gameState).find((e) => e.playerId === ziel.playerId && e.kaeuferTeamId === meinTeamId && angebotLebt(e)) ?? null;
  }
  const playerId = angebot?.playerId ?? ziel.playerId ?? "";
  if (!playerId) return { ok: false, grund: "angebot_unbekannt" };
  // NEUES GESPRÄCH: dieselbe Antwort wie der Kaufweg, damit sich kein Tisch öffnet, an dem er Nein sagt.
  const nein = angebot ? null : gespraechGrund(gameState, meinTeamId, playerId);
  if (nein && nein !== "eigenes_team") return { ok: false, grund: nein };
  // HANDSCHLAG: der KI-Klub hat ihn schon zugesagt.
  const vergeben = handschlagFuer(gameState, playerId);
  if (vergeben && vergeben.id !== angebot?.id) return { ok: false, grund: "nicht_verfuegbar" };
  const sicht = sichtFuerSpieler(gameState, playerId);
  const besitzer = angebot?.verkaeuferTeamId ?? sicht.rosters.find((r) => r.playerId === playerId)?.teamId ?? "";
  if (!besitzer) return { ok: false, grund: "nicht_verfuegbar" };
  const kaeufer = angebot?.kaeuferTeamId ?? meinTeamId;
  if (kaeufer !== meinTeamId && besitzer !== meinTeamId) return { ok: false, grund: "nicht_dein_angebot" };
  const richtung: TischRichtung = besitzer === meinTeamId ? "verkauf" : "kauf";
  const gegenueber = richtung === "verkauf" ? kaeufer : besitzer;
  if (!kiAntwortetFuer(gameState, gegenueber)) return { ok: false, grund: "kein_ki_gegenueber" };
  if (richtung === "verkauf" && (!angebot || angebot.kiZahlung == null)) return { ok: false, grund: "nicht_verfuegbar" };
  return { ok: true, lage: { richtung, playerId, meinTeamId, gegenueberTeamId: gegenueber, kaeuferTeamId: kaeufer, verkaeuferTeamId: besitzer, angebot } };
}

/** Zeigt ein Angebot den Knopf „Verhandeln“? */
export function tischMoeglich(gameState: GameState, meinTeamId: string, ziel: TischZiel): boolean {
  const l = tischLage(gameState, meinTeamId, ziel);
  if (!l.ok) return false;
  const status = l.lage.angebot?.status;
  return !status || status === "offen" || status === "gegenforderung";
}

function eintragVon(gameState: GameState, teamId: string, playerId: string): RosterEntry | null {
  return sichtFuerVerein(gameState, teamId).rosters.find((r) => r.teamId === teamId && r.playerId === playerId) ?? null;
}

function spielerVon(gameState: GameState, playerId: string): Player | null {
  return gameState.players.find((p) => p.id === playerId) ?? null;
}

/** Sichtbarer Marktwert aus meiner Sicht: exakt oder die Mitte der Spanne (Scouting-Nebel). */
function marktwertSichtbar(gameState: GameState, teamId: string, spieler: Player): { von: number; bis: number; mitte: number } {
  const anzeige = marktwertAnzeigeFuerTeam(gameState, teamId, spieler);
  if (!anzeige) {
    const mw = r2(marktwertFuer(gameState, spieler));
    return { von: mw, bis: mw, mitte: mw };
  }
  return { von: anzeige.von, bis: anzeige.bis, mitte: r2((anzeige.von + anzeige.bis) / 2) };
}

/** Wer beim Tausch den Spieler bekommt. */
const empfaenger = (lage: Lage) => (lage.richtung === "verkauf" ? lage.meinTeamId : lage.gegenueberTeamId);

/** Anteil des Kaders der Gegenseite, der schwächer ist als dieser Spieler (0 bis 1). */
function schwaecherAnteil(gameState: GameState, lage: Lage, playerId: string): number {
  const wert = (id: string) => {
    const p = spielerVon(gameState, id);
    return p ? marktwertFuer(gameState, p) : 0;
  };
  const gegen = sichtFuerVerein(gameState, lage.gegenueberTeamId).rosters.filter((r) => r.teamId === lage.gegenueberTeamId).map((r) => wert(r.playerId));
  return gegen.length ? gegen.filter((w) => w < wert(playerId)).length / gegen.length : 0;
}

/**
 * So viel zählt ein Tauschspieler; genau diese Zahl wird gebucht.
 * Verkauf (sie geben ihn her): ihr Preis für ihn, wie beim normalen Kauf, mindestens `tauschFaktor` vom Marktwert. Sonst bekäme ich ihre Leute billiger als beim Kauf.
 * Kauf (ich gebe ihn her): nur so viel, wie sie ihn brauchen, von `tauschMindest` (haben genug bessere) bis `tauschFaktor` (wäre bei ihnen ganz oben).
 */
export function tauschWertFuer(gameState: GameState, lage: Lage, playerId: string): number {
  const spieler = spielerVon(gameState, playerId);
  if (!spieler) return 0;
  const marktwert = marktwertFuer(gameState, spieler);
  if (lage.richtung === "kauf") {
    const faktor = TISCH.tauschMindest + (TISCH.tauschFaktor - TISCH.tauschMindest) * schwaecherAnteil(gameState, lage, playerId);
    // Frisch vertragslos Geholte zählen auch als Tauschspieler nur, was sie gekostet haben (sonst läuft die Geldmaschine über den Tausch).
    return Math.max(0.5, Math.min(halbe(marktwert * faktor), vertragslosHoechstpreis(gameState, { teamId: lage.meinTeamId, playerId }) ?? Infinity));
  }
  const preis = preisFuerKaeufer(gameState, lage.meinTeamId, lage.gegenueberTeamId, playerId, null);
  return Math.max(0.5, halbe(Math.max(marktwert * TISCH.tauschFaktor, preis.ok ? preis.richtpreis : 0)));
}

/** Was die Auswahlliste nennt, BEVOR ich frage: bei fremden, nicht ausgescouteten Spielern nur „rund“ (Scouting-Nebel). Nach dem Ja steht der genaue Wert da. */
function tauschWertAnzeige(gameState: GameState, lage: Lage, playerId: string, gefragt: boolean): { wert: number; genau: boolean } {
  const wert = tauschWertFuer(gameState, lage, playerId);
  const spieler = spielerVon(gameState, playerId);
  if (gefragt || lage.richtung === "kauf" || !spieler) return { wert, genau: true };
  const anzeige = marktwertAnzeigeFuerTeam(gameState, lage.meinTeamId, spieler);
  if (!anzeige || anzeige.exakt || !(wert > 0)) return { wert, genau: true };
  // Eigene Saat: mit derselben wie beim Marktwert ließe sich aus „rund“ und dem genauen Wert nach dem Ja der wahre Marktwert zurückrechnen.
  const rund = marktwertAnzeigeVon(wert, mitSpannenSaat(gameState, `${playerId}|tausch`), { exakt: false, stufe: scoutFundWissensStufe(gameState, lage.meinTeamId, playerId), alter: alterVonSpieler(gameState as never, playerId) });
  return { wert: Math.max(0.5, halbe((rund.von + rund.bis) / 2)), genau: false };
}

/**
 * Kommt der Tauschspieler eines Angebots wirklich zu mir? Am Tisch ausgehandelt ja. Ein KI-Angebot traegt den Namen auch, wenn der
 * Kaeufer den Spieler nur abgibt, um Platz zu schaffen (`ki-tausch-ausfuehrung.ts`: bei OHNE TAUSCH nie, bei MEHR_WECHSEL nie an einen Menschen).
 */
function tauschKommtZuMir(gameState: GameState, meinTeamId: string, angebot: AngebotVorgangRecord): boolean {
  if (angebot.tisch?.tauschWert != null) return true;
  return !kiOhneTauschAktivFuer(gameState) && (!mehrWechselAktivFuer(gameState) || istKiTeam(gameState, meinTeamId));
}

/** Warum der Spieler nicht zu diesem Klub will, sonst `null`. */
export type WechselWille = (zielTeamId: string, playerId: string, preis: number) => string | null;

/** Die Wechselbereitschaft des normalen Kaufs (dieselbe Vorschau, dieselbe Schwelle wie im Spielergespräch). */
export function wechselWilleFuer(gameState: GameState, saveId: string): WechselWille {
  return (zielTeamId, playerId, preis) => {
    try {
      const antwort = kaufAntwortDesSpielers({ saveId, seasonId: gameState.season.id, teamId: zielTeamId, playerId, purchasePriceOverride: preis, purchasePriceOverrideReason: "angebot_vorgang" });
      if ((antwort.acceptanceScore ?? 100) < SPIELER_NEIN_W) return "will nicht wechseln";
      if (antwort.verdict === "reject_not_about_money") return "will nicht, am Geld liegt es nicht";
      return null;
    } catch {
      return "ein Wechsel geht gerade nicht";
    }
  };
}

/** Warum dieser Kandidat nicht wählbar ist (unverkäuflich oder er will nicht), sonst `null`. */
function tauschSperre(gameState: GameState, lage: Lage, kandidat: TischKandidat, will: WechselWille): string | null {
  return kandidat.gesperrt ?? will(empfaenger(lage), kandidat.playerId, tauschWertFuer(gameState, lage, kandidat.playerId));
}

function imLaufendenAngebot(gameState: GameState, playerId: string): boolean {
  return angeboteDerSaison(gameState).some((e) => angebotLebt(e) && (e.playerId === playerId || e.tauschAbgangPlayerId === playerId));
}

export type TischKandidat = { playerId: string; chance: number; grund: string; /** Unverkäuflich: die drei Besten ihres Klubs. */ gesperrt: string | null };

/**
 * Wer als Tauschspieler in Frage kommt: beim Verkauf aus dem Kader der Gegenseite (je wichtiger dort, desto seltener), beim Kauf aus meinem Kader
 * (je stärker im Vergleich zu ihrem, desto eher). Die Chance ist die Zahl, nach der auch gewürfelt wird.
 */
export function tauschKandidatenFuer(gameState: GameState, lage: Lage): TischKandidat[] {
  const geber = lage.richtung === "verkauf" ? lage.gegenueberTeamId : lage.meinTeamId;
  const sicht = sichtFuerVerein(gameState, geber);
  const kader = sicht.rosters.filter((r) => r.teamId === geber);
  const wert = (id: string) => {
    const p = spielerVon(gameState, id);
    return p ? marktwertFuer(gameState, p) : 0;
  };
  const sortiert = [...kader].sort((a, b) => wert(b.playerId) - wert(a.playerId));
  const einsaetze = new Map<string, number>(kader.map((r) => [r.playerId, spielerEinsaetze(gameState, r.playerId)]));
  const maxEinsaetze = Math.max(1, ...einsaetze.values());
  return sortiert
    .filter((r) => r.playerId !== lage.playerId && !istUnverkaeuflich(gameState, r.playerId) && !frischVerlaengertGrund(gameState, r.playerId) && !imLaufendenAngebot(gameState, r.playerId) && (r.contractLength ?? 0) > 0)
    .map((r) => {
      const platz = sortiert.indexOf(r);
      if (lage.richtung === "verkauf") {
        if (platz < TISCH.unverkaeuflichBeste) return { playerId: r.playerId, chance: 0, grund: "einer ihrer drei Besten, unverkäuflich", gesperrt: "einer ihrer drei Besten, unverkäuflich" };
        const rang = sortiert.length > 1 ? 1 - platz / (sortiert.length - 1) : 1;
        const wichtig = 0.6 * rang + 0.4 * ((einsaetze.get(r.playerId) ?? 0) / maxEinsaetze);
        const vertrag = (r.contractLength ?? 0) <= 1 ? 10 : (r.contractLength ?? 0) >= 4 ? -5 : 0;
        const chance = Math.round(Math.max(3, Math.min(97, 100 - 95 * Math.pow(wichtig, 0.8) + vertrag)));
        const grund = wichtig >= 0.75 ? "Leistungsträger, den geben sie ungern her" : (r.contractLength ?? 0) <= 1 ? "Vertrag läuft aus" : wichtig <= 0.35 ? "Ergänzung in ihrem Kader" : "fester Platz im Kader";
        return { playerId: r.playerId, chance, grund, gesperrt: null };
      }
      const schwaecher = schwaecherAnteil(gameState, lage, r.playerId);
      const chance = Math.round(Math.max(3, Math.min(95, 10 + 85 * schwaecher)));
      const grund = schwaecher >= 0.7 ? "wäre bei ihnen weit oben" : schwaecher >= 0.35 ? "würde ihren Kader ergänzen" : "davon haben sie genug bessere";
      return { playerId: r.playerId, chance, grund, gesperrt: null };
    });
}

function spielerEinsaetze(gameState: GameState, playerId: string): number {
  const stand = gameState.seasonState as unknown as { matchdayResults?: Array<{ seasonId?: string; playerResults?: Array<{ playerId?: string }> }> };
  let n = 0;
  for (const ergebnis of stand.matchdayResults ?? []) {
    if (ergebnis.seasonId && ergebnis.seasonId !== gameState.season.id) continue;
    for (const p of ergebnis.playerResults ?? []) if (p.playerId === playerId) n += 1;
  }
  return n;
}

/** Sofortwert eines Gebots für die Gegenseite (dieselbe Rechnung wie beim Urteil). */
function barwert(gameState: GameState, lage: Lage, gebot: { betrag: number; sofort?: number | null; raten?: number | null }, satz: number, kassenLage: ReturnType<typeof verkaeuferKassenlage>): number {
  const b = abloeseRatenBegrenzen(gebot.raten, gebot.sofort, gebot.betrag);
  if (b.raten === 0) return r2(gebot.betrag);
  return r2(verhandlungsAbstand(gameState, { betrag: gebot.betrag, sofort: b.sofort, raten: b.raten, richtpreis: Math.max(0.5, gebot.betrag), lage: kassenLage, satz, ersteRateSaison: ersteRateSaisonFuerAngebot(gameState) }).barwert);
}

/** Kassenlage und Abzinsungssatz der Gegenseite für diesen Tisch (Kauf: der Verkäufer, Verkauf: der Käufer). */
function gegenSicht(gameState: GameState, lage: Lage) {
  const sicht = verkaeuferSicht(gameState, lage.gegenueberTeamId);
  if (lage.richtung === "kauf") {
    const preis = preisFuerKaeufer(gameState, lage.kaeuferTeamId, lage.verkaeuferTeamId, lage.playerId, null);
    if (preis.ok) {
      const kontext = kontextFuer(gameState, { kaeuferTeamId: lage.kaeuferTeamId, verkaeuferTeamId: lage.verkaeuferTeamId, playerId: lage.playerId }, preis);
      return { lage: kontext.lage, satz: kontext.satz, vorliebe: kontext.vorliebe, kontext, richtpreis: preis.richtpreis };
    }
  }
  return { lage: sicht.lage, satz: sicht.satz, vorliebe: sicht.vorliebe, kontext: null, richtpreis: null as number | null };
}

/** Gehaltszuschuss: nur beim Kauf, nur bei Gehalt je Spieltag und solange vom Wechsel noch Spieltage bleiben. */
export function zuschussLage(gameState: GameState, lage: Lage): { jeSpieltag: number; spieltage: number } | null {
  if (lage.richtung !== "kauf" || !istJeSpieltagSaison(gameState)) return null;
  const roster = eintragVon(gameState, lage.verkaeuferTeamId, lage.playerId);
  const tage = spieltageDerSaison(gameState);
  const gesamt = Array.isArray(tage) ? tage.length : Number(tage);
  const mitte = mittelSpieltagNummer(gameState);
  const jetzt = Number(gameState.season.currentMatchday) || 0;
  if (!roster || !gesamt || mitte == null || jetzt > mitte) return null;
  const rest = gesamt - mitte;
  if (rest <= 0) return null;
  return { jeSpieltag: r2(((roster.salary ?? 0) * TISCH.zuschussAnteil) / gesamt), spieltage: rest };
}

export function tischWerte(gameState: GameState, lage: Lage, bezug: number): TischWerte {
  const sicht = gegenSicht(gameState, lage);
  const faktor = (raten: TischRaten) =>
    raten === 0 ? 1 : r2(barwert(gameState, lage, { betrag: 120, sofort: 120 / (raten + 1), raten }, sicht.satz, sicht.lage) / 120 * 1000) / 1000;
  const ratenErlaubt = ratenFuerAngebot(gameState, 120, 1, 60).raten > 0;
  const klauselnErlaubt = verhandlungKlauselnAktiv(gameState);
  const spieler = spielerVon(gameState, lage.playerId);
  const bonusMax = klauselnErlaubt && spieler ? bonusMaxFuer(marktwertFuer(gameState, spieler)) : 0;
  const ref = Math.max(0.5, bezug);
  const wvWert = klauselnErlaubt ? klauselnWertFuer(gameState, { playerId: lage.playerId, kaeuferTeamId: lage.kaeuferTeamId, betrag: ref, klauseln: { weiterverkaufProzent: 30 } }).weiterverkauf : 0;
  const bonusWert = bonusMax > 0 ? klauselnWertFuer(gameState, { playerId: lage.playerId, kaeuferTeamId: lage.kaeuferTeamId, betrag: ref, klauseln: { einsatzBonus: { einsaetze: TISCH.bonusEinsaetze, betrag: bonusMax } } }).bonus : 0;
  const zuschuss = zuschussLage(gameState, lage);
  return {
    ratenFaktor: [1, faktor(1), faktor(2)],
    wvJeProzent: wvWert / 30,
    bonusJeC: bonusMax > 0 ? bonusWert / bonusMax : 0,
    klauselMax: r2(ref * 0.25),
    zuschussWert: zuschuss ? r2(zuschuss.jeSpieltag * zuschuss.spieltage) : 0,
    bonusMax,
    ratenErlaubt,
    klauselnErlaubt,
    rueckkaufPotenzial: klauselnErlaubt && klauselRueckkaufAktivFuer(gameState) && !istAuslandKlubId(lage.kaeuferTeamId) && !istAuslandKlubId(lage.verkaeuferTeamId) ? rueckkaufPotenzialFuer(gameState, lage.playerId) : null,
  };
}

/** Verlangt dieser KI-Klub beim Verkauf selbst ein Rückkaufrecht? Ja, bei einem Talent (jung, viel Luft nach oben). */
function kiVerlangtRueckkauf(gameState: GameState, lage: Lage, werte: TischWerte): boolean {
  if (lage.richtung !== "kauf" || (werte.rueckkaufPotenzial ?? 0) < RUECKKAUF.talentPotenzial) return false;
  const alter = alterVonSpieler(gameState, lage.playerId);
  return alter == null || alter <= RUECKKAUF.talentAlter;
}

/** Ihr aktuelles Angebot bzw. ihre Forderung in Zahlen (Gesamt, Sofort, Raten). */
function ihrGebot(gameState: GameState, lage: Lage): { betrag: number; sofort: number | null; raten: number | null } | null {
  const a = lage.angebot;
  if (!a) return null;
  if (lage.richtung === "verkauf") return { betrag: a.betrag, sofort: a.sofort ?? null, raten: a.raten ?? null };
  if (a.status === "gegenforderung" && a.gegenBetrag != null) return { betrag: a.gegenBetrag, sofort: a.gegenSofort ?? null, raten: a.gegenRaten ?? null };
  return null;
}

/** Die Forderung der Gegenseite vor dem ersten Gebot beim Kauf: ihr Wunschpreis, wie ich ihn sehe (Nebel). */
function wunschWert(gameState: GameState, lage: Lage): number | null {
  const wunsch = verschleiereWunsch(gameState, lage.meinTeamId, lage.playerId, verhandlungsWunschFuer(gameState, lage.meinTeamId, lage.playerId, null));
  const wert = wunsch.ok ? wunsch.richtpreis : null;
  // Ausgeschrieben: `verschleiereWunsch` hat den Kartenpreis schon eingerechnet; ohne Wunsch (Absagegrund) gilt er allein.
  return wert ?? kartenPreis(gameState, lage.verkaeuferTeamId, lage.playerId);
}

function startStand(gameState: GameState, lage: Lage): AngebotTischStand | null {
  const sicht = gegenSicht(gameState, lage);
  const gebot = ihrGebot(gameState, lage);
  let ihr: number | null = null;
  if (gebot) {
    ihr = barwert(gameState, lage, gebot, sicht.satz, sicht.lage);
    if (lage.richtung === "verkauf" && lage.angebot?.klauseln) {
      const k = klauselnWertFuer(gameState, { playerId: lage.playerId, kaeuferTeamId: lage.kaeuferTeamId, betrag: lage.angebot.betrag, klauseln: lage.angebot.klauseln }).summe;
      ihr = r2(ihr + Math.min(k, ihr * 0.25));
    }
  } else {
    ihr = wunschWert(gameState, lage);
  }
  if (ihr == null) return null;
  const stand = verhandlungsStandFuer(gameState, lage.kaeuferTeamId, lage.verkaeuferTeamId);
  const punkte = lage.richtung === "verkauf" ? TISCH.punkte : Math.max(1, Math.min(TISCH.punkte, Math.floor(stand.geduld / TISCH.geduldJePunkt)));
  return {
    richtung: lage.richtung,
    punkte,
    runde: 1,
    ihr,
    start: ihr,
    letzterWert: null,
    letztes: Boolean(lage.richtung === "kauf" && lage.angebot?.letztes),
    fragen: 0,
    gefragtRunde: 0,
    weiss: [],
    druck: false,
    druckPlus: 0,
    nein: [],
    ja: [],
    zuschussAnteil: 0,
    log: [{ runde: 0, mein: null, ihr }],
    spruch:
      (lage.richtung === "verkauf" ? `Wir haben unser Angebot auf den Tisch gelegt. Was sagt ihr?` : gebot ? `Unter dem, was wir verlangen, wird es schwer.` : `Wir hören uns an, was ihr zahlen wollt.`) +
      (kiVerlangtRueckkauf(gameState, lage, tischWerte(gameState, lage, ihr)) ? ` Ein Talent geben wir nicht ohne Weiteres her: mit Rückkaufrecht reden wir leichter.` : ""),
    ausgang: null,
  };
}

function standVon(gameState: GameState, lage: Lage): AngebotTischStand | null {
  return lage.angebot?.tisch ?? startStand(gameState, lage);
}

/** Alles, was der Tisch anzeigt. Werte der Gegenseite nur als Ergebnis, nie ihr Limit. */
export function tischAnsicht(gameState: GameState, meinTeamId: string, ziel: TischZiel, will: WechselWille) {
  const gefunden = tischLage(gameState, meinTeamId, ziel);
  if (!gefunden.ok) return { ok: false as const, grund: gefunden.grund };
  const lage = gefunden.lage;
  const spieler = spielerVon(gameState, lage.playerId);
  const stand = standVon(gameState, lage);
  if (!spieler || !stand) return { ok: false as const, grund: "nicht_verfuegbar" };
  const roster = eintragVon(gameState, lage.verkaeuferTeamId, lage.playerId);
  const werte = tischWerte(gameState, lage, stand.ihr);
  const gebot = ihrGebot(gameState, lage);
  const person = (id: string) => {
    const p = spielerVon(gameState, id)!;
    const mw = marktwertSichtbar(gameState, meinTeamId, p);
    const r = eintragVon(gameState, lage.verkaeuferTeamId, id) ?? eintragVon(gameState, lage.kaeuferTeamId, id);
    return {
      playerId: id,
      name: p.name,
      portrait: getPlayerPortraitMediaModel(p).previewSrc ?? null,
      klasse: (p as { className?: string | null }).className ?? null,
      mwVon: mw.von,
      mwBis: mw.bis,
      vertrag: r?.contractLength ?? null,
      // Scouting-Nebel: das Gehalt fremder Spieler bleibt verdeckt, wie im Profil.
      gehalt: r?.teamId === meinTeamId ? (r.salary ?? null) : null,
    };
  };
  const team = (id: string) => {
    const t = sichtFuerVerein(gameState, id).teams.find((x) => x.teamId === id);
    const gm = getTeamGeneralManager(gameState, id)?.profile.name ?? null;
    return { teamId: id, name: vereinsName(gameState, id), logo: getTeamLogoBrowserUrl(id, t?.logoPath) ?? null, kurz: t?.shortCode ?? id, gm, gmBild: gmPortraetPfadNachName(gm) };
  };
  const bieter =
    lage.richtung === "verkauf"
      ? angeboteDerSaison(gameState)
          .filter((e) => e.playerId === lage.playerId && e.verkaeuferTeamId === meinTeamId && angebotLebt(e) && e.kiZahlung != null)
          .map((e) => ({ angebotId: e.id, team: team(e.kaeuferTeamId), betrag: e.betrag }))
      : [];
  const kandidaten = tauschKandidatenFuer(gameState, lage).map((k) => {
    const gesperrt = tauschSperre(gameState, lage, k, will);
    const anzeige = tauschWertAnzeige(gameState, lage, k.playerId, stand.ja.includes(k.playerId));
    return { ...k, gesperrt, chance: gesperrt ? 0 : k.chance, grund: gesperrt ?? k.grund, ...person(k.playerId), wert: anzeige.wert, wertGenau: anzeige.genau };
  });
  const angebot = lage.angebot;
  const ausgang = stand.ausgang ?? (angebot && angebot.status === "angenommen" ? "einig" : null);
  const geschlossen = angebot != null && !angebotLebt(angebot);
  return {
    ok: true as const,
    ansicht: {
      angebotId: angebot?.id ?? null,
      richtung: lage.richtung,
      spieler: person(lage.playerId),
      einordnung: (() => {
        try {
          const e = scoutPlanEinordnungFuer(gameState, meinTeamId, spieler);
          return { staerke: e.staerke, potenzial: e.potenzial };
        } catch {
          return { staerke: null, potenzial: null };
        }
      })(),
      ich: team(meinTeamId),
      gegen: team(lage.gegenueberTeamId),
      vertragslaufzeit: roster?.contractLength ?? null,
      stand,
      ausgang,
      geschlossen,
      grundText: geschlossen ? angebotGrundText(angebot?.grund) : null,
      ihrText: gebot ? zahlweiseText({ betrag: gebot.betrag, sofort: gebot.sofort ?? gebot.betrag, raten: gebot.raten ?? 0 }, (wert) => new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 }).format(wert)) : null,
      ihrBetrag: gebot?.betrag ?? null,
      ihrRaten: gebot?.raten ?? 0,
      ihrKlauseln: lage.richtung === "verkauf" ? (angebot?.klauseln ?? null) : null,
      ihrRueckkauf: lage.richtung === "kauf" ? (angebot?.gegenRueckkauf ?? null) : null,
      ihrTausch: lage.richtung === "verkauf" && angebot?.tauschAbgangPlayerId && tauschKommtZuMir(gameState, meinTeamId, angebot) ? { ...person(angebot.tauschAbgangPlayerId), wert: stand.tauschWert ?? 0 } : null,
      meinPaket: angebot && lage.richtung === "kauf" ? { betrag: angebot.betrag, raten: angebot.raten ?? 0, klauseln: angebot.klauseln ?? null, tausch: angebot.tauschAbgangPlayerId ?? null } : null,
      werte,
      bieter,
      kandidaten,
      zuschuss: zuschussLage(gameState, lage) != null,
      kasseFrei: kasseFreiFuerKauf(gameState, meinTeamId, lage.richtung === "kauf" && angebot && angebotLebt(angebot) ? angebot.reserviert : 0),
      /** So viel gibt der Vorstand in dieser Saison für die Ablöse frei; `null` ohne Deckel oder beim Verkauf. */
      vorstandFrei: lage.richtung === "kauf" ? vorstandAbloeseFrei(gameState, meinTeamId) : null,
      gefragt: stand.gefragtRunde === stand.runde,
      fragePreis: tischFragePreis(stand.fragen),
      warnung: wortbruchWarnung(gameState, meinTeamId, lage.gegenueberTeamId, lage.playerId, lage.richtung),
    },
  };
}

export type TischAnsicht = Extract<ReturnType<typeof tischAnsicht>, { ok: true }>["ansicht"];

export type TischZugErgebnis = { ok: true; gameState: GameState; angebotId: string | null } | { ok: false; grund: TischGrund };

function ersetze(gameState: GameState, neu: AngebotVorgangRecord): GameState {
  const liste = gameState.seasonState.angebote ?? [];
  return { ...gameState, seasonState: { ...gameState.seasonState, angebote: liste.map((e) => (e.id === neu.id ? neu : e)) } };
}

function jetzt(gameState: GameState): string | null {
  return gameState.matchdayState?.matchdayId ?? null;
}

function mitGeduld(gameState: GameState, lage: Lage, punkte: number, sperre: number | null = null): GameState {
  return schreibeVerhandlungsStand(gameState, lage.kaeuferTeamId, lage.verkaeuferTeamId, { geduld: punkte * TISCH.geduldJePunkt, sperreSpieltage: sperre });
}

/** Platzen: Angebot weg, Geduld auf den Rest nach Abbruch, Sperre wie beim Abbruch. */
function platzen(gameState: GameState, lage: Lage, angebot: AngebotVorgangRecord, stand: AngebotTischStand): GameState {
  const neu: AngebotVorgangRecord = { ...angebot, status: "abgelehnt", grund: "tisch_geplatzt", reserviert: 0, aktualisiertAm: jetzt(gameState), tisch: { ...stand, punkte: 0, ausgang: "geplatzt", spruch: "Wir stehen auf. So wird das nichts." } };
  return schreibeVerhandlungsStand(ersetze(gameState, neu), lage.kaeuferTeamId, lage.verkaeuferTeamId, { geduld: VERHANDLUNG.geduldNachAbbruch, sperreSpieltage: VERHANDLUNG.sperreSpieltageAbbruch });
}

/** Handschlag beim Verkauf: andere Angebote für denselben Spieler fallen weg. */
function andereAbsagen(gameState: GameState, lage: Lage, angebotId: string): GameState {
  const liste = gameState.seasonState.angebote ?? [];
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      angebote: liste.map((e) => (e.id !== angebotId && e.playerId === lage.playerId && e.seasonId === gameState.season.id && angebotLebt(e) && e.status !== "angenommen" ? { ...e, status: "abgelehnt" as const, grund: "ueberboten", reserviert: 0, aktualisiertAm: jetzt(gameState) } : e)),
    },
  };
}

/** Bringt das Paket in die erlaubte Form; der Wert des Tauschspielers kommt immer vom Server. */
function paketPruefen(gameState: GameState, lage: Lage, stand: AngebotTischStand, werte: TischWerte, roh: TischPaket): TischPaket {
  const tauschId = roh.tausch?.playerId ?? null;
  const tausch: TischTausch | null = tauschId && stand.ja.includes(tauschId) && tauschKandidatenFuer(gameState, lage).some((k) => k.playerId === tauschId && !k.gesperrt) ? { playerId: tauschId, wert: tauschWertFuer(gameState, lage, tauschId) } : null;
  const spieler = spielerVon(gameState, lage.playerId);
  const hoechstens = spieler ? Math.max(1, marktwertFuer(gameState, spieler)) * ANGEBOT_MAX_VIELFACHES_MW : 1e6;
  // Beim Kauf zahlt nie der andere Klub drauf: der Tauschspieler senkt höchstens meinen Barbetrag auf null.
  const untergrenze = tausch ? (lage.richtung === "kauf" ? 0 : -tausch.wert + 0.5) : 0.5;
  const abloese = halbe(Math.max(untergrenze, Math.min(hoechstens - (tausch?.wert ?? 0), Number(roh.abloese) || 0)));
  const raten = werte.ratenErlaubt && abloese > 0 ? (([0, 1, 2] as const).find((n) => n === roh.raten) ?? 0) : 0;
  const weiterverkauf = werte.klauselnErlaubt ? Math.max(0, Math.min(30, Math.round((Number(roh.weiterverkauf) || 0) / 5) * 5)) : 0;
  const bonus = Math.max(0, Math.min(werte.bonusMax, halbe(Number(roh.bonus) || 0)));
  const rueckkauf = werte.rueckkaufPotenzial != null ? rueckkaufBegrenzen(roh.rueckkauf) : null;
  return { abloese, raten, weiterverkauf, bonus, zuschuss: Boolean(roh.zuschuss) && werte.zuschussWert > 0, tausch, ...(rueckkauf ? { rueckkauf } : {}) };
}

function klauselnAus(gameState: GameState, lage: Lage, paket: TischPaket): AngebotKlauseln | null {
  const spieler = spielerVon(gameState, lage.playerId);
  if (!spieler) return null;
  return klauselnBegrenzen(
    {
      ...(paket.weiterverkauf > 0 ? { weiterverkaufProzent: paket.weiterverkauf } : {}),
      ...(paket.bonus > 0 ? { einsatzBonus: { einsaetze: TISCH.bonusEinsaetze, betrag: paket.bonus } } : {}),
      ...(paket.rueckkauf ? { rueckkauf: paket.rueckkauf } : {}),
    },
    marktwertFuer(gameState, spieler),
    einsatzBoniAktiv(gameState),
    klauselRueckkaufAktivFuer(gameState),
  );
}

/** Reserviert beim Käufer nur das Bargeld dieser Saison: der Tauschspieler zahlt seinen Teil selbst. */
function reserve(gameState: GameState, betrag: number, raten: number, sofort: number, tauschWert: number): number {
  return Math.max(0, r2(ratenFuerAngebot(gameState, betrag, raten, sofort).dieseSaison - tauschWert));
}

function legenVerkauf(gameState: GameState, lage: Lage, stand: AngebotTischStand, paket: TischPaket, werte: TischWerte): TischZugErgebnis {
  const angebot = lage.angebot!;
  const meinWert = tischPaketWert(paket, werte, "verkauf");
  const preis = tischPreis("verkauf", meinWert, stand.ihr, stand.letzterWert);
  const zb = Math.max(angebot.kiZahlung ?? 0, angebot.kiLernGrenze ?? 0);
  const stufe = TISCH.verkaufStufen[Math.min(TISCH.verkaufStufen.length - 1, stand.runde - 1)]!;
  const limit = r2(stand.start + Math.max(0, zb - stand.start) * stufe + stand.druckPlus);
  const gebot = tischBetrag(paket);
  const tauschWert = paket.tausch?.wert ?? 0;
  const budget = kiKaeuferBudget(gameState, lage.kaeuferTeamId, angebot.reserviert);
  // Was er schon zurückgelegt hat, kann er immer zahlen; darüber entscheidet sein heutiger Kaufrahmen.
  const bezahlbar = (betrag: number, raten: number, sofort: number) => reserve(gameState, betrag, raten, sofort, tauschWert) <= Math.max(angebot.reserviert, Math.min(budget.kasseFrei, budget.jahresRahmen)) + 1e-9;
  const basis: AngebotVorgangRecord = { ...angebot, fristAbschluesse: ANGEBOT_FRIST_ABSCHLUESSE, aktualisiertAm: jetzt(gameState) };

  const mitPaket = (g: { betrag: number; sofort: number; raten: number }, p: TischPaket): AngebotVorgangRecord => ({
    ...basis,
    betrag: g.betrag,
    sofort: g.raten > 0 ? g.sofort : null,
    raten: g.raten > 0 ? g.raten : null,
    klauseln: klauselnAus(gameState, lage, p),
    tauschAbgangPlayerId: p.tausch?.playerId ?? null,
    reserviert: reserve(gameState, g.betrag, g.raten, g.sofort, p.tausch?.wert ?? 0),
  });
  const mitWert = (p: TischPaket) => ({ tauschWert: p.tausch?.wert ?? null });

  if ((preis.preis === 0 || meinWert <= limit + 1e-9) && bezahlbar(gebot.betrag, gebot.raten, gebot.sofort)) {
    const einig: AngebotVorgangRecord = { ...mitPaket(gebot, paket), status: "angenommen", grund: null, tisch: { ...stand, ...mitWert(paket), letzterWert: meinWert, ihr: meinWert, ausgang: "einig", spruch: "Abgemacht. Hand drauf.", log: [...stand.log, { runde: stand.runde, mein: meinWert, ihr: meinWert }] } };
    const hindert = handschlagGrund(ersetze(gameState, einig), einig, lage.richtung);
    if (hindert) return { ok: false, grund: hindert };
    const nach = andereAbsagen(ersetze(gameState, einig), lage, angebot.id);
    return { ok: true, angebotId: angebot.id, gameState: mitGeduld(nach, lage, stand.punkte) };
  }

  const folge = tischNeinFolge(stand.punkte, preis);
  const punkte = Math.max(0, stand.punkte - preis.preis);
  if (folge === "geplatzt") return { ok: true, angebotId: angebot.id, gameState: platzen(gameState, lage, angebot, { ...stand, letzterWert: meinWert }) };

  // Ihr Gegenangebot: halber Weg zum kleineren aus Limit und Forderung, in meiner Zahlweise, nie schlechter als vorher.
  const ziel = Math.max(stand.ihr, r2(stand.ihr + 0.5 * (Math.min(limit, meinWert) - stand.ihr)));
  const klauselWert = tischKlauselWert(paket, werte);
  const faktor = werte.ratenFaktor[paket.raten];
  let bar = halbe(Math.floor(((ziel - klauselWert - tauschWert) / faktor) * 2) / 2);
  bar = Math.max(paket.tausch ? -tauschWert + 0.5 : 0.5, bar);
  let gegenPaket: TischPaket = { ...paket, abloese: bar, raten: bar > 0 ? paket.raten : 0, zuschuss: false };
  let gegen = tischBetrag(gegenPaket);
  let wert = tischPaketWert(gegenPaket, werte, "verkauf");
  let neu = mitPaket(gegen, gegenPaket);
  if (wert < stand.ihr - 1e-9 || !bezahlbar(gegen.betrag, gegen.raten, gegen.sofort)) {
    // Sie bleiben beim vorigen Angebot.
    neu = basis;
    wert = stand.ihr;
    gegenPaket = { ...paket, tausch: angebot.tauschAbgangPlayerId ? { playerId: angebot.tauschAbgangPlayerId, wert: stand.tauschWert ?? 0 } : null };
    gegen = { betrag: angebot.betrag, sofort: angebot.sofort ?? angebot.betrag, raten: angebot.raten ?? 0 };
  }
  const letztes = folge === "letztes";
  const spruch = letztes
    ? "Das ist unser letztes Angebot. Schlag ein oder lass es."
    : wert > stand.ihr + 0.05
      ? "Wir legen etwas nach, aber so weit wie du wollen wir nicht."
      : preis.stur
        ? "Du bewegst dich nicht, wir auch nicht."
        : "Mehr ist gerade nicht drin.";
  const tisch: AngebotTischStand = { ...stand, ...mitWert(gegenPaket), punkte, runde: stand.runde + 1, ihr: wert, letzterWert: meinWert, letztes, spruch, log: [...stand.log, { runde: stand.runde, mein: meinWert, ihr: wert }] };
  return { ok: true, angebotId: angebot.id, gameState: mitGeduld(ersetze(gameState, { ...neu, status: "offen", tisch }), lage, punkte) };
}

function legenKauf(gameState: GameState, lage: Lage, stand: AngebotTischStand, paket: TischPaket, werte: TischWerte): TischZugErgebnis {
  const meinWert = tischPaketWert(paket, werte, "kauf");
  const preis = tischPreis("kauf", meinWert, stand.ihr, stand.letzterWert);
  const tauschWert = paket.tausch?.wert ?? 0;
  const gebot = tischBetrag(paket);
  const klauseln = klauselnAus(gameState, lage, paket);
  const bar = Math.max(0.5, paket.abloese);
  const barSofort = gebot.raten > 0 ? r2(gebot.sofort - tauschWert) : bar;
  const eingabe = { betrag: bar, raten: gebot.raten, sofort: barSofort, klauseln };
  const vorher = lage.angebot;
  let grund: string | null = null;
  let arbeit = gameState;
  let angebot: AngebotVorgangRecord;
  if (!vorher) {
    const angelegt = legeAngebotAn(gameState, { kaeuferTeamId: lage.kaeuferTeamId, playerId: lage.playerId, anbieterart: "mensch", ...eingabe });
    if (!angelegt.ok) return { ok: false, grund: angelegt.grund };
    arbeit = angelegt.gameState;
    angebot = angelegt.angebot;
  } else if (vorher.status === "gegenforderung") {
    const besser = bessereAngebotNach(gameState, lage.kaeuferTeamId, vorher.id, eingabe);
    if (!besser.ok) return { ok: false, grund: besser.grund };
    arbeit = besser.gameState;
    angebot = besser.angebot;
  } else if (vorher.status === "offen") {
    const frei = kaufFrei(gameState, lage.kaeuferTeamId, vorher.reserviert);
    if (ratenFuerAngebot(gameState, bar, gebot.raten, barSofort).dieseSaison > frei + 1e-9) return { ok: false, grund: "budget_reicht_nicht" };
    angebot = { ...vorher, klauseln };
  } else {
    return { ok: false, grund: "nicht_mehr_offen" };
  }
  angebot = {
    ...angebot,
    betrag: gebot.betrag,
    sofort: gebot.raten > 0 ? gebot.sofort : null,
    raten: gebot.raten > 0 ? gebot.raten : null,
    tauschAbgangPlayerId: paket.tausch?.playerId ?? null,
    reserviert: reserve(gameState, gebot.betrag, gebot.raten, gebot.sofort, tauschWert),
    fristAbschluesse: ANGEBOT_FRIST_ABSCHLUESSE,
    status: "offen",
    gegenRueckkauf: null,
    aktualisiertAm: jetzt(gameState),
  };
  arbeit = ersetze(mitGeduld(arbeit, lage, stand.punkte), angebot);

  // Der Zuschuss kostet den Verkäufer Geld: sein Urteil sieht das Gebot um diesen Betrag kleiner.
  const abzug = paket.zuschuss ? werte.zuschussWert : 0;
  const fuerUrteil = abzug > 0 ? { ...angebot, betrag: Math.max(0.5, r2(angebot.betrag - abzug)), sofort: angebot.sofort != null ? Math.max(0, r2(angebot.sofort - abzug)) : null } : angebot;
  const antwort = ausstiegOderAntwort(arbeit, fuerUrteil);
  const zuschussAnteil = paket.zuschuss ? TISCH.zuschussAnteil : 0;
  const basisStand: AngebotTischStand = { ...stand, letzterWert: meinWert, zuschussAnteil, tauschWert: paket.tausch?.wert ?? null };

  if (antwort.status === "angenommen") {
    const einig: AngebotVorgangRecord = { ...angebot, status: "angenommen", grund: null, letztes: null, gegenBetrag: null, gegenSofort: null, gegenRaten: null, tisch: { ...basisStand, ihr: meinWert, ausgang: "einig", spruch: "Einverstanden. Hand drauf.", log: [...stand.log, { runde: stand.runde, mein: meinWert, ihr: meinWert }] } };
    const hindert = handschlagGrund(ersetze(arbeit, einig), einig, lage.richtung);
    if (hindert) return { ok: false, grund: hindert };
    return { ok: true, angebotId: angebot.id, gameState: ersetze(arbeit, einig) };
  }
  if (antwort.status === "abgelehnt" && antwort.grund !== "verhandlung_geplatzt") {
    grund = antwort.grund ?? "zu_niedrig";
    const nein: AngebotVorgangRecord = { ...angebot, status: "abgelehnt", grund, reserviert: 0, tisch: { ...basisStand, spruch: "Daraus wird nichts." } };
    return { ok: true, angebotId: angebot.id, gameState: ersetze(arbeit, nein) };
  }
  const folge = tischNeinFolge(stand.punkte, preis);
  const punkte = Math.max(0, stand.punkte - preis.preis);
  if (folge === "geplatzt") return { ok: true, angebotId: angebot.id, gameState: platzen(arbeit, lage, angebot, basisStand) };

  // Ihre Forderung: die des Urteils, bei „geplatzt“ mit Rest an Punkten die vorige.
  const sicht = gegenSicht(arbeit, lage);
  const alt = vorher?.status === "gegenforderung" && vorher.gegenBetrag != null ? { betrag: vorher.gegenBetrag, sofort: vorher.gegenSofort ?? null, raten: vorher.gegenRaten ?? null } : null;
  const ersatz = aufRaster(Math.max(stand.ihr, angebot.betrag));
  const gegen =
    antwort.status === "gegenforderung" && antwort.gegenBetrag != null
      ? { betrag: r2(antwort.gegenBetrag + abzug), sofort: antwort.gegenSofort != null ? r2(antwort.gegenSofort + abzug) : null, raten: antwort.gegenRaten ?? null }
      : (alt ?? { betrag: ersatz, sofort: ersatz, raten: 0 });
  // FORDERUNGS_GRENZE (Chris 28.12.): auch mit dem Gehaltszuschuss obendrauf bleibt die Forderung unter der Obergrenze.
  const gedeckelt = spielerVon(arbeit, lage.playerId);
  if (gedeckelt) {
    const oben = begrenzeForderung(arbeit, gegen.betrag, marktwertFuer(arbeit, gedeckelt));
    if (oben < gegen.betrag) {
      gegen.betrag = oben;
      if (gegen.sofort != null) gegen.sofort = Math.min(gegen.sofort, oben);
    }
  }
  // RUECKKAUF: beim Talent verlangt der KI-Klub das Recht selbst und nimmt dafür weniger Bargeld (gleicher Wert für ihn).
  const verlangt = !paket.rueckkauf && !istAuslandKlubId(lage.verkaeuferTeamId) && kiVerlangtRueckkauf(arbeit, lage, werte) ? { ...RUECKKAUF.kiVerlangt } : null;
  if (verlangt) {
    const mal = 1 - rueckkaufAnteil(werte.rueckkaufPotenzial!, verlangt);
    const neu = aufRaster(gegen.betrag * mal);
    const anteil = gegen.betrag > 0 ? neu / gegen.betrag : 1;
    gegen.sofort = gegen.sofort != null ? r2(gegen.sofort * anteil) : null;
    gegen.betrag = neu;
  }
  // Ihr Wert bleibt der volle: das Recht gehört zur Forderung.
  const ihr = r2(barwert(arbeit, lage, gegen, sicht.satz, sicht.lage) + (verlangt ? rueckkaufAnteil(werte.rueckkaufPotenzial!, verlangt) * gegen.betrag : 0));
  const letztes = folge === "letztes";
  const spruch = verlangt
    ? `${letztes ? "Unser letztes Wort: " : ""}Er geht nur mit ${rueckkaufSatz(verlangt).replace("Rückkaufrecht", "Rückkaufrecht für uns,")}.`
    : letztes
    ? "Unser letztes Wort. Mehr Geduld haben wir nicht."
    : antwort.mitbieter
      ? "Da fragen auch andere nach ihm. So billig geht er nicht."
      : preis.stur
        ? "Du legst dasselbe noch einmal hin?"
        : abzug > 0
          ? "Sein Gehalt sollen wir auch noch tragen? Dann kostet es mehr."
          : "Noch nicht genug. Unter dem hier geht es kaum.";
  const tisch: AngebotTischStand = { ...basisStand, punkte, runde: stand.runde + 1, ihr, letztes, spruch, log: [...stand.log, { runde: stand.runde, mein: meinWert, ihr }] };
  const gegenforderung: AngebotVorgangRecord = {
    ...angebot,
    status: "gegenforderung",
    gegenBetrag: gegen.betrag,
    gegenSofort: gegen.sofort,
    gegenRaten: gegen.raten,
    gegenRueckkauf: verlangt,
    letztes: letztes ? true : null,
    grund: null,
    geduld: punkte * TISCH.geduldJePunkt,
    verhandlungBarwert: antwort.barwert ?? null,
    ...(antwort.forderung != null ? { verhandlungForderung: antwort.forderung } : {}),
    tisch,
  };
  return { ok: true, angebotId: angebot.id, gameState: mitGeduld(ersetze(arbeit, gegenforderung), lage, punkte) };
}

/** Ausstiegsklausel: ein Gebot, das sie erreicht, ist schon bei `legeAngebotAn` angenommen; sonst urteilt die Verkäufer-KI. */
function ausstiegOderAntwort(gameState: GameState, angebot: AngebotVorgangRecord): ReturnType<typeof antwortDerVerkaeuferKi> {
  if (angebot.ausstieg) return { status: "angenommen" };
  return antwortDerVerkaeuferKi(gameState, angebot, null);
}

/** Zahle ich beim Verkauf mit Tausch drauf, muss das Geld da sein. */
function kannDraufzahlen(gameState: GameState, lage: Lage, betrag: number): boolean {
  return betrag <= 0 || betrag <= kasseFreiFuerKauf(gameState, lage.meinTeamId, 0) + 1e-9;
}

/** HANDSCHLAG: warum diese Einigung nicht gelten kann (der Käufer hält sie nicht), aus Sicht dessen, der gerade am Tisch sitzt. */
function handschlagGrund(gameState: GameState, angebot: AngebotVorgangRecord, richtung: TischRichtung): TischGrund | null {
  const hindert = zusageHindernis(gameState, angebot);
  if (!hindert) return null;
  if (richtung === "verkauf") return hindert === "kader_voll" ? "kaeufer_kein_platz" : "kaeufer_kein_geld";
  return hindert === "kader_voll" ? "kader_voll" : hindert === "vorstand_gehalt" ? "vorstand_budget" : "budget_reicht_nicht";
}

function kaufFrei(gameState: GameState, teamId: string, eigene: number): number {
  return (gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0) - (kaufReserviertGesamt(gameState, teamId) - eigene);
}

/** Antwort auf eine Nachfrage: wahr, aber nie das Limit. */
function frageAntwort(gameState: GameState, lage: Lage, stand: AngebotTischStand, frage: TischFrage): string {
  const sicht = gegenSicht(gameState, lage);
  if (frage === "zahlung") {
    if (lage.richtung === "kauf") return vorliebeHinweis(sicht.vorliebe, sicht.lage === "geldnot", lage.gegenueberTeamId) ?? "Uns ist egal, wie ihr zahlt.";
    return sicht.vorliebe === "cash" ? "Wir zahlen lieber alles gleich." : sicht.vorliebe === "raten" ? "Raten wären uns am liebsten." : "Bar oder Raten, beides geht.";
  }
  if (frage === "weiterverkauf") {
    const werte = tischWerte(gameState, lage, stand.ihr);
    const wort = klauselWertWort(werte.wvJeProzent * 10, Math.max(0.5, stand.ihr));
    if (lage.richtung === "kauf") return `Zehn Prozent am Weiterverkauf wären uns ${wort} wert.`;
    return wort === "viel" || wort === "spuerbar" ? "Ein Anteil am Weiterverkauf tut uns richtig weh." : "Beim Weiterverkauf lässt sich reden.";
  }
  if (frage === "tauschwunsch") {
    const bester = tauschKandidatenFuer(gameState, lage).filter((k) => !k.gesperrt).sort((a, b) => b.chance - a.chance)[0];
    const name = bester ? spielerVon(gameState, bester.playerId)?.name : null;
    if (lage.richtung === "kauf") return name ? `Für ${name} würden wir uns interessieren.` : "Von euch brauchen wir niemanden.";
    return name ? `${name} könnten wir am ehesten entbehren.` : "Von unseren Leuten geben wir keinen her.";
  }
  if (lage.richtung === "verkauf") {
    const angebot = lage.angebot!;
    const zb = Math.max(angebot.kiZahlung ?? 0, angebot.kiLernGrenze ?? 0);
    return zb > stand.ihr * 1.15 ? "Da ist noch Luft, wenn du nicht übertreibst." : zb > stand.ihr * 1.03 ? "Ein bisschen geht noch." : "Das ist schon fast unser Limit.";
  }
  const stand2 = verhandlungsStandFuer(gameState, lage.kaeuferTeamId, lage.verkaeuferTeamId);
  return stand2.geduld >= 60 ? "Wir haben Zeit. Aber nicht für Spielchen." : "Unsere Geduld ist dünn.";
}

/** Ein Zug am Tisch. Rein: liefert den neuen Spielstand oder den Grund, warum er nicht geht. */
export function tischZug(gameState: GameState, meinTeamId: string, ziel: TischZiel, zug: TischZugEingabe, will: WechselWille): TischZugErgebnis {
  const gefunden = tischLage(gameState, meinTeamId, ziel);
  if (!gefunden.ok) return { ok: false, grund: gefunden.grund };
  const lage = gefunden.lage;
  const stand = standVon(gameState, lage);
  if (!stand) return { ok: false, grund: "nicht_verfuegbar" };
  const angebot = lage.angebot;
  if (angebot && angebot.status !== "offen" && angebot.status !== "gegenforderung") return { ok: false, grund: "nicht_mehr_offen" };
  if (istUnverkaeuflich(gameState, lage.playerId) && zug.art !== "aufstehen") return { ok: false, grund: "unverkaeuflich" };
  const frisch = zug.art === "aufstehen" ? null : frischVerlaengertGrund(gameState, lage.playerId);
  if (frisch) return { ok: false, grund: frisch };

  const speichern = (tisch: AngebotTischStand, punkte: number): TischZugErgebnis => {
    if (!angebot) return { ok: false, grund: "erst_bieten" };
    return { ok: true, angebotId: angebot.id, gameState: mitGeduld(ersetze(gameState, { ...angebot, tisch, geduld: punkte * TISCH.geduldJePunkt, aktualisiertAm: jetzt(gameState) }), lage, punkte) };
  };

  if (zug.art === "legen") {
    if (stand.letztes) return { ok: false, grund: "letztes_angebot" };
    const werte = tischWerte(gameState, lage, stand.ihr);
    const paket = paketPruefen(gameState, lage, stand, werte, zug.paket);
    const mit = paket.tausch ? tauschKandidatenFuer(gameState, lage).find((k) => k.playerId === paket.tausch!.playerId) : null;
    if (mit && tauschSperre(gameState, lage, mit, will)) return { ok: false, grund: "tausch_will_nicht" };
    if (lage.richtung === "verkauf" && !kannDraufzahlen(gameState, lage, -paket.abloese)) return { ok: false, grund: "budget_reicht_nicht" };
    return lage.richtung === "verkauf" ? legenVerkauf(gameState, lage, stand, paket, werte) : legenKauf(gameState, lage, stand, paket, werte);
  }
  if (zug.art === "einschlagen") {
    if (!angebot) return { ok: false, grund: "erst_bieten" };
    // Beim Handschlag noch einmal: will der Tauschspieler noch, und kann ich draufzahlen?
    const mitId = angebot.tauschAbgangPlayerId;
    if (mitId && stand.tauschWert != null) {
      const mit = tauschKandidatenFuer(gameState, lage).find((k) => k.playerId === mitId);
      // Der Spieler steht im laufenden Angebot und fehlt deshalb in der Liste: seine Bereitschaft wird trotzdem geprüft.
      if (mit?.gesperrt || will(empfaenger(lage), mitId, stand.tauschWert)) return { ok: false, grund: "tausch_will_nicht" };
      if (lage.richtung === "verkauf" && !kannDraufzahlen(gameState, lage, stand.tauschWert - angebot.betrag)) return { ok: false, grund: "budget_reicht_nicht" };
    }
    const einig: AngebotTischStand = { ...stand, ausgang: "einig", spruch: "Abgemacht. Hand drauf.", log: [...stand.log, { runde: stand.runde, mein: stand.ihr, ihr: stand.ihr }] };
    if (lage.richtung === "verkauf") {
      const ja = antworteAlsVerkaeufer(gameState, meinTeamId, angebot.id, { art: "annehmen" });
      if (!ja.ok) return { ok: false, grund: ja.grund };
      return { ok: true, angebotId: angebot.id, gameState: mitGeduld(andereAbsagen(ersetze(ja.gameState, { ...ja.angebot, tisch: einig }), lage, angebot.id), lage, stand.punkte) };
    }
    if (angebot.status !== "gegenforderung" || angebot.gegenBetrag == null) return { ok: false, grund: "nicht_mehr_offen" };
    const tauschWert = angebot.tauschAbgangPlayerId ? (stand.tauschWert ?? tauschWertFuer(gameState, lage, angebot.tauschAbgangPlayerId)) : 0;
    const raten = angebot.gegenRaten ?? angebot.raten ?? 0;
    const sofort = angebot.gegenRaten != null || angebot.gegenSofort != null ? (angebot.gegenSofort ?? angebot.gegenBetrag) : (angebot.sofort ?? angebot.gegenBetrag);
    const plan = ratenFuerAngebot(gameState, angebot.gegenBetrag, raten, sofort);
    const bar = Math.max(0, r2(plan.dieseSaison - tauschWert));
    if (bar > kaufFrei(gameState, lage.kaeuferTeamId, angebot.reserviert) + 1e-9) return { ok: false, grund: "budget_reicht_nicht" };
    const neu: AngebotVorgangRecord = {
      ...angebot,
      status: "angenommen",
      betrag: angebot.gegenBetrag,
      raten: plan.raten > 0 ? plan.raten : null,
      sofort: plan.raten > 0 ? plan.sofort : null,
      reserviert: bar,
      gegenBetrag: null,
      gegenSofort: null,
      gegenRaten: null,
      grund: null,
      gegenAngenommen: true,
      ...(angebot.gegenRueckkauf ? { klauseln: { ...(angebot.klauseln ?? {}), rueckkauf: angebot.gegenRueckkauf }, gegenRueckkauf: null } : {}),
      aktualisiertAm: jetzt(gameState),
      tisch: einig,
    };
    const hindert = handschlagGrund(ersetze(gameState, neu), neu, lage.richtung);
    if (hindert) return { ok: false, grund: hindert };
    return { ok: true, angebotId: angebot.id, gameState: mitGeduld(ersetze(gameState, neu), lage, stand.punkte) };
  }
  if (zug.art === "aufstehen") {
    if (!angebot) return { ok: false, grund: "erst_bieten" };
    const weg: AngebotVorgangRecord = { ...angebot, status: "abgelehnt", grund: stand.letztes ? "letztes_abgelehnt" : "zu_niedrig", reserviert: 0, aktualisiertAm: jetzt(gameState), tisch: { ...stand, ausgang: "aufgestanden", spruch: "Schade. Vielleicht ein andermal." } };
    return { ok: true, angebotId: angebot.id, gameState: mitGeduld(ersetze(gameState, weg), lage, stand.punkte, stand.letztes ? VERHANDLUNG.sperreSpieltageAbgelehnt : null) };
  }
  if (stand.letztes) return { ok: false, grund: "letztes_angebot" };

  if (zug.art === "nachfragen") {
    if (stand.gefragtRunde === stand.runde) return { ok: false, grund: "schon_gefragt" };
    const preis = tischFragePreis(stand.fragen);
    if (stand.punkte <= preis) return { ok: false, grund: "keine_punkte" };
    const text = frageAntwort(gameState, lage, stand, zug.frage);
    return speichern({ ...stand, punkte: stand.punkte - preis, fragen: stand.fragen + 1, gefragtRunde: stand.runde, weiss: [...stand.weiss, text].slice(-4), spruch: text }, stand.punkte - preis);
  }
  if (zug.art === "tausch_fragen") {
    const kandidat = tauschKandidatenFuer(gameState, lage).find((k) => k.playerId === zug.playerId);
    if (!kandidat) return { ok: false, grund: "nicht_verfuegbar" };
    if (tauschSperre(gameState, lage, kandidat, will)) return { ok: false, grund: "tausch_will_nicht" };
    if (stand.ja.includes(zug.playerId) || stand.nein.includes(zug.playerId)) return { ok: false, grund: "schon_gefragt" };
    if (stand.punkte <= 1) return { ok: false, grund: "keine_punkte" };
    const fenster = `${gameState.season.id}|${Number(gameState.season.currentMatchday) <= (mittelSpieltagNummer(gameState) ?? 0) ? "a" : "b"}`;
    const ja = hash01(`tausch|${fenster}|${lage.verkaeuferTeamId}|${lage.kaeuferTeamId}|${zug.playerId}`) * 100 < kandidat.chance;
    const name = spielerVon(gameState, zug.playerId)?.name ?? "Den";
    const punkte = ja ? stand.punkte : stand.punkte - 1;
    const spruch = ja ? (lage.richtung === "verkauf" ? `${name}? Gut, den geben wir mit.` : `${name} nehmen wir.`) : lage.richtung === "verkauf" ? `${name} bleibt bei uns.` : `${name} passt nicht zu uns.`;
    return speichern({ ...stand, punkte, ja: ja ? [...stand.ja, zug.playerId] : stand.ja, nein: ja ? stand.nein : [...stand.nein, zug.playerId], spruch }, punkte);
  }
  // Druck machen.
  if (stand.druck) return { ok: false, grund: "schon_gefragt" };
  if (!angebot) return { ok: false, grund: "erst_bieten" };
  if (lage.richtung === "verkauf") {
    const andere = angeboteDerSaison(gameState).filter((e) => e.id !== angebot.id && e.playerId === lage.playerId && angebotLebt(e) && e.betrag > angebot.betrag);
    const kostet = andere.length ? 0 : 1;
    if (stand.punkte <= kostet) return { ok: false, grund: "keine_punkte" };
    const zb = Math.max(angebot.kiZahlung ?? 0, angebot.kiLernGrenze ?? 0);
    const plus = andere.length ? r2(stand.start * 0.04) : 0;
    const zielBetrag = andere.length
      ? Math.min(Math.max(...andere.map((e) => e.betrag)) + 0.5, Math.max(angebot.betrag, zb + plus))
      : angebot.betrag + Math.max(0, zb - angebot.betrag) * 0.25;
    const betrag = Math.max(angebot.betrag, halbe(zielBetrag));
    const faktor = angebot.betrag > 0 ? betrag / angebot.betrag : 1;
    const budget = kiKaeuferBudget(gameState, lage.kaeuferTeamId, angebot.reserviert);
    const tauschWert = angebot.tauschAbgangPlayerId ? (stand.tauschWert ?? tauschWertFuer(gameState, lage, angebot.tauschAbgangPlayerId)) : 0;
    const sofort = angebot.sofort != null ? r2(angebot.sofort * faktor) : betrag;
    const neuReserve = reserve(gameState, betrag, angebot.raten ?? 0, sofort, tauschWert);
    const geht = neuReserve <= Math.min(budget.kasseFrei, budget.jahresRahmen) + 1e-9;
    const punkte = stand.punkte - kostet;
    const ihr = geht ? r2(stand.ihr * faktor) : stand.ihr;
    const hoeher = geht && betrag > angebot.betrag + 0.05;
    const spruch = hoeher ? (andere.length ? "Also gut, wir legen nach. Den wollen wir haben." : "Nicht gleich aufstehen. Wir legen etwas drauf.") : "Dann eben nicht. Mehr haben wir nicht.";
    const neu: AngebotVorgangRecord = {
      ...angebot,
      ...(geht ? { betrag, sofort: angebot.raten ? sofort : null, reserviert: neuReserve } : {}),
      geduld: punkte * TISCH.geduldJePunkt,
      aktualisiertAm: jetzt(gameState),
      tisch: { ...stand, punkte, druck: true, druckPlus: plus, ihr, spruch, log: [...stand.log, { runde: stand.runde, mein: stand.letzterWert, ihr }] },
    };
    return { ok: true, angebotId: angebot.id, gameState: mitGeduld(ersetze(gameState, neu), lage, punkte) };
  }
  if (angebot.status !== "gegenforderung" || angebot.gegenBetrag == null) return { ok: false, grund: "erst_bieten" };
  if (stand.punkte <= 1) return { ok: false, grund: "keine_punkte" };
  const sicht = gegenSicht(gameState, lage);
  if (!sicht.kontext || sicht.richtpreis == null) return { ok: false, grund: "nicht_verfuegbar" };
  const schmerz = sicht.richtpreis * (1 - sicht.kontext.spielraum);
  const forderung = angebot.verhandlungForderung ?? sicht.richtpreis;
  const neueForderung = Math.max(schmerz, forderung - 0.35 * (forderung - schmerz));
  const faktor = forderung > 0 ? Math.min(1, neueForderung / forderung) : 1;
  const gegen = aufRaster(Math.max(angebot.betrag, angebot.gegenBetrag * faktor));
  const anteil = gegen / angebot.gegenBetrag;
  const gegenSofort = angebot.gegenSofort != null ? r2(angebot.gegenSofort * anteil) : null;
  const punkte = stand.punkte - 1;
  const ihr = barwert(gameState, lage, { betrag: gegen, sofort: gegenSofort, raten: angebot.gegenRaten }, sicht.satz, sicht.lage);
  const spruch = gegen < angebot.gegenBetrag - 0.05 ? "Setz dich wieder hin. Ein Stück kommen wir dir entgegen." : "Geh ruhig. Weiter runter gehen wir nicht.";
  const neu: AngebotVorgangRecord = {
    ...angebot,
    gegenBetrag: gegen,
    gegenSofort,
    verhandlungForderung: neueForderung,
    geduld: punkte * TISCH.geduldJePunkt,
    aktualisiertAm: jetzt(gameState),
    tisch: { ...stand, punkte, druck: true, ihr, spruch, log: [...stand.log, { runde: stand.runde, mein: stand.letzterWert, ihr }] },
  };
  return { ok: true, angebotId: angebot.id, gameState: mitGeduld(ersetze(gameState, neu), lage, punkte) };
}
