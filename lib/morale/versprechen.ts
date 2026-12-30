/**
 * VERSPRECHEN GEBEN (26.12., Spur Menschen M8, docs/regeln/menschen.md). Aus der Ansprache: mehr Einsaetze, eine hoehere Kaderrolle
 * oder ein Vertragsgespraech.
 *
 * KEIN ZWEITES BUCH: ein Versprechen ist eine Zusage im Ereignisbuch (wie die aus den Briefen). Abrechnung (`lib/ereignisse/takt.ts`),
 * Marke in der Einsatzliste (`lib/morale/einsatz-versprechen.ts`), Klub-Verhaeltnis und Moral-Verblassen lesen sie von dort. Die Rolle
 * steht zusaetzlich dort, wo sie immer steht (`rosters[].rollenVersprechen`).
 *
 * Die Moral steigt sofort; ein Bruch kostet `BRUCH_FAKTOR` mal so viel, Halten kostet und bringt nichts mehr. Versprochen werden kann
 * nur Erfuellbares. Mensch und KI benutzen dieselbe Pruefung und dieselbe Buchung. Rein, ohne Zufall.
 */
import { spielerTischAktiv } from "@/lib/contracts/spieler-tisch-stand";
import { erwarteteRolleImTeam } from "@/lib/contracts/tisch-vertragspunkte";
import type { GameState, KaderRolle, Player, RosterEntry } from "@/lib/data/olyDataTypes";
import { bauPosition, fertigAnText, fertigAnVonMarke, planeBauzeit } from "@/lib/facilities/facility-bauzeit";
import { FACILITY_CATALOG_BY_ID } from "@/lib/facilities/facility-catalog";
import { berechneAusbauKosten } from "@/lib/facilities/facility-upgrade-kosten";
import { pruefeGebaeudeGegenVorstandFreigabe } from "@/lib/finance/vorstand-budgetfreigabe";
import { schonVerlaengertImFenster } from "@/lib/contracts/frueh-verlaengern";
import { verlaengernSperrText } from "@/lib/contracts/verlaengerung-in-saison";
import { bucheMoral, zusageFenster } from "@/lib/ereignisse/anwenden";
import { aktuelleSaisonId, aktuellerSpieltag, ereignisEintraege, mitEreignisBuch } from "@/lib/ereignisse/buch";
import { aufgestelltAm } from "@/lib/ereignisse/helfer";
import { disziplinenAm } from "@/lib/ereignisse/katalog-spieler";
import type { EreignisEintrag, EreignisFolge, EreignisZusage, VersprechenArt } from "@/lib/ereignisse/typen";
import { hatEgoAnspruch, KADERROLLEN, rolleMitEgo, rolleNachRang, rollenIndex, rollenInfo, rollenNameFuer, sollEinsaetze } from "@/lib/market/kaderrolle";
import { istVerletzt } from "@/lib/marketing/marketing-kontext";
import { getPlayerRosterStrength } from "@/lib/morale/player-morale-service";
import { kiVertragsMassFuer } from "@/lib/resolve/ki-vertrags-mass";
import { BRUCH_FAKTOR, kiHaeltWort, versprechenAktiv } from "@/lib/morale/versprechen-kern";
import { sperreFuer } from "@/lib/resolve/schiri-karten";
import { rollenZusageWirkt } from "@/lib/resolve/vertrags-punkte";

export const VERSPRECHEN_NR = "V1";
export const VERSPRECHEN_ARTEN: readonly VersprechenArt[] = ["einsaetze", "rolle", "vertrag"];

/** Zahlen sind Vorschlaege und ungemessen. */
export const VERSPRECHEN = {
  /** Moral sofort (Skala 0..100). */
  moral: { einsaetze: 5, rolle: 6, vertrag: 4, gebaeude: 4 } satisfies Record<VersprechenArt, number>,
  /** Mehr Einsaetze: ueber so viele Spieltage. */
  einsatzFenster: 4,
  /** Eine Rolle fuer den Rest der Saison braucht noch mindestens so viele Spieltage. */
  rolleMindestRest: 4,
  /** Vertragsgespraech innerhalb so vieler Spieltage. */
  vertragFenster: 3,
  /** Gebaeude: so viele Spieltage Luft bis zum Baubeginn (laeuft der Bau schon: einer nach Fertigstellung). */
  bauPuffer: 2,
  /** Ein KI-Klub verspricht nur, wem es schlecht geht (Moral darunter). */
  kiAbMoralUnter: 55,
} as const;

