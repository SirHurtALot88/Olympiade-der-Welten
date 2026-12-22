/**
 * NACHWUCHS-RESERVE (22.12., Stempel `nachwuchsReserve`, Doku `docs/regeln/nachwuchs-reserve.md`). Zwei Dinge, beide nur zum Saisonwechsel:
 *
 *   1. Wer zwei Saisonwechsel in Folge ohne Klub ist, beendet die Karriere und kommt mit 18 neu (dieselbe Rechnung wie jede Wiedergeburt).
 *   2. Fehlt es an freien Spielern, kommen neue Figuren dazu (18 bis 20, meist schwach, wenige grosse Talente), bis nach dem Fenster etwa `freiZiel` frei sind.
 *
 * Danach ruecken die Auslandsklubs nach. Name und Bild kommen allein aus `nachwuchs-identitaet.ts`. Rein und deterministisch (Spielstand, Saison, laufende Nummer).
 * Ohne Regel ist `nachwuchsZumSaisonwechsel` genau `gebeWiedergeburtenMitNeuberechnung`.
 */
import type { GameState, KarriereEndeEntscheidung, Player, PlayerLifecycleRecord, PlayerPotentialRecord } from "@/lib/data/olyDataTypes";
import type { PlayerGeneratorAttributeName } from "@/lib/data/olyDataTypes";
import { gebeWiedergeburtenMitNeuberechnung, berechneNeueLebenEin } from "@/lib/alter/karriere-ende-saisonwechsel";
import { aufSpielSkala, attributeAusGrundwerten } from "@/lib/alter/karriere-ende";
import { hash, KARRIERE_HOECHSTENS, lebenslaufAlter, strom, ziehVerdeckterVerlauf } from "@/lib/alter/lebenslauf";
import { gesamtwertAusAttributen } from "@/lib/training/entwicklung-alter";
import { normalizePlayerAttributes } from "@/lib/training/organic-season-progression";
import { computeCurrentAbilityScore } from "@/lib/scouting/current-ability-score";
import { getPotentialBand, POTENTIAL_MODEL_VERSION } from "@/lib/progression/player-potential-service";
import { getTransfermarktTierFromPoints } from "@/lib/market/transfermarkt-sheet-stats";
import { createPlayerBaselineFromPlayer } from "@/lib/players/player-baseline-service";
import { calculateImportedPlayerEconomy, applyImportedPlayerEconomy } from "@/lib/player-formulas/imported-player-economy";
import { vorgemerkteAuslandSpieler } from "@/lib/market/ausland-direktkauf";
import { offeneAuslandsPlaetze, schattenNachrueckenNachNachwuchs } from "@/lib/schatten/schatten-spielstand";
import { deriveRosterTargets } from "@/lib/foundation/roster-limits";
import { karriereEndeAktivFuer } from "@/lib/resolve/karriere-ende";
import { nachwuchsReserveAktivFuer } from "@/lib/resolve/nachwuchs-reserve";
import { alterRegelFuer } from "@/lib/resolve/alter-regel";
import { gesamtwertAufNeueSkala } from "@/lib/resolve/attribut-skala";
import { getCurrentSeasonNumber } from "@/lib/foundation/season-history-clamp";
import { NULA_PLAYER_ID } from "@/lib/foundation/ensure-nula-on-project-suicide";
import { nachwuchsIdentitaet } from "@/lib/nachwuchs/nachwuchs-identitaet";
import { istNachwuchsFigur, NACHWUCHS_ID_VORSATZ, NACHWUCHS_ZAHLEN } from "@/lib/nachwuchs/nachwuchs-zahlen";

type Attribute = Record<PlayerGeneratorAttributeName, number>;

const runde = (x: number, stellen: number) => Math.round(x * 10 ** stellen) / 10 ** stellen;
const klemme = (x: number, a: number, b: number) => Math.min(Math.max(x, a), b);

