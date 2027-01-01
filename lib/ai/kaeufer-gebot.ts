/**
 * KÄUFER-BEWERTUNG DER KI-TEAMS (Scheibe KB1a, 19.12.): jedes KI-Team bietet für Spieler fremder Teams seinen eigenen Preis.
 * Konzept `/mnt/project-files/transferwelt/gesamtkonzept.md` Abschnitt 8c, Regel `docs/regeln/kaeufer-gebot.md`, Stempel `lib/resolve/kaeufer-gebot.ts`.
 *
 * Der Richtpreis (`abloeseFuer`, P1a) sagt nur, ab wann der Verkäufer zuhört. Das GEBOT ist die Sicht des Käufers:
 *   ZB    = Preis, bei dem `buyUtility` gerade so groß ist wie `stopUtility` (dieselbe Funktion wie beim heutigen KI-Kauf und bei der Merkliste),
 *   Gebot = Richtpreis + Eifer × Wissensgrad × (ZB − Richtpreis), Eifer 0,35 allein und 0,80 im Wettstreit (Kern: `kaeufer-gebot-kern.ts`).
 * Deckel: nach Marktwert-Stufe (2,5 / 1,8 / 1,5 × MW), nie über dem freien Kaufbudget (Kasse − Rücklage, Vorstands-Topf, minus schon
 * gebotenes Geld), höchstens 2 Gebote je Team und Abschluss. KLUB-WISSEN (Stempel `kiKlubWissen`, `lib/scouting/klub-wissen.ts`): Marktwert und Richtpreis sind dann
 * die SCHÄTZUNG des bietenden Klubs; den Aufschlag im Wettbieten begrenzt dann für alle gleich `KLUB_WISSEN.aufschlagAnteil` (keine Strafe fürs Nichtwissen).
 * NEBEL: die Kandidaten kommen aus `buildOrganicDraftFrame` mit dem Wissensstand des Teams (`ki-nebel.ts`), kein Sonderwissen; ohne `kiKlubWissen` begrenzt
 * der Wissensgrad (0,4 + 0,12 × Wissensstufe) den Aufschlag über dem Richtpreis.
 *
 * WANN: im Fenster-/Spieltagsabschluss (Mitte-Fenster, Saisonende), nie beim Klick. WIRKUNG: nur der Stand `seasonState.kiGebote`;
 * gebucht wird noch nichts (der Angebotsablauf V1 und der Bieterwettstreit V3 lesen die Gebote später). Ohne den Stempel (Standard alt)
 * oder ohne `OLY_VERHANDLUNG=neu` kauft die KI wie heute, der Stand bleibt leer.
 */
