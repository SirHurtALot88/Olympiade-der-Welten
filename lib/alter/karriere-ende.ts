/**
 * KARRIEREENDE UND WIEDERGEBURT (Scheibe A4, 21.12., Konzept `/mnt/project-files/alter/konzept.md` Abschnitt 8, Stempel `karriereEnde`, `lib/resolve/karriere-ende.ts`).
 *
 * Chris 21.12.: Der Charakter entscheidet am Spieltag 10 (Saisonmitte), ob er noch ein Jahr dranhaengt oder sein Karriereende erreicht. Es gibt KEIN festes Hoechstalter, nur eine
 * Chance, die mit jedem Zusatzjahr sinkt. Wiedergeburt mit 18 zum Saisonwechsel, gleicher Name als „Leben 2“. Ueberall heisst es „Karriereende“.
 *
 * DREI REINE SCHRITTE, je Saison genau einmal (Buch `seasonState.karriereBuch`, idempotent):
 *   1. `entscheideKarriereEnden`   Spieltag 10: wer sein verdecktes Karriereende-Alter (`playerLifecycle[].karriereEnde`) erreicht hat, zieht „weiter“ oder „Karriereende“.
 *   2. `fuehreKarriereEndenAus`     Saisonende (Schritt Spielerentwicklung, vor den Vertraegen): der Vertrag endet ohne Zahlung und ohne Ablöse, der Spieler verlaesst Kader und Auslandsklub.
 *   3. `gebeWiedergeburten`        Saisonwechsel: gleicher Spieler, neues Leben, Alter 18, neues Potenzial (altes mit Zug 10 % zum Schnitt, +-15, hoechstens 95), Start 55 bis 72 %
 *                                  des neuen Potenzials, gleiche Form der Attribute mit +-6 Streuung, neue Typen; er kommt als freier Spieler in den Pool.
 *                                  Unter `entwicklungsRegel` „neu8“ (21.12.): Form aus den Obergrenzen = Original (nicht der abgebaute Endstand), Zug 0,5, +-10, Start 62 bis 80 %, etwa 0,4 % Wunderkinder (Potenzial 90 bis 99).
 *
 * Die Anzeige („Letzte Saison“, Uebersicht, Inbox) ist eine eigene Scheibe und liest dieses Buch; hier steht nur die Rechnung. Alle Zahlen in `KARRIERE_ZAHLEN` (Regler).
 * Die Entscheidung ist deterministisch (Spielstand-Kennung, Saison, Spieler), nie `Math.random`. Keine Messung der Karriereenden je Saison ohne Chris' Ja (Mess-Regel).
 *
 * Nicht in dieser Scheibe: Moral und Einsaetze als Einfluss (die Chance kennt Ehrgeiz, Professionalitaet, Verlaufstyp, Verletzung, Teamerfolg), Mentor, Abschiedsspiel.
 */
