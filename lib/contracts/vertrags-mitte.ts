/**
 * VERTRAGS-MITTE (Stempel `vertragsMitte`, Chris 23.12., Doku `docs/regeln/vertrags-mitte.md`): WANN die KI ueber auslaufende Vertraege entscheidet und
 * WAS sie mit denen tut, die sie nicht verlaengert: erst auf die Transferliste, der Spielervermittler nur als letzter Ausweg am Ende des Mitte-Fensters.
 * Das Verlaengern selbst bleibt in `ki-verlaengerung-in-saison.ts`.
 */
import { KADER_AUSBLICK } from "@/lib/contracts/kader-ausblick";
import { ersatzGeldSicher, inVerkaufsNot, KADER_ERSATZ_ZAHLEN, kaderSparkurs } from "@/lib/contracts/kader-ersatz";
import { kaderErsatzAktivFuer } from "@/lib/resolve/kader-ersatz";
import { jahresRahmenFuer } from "@/lib/contracts/kader-sicherung-verlaengerung";
import { handgeldFuerKauf } from "@/lib/contracts/handgeld-spielstand";
import { gehaltsgeldFuer } from "@/lib/finance/gehaltsgeld";
import { LAUFZEIT_PLAN } from "@/lib/contracts/laufzeit-plan";
import { kiLaufzeitPlanFuerVerlaengerung } from "@/lib/contracts/laufzeit-plan-spielstand";
import { abgabeMerker, type AbgabeMerker } from "@/lib/contracts/vertrags-mitte-merker";
import { gesamtSpieltage, gespielteSpieltage } from "@/lib/contracts/verlaengerung-in-saison";
import type { GameState, Player, RosterEntry } from "@/lib/data/olyDataTypes";
import { zugesagteSpieler } from "@/lib/market/kauf-zusage";
import { listenKaderFrei, listenKaderGroesse, zugesagteAbgaenge } from "@/lib/market/ki-markt-annahme";
import { isTransferSellPhaseOpen } from "@/lib/market/transfer-window-policy";
import { steuertKiTeam } from "@/lib/market/transferliste";
import { fuehreVerkaufsVormerkungenAus } from "@/lib/market/verkauf-vormerkung";
import type { PersistenceService } from "@/lib/persistence/types";
import { vertragsMitteAktivFuer } from "@/lib/resolve/vertrags-mitte";
import { getSoldPlayerSeasonBan } from "@/lib/market/transfer-sold-cooldown";
import { istUnverkaeuflich } from "@/lib/market/unverkaeuflich";
import { bucheVermittler, vermittlerAktiv, vermittlerAngebotFuer } from "@/lib/market/spielervermittler";
import { vereinslosKaufpreis } from "@/lib/market/vereinslos-kaufpreis";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { kaderSicherungAktivFuer } from "@/lib/resolve/kader-sicherung";
import { klubWissenFuer } from "@/lib/scouting/klub-wissen";

export const VERTRAGS_MITTE = {
  /** Kaderplaetze nach Marktwert, die frueh drankommen (die Leistungstraeger des Laufzeit-Plans). */
  STERN_RANG: 6,
  /** Fenster der fruehen Pruefung als Anteil der Spieltage (bei 20: Spieltag 4 bis 6, „nach ein paar Disziplinen“). */
  STERN_VON: 0.2,
  STERN_BIS: 0.3,
  /** Alle anderen folgen nach den Sternen bis hier (bei 20: Spieltag 7 bis 9): vor der Mitte auf der Liste, nicht alles an einem Spieltagsabschluss. */
  REST_BIS: 0.45,
  /** Ersatz muss mindestens so viel Marktwert haben (Anteil am Abgang): bei den Leistungstraegern mehr. */
  ERSATZ_MW_KERN: 0.75,
  ERSATZ_MW_REST: 0.5,
  /** Ergaenzungsspieler gehen erst, wenn der freie Ersatz mindestens so viel Marktwert hat wie sie. */
  ERSATZ_MW_BESSER: 1,
  /** Ersatz darf hoechstens so viel mehr Gehalt verlangen als der Abgang heute bekommt. */
  ERSATZ_GEHALT_FAKTOR: 1.25,
} as const;

