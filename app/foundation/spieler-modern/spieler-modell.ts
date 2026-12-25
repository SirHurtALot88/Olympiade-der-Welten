/**
 * SPIELER-SEITE (29.11., Mockup public/mockups/spieler-modern-24-11.html, Erklaerung docs/design/spieler-teams-modern-24-11.md,
 * Bau docs/design/spieler-seite-bau-29-11.md). Reine Rechenstelle: aus den Verzeichnis-Zeilen der Shell (`FoundationPlayerScopeRow`)
 * wird je Spieler EINE Zeile mit allem, was die sechs Spalten-Saetze, die Filter, das Streudiagramm und der Vergleich brauchen.
 *
 * Keine Beispielwerte: jede Zahl kommt aus einer vorhandenen Rechenstelle (gezeigt = gebucht).
 *
 * SCOUTING-NEBEL (Chris, 18.11. und 24.11.): feste Stufen, nie "~Zahl". Stufe 0 (unbekannt) = 10er-Stufe, Stufe 1 (beobachtet)
 * = 5er-Stufe, Stufe 2 (gescoutet, eigener Kader oder Nebel aus) = exakt. Sortiert und gefiltert wird nach der sichtbaren Stufe,
 * bei Gleichstand nach Name (`nebelSortWert`, `stufeAb`) - nie nach einem verdeckten Wert. Oeffentlich fuer alle Betrachter:
 * Marktwert, Player Points, Einsaetze, Form, Verletzung, Vertragsende, Kaufpreis. Der Finanzwert eines Teams kommt hier nicht vor.
 *
 * SCOUTING-SPANNEN (23.12., Stempel `scoutSpannen`, nur neue Spiele): fremde Spieler tragen statt der Stufen die Spannen aus
 * `scout-sicht.ts` (wie Profil, Markt, Ränge). Ihre Felder `ovr`, `ax`, `d`, `at`, `staerke`, `potenzial` enthalten dann die MITTE der
 * Spanne, nie den wahren Wert; gezeigt und verglichen wird über `zeilenSicht`. „Gesamt“ ist dort die Stärke, für alle Spieler.
 */
import { achsenWert } from "@/lib/foundation/achsen-schnitt";
import { bereichRelativ, bereichSkalaFuer, bereichSpanneRelativ } from "@/lib/foundation/bereich-relativ";
import { marktwertAnzeigeMitte, marktwertAnzeigeText } from "@/lib/marktwert/marktwert-anzeige";
import { potenzialAnzeigeFuer } from "@/lib/foundation/potenzial-anzeige";
import { getClassIconSrc } from "@/app/foundation/classVisuals";
import type { Discipline, GameState, Player, RosterEntry, Team } from "@/lib/data/olyDataTypes";
import { getFigurSpriteForPlayer } from "@/lib/data/figurenSprites";
import {
  getPlayerDisplayMarketValue,
  getPlayerDisplaySalary,
  getRosterEntryDisplayMarketValue,
  getRosterEntryDisplaySalary,
} from "@/lib/foundation/tabs/season-stand-render-helpers";
import { getRowDisciplinePps, type FoundationPlayerScopeRow } from "@/lib/foundation/tabs/use-foundation-cross-tab-player-directory";
import { gehaltJeSpieltag, ACHSEN } from "@/lib/foundation/spielerprofil-modell";
import { resolveMwVkAnzeige, type MwVkAnzeige } from "@/lib/foundation/teams-portrait-sell-value";
import { MUEDE_AB, sichtbarerWert, type NebelStufe } from "@/lib/foundation/team-seite-modell";
import { baueFormMoralAnzeige, type FormMoralAnzeige } from "@/lib/lineups/form-moral-anzeige";
import { marketingAktiv } from "@/lib/marketing/marketing-regel";
import { marketingTeamUebersicht } from "@/lib/marketing/marketing-team";
import { isScoutingNebelAus } from "@/lib/market/transfermarkt-nebel-einstellung";
import { vertragLaeuftAus } from "@/lib/contracts/vertragslaufzeit";
import { auslandVertragsEndSaison, bisEinschlText, vertragsEndSaison } from "@/lib/contracts/vertragsende";
import { hasSeasonEndContractTickApplied } from "@/lib/contracts/saisonende-alterung-marke";
import { getCurrentSeasonNumber } from "@/lib/foundation/season-history-clamp";
import { getLeagueOf } from "@/lib/season/league-split";
import { baueSaisonFortschritt } from "@/lib/training/training-heatmap";
import { aktuellesTrainingsZielId } from "@/lib/training/trainings-vorlieben";
import {
  nebelStufeFuer,
  vorliebenSichtFuerStufe,
  type VorliebenSicht,
} from "@/lib/training/trainings-vorlieben-sicht";
import { leiteTrainingsVorliebenAb, vorliebeArt, vorliebeFaktor, type VorliebeArt } from "@/lib/training/trainings-vorlieben";
import { trainingsVorliebenAktivFuer } from "@/lib/resolve/trainings-vorlieben";
import { VK_ANZEIGE_WEG } from "@/lib/resolve/vk-weg";
import { moralStufe } from "@/lib/morale/moral-anzeige";
import { attributKuerzel } from "@/lib/ui/attribut-kuerzel";
import { DISZIPLIN_KUERZEL } from "@/lib/ui/disziplin-kuerzel";
import { nebelKorb } from "@/lib/foundation/nebel-korb";
import { eignungVon } from "@/lib/foundation/disziplin-netz-modell";
import { scoutSpannenAktivFuer } from "@/lib/resolve/scout-spannen";
import { scoutFremdPotenzialFuer, scoutFremdSichtFuer, spannenText } from "@/lib/scouting/scout-fremd";
import { spanneMitte, type Spanne } from "@/lib/scouting/scout-spanne";