import { vorstandGibtAbloeseFrei } from "@/lib/market/kauf-reserve";
import { gehaltZumUeberzeugen, NACHLEGEN_STUFEN } from "@/lib/market/ueberschuss-nachlegen";
import { ueberhangFensterOffen } from "@/lib/market/fenster-ueberhang-lage";
import { kiUeberschussKaufAktivFuer } from "@/lib/resolve/ki-ueberschuss-kauf";
import { verstaerkungsEifer } from "@/lib/market/ueberschuss-kauf";
import { haltungsEifer } from "@/lib/market/klub-haltung";
import { erloesEifer, kaufRechnungFuerKlub } from "@/lib/market/kauf-rechnung";
import { klubPreisGrenze, STARS_HALTEN_WERTE, verstaerkungAbMarktwert } from "@/lib/market/stars-halten";
import { geschmackFaktoren, managerGeschmackFuer, mitGeschmack } from "@/lib/ai/manager-geschmack";
import { istFrischVerlaengert } from "@/lib/market/verlaengert-sperre";
import { tischPreisFuer } from "@/lib/ai/kaeufer-tischpreis";
import { kiFensterPlanAktivFuer } from "@/lib/resolve/ki-fenster-plan";
import { spezialistGewichtFuer } from "@/lib/ai/kaeufer-bedarf";
import { achsWerte, istSpitzeFuer, philosophieFaktor, philosophieFuer } from "@/lib/ai/klub-philosophie";
import { kaufPflegeFuer } from "@/lib/ai/ki-klub-pflege";
import { MW_PARAMETER } from "@/lib/ai/mehr-wechsel-parameter";
import { gemerktJe, mitRechenMerker } from "@/lib/foundation/rechen-merker";
import { angebotReserviert } from "@/lib/market/angebot-lesen";
import { erwarteteKaderIds, kaderAmWechselAktiv, kiAbgabeErlaubt, kiEntscheidetAbgabe } from "@/lib/market/erwarteter-kader";
import { mehrWechselAktivFuer } from "@/lib/resolve/mehr-wechsel";
import { istUnverkaeuflich } from "@/lib/market/unverkaeuflich";
import { nurNochAbloesefrei } from "@/lib/market/vorvertrag-lesen";
import { ersatzDeckelAktivFuer } from "@/lib/resolve/ersatz-deckel";
import { buildOrganicDraftFrame } from "@/lib/ai/organic-squad/draft-adapter";
import { nachfolgerGesuchtFuer } from "@/lib/alter/karriere-vorzeichen-lesen";
import { buildStepTeamState, createOrganicPlanStepState } from "@/lib/ai/organic-squad/draft-builder";
import { SOLIDE_THRESHOLD, type OrganicPlayerView } from "@/lib/ai/organic-squad/types";
import { buyUtility, stopUtility } from "@/lib/ai/organic-squad/utility";
import { mitWerbeBonus } from "@/lib/ai/werbe-wahl";
import { verleihPufferFuer } from "@/lib/finance/geldverleiher";
import { HANDELSKLUB, istHandelsklub } from "@/lib/finance/handelsklub";
import { istKiTeam } from "@/lib/ai/ki-merkliste";
import { GERUECHTE, geruechtSpieler } from "@/lib/morale/presse-geruechte";
import { kaderVollFuerKauf } from "@/lib/foundation/entwicklungsplaetze-kader";
import { klubPlanVon } from "@/lib/ai/klub-plan-lesen";
import { istMittelFensterOffen, mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";
import { transferWechselAktiv } from "@/lib/market/transfer-wechsel-fenster";
import { klubPlanRegelAktivFuer } from "@/lib/resolve/klub-plan";
import { kiBeobachterAktivFuer } from "@/lib/resolve/ki-beobachter";
import { kiKaeuferAktivFuer } from "@/lib/resolve/ki-kaeufer";
import { kalenderFuer } from "@/lib/season/saison-kalender";
import { seededFormJitter } from "@/lib/lineups/legacy-lineup-modifiers";
import { istAuslandKlubId, sichtFuerVerein } from "@/lib/market/ausland-direktkauf";
import { auslandsVorauswahl, auslandsZiele } from "@/lib/market/ki-direkt-ausland";
import { mindestGehaltImWechsel } from "@/lib/market/wechsel-gehalt";
import { gehaltZuTeuer, istKlamm } from "@/lib/ai/gehalts-falle";
import { OHNE_TAUSCH_MINDESTKADER, kiOhneTauschAktivFuer } from "@/lib/resolve/ki-ohne-tausch";
import { abnehmerVorschau } from "@/lib/ai/ki-tausch-abnehmer";
import { kiTauschAktivFuer, schonGewechselt, verkaeuferKapazitaetFuer, tauschKandidaten, volltauschFuer, waehleTauschAbgang } from "@/lib/ai/ki-tausch";
import { alleTransferlisten, gueltigerWunschpreis, transferlisteAktiv } from "@/lib/market/transferliste";
import { baueKiSichtKontext, kiWissensStufe } from "@/lib/ai/ki-nebel";
import { klubWissenFuer, type KlubWissenParameter } from "@/lib/scouting/klub-wissen";
import { EINSTIEG, einstiegsGebot, LETZTES_JAHR, letztesJahrGebot } from "@/lib/ai/kaeufer-einstieg";
import { normalPreisAktivFuer } from "@/lib/resolve/normal-preis";
import { kaeuferEinstiegAktivFuer } from "@/lib/resolve/kaeufer-einstieg";
import {
  KB_MAX_GEBOTE_JE_TEAM,
  KB_MAX_ZIELE_PRUEFEN,
  KbBudget,
  kbDeckelFaktor,
  kbGebot,
  kbWissensgrad,
  kbWettstreit,
  kbZahlungsbereitschaft,
  KB_EIFER_ALLEIN,
  type KbBieter,
} from "@/lib/ai/kaeufer-gebot-kern";
import type { GameState, KiGebot, Player, RosterEntry } from "@/lib/data/olyDataTypes";
import { abloeseFuerMitStufe, restSaisonenMitBruchteil } from "@/lib/market/abloese-modell";
import {
  KV_MAX_ALTERNATIVEN,
  KV_N_OBERGRENZE_MW,
  kvErsatzGrenze,
  kvGelegenheitSchwelle,
  kvIstGelegenheitsPreis,
  kvVerfuegbarkeitPreis,
  type KvAlternative,
} from "@/lib/ai/kaeufer-verfuegbarkeit-kern";
import { kvSichtFuer, neuerKvCache, type KvCache, type KvSicht } from "@/lib/ai/kaeufer-verfuegbarkeit";
import { rosterMaxFuer } from "@/lib/ai/organic-squad/types";
import { kaderPlusFuer } from "@/lib/resolve/kader-regel";
import { kaeuferGebotFuer } from "@/lib/resolve/kaeufer-gebot";
import { gemeinsamerMarktFuer } from "@/lib/resolve/gemeinsamer-markt";
import { kaeuferVerfuegbarkeitFuer } from "@/lib/resolve/kaeufer-verfuegbarkeit";
import { verhandlungNeuFuer } from "@/lib/resolve/verhandlung-regel";

/** Gilt die Käufer-Bewertung für diesen Spieltag? Oberschalter `verhandlungNeuFuer` UND eigener Stempel müssen „neu“ sein. */
export function kaeuferGebotAktiv(gameState: GameState, matchdayId?: string | null): boolean {
  return verhandlungNeuFuer(gameState, matchdayId) && kaeuferGebotFuer(gameState, matchdayId) === "neu";
}

/** Gilt KB1b (Verfügbarkeit, Ersatz-Deckel, Gelegenheitskauf, Abgabedruck)? Käufer-Bewertung UND eigener Stempel `kaeuferVerfuegbarkeit` müssen „neu“ sein. */
export function kaeuferVerfuegbarkeitAktiv(gameState: GameState, matchdayId?: string | null): boolean {
  return kaeuferGebotAktiv(gameState, matchdayId) && kaeuferVerfuegbarkeitFuer(gameState, matchdayId) === "neu";
}

/** KB1b-Zustand eines Abschlusses: Sicht auf die Verkäufer (gemerkt) und die Teams, die ihren Gelegenheitskauf dieser Saison schon hatten. */
type KvLauf = { cache: KvCache; gelegenheitSchonGenutzt: ReadonlySet<string> };

type Ziel = {
  playerId: string;
  besitzerTeamId: string;
  marktwert: number;
  /** Der Richtpreis, ab dem der Verkäufer zuhört (mit KB1b nach Verfügbarkeit: Abschlag oder Aufpreis). */
  richtpreis: number;
  /** Der Richtpreis ohne Verfügbarkeit (P1a). */
  richtpreisNormal: number;
  /** Schwelle „lieber nichts tun“ für dieses Ziel (bei einem Gelegenheitskauf gesenkt). */
  stoppZiel: number;
  /** KB1b: nur durch die gesenkte Schwelle ein Ziel. */
  gelegenheit: boolean;
  /** NACHLEGEN: ueber dem normalen Angebot, damit er Ja sagt. */
  gehaltFaktor?: number;
  sicht: KvSicht | null;
  stufe: number | null;
  vorsprung: number;
  deckelPreis: number;
  view: OrganicPlayerView;
  disziplinId: string | null;
  /** KI-TAUSCH: der Gehaltsrahmen reicht nur mit einem Abgang (gewaehlt erst bei der Nennung). */
  tausch: boolean;
  /** VOLLTAUSCH: der Kader ist voll, der Abgang muss klar schlechter sein und direkt zum Verkaeufer gehen. */
  volltausch: boolean;
  /** KI-TAUSCH: das Gehalt, das der Verkaeufer mit dem Ziel abgibt (sein Rahmen nach dem Abgang). */
  besitzerGehalt: number;
  /** MEHR_WECHSEL: sein Verein gaebe ihn nicht her; nur ein Gebot ueber Wert kommt in Frage. */
  nurUeberWert: boolean;
  /** MEHR_WECHSEL: Gebot nach einer Absage, so viel mindestens (sonst `null`). */
  nachlegen: number | null;
  /** NORMALPREIS: nur im letzten Vertragsjahr gesetzt, der Grundpreis (Vertragslage schon drin), ueber den er kaum geht. */
  letztesJahr?: number;
  /** KI_KLUB_WISSEN: Faktor auf das erste Gebot (unter 1, wenn er den Preis nicht kennt). */
  eroeffnungFaktor?: number;
  /** KI_KLUB_WISSEN: Spielraum zum Nachlegen und die teuerste Forderung, die noch in seine Spanne passt. */
  lern?: { spielraum: number; forderungBis: number };
  /** MARKTRUNDEN: `richtpreis` ist schon der Preis vom Tisch; `null` = dort nicht zu haben. */
  amTisch?: number | null;
};

type TeamRechnung = {
  teamId: string;
  zustand: ReturnType<typeof buildStepTeamState>;
  stopp: number;
  budget: KbBudget;
  ziele: Ziel[];
  wissen: (playerId: string) => number;
  /** KI-TAUSCH: freier Gehaltsrahmen des Teams (`null` = nicht gedeckelt) und schon vergebene Abgaenge dieses Abschlusses. */
  gehaltFrei: number | null;
  abgaengeVergeben: Set<string>;
  /** MEHR_WECHSEL: hoechstens so viele Gebote (ohne die Regel `KB_MAX_GEBOTE_JE_TEAM`). */
  maxGebote: number;
  /** KI_KLUB_WISSEN: der Klub rechnet mit seiner Schaetzung; der Richtpreis in `ziele` ist dann der erwartete. */
  schaetzt: boolean;
};

export type KaeuferGeboteErgebnis = {
  gebote: KiGebot[];
  /** Gebote, die im Wettstreit unterlegen waren (keine Ersatzrunde in KB1a). */
  verloren: number;
  /** Je Team: wie viele Ziele die Rechnung geprüft hat (Messung). */
  geprueft: number;
  /** KB1b: Teams, die in dieser Saison ihren Gelegenheitskauf (Gebot) hatten, einschließlich früherer Fenster. */
  gelegenheitTeams: string[];
  /** KB1b (Messung): wie oft der Ersatz-Deckel die Zahlungsbereitschaft gesenkt hat, wie oft ein Gebot ein Gelegenheitskauf war. */
  ersatzGriff: number;
  nichtZuHaben: number;
};

/** KLUB-PLAN: `anteil` der bezahlbaren Wünsche führt in dieser Runde die Liste an, `streuung` würfelt ihre Reihenfolge (in Plätzen). */
export const KB_PLAN = { anteil: 0.8, streuung: 1.5, wartetAbSpieltagen: 3, wartetVorrang: 2 } as const;

/**
 * Die Wünsche des Klub-Plans, die er jetzt bezahlen kann, mit ihrem Platz in dieser Runde (kleiner = zuerst). Leer ohne Plan (alte Spiele).
 * Gesät je Klub, Spieltag und Spieler: gleiche Lage, gleiches Ergebnis, von außen aber nicht vorherzusehen.
 */
export function planWunschFolge(gameState: GameState, teamId: string, saveId: string | null): Map<string, { platz: number; hoechstpreis: number }> {
  const folge = new Map<string, { platz: number; hoechstpreis: number }>();
  const wuensche = klubPlanVon(gameState, teamId)?.wuensche ?? [];
  const lauf = `${saveId ?? ""}|${teamId}|${gameState.season.id}|${gameState.matchdayState?.matchdayId ?? ""}`;
  const wurf = (schluessel: string) => (seededFormJitter(`kb-plan|${lauf}|${schluessel}`, 1) + 1) / 2;
  // KI_BEOBACHTER (M14): wen er seit mehreren Spieltagen will, den bietet er sicher an und zuerst.
  const ids = kiBeobachterAktivFuer(gameState) ? gameState.season.matchdayIds ?? [] : [];
  const jetzt = ids.indexOf(gameState.matchdayState?.matchdayId ?? "");
  const wartetLange = (seit: string | null) => {
    const ab = seit == null ? -1 : ids.indexOf(seit);
    return ab >= 0 && jetzt - ab >= KB_PLAN.wartetAbSpieltagen;
  };
  wuensche.forEach((w, i) => {
    if (w.weg !== "kasse" && w.weg !== "raten" && w.weg !== "erst_verkaufen") return;
    const lange = wartetLange(w.seit);
    if (!lange && wurf(`an|${w.playerId}`) >= KB_PLAN.anteil) return;
    folge.set(w.playerId, { platz: i + wurf(`ort|${w.playerId}`) * KB_PLAN.streuung - (lange ? KB_PLAN.wartetVorrang : 0), hoechstpreis: w.hoechstpreis });
  });
  return folge;
}

/** KLUB-PLAN: so viele KI-Klubs (Anteil, je Saison gewürfelt) sparen ihre Käufe beim Saisonwechsel für die Preseason auf. */
export const KB_PRESEASON_ANTEIL = 0.5;

/**
 * Wartet dieser Klub mit dem Bieten bis zur Preseason? Nur neue Spiele (Klub-Plan) mit Saisonkalender, und nur, wenn ein Kauf erst am Saisonwechsel
 * käme (nach dem Fenster zur Saisonmitte bis zur neuen Saison). In der Preseason bieten dann alle wieder. Abgemachte Wechsel sind nicht betroffen.
 */
export function kaufWartetAufPreseason(gameState: GameState, teamId: string, saveId: string | null): boolean {
  if (!klubPlanRegelAktivFuer(gameState) || kalenderFuer(gameState) == null || !transferWechselAktiv(gameState)) return false;
  if ((gameState.gamePhase ?? "season_active") === "season_active") {
    const mitte = mittelSpieltagNummer(gameState);
    if (mitte == null || (gameState.season.currentMatchday ?? 1) <= mitte || istMittelFensterOffen(gameState)) return false;
  }
  return (seededFormJitter(`kb-preseason|${saveId ?? ""}|${gameState.season.id}|${teamId}`, 1) + 1) / 2 < KB_PRESEASON_ANTEIL;
}

function besteDisziplin(zustand: TeamRechnung["zustand"], view: OrganicPlayerView): string | null {
  let beste: string | null = null;
  let bester = 0;
  for (const need of zustand.disciplineNeeds) {
    const wert = view.disciplineRatings[need.disciplineId] ?? 0;
    if (wert <= SOLIDE_THRESHOLD) continue;
    const punkte = need.needWeight * wert;
    if (punkte > bester) {
      bester = punkte;
      beste = need.disciplineId;
    }
  }
  return beste;
}

/** Der Richtpreis eines Ziels hängt nicht am Käufer: in einem Gebotslauf je Verkäuferstand und Kadereintrag einmal. */
function richtpreisGemerkt(stand: GameState, spieler: Player, eintrag: RosterEntry, saveId: string | null, abgabedruck?: number) {
  return gemerktJe(`richtpreis|${saveId ?? ""}|${abgabedruck ?? ""}`, stand, eintrag, () =>
    abloeseFuerMitStufe(stand, spieler, eintrag, { ohneStempel: true, saveId, ...(abgabedruck == null ? {} : { abgabedruck }) }),
  );
}

/** Bereitet ein KI-Team vor: Nutzen-Zustand, Kaufbudget, geordnete Ziele (nach Vorsprung). Rein, schreibt nichts. */
function bereiteTeamVor(
  gameState: GameState,
  teamId: string,
  fremde: ReadonlyArray<{ spieler: Player; eintrag: RosterEntry }>,
  saveId: string | null,
  kv: KvLauf | null,
  /** TRANSFERLISTE (22.12.): Wunschpreise der Gelisteten (`teamId:playerId`); wer einen nennt, mit dem rechnet der Kaeufer. */
  wunschpreise: ReadonlyMap<string, number> | null = null,
  wissenParameter?: KlubWissenParameter,
): TeamRechnung | null {
  const team = gameState.teams.find((eintrag) => eintrag.teamId === teamId);
  if (!team) return null;
  const eigene = new Set(gameState.rosters.filter((eintrag) => eintrag.teamId === teamId).map((eintrag) => eintrag.playerId));
  // VOLLTAUSCH (lib/ai/ki-tausch.ts): ein voller Klub bewertet seine Ziele so, als waere sein schwaechster Ergaenzungsspieler schon weg.
  const volltausch = volltauschFuer(gameState, teamId);
  const weg = volltausch ? tauschKandidaten(gameState, teamId)[0]?.eintrag.playerId ?? null : null;
  // KARRIERE-VORZEICHEN (26.12.): wer einen Nachfolger braucht, plant ohne den Spieler.
  const nachfolge = nachfolgerGesuchtFuer(gameState, teamId);
  const startkader = gameState.players.filter((spieler) => eigene.has(spieler.id) && spieler.id !== weg && !nachfolge.has(spieler.id));
  const kandidaten = fremde.filter((zeile) => zeile.eintrag.teamId !== teamId).map((zeile) => zeile.spieler);
  if (kandidaten.length === 0) return null;
  const identity = gameState.teamIdentities.find((eintrag) => eintrag.teamId === teamId);
  // KI_KLUB_WISSEN: was dieser Klub ueber die Kandidaten weiss (`null` = echte Werte).
  const klubWissen = klubWissenFuer(gameState, teamId, wissenParameter);
  const neuerNormalpreis = normalPreisAktivFuer(gameState);
  const frame = buildOrganicDraftFrame({ gameState, team, identity, startingSquad: startkader, candidates: kandidaten, draftSeed: null, marktModus: true, marktwertSicht: klubWissen ? (spieler) => klubWissen.spieler(spieler).marktwert : undefined });
  // MEHR_WECHSEL (Chris 22.12.: „man darf nicht zaghaft sein“): Grenze ist das Geld in der Kasse bis auf einen kleinen Sockel und die Sperre des Vorstands, die im
  // Gehaltsrahmen schon steckt; der zusaetzliche Planpuffer (Anteil der Gehaltssumme) faellt beim Bieten weg.
  const mehr = mehrWechselAktivFuer(gameState);
  const rahmenPlan = { ...frame.planInput, candidates: mitWerbeBonus(gameState, teamId, frame.planInput.candidates) };
  // Der Verleih-Puffer des Geldverleihers bleibt auch beim Bieten liegen.
  const plan = mehr
    ? { ...rahmenPlan, economy: { ...rahmenPlan.economy, cashBuffer: Math.min(rahmenPlan.economy.cashBuffer ?? 0, MW_PARAMETER.ruecklageSockel) + verleihPufferFuer(gameState, teamId) } }
    : rahmenPlan;
  const zustand = buildStepTeamState(plan, createOrganicPlanStepState(plan));
  const stopp = stopUtility(zustand);
  // KAUFBUDGET aus der Bilanz: Kasse über der Rücklage, begrenzt vom freien Investitionstopf des Vorstands (Konzept 8c, Deckel 1 und 2).
  const kasse = Math.max(0, plan.economy.cash - (plan.economy.cashBuffer ?? 0));
  const frei = plan.economy.feeCap != null ? Math.min(kasse, plan.economy.feeCap) : kasse;
  // MEHR_WECHSEL: die Rechnung laeuft im Fenster mehrfach; was schon in Angeboten und Vormerkungen steckt, ist ausgegeben.
  const reserviert = mehr
    ? angebotReserviert(gameState, teamId) + (gameState.seasonState.kaufVormerkungen ?? []).filter((v) => v.teamId === teamId).reduce((s, v) => s + Math.max(0, v.reserviert ?? 0), 0)
    : 0;
  const budget = new KbBudget(Math.max(0, frei - reserviert));
  // MEHR_WECHSEL: ein Klub bietet nie zweimal in derselben Saison fuer denselben Spieler; so rueckt er beim naechsten Lauf aufs naechstbeste Ziel.
  // Ausnahme NACHLEGEN: wurde genau ein Gebot abgelehnt, darf er noch einmal, dann deutlich hoeher.
  const bisher = new Map<string, Array<{ status: string; betrag: number }>>();
  for (const a of mehr ? gameState.seasonState.angebote ?? [] : []) {
    if (a.seasonId !== gameState.season.id || a.kaeuferTeamId !== teamId) continue;
    bisher.set(a.playerId, [...(bisher.get(a.playerId) ?? []), a]);
  }
  const nachlegbar = new Map<string, number>();
  // KI_BEOBACHTER (K3): mit KI-Angeboten legt der Klub nur noch ueber `ki-nachfassen.ts` nach (hier entstuende daraus nie ein zweites Angebot).
  const nachfassen = kiBeobachterAktivFuer(gameState) && kiKaeuferAktivFuer(gameState);
  for (const [playerId, liste] of nachfassen ? [] : bisher) if (liste.length === 1 && liste[0]!.status === "abgelehnt") nachlegbar.set(playerId, liste[0]!.betrag);
  const schonVersucht = new Set([...bisher.keys()].filter((playerId) => !nachlegbar.has(playerId)));
  const gehaltFrei = plan.economy.salaryCap;
  const rosterMin = plan.economy.rosterMin ?? 0;
  // OHNE TAUSCH (Stempel `kiOhneTausch`): der Abgang geht an einen dritten Klub, der Verkaeufer bekommt nichts zurueck (kein Rahmen bei ihm zu pruefen, auch ein Mensch).
  const ohneTausch = kiOhneTauschAktivFuer(gameState);
  const gewechselt = schonGewechselt(gameState);
  const eintragJeSpieler = new Map(fremde.map((zeile) => [zeile.spieler.id, zeile] as const));
  const sichtKontext = baueKiSichtKontext(gameState, teamId);
  const ziele: Ziel[] = [];
  const kaderGroesse = new Map<string, number>();
  const eigeneTeamIds = new Set(gameState.teams.map((eintrag) => eintrag.teamId));
  for (const eintrag of gameState.rosters) kaderGroesse.set(eintrag.teamId, (kaderGroesse.get(eintrag.teamId) ?? 0) + 1);
  // KI_DIREKT_AUSLAND: die Kader der Auslandsklubs stehen nicht in `rosters`; sie kommen mit den Zielen (`fremde`) und enthalten den ganzen Kader.
  for (const { eintrag } of fremde) if (eintrag.teamId !== teamId && !eigeneTeamIds.has(eintrag.teamId)) kaderGroesse.set(eintrag.teamId, (kaderGroesse.get(eintrag.teamId) ?? 0) + 1);
  // KB1b: der eine Gelegenheitskauf je Team und Saison, nur mit freiem Kaderplatz (Konzept 8c).
  const amWechsel = kaderAmWechselAktiv(gameState);
  const eigenerKader = amWechsel ? erwarteteKaderIds(gameState, teamId).size : (kaderGroesse.get(teamId) ?? 0);
  const gelegenheitFrei = kv != null && !kv.gelegenheitSchonGenutzt.has(teamId) && eigenerKader < rosterMaxFuer(kaderPlusFuer(gameState));
  const stoppGelegenheit = gelegenheitFrei ? kvGelegenheitSchwelle(stopp) : stopp;
  // SPEZIALISTEN (Stempel `kaufBedarf`): wer eine Luecke in einem Kernwert schliesst, rueckt in der Vorauswahl und in der Zielliste nach vorn.
  // KLUB_PHILOSOPHIE: wer eine Linie hat, ordnet nach ihr statt nach den Kernwert-Luecken.
  const linie = philosophieFuer(gameState, teamId);
  const luecken = linie ? null : spezialistGewichtFuer(gameState, teamId);
  // KI_KLUB_PFLEGE: Ausbildungsklubs ziehen Talente und fehlende Fuehrungsfiguren vor.
  const pflege = kaufPflegeFuer(gameState, teamId);
  const spezialist = (playerId: string, view?: OrganicPlayerView) => {
    const zeile = pflege ? eintragJeSpieler.get(playerId) : null;
    const pflegeGewicht = zeile ? pflege!.gewicht(zeile.spieler) : 1;
    if (!linie) return luecken!(playerId) * pflegeGewicht;
    return (view ? philosophieFaktor(linie, view) : 1) * pflegeGewicht;
  };
  // STARS_HALTEN: ein reicher Klub sucht aktiv Verstaerkungen im Ausland (besser als sein achtbester) und senkt dafuer die Schwelle wie fuer einen Wunsch.
  const verstaerkungAb = verstaerkungAbMarktwert(gameState, teamId);
  const istVerstaerkung = (verkaeuferTeamId: string, marktwert: number) => verstaerkungAb != null && istAuslandKlubId(verkaeuferTeamId) && marktwert > verstaerkungAb;
  // KLUB_PHILOSOPHIE, sparen: steht ein Spitzenwunsch erst nach einem Verkauf oder zum Sommer an, geht das Geld nicht in die Breite.
  const spart =
    linie != null &&
    !linie.steht &&
    !linie.grundbedarf &&
    (klubPlanVon(gameState, teamId)?.wuensche ?? []).some(
      (w) => (w.weg === "erst_verkaufen" || w.weg === "sommer") && istSpitzeFuer(linie, achsWerte(eintragJeSpieler.get(w.playerId)?.spieler)),
    );
  // UEBERSCHUSS_KAUF: viel Geld uebrig senkt die Schwelle fuer klare Verstaerkungen und zieht sie in der Zielliste vor.
  const eifer = erloesEifer(gameState, teamId, haltungsEifer(gameState, teamId, verstaerkungsEifer(gameState, teamId)));
  // KAUF_RECHNUNG: Wiederverkaufswert und sofortige Hilfe gehen in den Nutzen jedes Ziels.
  const rechnung = kaufRechnungFuerKlub(gameState, teamId);
  const neinVorher = kiUeberschussKaufAktivFuer(gameState);
  // KLUB_PLAN (K2): seine Wünsche stehen vorn und dürfen bis zu seinem Höchstpreis die Schwelle wie ein Gelegenheitskauf senken.
  const planWuensche = planWunschFolge(gameState, teamId, saveId);
  const stoppWunsch = kvGelegenheitSchwelle(stopp);
  const klamm = istKlamm(gameState, teamId);
  // KI_DIREKT_AUSLAND: vom Ausland nur die Spieler genau rechnen, die sich fuer diesen Klub lohnen koennen.
  const kandidatenViews = auslandsVorauswahl(
    plan.candidates,
    (view) => istAuslandKlubId(eintragJeSpieler.get(view.playerId)?.eintrag.teamId),
    (view) => (view.marketValue * 0.1 > budget.frei ? Number.NEGATIVE_INFINITY : buyUtility({ ...view, preisAbloese: view.marketValue }, zustand) * spezialist(view.playerId, view)),
  );
  for (const kandidat of kandidatenViews) {
    const zeile = eintragJeSpieler.get(kandidat.playerId);
    // WECHSEL_GEHALT: er kommt nur fuer deutlich mehr Gehalt; damit rechnen Nutzen, Rahmen und Abgang.
    const mindest = mindestGehaltImWechsel(gameState, zeile?.eintrag);
    const mitGehalt = mindest > kandidat.salary ? { ...kandidat, salary: mindest } : kandidat;
    const view = rechnung ? { ...mitGehalt, ...rechnung(mitGehalt.playerId, mitGehalt.marketValue) } : mitGehalt;
    if (!zeile || schonVersucht.has(view.playerId) || gewechselt.has(view.playerId)) continue;
    // GEHALTSFALLE: auch das Mindestgehalt im Wechsel darf einen klammen Klub nicht ueberteuern.
    if (klamm && gehaltZuTeuer(gameState, teamId, view.salary, view.marketValue)) continue;
    // Verkäufer unter dem Mindestkader gibt keinen Spieler her (Konzept 8c, „nicht zu haben“; die Feinheiten kommen mit KB1b).
    // KADER_AM_WECHSEL (22.12.): es zaehlt der Kader des Verkaeufers am Wechseltag; wer als Mensch selbst entscheidet, bekommt das Angebot trotzdem.
    if (amWechsel) {
      if (kiEntscheidetAbgabe(gameState, zeile.eintrag.teamId) && !kiAbgabeErlaubt(gameState, zeile.eintrag.teamId, view.playerId)) continue;
    } else if ((kaderGroesse.get(zeile.eintrag.teamId) ?? 0) <= (mehr ? Math.max(rosterMin, MW_PARAMETER.mindestKader) : rosterMin)) continue;
    // KI-TAUSCH: reicht der freie Gehaltsrahmen nicht, kommt das Ziel nur in Frage, wenn ein eigener Abgang das Gehalt deckt (Kauf und Abgang sind im Wechsel gekoppelt).
    const brauchtTausch = volltausch || (gehaltFrei != null && view.salary > gehaltFrei);
    // Gehoert das Ziel einem Menschen, gibt es keinen Tausch (kein ungefragter Tauschspieler), nur Geld.
    // MEHR_WECHSEL: der Abgang muss nicht beim Verkaeufer landen (dritter Klub oder Abfindung), das geht auch bei einem Menschen als Verkaeufer.
    if (!amWechsel && ohneTausch && istKiTeam(gameState, zeile.eintrag.teamId) && (kaderGroesse.get(zeile.eintrag.teamId) ?? 0) <= OHNE_TAUSCH_MINDESTKADER) continue;
    if (brauchtTausch && !(kiTauschAktivFuer(gameState) && (mehr || ohneTausch || istKiTeam(gameState, zeile.eintrag.teamId)) && waehleTauschAbgang(gameState, teamId, view.salary, gehaltFrei ?? Number.POSITIVE_INFINITY, new Set(), mehr || ohneTausch ? null : verkaeuferKapazitaetFuer(gameState, zeile.eintrag.teamId, zeile.eintrag.salary ?? 0), volltausch ? view.marketValue : null, null, view.marketValue) != null)) continue;
    if (spart && philosophieFaktor(linie!, view) < 1) continue;
    // UEBERSCHUSS_KAUF: wer ohnehin Nein sagt, belegt keinen Gebotsplatz; das naechstbeste Ziel rueckt nach (gleiche Rechnung wie beim Abschluss).
    const gehaltFaktor = neinVorher ? gehaltZumUeberzeugen(gameState, view.playerId, teamId) : NACHLEGEN_STUFEN[0];
    if (gehaltFaktor == null) continue;
    // Billige Vorprüfung: schon beim kleinstmöglichen Richtpreis (0,1 × MW) verliert „kaufen“ gegen „nichts tun“? Dann weiter.
    const wunsch = wunschpreise?.get(`${zeile.eintrag.teamId}:${view.playerId}`) ?? null;
    const geplant = planWuensche.get(view.playerId) ?? null;
    // KLUB_PHILOSOPHIE: fehlt die Linie noch, darf ein Spitzenspieler dafuer die Schwelle wie ein Wunsch senken (Geld buendeln statt Breite).
    const spitze = linie != null && !linie.steht && !linie.grundbedarf && istSpitzeFuer(linie, view);
    // Verstaerkung nur, wenn sie zur Linie passt.
    const verstaerkung = istVerstaerkung(zeile.eintrag.teamId, view.marketValue) && !(linie && philosophieFaktor(linie, view) < 1);
    const mehrEifer = linie && philosophieFaktor(linie, view) < 1 ? 1 : eifer(view.marketValue);
    const schwelleVor = (geplant || spitze || verstaerkung ? Math.min(stoppGelegenheit, stoppWunsch) : stoppGelegenheit) / mehrEifer;
    if (!(buyUtility({ ...view, preisAbloese: Math.min(0.1 * view.marketValue, wunsch ?? Infinity) }, zustand) > schwelleVor)) continue;
    // Beim Auslandsklub rechnen Preis und Verfuegbarkeit auf seiner Sicht (dieselbe wie bei seiner Antwort); bei unseren Teams ist sie der Spielstand selbst.
    const verkaeuferStand = sichtFuerVerein(gameState, zeile.eintrag.teamId);
    const richtpreisErgebnis = richtpreisGemerkt(verkaeuferStand, zeile.spieler, zeile.eintrag, saveId);
    if (!richtpreisErgebnis || richtpreisErgebnis.ergebnis.abloesefrei) continue;
    // KI_KLUB_WISSEN: Marktwert und Wunschpreis, wie der Klub sie einschaetzt (genau erst voll gescoutet oder mit der Gegenforderung).
    const gewusst = klubWissen?.spieler(zeile.spieler) ?? null;
    const marktwert = gewusst ? gewusst.marktwert : richtpreisErgebnis.ergebnis.marktwert;
    const eingeschaetzt = (preis: number) => (gewusst ? Math.round(preis * gewusst.wunschFaktor * 100) / 100 : preis);
    const richtpreisNormal = eingeschaetzt(richtpreisErgebnis.ergebnis.richtpreis);
    let richtpreis = richtpreisNormal;
    let sicht: KvSicht | null = null;
    let nurUeberWert = false;
    if (kv) {
      // KB1b: Verfügbarkeit des Verkäufers. „Nicht zu haben“ gibt kein Gebot; gelistet (oder Abgabedruck) senkt, nicht gelistet hebt den Richtpreis.
      sicht = kvSichtFuer(verkaeuferStand, kv.cache, zeile.eintrag.teamId, view.playerId);
      if (!sicht) continue;
      // MEHR_WECHSEL: „nicht zu haben“ gilt nicht gegen einen reichen Klub, der klar ueber Wert bietet (nur KI-Verkaeufer).
      const ueber = MW_PARAMETER.ueberWert * marktwert;
      nurUeberWert = sicht.status === "nicht-zu-haben";
      if (nurUeberWert && !(mehr && ueber > 0 && budget.frei >= MW_PARAMETER.reichAbVielfachem * ueber && istKiTeam(verkaeuferStand, zeile.eintrag.teamId))) continue;
      // Nicht gelistet: Richtpreis ohne den Abgabedruck der Ablöse (der gilt nur für gelistete), dazu der Aufpreis.
      const ohneDruck = !sicht.zuHaben && sicht.abgabedruck > 0
        ? eingeschaetzt(richtpreisGemerkt(verkaeuferStand, zeile.spieler, zeile.eintrag, saveId, 0)?.ergebnis.richtpreis ?? richtpreisErgebnis.ergebnis.richtpreis)
        : richtpreisNormal;
      richtpreis = nurUeberWert
        ? Math.round(MW_PARAMETER.ueberWert * marktwert * 100) / 100
        : neuerNormalpreis && !sicht.zuHaben
          ? ohneDruck
          : kvVerfuegbarkeitPreis({ richtpreis: richtpreisNormal, richtpreisOhneDruck: ohneDruck, zuHaben: sicht.zuHaben, bedeutung: sicht.bedeutung }).preis;
    }
    // Zu hoch: faellt an Budget oder Nutzen heraus. Niedrig: mehr Teams wollen ihn (und die Gelegenheits-Schwelle sinkt). Ohne: eigene Schaetzung.
    if (wunsch != null) richtpreis = wunsch;
    // NORMALPREIS: auslaufender Vertrag, dann weder „ueber Wert“ noch ein Ziel, das der Verein nicht hergibt.
    const rest = neuerNormalpreis ? restSaisonenMitBruchteil(verkaeuferStand, zeile.eintrag) : null;
    const letztesJahr = rest != null && rest <= 1;
    if (letztesJahr && nurUeberWert) continue;
    const abgelehnt = nachlegbar.get(view.playerId);
    const nachlegen =
      abgelehnt == null
        ? null
        : Math.round(Math.max(richtpreis, MW_PARAMETER.nachlegenWert * marktwert, MW_PARAMETER.nachlegenSchritt * abgelehnt) * 100) / 100;
    if (nachlegen != null) richtpreis = nachlegen;
    // SPIELERVERMITTLER: der Vermittler verlangt weniger als den Richtpreis. Mit ihm rechnen, sonst faellt jeder Klub heraus, der die volle Abloese nicht zahlen koennte.
    richtpreis = (zeile as { vermittlerPreis?: number }).vermittlerPreis ?? richtpreis;
    if (!(richtpreis > 0) || richtpreis > budget.frei) continue;
    // HANDELSKLUB: nur guenstig kaufen (sonst entstehen Gebote, die die Buchung ohnehin abweist).
    if (istHandelsklub(gameState, teamId) && richtpreis > marktwert * HANDELSKLUB.kaufDeckel + 0.05) continue;
    // KI_KLUB_PFLEGE: keinen Aufschlag fuer alte Mitlaeufer.
    if (pflege?.zuTeuer(zeile.spieler, richtpreis, marktwert)) continue;
    const nutzen = buyUtility({ ...view, preisAbloese: richtpreis }, zustand);
    let stoppZiel = stopp;
    let gelegenheit = false;
    if (!(nutzen - stopp > 0) && ((geplant && richtpreis <= geplant.hoechstpreis) || spitze || verstaerkung) && nutzen - stoppWunsch > 0) {
      stoppZiel = stoppWunsch;
    } else if (!(nutzen - stopp > 0) && mehrEifer > 1 && nutzen - stopp / mehrEifer > 0) {
      stoppZiel = stopp / mehrEifer;
    } else if (!(nutzen - stopp > 0)) {
      // Gelegenheitskauf: ein gelisteter Spieler unter 80 % seines normalen Richtpreises darf die Schwelle um 15 % senken.
      if (!(kv && gelegenheitFrei && sicht?.zuHaben && kvIstGelegenheitsPreis(richtpreis, richtpreisNormal) && nutzen - stoppGelegenheit > 0)) continue;
      stoppZiel = stoppGelegenheit;
      gelegenheit = true;
    }
    const vorsprung = nutzen - stoppZiel;
    const stufe = richtpreisErgebnis.stufe;
    // STARS_HALTEN: unter unseren KI-Klubs nie weit ueber Marktwert; verlangt der Klub mehr, laesst er es.
    const klubGrenze = klubPreisGrenze(gameState, teamId, zeile.eintrag.teamId, view.playerId);
    if (richtpreis > klubGrenze + 0.005) continue;
    ziele.push({
      playerId: view.playerId,
      ...(gehaltFaktor > NACHLEGEN_STUFEN[0] ? { gehaltFaktor } : {}),
      besitzerTeamId: zeile.eintrag.teamId,
      marktwert,
      richtpreis,
      richtpreisNormal,
      stoppZiel,
      gelegenheit,
      sicht,
      stufe,
      vorsprung,
      deckelPreis: Math.min(marktwert * kbDeckelFaktor(stufe), klubGrenze),
      view,
      disziplinId: besteDisziplin(zustand, view),
      tausch: brauchtTausch,
      volltausch,
      besitzerGehalt: zeile.eintrag.salary ?? 0,
      nurUeberWert,
      nachlegen,
      ...(letztesJahr ? { letztesJahr: richtpreisNormal } : {}),
      ...(gewusst ? { eroeffnungFaktor: gewusst.eroeffnungFaktor } : {}),
      ...(gewusst && gewusst.lernSpielraum > 0 && gewusst.marktwert > 0 ? { lern: { spielraum: gewusst.lernSpielraum, forderungBis: (richtpreis * gewusst.bis) / gewusst.marktwert } } : {}),
    });
  }
  // MANAGER-GESCHMACK: die Ziele, die sich ohnehin lohnen, ordnet der GM nach seinem Geschmack; an Preis und Zahlungsbereitschaft ändert er nichts.
  const geschmack = managerGeschmackFuer(gameState, teamId);
  // PRESSE P2: wen die Liga im Gespräch hat, schaut ein Klub mit Bedarf zuerst an (nur Reihenfolge, nie Preis).
  const imGespraech = geruechtSpieler(gameState);
  const gewogen = ziele.flatMap((ziel) => {
    const spieler = eintragJeSpieler.get(ziel.playerId)?.spieler;
    const vorrang = istVerstaerkung(ziel.besitzerTeamId, ziel.marktwert) || eifer(ziel.marktwert) > 1 ? STARS_HALTEN_WERTE.verstaerkungGewicht : 1;
    return spieler ? [{ spieler, ziel, nutzen: ziel.vorsprung * spezialist(ziel.playerId, ziel.view) * vorrang * (imGespraech.has(ziel.playerId) ? GERUECHTE.blickFaktor : 1) }] : [];
  });
  if (geschmack) {
    const faktor = geschmackFaktoren(gameState, geschmack, gewogen.map((g) => ({ spieler: g.spieler, marktwert: g.ziel.marktwert, werte: g.ziel.view.disciplineRatings })));
    mitGeschmack(gewogen, faktor, () => "alle");
  }
  const rang = new Map(gewogen.map((g) => [g.ziel.playerId, g.nutzen] as const));
  const planPlatz = (playerId: string) => planWuensche.get(playerId)?.platz ?? Number.MAX_SAFE_INTEGER;
  ziele.sort((a, b) => planPlatz(a.playerId) - planPlatz(b.playerId) || (rang.get(b.playerId) ?? 0) - (rang.get(a.playerId) ?? 0) || (a.playerId < b.playerId ? -1 : 1));
  return {
    teamId,
    zustand,
    stopp,
    budget,
    ziele,
    // KI_KLUB_WISSEN: keine Strafe fuer wenig Wissen (die Schaetzung traegt das Risiko); der Aufschlag im Wettbieten ist fuer jeden Wissensstand gleich.
    wissen: (playerId) => (sichtKontext && !klubWissen ? kbWissensgrad(kiWissensStufe(sichtKontext, playerId)) : (klubWissen?.aufschlagAnteil ?? 1)),
    schaetzt: klubWissen != null,
    gehaltFrei: gehaltFrei ?? null,
    // Wer schon an einem lebenden Angebot als Rückspieler hängt, wird nicht ein zweites Mal verplant.
    abgaengeVergeben: new Set<string>(
      (gameState.seasonState.angebote ?? [])
        .filter((a) => ohneTausch && a.seasonId === gameState.season.id && a.kaeuferTeamId === teamId && a.tauschAbgangPlayerId && ["offen", "gegenforderung", "angenommen"].includes(a.status))
        .map((a) => a.tauschAbgangPlayerId!),
    ),
    maxGebote: mehr
      ? Math.max(KB_MAX_GEBOTE_JE_TEAM, Math.min(MW_PARAMETER.maxGebote, Math.max(0, rosterMaxFuer(kaderPlusFuer(gameState)) - (amWechsel ? eigenerKader : startkader.length)) + MW_PARAMETER.tauschPlaetze))
      : KB_MAX_GEBOTE_JE_TEAM,
  };
}

/**
 * Die Gebote aller KI-Teams, rein (schreibt nichts). Ablauf: (1) jedes Team nennt seine besten Ziele nach Vorsprung, bis zwei Gebote
 * (allein gerechnet) in sein Kaufbudget passen, mit Reservierung; (2) je Spieler laufen alle Gebote im Wettstreit zusammen, der Sieger
 * zahlt sein Gebot. Teams in aufsteigender Kennung, Gleichstände nach Kennung: dieselbe Eingabe, dasselbe Ergebnis.
 */
export function berechneKaeuferGebote(...args: Parameters<typeof rechneKaeuferGebote>): KaeuferGeboteErgebnis {
  // Rein auf EINEM Stand: Kaderlisten, Geldnot und Nachschlagetabellen gelten fuer alle Teams und Ziele, also je Lauf einmal.
  return mitRechenMerker(() => rechneKaeuferGebote(...args));
}

/** Marktrunden: so viele Auslandsspieler sieht ein Klub je Runde hoechstens (nach der Runde sucht der grosse Einkauf wie bisher breit). */
const MARKTRUNDE_AUSLAND_ZIELE = 60;

function rechneKaeuferGebote(
  gameState: GameState,
  optionen?: {
    teamIds?: readonly string[];
    saveId?: string | null;
    wissensgradMin?: number;
    /** KB1b erzwingen (Probe, Tests); ohne Angabe entscheidet der Stempel `kaeuferVerfuegbarkeit`. */
    verfuegbarkeit?: boolean;
    /** KI_DIREKT_AUSLAND: nur die Spieler der Auslandsklubs sind Ziele (sonst nur unsere Teams). */
    ausland?: boolean;
    /** Marktrunden: diese Klubs schauen in DERSELBEN Rechnung zusaetzlich ins Ausland (eine Vorbereitung je Klub statt zweier Laeufe). */
    auslandTeams?: ReadonlySet<string>;
    /** KI_KLUB_WISSEN: andere Schaetz-Zahlen (nur Messung). */
    wissenParameter?: KlubWissenParameter;
  },
): KaeuferGeboteErgebnis {
  const spielerJeId = new Map<string, Player>(gameState.players.map((spieler) => [spieler.id, spieler]));
  const fremde: Array<{ spieler: Player; eintrag: RosterEntry }> = [];
  // KI_DIREKT_AUSLAND (22.12.): eine Rechnung schaut ENTWEDER auf unsere Teams ODER auf die Auslandsklubs (`ki-ausland-runde.ts`, nach dem Handel in der Liga).
  if (optionen?.ausland) fremde.push(...auslandsZiele(gameState, spielerJeId));
  else {
    for (const eintrag of gameState.rosters) {
      const spieler = spielerJeId.get(eintrag.playerId);
      // Letztes Vertragsjahr (Vorvertrag): kein Gebot mit Abloese moeglich, also auch kein Ziel.
      if (spieler && !istUnverkaeuflich(gameState, spieler.id) && !istFrischVerlaengert(gameState, spieler.id) && !nurNochAbloesefrei(gameState, eintrag)) fremde.push({ spieler, eintrag });
    }
  }
  const auslandTeams = optionen?.ausland ? undefined : optionen?.auslandTeams;
  // Einmal je Rechnung, teuerste zuerst (Grundlage der Vorauswahl je Klub).
  const draussen = auslandTeams?.size ? auslandsZiele(gameState, spielerJeId).sort((a, b) => (b.spieler.marketValue ?? 0) - (a.spieler.marketValue ?? 0) || (a.spieler.id < b.spieler.id ? -1 : 1)) : [];
  const kiTeamIds = gameState.teams
    .map((team) => team.teamId)
    .filter((id) => istKiTeam(gameState, id) && (!optionen?.teamIds || optionen.teamIds.includes(id)) && !kaufWartetAufPreseason(gameState, id, optionen?.saveId ?? null))
    .sort();
  const matchdayId = gameState.matchdayState?.matchdayId ?? null;
  const saveId = optionen?.saveId ?? null;
  let geprueft = 0;
  let ersatzGriff = 0;
  const kvAn = optionen?.verfuegbarkeit ?? kaeuferVerfuegbarkeitAktiv(gameState);
  // Teams, die ihren Gelegenheitskauf in dieser Saison schon hatten (frühere Fenster; die Gebote stehen in `kiGebote` derselben Saison).
  const frueher = gameState.seasonState.kiGebote;
  const schonGenutzt = new Set<string>(frueher && frueher.seasonId === gameState.season.id ? (frueher.gelegenheitTeams ?? []) : []);
  const kv: KvLauf | null = kvAn ? { cache: neuerKvCache(gameState), gelegenheitSchonGenutzt: schonGenutzt } : null;
  const gelegenheitTeams = new Set<string>(schonGenutzt);

  type Nennung = { team: TeamRechnung; ziel: Ziel; zb: number; wissensgrad: number; ersatzGrenze: number | null; abgang: string | null; abnehmer: string | null; reserviert: number; mindestGebot: number | null };
  const mehr = mehrWechselAktivFuer(gameState);
  /** Je Klub ueber die Runden: gewonnene Gebote, schon genannte Ziele, Gelegenheitskauf und Ueber-Wert-Gebote. */
  type Stand = { team: TeamRechnung; gewonnen: number; versucht: Set<string>; gelegenheit: boolean; ueberWert: number; n: Map<string, number | null> };
  const staende: Stand[] = [];
  const wunschpreise = new Map<string, number>();
  if (transferlisteAktiv(gameState)) {
    for (const eintrag of alleTransferlisten(gameState)) {
      const preis = gueltigerWunschpreis(eintrag.wunschpreis);
      if (preis != null) wunschpreise.set(`${eintrag.teamId}:${eintrag.playerId}`, preis);
    }
  }
  for (const teamId of kiTeamIds) {
    // Ins Ausland nur, was zur Kasse passt, und davon die staerksten: so bleibt die Vorbereitung je Klub klein.
    let ziele = fremde;
    if (draussen.length > 0 && auslandTeams!.has(teamId)) {
      const kasse = gameState.teams.find((eintrag) => eintrag.teamId === teamId)?.cash ?? 0;
      ziele = [...fremde, ...draussen.filter((zeile) => (zeile.spieler.marketValue ?? 0) <= kasse * 0.7).slice(0, MARKTRUNDE_AUSLAND_ZIELE)];
    }
    const team = bereiteTeamVor(gameState, teamId, ziele, saveId, kv, wunschpreise, optionen?.wissenParameter);
    if (team) staende.push({ team, gewonnen: 0, versucht: new Set(), gelegenheit: false, ueberWert: 0, n: new Map() });
  }

  const gebote: KiGebot[] = [];
  const vorstandVorab = kiUeberschussKaufAktivFuer(gameState);
  const einstieg = kaeuferEinstiegAktivFuer(gameState);
  let verloren = 0;
  const vergeben = new Set<string>();
  const runden = mehr ? MW_PARAMETER.nachrueckRunden : 1;
  const amTisch = kiFensterPlanAktivFuer(gameState);
  const tischCache = kv?.cache ?? neuerKvCache(gameState);
  const auslandAmTisch = gemeinsamerMarktFuer(gameState) === "neu";
  const auslandSichten = new Map<string, { stand: GameState; cache: KvCache }>();
  const auslandSicht = (klubId: string) => {
    let sicht = auslandSichten.get(klubId);
    if (!sicht) {
      const stand = sichtFuerVerein(gameState, klubId);
      auslandSichten.set(klubId, (sicht = { stand, cache: neuerKvCache(stand) }));
    }
    return sicht;
  };
  // OHNE TAUSCH: ein Angebot mit Rückspieler nur, wenn ihn jemand nimmt und bezahlen kann (Prüfung VOR dem Angebot).
  const abnehmer = kiOhneTauschAktivFuer(gameState) ? abnehmerVorschau(gameState, saveId) : null;
  for (let runde = 0; runde < runden; runde += 1) {
    const nennungenJeSpieler = new Map<string, Nennung[]>();
    for (const stand of staende) {
      const team = stand.team;
      let genannt = stand.gewonnen;
      // KB1b: freier Nutzenwert N je Ziel (der Preis, bei dem der Kauf gerade noch lohnt, ohne Budget und Deckel), gemerkt.
      const nutzenBei = (ziel: Ziel) => (preis: number) => buyUtility({ ...ziel.view, preisAbloese: preis }, team.zustand);
      const freiN = (ziel: Ziel): number | null => {
        if (!stand.n.has(ziel.playerId)) {
          stand.n.set(ziel.playerId, kbZahlungsbereitschaft(nutzenBei(ziel), ziel.stoppZiel, ziel.richtpreis, Math.max(ziel.richtpreis, KV_N_OBERGRENZE_MW * ziel.marktwert)));
        }
        return stand.n.get(ziel.playerId) ?? null;
      };
      const pruefen = mehr ? MW_PARAMETER.zielePruefen : KB_MAX_ZIELE_PRUEFEN;
      let angesehen = 0;
      // MARKTRUNDEN: wer sein Geld nicht reicht, zaehlt nicht mit; sonst saehe ein knapper Klub nur seine teuersten Wuensche und boete nie.
      for (const ziel of amTisch ? team.ziele : team.ziele.slice(0, pruefen)) {
        if (genannt >= team.maxGebote || angesehen >= pruefen) break;
        if (stand.versucht.has(ziel.playerId) || vergeben.has(ziel.playerId)) continue;
        if (ziel.gelegenheit && stand.gelegenheit) continue;
        if (amTisch && ziel.richtpreis > team.budget.rest) continue;
        angesehen += 1;
        geprueft += 1;
        // MEHR_WECHSEL, UEBER WERT: ein reicher Klub bietet fuer seine besten Ziele klar ueber Marktwert.
        // Nachlegen nach einer Absage zaehlt wie ein Gebot ueber Wert (Eroeffnung gleich beim vollen Betrag), auch gegenueber Menschen.
        const preisUeber = Math.min(ziel.nachlegen ?? Math.round(MW_PARAMETER.ueberWert * ziel.marktwert * 100) / 100, klubPreisGrenze(gameState, team.teamId, ziel.besitzerTeamId, ziel.playerId));
        const ueberWert =
          mehr &&
          ziel.letztesJahr == null &&
          preisUeber > 0 &&
          (ziel.nachlegen != null
            ? team.budget.rest >= preisUeber
            : stand.ueberWert < MW_PARAMETER.ueberWertJeKlub && team.budget.rest >= MW_PARAMETER.reichAbVielfachem * preisUeber && (istKiTeam(gameState, ziel.besitzerTeamId) || istAuslandKlubId(ziel.besitzerTeamId)));
        if (ziel.nachlegen != null && !ueberWert) continue;
        if (ziel.nurUeberWert && !ueberWert) continue;
        // MARKTRUNDEN: bei einem KI-Klub fragt er vor dem ersten Gebot den Preis an (wie ein Mensch am Tisch die Forderung hoert); was ihm der Spieler
        // wert ist, schaetzt er weiter selbst. Ohne Anfrage lag sein Gebot fast immer weit darunter und die Verhandlung platzte sofort.
        // Gleiche Regel für alle Verkäufer der Liga: auch ein selbst geführtes Menschen-Team, dessen Preis der Tisch genauso rechnet.
        // GEMEINSAMER_MARKT: auch der Auslandsklub wird zuerst nach seinem Preis gefragt (vorher platzte das Gebot auf die eigene Schaetzung).
        if (amTisch && ziel.nachlegen == null && (auslandAmTisch || !istAuslandKlubId(ziel.besitzerTeamId))) {
          if (ziel.amTisch === undefined) {
            const draussenSicht = istAuslandKlubId(ziel.besitzerTeamId) ? auslandSicht(ziel.besitzerTeamId) : null;
            const preis = tischPreisFuer(draussenSicht?.stand ?? gameState, { kaeuferTeamId: team.teamId, verkaeuferTeamId: ziel.besitzerTeamId, playerId: ziel.playerId, mitTausch: ziel.tausch, saveId, cache: draussenSicht?.cache ?? tischCache });
            ziel.amTisch = preis;
            if (preis != null) {
              ziel.richtpreis = preis;
              // Er kennt den Preis jetzt: weder ein vorsichtiger erster Schritt aus Unwissen noch ein Nachlernen.
              delete ziel.eroeffnungFaktor;
              delete ziel.lern;
              stand.n.delete(ziel.playerId);
              // Im letzten Vertragsjahr zahlt er kaum mehr als die Vertragslage; verlangt der Klub deutlich mehr, laesst er es.
              if (ziel.letztesJahr != null) ziel.letztesJahr = preis <= ziel.letztesJahr * (1 + LETZTES_JAHR.aufschlagDringend) ? preis : -1;
            }
          }
          if (ziel.amTisch === null || ziel.richtpreis > team.budget.rest || ziel.letztesJahr === -1) continue;
        }
        // STARS_HALTEN: die Grenze gilt auch fuer den erfragten Preis.
        const klubGrenze = klubPreisGrenze(gameState, team.teamId, ziel.besitzerTeamId, ziel.playerId);
        if (ziel.richtpreis > klubGrenze + 0.005) continue;
        let grenze = Number.POSITIVE_INFINITY;
        let ersatzGrenze: number | null = null;
        if (kv && !ueberWert) {
          // ERSATZ-DECKEL (Konzept 8c): die beste Alternative mit mindestens 80 % des Nutzens, die zu haben ist, deckelt die Zahlungsbereitschaft.
          const n = freiN(ziel);
          if (n == null) continue;
          const alternativen: KvAlternative[] = [];
          for (const alt of team.ziele.slice(0, KV_MAX_ALTERNATIVEN)) {
            if (alt.playerId === ziel.playerId) continue;
            const nAlt = freiN(alt);
            if (nAlt != null) alternativen.push({ n: nAlt, preis: alt.richtpreis });
          }
          const ersatz = kvErsatzGrenze(n, alternativen, ersatzDeckelAktivFuer(gameState));
          grenze = ersatz.grenze;
          if (ersatz.ersatz) ersatzGrenze = ersatz.grenze;
        }
        const obergrenze = Math.min(Math.max(ziel.deckelPreis, ziel.richtpreis), team.budget.rest, grenze, klubGrenze);
        let zb = kbZahlungsbereitschaft(nutzenBei(ziel), ziel.stoppZiel, ziel.richtpreis, obergrenze);
        if (ueberWert) zb = Math.max(zb ?? 0, preisUeber);
        // Unter dem angefragten Preis gibt es nichts zu verhandeln.
        if (zb == null || (ziel.amTisch != null && zb < ziel.richtpreis)) continue;
        // KI-TAUSCH: den Abgang jetzt waehlen (jeder Abgang nur einmal je Abschluss); keiner mehr frei, dann kein Gebot.
        let abgang: string | null = null;
        let kaeufersAbnehmer: string | null = null;
        if (ziel.tausch) {
          // Ein Rückspieler schafft nur EINEN Platz: ein Klub über dem Höchstkader bekäme den Neuen trotzdem nicht unter.
          if (abnehmer && kaderVollFuerKauf(gameState, team.teamId, ziel.playerId, gameState.rosters.filter((e) => e.teamId === team.teamId).length - 1, rosterMaxFuer(kaderPlusFuer(gameState)))) continue;
          const wahl = waehleTauschAbgang(gameState, team.teamId, ziel.view.salary, team.gehaltFrei ?? (ziel.volltausch ? Number.POSITIVE_INFINITY : 0), team.abgaengeVergeben, mehr || kiOhneTauschAktivFuer(gameState) ? null : verkaeuferKapazitaetFuer(gameState, ziel.besitzerTeamId, ziel.besitzerGehalt), ziel.volltausch ? ziel.view.marketValue : null,
            abnehmer ? (playerId) => (kaeufersAbnehmer = abnehmer.finde(playerId, team.teamId, ziel.besitzerTeamId)) != null : null, ziel.view.marketValue);
          // FENSTER_UEBERHANG: findet sich jetzt kein Abgang, darf er fuer eine klare Verstaerkung erst kaufen und verkauft bis Fensterschluss.
          const erstKaufen = !wahl && ueberhangFensterOffen(gameState) && verstaerkungsEifer(gameState, team.teamId)(ziel.view.marketValue) > 1 &&
            !kaderVollFuerKauf(gameState, team.teamId, ziel.playerId, gameState.rosters.filter((e) => e.teamId === team.teamId).length, rosterMaxFuer(kaderPlusFuer(gameState)));
          if (!wahl && !erstKaufen) continue;
          abgang = wahl?.playerId ?? null;
        }
        const wissensgrad = Math.max(optionen?.wissensgradMin ?? 0, team.wissen(ziel.playerId));
        const mindestGebot = ueberWert ? Math.max(preisUeber, ziel.richtpreis) : null;
        // Reservierung: was im Gebot steckt, ist ausgegeben (gerechnet mit dem Allein-Gebot; im Wettstreit hebt es nur bis zur ZB, die selbst im Rest liegt).
        // Gibt der Vorstand diese Ablöse nicht frei, platzt das Angebot beim Anlegen: dann gleich das naechste Ziel (reiche Klubs zahlen bar).
        if (vorstandVorab && !vorstandGibtAbloeseFrei(gameState, team.teamId, mindestGebot ?? ziel.richtpreis)) continue;
        const reserviert = mindestGebot ?? kbGebot(ziel.richtpreis, zb, KB_EIFER_ALLEIN, wissensgrad);
        if (!team.budget.reserviere(reserviert)) continue;
        genannt += 1;
        stand.versucht.add(ziel.playerId);
        if (abgang) team.abgaengeVergeben.add(abgang);
        if (kaeufersAbnehmer) abnehmer!.belege(kaeufersAbnehmer, 1);
        if (ziel.gelegenheit) stand.gelegenheit = true;
        if (ueberWert) stand.ueberWert += 1;
        if (ersatzGrenze != null && zb >= ersatzGrenze - 0.005) ersatzGriff += 1;
        const liste = nennungenJeSpieler.get(ziel.playerId) ?? [];
        liste.push({ team, ziel, zb, wissensgrad, ersatzGrenze, abgang, abnehmer: kaeufersAbnehmer, reserviert, mindestGebot });
        nennungenJeSpieler.set(ziel.playerId, liste);
      }
    }
    if (nennungenJeSpieler.size === 0) break;

    for (const playerId of [...nennungenJeSpieler.keys()].sort()) {
      const nennungen = nennungenJeSpieler.get(playerId)!;
      const ziel = nennungen[0]!.ziel;
      const bieter: KbBieter[] = nennungen.map((nennung) => ({ teamId: nennung.team.teamId, zb: nennung.zb, wissensgrad: nennung.wissensgrad, ...(nennung.team.schaetzt ? { richtpreis: nennung.ziel.richtpreis } : {}) }));
      const ergebnis = kbWettstreit(ziel.richtpreis, ziel.marktwert, bieter);
      if (!ergebnis) continue;
      let sieger = nennungen.find((nennung) => nennung.team.teamId === ergebnis.sieger.teamId)!;
      let betrag = ergebnis.gebot;
      // Ein Ueber-Wert-Gebot schlaegt das Ergebnis des Wettstreits, wenn es hoeher liegt.
      const hoechstes = nennungen.filter((n) => n.mindestGebot != null).sort((a, b) => b.mindestGebot! - a.mindestGebot! || b.zb - a.zb || (a.team.teamId < b.team.teamId ? -1 : 1))[0];
      if (hoechstes && hoechstes.mindestGebot! >= betrag) {
        sieger = hoechstes;
        betrag = hoechstes.mindestGebot!;
      }
      verloren += nennungen.length - 1;
      // KI_KLUB_WISSEN: Richtpreis und Marktwert sind je Klub verschieden; ins Gebot gehoeren die des Siegers.
      const gemerkt = sieger.team.schaetzt ? sieger.ziel : ziel;
      vergeben.add(playerId);
      for (const nennung of nennungen) {
        const stand = staende.find((s) => s.team === nennung.team)!;
        if (nennung === sieger) {
          stand.gewonnen += 1;
          continue;
        }
        // Ueberboten: Geld und Abgang sind wieder frei, in der naechsten Runde nimmt er das naechstbeste Ziel.
        if (mehr) {
          nennung.team.budget.gibFrei(nennung.reserviert);
          if (nennung.abgang) nennung.team.abgaengeVergeben.delete(nennung.abgang);
          if (nennung.abnehmer) abnehmer!.belege(nennung.abnehmer, -1);
          if (nennung.ziel.gelegenheit) stand.gelegenheit = false;
          if (nennung.mindestGebot != null) stand.ueberWert -= 1;
        }
      }
      // KI_KLUB_WISSEN: nachlegen darf er bis zu dieser Grenze, wenn ihn die Forderung des Verkaeufers eines Besseren belehrt.
      const zbSieger = Math.max(sieger.zb, betrag);
      const lernGrenze = sieger.ziel.lern ? Math.round(Math.max(zbSieger, Math.min(zbSieger * (1 + sieger.ziel.lern.spielraum), sieger.ziel.lern.forderungBis)) * 100) / 100 : null;
      gebote.push({
        teamId: sieger.team.teamId,
        playerId,
        besitzerTeamId: ziel.besitzerTeamId,
        betrag,
        richtpreis: gemerkt.richtpreis,
        marktwert: gemerkt.marktwert,
        zahlungsbereitschaft: zbSieger,
        ...(lernGrenze != null && lernGrenze > zbSieger ? { lernGrenze } : {}),
        wissensgrad: Math.round(sieger.wissensgrad * 100) / 100,
        zweitesGebot: ergebnis.zweitesGebot,
        mitbieter: ergebnis.mitbieter,
        stufe: ziel.stufe,
        disziplinId: sieger.ziel.disziplinId,
        stand: matchdayId,
        ...(kv
          ? {
              verfuegbarkeit: ziel.sicht?.status ?? null,
              gelistet: ziel.sicht?.gelistet ?? false,
              listeAuto: ziel.sicht?.listeAuto ?? false,
              abgabedruck: ziel.sicht?.abgabedruck ?? 0,
              verfuegbarkeitGrund: ziel.sicht?.grund ?? null,
              richtpreisNormal: gemerkt.richtpreisNormal,
              gelegenheit: sieger.ziel.gelegenheit,
              ersatzGrenze: sieger.ersatzGrenze,
            }
          : {}),
        ...(sieger.abgang ? { tauschAbgangPlayerId: sieger.abgang } : {}),
        ...(sieger.ziel.gehaltFaktor ? { gehaltFaktor: sieger.ziel.gehaltFaktor } : {}),
        ...(sieger.mindestGebot != null ? { ueberWert: true } : {}),
        ...(sieger.ziel.eroeffnungFaktor != null && sieger.ziel.eroeffnungFaktor < 1 ? { eroeffnungFaktor: Math.round(sieger.ziel.eroeffnungFaktor * 1000) / 1000 } : {}),
      });
      // KAEUFER_EINSTIEG: ohne Konkurrenz, ohne Star und ohne Sperre des Verkaeufers steigt er am Richtpreis ein, seine Grenze darueber ist weich gebremst.
      if (einstieg && ergebnis.mitbieter === 0 && !sieger.ziel.nurUeberWert && sieger.ziel.nachlegen == null) {
        const roh = gebote[gebote.length - 1]!;
        gebote[gebote.length - 1] = einstiegsGebot(roh, { rang: sieger.team.ziele.findIndex((z) => z.playerId === playerId), stufe: sieger.ziel.stufe, wissensgrad: sieger.wissensgrad });
      }
      // NORMALPREIS: im letzten Vertragsjahr kaum mehr als die Vertragslage; ein kleiner Aufschlag nur, wenn er ihn dringend braucht oder ein anderer mitbietet.
      if (sieger.ziel.letztesJahr != null) {
        const rang = sieger.team.ziele.findIndex((z) => z.playerId === playerId);
        gebote[gebote.length - 1] = letztesJahrGebot(gebote[gebote.length - 1]!, { grundpreis: sieger.ziel.letztesJahr, dringend: ergebnis.mitbieter > 0 || (rang >= 0 && rang < EINSTIEG.dringendBis) });
      }
      if (sieger.ziel.gelegenheit) gelegenheitTeams.add(sieger.team.teamId);
    }
  }
  gebote.sort((a, b) => (a.teamId < b.teamId ? -1 : a.teamId > b.teamId ? 1 : b.betrag - a.betrag));
  return { gebote, verloren, geprueft, gelegenheitTeams: [...gelegenheitTeams].sort(), ersatzGriff, nichtZuHaben: kv ? [...kv.cache.sichten.values()].filter((sicht) => sicht.status === "nicht-zu-haben").length : 0 };
}

/**
 * Schreibt die Gebote in `seasonState.kiGebote` (Abschluss-Hook). Ohne aktive Regel bleibt der Spielstand dieselbe Referenz; ein früher
 * Stand wird dann nicht angefasst. Eine Störung hält den Abschluss nie auf (der Aufrufer fängt sie).
 */
export function aktualisiereKaeuferGebote(
  gameState: GameState,
  saveId: string | null = null,
  ausland = false,
  teamIds?: readonly string[],
  auslandTeams?: ReadonlySet<string>,
): GameState {
  if (!kaeuferGebotAktiv(gameState)) return gameState;
  const ergebnis = berechneKaeuferGebote(gameState, { saveId, ausland, ...(teamIds ? { teamIds } : {}), ...(auslandTeams ? { auslandTeams } : {}) });
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      kiGebote: {
        seasonId: gameState.season.id,
        matchdayId: gameState.matchdayState?.matchdayId ?? null,
        gebote: ergebnis.gebote,
        verloren: ergebnis.verloren,
        ...(kaeuferVerfuegbarkeitAktiv(gameState) ? { gelegenheitTeams: ergebnis.gelegenheitTeams } : {}),
      },
    },
  };
}