export type VersprechenPlan = {
  art: VersprechenArt;
  player: Player;
  abSpieltag: number;
  bisSpieltag: number;
  einsaetze: number;
  moral: number;
  rolle?: KaderRolle;
  gebaeude?: { zielStufe: number; fristPos: number; fertigText: string };
};

export type VersprechenPruefung = { ok: true; plan: VersprechenPlan } | { ok: false; grund: string };

const nein = (grund: string): VersprechenPruefung => ({ ok: false, grund });
const laengeVon = (gameState: GameState) => gameState.season.matchdayIds?.length || 20;

/** Offene Zusagen dieses Teams in dieser Saison (aus Briefen und Ansprachen). */
export function offeneZusagen(gameState: GameState, teamId: string): { eintrag: EreignisEintrag; zusage: EreignisZusage }[] {
  const saison = aktuelleSaisonId(gameState);
  return ereignisEintraege(gameState).flatMap((eintrag) =>
    eintrag.teamId === teamId && eintrag.seasonId === saison && eintrag.zusage?.status === "offen" ? [{ eintrag, zusage: eintrag.zusage }] : [],
  );
}

/** Gewoehnung: dasselbe Versprechen an denselben Spieler bringt beim 2. Mal halb, ab dem 3. Mal ein Viertel. Der Bruch bleibt gleich teuer. */
function gewoehnung(gameState: GameState, teamId: string, playerId: string, art: VersprechenArt): number {
  const saison = aktuelleSaisonId(gameState);
  const vorher = ereignisEintraege(gameState).filter(
    (e) => e.katalogNr === VERSPRECHEN_NR && e.teamId === teamId && e.seasonId === saison && e.spielerId === playerId && (e.zusage?.art ?? "einsaetze") === art,
  ).length;
  return vorher === 0 ? 1 : vorher === 1 ? 0.5 : 0.25;
}

/** Spieltage im Fenster, an denen der Spieler nicht gesperrt ist. */
function spielbareTage(gameState: GameState, playerId: string, ab: number, bis: number): number {
  let tage = 0;
  for (let t = ab; t <= bis; t += 1) {
    const matchdayId = gameState.season.matchdayIds?.[t - 1];
    if (!matchdayId || !sperreFuer(gameState, playerId, matchdayId)) tage += 1;
  }
  return tage;
}

/** Reichen die Plaetze im Fenster fuer alles, was dort schon versprochen ist, und das Neue dazu? Ohne Spielplan keine Grenze. */
function plaetzeReichen(gameState: GameState, teamId: string, ab: number, bis: number, neu: number): boolean {
  let plaetze = 0;
  for (let t = ab; t <= bis; t += 1) {
    const matchdayId = gameState.season.matchdayIds?.[t - 1];
    const plan = (gameState.seasonState.disciplineSchedule ?? []).find((e) => e.seasonId === gameState.season.id && e.matchdayId === matchdayId);
    if (!plan || !disziplinenAm(gameState, t).length) return true;
    plaetze += (plan.discipline1?.playerCount ?? 0) + (plan.discipline2?.playerCount ?? 0);
  }
  const versprochen = offeneZusagen(gameState, teamId).reduce(
    (summe, { zusage: z }) => (z.bedingung === "pause" || z.abSpieltag > bis || z.bisSpieltag < ab ? summe : summe + Math.max(0, z.einsaetze - z.stand)),
    0,
  );
  return versprochen + neu <= plaetze;
}