export { DISZIPLIN_KUERZEL };

export type { NebelStufe };

/* ------------------------------------------------------------------ Kuerzel */

/** Kuerzel der 20 Disziplinen (Reihenfolge wie `buildOrderedFoundationDisciplines`, Mockup-Kopf). */

export function disziplinKuerzel(disziplin: Pick<Discipline, "id" | "name">): string {
  return DISZIPLIN_KUERZEL[disziplin.id] ?? disziplin.name.slice(0, 3).toLocaleUpperCase("de");
}

/** Die zwoelf Attribute in der Reihenfolge der Achsen (je drei hintereinander), Kuerzel fuer den Spaltenkopf. */
export const ATTRIBUT_SPALTEN: ReadonlyArray<{ key: string; kuerzel: string; name: string; achse: 0 | 1 | 2 | 3 }> = ACHSEN.flatMap((achse, a) =>
  achse.attribute.map((key) => ({
    key,
    kuerzel: attributKuerzel(key),
    name: key.charAt(0).toLocaleUpperCase("de") + key.slice(1),
    achse: a as 0 | 1 | 2 | 3,
  })),
);

/** Attribut-Schwellen als Schnellfilter (Mockup `ATK`): Attribut-Index in `ATTRIBUT_SPALTEN`, Mindestwert. */
export const ATTRIBUT_SCHWELLEN: ReadonlyArray<readonly [string, number]> = [
  ["speed", 70],
  ["power", 70],
  ["will", 75],
  ["charisma", 70],
  ["intelligence", 70],
  ["stamina", 70],
];

/* ------------------------------------------------------------------ Zeile */

export type SpielerZeile = {
  id: string;
  row: FoundationPlayerScopeRow;
  player: Player;
  roster: RosterEntry | null;
  team: Team | null;
  name: string;
  klasse: string;
  rasse: string;
  frei: boolean;
  /** Spieler im Kader des Betrachter-Teams (`activeManagerTeamId`), nie "das erste menschliche Team". */
  eigen: boolean;
  liga: 1 | 2 | null;
  stufe: NebelStufe;
  gemerkt: boolean;
  hatFigur: boolean;
  /* Eignung / Werte (verdeckt je Stufe, hier die WAHREN Werte; Anzeige und Sortierung laufen ueber `sichtbarerWert`) */
  ovr: number | null;
  ax: Array<number | null>;
  /** Alter Nebel: die vier Bereiche als Stufe (umgerechnete Grenzen); `null`, wenn exakt oder als Spanne. */
  achsStufen: Array<{ von: number; bis: number } | null> | null;
  d: Array<number | null>;
  at: Array<number | null>;
  besteIdx: number[];
  hoheAchse: number;
  /* Leistung (oeffentlich) */
  pps: number | null;
  ppsRang: number | null;
  /** Player Points der Saison je Disziplin (Summe, aus dem Saison-Ledger des Directory-Slice), in der Reihenfolge der geordneten Disziplinen. */
  ppDisz: Array<number | null>;
  eins: number;
  ppe: number | null;
  /* Zustand */
  form: number | null;
  formStufe: number;
  formVerlauf: number[];
  moral: number | null;
  fm: FormMoralAnzeige;
  verletzt: boolean;
  verletztBis: string | null;
  muede: boolean;
  belastung: number | null;
  /* Geld und Vertrag */
  mw: number | null;
  /** „52 bis 112“, wenn der Marktwert fuer dich verschleiert ist (fremder Spieler); sonst `null`. `mw` ist dann der untere Rand (Sortieren, Filtern). */
  mwSpanne: string | null;
  /** Für den Schnitt „Ø Marktwert“: im Spannen-Spiel bei verschleiertem Wert die Mitte der Spanne, sonst `mw`. */
  mwSchnittWert: number | null;
  mwAnzeige: MwVkAnzeige;
  gehalt: number | null;
  forderung: number | null;
  rest: number | null;
  /** Letzte Vertragssaison (Anzeige „bis einschl. S4“), auch für Auslandsverträge. */
  vertragBis: number | null;
  vertragsform: string | null;
  kauf: number | null;
  wertAenderung: number | null;
  ppJe10: number | null;
  werbewert: number | null;
  werbegeld: number | null;
  /* Training und Entwicklung */
  /** Stärke auf derselben Skala wie das Potenzial (`potenzial-anzeige.ts`); nicht der OVR. */
  staerke: number | null;
  potenzial: number | null;
  entwicklung: number | null;
  zielId: string | null;
  zielArt: VorliebeArt;
  vorlieben: VorliebenSicht | null;
  vorliebenAktiv: boolean;
  /** Spannen-Spiel, fremder Spieler: die gezeigten Spannen (Reihenfolge wie `ax`, `d`, `at`); sonst `null`. */
  spannen: ZeilenSpannen | null;
  traitsPositiv: string[];
  traitsNegativ: string[];
};

