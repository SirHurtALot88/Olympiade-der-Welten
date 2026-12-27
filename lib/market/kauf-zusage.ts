/**
 * KAUF-ZUSAGE (Chris 22.12., Stempel `seasonState.kaufZusage`, Doku `docs/regeln/kauf-zusage.md`).
 *
 * Ein Vertragsloser wird auch bei geschlossenem Fenster ganz normal verhandelt. Mit der Einigung stehen Ablöse und Gehalt fest und er ist
 * vergeben; er kommt im nächsten Fenster (Saisonmitte, Saisonwechsel). Gespeichert wird die Einigung an der Kauf-Vormerkung (`zusage`).
 *
 * Browser-tauglich: keine Abhängigkeit auf die Dienste, die kaufen.
 */
import type { VertragsPunkteWahl } from "@/lib/contracts/vertrags-punkte";
import { offeneVorabPlaene } from "@/lib/finance/transfer-geld-vorab";
import type { ContractShape, GameState, KaufZusageKonditionen } from "@/lib/data/olyDataTypes";
import { kaderAmWechselAktiv, kaderBewegungenFuer, kiEntscheidetAbgabe } from "@/lib/market/erwarteter-kader";
import { vermittlerBieterAktivFuer } from "@/lib/resolve/vermittler-bieter";
import { mittelSpieltagNummer, transferMitteAktiv } from "@/lib/market/transfer-mitte-fenster";
import { wechselFensterLiegtVoraus } from "@/lib/market/transfer-wechsel-fenster";
import { isTransferBuyPhaseOpen } from "@/lib/market/transfer-window-policy";
import { transferImmerAktiv } from "@/lib/market/vormerk-regel";
import type { TransfermarktBuyPreview } from "@/lib/market/transfermarkt-buy-service";
import { kaufZusageFuer } from "@/lib/resolve/kauf-zusage";

export type { KaufZusageKonditionen };

/** Die Konditionen vom Verhandlungstisch, die der Server für die Einigung nachrechnet. */
export type ZusageVertrag = {
  contractLength?: number;
  contractShape?: ContractShape;
  offeredSalary?: number;
  marketingKlausel?: number | null;
  handgeldAufschlag?: number;
  vertragsPunkte?: VertragsPunkteWahl | null;
};

/** Sperrgrund im Kaufweg: ein anderes Team hat sich mit ihm schon geeinigt. */
export const ZUGESAGT_ANDERSWO_GRUND = "player_zugesagt_anderswo";

/** Anfang der Verlaufs-Kennung einer geplatzten Einigung; danach `<saison>--<team>--<spieler>-<zeit>`. Das Postfach liest sie. */
export const ZUSAGE_GEPLATZT_KENNUNG = "kaufzusage-geplatzt-";

type Vormerkung = NonNullable<GameState["seasonState"]["kaufVormerkungen"]>[number];

/** Welches Kauffenster führt eine Vormerkung von jetzt an als nächstes aus? `null`: keines mehr in dieser Saison. */
export type NaechstesKaufFenster = "mitte" | "wechsel";

export function kaufZusageAktiv(gameState: GameState): boolean {
  return kaufZusageFuer(gameState, gameState.matchdayState?.matchdayId ?? null) === "neu" && transferImmerAktiv(gameState);
}

/** Liegt das Fenster zur Saisonmitte dieser Saison noch vor uns (Spieltag 1 bis Hälfte, Fenster noch nicht offen)? */
export function mittelFensterLiegtVoraus(gameState: GameState): boolean {
  const mitte = mittelSpieltagNummer(gameState);
  if (mitte == null) return false;
  if ((gameState.gamePhase ?? "season_active") !== "season_active") return false;
  return (gameState.season.currentMatchday ?? 1) <= mitte;
}

/** Das nächste Fenster, in dem eine jetzt gemachte Kauf-Vormerkung ausgeführt würde (`null`: keines, oder gerade offen). */
export function naechstesKaufFenster(gameState: GameState): NaechstesKaufFenster | null {
  if (mittelFensterLiegtVoraus(gameState) && transferMitteAktiv(gameState)) return "mitte";
  if (wechselFensterLiegtVoraus(gameState)) return "wechsel";
  return null;
}