/** Die Rolle, die der Spieler heute hat: versprochen, sonst nach Staerke-Rang (Ego zaehlt eine Stufe hoeher). */
function rolleHeute(gameState: GameState, teamId: string, player: Player): KaderRolle {
  const zeile = gameState.rosters.find((r) => r.teamId === teamId && r.playerId === player.id);
  if (zeile?.rollenVersprechen?.rolle) return zeile.rollenVersprechen.rolle;
  if (spielerTischAktiv(gameState)) return erwarteteRolleImTeam(gameState, teamId, player);
  const spieler = new Map(gameState.players.map((p) => [p.id, p]));
  const kader = gameState.rosters.flatMap((r) => {
    const p = r.teamId === teamId ? spieler.get(r.playerId) : undefined;
    return p ? [{ id: p.id, staerke: getPlayerRosterStrength(p, r) }] : [];
  });
  kader.sort((a, b) => b.staerke - a.staerke || a.id.localeCompare(b.id));
  return rolleMitEgo(rolleNachRang(kader.findIndex((k) => k.id === player.id) + 1 || kader.length, kader.length), hatEgoAnspruch(player));
}

/** Nur bei einem auslaufenden Vertrag (sonst waere das Wort beliebig), und nur, wenn gerade verlaengert werden darf. */
function vertragsGespraechMoeglich(gameState: GameState, eintrag: RosterEntry): string | null {
  if (schonVerlaengertImFenster(gameState, eintrag.teamId, eintrag.playerId)) return "Gerade erst verlängert.";
  if ((eintrag.contractLength ?? 0) > 1 && eintrag.contractStatus !== "renewal_pending") return "Der Vertrag läuft noch nicht aus.";
  if (verlaengernSperrText(gameState, eintrag)) return "Über diesen Vertrag wird erst am Saisonende gesprochen.";
  return null;
}