/**
 * Ist nach diesem Spieltag ein Fenster dran, für das Gebote gerechnet werden? Das Fenster zur Saisonmitte (nach dem mittleren Spieltag)
 * und das Saisonwechsel-Fenster (nach dem letzten Spieltag). Sonst rechnet der Abschluss nichts (Rechenlast).
 */
export function kaeuferGeboteFensterNach(spieltagNr: number, anzahlSpieltage: number): boolean {
  if (anzahlSpieltage < 4) return spieltagNr === anzahlSpieltage;
  return spieltagNr === Math.floor(anzahlSpieltage / 2) || spieltagNr === anzahlSpieltage;
}

/** Was der Vermittler bei den Klubs gehoert hat (Anzeige): gefragt, davon ohne Bedarf bzw. ohne Geld. Wer uebrig ist, bietet. */
export type VermittlerUmfrage = {
  gefragt: number;
  ohneBedarf: number;
  ohneGeld: number;
  zuTeuer?: number;
  kaderVoll?: number;
  /** Würden zahlen, scheitern aber am Probe-Angebot (30.12., `vermittlerKaeuferGrund`). */
  klubNein?: number;
  spielerNein?: number;
  keinGeldFrei?: number;
  sonstNein?: number;
};

function zaehleUmfrage(
  umfrage: Map<string, VermittlerUmfrage>,
  gameState: GameState,
  teamId: string,
  team: TeamRechnung | null,
  preisMinJeSpieler: ReadonlyMap<string, number>,
  zusage: (teamId: string, playerId: string, preisMin: number) => number | null,
) {
  for (const [playerId, preisMin] of preisMinJeSpieler) {
    if (gameState.rosters.some((r) => r.teamId === teamId && r.playerId === playerId)) continue;
    const u = umfrage.get(playerId) ?? { gefragt: 0, ohneBedarf: 0, ohneGeld: 0 };
    u.gefragt += 1;
    const ziel = team?.ziele.find((z) => z.playerId === playerId);
    const bietet =
      zusage(teamId, playerId, preisMin) != null ||
      (team && ziel ? kbZahlungsbereitschaft((preis) => buyUtility({ ...ziel.view, preisAbloese: preis }, team.zustand), team.stopp, preisMin, Math.min(Math.max(ziel.deckelPreis, preisMin), team.budget.rest)) != null : false);
    if (!bietet) {
      if (team && team.budget.rest < preisMin) u.ohneGeld += 1;
      else u.ohneBedarf += 1;
    }
    umfrage.set(playerId, u);
  }
}

