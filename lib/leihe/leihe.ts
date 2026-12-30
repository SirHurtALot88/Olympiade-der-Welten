/**
 * LEIHE MIT KAUFOPTION (KM6, 27.12., Stempel `leihe`, Doku `docs/regeln/leihe.md`). Rein, ohne node:-Importe.
 *
 * Der Leihspieler steht mit `RosterEntry.leihe` im Kader des Ausleihers: Aufstellung, Punkte, Entwicklung laufen damit ohne Sonderweg.
 * Wechseln kann er nicht (`frischVerlaengertGrund`), er sitzt auf einem Zusatzplatz (`entwicklungsKaderVon`).
 *
 * GELD: Sofort fliesst nur die Leihgebuehr. Das Gehalt teilt sich laufend: jede Gehaltssumme rechnet den Ausleiher mit seinem Anteil und
 * den Verleiher mit dem Rest (`gehaltsFaktor`). Alles geht von Kasse zu Kasse, es entsteht kein Geld.
 */
import { pronomen } from "@/lib/text/pronomen";
import { istSportinvalide, SPORTINVALIDE_TEXT } from "@/lib/alter/karriere-aus-lesen";
import { vertragslosHoechstpreis } from "@/lib/market/schnaeppchen-weiterverkauf";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import type { GameState, LeihBuch, LeiheVertrag, RosterEntry, TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import { resolveNegotiatedAnnualSalary } from "@/lib/foundation/player-economy-contract";
import { getTeamPlayerMax } from "@/lib/foundation/roster-limits";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { istJeSpieltagSaison } from "@/lib/finance/finanzen-je-spieltag";
import { merkeKlubZahlung } from "@/lib/finance/klub-zahlungen";
import { kaufOptionReserviert } from "@/lib/leihe/leihe-gehalt";
import {
  AUSLAND_LEIHE_KADER_MAX,
  auslandKasseSperre,
  auslandLeiheGehalt,
  auslandLeiheMoeglich,
  auslandVertragMitKlub,
  beendeAuslandLeiheKader,
  insAuslandVerliehen,
  kasseVon,
  leiheSicht,
  mitAusland,
  spielStufe,
  wechsleInAuslandLeihe,
  zahleVerein,
} from "@/lib/leihe/leihe-ausland";
import { istAuslandKlubId, mitAuslandKasse } from "@/lib/market/ausland-direktkauf";
import { ANGEBOT_MAX_VIELFACHES_MW, kaufReserviertGesamt, vorstandGibtAbloeseFrei } from "@/lib/market/kauf-reserve";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { bucheKlubTaten, istKiTeam, klubStufe, klubWert, type KlubTatEintrag } from "@/lib/klub/klub-beziehung";
import { geldText, spielerName, teamName } from "@/lib/klub/klub-handel-lesen";
import { istMittelFensterOffen, mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";
import { marktwertFuerId } from "@/lib/marktwert/marktwert-spielstand";
import { leiheAktivFuer } from "@/lib/resolve/leihe";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";
import { isSeasonEndPhase } from "@/lib/season/season-transition-chain";

/** Startwerte, nicht gemessen (Konzept 4.4). */
export const LEIHE_ZAHLEN = {
  /** Leihgebuehr je ganze Saison als Anteil des Marktwerts; eine halbe Saison kostet die Haelfte. */
  gebuehrAnteil: 0.08,
  gebuehrMin: 0.5,
  /** Verliehen wird, wer unter diesem Anteil der moeglichen Einsaetze liegt. */
  einsatzGrenze: 0.3,
  /** Versprochen und gehalten ab diesem Anteil: halbe Gebuehr zurueck. Unter `einsatzGrenze`: noch einmal die Gebuehr. */
  versprechenGehalten: 0.6,
  plaetze: 2,
  anteilMin: 0.5,
  /** Der Verleiher braucht ohne ihn weiter so viele eigene. */
  kaderMin: 12,
  /** Ohne jede Einsatz-Geschichte gilt: die besten so vielen nach Marktwert sind Stammspieler. */
  stamm: 8,
  /** Der Spieler sagt nur zu, wenn er beim neuen Klub unter die besten so vielen kaeme. */
  brauchtIhn: 10,
  /** Zwischen zwei Menschen: Gebühr höchstens das so-Vielfache des Listenpreises (sonst schiebt man sich Geld zu). */
  menschenGebuehrMax: 2,
} as const;
const Z = LEIHE_ZAHLEN;

export type LeiheDauer = LeiheVertrag["dauer"];
export type LeiheBedingungen = {
  verleiherTeamId: string;
  ausleiherTeamId: string;
  playerId: string;
  dauer: LeiheDauer;
  gehaltsAnteil: number;
  einsatzVersprechen: boolean;
  kaufOption: number | null;
  rueckruf: boolean;
  /** Ausgehandelte Gebuehr; ohne Angabe der Listenpreis (`listenGebuehr`). */
  gebuehr?: number;
};

/** Eine Leih-Zeile vom Gesprächstisch: Listenpreis, ohne Kaufoption und Rückruf. */
export function leiheAusPosten(verleiherTeamId: string, ausleiherTeamId: string, p: { playerId: string; dauer: LeiheDauer; gehaltsAnteil: number }): LeiheBedingungen {
  return { verleiherTeamId, ausleiherTeamId, playerId: p.playerId, dauer: p.dauer, gehaltsAnteil: p.gehaltsAnteil, einsatzVersprechen: false, kaufOption: null, rueckruf: false };
}

const runde = (wert: number) => Math.round(wert * 100) / 100;
const zehntel = (wert: number) => Math.round(wert * 10) / 10;

export function leihBuchVon(gameState: GameState): LeihBuch {
  return gameState.seasonState.leihBuch ?? { angebote: [], verlauf: [], kiLauf: [] };
}

export function mitLeihBuch(gameState: GameState, buch: LeihBuch): GameState {
  return { ...gameState, seasonState: { ...gameState.seasonState, leihBuch: buch } };
}

export function geliehene(gameState: GameState, teamId: string): RosterEntry[] {
  return gameState.rosters.filter((r) => r.teamId === teamId && r.leihe);
}

export function verliehene(gameState: GameState, teamId: string): RosterEntry[] {
  return gameState.rosters.filter((r) => r.leihe?.verleiherTeamId === teamId);
}

function gewerteteSpieltage(gameState: GameState): string[] {
  return [...new Set((gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === gameState.season.id).map((r) => r.matchdayId))];
}

/** Welches Leih-Fenster ist offen? Vor Spieltag 1 (Sommer) oder zur Winterpause; sonst keins. */
export function leiheFenster(gameState: GameState): "sommer" | "winter" | null {
  if (istMittelFensterOffen(gameState)) return "winter";
  const phase = gameState.gamePhase ?? "season_active";
  if (isSeasonEndPhase(phase)) return null;
  return gewerteteSpieltage(gameState).length === 0 && (gameState.season.currentMatchday ?? 1) <= 1 ? "sommer" : null;
}

/** Steht er bei einem Auslandsklub: seine Einsätze aus der Schnell-Wertung dieser Saison. Sonst `null`. */
function auslandEinsaetze(gameState: GameState, playerId: string): { einsaetze: number; spieltage: number } | null {
  if (!auslandVertragMitKlub(gameState, playerId)) return null;
  const w = gameState.schattenWelt?.wertung;
  if (!w || w.saison !== parseSeasonNumber(gameState.season.id)) return { einsaetze: 0, spieltage: 0 };
  return { einsaetze: w.spieler.find((z) => z[0] === playerId)?.[2] ?? 0, spieltage: w.bisSpieltag };
}

/** Spieltage mit Einsatz in den gewerteten Spieltagen dieser Saison ab dem `ab`-ten. */
export function leiheEinsaetze(gameState: GameState, playerId: string, ab = 0): { einsaetze: number; spieltage: number } {
  const auslandBild = auslandEinsaetze(gameState, playerId);
  if (auslandBild) return { einsaetze: auslandBild.einsaetze, spieltage: Math.max(0, auslandBild.spieltage - ab) };
  const spieltage = new Set(gewerteteSpieltage(gameState).slice(ab));
  const ergebnisse = new Map((gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === gameState.season.id && spieltage.has(r.matchdayId)).map((r) => [r.id, r.matchdayId] as const));
  const dabei = new Set<string>();
  for (const z of gameState.seasonState.playerDisciplinePerformances ?? []) {
    const spieltag = z.playerId === playerId ? ergebnisse.get(z.matchdayResultId) : undefined;
    if (spieltag) dabei.add(spieltag);
  }
  return { einsaetze: dabei.size, spieltage: spieltage.size };
}

/**
 * Einsatz-Anteil, nach dem sich „spielt wenig“ richtet: ab drei gewerteten Spieltagen die laufende Saison, sonst die letzte.
 * `null` = keine Geschichte (neues Spiel).
 */
export function einsatzBild(gameState: GameState, playerId: string): { einsaetze: number; von: number; wann: "diese Saison" | "letzte Saison" } | null {
  const jetzt = leiheEinsaetze(gameState, playerId);
  if (jetzt.spieltage >= 3) return { einsaetze: jetzt.einsaetze, von: jetzt.spieltage, wann: "diese Saison" };
  // Fuer Auslandsspieler gibt es keine Einsaetze der Vorsaison.
  if (auslandVertragMitKlub(gameState, playerId)) return null;
  const letzte = [...(gameState.seasonState.seasonSnapshots ?? [])].reverse().find((s) => s.seasonId !== gameState.season.id);
  if (!letzte) return null;
  const von = gameState.season.matchdayIds?.length || 10;
  const zeile = (letzte.playerPerformances ?? []).find((z) => z.playerId === playerId);
  return { einsaetze: Math.min(von, zeile?.appearances ?? 0), von, wann: "letzte Saison" };
}

/** Rang im Kader nach Marktwert (1 = bester). `dazu` rechnet einen Fremden mit. */
export function rangImKader(gameState: GameState, teamId: string, playerId: string): number {
  const wert = marktwertFuerId(gameState, playerId);
  return 1 + gameState.rosters.filter((r) => r.teamId === teamId && r.playerId !== playerId && marktwertFuerId(gameState, r.playerId) > wert).length;
}

export function spieltWenig(gameState: GameState, entry: RosterEntry): boolean {
  const bild = einsatzBild(gameState, entry.playerId);
  return bild ? bild.einsaetze / Math.max(1, bild.von) < Z.einsatzGrenze : rangImKader(gameState, entry.teamId, entry.playerId) > Z.stamm;
}

const saisonNummer = (gameState: GameState) => Number(/(\d+)\s*$/.exec(gameState.season.id)?.[1] ?? 0);

const pronomenVon = (gameState: GameState, playerId: string) => pronomen(gameState.players.find((p) => p.id === playerId));

/** Warum dieser Spieler nicht verliehen werden kann; `null` = er kann. */
export function leihbarSperre(gameState: GameState, verleiherTeamId: string, playerId: string): string | null {
  const entry = gameState.rosters.find((r) => r.playerId === playerId && r.teamId === verleiherTeamId);
  const pr = pronomenVon(gameState, playerId);
  if (!entry) return `${pr.Er} gehört nicht zu diesem Klub.`;
  if (entry.leihe) return `${pr.Er} ist selbst nur geliehen.`;
  if (entry.wechselSperre) return `${pr.Er} hat gerade verlängert.`;
  const ende = entry.contractEndSeasonNumber ?? saisonNummer(gameState) + Math.max(0, entry.contractLength - 1);
  if (ende <= saisonNummer(gameState)) return `${pr.Sein()} Vertrag läuft mit der Saison aus.`;
  const eigene = gameState.rosters.filter((r) => r.teamId === verleiherTeamId && !r.leihe).length;
  if (eigene - 1 < Z.kaderMin) return `Ohne ${pr.ihn} blieben weniger als ${Z.kaderMin} eigene Spieler.`;
  if (!spieltWenig(gameState, entry)) return `${pr.Er} spielt zu viel, um verliehen zu werden.`;
  return null;
}

export function befreundet(gameState: GameState, a: string, b: string): boolean {
  return klubStufe(klubWert(gameState, a, b)) === "befreundet";
}

/** Warum diese beiden Klubs nicht verleihen koennen; `null` = sie koennen. Von oben nach unten, in derselben Liga nur unter Freunden. */
export function leiheWegSperre(gameState: GameState, verleiher: string, ausleiher: string): string | null {
  if (verleiher === ausleiher) return "Das ist derselbe Klub.";
  if (istAuslandKlubId(verleiher) && istAuslandKlubId(ausleiher)) return "Auslandsklubs leihen nicht untereinander.";
  const von = spielStufe(gameState, verleiher);
  const zu = spielStufe(gameState, ausleiher);
  if (zu < von) return "Verliehen wird nie nach oben.";
  // Ein Auslandsklub spielt nie in unserer Liga: dort genügt dieselbe Spielklasse.
  if (zu === von && !mitAusland({ verleiherTeamId: verleiher, ausleiherTeamId: ausleiher }) && !befreundet(gameState, verleiher, ausleiher)) return "In derselben Liga leiht man nur unter Freunden.";
  return null;
}

export function ausleiherSperre(gameState: GameState, ausleiher: string, playerId: string, verleiher: string): string | null {
  if (geliehene(gameState, ausleiher).length >= Z.plaetze) return "Beide Zusatzplätze sind schon mit Geliehenen belegt.";
  const team = gameState.teams.find((t) => t.teamId === ausleiher);
  const max = istAuslandKlubId(ausleiher) ? AUSLAND_LEIHE_KADER_MAX : getTeamPlayerMax(team, gameState.teamIdentities?.find((i) => i.teamId === ausleiher)) + Z.plaetze;
  if (gameState.rosters.filter((r) => r.teamId === ausleiher).length >= max) return "Kein Zusatzplatz frei.";
  const vorher = leihBuchVon(gameState).verlauf.find((v) => v.playerId === playerId && v.ausleiherTeamId === ausleiher && v.verleiherTeamId === verleiher && v.seasonId !== gameState.season.id);
  const vorsaison = gameState.season.id.replace(/(\d+)\s*$/, String(saisonNummer(gameState) - 1));
  if (vorher?.seasonId === vorsaison) return `${pronomenVon(gameState, playerId).Er} war gerade erst dort. Nicht zweimal hintereinander zum selben Klub.`;
  return null;
}

export function gehaltVon(entry: RosterEntry): number {
  return resolveNegotiatedAnnualSalary(entry).value ?? entry.salary ?? 0;
}

export type LeiheKosten = {
  gebuehr: number;
  /** Gehalt, das der Ausleiher fuer die Leihzeit traegt. */
  gehaltAusleiher: number;
  summe: number;
  gehaltJeSaison: number;
  /** Nur ohne Gehalt je Spieltag: was am Saisonende schief abgerechnet wuerde, fliesst gleich mit (sonst 0). */
  ausgleich: number;
  /** Was der Ausleiher sofort zahlt (Gebuehr + Ausgleich; negativ: der Verleiher zahlt). */
  sofort: number;
};

/** Halbe Leihe (bis zum Winter oder ab dem Winter)? */
function halbeSaison(gameState: GameState, dauer: LeiheDauer): boolean {
  return dauer === "winter" || leiheFenster(gameState) === "winter";
}

export function listenGebuehr(gameState: GameState, playerId: string, dauer: LeiheDauer): number {
  const teil = halbeSaison(gameState, dauer) ? 0.5 : 1;
  return zehntel(Math.max(Z.gebuehrMin, Z.gebuehrAnteil * marktwertFuerId(gameState, playerId) * teil));
}

export function leiheKosten(gameState: GameState, b: Pick<LeiheBedingungen, "playerId" | "dauer" | "gehaltsAnteil" | "gebuehr">): LeiheKosten {
  const entry = gameState.rosters.find((r) => r.playerId === b.playerId);
  const gehalt = entry ? gehaltVon(entry) : 0;
  const teil = halbeSaison(gameState, b.dauer) ? 0.5 : 1;
  const gebuehr = zehntel(b.gebuehr ?? listenGebuehr(gameState, b.playerId, b.dauer));
  const gehaltAusleiher = zehntel(gehalt * teil * b.gehaltsAnteil);
  // Ohne Gehalt je Spieltag bucht erst die Saisonabrechnung, und zwar nach dem Kader am Ende: „bis zum Winter“ ginge ganz an den Verleiher,
  // „ab dem Winter“ laege eine ganze Saison beim Ausleiher.
  const ausgleich = istJeSpieltagSaison(gameState) ? 0 : b.dauer === "winter" ? gehaltAusleiher : leiheFenster(gameState) === "winter" ? runde(-gehaltAusleiher) : 0;
  return { gebuehr, gehaltAusleiher, summe: runde(gebuehr + gehaltAusleiher), gehaltJeSaison: gehalt, ausgleich, sofort: runde(gebuehr + ausgleich) };
}

/** Mindestpreis der Kaufoption: der Marktwert, auf ganze C gerundet. Gilt auch zwischen Menschen. */
export function kaufOptionMindestens(gameState: GameState, playerId: string): number {
  return Math.max(1, Math.ceil(marktwertFuerId(gameState, playerId)));
}

/** Alles, was unabhaengig von der Zusage der KI gelten muss. `null` = in Ordnung. */
export function pruefeLeihe(gameState: GameState, b: LeiheBedingungen): string | null {
  if (!leiheAktivFuer(gameState)) return "In diesem Spielstand gibt es keine Leihen.";
  if (istSportinvalide(gameState, b.playerId)) return SPORTINVALIDE_TEXT;
  const fenster = leiheFenster(gameState);
  if (!fenster) return "Leihen geht nur vor der Saison und in der Winterpause.";
  if (b.dauer === "winter" && fenster === "winter") return "In der Winterpause leiht man bis zum Saisonende.";
  if (b.dauer === "winter" && mittelSpieltagNummer(gameState) == null) return "Diese Saison hat keine Winterpause.";
  if (mitAusland(b)) {
    if (!auslandLeiheMoeglich(gameState)) return "In diesem Spielstand gibt es keine Leihen mit dem Ausland.";
    if (b.dauer !== "saisonende" || b.rueckruf) return "Mit dem Ausland geht die Leihe immer bis Saisonende.";
  }
  if (b.gebuehr != null && !(b.gebuehr >= 0)) return "Die Gebühr kann nicht negativ sein.";
  if (!(b.gehaltsAnteil >= Z.anteilMin && b.gehaltsAnteil <= 1)) return "Der Ausleiher trägt 50 bis 100 % vom Gehalt.";
  if (b.kaufOption != null) {
    if (b.dauer === "winter") return "Eine Kaufoption gibt es nur bei einer Leihe bis Saisonende.";
    // Sonst ginge ein frisch vertragslos Geholter über die Leihe doch zum Marktwert an einen KI-Klub.
    if (istKiTeam(gameState, b.ausleiherTeamId) && vertragslosHoechstpreis(gameState, { teamId: b.verleiherTeamId, playerId: b.playerId }) != null) {
      return `${pronomenVon(gameState, b.playerId).Er} kam gerade erst ablösefrei. Eine Kaufoption an einen KI-Klub geht noch nicht.`;
    }
    const min = kaufOptionMindestens(gameState, b.playerId);
    if (!(b.kaufOption >= min)) return `Die Kaufoption liegt mindestens beim Marktwert, ${geldText(min)}.`;
  }
  if (!istKiTeam(gameState, b.verleiherTeamId) && !istKiTeam(gameState, b.ausleiherTeamId)) {
    const hoechstGebuehr = zehntel(Z.menschenGebuehrMax * listenGebuehr(gameState, b.playerId, b.dauer));
    if (b.gebuehr != null && b.gebuehr > hoechstGebuehr + 1e-9) return `Unter Mitspielern ist die Gebühr höchstens ${geldText(hoechstGebuehr)}.`;
    const hoechstOption = Math.max(kaufOptionMindestens(gameState, b.playerId), Math.floor(ANGEBOT_MAX_VIELFACHES_MW * marktwertFuerId(gameState, b.playerId)));
    if (b.kaufOption != null && b.kaufOption > hoechstOption + 1e-9) return `Unter Mitspielern ist die Kaufoption höchstens ${geldText(hoechstOption)}.`;
  }
  return (
    leiheWegSperre(gameState, b.verleiherTeamId, b.ausleiherTeamId) ??
    leihbarSperre(gameState, b.verleiherTeamId, b.playerId) ??
    ausleiherSperre(gameState, b.ausleiherTeamId, b.playerId, b.verleiherTeamId) ??
    kassenSperre(gameState, b)
  );
}

function kassenSperre(gameState: GameState, b: LeiheBedingungen): string | null {
  const k = leiheKosten(gameState, b);
  const kasse = (teamId: string) => kasseVon(gameState, teamId);
  if (mitAusland(b)) {
    const teil = leiheFenster(gameState) === "winter" ? 0.5 : 1;
    const g = auslandLeiheGehalt(teil, k.gehaltJeSaison, b.gehaltsAnteil, istAuslandKlubId(b.verleiherTeamId));
    if (istAuslandKlubId(b.ausleiherTeamId)) {
      const sperre = auslandKasseSperre(gameState, b.ausleiherTeamId, k.gebuehr - g.klubKasse - g.vonUns);
      if (sperre) return sperre;
      // Unser Teil des Gehalts geht sofort mit, die Gebühr kommt dagegen.
      if (g.vonUns > k.gebuehr && kasse(b.verleiherTeamId) < g.vonUns - k.gebuehr) return `${teamName(gameState, b.verleiherTeamId)} muss seinen Gehaltsanteil sofort zahlen, dafür reicht die Kasse nicht.`;
      return null;
    }
  }
  const mensch = !istKiTeam(gameState, b.ausleiherTeamId);
  // Bei einem Menschen zählt, was für Gebote und gezogene Kaufoptionen schon festliegt, nicht doppelt.
  const frei = kasse(b.ausleiherTeamId) - (mensch ? kaufReserviertGesamt(gameState, b.ausleiherTeamId) : 0);
  if (k.sofort > 0 && frei < k.sofort) return `Dafür braucht ${teamName(gameState, b.ausleiherTeamId)} ${geldText(k.sofort)} freies Geld in der Kasse.`;
  if (mensch && k.gebuehr > 0 && !vorstandGibtAbloeseFrei(gameState, b.ausleiherTeamId, k.gebuehr)) return `Der Vorstand von ${teamName(gameState, b.ausleiherTeamId)} gibt ${geldText(k.gebuehr)} Leihgebühr nicht frei.`;
  if (k.sofort < 0 && kasse(b.verleiherTeamId) < -k.sofort) return `${teamName(gameState, b.verleiherTeamId)} muss seinen Gehaltsanteil sofort zahlen, dafür reicht die Kasse nicht.`;
  return null;
}

/** Der Spieler redet mit: er geht nur, wo er gebraucht wird. */
export function spielerWill(gameState: GameState, ausleiher: string, playerId: string): boolean {
  return rangImKader(gameState, ausleiher, playerId) <= Z.brauchtIhn;
}

function zahle(gameState: GameState, von: string, an: string, betrag: number): GameState {
  if (!betrag) return gameState;
  return { ...gameState, teams: gameState.teams.map((t) => (t.teamId === von ? { ...t, cash: runde(t.cash - betrag) } : t.teamId === an ? { ...t, cash: runde(t.cash + betrag) } : t)) };
}

/** Vollzieht eine gepruefte Leihe: Spieler wechselt den Kader, Geld fliesst. Rein. */
export function fuehreLeiheAus(gameState: GameState, b: LeiheBedingungen): GameState {
  const fenster = leiheFenster(gameState);
  const sicht = leiheSicht(leiheSicht(gameState, b.verleiherTeamId), b.ausleiherTeamId);
  const k = leiheKosten(sicht, b);
  const leihe: LeiheVertrag = {
    verleiherTeamId: b.verleiherTeamId,
    seasonId: gameState.season.id,
    dauer: b.dauer,
    gebuehr: k.gebuehr,
    gehaltsAnteil: b.gehaltsAnteil,
    einsatzVersprechen: b.einsatzVersprechen,
    kaufOption: b.dauer === "winter" ? null : b.kaufOption,
    rueckruf: b.dauer === "saisonende" && fenster === "sommer" && b.rueckruf,
    abSpieltag: gewerteteSpieltage(gameState).length,
  };
  if (mitAusland(b)) return fuehreAuslandLeiheAus(gameState, sicht, b, leihe, k);
  const s = gameState.seasonState;
  const offen = <T extends { playerId: string }>(liste: T[] | undefined) => liste?.filter((z) => z.playerId !== b.playerId);
  const stand: GameState = {
    ...gameState,
    rosters: gameState.rosters.map((r) => (r.playerId === b.playerId && r.teamId === b.verleiherTeamId ? { ...r, teamId: b.ausleiherTeamId, leihe } : r)),
    // Was noch nicht vereinbart war, endet: ein Geliehener steht nirgends zum Verkauf.
    seasonState: {
      ...s,
      ...(s.verkaufVormerkungen ? { verkaufVormerkungen: offen(s.verkaufVormerkungen) } : {}),
      ...(s.transferliste ? { transferliste: offen(s.transferliste) } : {}),
    },
  };
  let gezahlt = zahle(stand, b.ausleiherTeamId, b.verleiherTeamId, k.sofort);
  const von = { vonTeamId: b.ausleiherTeamId, anTeamId: b.verleiherTeamId, playerId: b.playerId };
  gezahlt = merkeKlubZahlung(gezahlt, { ...von, betrag: k.gebuehr, art: "leihe_gebuehr" });
  // Der Gehaltsausgleich kann in beide Richtungen laufen.
  if (k.ausgleich > 0) gezahlt = merkeKlubZahlung(gezahlt, { ...von, betrag: k.ausgleich, art: "leihe_gehaltsausgleich" });
  if (k.ausgleich < 0) gezahlt = merkeKlubZahlung(gezahlt, { vonTeamId: b.verleiherTeamId, anTeamId: b.ausleiherTeamId, playerId: b.playerId, betrag: -k.ausgleich, art: "leihe_gehaltsausgleich" });
  return gezahlt;
}

/** Wie `fuehreLeiheAus`, mit einem Auslandsklub auf einer Seite: Gebühr, und sein Teil des Gehalts wird gleich geregelt (`auslandLeiheGehalt`). */
function fuehreAuslandLeiheAus(gameState: GameState, sicht: GameState, b: LeiheBedingungen, leihe: LeiheVertrag, k: LeiheKosten): GameState {
  const verleiherAusland = istAuslandKlubId(b.verleiherTeamId);
  const g = auslandLeiheGehalt(leiheFenster(gameState) === "winter" ? 0.5 : 1, k.gehaltJeSaison, b.gehaltsAnteil, verleiherAusland);
  const klubId = verleiherAusland ? b.verleiherTeamId : b.ausleiherTeamId;
  let stand = wechsleInAuslandLeihe(gameState, sicht, b.playerId, b.verleiherTeamId, b.ausleiherTeamId, leihe);
  const offen = <T extends { playerId: string }>(liste: T[] | undefined) => liste?.filter((z) => z.playerId !== b.playerId);
  const s = stand.seasonState;
  stand = { ...stand, seasonState: { ...s, ...(s.verkaufVormerkungen ? { verkaufVormerkungen: offen(s.verkaufVormerkungen) } : {}), ...(s.transferliste ? { transferliste: offen(s.transferliste) } : {}) } };
  stand = zahleVerein(stand, b.ausleiherTeamId, b.verleiherTeamId, k.gebuehr);
  stand = merkeKlubZahlung(stand, { vonTeamId: b.ausleiherTeamId, anTeamId: b.verleiherTeamId, playerId: b.playerId, betrag: k.gebuehr, art: "leihe_gebuehr" });
  if (g.vonUns > 0) {
    stand = zahleVerein(stand, b.verleiherTeamId, klubId, g.vonUns);
    stand = merkeKlubZahlung(stand, { vonTeamId: b.verleiherTeamId, anTeamId: klubId, playerId: b.playerId, betrag: g.vonUns, art: "leihe_gehaltsausgleich" });
  }
  return mitAuslandKasse(stand, new Map([[klubId, g.klubKasse]]));
}

/** Warum die Kaufoption gerade nicht gezogen werden kann; `null` = sie kann. */
export function kaufOptionSperre(gameState: GameState, entry: RosterEntry): string | null {
  const l = entry.leihe;
  if (!l?.kaufOption) return "Es gibt keine Kaufoption.";
  if (istSportinvalide(gameState, entry.playerId)) return SPORTINVALIDE_TEXT;
  if (!isSeasonEndPhase(gameState.gamePhase ?? "season_active")) return "Die Kaufoption zieht man nach dem letzten Spieltag.";
  const e = leiheEinsaetze(gameState, entry.playerId, l.abSpieltag);
  if (e.spieltage > 0 && e.einsaetze / e.spieltage < 0.5) {
    const pr = pronomenVon(gameState, entry.playerId);
    return `${pr.Er} will nicht bleiben: ${pr.er} hat zu selten gespielt.`;
  }
  const kasse = gameState.teams.find((t) => t.teamId === entry.teamId)?.cash ?? 0;
  // Beim Ziehen durch einen Menschen zählen Reserviertes und Vorstand; beim Vollzug (schon gezogen) nur noch die Kasse.
  const zieht = !l.optionGezogen && !istKiTeam(gameState, entry.teamId);
  if (kasse - (zieht ? kaufReserviertGesamt(gameState, entry.teamId) : 0) < l.kaufOption) return `Dafür fehlt Geld: ${geldText(l.kaufOption)}.`;
  if (zieht && !vorstandGibtAbloeseFrei(gameState, entry.teamId, l.kaufOption + kaufOptionReserviert(gameState.rosters, entry.teamId))) return `Der Vorstand gibt ${geldText(l.kaufOption)} dafür nicht frei.`;
  const max = getTeamPlayerMax(gameState.teams.find((t) => t.teamId === entry.teamId), gameState.teamIdentities?.find((i) => i.teamId === entry.teamId));
  const eigene = gameState.rosters.filter((r) => r.teamId === entry.teamId && !r.leihe).length;
  const alter = alterVonSpieler(gameState, entry.playerId);
  if (eigene >= max + (typeof alter === "number" && alter <= 23 ? Z.plaetze : 0)) return "Kein Kaderplatz frei.";
  return null;
}

/** Ein Mensch zieht die Kaufoption; vollzogen wird beim Saisonwechsel. */
export function zieheKaufOption(gameState: GameState, teamId: string, playerId: string): { ok: true; gameState: GameState } | { ok: false; grund: string } {
  const entry = gameState.rosters.find((r) => r.playerId === playerId && r.teamId === teamId && r.leihe);
  if (!entry) return { ok: false, grund: `${pronomenVon(gameState, playerId).Er} ist nicht bei dir ausgeliehen.` };
  const grund = kaufOptionSperre(gameState, entry);
  if (grund) return { ok: false, grund };
  return { ok: true, gameState: { ...gameState, rosters: gameState.rosters.map((r) => (r === entry ? { ...r, leihe: { ...entry.leihe!, optionGezogen: true } } : r)) } };
}

/** Die KI zieht, wenn er oft gespielt hat, seinen Preis wert ist und das Geld locker reicht. */
function kiZiehtOption(gameState: GameState, entry: RosterEntry): boolean {
  const l = entry.leihe!;
  const ausland = istAuslandKlubId(entry.teamId);
  if (!l.kaufOption || !(ausland || (istKiTeam(gameState, entry.teamId) && !kaufOptionSperre(gameState, entry)))) return false;
  const e = leiheEinsaetze(gameState, entry.playerId, l.abSpieltag);
  const kasse = kasseVon(gameState, entry.teamId);
  return e.spieltage > 0 && e.einsaetze / e.spieltage >= Z.versprechenGehalten && marktwertFuerId(gameState, entry.playerId) >= l.kaufOption && kasse >= l.kaufOption * 1.5;
}

/** Beendet eine Leihe: Versprechen abrechnen, dann zurueck oder (Kaufoption) fest zum Ausleiher. */
function beende(gameState: GameState, entry: RosterEntry, taten: KlubTatEintrag[]): GameState {
  const l = entry.leihe!;
  const e = leiheEinsaetze(gameState, entry.playerId, l.seasonId === gameState.season.id ? l.abSpieltag : 0);
  const anteil = e.spieltage > 0 ? e.einsaetze / e.spieltage : null;
  const gekauft = Boolean(l.kaufOption) && l.seasonId === gameState.season.id && (l.optionGezogen ? !kaufOptionSperre(gameState, entry) : kiZiehtOption(gameState, entry));
  let stand = gameState;
  const auslandLeihe = mitAusland({ verleiherTeamId: l.verleiherTeamId, ausleiherTeamId: entry.teamId });
  if (l.einsatzVersprechen && anteil != null) {
    const zurueck = anteil >= Z.versprechenGehalten ? { von: l.verleiherTeamId, an: entry.teamId, betrag: runde(l.gebuehr / 2) } : anteil < Z.einsatzGrenze ? { von: entry.teamId, an: l.verleiherTeamId, betrag: l.gebuehr } : null;
    if (zurueck) {
      stand = merkeKlubZahlung(zahleVerein(stand, zurueck.von, zurueck.an, zurueck.betrag), { vonTeamId: zurueck.von, anTeamId: zurueck.an, betrag: zurueck.betrag, art: "leihe_versprechen", playerId: entry.playerId });
    }
  }
  const tatId = `leihe:${l.seasonId}:${l.abSpieltag}:${entry.playerId}`;
  if (!auslandLeihe && anteil != null && e.spieltage >= 3 && anteil >= Z.versprechenGehalten) taten.push({ id: tatId, tat: "leihe_genutzt", werTeamId: l.verleiherTeamId, gegenTeamId: entry.teamId, playerId: entry.playerId });
  if (!auslandLeihe && anteil === 0 && e.spieltage >= 3) taten.push({ id: tatId, tat: "leihe_sitzen", werTeamId: l.verleiherTeamId, gegenTeamId: entry.teamId, playerId: entry.playerId });

  if (auslandLeihe) {
    stand = beendeAuslandLeiheKader(stand, entry, gekauft, gehaltVon(entry));
  } else {
    const { leihe: _weg, ...ohne } = entry;
    const neu: RosterEntry = gekauft ? { ...ohne, purchasePrice: l.kaufOption } : { ...ohne, teamId: l.verleiherTeamId };
    stand = { ...stand, rosters: stand.rosters.map((r) => (r.id === entry.id && r.playerId === entry.playerId ? neu : r)) };
  }
  if (gekauft) {
    stand = zahleVerein(stand, entry.teamId, l.verleiherTeamId, l.kaufOption!);
    stand = merkeKlubZahlung(stand, { vonTeamId: entry.teamId, anTeamId: l.verleiherTeamId, betrag: l.kaufOption!, art: "leihe_kaufoption", playerId: entry.playerId });
    const eintrag: TransferHistoryEntry = {
      id: `leihkauf-${stand.season.id}-${entry.playerId}`,
      playerId: entry.playerId,
      playerName: spielerName(stand, entry.playerId),
      seasonId: stand.season.id,
      seasonLabel: stand.season.name,
      source: "leihe_kaufoption",
      transferType: "buy",
      fromTeamId: l.verleiherTeamId,
      toTeamId: entry.teamId,
      fee: l.kaufOption!,
      salary: gehaltVon(entry),
      marketValue: marktwertFuerId(stand, entry.playerId),
      remainingContractLength: entry.contractLength,
      happenedAt: new Date().toISOString(),
    };
    stand = { ...stand, transferHistory: [eintrag, ...stand.transferHistory] };
  }
  const buch = leihBuchVon(stand);
  return mitLeihBuch(stand, {
    ...buch,
    verlauf: [...buch.verlauf, { playerId: entry.playerId, verleiherTeamId: l.verleiherTeamId, ausleiherTeamId: entry.teamId, seasonId: l.seasonId, ende: gekauft ? "gekauft" as const : "zurueck" as const, einsaetze: e.einsaetze, spieltage: e.spieltage }].slice(-200),
  });
}

function beendeWo(gameState: GameState, trifft: (entry: RosterEntry) => boolean): GameState {
  const faellig = [...gameState.rosters, ...insAuslandVerliehen(gameState)].filter((r) => r.leihe && trifft(r));
  if (faellig.length === 0) return gameState;
  const taten: KlubTatEintrag[] = [];
  const stand = faellig.reduce((s, entry) => beende(s, entry, taten), gameState);
  return taten.length ? bucheKlubTaten(stand, taten) : stand;
}

/**
 * Nach einem Spieltag bzw. beim Laden in die neue Saison: „bis zum Winter“ endet, sobald die Hinrunde gewertet ist; Leihen einer alten Saison
 * sind vorbei. Rein, ohne faellige Leihe dieselbe Referenz. Laeuft auch bei abgeschalteter Regel, damit keine Leihe haengen bleibt.
 */
export function beendeFaelligeLeihen(gameState: GameState): GameState {
  const mitte = mittelSpieltagNummer(gameState);
  const gewertet = gewerteteSpieltage(gameState).length;
  return beendeWo(gameState, (r) => r.leihe!.seasonId !== gameState.season.id || (r.leihe!.dauer === "winter" && mitte != null && gewertet >= mitte));
}

/** Saisonende (vor den Vertraegen, nach der Abrechnung): alle Leihen enden, gezogene Kaufoptionen werden vollzogen. */
export function beendeLeihenZumSaisonende(gameState: GameState): GameState {
  return beendeWo(gameState, () => true);
}

/** Rueckruf durch den Verleiher: nur in der Winterpause und nur, wenn vereinbart. */
export function ruefeZurueck(gameState: GameState, teamId: string, playerId: string): { ok: true; gameState: GameState } | { ok: false; grund: string } {
  const entry = gameState.rosters.find((r) => r.playerId === playerId && r.leihe?.verleiherTeamId === teamId);
  if (!entry) return { ok: false, grund: `${pronomenVon(gameState, playerId).Er} ist nicht von dir verliehen.` };
  if (!entry.leihe!.rueckruf) return { ok: false, grund: "Ein Rückruf war nicht vereinbart." };
  if (leiheFenster(gameState) !== "winter") return { ok: false, grund: "Zurückrufen geht nur in der Winterpause." };
  return { ok: true, gameState: beendeWo(gameState, (r) => r.playerId === playerId) };
}

/** Darf ein Mensch mit diesem Klub eine Leihe unter Menschen abschliessen? Ein delegiertes Team nicht. */
export function leiheUnterMenschenErlaubt(gameState: GameState, teamId: string): boolean {
  return !isBereichDelegiert(getTeamControlSettings(gameState, teamId), "transfers");
}