/** Kann dieser Klub diesem Spieler das JETZT versprechen? Nur Erfuellbares. `spieltag` = ab welchem Spieltag (1-basiert). */
export function pruefeZusageAngebot(
  gameState: GameState,
  input: { teamId: string; playerId: string; art: string; spieltag?: number; ausBeschwerde?: boolean },
): VersprechenPruefung {
  const spieltag = input.spieltag ?? aktuellerSpieltag(gameState);
  const matchdayId = gameState.season.matchdayIds?.[spieltag - 1];
  if (!versprechenAktiv(gameState, matchdayId)) return nein("Versprechen gibt es in diesem Spiel nicht.");
  // Das Trainingszentrum laesst sich nur im Gespraech versprechen, nicht aus der Ansprache.
  const art = input.ausBeschwerde && input.art === "gebaeude" ? "gebaeude" : VERSPRECHEN_ARTEN.find((a) => a === input.art);
  if (!art) return nein("Dieses Versprechen gibt es nicht.");
  const eintrag = gameState.rosters.find((r) => r.teamId === input.teamId && r.playerId === input.playerId);
  const player = gameState.players.find((p) => p.id === input.playerId);
  if (!eintrag || !player) return nein("Der Spieler ist nicht in deinem Kader.");

  // Kabinen-Briefe (M6) sind eigene Versprechen und sperren die Ansprache nicht.
  const offene = offeneZusagen(gameState, input.teamId).filter((o) => o.zusage.spielerId === input.playerId && !o.zusage.kabine);
  const istVertrag = art === "vertrag";
  const sorte = (a: VersprechenArt | undefined) => (a === "vertrag" || a === "gebaeude" ? a : "einsatz");
  if (offene.some((o) => sorte(o.zusage.art) === sorte(art))) return nein("Da ist noch ein Versprechen offen.");

  const faktor = gewoehnung(gameState, input.teamId, input.playerId, art);
  const moral = Math.round(VERSPRECHEN.moral[art] * faktor * 10) / 10;
  const laenge = laengeVon(gameState);
  const gewuenscht = istVertrag ? VERSPRECHEN.vertragFenster : art === "rolle" ? laenge : VERSPRECHEN.einsatzFenster;
  const { abSpieltag, bisSpieltag } = zusageFenster(gameState, gewuenscht, spieltag);
  const tage = bisSpieltag - abSpieltag + 1;

  if (art === "gebaeude") return gebaeudeVersprechen(gameState, input.teamId, { art, player, abSpieltag, einsaetze: 0, moral });

  if (istVertrag) {
    const grund = vertragsGespraechMoeglich(gameState, eintrag);
    return grund ? nein(grund) : { ok: true, plan: { art, player, abSpieltag, bisSpieltag, einsaetze: 0, moral } };
  }

  if (istVerletzt(gameState, input.playerId, input.teamId)) return nein("Verletzt geht das nicht.");
  const spielbar = spielbareTage(gameState, input.playerId, abSpieltag, bisSpieltag);

  if (art === "rolle") {
    if (!rollenZusageWirkt(gameState)) return nein("Kaderrollen gibt es in diesem Spiel nicht.");
    // Eine Rollenzusage je Saison: eine zweite wuerde die erste (und ihre Abrechnung) ueberschreiben.
    if (eintrag.rollenVersprechen?.seasonId === gameState.season.id) return nein("Eine Rolle ist für diese Saison schon zugesagt.");
    if (tage < VERSPRECHEN.rolleMindestRest) return nein("Dafür ist die Saison zu weit fortgeschritten.");
    const heute = rolleHeute(gameState, input.teamId, player);
    const rolle = KADERROLLEN[rollenIndex(heute) - 1]?.key;
    if (!rolle) return nein("Eine höhere Rolle gibt es nicht.");
    const einsaetze = sollEinsaetze(rollenInfo(rolle).quote, tage);
    if (einsaetze > spielbar || !plaetzeReichen(gameState, input.teamId, abSpieltag, bisSpieltag, einsaetze)) return nein("So viele Einsätze sind nicht mehr möglich.");
    return { ok: true, plan: { art, player, abSpieltag, bisSpieltag, einsaetze, moral, rolle } };
  }

  // Mehr Einsaetze: einer mehr, als er zuletzt im gleichen Zeitraum hatte.
  let gespielt = 0;
  let dabei = 0;
  for (let t = Math.max(1, abSpieltag - VERSPRECHEN.einsatzFenster); t < abSpieltag; t += 1) {
    const aufgestellt = aufgestelltAm(gameState, input.teamId, t);
    if (!aufgestellt) continue;
    gespielt += 1;
    if (aufgestellt.has(input.playerId)) dabei += 1;
  }
  if (gespielt >= 2 && dabei === gespielt) return nein("Steht schon jedes Mal auf dem Feld.");
  const quote = gespielt ? dabei / gespielt : 0.5;
  const einsaetze = Math.min(tage, Math.max(1, Math.round(quote * tage) + 1));
  if (tage < 2 || einsaetze > spielbar) return nein("Dafür reichen die Spieltage nicht mehr.");
  if (!plaetzeReichen(gameState, input.teamId, abSpieltag, bisSpieltag, einsaetze)) return nein("So viele Plätze sind nicht frei.");
  return { ok: true, plan: { art, player, abSpieltag, bisSpieltag, einsaetze, moral } };
}

/** Naechste Stufe des Trainingszentrums, mit Termin, der die Bauzeit kennt. Nur, was der Klub heute auch bauen kann. */
function gebaeudeVersprechen(gameState: GameState, teamId: string, basis: Omit<VersprechenPlan, "bisSpieltag" | "gebaeude">): VersprechenPruefung {
  const stufe = gameState.seasonState.teamFacilities?.[teamId]?.facilities?.training_center?.level ?? 0;
  const bau = gameState.seasonState.gebaeudeBauten?.[teamId]?.training_center;
  const zielStufe = bau ? bau.zielStufe : stufe + 1;
  if (zielStufe > FACILITY_CATALOG_BY_ID.training_center.maxLevel) return nein("Das Trainingszentrum ist schon voll ausgebaut.");
  let fristPos: number;
  if (bau) fristPos = bau.fertigPos + 1;
  else {
    const kosten = berechneAusbauKosten(gameState, teamId, "training_center", zielStufe);
    const kasse = gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0;
    if (kosten == null || kasse < kosten || !pruefeGebaeudeGegenVorstandFreigabe(gameState, teamId, kosten).ok) return nein("Dafür ist gerade kein Geld da.");
    fristPos = (planeBauzeit(gameState, zielStufe)?.fertigPos ?? bauPosition(gameState) + 1) + VERSPRECHEN.bauPuffer;
  }
  const fertigAn = fertigAnVonMarke(gameState, fristPos);
  const saisonNr = fertigAnVonMarke(gameState, bauPosition(gameState) + 1).saisonNr;
  const bisSpieltag = fertigAn.saisonNr === saisonNr ? fertigAn.tag : laengeVon(gameState);
  return { ok: true, plan: { ...basis, bisSpieltag, gebaeude: { zielStufe, fristPos, fertigText: fertigAnText(gameState, fertigAn) } } };
}