/** Spieler, die nirgends unter Vertrag stehen und niemandem zugesagt sind. */
export function vereinslose(gameState: GameState): Player[] {
  const belegt = new Set<string>([
    ...gameState.rosters.map((r) => r.playerId),
    ...(gameState.schattenWelt?.teams.flatMap((t) => t.spieler.map((v) => v.p)) ?? []),
    ...vorgemerkteAuslandSpieler(gameState),
    ...(gameState.seasonState.kaufVormerkungen?.map((v) => v.playerId) ?? []),
    NULA_PLAYER_ID,
  ]);
  return gameState.players.filter((p) => !belegt.has(p.id));
}

/** Plaetze, die unseren Klubs bis zu ihrem Wunschkader fehlen. */
export function offeneEigenePlaetze(gameState: GameState): number {
  const groesse = new Map<string, number>();
  for (const r of gameState.rosters) groesse.set(r.teamId, (groesse.get(r.teamId) ?? 0) + 1);
  const identitaet = new Map((gameState.teamIdentities ?? []).map((i) => [i.teamId, i] as const));
  return gameState.teams.reduce((summe, t) => summe + Math.max(0, deriveRosterTargets(t, identitaet.get(t.teamId)).playerOpt - (groesse.get(t.teamId) ?? 0)), 0);
}

/** Wie viele Figuren fehlen, damit nach dem Fenster `freiZiel` frei sind. Rein. */
export function bedarfNeuerFiguren(gameState: GameState): number {
  const freiDanach = vereinslose(gameState).length - offeneAuslandsPlaetze(gameState) - offeneEigenePlaetze(gameState);
  const bedarf = Math.ceil(NACHWUCHS_ZAHLEN.freiZiel - freiDanach);
  return klemme(bedarf, 0, Math.max(0, NACHWUCHS_ZAHLEN.spielerGrenzeTechnik - gameState.players.length));
}

/** Groesse EINES Jahrgangs: kleine Luecken ganz, grosse ueber etwa drei Saisonwechsel (danach ist der Bedarf nur noch Nachfuellen). Rein. */
export function jahrgangGroesse(bedarf: number): number {
  const { jahrgangRichtwert, aufbauWechsel } = NACHWUCHS_ZAHLEN;
  return Math.min(bedarf, Math.max(jahrgangRichtwert, Math.ceil(bedarf / aufbauWechsel)));
}

/**
 * Vereinslose zaehlen: +1 je Saisonwechsel ohne Klub, wer einen hat (oder gerade wiedergeboren wurde) faellt heraus. Wer `vereinslosWechsel` erreicht und einen Lebenslauf
 * hat, bekommt ein Karriereende ins Buch der abgeschlossenen Saison; die Wiedergeburt rechnet danach wie fuer jedes Karriereende. Rein.
 */
export function zaehleVereinslose(gameState: GameState): { gameState: GameState; enden: number } {
  const buch = gameState.seasonState.karriereBuch;
  const bereit = Boolean(buch && buch.seasonId !== gameState.season.id && buch.ausgefuehrt && !buch.wiedergeboren);
  if (!bereit || !karriereEndeAktivFuer(gameState as never)) return { gameState, enden: 0 };
  const schonEnde = new Set(buch!.entscheidungen.filter((e) => e.ende).map((e) => e.playerId));
  const lauf = new Map((gameState.playerLifecycle ?? []).map((l) => [l.playerId, l] as const));
  const alt = gameState.seasonState.vereinslosSeit ?? {};
  const neu: Record<string, number> = {};
  const enden: KarriereEndeEntscheidung[] = [];
  for (const p of [...vereinslose(gameState)].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    if (schonEnde.has(p.id)) continue;
    const zahl = (alt[p.id] ?? 0) + 1;
    const l = lauf.get(p.id);
    if (zahl >= NACHWUCHS_ZAHLEN.vereinslosWechsel && l) {
      const alter = lebenslaufAlter(l, buch!.saison);
      enden.push({ playerId: p.id, teamId: null, auslandKlubId: null, alter, zusatzJahre: 0, chance: 0, ende: true, grund: "vereinslos" });
    } else {
      neu[p.id] = zahl;
    }
  }
  const ersetzt = new Set(enden.map((e) => e.playerId));
  const buchNeu = enden.length > 0 ? { ...buch!, entscheidungen: [...buch!.entscheidungen.filter((e) => !ersetzt.has(e.playerId)), ...enden] } : buch!;
  return { gameState: { ...gameState, seasonState: { ...gameState.seasonState, vereinslosSeit: neu, karriereBuch: buchNeu } }, enden: enden.length };
}