/** Der Spieltag (Zahl gebuchter Spieltage), an dem endgueltig entschieden wird: die Saisonmitte, direkt vor dem Fenster. */
export function entscheidungsSpieltag(gesamt: number): number {
  return Math.max(2, Math.floor(gesamt / 2));
}

/** Der Spieltag nach dem Fenster: wer noch da ist und bleiben soll, wird jetzt verlaengert. */
export function nachleseSpieltag(gesamt: number): number {
  return entscheidungsSpieltag(gesamt) + 1;
}

/**
 * Ergaenzungsspieler (Chris 23.12.: „welche Spieler sind nicht so wichtig, damit ich die Flexibilitaet habe“): ab Kaderplatz `STAMM_RANG + 1`, echte
 * Talente ausgenommen. Sie werden bis zur Mitte angeboten statt verlaengert.
 */
export function istErgaenzung(gameState: GameState, teamId: string, playerId: string, rang: number): boolean {
  return rang > LAUFZEIT_PLAN.STAMM_RANG && kiLaufzeitPlanFuerVerlaengerung(gameState, teamId, playerId)?.band.rolle !== "talent";
}

/**
 * Gelten die Fristen in DIESER Saison? Ein laufendes Spiel, das die Regel erst nach der Saisonmitte bekommt, verlaengert bis zur naechsten Saison wie bisher:
 * sonst fielen seine spaeteren Pruefungen ersatzlos weg.
 */
export function vertragsMitteFristenGelten(gameState: GameState): boolean {
  const entscheidung = entscheidungsSpieltag(gesamtSpieltage(gameState));
  return vertragsMitteAktivFuer(gameState, gameState.season.matchdayIds?.[entscheidung - 1] ?? null);
}

/** Ist sein Abgang schon vereinbart (angenommenes Angebot, Zusage, Vormerkung)? Dann wird nicht mehr verlaengert. */
export function verkaufVereinbart(gameState: GameState, playerId: string): boolean {
  const angenommen = (a: { seasonId: string; playerId: string; status: string }) => a.seasonId === gameState.season.id && a.playerId === playerId && a.status === "angenommen";
  return (
    (gameState.seasonState.angebote ?? []).some(angenommen) ||
    (gameState.seasonState.auslandsAngebotListe ?? []).some(angenommen) ||
    (gameState.seasonState.verkaufVormerkungen ?? []).some((v) => v.playerId === playerId) ||
    zugesagteSpieler(gameState).has(playerId)
  );
}

/** Erste Pruefung je Spieler: Sterne frueh, alle anderen kurz danach. `rang` 1 = hoechster Marktwert im Kader. */
export function pruefSpieltagBisMitte(rang: number, kaderGroesse: number, gesamt: number): number {
  const mitte = entscheidungsSpieltag(gesamt);
  const von = Math.min(mitte, Math.max(2, Math.round(gesamt * VERTRAGS_MITTE.STERN_VON)));
  const sternBis = Math.min(mitte, Math.max(von, Math.round(gesamt * VERTRAGS_MITTE.STERN_BIS)));
  if (rang <= VERTRAGS_MITTE.STERN_RANG) {
    const platz = (Math.max(1, rang) - 1) / VERTRAGS_MITTE.STERN_RANG;
    return von + Math.floor(platz * (sternBis - von + 1));
  }
  const restVon = Math.min(mitte, sternBis + 1);
  const restBis = Math.min(mitte, Math.max(restVon, Math.round(gesamt * VERTRAGS_MITTE.REST_BIS)));
  const uebrige = Math.max(1, kaderGroesse - VERTRAGS_MITTE.STERN_RANG, rang - VERTRAGS_MITTE.STERN_RANG);
  const platz = (rang - VERTRAGS_MITTE.STERN_RANG - 1) / uebrige;
  return restVon + Math.floor(platz * (restBis - restVon + 1));
}