/** Kann man sich jetzt für später einigen? Fenster, in dem er käme, plus der Spieltag, nach dem es öffnet (nur Saisonmitte). */
export function zusageFensterLage(gameState: GameState): { fenster: NaechstesKaufFenster; nachSpieltag: number | null } | null {
  if (!kaufZusageAktiv(gameState) || isTransferBuyPhaseOpen(gameState)) return null;
  const fenster = naechstesKaufFenster(gameState);
  if (!fenster) return null;
  return { fenster, nachSpieltag: fenster === "mitte" ? mittelSpieltagNummer(gameState) : null };
}

/** „Er kommt zur Saisonmitte, nach Spieltag 10.“ (`er` = Pronomen des Spielers, groß). */
export function zusageWannSatz(er: string, lage: { fenster: NaechstesKaufFenster; nachSpieltag: number | null }): string {
  if (lage.fenster === "wechsel") return `${er} kommt zum Saisonwechsel.`;
  return lage.nachSpieltag != null ? `${er} kommt zur Saisonmitte, nach Spieltag ${lage.nachSpieltag}.` : `${er} kommt zur Saisonmitte.`;
}

/** Was die Kaufvorschau als Einigung festhält (gezeigt = gebucht); `null`, wenn die Verhandlung noch nicht steht. */
export function zusageAusVorschau(preview: TransfermarktBuyPreview): KaufZusageKonditionen | null {
  const gehalt = preview.gehaltMitKlausel ?? preview.offeredSalary ?? preview.salary;
  if (!preview.canBuy || preview.purchasePrice == null || gehalt == null || preview.contractLength == null || !preview.contractShape) return null;
  const jahre = (preview.yearlySalarySchedule ?? []).map((jahr) => jahr.salary);
  return {
    abloese: preview.purchasePrice,
    gehalt,
    jahresGehaelter: jahre.length ? jahre : Array.from({ length: preview.contractLength }, () => gehalt),
    laufzeit: preview.contractLength,
    form: preview.contractShape,
    klausel: preview.klausel && !preview.klausel.teamSatz ? preview.klausel.gewaehlt : null,
    handgeld: preview.handgeld ?? null,
    ...(preview.vertragsPunkte ? { punkte: preview.vertragsPunkte.wahl } : {}),
  };
}

/** Alle laufenden Zusagen dieser Saison. */
function zusagen(gameState: GameState): Vormerkung[] {
  return (gameState.seasonState.kaufVormerkungen ?? []).filter((eintrag) => eintrag.zusage != null && eintrag.seasonId === gameState.season.id);
}

export function zusageVon(gameState: GameState, teamId: string, playerId: string): KaufZusageKonditionen | null {
  return zusagen(gameState).find((eintrag) => eintrag.teamId === teamId && eintrag.playerId === playerId)?.zusage ?? null;
}

/** Hat sich ein ANDERES Team schon mit ihm geeinigt? */
export function zugesagtAnderswo(gameState: GameState, teamId: string, playerId: string): boolean {
  return zusagen(gameState).some((eintrag) => eintrag.playerId === playerId && eintrag.teamId !== teamId);
}

/** Spieler mit Einigung (egal mit wem): sie sind nicht mehr frei. */
export function zugesagteSpieler(gameState: Partial<Pick<GameState, "seasonState">>): Set<string> {
  return new Set((gameState.seasonState?.kaufVormerkungen ?? []).filter((eintrag) => eintrag.zusage != null).map((eintrag) => eintrag.playerId));
}

export type ZusagenReserviert = {
  /** Ablöse plus Handgeld: so viel Kasse ist festgehalten. */
  kasse: number;
  abloese: number;
  /** Gehalt des ersten Vertragsjahres, gegen den Gehaltstopf. */
  gehalt: number;
  /** Zahl der zugesagten Neuzugänge. */
  kader: number;
};

const r2 = (wert: number) => Math.round(wert * 100) / 100;

