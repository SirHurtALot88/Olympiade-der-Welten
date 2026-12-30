import { eingriffeRegelFuer } from "@/lib/resolve/eingriffe-regel";
import type { ArenaVerletzungsPlan } from "@/lib/verletzung/verletzungs-moment";
import type { GameState, Player, Team } from "@/lib/data/olyDataTypes";
import { spielerGroesse } from "@/lib/data/playerSizeData";
import { beziehungenVon, spielerBeziehungenVon } from "@/lib/beziehungen/spieler-beziehungen";
import { spielerBeziehungenRegelAktivFuer } from "@/lib/resolve/spieler-beziehungen-regel";
import { charakterAnweisungenFuer, charakterNeunAktivFuer } from "@/lib/resolve/charakter-anweisungen";
import { dirtySportAktivFuer, frustAktivFuer } from "@/lib/resolve/dirty-sport";
import { gespeicherterKapitaen, kapitaensBindeFuer } from "@/lib/morale/kapitaens-binde";
import { berechnePersoenlichkeitsWerte } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { INJURY_PERFORMANCE_MULTIPLIER } from "@/lib/fatigue/fatigue-calibration";
import type { ArenaVerletzungsstand } from "@/lib/fatigue/fatigue-injury-service";
import { beziehungenFuerMotor, beziehungenStandFuerArena } from "@/lib/beziehungen/arena-beziehungen";
import {
  buildFormMoralMultipliers,
  isFormMoralEnabled,
  scaleArenaPlayerByMultiplier,
} from "@/lib/morale/form-moral-modifikator";

/**
 * Bruecke zwischen dem echten Datenmodell und dem Motor in public/mockups/battle-mode.html.
 *
 * Der Motor erwartet Spielerobjekte in EINEM festen, kleinen Format (siehe dort die SQUAD/OPP-
 * Arrays): {n,c,r,sub,tp,tn,d,a}. Das ist bewusst der Vertrag, den dieser Adapter erfuellt, statt
 * den Motor an das App-Datenmodell anzupassen — der Motor bleibt unangetastet, portabel und bleibt
 * die Quelle, aus der auch das Claude-Artefakt gebaut wird.
 *
 * Attribute UND Disziplin-IDs sind bewusst ein direktes Passthrough: `PlayerAttributeSheetStats`
 * fuehrt exakt dieselben zwoelf Schluessel wie das Rezeptsystem im Motor, und
 * `disciplineRatings` nutzt exakt dieselben (bindestrich-)IDs wie
 * `lib/player-generator/official-discipline-weights.ts` — derselbe Katalog, den
 * `scripts/generiere-arena-daten.ts` schon fuer die Motor-Matrizen liest. Keine zweite
 * Uebersetzungstabelle noetig, und keine, die auseinanderlaufen koennte.
 */

