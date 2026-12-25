/**
 * ANSICHT DES SCOUT-PLANS (Chris, 22.12.; Mockup `public/mockups/scouting-neu-22-12.html`): alles, was die Seite eines Teams zeigt, fertig
 * gerechnet und schon als Spanne. Der Browser bekommt nie einen wahren Wert eines fremden Spielers.
 *
 * Trefferzahl und Vorschau kommen aus derselben Stelle wie der Spieltagslauf (`scout-profil.ts`), das Wissen aus `scout-kraft.ts`, die
 * Spannen aus `scout-sicht.ts`. Nur Server (braucht die Attributbögen).
 */
import { bereichGrenzenRelativ, bereichSkalaFuer, bereichSpanneRelativ } from "@/lib/foundation/bereich-relativ";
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
  gemerktesPotenzial,
  scoutProfilFeld,
  SCOUT_PROFIL_ACHSEN,
  type ScoutProfilFeld,
} from "@/lib/scouting/scout-profil";
import { scoutListenSichtFuer, scoutWissenProzentFuer } from "@/lib/scouting/scout-sicht";
import { scoutIrrtum } from "@/lib/scouting/scout-irrtum";
import { scoutBegruendungKontext, type ScoutBegruendung } from "@/lib/scouting/scout-begruendung";
import type { ScoutMeinung } from "@/lib/scouting/scout-meinung";
import { POTENZIAL_GRENZEN_7 } from "@/lib/scouting/potenzial-farbe";
import { scoutBerichtBudgetFuer } from "@/lib/scouting/scout-bericht-budget";
import { scoutKasseFreiFuer } from "@/lib/scouting/scout-kauf-grenze";
import { scoutNote, type ScoutNote, type ScoutNoteRahmen } from "@/lib/scouting/scout-plan-note";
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

export type ScoutPlanAnsicht = {
  /** Was KI-Teams laut Kabine suchen (`scoutGeruechte` aus ihren echten Suchprofilen), neuestes zuerst; vor dem ersten Spieltag leer. */
  geruechte: Array<{ id: string; teamId: string; team: string; was: string }>;
  /** Alle Spieler außerhalb des eigenen Kaders. */
  pool: number;
  punkte: number;
  vorDraft: { moeglich: boolean; gelaufen: boolean; punkte: number };
  bekannt: number;
  klassen: string[];
  disziplinen: Array<{ id: string; name: string; kategorie: string }>;
  marktwertMax: number;
  gehaltMax: number;
  profile: ScoutPlanProfilZahlen[];
  mappe: ScoutPlanSpieler[] | null;
  bericht: ScoutPlanBericht | null;
};

export type ScoutPlanAnfrage = {
  /** Die Profile, wie sie gerade auf der Seite stehen (auch noch nicht gespeicherte). */
  profile: Array<{ profil: ScoutProfilSuche; anteil: number; breite: number }>;
  mappe?: boolean;
  bericht?: string | null;
};

const VORSCHAU = 12;
const ATTRIBUTE = playerGeneratorAttributeKeys;

const quantil = (werte: number[], q: number) => {
  const s = [...werte].sort((a, b) => a - b);
  return s.length === 0 ? 0 : s[Math.min(s.length - 1, Math.floor(q * s.length))]!;
};

type Rahmen = {
  grenzen: Record<string, number[] | null>;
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
  return scoutListenSichtFuer(gameState, teamId, player, { staerke: staerkeSkalaFuer(gameState)?.jeSpieler.get(player.id) ?? null, potenzial: gemerktesPotenzial(gameState, player) });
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
    jeTeam.set(teamId, (grenzen = bereichGrenzenRelativ(bereichSkalaFuer(gameState), baueGrenzen(gameState.players.filter((p) => !eigene.has(p.id)).map(feld.eindruck)))));
  }
  return grenzen;
}