/** Spieltag der Saisonmitte: wer inzwischen einen Klub hat, faengt beim Zaehlen wieder bei null an. Rein; ohne Aenderung dieselbe Referenz. */
export function vergisseMitKlub<T extends GameState>(gameState: T): T {
  const alt = gameState.seasonState.vereinslosSeit;
  if (!alt) return gameState;
  const frei = new Set(vereinslose(gameState).map((p) => p.id));
  const neu = Object.fromEntries(Object.entries(alt).filter(([id]) => frei.has(id)));
  return Object.keys(neu).length === Object.keys(alt).length ? gameState : { ...gameState, seasonState: { ...gameState.seasonState, vereinslosSeit: neu } };
}

function blatt(a: Attribute): NonNullable<Player["attributeSheetRatings"]> {
  return Object.fromEntries(Object.entries(a).map(([k, v]) => [`${k}Rating`, getTransfermarktTierFromPoints(v)])) as NonNullable<Player["attributeSheetRatings"]>;
}

function skaliert(a: Attribute, faktor: number): Attribute {
  return Object.fromEntries(Object.entries(a).map(([k, v]) => [k, runde(klemme(v * faktor, 1, 99), 1)])) as Attribute;
}

/**
 * Legt `anzahl` neue Figuren an (18 bis 20, ohne Vertrag): Klasse, Profil und Eigenschaften von einem zufaelligen Vorbild, Rasse, Geschlecht und Gesinnung von einem
 * zweiten, Grundwerte unter dem Vorbild, Startwerte wie bei Wiedergeborenen. Disziplin- und Marktwerte rechnet der Aufrufer (`berechneNeueLebenEin`). Rein.
 */
