/**
 * KI_FEHLKAUF (Stempel `kiFehlkauf`, Doku `docs/regeln/ki-fehlkauf.md`).
 *
 * Chris, 22.12.: Ein Klub, der sich verpickt hat, soll nicht bis zum Fenster warten: er gibt den Spieler frueh ab (Transferliste, fester Verkauf an einen KI-Klub) und sucht mit dem Geld Ersatz. Der Wechsel
 * selbst bleibt im Fenster. Nach `abSpieltag` gewerteten Spieltagen urteilt der Klub, nicht nach einem schlechten Spiel, und je Halbserie hoechstens einmal.
 *
 * Gerechnet, nie gewuerfelt. Er weiss nur, was seine Kaufziel-Rechnung auch sonst sieht. Menschen-Teams fasst die KI nicht an. Auslandsklubs verkaufen und kaufen weiter wie bisher.
 */
import { klubPlanVon } from "@/lib/ai/klub-plan-lesen";
import { istFrischVerlaengert } from "@/lib/market/verlaengert-sperre";
import { aktualisiereKaeuferGebote, vermittlerKaeufer } from "@/lib/ai/kaeufer-gebot";
import type { GameState, KiFehlkaufGrund, KiFehlkaufZeile, RosterEntry } from "@/lib/data/olyDataTypes";
import { nachwuchsSchutzIds } from "@/lib/ai/ki-nachwuchs";
import { istVerletzt } from "@/lib/marketing/marketing-kontext";
import { preisVertragFuer } from "@/lib/marktwert/marktwert-spielstand";
import { angebotLebt, angeboteDerSaison } from "@/lib/market/angebot-lesen";
import { angebotVorgangAktiv, legeAngebotAn } from "@/lib/market/angebot-vorgang";
import { ausgeschriebenerPreis } from "@/lib/market/transferliste-markt";
import { standMitFestenVerkaeufen } from "@/lib/market/feste-verkaeufe";
import { legeKiAngebote } from "@/lib/market/ki-kaeufer-ablauf";
import { mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";
import { isTransferSellPhaseOpen } from "@/lib/market/transfer-window-policy";
import { bucheVermittler, vermittlerAngebotFuer } from "@/lib/market/spielervermittler";
import { alleTransferlisten, setzeAufTransferliste, steuertKiTeam, TRANSFERLISTE_KERN } from "@/lib/market/transferliste";
import { istUnverkaeuflich } from "@/lib/market/unverkaeuflich";
import { KI_OFFENE_LUECKEN, kiAbgabeErlaubt, platzAmWechsel } from "@/lib/market/erwarteter-kader";
import { nurNochAbloesefrei } from "@/lib/market/vorvertrag-lesen";
import { naechstesKaufFenster } from "@/lib/market/kauf-vormerkung";
import type { PersistenceService } from "@/lib/persistence/types";
import { MINDESTKADER } from "@/lib/resolve/kader-regel";
import { kiFehlkaufAktivFuer } from "@/lib/resolve/ki-fehlkauf";

export const FEHLKAUF = {
  /** So viele gewertete Spieltage muss der Klub gesehen haben, bevor er urteilt. */
  abSpieltag: 5,
  /** „Sitzt nur draussen“: hoechstens in diesem Anteil der gesehenen Spieltage eingesetzt. */
  maxEinsatzAnteil: 0.2,
  /** Draussen sitzen allein genuegt nicht: nur wer spuerbar Gehalt bindet (Anteil am Median-Gehalt des Kaders), lohnt die Korrektur. */
  sitztAbGehaltAnteil: 0.8,
  /** „Zu teuer“: Gehalt ab diesem Vielfachen des Kader-Medians … */
  teuerAbGehaltFaktor: 1.3,
  /** … und Schnitt je Einsatz unter diesem Anteil aller eingesetzten Spieler der Liga. */
  teuerLeistungsAnteil: 0.3,
  /** Mindestens so viele Einsaetze, bevor die Leistung zaehlt. */
  teuerAbEinsaetzen: 3,
  /** Hoechstens so viele Korrekturen je Klub und Halbserie (vor bzw. nach der Saisonmitte). */
  jeHalbserie: 1,
  jeSaison: 2,
  /** So oft versucht er es mit einem Ersatz (je Abschluss hoechstens ein Angebot, nie zweimal derselbe Spieler). */
  ersatzVersuche: 4,
} as const;

export type FehlkaufKandidat = {
  teamId: string;
  playerId: string;
  activePlayerId: string;
  grund: KiFehlkaufGrund;
  /** Hoeher = dringender. */
  dringlichkeit: number;
};

function median(werte: number[]): number {
  if (werte.length === 0) return 0;
  const s = [...werte].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

type Einsaetze = {
  /** Gewertete Spieltage dieser Saison (Nummern, 1-basiert). */
  spieltage: number;
  jeSpieler: Map<string, { einsaetze: Set<string>; punkte: number; zeilen: number }>;
  /** Schnitt je Einsatz, unter dem ein Spieler zur schwaechsten Gruppe der Liga gehoert. */
  schwachBis: number;
};

/** Einsaetze und Leistung der laufenden Saison aus den gebuchten Ergebnissen. */
export function einsaetzeDerSaison(gameState: GameState): Einsaetze {
  const saison = gameState.season.id;
  const spieltagJeErgebnis = new Map<string, string>();
  const gewertet = new Set<string>();
  for (const r of gameState.seasonState.matchdayResults ?? []) {
    if (r.seasonId !== saison) continue;
    spieltagJeErgebnis.set(r.id, r.matchdayId);
    gewertet.add(r.matchdayId);
  }
  const jeSpieler: Einsaetze["jeSpieler"] = new Map();
  for (const z of gameState.seasonState.playerDisciplinePerformances ?? []) {
    const spieltag = spieltagJeErgebnis.get(z.matchdayResultId);
    if (!spieltag) continue;
    const e = jeSpieler.get(z.playerId) ?? { einsaetze: new Set<string>(), punkte: 0, zeilen: 0 };
    e.einsaetze.add(spieltag);
    e.punkte += z.finalPlayerScore ?? 0;
    e.zeilen += 1;
    jeSpieler.set(z.playerId, e);
  }
  const schnitte = [...jeSpieler.values()].filter((e) => e.zeilen >= FEHLKAUF.teuerAbEinsaetzen).map((e) => e.punkte / e.zeilen).sort((a, b) => a - b);
  const schwachBis = schnitte.length ? schnitte[Math.floor((schnitte.length - 1) * FEHLKAUF.teuerLeistungsAnteil)]! : Number.NEGATIVE_INFINITY;
  return { spieltage: gewertet.size, jeSpieler, schwachBis };
}

/** War er in den gesehenen Spieltagen verletzt? Dann ist „sitzt draussen“ kein Urteil ueber den Pick. */
function warVerletzt(gameState: GameState, playerId: string): boolean {
  return (gameState.seasonState.injuryEvents ?? []).some((e) => e.seasonId === gameState.season.id && e.playerId === playerId && e.result === "injured");
}

/** Wann kam er? Gebuchte Spieltage seit dem letzten Zugang (Draft und Saisonstart zaehlen als von Anfang an da). */
function spieltageDabei(gameState: GameState, teamId: string, playerId: string, gewertet: number): number {
  const ids = gameState.season.matchdayIds ?? [];
  let ab = 0;
  for (const e of gameState.transferHistory ?? []) {
    if (e.seasonId !== gameState.season.id || e.transferType !== "buy" || e.toTeamId !== teamId || e.playerId !== playerId) continue;
    const nr = ids.indexOf(e.matchdayId ?? "") + 1;
    if (nr > 1) ab = Math.max(ab, nr - 1);
  }
  return gewertet - ab;
}

/** Die Fehlkaeufe eines Klubs, dringlichste zuerst. Rein. */
export function fehlkaufKandidaten(gameState: GameState, teamId: string, einsaetze: Einsaetze = einsaetzeDerSaison(gameState)): FehlkaufKandidat[] {
  if (einsaetze.spieltage < FEHLKAUF.abSpieltag) return [];
  const kader = gameState.rosters.filter((r) => r.teamId === teamId);
  const spielerJeId = new Map(gameState.players.map((p) => [p.id, p] as const));
  const zeilen = kader
    .map((eintrag) => {
      const spieler = spielerJeId.get(eintrag.playerId);
      if (!spieler) return null;
      const vertrag = preisVertragFuer(gameState, spieler, eintrag);
      return { eintrag, mw: vertrag.marketValue ?? 0, gehalt: vertrag.salary ?? eintrag.salary ?? 0 };
    })
    .filter((z): z is { eintrag: RosterEntry; mw: number; gehalt: number } => z != null);
  if (zeilen.length === 0) return [];
  const kern = new Set([...zeilen].sort((a, b) => b.mw - a.mw || a.eintrag.id.localeCompare(b.eintrag.id)).slice(0, TRANSFERLISTE_KERN).map((z) => z.eintrag.id));
  const gehaltMedian = median(zeilen.map((z) => z.gehalt));
  const entwicklung = nachwuchsSchutzIds(gameState, teamId); // Entwicklungsplaetze und, mit Regel `kiNachwuchs`, die Talente
  const vergeben = new Set(angeboteDerSaison(gameState).filter(angebotLebt).map((a) => a.playerId));
  const ergebnis: FehlkaufKandidat[] = [];
  for (const z of zeilen) {
    const playerId = z.eintrag.playerId;
    if (kern.has(z.eintrag.id) || entwicklung.has(playerId) || vergeben.has(playerId)) continue;
    if (istUnverkaeuflich(gameState, playerId) || istFrischVerlaengert(gameState, playerId) || nurNochAbloesefrei(gameState, z.eintrag)) continue;
    if (istVerletzt(gameState, playerId, teamId) || warVerletzt(gameState, playerId)) continue;
    const dabei = spieltageDabei(gameState, teamId, playerId, einsaetze.spieltage);
    if (dabei < FEHLKAUF.abSpieltag) continue;
    const e = einsaetze.jeSpieler.get(playerId);
    const anteil = (e?.einsaetze.size ?? 0) / einsaetze.spieltage;
    let grund: KiFehlkaufGrund | null = null;
    if (anteil <= FEHLKAUF.maxEinsatzAnteil + 1e-9 && z.gehalt >= gehaltMedian * FEHLKAUF.sitztAbGehaltAnteil) grund = "sitzt";
    else if (e && e.zeilen >= FEHLKAUF.teuerAbEinsaetzen && z.gehalt >= gehaltMedian * FEHLKAUF.teuerAbGehaltFaktor && e.punkte / e.zeilen <= einsaetze.schwachBis) grund = "teuer";
    if (!grund) continue;
    ergebnis.push({ teamId, playerId, activePlayerId: z.eintrag.id, grund, dringlichkeit: z.gehalt * (grund === "sitzt" ? 1 - anteil : 0.5) });
  }
  return ergebnis.sort((a, b) => b.dringlichkeit - a.dringlichkeit || a.playerId.localeCompare(b.playerId));
}

/**
 * KLUB_PLAN (27.12.): der Plan hat das letzte Wort darueber, wen der Klub behaelt. Wen er halten oder verlaengern will, der ist kein Fehlkauf; wen er abgibt,
 * der kommt zuerst, und wen er aus Geldnot abgibt, der steht zusaetzlich auf der Liste. Ohne Plan unveraendert.
 */
export function mitKlubPlan(gameState: GameState, teamId: string, kandidaten: FehlkaufKandidat[]): FehlkaufKandidat[] {
  const plan = klubPlanVon(gameState, teamId);
  if (!plan) return kandidaten;
  const urteil = new Map(plan.kader.map((z) => [z.playerId, z] as const));
  const vergeben = new Set(angeboteDerSaison(gameState).filter(angebotLebt).map((a) => a.playerId));
  const bleiben = kandidaten.filter((k) => (urteil.get(k.playerId)?.urteil ?? "abgeben") === "abgeben");
  const geldnot = plan.kader
    .filter((z) => z.urteil === "abgeben" && z.grund === "geld" && !bleiben.some((k) => k.playerId === z.playerId))
    .flatMap((z) => {
      const vertrag = gameState.rosters.find((r) => r.teamId === teamId && r.playerId === z.playerId);
      // Der Plan kann ein paar Spieltage alt sein: die Sperren gelten von heute.
      if (!vertrag || vergeben.has(z.playerId) || istUnverkaeuflich(gameState, z.playerId) || istFrischVerlaengert(gameState, z.playerId)) return [];
      if (nurNochAbloesefrei(gameState, vertrag) || istVerletzt(gameState, z.playerId, teamId)) return [];
      return [{ teamId, playerId: z.playerId, activePlayerId: vertrag.id, grund: "teuer" as const, dringlichkeit: vertrag.salary ?? 0 }];
    });
  return [...geldnot, ...bleiben.sort((a, b) => Number(urteil.get(b.playerId) != null) - Number(urteil.get(a.playerId) != null))];
}

/** Die Eintraege dieser Saison. */
export function fehlkaufBuch(gameState: GameState): KiFehlkaufZeile[] {
  const buch = gameState.seasonState.kiFehlkaufBuch;
  return buch && buch.seasonId === gameState.season.id ? buch.liste : [];
}

function halbserie(gameState: GameState, spieltag: number): number {
  const mitte = mittelSpieltagNummer(gameState);
  return mitte != null && spieltag > mitte ? 2 : 1;
}

/** Darf der Klub jetzt noch einmal korrigieren (Saison- und Halbserien-Grenze)? */
export function darfKorrigieren(gameState: GameState, teamId: string, spieltag: number): boolean {
  const eigene = fehlkaufBuch(gameState).filter((z) => z.teamId === teamId);
  if (eigene.length >= FEHLKAUF.jeSaison) return false;
  const halb = halbserie(gameState, spieltag);
  return eigene.filter((z) => halbserie(gameState, z.spieltag) === halb).length < FEHLKAUF.jeHalbserie;
}

/** Ist die Regel jetzt ueberhaupt am Zug? Nur in der laufenden Saison, ausserhalb der Fenster und wenn noch ein Fenster kommt. */
export function kiFehlkaufAmZug(gameState: GameState): boolean {
  if (!kiFehlkaufAktivFuer(gameState) || !angebotVorgangAktiv(gameState, gameState.matchdayState?.matchdayId ?? null)) return false;
  if ((gameState.gamePhase ?? "season_active") !== "season_active" || isTransferSellPhaseOpen(gameState)) return false;
  return naechstesKaufFenster(gameState) != null;
}

/** Traegt die feste Zusage als angenommenes Angebot ein (Kaeufer und Verkaeufer sind sich einig, gewechselt wird im Fenster). `null`, wenn der Kaeufer nicht kann. */
function sageZu(gameState: GameState, input: { kaeuferTeamId: string; playerId: string; betrag: number }): { gameState: GameState; angebotId: string } | null {
  const neu = legeAngebotAn(gameState, { ...input, anbieterart: "ki" });
  if (!neu.ok) return null;
  const angebote = (neu.gameState.seasonState.angebote ?? []).map((a) => (a.id === neu.angebot.id ? { ...a, status: "angenommen" as const, grund: null } : a));
  return { gameState: { ...neu.gameState, seasonState: { ...neu.gameState.seasonState, angebote } }, angebotId: neu.angebot.id };
}

/**
 * Darf der Klub, bei dem wir einkaufen wollen, ihn hergeben? Am Vollzugstag muss er genug Spieler behalten; dabei zaehlen auch seine noch offenen Verkaeufe als Abgang, sonst bekaeme ein Klub mehrere
 * Ersatzangebote und sagte zu jedem Ja.
 */
function abgeberDarf(sicht: GameState, abgeberTeamId: string, playerId: string): boolean {
  if (!steuertKiTeam(sicht, abgeberTeamId)) return true;
  const angebote = (sicht.seasonState.angebote ?? []).map((a) => (a.verkaeuferTeamId === abgeberTeamId && angebotLebt(a) ? { ...a, status: "angenommen" as const } : a));
  return kiAbgabeErlaubt({ ...sicht, seasonState: { ...sicht.seasonState, angebote } }, abgeberTeamId, playerId, MINDESTKADER + KI_OFFENE_LUECKEN);
}

/**
 * Ersatz von der Transferliste: der ausgeschriebene Preis ist oeffentlich, ein KI-Verkaeufer sagt dazu Ja. Unter den gelisteten Spielern, die der Klub braucht und bezahlen kann (dieselbe Rechnung wie
 * bei der Kaeufersuche), nimmt er den, der ihm am meisten wert ist.
 */
function ersatzVonDerListe(sicht: GameState, teamId: string, gesperrt: ReadonlySet<string>, saveId: string | null): { gameState: GameState; playerId: string } | null {
  const preise = new Map<string, number>();
  for (const eintrag of alleTransferlisten(sicht)) {
    if (eintrag.teamId === teamId || gesperrt.has(eintrag.playerId) || !steuertKiTeam(sicht, eintrag.teamId)) continue;
    if (!abgeberDarf(sicht, eintrag.teamId, eintrag.playerId)) continue;
    const preis = ausgeschriebenerPreis(sicht, eintrag.teamId, eintrag.playerId);
    if (preis != null && preis > 0) preise.set(eintrag.playerId, Math.round(preis * 100) / 100);
  }
  if (preise.size === 0) return null;
  const bedarf = vermittlerKaeufer(sicht, [...preise].map(([playerId, preisMin]) => ({ playerId, preisMin })), saveId, undefined, [teamId]);
  const wahl = [...bedarf]
    .map(([playerId, klubs]) => ({ playerId, zb: klubs.find((k) => k.teamId === teamId)?.zb ?? 0 }))
    .filter((z) => z.zb > 0)
    .sort((a, b) => b.zb - a.zb || a.playerId.localeCompare(b.playerId));
  // KLUB_PLAN: als Ersatz zuerst ein Wunsch aus dem Plan (der eine Schwaeche loest).
  const wunsch = new Set(klubPlanVon(sicht, teamId)?.wuensche.map((w) => w.playerId) ?? []);
  wahl.sort((a, b) => Number(wunsch.has(b.playerId)) - Number(wunsch.has(a.playerId)));
  for (const { playerId } of wahl) {
    if (!platzAmWechsel(sicht, teamId, playerId)) continue;
    const neu = legeAngebotAn(sicht, { kaeuferTeamId: teamId, playerId, betrag: preise.get(playerId)!, anbieterart: "ki" });
    if (neu.ok) return { gameState: neu.gameState, playerId };
  }
  return null;
}

/**
 * ERSATZ: der Klub rechnet seine Kaufziele auf dem Stand, als waere der fest zugesagte Verkauf schon gebucht (Geld, Vorstandstopf, Gehalt, Kaderplatz; `lib/market/feste-verkaeufe.ts`). Zuerst schaut er
 * auf die Transferliste, sonst legt er dem besten Ziel ein Angebot hin, ueber das der Verkaeufer verhandelt. Er antwortet spaeter im selben Abschluss. Die Verkaufs-Sicht wird nie gespeichert, nur das
 * neue Angebot. Rein; ohne Ziel kommt derselbe Stand zurueck.
 */
export function kiFehlkaufErsatz(gameState: GameState, teamId: string, saveId: string | null = null): { gameState: GameState; playerId: string | null } {
  const nichts = { gameState, playerId: null };
  const angebote = angeboteDerSaison(gameState);
  // Sucht er schon (ein Angebot von ihm laeuft), bekommt er kein zweites.
  if (angebote.some((a) => a.kaeuferTeamId === teamId && angebotLebt(a))) return nichts;
  const { gameState: sicht, verkaeufe } = standMitFestenVerkaeufen(gameState, teamId);
  if (verkaeufe.length === 0) return nichts;
  const uebernehmen = (nach: GameState, playerId: string) => ({ gameState: { ...gameState, seasonState: { ...nach.seasonState, kiGebote: gameState.seasonState.kiGebote } }, playerId });
  // Wer schon fest vergeben ist, bleibt vergeben (eine Zusage wird nicht ueberboten), und von unserem Kaeufer kaufen wir nicht zurueck (Tausch).
  const gesperrt = new Set(angebote.filter((a) => a.status === "angenommen").map((a) => a.playerId));
  const unsereKaeufer = new Set(angebote.filter((a) => a.verkaeuferTeamId === teamId && angebotLebt(a)).map((a) => a.kaeuferTeamId));
  for (const r of gameState.rosters) if (unsereKaeufer.has(r.teamId)) gesperrt.add(r.playerId);

  const vonDerListe = ersatzVonDerListe(sicht, teamId, gesperrt, saveId);
  if (vonDerListe) return uebernehmen(vonDerListe.gameState, vonDerListe.playerId);

  const gerechnet = aktualisiereKaeuferGebote(sicht, saveId, false, [teamId]).seasonState.kiGebote;
  if (!gerechnet) return nichts;
  for (const gebot of gerechnet.gebote) {
    if (gebot.teamId !== teamId || gesperrt.has(gebot.playerId)) continue;
    if (!abgeberDarf(sicht, gebot.besitzerTeamId, gebot.playerId)) continue;
    const versuch = { ...sicht, seasonState: { ...sicht.seasonState, kiGebote: { ...gerechnet, gebote: [gebot] } } };
    const nach = legeKiAngebote(versuch);
    if (nach !== versuch) return uebernehmen(nach, gebot.playerId);
  }
  return nichts;
}

/** Fest verkauft und noch Versuche frei. Ob schon ein Angebot laeuft bzw. der Verkauf noch aussteht, prueft `kiFehlkaufErsatz`. */
function suchtNochErsatz(zeile: KiFehlkaufZeile): boolean {
  return zeile.kaeuferTeamId != null && (zeile.ersatzVersuche ?? 0) < FEHLKAUF.ersatzVersuche;
}

export type KiFehlkaufBericht = { gelistet: KiFehlkaufZeile[]; zugesagt: KiFehlkaufZeile[] };

/**
 * Spieltagsabschluss: jeder KI-Klub, der korrigieren darf, nimmt seinen dringlichsten Fehlkauf auf die Transferliste und sagt ihn dem besten KI-Klub mit Bedarf und Geld fest zu (Vermittlerpreis). Findet sich
 * keiner, steht er beim Vermittler und auf der Liste. Rein (schreibt nichts).
 */
export function kiFehlkaufAbschluss(gameState: GameState, saveId: string | null = null): { gameState: GameState; bericht: KiFehlkaufBericht } {
  const leer: KiFehlkaufBericht = { gelistet: [], zugesagt: [] };
  if (!kiFehlkaufAmZug(gameState)) return { gameState, bericht: leer };
  const einsaetze = einsaetzeDerSaison(gameState);
  const spieltag = einsaetze.spieltage;
  if (spieltag < FEHLKAUF.abSpieltag) return { gameState, bericht: leer };
  const kandidaten: Array<FehlkaufKandidat & { preisMin: number; preisMax: number }> = [];
  for (const team of gameState.teams) {
    if (!steuertKiTeam(gameState, team.teamId) || !darfKorrigieren(gameState, team.teamId, spieltag)) continue;
    for (const kandidat of mitKlubPlan(gameState, team.teamId, fehlkaufKandidaten(gameState, team.teamId, einsaetze))) {
      // Mindestens `MINDESTKADER` am Vollzugstag, auch ohne Ersatz (Kader am Wechseltag, alle Zusagen mitgerechnet).
      if (!kiAbgabeErlaubt(gameState, team.teamId, kandidat.playerId, MINDESTKADER + KI_OFFENE_LUECKEN)) continue;
      const preis = vermittlerAngebotFuer(gameState, kandidat.activePlayerId);
      if (!preis) continue;
      kandidaten.push({ ...kandidat, preisMin: preis.preisMin, preisMax: preis.preisMax });
      break;
    }
  }
  const bisher = fehlkaufBuch(gameState);
  if (kandidaten.length === 0 && !bisher.some(suchtNochErsatz)) return { gameState, bericht: leer };

  const bieter = vermittlerKaeufer(gameState, kandidaten.map((k) => ({ playerId: k.playerId, preisMin: k.preisMin })), saveId);
  let stand = gameState;
  // Ein Klub nimmt je Durchgang nur einen Fehlkauf: der Bedarf ist fuer alle aus demselben Stand gerechnet.
  const schonGekauft = new Set<string>();
  const gelistet: KiFehlkaufZeile[] = [];
  const zugesagt: KiFehlkaufZeile[] = [];
  // Die teuersten zuerst: sie haben das groesste Problem und bekommen die erste Wahl beim Kaeufer.
  for (const k of [...kandidaten].sort((a, b) => b.dringlichkeit - a.dringlichkeit || a.teamId.localeCompare(b.teamId))) {
    const zeile: KiFehlkaufZeile = { teamId: k.teamId, playerId: k.playerId, spieltag, grund: k.grund, kaeuferTeamId: null, preis: null };
    const listung = setzeAufTransferliste(stand, { teamId: k.teamId, activePlayerId: k.activePlayerId, quelle: "ki", grund: "fehlkauf" });
    if (listung.ok) stand = listung.gameState;
    for (const b of bieter.get(k.playerId) ?? []) {
      if (schonGekauft.has(b.teamId) || !platzAmWechsel(stand, b.teamId, k.playerId)) continue;
      const betrag = Math.round(Math.min(k.preisMax, Math.max(k.preisMin, b.zb)) * 100) / 100;
      const zusage = sageZu(stand, { kaeuferTeamId: b.teamId, playerId: k.playerId, betrag });
      if (!zusage) continue;
      stand = zusage.gameState;
      zeile.kaeuferTeamId = b.teamId;
      zeile.preis = betrag;
      schonGekauft.add(b.teamId);
      break;
    }
    if (zeile.kaeuferTeamId) zugesagt.push(zeile);
    else {
      const auftrag = bucheVermittler(stand, { teamId: k.teamId, activePlayerId: k.activePlayerId, quelle: "ki" });
      if (auftrag.ok) stand = auftrag.gameState;
    }
    gelistet.push(zeile);
  }
  // Erst wenn alle Abgaben stehen: wer fest verkauft hat und noch keinen Ersatz hat, sucht (auch nach einer Absage an einem frueheren Spieltag). Einer nach dem anderen, damit jeder die Angebote davor sieht.
  const buch = [...bisher, ...gelistet].map((zeile) => {
    if (!suchtNochErsatz(zeile)) return zeile;
    const ersatz = kiFehlkaufErsatz(stand, zeile.teamId, saveId);
    if (!ersatz.playerId) return zeile;
    stand = ersatz.gameState;
    const neu = { ...zeile, ersatzPlayerId: ersatz.playerId, ersatzVersuche: (zeile.ersatzVersuche ?? 0) + 1 };
    const inZugesagt = zugesagt.indexOf(zeile);
    if (inZugesagt >= 0) zugesagt[inZugesagt] = neu;
    return neu;
  });
  if (stand === gameState && gelistet.length === 0) return { gameState, bericht: leer };
  return { gameState: { ...stand, seasonState: { ...stand.seasonState, kiFehlkaufBuch: { seasonId: gameState.season.id, liste: buch } } }, bericht: { gelistet, zugesagt } };
}

/** Hook des Spieltagsabschlusses (vor dem Angebots-Vorgang, der die Ersatzangebote beantwortet). Ohne Regel oder ohne Fehlkauf ein No-Op ohne Schreiben. Ein Fehler kippt den Spieltagswechsel nicht (der Aufrufer faengt ihn). */
export function fuehreKiFehlkaufAus(input: { saveId: string; persistence: PersistenceService }): KiFehlkaufBericht {
  const save = input.persistence.getSaveById(input.saveId);
  if (!save) return { gelistet: [], zugesagt: [] };
  const { gameState, bericht } = kiFehlkaufAbschluss(save.gameState, input.saveId);
  if (gameState !== save.gameState) input.persistence.saveSingleplayerState(input.saveId, gameState, { status: save.status });
  return bericht;
}