/** Was die Zusagen eines Teams schon binden. `ohnePlayerId`: die Zusage für diesen Spieler zählt nicht (ihr eigener Kauf). */
export function zusagenReserviert(gameState: GameState, teamId: string, ohnePlayerId?: string | null): ZusagenReserviert {
  const summe: ZusagenReserviert = { kasse: 0, abloese: 0, gehalt: 0, kader: 0 };
  for (const eintrag of zusagen(gameState)) {
    if (eintrag.teamId !== teamId || eintrag.playerId === ohnePlayerId) continue;
    const zusage = eintrag.zusage!;
    summe.abloese += zusage.abloese;
    summe.kasse += zusage.abloese + (zusage.handgeld?.betrag ?? 0);
    summe.gehalt += zusage.jahresGehaelter[0] ?? zusage.gehalt;
    summe.kader += 1;
  }
  // TRANSFER_GELD_SOFORT: ein bezahlter, noch nicht gebuchter Wechsel haelt beim Kaeufer Restabloese, Handgeld, Gehalt und Kaderplatz fest.
  for (const plan of offeneVorabPlaene(gameState)) {
    const gebunden = plan.vorab!.gebunden;
    if (!gebunden || plan.kaeuferTeamId !== teamId || plan.playerId === ohnePlayerId) continue;
    summe.abloese += gebunden.abloese;
    summe.kasse += gebunden.abloese + gebunden.handgeld;
    summe.gehalt += gebunden.gehalt;
    summe.kader += gebunden.kader;
  }
  return { kasse: r2(summe.kasse), abloese: r2(summe.abloese), gehalt: r2(summe.gehalt), kader: summe.kader };
}

/**
 * HANDSCHLAG (Stempel `vermittlerBieter`): angenommene, noch nicht gebuchte Käufe eines KI-Klubs halten ihren Platz frei. Tausch zählt nicht
 * (der Kader bleibt gleich), schon Bezahltes steht in `zusagenReserviert`.
 */
function kiHandschlagKaeufe(gameState: GameState, teamId: string, ohnePlayerId: string): number {
  if (!vermittlerBieterAktivFuer(gameState) || !kiEntscheidetAbgabe(gameState, teamId)) return 0;
  const bezahlt = new Set(offeneVorabPlaene(gameState).filter((p) => p.kaeuferTeamId === teamId && p.vorab!.gebunden).map((p) => p.playerId));
  const imKader = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  return new Set(
    (gameState.seasonState.angebote ?? [])
      .filter((a) => a.seasonId === gameState.season.id && a.kaeuferTeamId === teamId && a.status === "angenommen" && !a.tauschAbgangPlayerId)
      .map((a) => a.playerId)
      .filter((id) => id !== ohnePlayerId && !bezahlt.has(id) && !imKader.has(id)),
  ).size;
}

/**
 * Kadergröße, gegen die ein weiterer Kauf geprüft wird: Kader plus zugesagte Neuzugänge, abzüglich vorgemerkter Verkäufe (die laufen im
 * Fenster zuerst). `fuerFenster`: die neue Einigung läuft selbst erst im Fenster, dann zählen die Verkäufe auch ohne andere Zusagen.
 */
export function kaderMitZusagen(
  gameState: GameState,
  teamId: string,
  kader: number,
  ohnePlayerId: string,
  fuerFenster: boolean,
  /** Beim Ausführen der Angebote selbst: dort entscheidet die Reihenfolge, die Einigungen zählen nicht gegeneinander. */
  opts: { ohneHandschlaege?: boolean } = {},
): number {
  // KADER_AM_WECHSEL (22.12.): laeuft die Einigung erst im Fenster, zaehlt alles Zugesagte (auch angenommene Angebote, Auslandsverkaeufe, Vorvertraege).
  // Blosse Kauf-Vormerkungen ohne Einigung halten weiter keinen Platz frei.
  if (fuerFenster && kaderAmWechselAktiv(gameState)) {
    const bewegungen = kaderBewegungenFuer(gameState, teamId);
    const nurVorgemerkt = new Set((gameState.seasonState.kaufVormerkungen ?? []).filter((v) => v.teamId === teamId && !v.zusage).map((v) => v.playerId));
    const zugaenge = new Set(bewegungen.zugaenge.filter((id) => id !== ohnePlayerId && !nurVorgemerkt.has(id)));
    return Math.max(0, kader + zugaenge.size - new Set(bewegungen.abgaenge).size);
  }
  const zugesagt = zusagenReserviert(gameState, teamId, ohnePlayerId).kader + (opts.ohneHandschlaege ? 0 : kiHandschlagKaeufe(gameState, teamId, ohnePlayerId));
  if (zugesagt === 0 && !fuerFenster) return kader;
  const verkaeufe = (gameState.seasonState.verkaufVormerkungen ?? []).filter((v) => v.teamId === teamId && !v.vermittler).length;
  const netto = kader + zugesagt - verkaeufe;
  return fuerFenster ? Math.max(0, netto) : Math.max(kader, netto);
}
