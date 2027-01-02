/**
 * SUCHPROFILE DES SCOUT-PLANS (Chris, 22.12.; Konzept `docs/design/scouting-neu-konzept-22-12.md`): wer passt zu einem Profil, und in welcher
 * Reihenfolge sieht der Scout sich die Passenden an. DIE EINE STELLE für Trefferzahl auf der Seite und Spieltagslauf.
 *
 * ERSTER EINDRUCK: Stärke, Potenzial, POW/SPE/MEN/SOC, Disziplinen, Marktwert und Gehalt werden nur als Spanne OHNE Wissen gelesen (ihre Mitte).
 * Eine Trefferzahl verrät deshalb nie mehr, als die Spannen zeigen, die jeder neue Spieler ohnehin hat. Alter, Klasse, Fit und der Söldner-Zug
 * sind offen. Die Schwellen sind Anteile am Feld („die stärksten 30 %“), keine festen Zahlen, damit sie in jeder Welt gleich streng sind.
 *
 * Nur Server (braucht die Attributbögen aller Spieler; der Browser bekommt fertige Ansichten, `scout-plan-ansicht.ts`).
 */
import { grundGehaltFuer } from "@/lib/contracts/grund-gehalt";
import { draftGehaltSpanneVon } from "@/lib/draft/draft-gehalt-anzeige";
import type { GameState, Player, ScoutAuftragAchse, ScoutProfilSuche } from "@/lib/data/olyDataTypes";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { staerkeSkalaFuer } from "@/lib/foundation/spielerprofil-potenzial-modell";
import { ALTER_STUFEN, passtStamm } from "@/lib/market/spieler-filter";
import { vereinJeSpieler } from "@/lib/scouting/scout-verein";
import { buildTransfermarktRosterTokenCounts, calculateTransfermarktFit, hasMercenaryTrait } from "@/lib/market/transfermarkt-fit";
import { marktwertAnzeigeVon, type MwAnzeige } from "@/lib/marktwert/marktwert-anzeige";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { isScoutingNebelAus } from "@/lib/market/transfermarkt-nebel-einstellung";
import { playerGeneratorAttributeKeys, type PlayerGeneratorAttributeKey } from "@/lib/player-generator/official-discipline-weights";
import { marktwertModellAktivFuer } from "@/lib/resolve/marktwert-modell";
import { marktwertNebelAktivFuer } from "@/lib/resolve/marktwert-nebel";
import { mitSpannenSaat } from "@/lib/resolve/spannen-saat";
import { resolvePlayerPotentialScoreFromGameState } from "@/lib/scouting/player-attribute-ceiling-service";
import { disziplinAttribute } from "@/lib/scouting/scout-kraft";
import { scoutPotenzialRechenwert } from "@/lib/scouting/scout-potenzial-wert";
import { SCOUT_ACHSEN_DISZIPLINEN } from "@/lib/scouting/scout-sicht";
import { spielerSpannen, type Spanne } from "@/lib/scouting/scout-spanne";
import { matrixStandFuer } from "@/lib/player-generator/matrix-stand";

export const SCOUT_PROFIL_ALTER = ALTER_STUFEN;

export const SCOUT_PROFIL_ACHSEN: readonly ScoutAuftragAchse[] = ["pow", "spe", "men", "soc"];

/** STELLSCHRAUBE: welchen Anteil des Felds eine Auswahl meint (0,7 = „besser als 70 % nach erstem Eindruck“). @stellschraube */
export const SCOUT_PROFIL_SCHWELLEN = { bereich: 0.7, disziplin: 0.75, sofort: 0.8, talentLuecke: 0.66, talentAlter: 23, schnaeppchen: 0.66 } as const;

export type ScoutEindruck = {
  alter: number | null;
  staerke: number | null;
  potenzial: number | null;
  achsen: Partial<Record<ScoutAuftragAchse, number>>;
  disziplinen: Record<string, number>;
  mw: number;
  gehalt: number;
  fit: number | null;
  soeldner: boolean;
  vereinslos: boolean;
};