export type ZeilenSpannen = {
  ov: Spanne | null;
  st: Spanne | null;
  pot: Spanne | null;
  ax: Array<Spanne | null>;
  d: Array<Spanne | null>;
  at: Array<Spanne | null>;
};

export type ZeilenFeld = keyof ZeilenSpannen;

/** Was eine Zelle zeigt und womit sie sortiert, filtert und vergleicht: exakt, Stufe (altes Spiel) oder Spanne. */
export type WertSicht = { sort: number | null; text: string; von: number | null; bis: number | null; exakt: boolean };

export type SpielerBasis = {
  gameState: GameState;
  /** Team des Betrachters (`activeManagerTeamId`); bestimmt Besitz und Scouting-Nebel. */
  viewerTeamId: string | null;
  disziplinen: Discipline[];
  gemerkteIds: ReadonlySet<string> | null;
  /** Spalten, die nur ein Satz braucht, werden nur dann gerechnet (Marketing und Entwicklung sind teurer). */
  mitGeld: boolean;
  mitTraining: boolean;
  zeitraum: "saison" | "alltime";
  /** Potenzial-Spannen fremder Spieler sind teurer und werden nur für die Sätze mit Potenzial-Spalte gerechnet. */
  mitPotenzial?: boolean;
};

const endlich = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const zahl = (x: unknown): number | null => (endlich(x) ? x : null);

export const NEBEL_STUFE_WORT: Record<NebelStufe, string> = { 0: "unbekannt", 1: "beobachtet", 2: "gescoutet" };

/** Stufe, in der der Betrachter den Spieler sieht. Eigener Kader und ausgeschalteter Nebel sind exakt (Stufe 2). */
export function stufeFuerBetrachter(gameState: GameState, viewerTeamId: string | null, playerId: string, eigen: boolean): NebelStufe {
  if (eigen || isScoutingNebelAus(gameState)) return 2;
  if (!viewerTeamId) return 0;
  return nebelStufeFuer(gameState, viewerTeamId, playerId);
}

/**
 * Profil eines fremden Spielers, dessen Gehalt verdeckt ist (Spannen-Spiel): dieselbe grobe Stufe wie in der Liste „Spieler“,
 * damit dort nicht „12–16“ steht und im Profil ein Strich. `null` = wie bisher (alte Spielstände, vertragslos).
 */
export function gehaltImNebelFuer(gameState: GameState, viewerTeamId: string | null, playerId: string, teamId: string | null | undefined): { text: string; jeSpieltag: string } | null {
  if (!scoutSpannenAktivFuer(gameState)) return null;
  const roster = gameState.rosters.find((r) => r.playerId === playerId && r.teamId === teamId);
  const player = gameState.players.find((p) => p.id === playerId);
  const gehalt = roster && player ? zahl(getRosterEntryDisplaySalary(roster, player)) : null;
  if (gehalt == null) return null;
  const stufe = stufeFuerBetrachter(gameState, viewerTeamId, playerId, false);
  const g = gehaltStufe(gehalt, stufe);
  const f = (x: number, stellen: number) => x.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
  const unten = g.sort ?? 0;
  return { text: g.text, jeSpieltag: stufe >= 2 ? f(gehaltJeSpieltag(gehalt) ?? 0, 2) : `${f(unten / 20, 1)}–${f((unten + 4) / 20, 1)}` };
}

/** Sortierschluessel unter Nebel: untere Stufengrenze (alle Spieler einer Stufe gleich), exakt nur bei Stufe 2. */
export function nebelSortWert(wert: number | null | undefined, stufe: NebelStufe): number | null {
  return endlich(wert) ? sichtbarerWert(wert, stufe).sortWert : null;
}

/** Stufenanzeige: "70" (exakt), "70–74" (beobachtet), "70–79" (unbekannt). */
export function nebelText(wert: number | null | undefined, stufe: NebelStufe): string {
  return endlich(wert) ? sichtbarerWert(wert, stufe).text : "–";
}