export function erzeugeNachwuchs(saveId: string, gameState: GameState, anzahl: number): { gameState: GameState; ids: string[] } {
  const saison = getCurrentSeasonNumber(gameState);
  if (anzahl <= 0 || saison == null) return { gameState, ids: [] };
  const z = NACHWUCHS_ZAHLEN;
  const basis = new Map((gameState.playerBaselines ?? []).map((b) => [b.playerId, b.attributes] as const));
  const vorbilder = gameState.players
    .filter((p) => !istNachwuchsFigur(p.id) && p.id !== NULA_PLAYER_ID)
    .map((p) => ({ p, a: (basis.get(p.id) as Attribute | undefined) ?? (normalizePlayerAttributes(p) as Attribute | null) }))
    .filter((v): v is { p: Player; a: Attribute } => Boolean(v.a) && Object.keys(v.a!).length === 12)
    .sort((a, b) => (a.p.id < b.p.id ? -1 : 1));
  if (vorbilder.length === 0) return { gameState, ids: [] };

  const bisher = gameState.players.filter((p) => istNachwuchsFigur(p.id)).length;
  const namen = new Set(gameState.players.map((p) => p.name.toLowerCase()));
  const spielKennung = (hash(saveId) >>> 0).toString(36);
  const spieler: Player[] = [];
  const laeufe: PlayerLifecycleRecord[] = [];
  const potenziale: PlayerPotentialRecord[] = [];
  const baselineWerte = new Map<string, Attribute>();

  for (let i = 0; i < anzahl; i += 1) {
    const nummer = bisher + i;
    const rnd = strom(hash(`${saveId}:nachwuchs:${saison}:${nummer}`));
    const zieh = () => vorbilder[Math.floor(rnd() * vorbilder.length)]!;
    const koennen = zieh();
    const herkunft = zieh();
    const wunder = rnd() < z.wunderChance;
    const grundFaktor = wunder ? z.wunderGrundVon + rnd() * (z.wunderGrundBis - z.wunderGrundVon) : z.grundVon + rnd() * (z.grundBis - z.grundVon);
    // Grundwerte in Datenbank-Skala (wie die Ausgangswerte aller anderen), aktueller Stand daraus wie bei einer Wiedergeburt.
    const grund = skaliert(koennen.a, grundFaktor);
    const attribute = aufSpielSkala(gameState, attributeAusGrundwerten(grund, z.anteilVon + rnd() * (z.anteilBis - z.anteilVon), rnd)) as Attribute;
    const potenzial = wunder
      ? runde(z.wunderPotenzialVon + rnd() * (z.wunderPotenzialBis - z.wunderPotenzialVon), 0)
      : runde(klemme(gesamtwertAusAttributen(grund) + z.potenzialPlusVon + rnd() * (z.potenzialPlusBis - z.potenzialPlusVon), z.potenzialMin, z.potenzialMax), 0);
    const identitaet = nachwuchsIdentitaet({ nummer, race: herkunft.p.race, gender: herkunft.p.gender, rnd, belegt: namen });
    namen.add(identitaet.name.toLowerCase());
    const slug = identitaet.name.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const id = `${NACHWUCHS_ID_VORSATZ}${spielKennung}-${nummer + 1}-${slug}`;
    const kern = {
      pow: (attribute.power + attribute.health + attribute.stamina) / 3,
      spe: (attribute.speed + attribute.dexterity + attribute.awareness) / 3,
      men: (attribute.intelligence + attribute.awareness + attribute.determination + attribute.will) / 4,
      soc: (attribute.charisma + attribute.spirit + attribute.torment) / 3,
    };
    spieler.push({
      id,
      name: identitaet.name,
      portraitPath: null,
      portraitUrl: identitaet.portraitPfad,
      rating: runde(computeCurrentAbilityScore(kern) ?? 1, 1),
      marketValue: 0,
      salaryDemand: 0,
      className: koennen.p.className,
      race: identitaet.race,
      alignment: herkunft.p.alignment,
      gender: identitaet.gender,
      referenceClass: null,
      imageSource: "nachwuchs",
      bracketLabel: null,
      subclasses: [...koennen.p.subclasses],
      traitsPositive: [...koennen.p.traitsPositive],
      traitsNegative: [...koennen.p.traitsNegative],
      coreStats: { pow: runde(kern.pow, 1), spe: runde(kern.spe, 1), men: runde(kern.men, 1), soc: runde(kern.soc, 1) },
      attributeSheetStats: { ...attribute },
      attributeSheetRatings: blatt(attribute),
      preferredDisciplineIds: [],
      disciplineRatings: {},
      disciplineTierCounts: { above20: 0, above40: 0, above60: 0, above80: 0 },
      flavorEn: "",
      flavorDe: "",
      fatigue: 0,
      form: 0,
      potential: potenzial,
    });
    const verlauf = ziehVerdeckterVerlauf(rnd);
    laeufe.push({
      playerId: id,
      alterBasis: z.alterVon + Math.floor(rnd() * (z.alterBis - z.alterVon + 1)),
      basisSaison: saison,
      entwicklung: verlauf.entwicklung,
      verlauf: verlauf.verlauf,
      abbauStart: verlauf.abbauStart,
      abbauTempo: verlauf.tempo,
      karriereEnde: Math.min(KARRIERE_HOECHSTENS, verlauf.karriereRoh),
      leben: 1,
    });
    // Obergrenze je Attribut: die Form, auf das Potenzial gestreckt (in der Spielskala), nie unter dem heutigen Wert.
    const streckung = Math.max(1, gesamtwertAufNeueSkala(gameState, potenzial) / Math.max(1, gesamtwertAusAttributen(attribute)));
    const decke = skaliert(attribute, streckung);
    potenziale.push({
      playerId: id,
      potentialBand: getPotentialBand(potenzial),
      hiddenPotentialScore: potenzial,
      hiddenAttributeCeiling: decke,
      confidence: 0,
      source: "generated",
      modelVersion: POTENTIAL_MODEL_VERSION,
    });
    baselineWerte.set(id, grund);
  }

  const naechster: GameState = {
    ...gameState,
    players: [...gameState.players, ...spieler],
    playerLifecycle: [...(gameState.playerLifecycle ?? []), ...laeufe],
    playerPotential: [...(gameState.playerPotential ?? []), ...potenziale],
    playerBaselines: gameState.playerBaselines
      ? [
          ...gameState.playerBaselines,
          ...spieler.map((p) =>
            createPlayerBaselineFromPlayer({ ...p, attributeSheetStats: { ...baselineWerte.get(p.id)! } }, { source: "seed", marketValueOverride: 0 }),
          ),
        ]
      : gameState.playerBaselines,
  };
  return { gameState: naechster, ids: spieler.map((p) => p.id) };
}