export type ArenaSpieler = {
  n: string;
  /**
   * Echte Spieler-ID (`Player.id`), NUR fuer die Bruecke selbst (BOXSCORE-AN-PPS,
   * docs/design/boxscore-an-pps.md) — der Motor liest dieses Feld nirgends, es faehrt als reines
   * Passthrough durch `window.__olyArenaKader`/`spieleFeldspiel()` mit, damit
   * `arena-headless-runner.ts` einen Boxscore-Eintrag (dort nur nach Name gefuehrt, s.
   * `battle-mode.engine.js`, `wert()`/`namen()`) wieder auf einen konkreten Spieler zurueckfuehren
   * kann, ohne den Motor selbst anzufassen ("Motor bleibt unangetastet", s. Kommentar oben).
   */
  id: string;
  c: string;
  r: string;
  sub: string[];
  tp: string[];
  tn: string[];
  d: Record<string, number>;
  /**
   * Sprite-Groesse (Skala 1-10, s. lib/data/playerSizeData.ts), rein fuer die ZEICHNUNG
   * im Motor (dort groesseFaktor auf u.groesse) — beeinflusst keine Attribute/Formel oben.
   * null, wenn Chris' Sheet fuer diesen Namen keinen Wert traegt; der Motor faellt dann auf
   * den Default-Faktor 1.0 zurueck.
   */
  groesse: number | null;
  /**
   * BEZIEHUNGEN (B4, 15.12., lib/beziehungen/arena-beziehungen.ts): was dieser Spieler von anderen haelt, Name -> Zahl -1 (Erzfeind) bis +1 (Bund), nur Rivale/Freund und staerker. Der Kampf-Motor (TDM)
   * schiebt damit Zielwahl und Unterstuetzung um hoechstens 0,3. NUR gesetzt, wenn der Stempel `spielerBeziehungenRegel` gilt und es wirksame Beziehungen gibt; sonst fehlt das Feld ganz.
   */
  beziehungen?: Record<string, number>;
  /**
   * BEZIEHUNGEN (15.12., Scheibe B3b, docs/design/beziehungen-b3b-zeitfahren-15-12.md): was dieser Spieler von anderen haelt, NUR Namen und Werte
   * ab Rivale/Freund (|Wert| >= 30, -100..+100, gerichtet). Gesetzt nur, wenn die Regel `spielerBeziehungenRegel` gilt UND es solche Beziehungen gibt;
   * sonst fehlt das Feld (der Kader ist dann Byte fuer Byte der alte). Der Motor liest es nur fuer Faeden, Einblender und das Verhalten im
   * Rundfahrt-Feld (hinter dessen eigenem Stempel); gerechnet wird damit nirgends sonst.
   */
  bz?: Record<string, number>;
  /**
   * CHARAKTER (23.12., docs/regeln/charakter-anweisungen.md): die drei Werte aus der Persoenlichkeit, die bestimmen, was jemand tut (Teamgeist, Professionalitaet, Aggressivitaet, 1..100).
   * Gesetzt nur unter dem Stempel `charakterAnweisungen`; ohne ihn ist der Kader Byte fuer Byte der alte.
   */
  cw?: { TEA: number; PRO: number; AGG: number; NER?: number; FAI?: number; LOY?: number; EHR?: number; FUE?: number; RAM?: number };
  /** Frust im eigenen Team (arena-engine/20-09): gespeicherte Moral und Kapitaensbinde. Nur unter dem Menschen-Teil "frust". */
  mo?: number;
  kap?: boolean;
  /**
   * HEUTE VERLETZT (28.11., Mini-DM-Befund docs/design/kampf-tdm-minidm-28-11.md): `d` und `a` sind dann schon mit `faktor`
   * skaliert (INJURY_PERFORMANCE_MULTIPLIER). Der Motor rechnet damit nicht -- er zeigt es nur an (Eignung der Kachel = d/faktor,
   * Marke „verletzt · 50 %“), damit eine Niederlage mit halber Eignung nicht wie ein Wertungsfehler aussieht. Fehlt ohne Verletzung.
   */
  verletzt?: { faktor: number };
  /**
   * VERLETZUNG ALS MOMENT (Regel `verletzungsMoment`, lib/verletzung/verletzungs-moment.ts): je angeschlossener Disziplin, ab wann und wie stark der heutige Vorfall wirkt.
   * Vor dem Moment volle Stärke. Fehlt ohne Regel oder ohne Verletzung.
   */
  vm?: ArenaVerletzungsPlan;
  a: {
    power: number;
    health: number;
    stamina: number;
    intelligence: number;
    awareness: number;
    determination: number;
    speed: number;
    dexterity: number;
    charisma: number;
    will: number;
    spirit: number;
    torment: number;
  };
};

export type ArenaAuswaehlbaresTeam = {
  teamId: string;
  name: string;
};

/**
 * Alle Teams, aus denen der Team-Picker waehlen kann — sortiert nach Name, damit die Liste im
 * Dropdown nicht nach interner Erzeugungsreihenfolge springt.
 */
