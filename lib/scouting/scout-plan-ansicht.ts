/**
 * ANSICHT DES SCOUT-PLANS (Chris, 22.12.; Mockup `public/mockups/scouting-neu-22-12.html`): alles, was die Seite eines Teams zeigt, fertig
 * gerechnet und schon als Spanne. Der Browser bekommt nie einen wahren Wert eines fremden Spielers.
 *
 * Trefferzahl und Vorschau kommen aus derselben Stelle wie der Spieltagslauf (`scout-profil.ts`), das Wissen aus `scout-kraft.ts`, die
 * Spannen aus `scout-sicht.ts`. Nur Server (braucht die Attributbögen).
 */
import { bereichLigaGrenzen } from "@/lib/foundation/bereich-relativ";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import type { GameState, Player, ScoutProfilSuche } from "@/lib/data/olyDataTypes";
import { gehaltsgeldFuer } from "@/lib/finance/gehaltsgeld";
import { staerkeSkalaFuer } from "@/lib/foundation/spielerprofil-potenzial-modell";
import { ATTRIBUT_GRENZEN_7, kaestchenKlasse, stufe7GrenzenAusFeld, stufeFuer } from "@/lib/foundation/stufen-farbe";
import { getTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";
import { marktwertAnzeigeFuerTeam } from "@/lib/marktwert/marktwert-sicht";
import { marktwertAnzeigeVon } from "@/lib/marktwert/marktwert-anzeige";
import { playerGeneratorAttributeKeys } from "@/lib/player-generator/official-discipline-weights";
import { scoutAuftragStand, scoutVorDraftGelaufen, scoutVorDraftMoeglich } from "@/lib/scouting/scout-auftraege";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import { scoutGeruchtBereichWort } from "@/lib/scouting/scout-geruechte-text";
import { klassenAchse } from "@/lib/market/transfermarkt-weitere-filter";
import { scoutKraftBekannte, scoutKraftJeSpieltag, scoutKraftNeuPunkte, scoutWeltstars } from "@/lib/scouting/scout-kraft";
import { SCOUT_KRAFT_ANTEIL, SCOUT_KRAFT_REGLER, SCOUT_KRAFT_VOR_DRAFT } from "@/lib/scouting/scout-kraft-zahlen";
import {
  kommtZuUns,
  passtInsProfil,
  profilReihenfolge,
  scoutGehaltAnzeige,
  scoutProfilFeld,
  SCOUT_PROFIL_ACHSEN,
  type ScoutProfilFeld,
} from "@/lib/scouting/scout-profil";
import { scoutPotenzialWert } from "@/lib/scouting/scout-potenzial-wert";
import { scoutListenSichtFuer, scoutWissenProzentFuer } from "@/lib/scouting/scout-sicht";
import { scoutIrrtum } from "@/lib/scouting/scout-irrtum";
import { scoutBegruendungKontext, type ScoutBegruendung } from "@/lib/scouting/scout-begruendung";
import type { ScoutMeinung } from "@/lib/scouting/scout-meinung";
import { POTENZIAL_GRENZEN_7 } from "@/lib/scouting/potenzial-farbe";
import { scoutBerichtBudgetFuer } from "@/lib/scouting/scout-bericht-budget";
import { baueScoutKaderKontext } from "@/lib/scouting/scout-kaderwirkung";
import { scoutKasseFreiFuer } from "@/lib/scouting/scout-kauf-grenze";
import { scoutBezahlbar, scoutNote, type ScoutNote, type ScoutNoteRahmen } from "@/lib/scouting/scout-plan-note";
import { buildSeasonDisciplinePlayerCountMap } from "@/lib/season/season-discipline-schedule";
import { vereinJeSpieler } from "@/lib/scouting/scout-verein";
import { gelisteteMarktSpieler } from "@/lib/market/transferliste-markt";
import { forderungAnzeige } from "@/app/foundation/transfermarkt-modern/tm-team";
import { vereinslosAbloeseFrei } from "@/lib/market/vereinslos-kaufpreis";
import { budgetJeSpieler, type BudgetJeSpieler } from "@/lib/market/budget-je-spieler";
import { kaufRahmen } from "@/lib/finance/vorstand-budgetfreigabe";
import { scoutStufeAusWissen, type Spanne } from "@/lib/scouting/scout-spanne";
import { getScoutingOfficeLevel } from "@/lib/scouting/scouting-reveal-state";
import { leseFavoritenIds } from "@/lib/merkliste/spieler-favoriten";
import { mitSpannenSaat } from "@/lib/resolve/spannen-saat";

/** Ein Wert für die Anzeige: Spanne oder genaue Zahl und die Klassen des Wertkästchens (Farbe nach der Mitte). */
export type ScoutPlanWert = { von: number; bis: number; exakt: boolean; klasse: string } | null;

export type ScoutPlanUrteil = { wort: string; ton: "gut" | "talent" | "neutral" | "warn" | "nein"; satz: string };

export type ScoutPlanSpieler = {
  id: string;
  name: string;
  portraitUrl: string | null;
  portraitPath: string | null;
  klasse: string;
  rasse: string;
  alter: number | null;
  /** Wie viel Prozent das Team weiß (0 bis 100). */
  wissen: number;
  weltstar: boolean;
  favorit: boolean;
  staerke: ScoutPlanWert;
  potenzial: ScoutPlanWert;
  achsen: { pow: ScoutPlanWert; spe: ScoutPlanWert; men: ScoutPlanWert; soc: ScoutPlanWert };
  marktwert: { von: number; bis: number; exakt: boolean };
  gehalt: { von: number; bis: number; exakt: boolean };
  /** Name des Klubs; `null` = vereinslos. */
  verein: string | null;
  /** Id desselben Klubs, für das Logo. */
  vereinId: string | null;
  geschlecht: string | null;
  /** Wie „Zu zahlen“ im Markt (gelistet oder ablösefrei), schon vernebelt; `null`: nichts Eigenes bekannt. */
  zuZahlen: { text: string; klein: string | null; hover: string; frei: boolean; sortWert: number } | null;
  /** Passen Gehalt und Ablöse heute ins Geld? Getrennt von der Note. */
  bezahlbar: boolean;
  beste: { name: string; wert: ScoutPlanWert } | null;
  fit: number | null;
  soeldner: boolean;
  urteil: ScoutPlanUrteil;
  /** Scout-Note 1+ bis 6 aus dem, was die Seite zeigt; `null` = zu wenig gesehen. */
  note: ScoutNote | null;
  /** Rat, drei Absätze und Kurzfassung des Scouts (`scout-meinung.ts`). */
  meinung: ScoutMeinung;
  /** Welche der eigenen Profile den Spieler suchen (Nummer ab 0). */
  profile: number[];
  /** Ordnung der Mappe: die Punkte hinter der Note (ohne Note ans Ende). */
  rang: number;
};

export type ScoutPlanBericht = {
  spieler: ScoutPlanSpieler;
  attribute: Array<{ key: string; wert: ScoutPlanWert }>;
  disziplinen: Array<{ id: string; name: string; kategorie: string; wert: ScoutPlanWert }>;
  begruendung: ScoutBegruendung;
};

export type ScoutPlanProfilZahlen = {
  /** Passen nach erstem Eindruck ins Profil. */
  passen: number;
  /** Davon kämen zum Team (Fit oder Söldner): die sieht sich der Scout an. */
  kommen: number;
  /** Die ersten auf der Liste des Scouts. */
  vorschau: ScoutPlanSpieler[];
  /** Etwa so viele Spieler je Lauf neu grob, auf halb und ganz. */
  jeLauf: { grob: number; halb: number; ganz: number };
};

/** Das Geld des Teams an den Reglern: frei und je fehlendem Spieler (`budgetJeSpieler`, dieselbe Rechnung wie im Draft). */
export type ScoutPlanGeld = {
  abloese: { frei: number; jeSpieler: BudgetJeSpieler | null; gedeckelt: boolean };
  /** `null`: der Vorstand setzt keinen Gehaltsrahmen. */
  gehalt: { frei: number; jeSpieler: BudgetJeSpieler | null } | null;
};

export type ScoutPlanAnsicht = {
  /** Was KI-Teams laut Kabine suchen (`scoutGeruechte` aus ihren echten Suchprofilen), neuestes zuerst; vor dem ersten Spieltag leer. */
  geruechte: Array<{ id: string; teamId: string; team: string; was: string }>;
  /** Alle Spieler außerhalb des eigenen Kaders. */
  pool: number;
  punkte: number;
  vorDraft: { moeglich: boolean; gelaufen: boolean; punkte: number };
  /** Spieler in der „Ganzen Mappe“: die aus den eigenen Suchprofilen, ohne Weltstars. */
  bekannt: number;
  geld: ScoutPlanGeld;
  /** Was das Team in den vier Bereichen fordert (1 bis 20, mit GM). */
  forderung: { werte: Record<"pow" | "spe" | "men" | "soc", number>; feld: Record<"pow" | "spe" | "men" | "soc", number[]> } | null;
  klassen: string[];
  rassen: string[];
  /** Gibt es überhaupt Spieler mit Verein außerhalb des eigenen Kaders? Vor dem Draft nicht. */
  vertragWaehlbar: boolean;
  disziplinen: Array<{ id: string; name: string; kategorie: string }>;
  marktwertMax: number;
  gehaltMax: number;
  profile: ScoutPlanProfilZahlen[];
  mappe: ScoutPlanSpieler[] | null;
  bericht: ScoutPlanBericht | null;
};

export type ScoutPlanAnfrage = {
  /** Die Profile, wie sie gerade auf der Seite stehen (auch noch nicht gespeicherte). */
  profile: Array<{ id?: string; profil: ScoutProfilSuche; anteil: number; breite: number }>;
  mappe?: boolean;
  bericht?: string | null;
};

const VORSCHAU = 12;
/** Unter so vielen Spielern ist der Kader im Aufbau: dann gibt es noch keine Lücken, nur gute Spieler. */
const KADER_IM_AUFBAU = 8;
const IM_AUFBAU_QUANTIL = 0.6;
const ATTRIBUTE = playerGeneratorAttributeKeys;

const quantil = (werte: number[], q: number) => {
  const s = [...werte].sort((a, b) => a - b);
  return s.length === 0 ? 0 : s[Math.min(s.length - 1, Math.floor(q * s.length))]!;
};

type Rahmen = {
  grenzen: Record<string, number[] | null>;
  /** Vierter eigener Wert je Disziplin (Begründung). */
  vierte: Readonly<Record<string, number>>;
  bevorzugt: ReadonlySet<string>;
  gemieden: ReadonlySet<string>;
  note: ScoutNoteRahmen;
};

/** Die Farbgrenzen (sieben Stufen) aus dem ersten Eindruck aller Fremden (Potenzial fest: `potenzial-farbe.ts`): dieselben für Mappe und Draft-Steckbrief. */
function baueGrenzen(alle: ReadonlyArray<ReturnType<ScoutProfilFeld["eindruck"]>>): Record<string, number[] | null> {
  const zahlen = (f: (e: (typeof alle)[number]) => number | null | undefined) => alle.map(f).filter((x): x is number => typeof x === "number" && Number.isFinite(x));
  const disziplinWerte = alle.flatMap((e) => Object.values(e.disziplinen));
  return {
    staerke: stufe7GrenzenAusFeld(zahlen((e) => e.staerke)),
    potenzial: [...POTENZIAL_GRENZEN_7],
    disziplin: stufe7GrenzenAusFeld(disziplinWerte),
    ...Object.fromEntries(SCOUT_PROFIL_ACHSEN.map((a) => [a, stufe7GrenzenAusFeld(zahlen((e) => e.achsen[a]))])),
  };
}

/** Die eine Sicht auf Stärke, Potenzial und Eignungen für Mappe und Steckbrief (Stärke auf der Skala der Welt). */
function mappenSicht(gameState: GameState, teamId: string, player: Player) {
  return scoutListenSichtFuer(gameState, teamId, player, { staerke: staerkeSkalaFuer(gameState)?.jeSpieler.get(player.id) ?? null, potenzial: scoutPotenzialWert(gameState, player) });
}

const EINORDNUNG_GRENZEN = new WeakMap<GameState, Map<string, Record<string, number[] | null>>>();

/**
 * Stärke und Potenzial eines Spielers, wie die Scout-Mappe sie zeigt (dieselbe Zahl, dieselbe Skala), samt Farbgrenzen.
 * Für den Steckbrief am Draft-Tisch.
 */
export function scoutPlanEinordnungFuer(gameState: GameState, teamId: string, player: Player) {
  const grenzen = grenzenFuer(gameState, teamId);
  const sicht = mappenSicht(gameState, teamId, player);
  const gerundet = (s: Spanne | null | undefined) => (s ? { von: Math.round(s.von), bis: Math.round(s.bis), exakt: s.exakt } : null);
  return { staerke: gerundet(sicht.staerke), potenzial: gerundet(sicht.potenzial), grenzen: { staerke: grenzen.staerke ?? null, potenzial: grenzen.potenzial ?? null, disziplin: grenzen.disziplin ?? null } };
}

/** Alter, Stärke und Potenzial wie in der Scout-Mappe, mit fertiger Farbe. Für die Wunschliste im Draft. */
export function scoutPlanKurzFuer(gameState: GameState, teamId: string, player: Player) {
  const grenzen = grenzenFuer(gameState, teamId);
  const sicht = mappenSicht(gameState, teamId, player);
  return { alter: alterVonSpieler(gameState as never, player.id), staerke: wert(sicht.staerke, grenzen.staerke), potenzial: wert(sicht.potenzial, grenzen.potenzial) };
}

function grenzenFuer(gameState: GameState, teamId: string) {
  let jeTeam = EINORDNUNG_GRENZEN.get(gameState);
  if (!jeTeam) EINORDNUNG_GRENZEN.set(gameState, (jeTeam = new Map()));
  let grenzen = jeTeam.get(teamId);
  if (!grenzen) {
    const eigene = new Set((gameState.rosters ?? []).filter((r) => r.teamId === teamId).map((r) => r.playerId));
    const feld = scoutProfilFeld(gameState, teamId);
    jeTeam.set(teamId, (grenzen = baueGrenzen(gameState.players.filter((p) => !eigene.has(p.id)).map(feld.eindruck))));
  }
  return grenzen;
}

/** Farb- und Urteilsschwellen aus dem ersten Eindruck aller fremden Spieler (absolute Skala, für jede Welt gleich streng). */
function baueRahmen(gameState: GameState, teamId: string, feld: ScoutProfilFeld, fremde: readonly Player[]): Rahmen {
  const alle = fremde.map(feld.eindruck);
  const zahlen = (f: (e: (typeof alle)[number]) => number | null | undefined) => alle.map(f).filter((x): x is number => typeof x === "number" && Number.isFinite(x));
  const staerke = zahlen((e) => e.staerke);
  const beste = alle.map((e) => Math.max(0, ...Object.values(e.disziplinen)));
  // POW bis SOC: Farbe im Vergleich mit der eigenen Liga (Chris, 25.12.).
  const grenzen = { ...baueGrenzen(alle), ...bereichLigaGrenzen(gameState, teamId) };
  const geld = gehaltsgeldFuer(gameState, teamId);
  const strategie = getTeamStrategyProfile(gameState, teamId);
  // Im Aufbau zählt nicht das ganze freie Budget: ein Spieler soll höchstens das Zweieinhalbfache des Schnitts je Pflichtplatz kosten.
  const gehaltDeckel = !geld.gedeckelt ? Number.POSITIVE_INFINITY : geld.kader >= geld.pflicht ? geld.frei : (geld.frei / Math.max(1, geld.pflicht)) * 2.5;
  const sortiert = (werte: number[]) => werte.sort((a, b) => a - b);
  // Die eigenen Werte je Disziplin (die kennt das Team genau): vierter Beste für die Begründung, Startplatz und Nummer 1 für die Note.
  const eigeneIds = new Set((gameState.rosters ?? []).filter((r) => r.teamId === teamId).map((r) => r.playerId));
  const kader = gameState.players.filter((p) => eigeneIds.has(p.id));
  const plaetze = buildSeasonDisciplinePlayerCountMap(gameState);
  const vierte: Record<string, number> = {};
  const startplatz: Record<string, number> = {};
  const spitze: Record<string, number> = {};
  const ligaMitte: Record<string, number> = {};
  // Solange der Kader im Aufbau ist (Draft), ist die Messlatte ein ordentlicher Spieler der Welt, danach die eigene Liga.
  const imAufbau = kader.length < KADER_IM_AUFBAU;
  const liga = imAufbau ? null : baueScoutKaderKontext(gameState, teamId).vorbereitung;
  const ligaTeams = liga ? Object.keys(liga.staerken).filter((id) => id !== teamId) : [];
  for (const d of gameState.disciplines) {
    const werte = kader
      .map((p) => p.currentDisciplineValues?.[d.id] ?? p.disciplineRatings?.[d.id])
      .filter((x): x is number => typeof x === "number")
      .sort((a, b) => b - a);
    const k = plaetze.get(d.id) ?? d.playerCount ?? 0;
    if (werte.length >= 4) vierte[d.id] = werte[3]!;
    const mittel = liga ? quantil(ligaTeams.map((id) => liga.staerken[id]?.[d.id] ?? 0), 0.5) : quantil(zahlen((e) => e.disziplinen[d.id]), IM_AUFBAU_QUANTIL);
    ligaMitte[d.id] = mittel;
    startplatz[d.id] = Math.max(mittel - 4, k > 0 ? (werte[k - 1] ?? 0) : 0);
    spitze[d.id] = Math.max(mittel + 8, werte[0] ?? 0);
  }
  // Der drittbeste eigene Spieler auf der Stärke-Skala, mindestens das Mittel der Liga.
  const skala = staerkeSkalaFuer(gameState)?.jeSpieler;
  const drittbester = (id: string) => (gameState.rosters ?? []).flatMap((r) => (r.teamId === id ? [skala?.get(r.playerId) ?? 0] : [])).sort((a, b) => b - a)[2] ?? 0;
  const leistungstraeger = liga ? Math.max(drittbester(teamId), quantil(ligaTeams.map(drittbester), 0.5)) : Math.max(drittbester(teamId), quantil(staerke, IM_AUFBAU_QUANTIL));
  const budget = scoutBerichtBudgetFuer(gameState, teamId);
  const gehaelter = (gameState.rosters ?? []).reduce((a, r) => a + (r.teamId === teamId ? (r.salary ?? 0) : 0), 0);
  return {
    grenzen,
    note: {
      feld: { staerke: sortiert(zahlen((e) => e.staerke)), potenzial: sortiert(zahlen((e) => e.potenzial)), gehalt: sortiert(zahlen((e) => e.gehalt)), marktwert: sortiert(zahlen((e) => e.mw)) },
      startplatz,
      spitze,
      ligaMitte,
      liga,
      imAufbau,
      leistungstraeger,
      // Im Aufbau ist der Kaderwert noch keiner: dort entscheidet das Gehalt.
      kaderwert: imAufbau ? Number.POSITIVE_INFINITY : kader.reduce((a, p) => a + (p.marketValue ?? 0), 0),
      gehaltRahmen: gehaelter + Math.max(0, budget?.rest ?? 0),
      namen: Object.fromEntries(gameState.disciplines.map((d) => [d.id, d.name])),
      gehaltDeckel,
      restGehalt: budget?.rest ?? null,
      kasseFrei: scoutKasseFreiFuer(gameState, teamId),
      spezialist: quantil(beste, 0.92),
    },
    vierte,
    bevorzugt: new Set(strategie?.preferredClasses ?? []),
    gemieden: new Set(strategie?.avoidedRaces ?? []),
  };
}

const mitte = (s: { von: number; bis: number }) => (s.von + s.bis) / 2;

function wert(spanne: Spanne | null | undefined, grenzen: number[] | null | undefined, skala: "absolut" | "fest" = "absolut"): ScoutPlanWert {
  if (!spanne) return null;
  const erg = grenzen ? stufeFuer({ wert: mitte(spanne), skala, grenzen }) : null;
  return { von: Math.round(spanne.von), bis: Math.round(spanne.bis), exakt: spanne.exakt, klasse: kaestchenKlasse(erg) };
}

// Reihenfolge wie im Entwurf: nach Bereich POW, SPE, MEN, SOC, nicht nach dem Alphabet.
const BEREICHE = ["power", "speed", "mental", "social"] as const;
const ACHSEN = ["pow", "spe", "men", "soc"] as const;
const KLASSEN_FOLGE = ["Berserker", "Warlord", "Tank", "Sprinter", "Rogue", "Charger", "Mage", "Overseer", "Templar", "Bard", "Hero", "Badass", "Tactician"];

/** Innerhalb eines Bereichs bleibt die Reihenfolge des Spiels (stabiles Sortieren). */
const nachBereichDisziplin = (a: { category: string }, b: { category: string }) => BEREICHE.indexOf(a.category as never) - BEREICHE.indexOf(b.category as never);

function nachBereichKlasse(a: string, b: string): number {
  const platz = (k: string) => {
    const achse = klassenAchse(k);
    const folge = KLASSEN_FOLGE.indexOf(k);
    return (achse ? ACHSEN.indexOf(achse) : ACHSEN.length) * 100 + (folge < 0 ? 99 : folge);
  };
  return platz(a) - platz(b) || a.localeCompare(b, "de");
}

/**
 * Etwa so viele Spieler bringt ein Profil je Lauf neu auf grob, halb und ganz: dieselbe Reihenfolge wie `verteileScoutKraft` (neu ansehen, dann
 * die Angesehenen halb, dann ganz; was übrig ist, deckt weitere Passende gleich ganz auf). Schon Bekanntes zählt die Vorschau nicht mit.
 */
function schaetzeLauf(budget: number, neuPunkte: number, kommen: number): { grob: number; halb: number; ganz: number } {
  const { neuZiel, halbZiel } = SCOUT_KRAFT_REGLER;
  const grob = Math.min(kommen, Math.round(neuPunkte / neuZiel));
  const vertiefen = Math.max(0, budget - neuPunkte);
  const halb = Math.min(grob, Math.round(vertiefen / 2 / (halbZiel - neuZiel)));
  const nachHalb = Math.max(0, vertiefen - halb * (halbZiel - neuZiel));
  const ganz = Math.min(halb, Math.round(nachHalb / (100 - halbZiel)));
  const weitere = ganz < kommen && ganz === grob ? Math.min(kommen - grob, Math.floor(Math.max(0, nachHalb - ganz * (100 - halbZiel)) / 100)) : 0;
  return { grob: grob + weitere, halb: halb + weitere, ganz: ganz + weitere };
}

/** Gemeinsamer Unterbau für Ansicht und Akten: Zeile eines Spielers und sein Bericht, für die Profile des Aufrufers. */
function scoutPlanBauer(gameState: GameState, teamId: string, anfrage: Pick<ScoutPlanAnfrage, "profile">) {
  const feld = scoutProfilFeld(gameState, teamId);
  const eigene = new Set((gameState.rosters ?? []).filter((r) => r.teamId === teamId).map((r) => r.playerId));
  const fremde = gameState.players.filter((p) => !eigene.has(p.id));
  const spielerNach = new Map(gameState.players.map((p) => [p.id, p] as const));
  const rahmen = baueRahmen(gameState, teamId, feld, fremde);
  const weltstars = scoutWeltstars(gameState);
  const favoriten = leseFavoritenIds(gameState, { teamId });
  const disziplinNamen = new Map(gameState.disciplines.map((d) => [d.id, d] as const));
  const vereine = vereinJeSpieler(gameState);
  const abloesefreiVereinslos = vereinslosAbloeseFrei(gameState);
  // Dieselben Listenpreise wie im Markt.
  const gelistet = new Map(gelisteteMarktSpieler(gameState, teamId).map((g) => [g.player.id, g.info] as const));
  const stand = scoutAuftragStand(gameState, teamId);
  const vorDraft = scoutVorDraftMoeglich(gameState, teamId);
  const vorDraftGelaufen = scoutVorDraftGelaufen(gameState, teamId);

  const gesucht = anfrage.profile.map((p) => p.profil);
  const inProfil = (player: Player) => gesucht.flatMap((profil, i) => (passtInsProfil(feld, profil, player) && kommtZuUns(feld, profil, player) ? [i] : []));

  const scout = scoutBegruendungKontext(gameState, teamId, { vierte: rahmen.vierte, wert: (spanne) => wert(spanne, rahmen.grenzen.disziplin) });

  const zeile = (player: Player, profile?: number[]): ScoutPlanSpieler => {
    const wissen = scoutWissenProzentFuer(gameState, teamId, player.id);
    const sicht = mappenSicht(gameState, teamId, player);
    let beste: { id: string; spanne: Spanne } | null = null;
    for (const [id, spanne] of Object.entries(sicht.disziplinen)) if (!beste || mitte(spanne) > mitte(beste.spanne)) beste = { id, spanne };
    const e = feld.eindruck(player);
    const stufe = scoutStufeAusWissen(wissen);
    const marktwert = marktwertAnzeigeFuerTeam(gameState, teamId, player) ?? marktwertAnzeigeVon(player.marketValue ?? 0);
    const gehalt = scoutGehaltAnzeige(gameState, player, stufe, teamId);
    const verein = vereine.get(player.id)?.name ?? null;
    const liste = gelistet.get(player.id) ?? null;
    let zuZahlen: ScoutPlanSpieler["zuZahlen"] = null;
    // Was an Ablöse ins Geld passen muss; ohne Listenpreis der (vernebelte) Marktwert.
    let preis: { von: number; bis: number } = marktwert;
    if (liste) {
      const f = forderungAnzeige({ marketValue: player.marketValue ?? null, transferliste: liste, handgeldRichtwert: undefined, kaufpreis: undefined, marktwertSpanne: marktwert });
      const frei = liste.schnaeppchen == null;
      const faktor = player.marketValue ? liste.richtpreis / player.marketValue : 1;
      preis = frei
        ? { von: 0, bis: 0 }
        : liste.wunschpreis != null || marktwert.exakt
          ? { von: liste.richtpreis, bis: liste.richtpreis }
          : { von: marktwert.von * faktor, bis: marktwert.bis * faktor };
      zuZahlen = { text: f.text, klein: frei ? null : liste.wunschpreis != null ? "Wunschpreis" : "Preis offen", hover: f.hover, frei, sortWert: f.sortWert ?? 0 };
    } else if (verein == null && abloesefreiVereinslos) {
      preis = { von: 0, bis: 0 };
      zuZahlen = { text: "ablösefrei", klein: null, hover: "Vereinslos: du zahlst keine Ablöse.", frei: true, sortWert: 0 };
    }
    const roh = {
      id: player.id,
      name: player.name,
      portraitUrl: player.portraitUrl ?? null,
      portraitPath: player.portraitPath ?? null,
      klasse: player.className,
      rasse: player.race,
      alter: alterVonSpieler(gameState as never, player.id),
      wissen: Math.round(wissen),
      weltstar: weltstars.has(player.id),
      favorit: favoriten.has(player.id),
      staerke: wert(sicht.staerke, rahmen.grenzen.staerke),
      potenzial: wert(sicht.potenzial, rahmen.grenzen.potenzial),
      achsen: {
        pow: wert(sicht.achsen.pow, rahmen.grenzen.pow),
        spe: wert(sicht.achsen.spe, rahmen.grenzen.spe),
        men: wert(sicht.achsen.men, rahmen.grenzen.men),
        soc: wert(sicht.achsen.soc, rahmen.grenzen.soc),
      },
      marktwert,
      gehalt,
      verein,
      vereinId: vereine.get(player.id)?.id ?? null,
      geschlecht: player.gender ?? null,
      zuZahlen,
      bezahlbar: scoutBezahlbar(rahmen.note, { gehalt, marktwert: preis, eigener: eigene.has(player.id) }),
      beste: beste ? { name: disziplinNamen.get(beste.id)?.name ?? beste.id, wert: wert(beste.spanne, rahmen.grenzen.disziplin) } : null,
      fit: e.fit,
      soeldner: e.soeldner,
    };
    const note = scoutNote(rahmen.note, {
      ...roh,
      abloese: preis,
      disziplinen: sicht.disziplinen,
      bevorzugt: rahmen.bevorzugt.has(roh.klasse),
      gemieden: rahmen.gemieden.has(roh.rasse),
      beste: beste ? mitte(beste.spanne) : null,
      irrtum: scoutIrrtum(mitSpannenSaat(gameState, teamId), player.id, wissen),
      eigener: eigene.has(player.id),
    });
    const urteil: ScoutPlanUrteil = note ? { wort: note.wort, ton: note.ton, satz: note.satz } : { wort: "Zu wenig gesehen", ton: "neutral", satz: "Ich brauche mehr Zeit für ein Urteil." };
    const meinung = scout.meinung({ ...roh, note }, player, sicht.disziplinen);
    return { ...roh, urteil, note, meinung, profile: profile ?? inProfil(player), rang: note?.punkte ?? -1 };
  };

  /** Akte eines Spielers; `null` für unbekannte Ids und den eigenen Kader. */
  const akte = (id: string): ScoutPlanBericht | null => {
    const gefragt = spielerNach.get(id);
    if (!gefragt || eigene.has(gefragt.id)) return null;
    const sicht = scoutListenSichtFuer(gameState, teamId, gefragt, {});
    const spieler = zeile(gefragt);
    return {
      spieler,
      begruendung: scout.begruendung(spieler, gefragt, sicht.disziplinen, sicht.attribute),
      attribute: ATTRIBUTE.map((key) => ({ key, wert: wert(sicht.attribute[key], [...ATTRIBUT_GRENZEN_7], "fest") })),
      disziplinen: [...gameState.disciplines].sort(nachBereichDisziplin).map((d) => ({ id: d.id, name: d.name, kategorie: d.category, wert: wert(sicht.disziplinen[d.id], rahmen.grenzen.disziplin) })),
    };
  };

  return { feld, fremde, spielerNach, vorDraft, vorDraftGelaufen, zeile, akte, inProfil, weltstars, vereine };
}

/** Obergrenze je Anfrage: eine Seite Mappe plus Reserve. */
export const SCOUT_AKTEN_MAX = 40;

/** Nur die Akten (24.12.: die Seite holt sie für die sichtbaren Zeilen im Voraus, ohne die Mappe neu zu rechnen). Alles schon als Spanne. */
export function baueScoutPlanAkten(gameState: GameState, teamId: string, ids: readonly string[], anfrage: Pick<ScoutPlanAnfrage, "profile">): ScoutPlanBericht[] {
  const { akte } = scoutPlanBauer(gameState, teamId, anfrage);
  return [...new Set(ids)].slice(0, SCOUT_AKTEN_MAX).flatMap((id) => akte(id) ?? []);
}

function forderungFuer(gameState: GameState, teamId: string): ScoutPlanAnsicht["forderung"] {
  const i = gameState.teamIdentities?.find((x) => x.teamId === teamId);
  if (!i) return null;
  const alle = gameState.teamIdentities ?? [];
  return {
    werte: { pow: i.pow, spe: i.spe, men: i.men, soc: i.soc },
    feld: { pow: alle.map((x) => x.pow), spe: alle.map((x) => x.spe), men: alle.map((x) => x.men), soc: alle.map((x) => x.soc) },
  };
}

function scoutPlanGeld(gameState: GameState, teamId: string): ScoutPlanGeld {
  const rahmen = kaufRahmen(gameState, teamId);
  const geld = gehaltsgeldFuer(gameState, teamId);
  const team = gameState.teams.find((t) => t.teamId === teamId);
  const identitaet = gameState.teamIdentities?.find((i) => i.teamId === teamId);
  const kader = (gameState.rosters ?? []).filter((r) => r.teamId === teamId).length;
  const wunsch = identitaet?.playerOpt ?? team?.rosterOptTarget ?? null;
  // Dieselbe Zahl wie die Draft-Kachel „Transfer frei“ (ohne Deckel die Kasse).
  const abloeseFrei = rahmen.gedeckelt ? rahmen.abloeseFrei : Math.max(0, team?.cash ?? 0);
  // Gehalt: im Startdraft „empfohlen“ minus gebunden (wie Draft und Vorstandsgespräch), sonst was die Kaufsperre dem nächsten Kauf lässt.
  const draft = gameState.seasonState?.ligaDraft;
  const imDraft = draft != null && draft.status !== "fertig";
  const gehaltFrei = !geld.gedeckelt ? null : Math.max(0, imDraft ? (scoutBerichtBudgetFuer(gameState, teamId)?.rest ?? geld.frei) : geld.frei);
  return {
    abloese: { frei: abloeseFrei, jeSpieler: budgetJeSpieler({ frei: abloeseFrei, kader, wunsch }), gedeckelt: rahmen.gedeckelt },
    gehalt: gehaltFrei == null ? null : { frei: gehaltFrei, jeSpieler: budgetJeSpieler({ frei: gehaltFrei, kader, wunsch }) },
  };
}

export function baueScoutPlanAnsicht(gameState: GameState, teamId: string, anfrage: ScoutPlanAnfrage): ScoutPlanAnsicht {
  const { feld, fremde, spielerNach, vorDraft, vorDraftGelaufen, zeile, akte, inProfil, weltstars, vereine } = scoutPlanBauer(gameState, teamId, anfrage);

  const punkte = vorDraft && !vorDraftGelaufen ? SCOUT_KRAFT_VOR_DRAFT : scoutKraftJeSpieltag(getScoutingOfficeLevel(gameState, teamId));
  const summe = anfrage.profile.reduce((s, p) => s + Math.max(0, p.anteil), 0);
  const profile = anfrage.profile.map(({ profil, anteil, breite }, i): ScoutPlanProfilZahlen => {
    const passen = fremde.filter((p) => passtInsProfil(feld, profil, p));
    const kommen = passen.filter((p) => kommtZuUns(feld, profil, p));
    const budget = summe > 0 ? (punkte * anteil) / summe : 0;
    const neuPunkte = scoutKraftNeuPunkte(punkte, anteil, summe, anfrage.profile.length, breite);
    return {
      passen: passen.length,
      kommen: kommen.length,
      vorschau: profilReihenfolge(feld, profil, kommen).slice(0, VORSCHAU).map((p) => zeile(p, [i])),
      jeLauf: schaetzeLauf(budget, neuPunkte, kommen.length),
    };
  });

  const bekannt = scoutKraftBekannte(gameState, teamId);
  const mappe = anfrage.mappe
    ? [...bekannt.keys()].flatMap((id) => {
        const player = spielerNach.get(id);
        return player ? [zeile(player)] : [];
      }).sort((a, b) => b.rang - a.rang || (a.id < b.id ? -1 : 1))
    : null;

  const bericht = anfrage.bericht ? akte(anfrage.bericht) : null;

  const eindruecke = fremde.map(feld.eindruck);
  const steuerung = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings);
  const geruechte = (gameState.seasonState.scoutGeruechte ?? [])
    .filter((g) => g.seasonId === gameState.season.id && g.teamId !== teamId && (steuerung[g.teamId]?.controlMode ?? "ai") === "ai")
    .slice(-3)
    .reverse()
    .flatMap((g) => {
      const team = gameState.teams.find((t) => t.teamId === g.teamId);
      return team ? [{ id: g.id, teamId: g.teamId, team: team.name, was: scoutGeruchtBereichWort(gameState, g) }] : [];
    });
  // Ohne eigenes Profil („Scout wählt selbst“) zählt alles, was er mitbrachte.
  const eigeneProfile = anfrage.profile.some((p) => p.id);
  const inGanzerMappe = [...bekannt.keys()].filter((id) => {
    const player = spielerNach.get(id);
    return player != null && !weltstars.has(id) && (!eigeneProfile || inProfil(player).length > 0);
  }).length;
  return {
    geruechte,
    geld: scoutPlanGeld(gameState, teamId),
    forderung: forderungFuer(gameState, teamId),
    rassen: [...new Set(fremde.map((p) => p.race))].sort((a, b) => a.localeCompare(b, "de")),
    vertragWaehlbar: fremde.some((p) => vereine.has(p.id)),
    pool: fremde.length,
    punkte,
    vorDraft: { moeglich: vorDraft, gelaufen: vorDraftGelaufen, punkte: SCOUT_KRAFT_VOR_DRAFT },
    bekannt: inGanzerMappe,
    klassen: [...new Set(fremde.map((p) => p.className))].sort(nachBereichKlasse),
    disziplinen: [...gameState.disciplines].sort(nachBereichDisziplin).map((d) => ({ id: d.id, name: d.name, kategorie: d.category })),
    marktwertMax: Math.ceil(quantil(eindruecke.map((e) => e.mw), 0.99)),
    gehaltMax: Math.ceil(quantil(eindruecke.map((e) => e.gehalt), 0.99)),
    profile,
    mappe,
    bericht,
  };
}

/** Anteil-Wahl (wenig/normal/viel) als Zahl, für Aufrufer ohne gespeicherten Wert. */
export const SCOUT_PLAN_STANDARD = { anteil: SCOUT_KRAFT_ANTEIL.normal, breite: SCOUT_KRAFT_REGLER.standard } as const;