import type { GameState, KarriereBuch, KarriereEndeEntscheidung, Player, PlayerGeneratorAttributeName, PlayerLifecycleRecord, PlayerPotentialRecord } from "@/lib/data/olyDataTypes";
import { ABSCHIED_TEIL, ansageBekannt, zieheAnsage } from "@/lib/alter/abschiedssaison-kern";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { nachwuchsSchubFuer } from "@/lib/resolve/nachwuchs-schub";
import { bucheKarriereAus } from "@/lib/alter/karriere-aus";
import { ohnePraegungsMerker } from "@/lib/persoenlichkeit/praegung";
import { grosseSaisonZugesagt } from "@/lib/alter/karriere-vorzeichen-lesen";
import { hash, lebenslaufAlter, strom, ziehVerdeckterVerlauf, KARRIERE_HOECHSTENS } from "@/lib/alter/lebenslauf";
import { mitVolk } from "@/lib/alter/volk-alterung";
import { volkAlterungFuer } from "@/lib/resolve/volk-alterung";
import { alterRegelFuer } from "@/lib/resolve/alter-regel";
import { entwicklungsRegelFuer } from "@/lib/resolve/entwicklung-regel";
import { karriereEndeAktivFuer } from "@/lib/resolve/karriere-ende";
import { wiedergeburtsStartNeuAktivFuer } from "@/lib/resolve/wachstums-bremse";
import { getCurrentSeasonNumber } from "@/lib/foundation/season-history-clamp";
import { mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";
import { berechnePersoenlichkeitsWerte } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { playerGeneratorAttributeKeys } from "@/lib/player-generator/official-discipline-weights";
import { normalizePlayerAttributes } from "@/lib/training/organic-season-progression";
import { gesamtwertAusAttributen } from "@/lib/training/entwicklung-alter";
import { mittelAttribute, streckeProfil } from "@/lib/alter/attribut-streckung";
import { attributSkalaAktivFuer, attributSkalaFaktorFuer, gesamtwertAufAlteSkala, gesamtwertAufNeueSkala, schnittAufSpielSkala } from "@/lib/resolve/attribut-skala";
import { computeCurrentAbilityScore } from "@/lib/scouting/current-ability-score";
import { getPotentialBand } from "@/lib/progression/player-potential-service";
import { herzAktiv } from "@/lib/wechsel/herz";

/** Alle Regler des Karriereendes an einer Stelle (Chris' Grundsatz: keine harten Deckel, nur Bremsen und Boosts). */
export const KARRIERE_ZAHLEN = {
  /** Chance auf ein Zusatzjahr, wenn der Spieler gerade sein Karriereende-Alter erreicht hat (Zusatzjahre 0). */
  weiterBasis: 0.45,
  /** Je weiteres Zusatzjahr wird die Chance mit diesem Faktor multipliziert (0,45 / 0,27 / 0,16 / 0,10 ...). */
  weiterAbfall: 0.6,
  /** Ehrgeiz 100 gibt +x, Ehrgeiz 1 gibt -x (linear um die Mitte 50). */
  ehrgeiz: 0.12,
  /** Professionalitaet wie Ehrgeiz. */
  professionalitaet: 0.08,
  /** Verlaufstyp: wer ohnehin lange traegt, haengt eher dran. */
  verlauf: { dauerlaeufer: 0.08, spaetzuender: 0.04, regel: 0, fruehbluether: -0.04, fruehabbau: -0.08 } as Record<PlayerLifecycleRecord["verlauf"], number>,
  /** Wer gerade verletzt ist, denkt eher ans Karriereende. */
  verletzt: -0.1,
  /** Teamerfolg: oberes Drittel der Tabelle +x, unteres Drittel -y. */
  teamOben: 0.05,
  teamUnten: -0.03,
  /** Zugesagte grosse Saison (Karriere-Vorzeichen, 26.12.), solange das Wort nicht gebrochen ist. Vorschlag, ungemessen. */
  grosseSaison: 0.1,
  /** Grenzen der Chance (keine Gewissheit, nie 0 oder 1). */
  minimum: 0.02,
  maximum: 0.85,
  /** Wiedergeburt: Zug des alten Potenzials zum Schnitt aller Spieler, Streuung (+-), Obergrenze. */
  potenzialZug: 0.1,
  potenzialStreuung: 15,
  potenzialMax: 95,
  potenzialMin: 35,
  /** Start des neuen Lebens als Anteil des neuen Potenzials (gleichverteilt) und Streuung je Attribut. */
  startVon: 0.55,
  startBis: 0.72,
  attributStreuung: 6,
  /**
   * Wiedergeburt unter der Entwicklungsregel „neu8“ (21.12., Chris: „bei der Wiedergeburt an den originalen Stats orientieren“): die Form kommt aus den Obergrenzen
   * (`hiddenAttributeCeiling`, die ueber alle Leben die Original-Form tragen), nicht aus dem abgebauten Endstand; Potenzial-Zug 0,5 zum Schnitt, Streuung +-10 (eng, die Spitze
   * bleibt stabil), Start 62 bis 80 % des neuen Potenzials. Andere Regeln: die Zahlen oben.
   */
  neu8: { potenzialZug: 0.5, potenzialStreuung: 10, startVon: 0.62, startBis: 0.8 },
  /**
   * Stempel `wachstumsBremse` (22.12., Chris: "vllt 58-63%? sonst uebertrifft er sich ja recht leicht"): Anteil am GRUNDSCHNITT aus der Datenbank
   * (nicht an den angepassten Werten), Profil bleibt, je Attribut +-`attributStreuungProzent` %. Der Schnitt des Spielers liegt in der Spanne. `wunderChance`: Wunderkinder (Potenzial 90 bis 99) sind die Ausnahmetalente der Wachstumskurve und darum etwas haeufiger als ohne die Regel.
   */
  wachstumsBremse: { startVon: 0.58, startBis: 0.63, attributStreuungProzent: 5, wunderChance: 0.03 },
  /** Stempel `nachwuchsSchub` (29.12.): mit ihm ersetzt diese Spanne die der Wachstumsbremse, sonst wird die Welt Saison fuer Saison schwaecher. */
  nachwuchs: { startVon: 0.72, startBis: 0.77 },
  /**
   * Seltene Wunderkinder (PM-Entscheid 21.12., nur „neu8“): etwa 0,4 % der Wiedergeburten bekommen ein Potenzial von 90 bis 99 (zieht die Obergrenze 95 durch), sonst bleibt die Spitze eng.
   * Eigener Zufallsstrom je Spieler und Saison, die uebrigen Zuege bleiben unberuehrt. Ein Regler, kein Deckel: 0 schaltet sie ab.
   */
  wunder: { chance: 0.004, von: 90, bis: 99 },
  /** Alter bei der Wiedergeburt. */
  startAlter: 18,
} as const;

const ATTRIBUTE = playerGeneratorAttributeKeys as readonly PlayerGeneratorAttributeName[];
const klemme = (x: number, a: number, b: number) => Math.min(Math.max(x, a), b);
const runde = (x: number, stellen: number) => Math.round(x * 10 ** stellen) / 10 ** stellen;

/** Gilt die Regel in diesem Spielstand (Stempel `karriereEnde` UND `alterRegel`)? */
function aktiv(gameState: GameState): boolean {
  return karriereEndeAktivFuer(gameState as never) && alterRegelFuer(gameState as never) === "neu" && (gameState.playerLifecycle?.length ?? 0) > 0;
}

/** Das Buch der LAUFENDEN Saison, sonst `null`. */
export function karriereBuchVon(gameState: Pick<GameState, "season" | "seasonState">): KarriereBuch | null {
  const buch = gameState.seasonState?.karriereBuch;
  return buch && buch.seasonId === gameState.season?.id ? buch : null;
}

/** Wird der Schritt „Karriereenden“ gezeigt? Nur mit Buch der Saison und mindestens einem Karriereende; sonst läuft der Assistent einfach durch. */
export function karriereendenZeigen(gameState: Pick<GameState, "season" | "seasonState">): boolean {
  return karriereBuchVon(gameState)?.entscheidungen.some((e) => e.ende) === true;
}

/** Die Entscheidung eines Spielers in der laufenden Saison (`null` = keine). Grundlage fuer „Letzte Saison“ in der Anzeige. */
export function karriereEntscheidungVon(gameState: Pick<GameState, "season" | "seasonState">, playerId: string): KarriereEndeEntscheidung | null {
  return karriereBuchVon(gameState)?.entscheidungen.find((e) => e.playerId === playerId) ?? null;
}

/**
 * Hat der Spieler in der laufenden Saison sein Karriereende entschieden UND weiss man davon (= „Letzte Saison“)?
 * Ohne `teamId` die Oeffentlichkeit, mit `teamId` dieser Klub (Abschiedssaison, `abschiedssaison-kern.ts`).
 */
export function istLetzteSaison(gameState: Pick<GameState, "season" | "seasonState">, playerId: string, teamId?: string | null): boolean {
  const e = karriereEntscheidungVon(gameState, playerId);
  return e?.ende === true && ansageBekannt(gameState, e, teamId);
}

function gebuchteSpieltage(gameState: GameState): number {
  const ids = new Set((gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === gameState.season.id).map((r) => r.matchdayId));
  return ids.size;
}

/** Spielertyp fuer die Chance: Wahrscheinlichkeit, noch ein Jahr dranzuhaengen. Rein, ohne Zufall. */
export function weiterChance(input: {
  zusatzJahre: number;
  verlauf: PlayerLifecycleRecord["verlauf"];
  ehrgeiz: number;
  professionalitaet: number;
  verletzt: boolean;
  teamDrittel: "oben" | "mitte" | "unten" | null;
  grosseSaison?: boolean;
}): number {
  const z = KARRIERE_ZAHLEN;
  let chance = z.weiterBasis * z.weiterAbfall ** Math.max(0, input.zusatzJahre);
  chance += ((input.ehrgeiz - 50) / 50) * z.ehrgeiz;
  chance += ((input.professionalitaet - 50) / 50) * z.professionalitaet;
  chance += z.verlauf[input.verlauf] ?? 0;
  if (input.verletzt) chance += z.verletzt;
  if (input.teamDrittel === "oben") chance += z.teamOben;
  else if (input.teamDrittel === "unten") chance += z.teamUnten;
  if (input.grosseSaison) chance += z.grosseSaison;
  return runde(klemme(chance, z.minimum, z.maximum), 3);
}

type Kontext = {
  teamVon: Map<string, string>;
  drittelVon: Map<string, "oben" | "mitte" | "unten">;
  verletzt: Set<string>;
};

function baueKontext(gameState: GameState): Kontext {
  const teamVon = new Map<string, string>();
  for (const r of gameState.rosters) teamVon.set(r.playerId, r.teamId);
  const punkte = gameState.teams.map((t) => ({ id: t.teamId, p: gameState.seasonState.standings?.[t.teamId]?.points ?? 0 })).sort((a, b) => b.p - a.p || (a.id < b.id ? -1 : 1));
  const drittelVon = new Map<string, "oben" | "mitte" | "unten">();
  punkte.forEach((t, i) => drittelVon.set(t.id, i < punkte.length / 3 ? "oben" : i >= (punkte.length * 2) / 3 ? "unten" : "mitte"));
  const verletzt = new Set<string>();
  for (const e of gameState.seasonState.playerAvailabilityState ?? []) {
    if (e.injuryStatus === "injured" || (e as { status?: string }).status === "injured") verletzt.add(`${e.teamId}:${e.playerId}`);
  }
  return { teamVon, drittelVon, verletzt };
}

/**
 * SPIELTAG 10 (Saisonmitte): jeder Spieler, der sein Karriereende-Alter erreicht oder ueberschritten hat, zieht die Entscheidung. Idempotent je Saison.
 * `erzwingen` holt eine verpasste Entscheidung nach (Saisonende, Spielstand erst nach der Mitte geladen).
 */
export function entscheideKarriereEnden<T extends GameState>(saveId: string, gameState: T, optionen?: { erzwingen?: boolean }): T {
  const vorher = karriereBuchVon(gameState);
  if (!aktiv(gameState) || (vorher && !vorher.vorDerMitte)) return gameState;
  const mitte = mittelSpieltagNummer(gameState);
  const gebucht = gebuchteSpieltage(gameState);
  if (!optionen?.erzwingen && (mitte == null || gebucht < mitte)) return gameState;
  const saison = getCurrentSeasonNumber(gameState);
  if (saison == null) return gameState;

  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  const kontext = baueKontext(gameState);
  const entscheidungen: KarriereEndeEntscheidung[] = [];
  const auslandKlubVon = new Map<string, string>();
  for (const klub of gameState.schattenWelt?.teams ?? []) for (const vertrag of klub.spieler) auslandKlubVon.set(vertrag.p, klub.id);
  const abschied = menschenTeilAktiv(gameState, ABSCHIED_TEIL);
  const spieltage = gameState.season.matchdayIds?.length || 20;
  const lebenslaeufe = [...(gameState.playerLifecycle ?? [])].sort((a, b) => (a.playerId < b.playerId ? -1 : a.playerId > b.playerId ? 1 : 0));
  for (const roh of lebenslaeufe) {
    const spieler = spielerVon.get(roh.playerId);
    if (!spieler || vorher?.entscheidungen.some((e) => e.playerId === roh.playerId)) continue;
    // Volk (Stempel `volkAlterung`): dasselbe wirksame Karriereende wie ueberall.
    const lauf = mitVolk(roh, volkAlterungFuer(gameState as never) === "neu" ? spieler.race : null);
    const alter = lebenslaufAlter(lauf, saison);
    if (alter < lauf.karriereEnde) continue;
    const zusatzJahre = alter - lauf.karriereEnde;
    const teamId = kontext.teamVon.get(lauf.playerId) ?? null;
    const werte = berechnePersoenlichkeitsWerte(spieler);
    const chance = weiterChance({
      zusatzJahre,
      verlauf: lauf.verlauf,
      ehrgeiz: werte.EHR,
      professionalitaet: werte.PRO,
      verletzt: teamId != null && kontext.verletzt.has(`${teamId}:${lauf.playerId}`),
      teamDrittel: teamId ? kontext.drittelVon.get(teamId) ?? null : null,
      grosseSaison: grosseSaisonZugesagt(gameState, teamId, lauf.playerId),
    });
    const zug = strom(hash(`${saveId}:karriere-ende:${saison}:${lauf.playerId}`))();
    const auslandKlubId = teamId ? null : auslandKlubVon.get(lauf.playerId) ?? null;
    const ende = zug >= chance;
    // Eigener Zufallsstrom: die Entscheidung selbst bleibt dieselbe wie ohne den Teil.
    const ansageZug = ende && abschied ? strom(hash(`${saveId}:abschied:${saison}:${lauf.playerId}`)) : null;
    const ansage = ansageZug
      ? zieheAnsage({ ram: werte.RAM, loy: werte.LOY, hatKlub: Boolean(teamId ?? auslandKlubId), zug: ansageZug(), zugTag: ansageZug(), spieltag: gebucht, spieltage })
      : null;
    entscheidungen.push({ playerId: lauf.playerId, teamId, auslandKlubId, alter, zusatzJahre, chance, ende, ...ansage });
  }
  const buch: KarriereBuch = { seasonId: gameState.season.id, saison, spieltag: gebucht, entscheidungen: [...(vorher?.entscheidungen ?? []), ...entscheidungen], ausgefuehrt: false, wiedergeboren: false };
  return { ...gameState, seasonState: { ...gameState.seasonState, karriereBuch: buch } };
}

/**
 * SAISONENDE: die Karriereenden verlassen Kader und Auslandsklub. Der Vertrag endet OHNE Zahlung (kein Abloesewert, kein Restgehalt, die Saison ist abgerechnet). Idempotent.
 * Gibt es noch kein Buch (Spielstand erst nach der Mitte geladen), wird die Entscheidung hier nachgeholt.
 */
export function fuehreKarriereEndenAus<T extends GameState>(saveId: string, gameState: T): T {
  if (!aktiv(gameState)) return gameState;
  // Verletzungen des letzten Spieltags zaehlen noch in diese Saison.
  const mitFaellen = bucheKarriereAus(saveId, gameState);
  const vorhanden = karriereBuchVon(mitFaellen);
  const mitBuch = vorhanden && !vorhanden.vorDerMitte ? mitFaellen : entscheideKarriereEnden(saveId, mitFaellen, { erzwingen: true });
  const buch = karriereBuchVon(mitBuch);
  if (!buch || buch.ausgefuehrt) return mitBuch;
  const enden = new Set(buch.entscheidungen.filter((e) => e.ende).map((e) => e.playerId));
  const zeit = new Date().toISOString();
  const austritte = mitBuch.rosters.filter((r) => enden.has(r.playerId));
  const ereignisse = austritte.map((r) => ({
    eventId: `karriere-ende:${gameState.season.id}:${r.teamId}:${r.playerId}`,
    seasonId: gameState.season.id,
    teamId: r.teamId,
    playerId: r.playerId,
    eventType: "contract_expired_exit" as const,
    exitValue: 0,
    saleFactor: null,
    marketValueAtExit: null,
    purchasePrice: r.purchasePrice ?? null,
    profitLoss: null,
    oldSalary: r.salary,
    newSalary: null,
    oldLength: r.contractLength,
    newLength: 0,
    decisionReason: "karriere_ende",
    timestamp: zeit,
    source: "season_end_contract_tick" as const,
  }));
  const welt = mitBuch.schattenWelt;
  const neueWelt = welt && welt.teams.some((t) => t.spieler.some((v) => enden.has(v.p)))
    ? { ...welt, teams: welt.teams.map((t) => (t.spieler.some((v) => enden.has(v.p)) ? { ...t, spieler: t.spieler.filter((v) => !enden.has(v.p)) } : t)) }
    : welt;
  return {
    ...mitBuch,
    rosters: austritte.length > 0 ? mitBuch.rosters.filter((r) => !enden.has(r.playerId)) : mitBuch.rosters,
    ...(neueWelt !== welt ? { schattenWelt: neueWelt } : {}),
    seasonState: {
      ...mitBuch.seasonState,
      karriereBuch: { ...buch, ausgefuehrt: true },
      contractEvents: ereignisse.length > 0 ? [...ereignisse, ...(mitBuch.seasonState.contractEvents ?? [])] : mitBuch.seasonState.contractEvents,
    },
  };
}

function schnittPotenzial(gameState: GameState): number {
  let summe = 0;
  let n = 0;
  for (const r of gameState.playerPotential ?? []) {
    if (typeof r.hiddenPotentialScore === "number") {
      summe += r.hiddenPotentialScore;
      n += 1;
    }
  }
  return n > 0 ? summe / n : 60;
}

/**
 * Die neuen Attribute eines Lebens: gleiche Form wie vorher (Anteile), Ziel-Gesamtwert `ziel`, je Attribut +-6 Streuung. Ein Skalierungsfaktor wird nachgeregelt, bis der
 * Gesamtwert (`gesamtwertAusAttributen`) das Ziel trifft (die Streuung ist fest, damit das Ergebnis stabil bleibt).
 */
export function neueAttribute(alt: Record<PlayerGeneratorAttributeName, number>, ziel: number, rnd: () => number): Record<PlayerGeneratorAttributeName, number> {
  const streuung = ATTRIBUTE.map(() => (rnd() * 2 - 1) * KARRIERE_ZAHLEN.attributStreuung);
  const bauen = (faktor: number) => {
    const aus = {} as Record<PlayerGeneratorAttributeName, number>;
    ATTRIBUTE.forEach((a, i) => {
      aus[a] = runde(klemme((alt[a] ?? 1) * faktor + streuung[i]!, 1, 99), 1);
    });
    return aus;
  };
  let faktor = ziel / Math.max(1, gesamtwertAusAttributen(alt));
  let aus = bauen(faktor);
  for (let i = 0; i < 12; i += 1) {
    const ist = gesamtwertAusAttributen(aus);
    if (Math.abs(ist - ziel) < 0.3) break;
    faktor *= ziel / Math.max(1, ist);
    aus = bauen(faktor);
  }
  return aus;
}

/**
 * Die ORIGINAL-Form eines Spielers: die Obergrenzen je Attribut (tragen die Form ueber alle Leben, rutschen nur um die Potenzialverschiebung); fehlt eine Obergrenze (oder gibt es
 * keine), gilt dort der aktuelle Wert. So werden Wiedergeborene nicht zu „krueppeligen Alten“, deren Koerper schon abgebaut war (Chris 21.12.).
 */
export function originalForm(aktuell: Record<PlayerGeneratorAttributeName, number>, decke?: Partial<Record<PlayerGeneratorAttributeName, number>> | null): Record<PlayerGeneratorAttributeName, number> {
  if (!decke) return aktuell;
  const aus = {} as Record<PlayerGeneratorAttributeName, number>;
  for (const a of ATTRIBUTE) {
    const d = decke[a];
    aus[a] = typeof d === "number" && Number.isFinite(d) && d > 0 ? d : aktuell[a];
  }
  return aus;
}

/** Echte (Datenbank-)Attribute in die gespeicherte Skala: in gestreckten Spielen dieselbe Abbildung wie beim Anlegen des Spiels, sonst unveraendert. */
export function aufSpielSkala(gameState: GameState, echt: Record<PlayerGeneratorAttributeName, number>): Record<PlayerGeneratorAttributeName, number> {
  if (!attributSkalaAktivFuer(gameState)) return echt;
  return streckeProfil(echt, schnittAufSpielSkala(gameState, mittelAttribute(echt)!)) as Record<PlayerGeneratorAttributeName, number>;
}

/**
 * Die Attribute eines Lebens aus den Grundwerten (Stempel `wachstumsBremse`): `anteil` des Grundschnitts, Profil der Grundwerte, je Attribut +-`attributStreuungProzent` %.
 * Danach wird auf den Ziel-Schnitt nachgezogen, damit der Spieler genau bei `anteil` landet.
 */
export function attributeAusGrundwerten(grund: Record<PlayerGeneratorAttributeName, number>, anteil: number, rnd: () => number): Record<PlayerGeneratorAttributeName, number> {
  const p = KARRIERE_ZAHLEN.wachstumsBremse.attributStreuungProzent / 100;
  const roh = ATTRIBUTE.map((a) => grund[a] * (1 + (rnd() * 2 - 1) * p));
  const faktor = (anteil * ATTRIBUTE.reduce((s, a) => s + grund[a], 0)) / Math.max(1, roh.reduce((s, x) => s + x, 0));
  return Object.fromEntries(ATTRIBUTE.map((a, i) => [a, runde(klemme(roh[i]! * faktor, 1, 99), 1)])) as Record<PlayerGeneratorAttributeName, number>;
}

export type WiedergeburtErgebnis<T extends GameState> = { gameState: T; ids: string[] };

/**
 * SAISONWECHSEL (der Spielstand traegt schon die NEUE Saison, das Buch die alte): gleicher Spieler, neues Leben mit 18. Er kommt ohne Vertrag als freier Spieler in den Pool.
 * Rein; die Neuberechnung der Disziplinwerte und Marktwerte aus den neuen Attributen (Rang in der ganzen Liga) macht `lib/alter/karriere-ende-saisonwechsel.ts`.
 * Idempotent ueber `wiedergeboren`.
 */
export function gebeWiedergeburten<T extends GameState>(saveId: string, gameState: T): WiedergeburtErgebnis<T> {
  const keine: WiedergeburtErgebnis<T> = { gameState, ids: [] };
  const buch = gameState.seasonState?.karriereBuch;
  if (!buch || buch.seasonId === gameState.season?.id || !buch.ausgefuehrt || buch.wiedergeboren) return keine;
  if (alterRegelFuer(gameState as never) !== "neu") return keine;
  const neueSaison = getCurrentSeasonNumber(gameState);
  if (neueSaison == null) return keine;
  const enden = buch.entscheidungen.filter((e) => e.ende);
  const fertig = (): WiedergeburtErgebnis<T> => ({
    gameState: { ...gameState, seasonState: { ...gameState.seasonState, karriereBuch: { ...buch, wiedergeboren: true } } },
    ids: [],
  });
  if (enden.length === 0) return fertig();

  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  const lebenVon = new Map((gameState.playerLifecycle ?? []).map((l) => [l.playerId, l] as const));
  const potenzialVon = new Map((gameState.playerPotential ?? []).map((r) => [r.playerId, r] as const));
  const schnitt = schnittPotenzial(gameState);
  const z = KARRIERE_ZAHLEN;
  // „neu8“: Original-Form und engere Potenziale (Rueckweg OLY_ENTWICKLUNG=neu7 = die alten Zahlen und der Endstand als Form).
  const neu8 = entwicklungsRegelFuer(gameState) === "neu8";
  const zahlen = neu8 ? { ...z, ...z.neu8 } : z;

  // Grundwerte aus der Datenbank: Basis der neuen Leben mit dem Stempel `wachstumsBremse`.
  const grundVon = wiedergeburtsStartNeuAktivFuer(gameState as never) ? new Map((gameState.playerBaselines ?? []).map((b) => [b.playerId, b.attributes] as const)) : null;
  const neuePlayers = new Map<string, Player>();
  const neueLaeufe = new Map<string, PlayerLifecycleRecord>();
  const neuePotenziale = new Map<string, PlayerPotentialRecord>();
  for (const e of [...enden].sort((a, b) => (a.playerId < b.playerId ? -1 : a.playerId > b.playerId ? 1 : 0))) {
    const spieler = spielerVon.get(e.playerId);
    const lauf = lebenVon.get(e.playerId);
    if (!spieler || !lauf) continue;
    const alteAttribute = normalizePlayerAttributes(spieler);
    if (!alteAttribute) continue;
    const rnd = strom(hash(`${saveId}:wiedergeburt:${buch.saison}:${e.playerId}`));
    const altPotenzial = potenzialVon.get(e.playerId)?.hiddenPotentialScore ?? gesamtwertAufAlteSkala(gameState, gesamtwertAusAttributen(alteAttribute)) + 15;
    const neuPotenzialNormal = runde(klemme(altPotenzial + zahlen.potenzialZug * (schnitt - altPotenzial) + (rnd() * 2 - 1) * zahlen.potenzialStreuung, z.potenzialMin, z.potenzialMax), 0);
    const wunderChance = grundVon ? z.wachstumsBremse.wunderChance : z.wunder.chance;
    const wunder = neu8 && strom(hash(`${saveId}:wunderkind:${buch.saison}:${e.playerId}`))() < wunderChance;
    const neuPotenzial = wunder
      ? runde(z.wunder.von + strom(hash(`${saveId}:wunderkind-potenzial:${buch.saison}:${e.playerId}`))() * (z.wunder.bis - z.wunder.von), 0)
      : neuPotenzialNormal;
    const grund = grundVon?.get(e.playerId);
    const spanne = grund ? (nachwuchsSchubFuer(gameState) === "neu" ? z.nachwuchs : z.wachstumsBremse) : zahlen;
    const startAnteil = spanne.startVon + rnd() * (spanne.startBis - spanne.startVon);
    const attribute = grund
      ? aufSpielSkala(gameState, attributeAusGrundwerten(grund as unknown as Record<PlayerGeneratorAttributeName, number>, startAnteil, rnd))
      : neueAttribute(neu8 ? originalForm(alteAttribute, potenzialVon.get(e.playerId)?.hiddenAttributeCeiling) : alteAttribute, gesamtwertAufNeueSkala(gameState, neuPotenzial * startAnteil), rnd);
    const verlauf = ziehVerdeckterVerlauf(rnd);

    const kern = {
      pow: (attribute.power + attribute.health + attribute.stamina) / 3,
      spe: (attribute.speed + attribute.dexterity + attribute.awareness) / 3,
      men: (attribute.intelligence + attribute.awareness + attribute.determination + attribute.will) / 4,
      soc: (attribute.charisma + attribute.spirit + attribute.torment) / 3,
    };
    neuePlayers.set(e.playerId, {
      ...spieler,
      attributeSheetStats: { ...spieler.attributeSheetStats, ...attribute },
      coreStats: { pow: runde(kern.pow, 1), spe: runde(kern.spe, 1), men: runde(kern.men, 1), soc: runde(kern.soc, 1) },
      rating: runde(computeCurrentAbilityScore(kern) ?? spieler.rating, 1),
      potential: neuPotenzial,
      fatigue: 0,
      trainingMode: null,
      trainingsZiel: null,
      seasonTrainingAccumulator: null,
      leistungsErwartung: null,
      lastOrganicProgression: null,
      // Neues Leben, neue Attribute: Leiden und Abzug-Konto des alten Lebens enden mit ihm.
      leiden: undefined,
      leidenFrueher: undefined,
      attributAbzuege: undefined,
      verletzungsSchaeden: undefined,
      // PRAEGUNG (30.12.): was er erlebt hat, gehoert zum alten Leben; das neue startet bei seiner Veranlagung.
      praegung: undefined,
    });
    neueLaeufe.set(e.playerId, {
      playerId: e.playerId,
      alterBasis: z.startAlter,
      basisSaison: neueSaison,
      entwicklung: verlauf.entwicklung,
      verlauf: verlauf.verlauf,
      abbauStart: verlauf.abbauStart,
      abbauTempo: verlauf.tempo,
      karriereEnde: Math.min(KARRIERE_HOECHSTENS, verlauf.karriereRoh),
      leben: lauf.leben + 1,
      fruehere: [...(lauf.fruehere ?? []), { leben: lauf.leben, saison: buch.saison, alterEnde: e.alter, teamId: e.teamId, staerke: runde(gesamtwertAusAttributen(alteAttribute), 1) }],
    });
    // Potenzial: neuer Wert, die Obergrenzen je Attribut ruecken um denselben Abstand mit (Form bleibt), abgeleitete Felder werden beim Lesen neu gebaut.
    const altRecord = potenzialVon.get(e.playerId);
    // ATTRIBUT-SKALA (21.12.): das Potenzial steht auf der alten Skala, die Obergrenzen je Attribut ruecken um die gestreckte Verschiebung.
    const verschiebung = (neuPotenzial - altPotenzial) * attributSkalaFaktorFuer(gameState);
    const decke = altRecord?.hiddenAttributeCeiling
      ? (Object.fromEntries(ATTRIBUTE.map((a) => [a, klemme(Math.max(attribute[a], (altRecord.hiddenAttributeCeiling![a] ?? attribute[a]) + verschiebung), 1, 99)])) as Partial<Record<PlayerGeneratorAttributeName, number>>)
      : undefined;
    const { hiddenPotentialCeilingByAxis: _a, hiddenPotentialOverallStars: _b, lastSeasonSnapshot: _c, revealedPotentialRange: _d, hiddenAttributeCeiling: _e, wahresPotenzial: _f, potenzialFall: _g, potenzialTrend: _h, potenzialVerteilung: _i, ...rest } = altRecord ?? ({} as PlayerPotentialRecord);
    neuePotenziale.set(e.playerId, {
      ...(altRecord ? {} : { confidence: 0.5, source: "generated" as const }),
      ...rest,
      playerId: e.playerId,
      hiddenPotentialScore: neuPotenzial,
      potentialBand: getPotentialBand(neuPotenzial),
      ...(decke ? { hiddenAttributeCeiling: decke } : {}),
    });
  }
  const ids = [...neuePlayers.keys()];
  if (ids.length === 0) return fertig();
  const idSet = new Set(ids);

  const buchNeu = { ...buch, wiedergeboren: true };
  const marktwertBuch = gameState.seasonState.marktwertBuch;
  const werte = marktwertBuch && ids.some((id) => id in marktwertBuch.werte) ? Object.fromEntries(Object.entries(marktwertBuch.werte).filter(([id]) => !idSet.has(id))) : null;
  // HERZ: die Bindung des alten Lebens endet mit ihm, das neue sammelt eigene.
  const klubBuch = herzAktiv(gameState) ? gameState.seasonState.klubBuch : null;
  const naechster = {
    ...gameState,
    players: gameState.players.map((p) => neuePlayers.get(p.id) ?? p),
    playerLifecycle: (gameState.playerLifecycle ?? []).map((l) => neueLaeufe.get(l.playerId) ?? l),
    playerPotential: (gameState.playerPotential ?? []).map((r) => neuePotenziale.get(r.playerId) ?? r).concat([...neuePotenziale.values()].filter((r) => !potenzialVon.has(r.playerId))),
    seasonState: {
      ...gameState.seasonState,
      karriereBuch: buchNeu,
      ...(gameState.seasonState.praegungStand ? { praegungStand: ohnePraegungsMerker(gameState.seasonState.praegungStand, idSet) } : {}),
      ...(klubBuch ? { klubBuch: { ...klubBuch, paare: Object.fromEntries(Object.entries(klubBuch.paare).filter(([id]) => !idSet.has(id))) } } : {}),
      // Verletzungen und Sperren des alten Lebens enden mit ihm.
      playerAvailabilityState: gameState.seasonState.playerAvailabilityState?.filter((v) => !idSet.has(v.playerId)),
      ...(werte && marktwertBuch ? { marktwertBuch: { ...marktwertBuch, werte } } : {}),
    },
  } as T;
  return { gameState: naechster, ids };
}