export function listeArenaTeams(gameState: GameState): ArenaAuswaehlbaresTeam[] {
  return [...gameState.teams]
    .map((team) => ({ teamId: team.teamId, name: team.name }))
    .sort((a, b) => a.name.localeCompare(b.name, "de"));
}

/**
 * Ein Spieler ohne Attribut-Bogen (`attributeSheetStats` ist im Datenmodell optional — siehe
 * lib/data/olyDataTypes.ts) hat fuer den Motor nichts, woraus er rechnen koennte. Er wird
 * uebersprungen statt mit erfundenen Nullen ins Feld zu gehen; das waere eine zweite, stille
 * Zahl, die niemand gesetzt hat.
 */
function hatVollstaendigeAttribute(player: Player): player is Player & { attributeSheetStats: NonNullable<Player["attributeSheetStats"]> } {
  const sheet = player.attributeSheetStats;
  if (!sheet) return false;
  const werte = [
    sheet.power,
    sheet.health,
    sheet.stamina,
    sheet.intelligence,
    sheet.awareness,
    sheet.determination,
    sheet.speed,
    sheet.dexterity,
    sheet.charisma,
    sheet.will,
    sheet.spirit,
    sheet.torment,
  ];
  return werte.every((wert) => typeof wert === "number" && Number.isFinite(wert));
}

function zuArenaSpieler(player: Player & { attributeSheetStats: NonNullable<Player["attributeSheetStats"]> }): ArenaSpieler {
  const sheet = player.attributeSheetStats;
  return {
    n: player.name,
    id: player.id,
    c: player.className,
    r: player.race,
    sub: [...player.subclasses],
    tp: [...player.traitsPositive],
    tn: [...player.traitsNegative],
    d: { ...player.disciplineRatings },
    groesse: spielerGroesse(player),
    a: {
      power: sheet.power ?? 0,
      health: sheet.health ?? 0,
      stamina: sheet.stamina ?? 0,
      intelligence: sheet.intelligence ?? 0,
      awareness: sheet.awareness ?? 0,
      determination: sheet.determination ?? 0,
      speed: sheet.speed ?? 0,
      dexterity: sheet.dexterity ?? 0,
      charisma: sheet.charisma ?? 0,
      will: sheet.will ?? 0,
      spirit: sheet.spirit ?? 0,
      torment: sheet.torment ?? 0,
    },
  };
}

/** Beziehungen ab Rivale/Freund eines Spielers als Name -> Wert (nur Namen, die es gibt); `null`, wenn es keine gibt. */
function bezugsMap(
  stand: NonNullable<ReturnType<typeof spielerBeziehungenVon>>,
  playerId: string,
  spielerById: ReadonlyMap<string, Player>,
): Record<string, number> | null {
  const aus: Record<string, number> = {};
  for (const b of beziehungenVon(stand, playerId)) {
    if (Math.abs(b.wert) < 30) continue;
    const name = spielerById.get(b.zu)?.name;
    if (name) aus[name] = b.wert;
  }
  return Object.keys(aus).length > 0 ? aus : null;
}

/**
 * Der komplette Kader eines Teams im Motor-Format, absteigend nach TDM-Eignung sortiert (der
 * Motor waehlt daraus je Disziplin selbst die richtige Untermenge — siehe dessen eigene
 * "Ersatzaufstellung"-Logik — eine Sortierung hier ist nur eine sinnvolle Ausgangsordnung,
 * keine Vorauswahl).
 *
 * gameState.rosters verknuepft playerId<->teamId (Spieler kennen ihr Team nicht selbst, siehe
 * RosterEntry in lib/data/olyDataTypes.ts) — derselbe Zugriffsweg wie in den bestehenden
 * getTeamRosterPlayers()-Stellen unter lib/ai/.
 *
 * `attributeSheetOverrides` ist optional: die kompakte Initial-Payload streift
 * `attributeSheetStats` bei jedem Spieler außer dem eigenen Team (siehe
 * lib/persistence/foundation-initial-compact-state.ts) — ohne nachgeladene Bögen faellt hier bei
 * fremden Teams fast der ganze Kader raus. Der Host laedt sie ueber
 * /api/singleplayer-state/team-roster-sheets nach und reicht sie hier durch, statt dass dieser
 * Adapter selbst etwas ueber Fetch/API weiss.
 */