export type VerkaufsUrteil =
  | { verkaufen: true; gameState: GameState; erloes: number; ersatzId: string }
  | { verkaufen: false; warum: "kein_vermittler" | "nicht_verkaeuflich" | "klub_haelt_ihn" | "kader" | "kein_ersatz" | "lohnt_nicht" | "vermittler" };

/** Was die Vertragszeile der KI ueber einen nicht verlaengerten Spieler sagt. */
export type VerkaufsFall = AbgabeMerker;

export const UEBER_GEHALTSBUDGET = "vorstand_gehaltsbudget_nicht_freigegeben";

/**
 * Die KI verlaengert sich nicht weiter ueber ihr Gehaltsbudget: eine Erhoehung geht nur, solange die Gehaltssumme danach hoechstens das Budget erreicht
 * oder nicht hoeher ist als vor den Verlaengerungen dieser Saison (billigere Unterschriften schaffen Platz). Gleich oder billiger geht immer.
 * Das ist eine Entscheidung des KI-Klubs, keine Sperre: der Mensch verlaengert wie bisher.
 */
export function sprengtGehaltsbudget(gameState: GameState, teamId: string, altesGehalt: number, neuesGehalt: number): boolean {
  const erhoehung = neuesGehalt - altesGehalt;
  if (!(erhoehung > 0.005)) return false;
  const geld = gehaltsgeldFuer(gameState, teamId);
  if (!geld.gedeckelt) return false;
  // KADER_ERSATZ, Notbremse: im Sparkurs nur 90 % des Budgets, ohne den Ausgleich ueber den Stand vor den Verlaengerungen.
  if (kaderSparkurs(gameState, teamId)) return geld.gebunden + erhoehung > geld.budget * KADER_ERSATZ_ZAHLEN.sparkursGehalt + 0.005;
  const vorher = gameState.rosters
    .filter((r) => r.teamId === teamId)
    .reduce((s, r) => s + (r.inSaisonVerlaengerung?.seasonId === gameState.season.id ? r.inSaisonVerlaengerung.altesGehalt : (r.salary ?? 0)), 0);
  return geld.gebunden + erhoehung > Math.max(geld.budget, vorher) + 0.005;
}

/**
 * Fehlt nur die Kasse und geht die Jahresrechnung auf, haelt der Klub ihn (`kader-sicherung.md` verlaengert dann am Saisonende). Er kommt dann weder
 * auf die Liste noch zum Vermittler.
 */
export function klubHaeltIhn(gameState: GameState, fall: VerkaufsFall): boolean {
  // Ueber dem Gehaltsbudget haelt der Klub nur die Leistungstraeger zurueck; alle anderen werden angeboten.
  if (fall.grund === UEBER_GEHALTSBUDGET) return fall.willVerlaengern && fall.rang <= VERTRAGS_MITTE.STERN_RANG;
  if (fall.grund !== "cash_gate" || !fall.willVerlaengern || !kaderSicherungAktivFuer(gameState)) return false;
  const vertrag = gameState.rosters.find((r) => r.teamId === fall.teamId && r.playerId === fall.playerId);
  if (!vertrag) return false;
  const gehalt = gameState.rosters.filter((r) => r.teamId === fall.teamId && r.id !== vertrag.id).reduce((s, r) => s + (r.salary ?? 0), 0);
  return gehalt + (fall.neuesGehalt ?? vertrag.salary ?? 0) <= jahresRahmenFuer(gameState, fall.teamId);
}

/** Vertragslose, teuerste zuerst; einmal je Lauf gebaut. */
export function freieSpieler(gameState: GameState): Player[] {
  const vergeben = new Set<string>([...gameState.rosters.map((r) => r.playerId), ...zugesagteSpieler(gameState)]);
  return gameState.players.filter((p) => !vergeben.has(p.id)).sort((a, b) => (b.marketValue ?? 0) - (a.marketValue ?? 0) || (a.id < b.id ? -1 : 1));
}