/** Filter "Wert ab Schwelle": rechnet nur mit der sichtbaren Stufe (untere Grenze), nie mit dem wahren Wert. */
export function stufeAb(wert: number | null | undefined, stufe: NebelStufe, ab: number): boolean {
  const sicht = nebelSortWert(wert, stufe);
  return sicht != null && sicht >= ab;
}

/** Gehalt fuer fremde Spieler in Vierer-Stufen (Mockup: "12–16"); exakt erst ab Stufe 2. */
export function gehaltStufe(wert: number | null | undefined, stufe: NebelStufe): { sort: number | null; text: string } {
  if (!endlich(wert)) return { sort: null, text: "–" };
  if (stufe >= 2) return { sort: wert, text: wert.toFixed(1).replace(".", ",") };
  const unten = Math.floor(wert / 4) * 4;
  return { sort: unten, text: `${unten}–${unten + 4}` };
}

/** Moral-Sortierwert: exakt bei Stufe 2, nur das Gesicht (20er-Stufe) bei Stufe 1, nichts bei Stufe 0. */
export function moralSortWert(moral: number | null, stufe: NebelStufe): number | null {
  if (!endlich(moral) || stufe === 0) return null;
  return stufe >= 2 ? moral : Math.floor(moral / 20) * 20;
}

/** DIE eine Stelle, an der eine Zelle der Liste gelesen wird (`ax`, `d`, `at` mit Index). */
export function zeilenSicht(z: Pick<SpielerZeile, "spannen" | "stufe" | "ovr" | "staerke" | "potenzial" | "ax" | "d" | "at">, feld: ZeilenFeld, index = 0): WertSicht {
  if (z.spannen) {
    const s = feld === "ax" || feld === "d" || feld === "at" ? z.spannen[feld][index] : z.spannen[feld];
    if (!s) return { sort: null, text: "?", von: null, bis: null, exakt: false };
    return { sort: spanneMitte(s), text: spannenText(s), von: s.von, bis: s.bis, exakt: s.von === s.bis };
  }
  const wert = feld === "ov" ? z.ovr : feld === "st" ? z.staerke : feld === "pot" ? z.potenzial : z[feld][index];
  if (!endlich(wert)) return { sort: null, text: "–", von: null, bis: null, exakt: true };
  // Stärke und Potenzial stehen nur da, wenn sie exakt bekannt sind.
  const stufe: NebelStufe = feld === "st" || feld === "pot" ? 2 : z.stufe;
  const sicht = sichtbarerWert(wert, stufe);
  if (stufe >= 2) return { sort: sicht.sortWert, text: sicht.text, von: wert, bis: wert, exakt: true };
  const { von, bis } = nebelKorb(wert, stufe === 1 ? 5 : 10);
  return { sort: sicht.sortWert, text: sicht.text, von, bis, exakt: false };
}

/**
 * Die Disziplinwerte einer Zeile für das Netz im Vergleich: NUR, was der Betrachter sehen darf. Spannen-Spiel: die Spannen;
 * im Nebel die Untergrenze der Stufe (`breite` 10 bzw. 5); exakt der Wert wie im Profil (`eignungVon`). So kommt bei
 * verdeckten Spielern kein wahrer Wert in die Zeichnung.
 */
export function netzSeiteAusZeile(
  z: Pick<SpielerZeile, "id" | "name" | "spannen" | "stufe" | "ovr" | "staerke" | "potenzial" | "ax" | "d" | "at" | "player">,
  disziplinen: ReadonlyArray<{ id: string }>,
): { id: string; name: string; werte: Map<string, number | null>; breite: 0 | 5 | 10; spannen: Record<string, Spanne> | null } {
  if (z.spannen) {
    const spannen: Record<string, Spanne> = {};
    disziplinen.forEach((disziplin, index) => {
      const s = zeilenSicht(z, "d", index);
      if (s.von != null && s.bis != null) spannen[disziplin.id] = { von: s.von, bis: s.bis, exakt: s.exakt };
    });
    return { id: z.id, name: z.name, werte: new Map(), breite: 0, spannen };
  }
  const breite = z.stufe >= 2 ? 0 : z.stufe === 1 ? 5 : 10;
  const werte = new Map(
    disziplinen.map((disziplin) => {
      const wert = eignungVon(z.player, disziplin.id);
      return [disziplin.id, wert == null || breite === 0 ? wert : nebelKorb(wert, breite).von] as const;
    }),
  );
  return { id: z.id, name: z.name, werte, breite, spannen: null };
}

export function fuehrendeAchse(ax: ReadonlyArray<number | null>): number {
  let best = 0;
  for (let i = 1; i < ax.length; i += 1) if ((ax[i] ?? -1) > (ax[best] ?? -1)) best = i;
  return best;
}

/** Die drei Disziplinen mit der hoechsten Eignung (Indizes in der geordneten Disziplinliste). */
export function topDisziplinen(d: ReadonlyArray<number | null>, anzahl = 3): number[] {
  return d
    .map((wert, index) => ({ wert, index }))
    .filter((e): e is { wert: number; index: number } => endlich(e.wert))
    .sort((a, b) => b.wert - a.wert || a.index - b.index)
    .slice(0, anzahl)
    .map((e) => e.index);
}