export type ScoutProfilFeld = {
  eindruck: (player: Player) => ScoutEindruck;
  /** Schwellen aus allen Spielern außerhalb des eigenen Kaders. */
  schwellen: () => ScoutProfilSchwellen;
};

export type ScoutProfilSchwellen = {
  achsen: Partial<Record<ScoutAuftragAchse, number>>;
  disziplinen: Record<string, number>;
  staerkeSofort: number;
  staerkeMitte: number;
  luecke: number;
  guterPreis: number;
};

const mitte = (spanne: Spanne | null | undefined): number | null => (spanne ? (spanne.von + spanne.bis) / 2 : null);

/** `scoutPotenzialRechenwert` (Rechenwert der Profile) ist teuer und je Spieltag fest: über die Anfragen hinweg gemerkt. */
const POTENZIAL = new Map<string, number | null>();

export function gemerktesPotenzial(gameState: GameState, player: Player): number | null {
  const bogen = player.attributeSheetStats ?? {};
  const summe = playerGeneratorAttributeKeys.reduce((s, k) => s + (Number(bogen[k]) || 0), 0);
  const schluessel = `${gameState.season.id}|${gameState.season.currentMatchday}|${player.id}|${resolvePlayerPotentialScoreFromGameState({ gameState, playerId: player.id })}|${summe}`;
  const bekannt = POTENZIAL.get(schluessel);
  if (bekannt !== undefined) return bekannt;
  const zahl = scoutPotenzialRechenwert(gameState, player);
  if (POTENZIAL.size > 20000) POTENZIAL.clear();
  POTENZIAL.set(schluessel, zahl);
  return zahl;
}

/** Marktwert-Anzeige eines fremden Spielers bei Wissensstufe `stufe` (ohne Stempel `marktwertNebel` die Zahl selbst). */
export function scoutMarktwertAnzeige(gameState: GameState, player: Player, stufe: number): MwAnzeige {
  const mw = marktwertFuer(gameState, player);
  const nebel = marktwertModellAktivFuer(gameState as never) && marktwertNebelAktivFuer(gameState as never) && !isScoutingNebelAus(gameState);
  return nebel ? marktwertAnzeigeVon(mw, mitSpannenSaat(gameState, player.id), { exakt: false, stufe, alter: alterVonSpieler(gameState as never, player.id) }) : marktwertAnzeigeVon(mw);
}

/**
 * Gehalt fremder Spieler als Spanne (Chris, 22.12.), nach derselben Rechnung wie der Marktwert.
 * Vor und im Startdraft (Stempel `draftGehaltSpanne`) gilt für freie Spieler dieselbe Stelle wie im Draft-Brett: zwei verschiedene
 * Spannen für dieselbe Zahl verrieten zusammen den wahren Wert genauer. `teamId` `null` = ohne Vorwissen.
 */
export function scoutGehaltAnzeige(gameState: GameState, player: Player, stufe: number, teamId: string | null = null): MwAnzeige {
  const gehalt = grundGehaltFuer(gameState, player) ?? 0;
  const imDraft = draftGehaltSpanneVon(gameState, teamId, player, gehalt);
  if (imDraft) return imDraft;
  if (isScoutingNebelAus(gameState)) return marktwertAnzeigeVon(gehalt);
  return marktwertAnzeigeVon(gehalt, mitSpannenSaat(gameState, `${player.id}:gehalt`), { exakt: false, stufe, alter: alterVonSpieler(gameState as never, player.id) });
}

function fitRechner(gameState: GameState, teamId: string): (player: Player) => number | null {
  const ids = new Set((gameState.rosters ?? []).filter((r) => r.teamId === teamId).map((r) => r.playerId));
  const kader = gameState.players.filter((p) => ids.has(p.id)).map(tokens);
  const zaehler = buildTransfermarktRosterTokenCounts(kader);
  return (player) => calculateTransfermarktFit(tokens(player), kader, { teamId, rosterTokenCounts: zaehler }).teamFit;
}