/**
 * Nach den Marktwerten: Gehaltsforderung der neuen Figuren aus derselben Formel wie bei allen anderen, mindestens so viel wie die billigste Forderung der Welt
 * (die Formel wird bei sehr schwachen Werten 0; umsonst spielt niemand).
 */
function vervollstaendige(gameState: GameState, ids: string[]): GameState {
  const neu = new Set(ids);
  const mw = new Map(gameState.players.map((p) => [p.id, p.marketValue] as const));
  const bisherige = gameState.players.filter((p) => !neu.has(p.id) && p.salaryDemand > 0).map((p) => p.salaryDemand);
  const boden = bisherige.length > 0 ? bisherige.reduce((a, b) => Math.min(a, b)) : 0.5;
  return {
    ...gameState,
    players: gameState.players.map((p) => {
      if (!neu.has(p.id)) return p;
      const wirtschaft = calculateImportedPlayerEconomy(p, gameState.players, mw);
      const gesetzt = wirtschaft ? applyImportedPlayerEconomy(p, wirtschaft) : p;
      const forderung = Math.max(boden, gesetzt.salaryDemand);
      const werte = Object.entries(gesetzt.disciplineRatings ?? {});
      const ueber = (grenze: number) => werte.filter(([, v]) => v > grenze).length;
      return {
        ...gesetzt,
        salaryDemand: forderung,
        displaySalary: forderung,
        // Wie beim Anlegen jeder Figur: Lieblings-Disziplinen und Stufenzaehler aus den frisch gerechneten Disziplinwerten.
        preferredDisciplineIds: [...werte].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => id),
        disciplineTierCounts: { above20: ueber(20), above40: ueber(40), above60: ueber(60), above80: ueber(80) },
      };
    }),
  };
}

/**
 * SAISONWECHSEL (der Spielstand traegt schon die NEUE Saison): Vereinslose ins Karriereende, Wiedergeburten, neue Figuren, Werte neu rechnen, Ausland rueckt nach.
 * Ohne Regel nur die Wiedergeburten wie bisher.
 */
export function nachwuchsZumSaisonwechsel(saveId: string, gameState: GameState): GameState {
  if (!nachwuchsReserveAktivFuer(gameState as never) || alterRegelFuer(gameState as never) !== "neu") {
    return gebeWiedergeburtenMitNeuberechnung(saveId, gameState);
  }
  // Je Saison genau einmal.
  if (gameState.seasonState.nachwuchsBuch?.seasonId === gameState.season.id) return gebeWiedergeburtenMitNeuberechnung(saveId, gameState);
  const gezaehlt = zaehleVereinslose(gameState);
  let stand = gebeWiedergeburtenMitNeuberechnung(saveId, gezaehlt.gameState);
  const neu = erzeugeNachwuchs(saveId, stand, jahrgangGroesse(bedarfNeuerFiguren(stand)));
  const abgeschlossen = stand.seasonState.karriereBuch?.seasonId ?? stand.season.id;
  if (neu.ids.length > 0) stand = vervollstaendige(berechneNeueLebenEin(neu.gameState, neu.ids, abgeschlossen), neu.ids);
  // Vertragslaufzeiten zaehlen wie beim Jahresabschluss ab der abgeschlossenen Saison.
  stand = schattenNachrueckenNachNachwuchs(stand, Math.max(1, (getCurrentSeasonNumber(stand) ?? 2) - 1));
  return {
    ...stand,
    seasonState: {
      ...stand.seasonState,
      nachwuchsBuch: { seasonId: stand.season.id, neu: neu.ids.length, vereinslosEnden: gezaehlt.enden, frei: vereinslose(stand).length },
    },
  };
}