function verletztSicht(gameState: GameState, playerId: string): { verletzt: boolean; bis: string | null } {
  const eintrag = gameState.seasonState?.playerAvailabilityState?.find((e) => e.playerId === playerId);
  if (!eintrag || eintrag.injuryStatus !== "injured") return { verletzt: false, bis: null };
  return { verletzt: true, bis: eintrag.injuryUntilMatchday ?? null };
}

/** Anzahl Spieltage, die ein Verletzter noch fehlt (aus dem Spielplan der Saison), sonst `null`. */
export function verletzungSpieltage(gameState: GameState, bis: string | null): number | null {
  if (!bis) return null;
  const ids = gameState.season?.matchdayIds ?? [];
  const bisIdx = ids.indexOf(bis);
  const aktuell = gameState.matchdayState?.matchdayId ? ids.indexOf(gameState.matchdayState.matchdayId) : -1;
  if (bisIdx < 0 || aktuell < 0) return null;
  const naechster = gameState.matchdayState?.status === "resolved" ? aktuell + 1 : aktuell;
  return Math.max(1, bisIdx - naechster + 1);
}

/* ------------------------------------------------------------------ Aufbau */

export function baueSpielerZeilen(rows: readonly FoundationPlayerScopeRow[], basis: SpielerBasis): SpielerZeile[] {
  const { gameState, viewerTeamId, disziplinen } = basis;
  const saisonId = gameState.season?.id ?? "";
  const vorliebenAktiv = trainingsVorliebenAktivFuer(gameState);
  // VK_WEG (Stempel `vkWeg`): kein Verkaufspreis in der Liste, nur der Marktwert.
  const vkWeg = VK_ANZEIGE_WEG;
  const marketing = basis.mitGeld && marketingAktiv(gameState);
  const werbeKarten = new Map<string, { werbewert: number; werbegeld: number }>();
  const ligaVon = new Map<string, 1 | 2 | null>();
  const ligaZahl = (teamId: string | null): 1 | 2 | null => {
    if (!teamId) return null;
    if (ligaVon.has(teamId)) return ligaVon.get(teamId) ?? null;
    const tier = getLeagueOf(gameState, teamId);
    const n = tier === "liga1" ? 1 : tier === "liga2" ? 2 : null;
    ligaVon.set(teamId, n);
    return n;
  };
  const marketingFuerTeam = (teamId: string) => {
    if (werbeKarten.has(`@${teamId}`)) return;
    werbeKarten.set(`@${teamId}`, { werbewert: 0, werbegeld: 0 });
    for (const z of marketingTeamUebersicht(gameState, teamId).zeilen) {
      werbeKarten.set(z.playerId, { werbewert: z.ergebnis.marketability, werbegeld: z.ergebnis.werbegeld });
    }
  };

  const spannenSpiel = scoutSpannenAktivFuer(gameState);
  const bereichSkala = bereichSkalaFuer(gameState);
  const zeilen = rows.map((row): SpielerZeile => {
    const { player, roster, team } = row;
    const eigen = Boolean(viewerTeamId && roster && roster.teamId === viewerTeamId);
    const stufe = stufeFuerBetrachter(gameState, viewerTeamId, player.id, eigen);
    const frei = roster == null;
    // Spannen-Spiel: ab hier stehen bei fremden Spielern nur noch die Mitten der Spannen in der Zeile (nichts Wahres zum Sortieren).
    const sicht = scoutFremdSichtFuer(gameState, viewerTeamId, player);
    const spannen: ZeilenSpannen | null = sicht
      ? {
          ov: sicht.staerke,
          st: sicht.staerke,
          pot: basis.mitPotenzial ? scoutFremdPotenzialFuer(gameState, viewerTeamId, player) : null,
          ax: (["pow", "spe", "men", "soc"] as const).map((a) => (sicht.attributAchsen[a] ? bereichSpanneRelativ(bereichSkala, sicht.attributAchsen[a]!) : null)),
          d: disziplinen.map((disziplin) => sicht.disziplinen[disziplin.id] ?? null),
          at: ATTRIBUT_SPALTEN.map((a) => (sicht.attribute as Partial<Record<string, Spanne>>)[a.key] ?? null),
        }
      : null;
    const mitte = (s: Spanne | null) => (s ? spanneMitte(s) : null);
    // Bereichswerte wie im Spielerprofil. Alter Nebel (ohne Spannen): die Stufe entsteht aus dem Rohwert, gezeigt werden
    // ihre umgerechneten Grenzen; sortiert und gefiltert wird mit der umgerechneten Untergrenze derselben Stufe.
    const achsStufen =
      !spannen && stufe < 2
        ? (["pow", "spe", "men", "soc"] as const).map((a) => {
            const roh = achsenWert(player, a);
            return roh == null ? null : bereichSpanneRelativ(bereichSkala, nebelKorb(roh, stufe === 1 ? 5 : 10));
          })
        : null;
    const ax = spannen
      ? spannen.ax.map(mitte)
      : achsStufen
        ? achsStufen.map((s) => s?.von ?? null)
        : (["pow", "spe", "men", "soc"] as const).map((a) => bereichRelativ(bereichSkala, player, a));
    const d = spannen ? spannen.d.map(mitte) : disziplinen.map((disziplin) => zahl(player.disciplineRatings?.[disziplin.id]));
    const at = spannen ? spannen.at.map(mitte) : ATTRIBUT_SPALTEN.map((a) => zahl((player.attributeSheetStats as Record<string, unknown> | undefined)?.[a.key]));
    const staerkeExakt = !spannen && stufe >= 2 ? (potenzialAnzeigeFuer(gameState, player.id)?.staerke ?? null) : null;
    const fm = baueFormMoralAnzeige(gameState, player.id);
    const mw = roster ? zahl(getRosterEntryDisplayMarketValue(roster, player)) : zahl(getPlayerDisplayMarketValue(player));
    const mwAnzeige = resolveMwVkAnzeige({ marketValue: mw, vkBrutto: row.sellPreview?.grossSalePrice, vkSichtbar: !frei && !vkWeg });
    const saisonPp = row.playerPps;
    const einsaetze = (zeitraumEins(row, basis.zeitraum) ?? 0);
    const pps = basis.zeitraum === "alltime" && row.careerLeagueStats ? row.careerLeagueStats.totalPps : zahl(saisonPp);
    const salary = roster ? zahl(getRosterEntryDisplaySalary(roster, player)) : null;
    const forderung = zahl(getPlayerDisplaySalary(player));
    const verl = verletztSicht(gameState, player.id);
    const fatigue = zahl(player.fatigue);
    const kauf = roster ? zahl(roster.purchasePrice) : null;
    const form = fm.formVerfuegbar ? fm.form : null;
    const verlauf = fm.verlauf.map((v) => v.form).filter(endlich);
    const wb = marketing && roster && (eigen || stufe >= 2) ? (marketingFuerTeam(roster.teamId), werbeKarten.get(player.id) ?? null) : null;
    const fortschritt = basis.mitTraining && stufe >= 2 && !frei ? baueSaisonFortschritt(gameState, player.id) : null;
    const zielId = stufe >= 2 && !frei ? aktuellesTrainingsZielId(player, saisonId) : null;
    const vorl = vorliebenAktiv ? vorliebenSichtFuerStufe(leiteTrainingsVorliebenAb(player, saisonId), stufe) : null;
    const besteIdx = topDisziplinen(d);
    return {
      id: player.id,
      row,
      player,
      roster,
      team,
      name: player.name,
      klasse: player.className,
      rasse: player.race,
      frei,
      eigen,
      liga: ligaZahl(team?.teamId ?? roster?.teamId ?? null),
      stufe,
      gemerkt: basis.gemerkteIds?.has(player.id) ?? false,
      hatFigur: getFigurSpriteForPlayer(player.id) != null,
      // Spannen-Spiel: „Gesamt“ ist die Stärke (wie in den Rängen), sonst stünden zwei Skalen in einer Spalte.
      ovr: spannen ? mitte(spannen.ov) : spannenSpiel ? (potenzialAnzeigeFuer(gameState, player.id)?.staerke ?? null) : zahl(row.playerOvr),
      ax,
      achsStufen,
      d,
      at,
      besteIdx,
      hoheAchse: fuehrendeAchse(ax),
      pps,
      ppsRang: null,
      ppDisz: disziplinen.map((disziplin) => zahl(getRowDisciplinePps(row, disziplin.id))),
      eins: einsaetze,
      ppe: pps != null && einsaetze > 0 ? pps / einsaetze : null,
      form,
      formStufe: fm.formStufe,
      formVerlauf: verlauf,
      moral: zahl(fm.moral),
      fm,
      verletzt: verl.verletzt,
      verletztBis: verl.bis,
      muede: fatigue != null && fatigue >= MUEDE_AB,
      belastung: fatigue,
      mw,
      mwSpanne: player.marktwertAnzeige && !player.marktwertAnzeige.exakt ? marktwertAnzeigeText(player.marktwertAnzeige, 0) : null,
      mwSchnittWert: spannenSpiel && player.marktwertAnzeige && !player.marktwertAnzeige.exakt ? marktwertAnzeigeMitte(player.marktwertAnzeige) : mw,
      mwAnzeige,
      gehalt: salary,
      forderung,
      rest: roster ? zahl(roster.contractLength) : null,
      vertragBis: roster ? vertragsEndSaison(gameState, roster) : auslandVertragsEndSaison(gameState, player.id),
      vertragsform: roster?.contractShape ?? null,
      kauf,
      // Wertänderung = dieselbe Quelle wie die Klammer bei MW · VK (VK minus Marktwert, nur eigene Spieler; fremde: null).
      wertAenderung: mwAnzeige.differenz,
      ppJe10: pps != null && mw != null && mw > 0 && einsaetze > 0 ? (pps / mw) * 10 : null,
      werbewert: wb ? wb.werbewert : null,
      werbegeld: wb ? wb.werbegeld : null,
      staerke: spannen ? mitte(spannen.st) : staerkeExakt,
      potenzial: spannen ? mitte(spannen.pot) : stufe >= 2 ? (potenzialAnzeigeFuer(gameState, player.id)?.potenzial ?? null) : null,
      entwicklung: fortschritt ? fortschritt.nettoSumme : null,
      zielId,
      zielArt: zielId && vorliebenAktiv ? vorliebeArt(player, zielId, saisonId) : 0,
      vorlieben: vorl,
      vorliebenAktiv,
      spannen,
      traitsPositiv: player.traitsPositive ?? [],
      traitsNegativ: player.traitsNegative ?? [],
    };
  });

  /* PP-Rang gilt fuer die Liga des Spielers (freie Spieler: gegen alle). Rang 1 ist der beste. */
  const gruppen = new Map<string, SpielerZeile[]>();
  for (const z of zeilen) {
    if (z.pps == null || z.eins <= 0) continue;
    const schluessel = z.liga != null ? `l${z.liga}` : "alle";
    const liste = gruppen.get(schluessel) ?? [];
    liste.push(z);
    gruppen.set(schluessel, liste);
  }
  for (const liste of gruppen.values()) {
    liste.sort((a, b) => (b.pps ?? 0) - (a.pps ?? 0) || a.name.localeCompare(b.name, "de"));
    let rang = 0;
    let letzter: number | null = null;
    liste.forEach((z, i) => {
      if (z.pps !== letzter) rang = i + 1;
      letzter = z.pps;
      z.ppsRang = rang;
    });
  }
  return zeilen;
}