function tokens(player: Player) {
  return {
    race: player.race,
    alignment: player.alignment,
    subclasses: player.subclasses ?? [],
    traitsPositive: player.traitsPositive ?? [],
    traitsNegative: player.traitsNegative ?? [],
  };
}

function quantil(werte: readonly number[], q: number): number {
  if (werte.length === 0) return 0;
  const sortiert = [...werte].sort((a, b) => a - b);
  return sortiert[Math.min(sortiert.length - 1, Math.floor(q * sortiert.length))]!;
}

const FELDER = new WeakMap<object, Map<string, { kader: unknown; stand: string; feld: ScoutProfilFeld }>>();

/** Wer bei wem spielt: Fit und „vereinslos“ hängen daran, ein Kauf ändert aber nur die Kader, nicht die Spielerliste. */
const kaderStand = (gameState: GameState) => (gameState.rosters ?? []).map((r) => `${r.teamId}:${r.playerId}`).join("|");

/** Der erste Eindruck aller Spieler aus Sicht von `teamId`, faul gerechnet und je Spielstand gemerkt. */
export function scoutProfilFeld(gameState: GameState, teamId: string): ScoutProfilFeld {
  let jeTeam = FELDER.get(gameState.players);
  if (!jeTeam) FELDER.set(gameState.players, (jeTeam = new Map()));
  const vorhanden = jeTeam.get(teamId);
  if (vorhanden && vorhanden.kader === gameState.rosters) return vorhanden.feld;
  const stand = kaderStand(gameState);
  if (vorhanden?.stand === stand) {
    vorhanden.kader = gameState.rosters;
    return vorhanden.feld;
  }

  const skala = staerkeSkalaFuer(gameState);
  const fit = fitRechner(gameState, teamId);
  const vereine = vereinJeSpieler(gameState);
  const karte = new Map<string, ScoutEindruck>();

  const achsenDisziplinen = (Object.entries(SCOUT_ACHSEN_DISZIPLINEN) as Array<[ScoutAuftragAchse, string]>).map(
    ([achse, kategorie]) => [achse, gameState.disciplines.filter((d) => d.category === kategorie).map((d) => d.id)] as const,
  );
  const saat = mitSpannenSaat(gameState, teamId);

  const eindruck = (player: Player): ScoutEindruck => {
    let e = karte.get(player.id);
    if (e) return e;
    const disziplinWerte = { ...(player.disciplineRatings ?? {}), ...(player.currentDisciplineValues ?? {}) };
    const achsen = Object.fromEntries(achsenDisziplinen.map(([achse, disziplinIds]) => [achse, { wert: player.coreStats?.[achse] ?? null, disziplinIds }]));
    const staerke = skala?.jeSpieler.get(player.id) ?? null;
    const spannen = spielerSpannen({ playerId: player.id, saat, wissen: {}, matrixStand: matrixStandFuer(gameState), disziplinen: disziplinWerte, staerke, achsen });
    let potenzialMitte: number | null | undefined;
    // Marktwert, Gehalt, Fit und Söldner-Zug erst bei Bedarf: je Lauf werden sie nur für einen Teil des Felds gefragt, das Gehalt oft gar nicht.
    let mw: number | undefined;
    let gehalt: number | undefined;
    let teamFit: number | null | undefined;
    let soeldner: boolean | undefined;
    const stufe = 0;
    e = {
      alter: alterVonSpieler(gameState as never, player.id),
      staerke: mitte(spannen.staerke),
      get potenzial() {
        if (potenzialMitte === undefined) {
          const wahr = gemerktesPotenzial(gameState, player);
          potenzialMitte = wahr == null ? null : mitte(spielerSpannen({ playerId: player.id, saat, wissen: {}, matrixStand: matrixStandFuer(gameState), disziplinen: {}, staerke, potenzial: wahr }).potenzial);
        }
        return potenzialMitte;
      },
      vereinslos: !vereine.has(player.id),
      achsen: Object.fromEntries(Object.entries(spannen.achsen).map(([achse, s]) => [achse, mitte(s)!])),
      disziplinen: Object.fromEntries(Object.entries(spannen.disziplinen).map(([id, s]) => [id, mitte(s)!])),
      get mw() {
        return (mw ??= mitte(scoutMarktwertAnzeige(gameState, player, stufe))!);
      },
      get gehalt() {
        return (gehalt ??= mitte(scoutGehaltAnzeige(gameState, player, stufe))!);
      },
      get fit() {
        return teamFit === undefined ? (teamFit = fit(player)) : teamFit;
      },
      get soeldner() {
        return (soeldner ??= hasMercenaryTrait(tokens(player)));
      },
    };
    karte.set(player.id, e);
    return e;
  };

  // Jede Schwelle erst, wenn ein Profil sie fragt: die meisten brauchen nur zwei Bereiche oder ein paar Disziplinen.
  let schwellenWert: ScoutProfilSchwellen | null = null;
  const schwellen = (): ScoutProfilSchwellen => {
    if (schwellenWert) return schwellenWert;
    const eigene = new Set((gameState.rosters ?? []).filter((r) => r.teamId === teamId).map((r) => r.playerId));
    const alle = gameState.players.filter((p) => !eigene.has(p.id)).map(eindruck);
    const zahlen = (f: (e: ScoutEindruck) => number | null | undefined) => alle.map(f).filter((x): x is number => typeof x === "number" && Number.isFinite(x));
    const S = SCOUT_PROFIL_SCHWELLEN;
    const faul = <T,>(rechne: () => T): (() => T) => {
      let wert: { v: T } | null = null;
      return () => (wert ??= { v: rechne() }).v;
    };
    const achsen = faul(() => Object.fromEntries(SCOUT_PROFIL_ACHSEN.map((a) => [a, quantil(zahlen((e) => e.achsen[a]), S.bereich)])));
    const disziplinen: Record<string, number> = {};
    for (const d of gameState.disciplines) {
      const schwelle = faul(() => quantil(zahlen((e) => e.disziplinen[d.id]), S.disziplin));
      Object.defineProperty(disziplinen, d.id, { enumerable: true, get: schwelle });
    }
    const staerkeSofort = faul(() => quantil(zahlen((e) => e.staerke), S.sofort));
    const staerkeMitte = faul(() => quantil(zahlen((e) => e.staerke), 0.5));
    // Die Lücke ist teuer (Potenzial je Spieler): aus jedem fünften, das reicht für eine Schwelle.
    const luecke = faul(() => quantil(alle.filter((_, i) => i % 5 === 0).map((e) => (e.potenzial ?? 0) - (e.staerke ?? 0)), S.talentLuecke));
    const guterPreis = faul(() => quantil(alle.map((e) => (e.staerke ?? 0) / Math.max(0.5, e.gehalt)), S.schnaeppchen));
    schwellenWert = {
      get achsen() {
        return achsen();
      },
      disziplinen,
      get staerkeSofort() {
        return staerkeSofort();
      },
      get staerkeMitte() {
        return staerkeMitte();
      },
      get luecke() {
        return luecke();
      },
      get guterPreis() {
        return guterPreis();
      },
    };
    return schwellenWert;
  };

  const feld: ScoutProfilFeld = { eindruck, schwellen };
  jeTeam.set(teamId, { kader: gameState.rosters, stand, feld });
  return feld;
}