const titelVon = (plan: VersprechenPlan) =>
  plan.art === "gebaeude"
    ? `Versprochen: Trainingszentrum für ${plan.player.name}`
    : plan.art === "vertrag"
    ? `Versprochen: Vertragsgespräch mit ${plan.player.name}`
    : plan.art === "rolle"
      ? `Versprochen: ${plan.player.name} wird ${rollenNameFuer(rollenInfo(plan.rolle!).name, plan.player.gender)}`
      : `Versprochen: mehr Einsätze für ${plan.player.name}`;

const satzVon = (plan: VersprechenPlan) =>
  plan.art === "gebaeude"
    ? `Du hast ${plan.player.name} zugesagt, dass das Trainingszentrum bis ${plan.gebaeude!.fertigText} auf Stufe ${plan.gebaeude!.zielStufe} steht.`
    : plan.art === "vertrag"
    ? `Du hast ${plan.player.name} ein Vertragsgespräch bis Spieltag ${plan.bisSpieltag} zugesagt. Lege dazu in der Vertragsverlängerung ein Angebot vor.`
    : `Du hast ${plan.player.name} ${plan.einsaetze === 1 ? "einen Einsatz" : `${plan.einsaetze} Einsätze`} bis Spieltag ${plan.bisSpieltag} zugesagt.`;

/** Bucht ein gepruefftes Versprechen: Zusage ins Ereignisbuch, Moral sofort, bei der Rolle auch die Kaderrolle. */
export function bucheVersprechen(
  gameState: GameState,
  input: { teamId: string; plan: VersprechenPlan; von: "mensch" | "ki"; haelt?: boolean; beschwerde?: boolean },
): GameState {
  const { teamId, plan, von } = input;
  const spielerId = plan.player.id;
  const seasonId = aktuelleSaisonId(gameState);
  const nummer = ereignisEintraege(gameState).filter((e) => e.katalogNr === VERSPRECHEN_NR && e.teamId === teamId).length;
  // Festgehalten wird, was wirklich auf dem Moralwert ankam (an der Grenze 100 weniger): die Anzeige liest genau diese Zahl.
  const moralVon = (gs: GameState) => gs.playerMoraleState?.find((m) => m.playerId === spielerId && m.teamId === teamId)?.morale;
  const gebucht = bucheMoral(gameState, [spielerId], plan.moral);
  const punkte = Math.round(((moralVon(gebucht) ?? 0) - (moralVon(gameState) ?? 0)) * 10) / 10;
  const wirkung: EreignisFolge[] = [{ art: "moral", spielerIds: [spielerId], punkte, wer: plan.player.name }];
  const eintrag: EreignisEintrag = {
    id: `${seasonId}:${plan.abSpieltag}:${teamId}:${VERSPRECHEN_NR}:${nummer}:${spielerId}`,
    katalogNr: VERSPRECHEN_NR,
    ebene: "spieler",
    absender: "kabine",
    art: "bericht",
    pflicht: false,
    nachtrag: true,
    platz: "nachtrag",
    teamId,
    spielerId,
    seasonId,
    spieltag: plan.abSpieltag,
    matchdayId: gameState.season.matchdayIds?.[plan.abSpieltag - 1] ?? "",
    titel: titelVon(plan),
    // KI-Eintraege bleiben klein (Spielstand-Groesse).
    ...(von === "mensch" ? { text: [satzVon(plan)] } : {}),
    standardOptionId: null,
    fristSpieltage: null,
    antwort: { optionId: "versprechen", von, spieltag: plan.abSpieltag, wirkung },
    zusage: {
      art: plan.art,
      spielerId,
      einsaetze: plan.einsaetze,
      spieltage: plan.bisSpieltag - plan.abSpieltag + 1,
      abSpieltag: plan.abSpieltag,
      bisSpieltag: plan.bisSpieltag,
      gehalten: 0,
      // Der Bruch richtet sich nach dem vollen Wert, auch wenn das wiederholte Versprechen weniger brachte.
      gebrochen: -BRUCH_FAKTOR * VERSPRECHEN.moral[plan.art],
      ...(plan.rolle ? { rolle: plan.rolle } : {}),
      ...(plan.gebaeude ? { gebaeude: { zielStufe: plan.gebaeude.zielStufe, fristPos: plan.gebaeude.fristPos } } : {}),
      ...(input.beschwerde ? { beschwerde: true as const } : {}),
      ...(input.haelt == null ? {} : { haelt: input.haelt }),
      status: "offen",
      stand: 0,
    },
  };
  let stand = mitEreignisBuch(gebucht, [...ereignisEintraege(gameState), eintrag]);
  if (plan.rolle) {
    const rollenVersprechen = { rolle: plan.rolle, quote: rollenInfo(plan.rolle).quote, seasonId: gameState.season.id, gegebenAm: eintrag.matchdayId, ausAnsprache: true };
    stand = { ...stand, rosters: stand.rosters.map((r) => (r.teamId === teamId && r.playerId === spielerId ? { ...r, rollenVersprechen } : r)) };
  }
  return stand;
}