function zeitraumEins(row: FoundationPlayerScopeRow, zeitraum: "saison" | "alltime"): number | null {
  if (zeitraum === "alltime" && row.careerLeagueStats) return row.careerLeagueStats.appearances;
  return zahl(row.appearances);
}

/* ------------------------------------------------------------------ Filter */

export type SpielerFilter = {
  such: string;
  klassen: ReadonlySet<string>;
  rassen: ReadonlySet<string>;
  teams: ReadonlySet<string>;
  mwKlasse: number | null;
  vertrag: number | null;
  /** Index in der geordneten Disziplinliste und Mindest-Eignung (0 = egal). */
  disziplin: number | null;
  eignungAb: number;
  attribute: ReadonlySet<number>;
  zustand: ReadonlySet<string>;
};

export const LEER_FILTER: SpielerFilter = {
  such: "",
  klassen: new Set(),
  rassen: new Set(),
  teams: new Set(),
  mwKlasse: null,
  vertrag: null,
  disziplin: null,
  eignungAb: 0,
  attribute: new Set(),
  zustand: new Set(),
};

/** Marktwert-Klassen des Preis-Histogramms (Untergrenze inklusive, Obergrenze exklusive). */
export const MW_KLASSEN: ReadonlyArray<readonly [number, number, string]> = [
  [0, 10, "< 10"],
  [10, 20, "10–20"],
  [20, 30, "20–30"],
  [30, 45, "30–45"],
  [45, 60, "45–60"],
  [60, 9999, "60 +"],
];