const irgendeins = <T,>(liste: readonly T[] | undefined, pruefe: (x: T) => boolean): boolean => !liste || liste.length === 0 || liste.some(pruefe);

/** Passt der Spieler nach erstem Eindruck ins Profil? (Ob er zu uns käme, prüft `kommtZuUns`.) */
export function passtInsProfil(feld: ScoutProfilFeld, profil: ScoutProfilSuche, player: Player): boolean {
  if (profil.klassen && profil.klassen.length > 0 && !profil.klassen.includes(player.className)) return false;
  const e = feld.eindruck(player);
  if (!passtStamm({ alter: e.alter, geschlecht: player.gender, rasse: player.race, vereinslos: e.vereinslos }, profil)) return false;
  if (profil.mwVon != null && e.mw < profil.mwVon) return false;
  if (profil.mwBis != null && e.mw > profil.mwBis) return false;
  if (profil.gehaltBis != null && e.gehalt > profil.gehaltBis) return false;
  if (!irgendeins(profil.bereiche, (a) => (e.achsen[a] ?? 0) >= (feld.schwellen().achsen[a] ?? 0))) return false;
  if (!irgendeins(profil.disziplinen, (id) => (e.disziplinen[id] ?? 0) >= (feld.schwellen().disziplinen[id] ?? 0))) return false;
  return irgendeins(profil.art, (art) => {
    switch (art) {
      case "sofort": return (e.staerke ?? 0) >= feld.schwellen().staerkeSofort;
      case "talent": return e.alter != null && e.alter <= SCOUT_PROFIL_SCHWELLEN.talentAlter && (e.potenzial ?? 0) - (e.staerke ?? 0) >= feld.schwellen().luecke;
      case "schnaeppchen": return (e.staerke ?? 0) >= feld.schwellen().staerkeMitte && (e.staerke ?? 0) / Math.max(0.5, e.gehalt) >= feld.schwellen().guterPreis;
      case "soeldner": return e.soeldner;
    }
  });
}