/**
 * Gibt es einen bezahlbaren Ersatz? Ein Vertragsloser, den der Klub mindestens fuer `ERSATZ_MW_*` des Abgangs haelt (so wie er ihn sieht), dessen Gehalt in
 * die Groessenordnung des Abgangs passt und dessen Handgeld aus Kasse plus Erloes bezahlt ist. `belegt` = schon fuer einen anderen Abgang verplant.
 */
export function bezahlbarerErsatz(
  gameState: GameState,
  input: { teamId: string; abgang: Player; vertrag: RosterEntry; rang: number; erloes: number; freie: readonly Player[]; belegt: ReadonlySet<string>; mindestAnteil?: number },
): { spieler: Player; kosten: number; marktwert: number } | null {
  const wissen = klubWissenFuer(gameState, input.teamId);
  const anteil = input.mindestAnteil ?? (input.rang <= VERTRAGS_MITTE.STERN_RANG ? VERTRAGS_MITTE.ERSATZ_MW_KERN : VERTRAGS_MITTE.ERSATZ_MW_REST);
  const brauchtMw = anteil * marktwertFuer(gameState, input.abgang);
  const gehaltBis = Math.max(0, input.vertrag.salary ?? 0) * VERTRAGS_MITTE.ERSATZ_GEHALT_FAKTOR;
  const kasse = gameState.teams.find((t) => t.teamId === input.teamId)?.cash ?? 0;
  const ohneAbgang = { ...gameState, rosters: gameState.rosters.filter((r) => r.playerId !== input.abgang.id) };
  for (const spieler of input.freie) {
    // Die Liste ist nach Marktwert sortiert: weit unter dem Bedarf kommt auch mit Scouting-Spanne nichts mehr.
    if ((spieler.marketValue ?? 0) < brauchtMw * 0.6) break;
    if (input.belegt.has(spieler.id)) continue;
    const gehalt = spieler.salaryDemand ?? spieler.displaySalary ?? 0;
    if (!(gehalt > 0) || gehalt > gehaltBis) continue;
    const gesehen = wissen ? wissen.spieler(spieler).marktwert : marktwertFuer(gameState, spieler);
    if (gesehen < brauchtMw) continue;
    if (getSoldPlayerSeasonBan({ gameState, playerId: spieler.id, teamId: input.teamId })) continue;
    const abloese = vereinslosKaufpreis(gameState, gesehen) ?? 0;
    const handgeld = handgeldFuerKauf(ohneAbgang, spieler, { jahresgehalt: gehalt, laufzeit: 2 })?.betrag ?? 0;
    if (abloese + handgeld > kasse + input.erloes) continue;
    return { spieler, kosten: abloese + handgeld, marktwert: gesehen };
  }
  return null;
}

/**
 * LETZTER AUSWEG Spielervermittler, statt am Saisonende abloesefrei zu verlieren: nur wenn der Kader es traegt (nie unter den Mindestkader), ein Ersatz
 * bezahlbar ist (ein echter Klub muss den Spieler ausserdem abnehmen, kein Geistertransfer) und er mehr bringt, als der Spieler bis Saisonende noch nuetzt:
 * Erloes minus Ersatzkosten ueber dem Leistungsverlust (Marktwert-Abstand zum Ersatz mal Anteil der restlichen Spieltage).
 */