/**
 * SPIELERVERMITTLER (19.12.): wer von den KI-Teams will diese Spieler WIRKLICH, zu mindestens `preisMin`? Rein (schreibt nichts).
 * Je KI-Team (nie ein Menschen-Team, nie das Verkaeuferteam) laeuft dieselbe Rechnung wie bei den Geboten (Bedarf ueber `buyUtility` gegen
 * `stopUtility`, Kaufbudget aus Kasse, Ruecklage und Vorstands-Topf, Gehaltsgrenze, Nebel) mit der Preisuntergrenze des Vermittlers statt des
 * Richtpreises. `zb` ist der hoechste Preis, den das Team noch zahlen wuerde (hoechstens sein freies Budget und der Deckel nach Marktwert-Stufe).
 * `nurTeams` rechnet nur diese Klubs (Rechenlast). Sortiert nach `zb` absteigend, Gleichstand nach Kennung. Ohne Eintrag im Ergebnis hat kein Team Bedarf UND Geld. Unabhaengig von den Stempeln
 * `kaeuferGebot` und `verhandlung`, damit der Vermittler auch im heutigen Verkaufsweg ein echtes Team findet.
 */
export function vermittlerKaeufer(...args: Parameters<typeof rechneVermittlerKaeufer>): ReturnType<typeof rechneVermittlerKaeufer> {
  return mitRechenMerker(() => rechneVermittlerKaeufer(...args));
}