/** Farb- und Urteilsschwellen aus dem ersten Eindruck aller fremden Spieler (absolute Skala, für jede Welt gleich streng). */
function baueRahmen(gameState: GameState, teamId: string, feld: ScoutProfilFeld, fremde: readonly Player[]): Rahmen {
  const alle = fremde.map(feld.eindruck);
  const zahlen = (f: (e: (typeof alle)[number]) => number | null | undefined) => alle.map(f).filter((x): x is number => typeof x === "number" && Number.isFinite(x));
  const staerke = zahlen((e) => e.staerke);
  const beste = alle.map((e) => Math.max(0, ...Object.values(e.disziplinen)));
  // POW bis SOC stehen relativ da (wie im Spielerprofil), ihre Grenzen ziehen rangtreu mit.
  const bereichSkala = bereichSkalaFuer(gameState);
  const grenzen = bereichGrenzenRelativ(bereichSkala, baueGrenzen(alle));
  const geld = gehaltsgeldFuer(gameState, teamId);
  const strategie = getTeamStrategyProfile(gameState, teamId);
  // Im Aufbau zählt nicht das ganze freie Budget: ein Spieler soll höchstens das Zweieinhalbfache des Schnitts je Pflichtplatz kosten.
  const gehaltDeckel = !geld.gedeckelt ? Number.POSITIVE_INFINITY : geld.kader >= geld.pflicht ? geld.frei : (geld.frei / Math.max(1, geld.pflicht)) * 2.5;
  const sortiert = (werte: number[]) => werte.sort((a, b) => a - b);
  // Bedarf: je Disziplin der vierte Beste im eigenen Kader (den kennt das Team genau).
  const eigeneIds = new Set((gameState.rosters ?? []).filter((r) => r.teamId === teamId).map((r) => r.playerId));
  const kader = gameState.players.filter((p) => eigeneIds.has(p.id));
  const vierte = Object.fromEntries(
    gameState.disciplines.flatMap((d) => {
      const werte = kader.map((p) => p.currentDisciplineValues?.[d.id] ?? p.disciplineRatings?.[d.id]).filter((x): x is number => typeof x === "number");
      return werte.length >= 4 ? [[d.id, werte.sort((a, b) => b - a)[3]!] as const] : [];
    }),
  );
  return {
    grenzen,
    note: {
      feld: { staerke: sortiert(zahlen((e) => e.staerke)), potenzial: sortiert(zahlen((e) => e.potenzial)), gehalt: sortiert(zahlen((e) => e.gehalt)), marktwert: sortiert(zahlen((e) => e.mw)) },
      eigene: vierte,
      gehaltDeckel,
      restGehalt: scoutBerichtBudgetFuer(gameState, teamId)?.rest ?? null,
      kasseFrei: scoutKasseFreiFuer(gameState, teamId),
      spezialist: quantil(beste, 0.92),
    },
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
  const bereichSkala = bereichSkalaFuer(gameState);
  const weltstars = scoutWeltstars(gameState);
  const favoriten = leseFavoritenIds(gameState, { teamId });
  const disziplinNamen = new Map(gameState.disciplines.map((d) => [d.id, d] as const));
  const stand = scoutAuftragStand(gameState, teamId);
  const vorDraft = scoutVorDraftMoeglich(gameState, teamId);
  const vorDraftGelaufen = scoutVorDraftGelaufen(gameState, teamId);

  const gesucht = anfrage.profile.map((p) => p.profil);
  const inProfil = (player: Player) => gesucht.flatMap((profil, i) => (passtInsProfil(feld, profil, player) && kommtZuUns(feld, profil, player) ? [i] : []));

  const scout = scoutBegruendungKontext(gameState, teamId, { vierte: rahmen.note.eigene, wert: (spanne) => wert(spanne, rahmen.grenzen.disziplin) });

  const zeile = (player: Player, profile?: number[]): ScoutPlanSpieler => {
    const wissen = scoutWissenProzentFuer(gameState, teamId, player.id);
    const sicht = mappenSicht(gameState, teamId, player);
    let beste: { id: string; spanne: Spanne } | null = null;
    for (const [id, spanne] of Object.entries(sicht.disziplinen)) if (!beste || mitte(spanne) > mitte(beste.spanne)) beste = { id, spanne };
    const e = feld.eindruck(player);
    const stufe = scoutStufeAusWissen(wissen);
    const achse = (a: "pow" | "spe" | "men" | "soc") => wert(sicht.attributAchsen[a] ? bereichSpanneRelativ(bereichSkala, sicht.attributAchsen[a]!) : undefined, rahmen.grenzen[a]);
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
        pow: achse("pow"),
        spe: achse("spe"),
        men: achse("men"),
        soc: achse("soc"),
      },
      marktwert: marktwertAnzeigeFuerTeam(gameState, teamId, player) ?? marktwertAnzeigeVon(player.marketValue ?? 0),
      gehalt: scoutGehaltAnzeige(gameState, player, stufe, teamId),
      beste: beste ? { name: disziplinNamen.get(beste.id)?.name ?? beste.id, wert: wert(beste.spanne, rahmen.grenzen.disziplin) } : null,
      fit: e.fit,
      soeldner: e.soeldner,
    };
    const note = scoutNote(rahmen.note, {
      ...roh,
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

  return { feld, fremde, spielerNach, vorDraft, vorDraftGelaufen, zeile, akte };
}

/** Obergrenze je Anfrage: eine Seite Mappe plus Reserve. */
export const SCOUT_AKTEN_MAX = 40;

/** Nur die Akten (24.12.: die Seite holt sie für die sichtbaren Zeilen im Voraus, ohne die Mappe neu zu rechnen). Alles schon als Spanne. */
export function baueScoutPlanAkten(gameState: GameState, teamId: string, ids: readonly string[], anfrage: Pick<ScoutPlanAnfrage, "profile">): ScoutPlanBericht[] {
  const { akte } = scoutPlanBauer(gameState, teamId, anfrage);
  return [...new Set(ids)].slice(0, SCOUT_AKTEN_MAX).flatMap((id) => akte(id) ?? []);
}

export function baueScoutPlanAnsicht(gameState: GameState, teamId: string, anfrage: ScoutPlanAnfrage): ScoutPlanAnsicht {
  const { feld, fremde, spielerNach, vorDraft, vorDraftGelaufen, zeile, akte } = scoutPlanBauer(gameState, teamId, anfrage);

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
  return {
    geruechte,
    pool: fremde.length,
    punkte,
    vorDraft: { moeglich: vorDraft, gelaufen: vorDraftGelaufen, punkte: SCOUT_KRAFT_VOR_DRAFT },
    bekannt: bekannt.size,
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