export function pruefeVerkaufStattAuslaufen(
  gameState: GameState,
  fall: VerkaufsFall,
  freie: readonly Player[],
  belegt: ReadonlySet<string>,
  /** Spieler desselben Klubs, die in diesem Lauf schon verkauft werden: ihr Ersatz kostet dasselbe Geld. */
  eingeplant: readonly string[] = [],
): VerkaufsUrteil {
  if (!vermittlerAktiv(gameState)) return { verkaufen: false, warum: "kein_vermittler" };
  const vertrag = gameState.rosters.find((r) => r.teamId === fall.teamId && r.playerId === fall.playerId);
  const spieler = gameState.players.find((p) => p.id === fall.playerId);
  if (!vertrag || !spieler || istUnverkaeuflich(gameState, fall.playerId)) return { verkaufen: false, warum: "nicht_verkaeuflich" };
  if (klubHaeltIhn(gameState, fall)) return { verkaufen: false, warum: "klub_haelt_ihn" };
  // KADER_ERSATZ, Notverkauf: am Saisonende ginge er umsonst. Erst verlaengern, dann verkaufen: ein Merker entsteht erst nach gescheitertem Angebot
  // (klubHaeltIhn oben); Ergaenzungsspieler und "kader_ersatz" prueft die Nachlese noch einmal auf Verlaengerung, die bleiben draussen.
  const not = fall.grund !== "ergaenzung" && fall.grund !== "kader_ersatz" && inVerkaufsNot(gameState, fall.teamId);
  const danach = not ? listenKaderGroesse(gameState, fall.teamId) - zugesagteAbgaenge(gameState, fall.teamId, fall.playerId) - 1 : 0;
  if (not ? danach < KADER_ERSATZ_ZAHLEN.notverkaufKader - 1 : !listenKaderFrei(gameState, fall.teamId, fall.playerId)) return { verkaufen: false, warum: "kader" };
  const angebot = vermittlerAngebotFuer(gameState, vertrag.id);
  if (!angebot) return { verkaufen: false, warum: "vermittler" };
  if (not) {
    // Der Mindestpreis geht in den Auftrag (die Kaeufer zahlen oft mehr als das untere Ende der Spanne); abgesagt nur, wenn selbst deren oberes Ende darunter liegt.
    const mindestPreis = Math.max(angebot.preisMin, KADER_ERSATZ_ZAHLEN.notverkaufMindestpreis * marktwertFuer(gameState, spieler));
    if (angebot.preisMax < mindestPreis) return { verkaufen: false, warum: "lohnt_nicht" };
    // Faellt der Kader unter die Grenze, muss ein Vertragsloser (egal wie gut) aus Kasse plus Erloes bezahlbar sein.
    const billig = danach < KADER_ERSATZ_ZAHLEN.notverkaufKader ? bezahlbarerErsatz(gameState, { teamId: fall.teamId, abgang: spieler, vertrag, rang: fall.rang, erloes: mindestPreis, freie, belegt, mindestAnteil: 0 }) : null;
    if (danach < KADER_ERSATZ_ZAHLEN.notverkaufKader && !billig) return { verkaufen: false, warum: "kein_ersatz" };
    const verkauf = bucheVermittler(gameState, { teamId: fall.teamId, activePlayerId: vertrag.id, quelle: "ki", mindestPreis });
    if (!verkauf.ok) return { verkaufen: false, warum: "vermittler" };
    return { verkaufen: true, gameState: verkauf.gameState, erloes: mindestPreis, ersatzId: billig?.spieler.id ?? "" };
  }
  // Ein Ergaenzungsspieler, den der Klub auch verlaengern wuerde, geht nur fuer einen besseren.
  const mindestAnteil = fall.grund === "ergaenzung" ? VERTRAGS_MITTE.ERSATZ_MW_BESSER : undefined;
  const ersatz = bezahlbarerErsatz(gameState, { teamId: fall.teamId, abgang: spieler, vertrag, rang: fall.rang, erloes: angebot.preisMin, freie, belegt, mindestAnteil });
  // KADER_ERSATZ: ohne passenden Vertragslosen reicht es, wenn das Ersatzgeld sicher ist (der Geldplan haelt es fuer den naechsten Kauf zurueck).
  const sicher = !ersatz && kaderErsatzAktivFuer(gameState) && ersatzGeldSicher(gameState, fall.teamId, fall.playerId, angebot.preisMin, eingeplant);
  if (!ersatz && !sicher) return { verkaufen: false, warum: "kein_ersatz" };
  const gesamt = gesamtSpieltage(gameState);
  const restAnteil = gesamt > 0 ? Math.max(0, gesamt - gespielteSpieltage(gameState)) / gesamt : 0;
  const verlust = Math.max(0, marktwertFuer(gameState, spieler) - (ersatz?.marktwert ?? marktwertFuer(gameState, spieler) * KADER_AUSBLICK.ERSATZ_ANTEIL)) * restAnteil;
  if (angebot.preisMin - (ersatz?.kosten ?? 0) <= verlust) return { verkaufen: false, warum: "lohnt_nicht" };
  const gebucht = bucheVermittler(gameState, { teamId: fall.teamId, activePlayerId: vertrag.id, quelle: "ki" });
  if (!gebucht.ok) return { verkaufen: false, warum: "vermittler" };
  return { verkaufen: true, gameState: gebucht.gameState, erloes: angebot.preisMin, ersatzId: ersatz?.spieler.id ?? "" };
}