export function buildArenaTeam(
  gameState: GameState,
  teamId: string,
  attributeSheetOverrides?: ReadonlyMap<string, Player["attributeSheetStats"]>,
  /**
   * VERLETZUNG IM MOTOR (Chris, 18.11., docs/design/verletzung-regel-18-11.md Luecke D/B), aus
   * `ermittleArenaVerletzungsstand` (fatigue-injury-service.ts) fuer den Spieltag des Laufs:
   *   - `gesperrt` (Sperre aus einem Vorspieltag): fehlt im Kader, tritt also gar nicht an — auch
   *     nicht ueber die Ersatzaufstellung des Motors.
   *   - `heuteVerletzt` (Wurf dieses Spieltags trifft): tritt mit INJURY_PERFORMANCE_MULTIPLIER seiner
   *     Eignung (`d`) und Attribute (`a`) an — dieselbe Skalierung, mit der Form/Moral schon in den
   *     Motor gehen (`scaleArenaPlayerByMultiplier`).
   * Die REIHENFOLGE des Kaders bleibt die ohne Verletzung (Sortierung vor der Skalierung): der Motor
   * leitet aus ihr Ersatzaufstellung, Reihum-Slots und Staffel-Beine ab, und die Mitspieler sollen
   * dadurch nicht umsortiert werden. Ohne Stand (oder mit leeren Mengen) exakt der alte Kader.
   */
  verletzungsstand?: ArenaVerletzungsstand | null,
): ArenaSpieler[] {
  const spielerIds = new Set(
    gameState.rosters.filter((entry) => entry.teamId === teamId).map((entry) => entry.playerId),
  );
  if (spielerIds.size === 0) return [];
  const spielerById = new Map(gameState.players.map((player) => [player.id, player]));
  const kader: ArenaSpieler[] = [];
  // Form + Moral (Prototyp 17.11., Standard AUS): ohne OLY_FORM_MORAL=1 bleibt die Map leer und
  // jeder Spieler exakt wie vorher (gleiche Referenz, kein Rechenschritt).
  const formMoral = isFormMoralEnabled() ? buildFormMoralMultipliers(gameState, teamId) : null;
  const gesperrt = verletzungsstand?.gesperrt;
  // BEZIEHUNGEN (B4): nur hinter dem Stempel; Namen je ID einmal nachschlagen (nur eindeutige Namen, der Motor kennt Spieler nur nach Namen).
  const beziehungsStand = beziehungenStandFuerArena(gameState);
  const namenZaehler = new Map<string, number>();
  if (beziehungsStand) for (const player of gameState.players) namenZaehler.set(player.name, (namenZaehler.get(player.name) ?? 0) + 1);
  const eindeutigerName = (id: string): string | null => {
    const name = spielerById.get(id)?.name;
    return name && namenZaehler.get(name) === 1 ? name : null;
  };
  const beziehungen = spielerBeziehungenRegelAktivFuer(gameState) ? spielerBeziehungenVon(gameState) : null;
  const mitCharakter = charakterAnweisungenFuer(gameState) === "neu";
  const mitNeun = charakterNeunAktivFuer(gameState);
  // DIRTY SPORT (lib/resolve/dirty-sport.ts): Streitlust, Skrupel, Beistand und Frust lesen zusaetzlich Nervenstaerke, Fairness, Loyalitaet, Ehrgeiz, Fuehrung und Rampenlicht; ohne die Regel bleibt der Umschlag wie bisher.
  const mitDirtySport = dirtySportAktivFuer(gameState);
  // Zurufe (30.12.): der Hoer-Wurf und das Naturell lesen mehr als die drei Charakterwerte
  const mitEingriffe = eingriffeRegelFuer(gameState) === "neu";
  // FRUST (arena-engine/20-09): schlechte Moral platzt eher, der Kapitaen geht dazwischen.
  const mitFrust = frustAktivFuer(gameState);
  const moralVon = mitFrust ? new Map((gameState.playerMoraleState ?? []).map((m) => [m.playerId, m.morale])) : null;
  const kapitaenId = mitFrust ? (gespeicherterKapitaen(gameState, teamId)?.playerId ?? kapitaensBindeFuer(gameState, teamId)?.kapitaen.id ?? null) : null;
  for (const playerId of spielerIds) {
    if (gesperrt && gesperrt.size > 0 && gesperrt.has(`${teamId}::${playerId}`)) continue;
    const basisSpieler = spielerById.get(playerId);
    if (!basisSpieler) continue;
    const override = attributeSheetOverrides?.get(playerId);
    const player = override ? { ...basisSpieler, attributeSheetStats: override } : basisSpieler;
    if (!hatVollstaendigeAttribute(player)) continue;
    const arenaSpieler = zuArenaSpieler(player);
    const beziehungenTdm = beziehungsStand ? beziehungenFuerMotor(beziehungsStand, playerId, eindeutigerName) : undefined;
    if (beziehungenTdm) arenaSpieler.beziehungen = beziehungenTdm;
    if (beziehungen) {
      const bz = bezugsMap(beziehungen, playerId, spielerById);
      if (bz) arenaSpieler.bz = bz;
    }
    if (mitCharakter || mitDirtySport || mitEingriffe) {
      const w = berechnePersoenlichkeitsWerte(player);
      arenaSpieler.cw = mitDirtySport || mitEingriffe || mitNeun ? { TEA: w.TEA, PRO: w.PRO, AGG: w.AGG, NER: w.NER, FAI: w.FAI, LOY: w.LOY, EHR: w.EHR, FUE: w.FUE, RAM: w.RAM } : { TEA: w.TEA, PRO: w.PRO, AGG: w.AGG };
    }
    if (moralVon) {
      const moral = moralVon.get(playerId);
      if (typeof moral === "number") arenaSpieler.mo = Math.round(moral);
      if (playerId === kapitaenId) arenaSpieler.kap = true;
    }
    const signal = formMoral?.get(playerId);
    kader.push(signal ? scaleArenaPlayerByMultiplier(arenaSpieler, signal.multiplier) : arenaSpieler);
  }
  kader.sort((a, b) => (b.d.tdm ?? 0) - (a.d.tdm ?? 0));
  // VERLETZUNG ALS MOMENT (Regel `verletzungsMoment`): der Spieler tritt mit voller Staerke an und traegt nur den Plan; der Motor zieht ab dem Moment ab.
  const momente = verletzungsstand?.momente;
  const mitPlan =
    momente && momente.size > 0
      ? kader.map((spieler) => {
          const plan = momente.get(`${teamId}::${spieler.id}`);
          return plan ? { ...spieler, vm: plan } : spieler;
        })
      : kader;
  const heuteVerletzt = verletzungsstand?.heuteVerletzt;
  if (!heuteVerletzt || heuteVerletzt.size === 0) return mitPlan;
  return mitPlan.map((spieler) =>
    heuteVerletzt.has(`${teamId}::${spieler.id}`)
      ? { ...scaleArenaPlayerByMultiplier(spieler, INJURY_PERFORMANCE_MULTIPLIER), verletzt: { faktor: INJURY_PERFORMANCE_MULTIPLIER } }
      : spieler,
  );
}

/** Bequemer Default fuer den Team-Picker: das Team des aktiven Managers, falls es eines gibt. */
export function findeStandardHeimTeam(gameState: GameState, activeManagerTeamId: string | null | undefined): Team | null {
  if (!activeManagerTeamId) return null;
  return gameState.teams.find((team) => team.teamId === activeManagerTeamId) ?? null;
}