function rechneVermittlerKaeufer(
  gameState: GameState,
  ziele: ReadonlyArray<{ playerId: string; preisMin: number }>,
  saveId: string | null = null,
  /** Wird gefuellt: je Spieler, wie viele Klubs gefragt wurden und woran es bei den uebrigen lag. */
  umfrage?: Map<string, VermittlerUmfrage>,
  nurTeams: readonly string[] | null = null,
  /** Was ein Klub fuer diesen Spieler laut eigenem Plan schon zahlen will (`null` = nichts); zaehlt wie Bedarf und Geld. */
  wunschGrenze: ((teamId: string, playerId: string) => number | null) | null = null,
): Map<string, Array<{ teamId: string; zb: number }>> {
  const ergebnis = new Map<string, Array<{ teamId: string; zb: number }>>();
  if (ziele.length === 0) return ergebnis;
  const preisMinJeSpieler = new Map(ziele.map((ziel) => [ziel.playerId, ziel.preisMin] as const));
  const zusage = (teamId: string, playerId: string, preisMin: number) => {
    const grenze = wunschGrenze?.(teamId, playerId) ?? null;
    if (grenze == null || grenze < preisMin || gameState.rosters.some((r) => r.teamId === teamId && r.playerId === playerId)) return null;
    return grenze;
  };
  const fremde: Array<{ spieler: Player; eintrag: RosterEntry }> = [];
  for (const eintrag of gameState.rosters) {
    if (!preisMinJeSpieler.has(eintrag.playerId) || istUnverkaeuflich(gameState, eintrag.playerId) || istFrischVerlaengert(gameState, eintrag.playerId)) continue;
    const spieler = gameState.players.find((kandidat) => kandidat.id === eintrag.playerId);
    if (spieler) fremde.push({ spieler, eintrag, ...{ vermittlerPreis: preisMinJeSpieler.get(eintrag.playerId) } });
  }
  const kiTeamIds = gameState.teams.map((team) => team.teamId).filter((id) => istKiTeam(gameState, id) && (!nurTeams || nurTeams.includes(id))).sort();
  for (const teamId of kiTeamIds) {
    const team = bereiteTeamVor(gameState, teamId, fremde, saveId, null);
    if (umfrage) zaehleUmfrage(umfrage, gameState, teamId, team, preisMinJeSpieler, zusage);
    for (const [playerId, preisMin] of preisMinJeSpieler) {
      const ziel = team?.ziele.find((z) => z.playerId === playerId);
      const gerechnet =
        team && ziel
          ? kbZahlungsbereitschaft((preis) => buyUtility({ ...ziel.view, preisAbloese: preis }, team.zustand), team.stopp, preisMin, Math.min(Math.max(ziel.deckelPreis, preisMin), team.budget.rest))
          : null;
      const ausPlan = zusage(teamId, playerId, preisMin);
      const zb = ausPlan != null && (gerechnet == null || ausPlan > gerechnet) ? ausPlan : gerechnet;
      if (zb == null) continue;
      const liste = ergebnis.get(playerId) ?? [];
      liste.push({ teamId, zb });
      ergebnis.set(playerId, liste);
    }
  }
  for (const liste of ergebnis.values()) liste.sort((a, b) => b.zb - a.zb || (a.teamId < b.teamId ? -1 : 1));
  return ergebnis;
}