/** Liegt fuer diesen Spieler schon ein Wechsel oder ein offenes Angebot vor? Dann bleibt der Vermittler draussen. */
function hatAngebot(gameState: GameState, playerId: string): boolean {
  const offen = (status: string) => status === "offen" || status === "angenommen";
  return (
    (gameState.seasonState.angebote ?? []).some((a) => a.seasonId === gameState.season.id && a.playerId === playerId && offen(a.status)) ||
    (gameState.seasonState.auslandsAngebotListe ?? []).some((a) => a.seasonId === gameState.season.id && a.playerId === playerId && offen(a.status)) ||
    (gameState.seasonState.verkaufVormerkungen ?? []).some((v) => v.playerId === playerId)
  );
}

/**
 * Am Ende des Spieltagsabschlusses zur Saisonmitte, NACH allen Angeboten aus Liga und Ausland: wer noch gemerkt ist, keinen neuen Vertrag und kein Angebot
 * hat, geht zum Vermittler, wenn es sich lohnt. Nur KI-Teams (wie der Vermittler sonst auch); teuerste Raenge zuerst. Gibt die Auftraege zurueck.
 */
export function fuehreVertragsMitteAbgabenAus(input: {
  saveId: string;
  persistence: PersistenceService;
}): Array<{ teamId: string; playerId: string; erloesMin: number }> {
  const save = input.persistence.getSaveById(input.saveId);
  if (!save) return [];
  let stand = save.gameState;
  const merker = [...abgabeMerker(stand)].sort((a, b) => a.rang - b.rang);
  if (merker.length === 0 || !vertragsMitteAktivFuer(stand) || !isTransferSellPhaseOpen(stand)) return [];
  if (gespielteSpieltage(stand) !== entscheidungsSpieltag(gesamtSpieltage(stand))) return [];
  const freie = freieSpieler(stand);
  const belegt = new Set<string>();
  const auftraege: Array<{ teamId: string; playerId: string; erloesMin: number }> = [];
  for (const fall of merker) {
    if (!steuertKiTeam(stand, fall.teamId) || hatAngebot(stand, fall.playerId)) continue;
    // KADER_ERSATZ: nie viele zugleich auf den Markt.
    if (kaderErsatzAktivFuer(stand) && auftraege.filter((a) => a.teamId === fall.teamId).length >= KADER_ERSATZ_ZAHLEN.verkaeufeJeKlub) continue;
    const vertrag = stand.rosters.find((r) => r.teamId === fall.teamId && r.playerId === fall.playerId);
    if (!vertrag || (vertrag.contractLength ?? 0) !== 1 || vertrag.inSaisonVerlaengerung?.seasonId === stand.season.id) continue;
    const urteil = pruefeVerkaufStattAuslaufen(stand, fall, freie, belegt, auftraege.filter((a) => a.teamId === fall.teamId).map((a) => a.playerId));
    if (!urteil.verkaufen) continue;
    stand = urteil.gameState;
    belegt.add(urteil.ersatzId);
    auftraege.push({ teamId: fall.teamId, playerId: fall.playerId, erloesMin: urteil.erloes });
  }
  if (auftraege.length === 0) return [];
  input.persistence.saveSingleplayerState(input.saveId, stand, { status: save.status });
  fuehreVerkaufsVormerkungenAus(input);
  return auftraege;
}