export function kommtZuUns(feld: ScoutProfilFeld, profil: ScoutProfilSuche, player: Player): boolean {
  if (profil.fitAb == null) return true;
  const e = feld.eindruck(player);
  return e.soeldner || (e.fit ?? 0) >= profil.fitAb;
}

/** Wie vielversprechend ein Passender nach erstem Eindruck ist (höher = der Scout sieht ihn sich früher an). */
export function profilZielwert(feld: ScoutProfilFeld, profil: ScoutProfilSuche, player: Player): number {
  const e = feld.eindruck(player);
  const gesucht = [...(profil.bereiche ?? []).map((a) => e.achsen[a] ?? 0), ...(profil.disziplinen ?? []).map((id) => e.disziplinen[id] ?? 0)];
  let wert = gesucht.length > 0 ? gesucht.reduce((a, b) => a + b, 0) / gesucht.length : e.staerke ?? 0;
  if (profil.art?.includes("talent")) wert += ((e.potenzial ?? 0) - (e.staerke ?? 0)) / 2 + 4;
  if (profil.art?.includes("schnaeppchen")) wert += Math.min(8, (e.staerke ?? 0) / Math.max(0.5, e.gehalt));
  if ((e.fit ?? 0) > 0) wert += Math.min(4, (e.fit ?? 0) / 3);
  return wert;
}

/** Die Passenden, die zu uns kämen, der vielversprechendste zuerst. */
export function profilReihenfolge(feld: ScoutProfilFeld, profil: ScoutProfilSuche, spieler: readonly Player[]): Player[] {
  return spieler
    .map((player) => ({ player, wert: profilZielwert(feld, profil, player) }))
    .sort((a, b) => b.wert - a.wert || (a.player.id < b.player.id ? -1 : 1))
    .map((x) => x.player);
}

/** Welche Attribute der Scout bei diesem Profil zuerst ansieht: die der gesuchten Disziplinen und Bereiche. */
export function profilFokusAttribute(gameState: GameState, profil: ScoutProfilSuche): PlayerGeneratorAttributeKey[] {
  const ids = [
    ...(profil.disziplinen ?? []),
    ...gameState.disciplines.filter((d) => (profil.bereiche ?? []).some((a) => SCOUT_ACHSEN_DISZIPLINEN[a] === d.category)).map((d) => d.id),
  ];
  return [...new Set(ids.flatMap((id) => disziplinAttribute(id, matrixStandFuer(gameState))))];
}