/** Dem Spieler wurde ein Angebot vorgelegt (egal wie es ausgeht): das zugesagte Vertragsgespraech hat stattgefunden. */
export function merkeVertragsGespraech(gameState: GameState, teamId: string, playerId: string): GameState {
  const offen = offeneZusagen(gameState, teamId).find((o) => o.zusage.art === "vertrag" && o.zusage.spielerId === playerId && !o.zusage.gespraech);
  if (!offen) return gameState;
  return mitEreignisBuch(
    gameState,
    ereignisEintraege(gameState).map((e) => (e.id === offen.eintrag.id ? { ...e, zusage: { ...offen.zusage, gespraech: true } } : e)),
  );
}

/** Wuerde der KI-Klub diesem Spieler jetzt wirklich ein Vertragsangebot vorlegen? (`kiWuerdeAngebotVorlegen`) */
export type LegtAngebotVor = (teamId: string, playerId: string) => boolean;

/**
 * Was ein KI-Klub diesem Spieler verspricht: auslaufender Vertrag zuerst, bei grossem Ego die Rolle, sonst Einsaetze. Je Klub nur ein
 * Versprechen aus der Ansprache zur Zeit. `null`, wenn nichts Erfuellbares passt. Wer Wort haelt, sagt das Vertragsgespraech nur zu, wenn er
 * auch ein Angebot vorlegen wuerde; sonst braeche er es, ohne es zu wollen. Mit KI_VERTRAGS_MASS gilt das fuer jeden Klub.
 */
export function kiVersprechen(
  gameState: GameState,
  input: { teamId: string; playerId: string; moral: number; spieltag: number; legtAngebotVor: LegtAngebotVor },
): VersprechenPlan | null {
  if (input.moral >= VERSPRECHEN.kiAbMoralUnter) return null;
  if (offeneZusagen(gameState, input.teamId).some((o) => o.eintrag.katalogNr === VERSPRECHEN_NR)) return null;
  const player = gameState.players.find((p) => p.id === input.playerId);
  if (!player) return null;
  const reihenfolge: VersprechenArt[] = hatEgoAnspruch(player) ? ["vertrag", "rolle", "einsaetze"] : ["vertrag", "einsaetze"];
  // KI_VERTRAGS_MASS: ein Vertragsgespraech sagt nur zu, wer auch ein Angebot vorlegen wuerde, unzuverlaessige Manager eingeschlossen.
  const nurMitAngebot = kiVertragsMassFuer(gameState) === "neu";
  for (const art of reihenfolge) {
    const pruefung = pruefeZusageAngebot(gameState, { teamId: input.teamId, playerId: input.playerId, art, spieltag: input.spieltag });
    if (!pruefung.ok) continue;
    if (art === "vertrag" && (nurMitAngebot || kiHaeltWort(gameState, input.teamId, input.playerId, art)) && !input.legtAngebotVor(input.teamId, input.playerId)) continue;
    return pruefung.plan;
  }
  return null;
}