/**
 * Vertragsfaecher nach Restlaufzeit. "Laeuft aus" ist die EINE Regel der App (`vertragLaeuftAus`, Restlaufzeit 0): eine 1 heisst
 * "noch eine ganze Saison" und gehoert ins naechste Fach (Test `laeuft-aus-eine-regel`).
 */
export const VERTRAG_KLASSEN: ReadonlyArray<readonly [number, string]> = [
  [0, "läuft aus"],
  [1, "nächstes Ende"],
  [2, "übernächstes Ende"],
  [3, "später"],
];

/** Beschriftung der Filter-Chips: die Saison, mit der die Verträge dieser Klasse enden („+1 Saison“ wäre eine bloße Zahl). */
export function vertragsKlasseText(klasse: number, gameState: GameState): string {
  const fest = VERTRAG_KLASSEN.find((v) => v[0] === klasse)?.[1] ?? "";
  const laufend = getCurrentSeasonNumber(gameState);
  if (laufend == null || (klasse !== 1 && klasse !== 2)) return fest;
  return bisEinschlText(laufend + klasse - (hasSeasonEndContractTickApplied(gameState) ? 0 : 1));
}

export function vertragsKlasse(restlaufzeit: number | null | undefined): number | null {
  if (restlaufzeit == null || !Number.isFinite(restlaufzeit)) return null;
  if (vertragLaeuftAus(restlaufzeit)) return 0;
  return restlaufzeit === 1 ? 1 : restlaufzeit === 2 ? 2 : 3;
}

export const ZUSTAND_FILTER: ReadonlyArray<readonly [string, string]> = [
  ["verl", "verletzt"],
  ["fit", "einsetzbar"],
  ["formauf", "Form ▲"],
  ["formab", "Form ▼"],
  ["froh", "zufrieden"],
  ["sauer", "unzufrieden"],
  ["fig", "mit Pixel-Figur"],
  ["wert", "Schnäppchen"],
];

export function passtZustand(z: SpielerZeile, key: string): boolean {
  switch (key) {
    case "verl":
      return z.verletzt;
    case "fit":
      return !z.verletzt;
    case "formauf":
      return z.formStufe >= 1;
    case "formab":
      return z.formStufe <= -1;
    case "froh": {
      const m = moralSortWert(z.moral, z.stufe);
      return m != null && m >= 60;
    }
    case "sauer": {
      const m = moralSortWert(z.moral, z.stufe);
      return m != null && m < 40;
    }
    case "fig":
      return z.hatFigur;
    case "wert":
      return z.eins >= 4 && z.ppJe10 != null && z.ppJe10 >= 5.5;
    default:
      return true;
  }
}

/** `ohne` laesst einen Filter aus, damit die Zaehler der Chips zeigen, wie viele es MIT dem Chip waeren. */
export function passtFilter(z: SpielerZeile, f: SpielerFilter, disziplinen: readonly Discipline[], ohne?: "kl" | "ra" | "team" | "mw" | "vt"): boolean {
  if (f.such) {
    const s = f.such.toLocaleLowerCase("de");
    if (!`${z.name} ${z.klasse} ${z.rasse} ${z.team?.name ?? "frei"}`.toLocaleLowerCase("de").includes(s)) return false;
  }
  if (ohne !== "kl" && f.klassen.size && !f.klassen.has(z.klasse)) return false;
  if (ohne !== "ra" && f.rassen.size && !f.rassen.has(z.rasse)) return false;
  if (ohne !== "team" && f.teams.size && !(z.team && f.teams.has(z.team.teamId))) return false;
  if (ohne !== "mw" && f.mwKlasse != null) {
    const k = MW_KLASSEN[f.mwKlasse];
    if (!k || z.mw == null || !(z.mw >= k[0] && z.mw < k[1])) return false;
  }
  if (ohne !== "vt" && f.vertrag != null && vertragsKlasse(z.rest) !== f.vertrag) return false;
  const erreicht = (feld: "d" | "at", index: number, ab: number) => {
    if (!z.spannen) return stufeAb(z[feld][index], z.stufe, ab);
    const sichtbar = zeilenSicht(z, feld, index).sort;
    return sichtbar != null && sichtbar >= ab;
  };
  if (f.disziplin != null && f.eignungAb > 0 && !erreicht("d", f.disziplin, f.eignungAb)) return false;
  void disziplinen;
  for (const i of f.attribute) {
    const [key, ab] = ATTRIBUT_SCHWELLEN[i]!;
    const idx = ATTRIBUT_SPALTEN.findIndex((a) => a.key === key);
    if (!erreicht("at", idx, ab)) return false;
  }
  for (const key of f.zustand) if (!passtZustand(z, key)) return false;
  return true;
}

/* ------------------------------------------------------------------ Streudiagramm */

export type StreuAchse = "pps" | "ppe" | "ov" | "eig";

/** Hochachse eines Punktes: exakter Wert oder (verdeckt) die Stufe als von/bis. */
export function streuHoehe(z: SpielerZeile, achse: StreuAchse, disziplin: number): { wert: number; von: number; bis: number; exakt: boolean } | null {
  if (z.spannen && (achse === "ov" || achse === "eig")) {
    const s = achse === "ov" ? zeilenSicht(z, "ov") : zeilenSicht(z, "d", disziplin);
    return s.sort == null || s.von == null || s.bis == null ? null : { wert: s.sort, von: s.von, bis: s.bis, exakt: s.exakt };
  }
  if (achse === "pps") return z.pps != null && z.eins > 0 ? { wert: z.pps, von: z.pps, bis: z.pps, exakt: true } : null;
  if (achse === "ppe") return z.ppe != null ? { wert: z.ppe, von: z.ppe, bis: z.ppe, exakt: true } : null;
  const roh = achse === "ov" ? z.ovr : z.d[disziplin];
  if (!endlich(roh)) return null;
  if (z.stufe >= 2) return { wert: roh, von: roh, bis: roh, exakt: true };
  const breite = z.stufe === 1 ? 5 : 10;
  const { von, bis } = nebelKorb(roh, breite);
  return { wert: von + breite / 2, von, bis, exakt: false };
}

export function medianVon(werte: readonly number[]): number | null {
  if (werte.length === 0) return null;
  const s = [...werte].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

export { gehaltJeSpieltag, getClassIconSrc, moralStufe, vorliebeFaktor };