/** Was zur Wahl steht: nur, was diesem Spieler JETZT erfuellbar zugesagt werden kann (dieselbe Pruefung wie beim Buchen). */
export function moeglicheVersprechen(gameState: GameState, teamId: string, playerId: string): VersprechenPlan[] {
  return VERSPRECHEN_ARTEN.flatMap((art) => {
    const pruefung = pruefeZusageAngebot(gameState, { teamId, playerId, art });
    return pruefung.ok ? [pruefung.plan] : [];
  });
}

const einsaetzeVon = (n: number) => (n === 1 ? "1 Einsatz" : `${n} Einsätze`);

/** Vor dem Klick: was man zusagt und bis wann. Keine Wirkung, keine Moral. */
export function versprechenAngebotText(plan: VersprechenPlan): { titel: string; satz: string; kurz: string } {
  const bis = `bis Spieltag ${plan.bisSpieltag}`;
  if (plan.art === "gebaeude") {
    const satz = `Stufe ${plan.gebaeude!.zielStufe} bis ${plan.gebaeude!.fertigText}`;
    return { titel: "Trainingszentrum ausbauen", satz, kurz: `Trainingszentrum ${satz}` };
  }
  if (plan.art === "vertrag") return { titel: "Vertragsgespräch", satz: `du legst ${bis} ein Angebot vor`, kurz: `Vertragsangebot ${bis}` };
  if (plan.art === "rolle") {
    const rolle = rollenNameFuer(rollenInfo(plan.rolle!).name, plan.player.gender);
    return { titel: `Rolle: ${rolle}`, satz: `${einsaetzeVon(plan.einsaetze)} ${bis}`, kurz: `${rolle}, ${einsaetzeVon(plan.einsaetze)} ${bis}` };
  }
  return { titel: "Mehr Einsätze", satz: `${einsaetzeVon(plan.einsaetze)} ${bis}`, kurz: `${einsaetzeVon(plan.einsaetze)} ${bis}` };
}

/** Die offenen Zusagen an diesen Spieler (aus Ansprache und Briefen) mit Stand, fuer die Zeile im Profil. */
export function offeneVersprechenTexte(gameState: GameState, teamId: string, playerId: string): string[] {
  return offeneZusagen(gameState, teamId)
    .filter((o) => o.zusage.spielerId === playerId)
    .map(({ zusage: z }) => {
      const bis = `bis Spieltag ${z.bisSpieltag}`;
      if (z.gebaeude) return `Trainingszentrum Stufe ${z.gebaeude.zielStufe} ${bis}`;
      if (z.art === "vertrag") return z.gespraech ? "Vertragsangebot liegt vor" : `Vertragsangebot ${bis}`;
      if (z.bedingung === "pause") return `Pause ${bis}`;
      const stand = `${z.stand} von ${z.einsaetze} ${z.einsaetze === 1 ? "Einsatz" : "Einsätzen"} ${bis}`;
      return z.art === "rolle" && z.rolle ? `Rolle ${rollenNameFuer(rollenInfo(z.rolle).name, gameState.players.find((p) => p.id === playerId)?.gender)}, ${stand}` : stand;
    });
}

/** Moral, die das Versprechen dieser Art an diesen Spieler zuletzt wirklich gebracht hat (fuer das Ergebnis NACH dem Klick). */
export function versprechenMoralGebucht(gameState: GameState, teamId: string, playerId: string, art: VersprechenArt): number {
  const saison = aktuelleSaisonId(gameState);
  const eintrag = ereignisEintraege(gameState)
    .filter((e) => e.katalogNr === VERSPRECHEN_NR && e.teamId === teamId && e.spielerId === playerId && e.seasonId === saison && e.zusage?.art === art)
    .at(-1);
  const folge = eintrag?.antwort?.wirkung.find((f) => f.art === "moral");
  return folge && folge.art === "moral" ? folge.punkte : 0;
}
