/**
 * WIE WICHTIG IST DER SPIELER FUER SEINEN KLUB? (Chris 22.12.: „9/10 verhandlungen die durch gehen ist zu leicht, der abgebende verein muss ja auch schauen wie wichtig der spieler in den
 * eigenen punkten hierarchei etc ist“; Stempel `verkaeuferWichtigkeit`, Regel `lib/resolve/verkaeufer-wichtigkeit.ts`, Doku `docs/regeln/verkaeufer-wichtigkeit.md`).
 *
 * Eine Rechenstelle fuer den abgebenden Klub (KI und Ausland; ein Mensch entscheidet selbst). Gezaehlt wird die Rangfolge IM EIGENEN KADER (Punkte dieser Saison, Marktwert), der Ersatz
 * (Disziplinen, in denen keiner nachrueckt), Liebling und Kapitaen. Daraus Stufe und Aufschlag auf den Richtpreis. Den Aufschlag daempfen: kurzer Restvertrag, Wechselwunsch, knappe Kasse.
 * Titelrennen und Abstiegskampf heben ihn. Wer auf der Liste steht oder ueberzaehlig ist, kostet nie einen Aufschlag. Der Preis bleibt gedeckelt, damit niemand unverkaeuflich wird.
 * Rein, ohne Wuerfel. Alle Zahlen stehen in `WICHTIGKEIT`.
 */
import { weicheBremse } from "@/lib/ai/kaeufer-einstieg";
import { istTalentKern } from "@/lib/ai/ki-klub-pflege";
import { ACHSEN_NAME, istLinienTraeger, philosophieFuer } from "@/lib/ai/klub-philosophie";
import { lieblingFuerSaison } from "@/lib/board/vorstand-ziele-erweitert";
import type { GameState } from "@/lib/data/olyDataTypes";
import { verkaeuferKassenlage } from "@/lib/finance/abloese-raten";
import { kaderJahresgehaltAmSpieltag } from "@/lib/finance/finanzen-je-spieltag";
import { restSaisonenMitBruchteil } from "@/lib/market/abloese-modell";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { DISZIPLINEN_GEORDNET } from "@/lib/market/disziplin-reihenfolge";
import { LUECKE_UNVERZICHTBAR, NIVEAU_ABSTAND, NIVEAU_MINDEST } from "@/lib/market/verkaufs-passung";
import { FEHLPLATZ_WERT, KADER_TOP_ANZAHL } from "@/lib/market/transfermarkt-kaderstaerke";
import { assessPlayerMorale } from "@/lib/morale/player-morale-service";
import { getLeagueOf, getLeagueTeamIds } from "@/lib/season/league-split";
import { normalPreisAktivFuer } from "@/lib/resolve/normal-preis";
import { pronomen } from "@/lib/text/pronomen";

export type WichtigkeitStufe = "leistungstraeger" | "stamm" | "rotation" | "ergaenzung";

export const WICHTIGKEIT = {
  /** Ab diesem Punktwert (0 bis 1) gilt die Stufe. */
  abLeistungstraeger: 0.72,
  abStamm: 0.45,
  abRotation: 0.15,
  /** Anteile von Punkte-Rang, Marktwert-Rang und Ersatz; ohne Punkte (Saisonstart) teilen sich Marktwert und Ersatz das Gewicht. */
  gewichtPunkte: 0.35,
  gewichtKader: 0.3,
  gewichtErsatz: 0.35,
  /** So viele Disziplinen ohne Ersatz zaehlen als volle Unersetzlichkeit. */
  ersatzVoll: 4,
  liebling: 0.12,
  kapitaen: 0.08,
  /** KLUB_PHILOSOPHIE: Traeger der Klub-Linie (beste drei auf der Hauptachse). */
  linie: 0.15,
  /** Vielfaches des Richtpreises, das der Klub verlangt. */
  faktor: { leistungstraeger: 2.3, stamm: 1.9, rotation: 1.6, ergaenzung: 1.35 } as Record<WichtigkeitStufe, number>,
  /** Daempfer auf den AUFSCHLAG (Faktor minus 1). */
  /** Restlaufzeit: ab so vielen Saisons zaehlt der Aufschlag voll; im letzten Vertragsjahr durchgehend `restAnteilLetztesJahr` (der Klub braucht ihn bis Saisonende), dazwischen gleitend. */
  vollAbRestSaisons: 2,
  restAnteilLetztesJahr: 0.6,
  /** Der Klub hat ihn selbst als abzugeben eingestuft (ueberzaehlig): vom Aufschlag bleibt nur dieser Rest. */
  willAbgeben: 0.3,
  willWeg: 0.35,
  unzufrieden: 0.6,
  geldnot: 0.4,
  knapp: 0.7,
  /** Titelrennen (Ligaplatz bis hier) oder Abstiegskampf (so viele vom Ende): Stamm und Leistungstraeger kosten mehr. */
  titelBis: 3,
  abstiegLetzte: 3,
  saisonzielPlus: 1.15,
  /** Gegen Auslandsangebote (Gebote rund 110 % des Marktwerts plus Nachlegen) zaehlt hoechstens dieser Faktor. */
  auslandFaktorMax: 1.15,
  /** Nie mehr als so viel Aufschlag und nie ueber diesem Vielfachen des Marktwerts (sofern der Richtpreis nicht schon hoeher liegt): jeder bleibt kaeuflich. */
  faktorMax: 2.6,
  /** NORMALPREIS: Vielfaches des Marktwerts (Basis ist der Marktwert selbst, eine Ergaenzung kostet den Normalpreis). */
  faktorNormal: { leistungstraeger: 2.5, stamm: 1.35, rotation: 1.1, ergaenzung: 1 } as Record<WichtigkeitStufe, number>,
  bremseAbMarktwert: 2.5,
  bremseStaerke: 0.25,
} as const;

export type Wichtigkeit = {
  stufe: WichtigkeitStufe;
  /** 0 bis 1. */
  punktwert: number;
  /** Vielfaches des Richtpreises, nach allen Daempfern. */
  faktor: number;
  /** Ein Satz fuer den Menschen, warum der Klub so viel verlangt (bzw. ihn leicht ziehen laesst). */
  satz: string;
};

export type WichtigkeitEingabe = {
  verkaeuferTeamId: string;
  playerId: string;
  /** Wechselwunsch, falls der Aufrufer ihn schon kennt (`interessenFuer`); sonst hier aus der Moral. */
  wechsel?: "keiner" | "unzufrieden" | "willWeg" | "ehrgeiz" | null;
  /** Auf der Transferliste oder ueberzaehlig: kein Aufschlag. */
  willAbgeben?: boolean;
};

type SpielerZeile = { punkteRang: number | null; wertRang: number; ohneErsatz: number };
type KaderSicht = Map<string, SpielerZeile>;

const sichten = new WeakMap<GameState, Map<string, KaderSicht>>();

/** Punkte (PP-Beitrag) dieser Saison je Spieler. */
function punkteDerSaison(gameState: GameState): Map<string, number> {
  const ids = new Set((gameState.seasonState.matchdayResults ?? []).filter((e) => e.seasonId === gameState.season.id).map((e) => e.id));
  const map = new Map<string, number>();
  for (const e of gameState.seasonState.playerDisciplinePerformances ?? []) {
    if (!ids.has(e.matchdayResultId)) continue;
    map.set(e.playerId, (map.get(e.playerId) ?? 0) + (e.scoreContribution ?? 0));
  }
  return map;
}

/** Rang 1 = groesster Wert. */
function raenge(werte: Array<{ id: string; wert: number }>): Map<string, number> {
  const sortiert = [...werte].sort((a, b) => b.wert - a.wert || (a.id < b.id ? -1 : 1));
  return new Map(sortiert.map((zeile, i) => [zeile.id, i + 1] as const));
}

function baueKaderSicht(gameState: GameState, teamId: string): KaderSicht {
  const imTeam = gameState.rosters.filter((eintrag) => eintrag.teamId === teamId).map((eintrag) => eintrag.playerId);
  const spielerNachId = new Map(gameState.players.map((p) => [p.id, p] as const));
  const punkte = punkteDerSaison(gameState);
  const hatPunkte = imTeam.some((id) => (punkte.get(id) ?? 0) > 0);
  const punkteRaenge = hatPunkte ? raenge(imTeam.map((id) => ({ id, wert: punkte.get(id) ?? 0 }))) : null;
  const wertRaenge = raenge(imTeam.map((id) => ({ id, wert: spielerNachId.has(id) ? marktwertFuer(gameState, spielerNachId.get(id)!) : 0 })));
  const ohneErsatz = new Map<string, number>(imTeam.map((id) => [id, 0] as const));
  for (const disziplinId of DISZIPLINEN_GEORDNET as readonly string[]) {
    const werte: Array<{ id: string; wert: number }> = [];
    for (const id of imTeam) {
      const wert = spielerNachId.get(id)?.disciplineRatings?.[disziplinId];
      if (typeof wert === "number" && Number.isFinite(wert)) werte.push({ id, wert });
    }
    werte.sort((a, b) => b.wert - a.wert || (a.id < b.id ? -1 : 1));
    // Nur an der Spitze (Platz 1 oder 2): ohne ihn rueckt ein deutlich Schwaecherer nach, oder kein Mitspieler liegt auf seinem Niveau.
    for (let i = 0; i < Math.min(2, werte.length); i += 1) {
      const eigen = werte[i]!;
      if (eigen.wert < NIVEAU_MINDEST) continue;
      const andere = werte.filter((w) => w.id !== eigen.id);
      const ersatz = andere.length >= KADER_TOP_ANZAHL ? andere[KADER_TOP_ANZAHL - 1]!.wert : FEHLPLATZ_WERT;
      const niemand = !andere.some((w) => w.wert >= eigen.wert - NIVEAU_ABSTAND);
      if (niemand || eigen.wert - ersatz >= LUECKE_UNVERZICHTBAR * 2) ohneErsatz.set(eigen.id, ohneErsatz.get(eigen.id)! + 1);
    }
  }
  return new Map(imTeam.map((id) => [id, { punkteRang: punkteRaenge?.get(id) ?? null, wertRang: wertRaenge.get(id)!, ohneErsatz: ohneErsatz.get(id)! }] as const));
}

function kaderSicht(gameState: GameState, teamId: string): KaderSicht {
  let jeTeam = sichten.get(gameState);
  if (!jeTeam) sichten.set(gameState, (jeTeam = new Map()));
  let sicht = jeTeam.get(teamId);
  if (!sicht) jeTeam.set(teamId, (sicht = baueKaderSicht(gameState, teamId)));
  return sicht;
}

/** Rang im Kader als Anteil: die ersten zwei zaehlen voll; wegen der Ausdauer-Rotation zaehlen auch Platz 7 bis 11 noch etwas, ab Platz 12 nichts. */
export function rangAnteil(rang: number): number {
  return rang <= 2 ? 1 : rang <= 4 ? 0.75 : rang <= 6 ? 0.55 : rang <= 8 ? 0.35 : rang <= 11 ? 0.2 : 0;
}

export function wichtigkeitPunktwert(e: { punkteRang: number | null; wertRang: number; ohneErsatz: number; liebling: boolean; kapitaen: boolean }): number {
  const ersatz = Math.min(1, e.ohneErsatz / WICHTIGKEIT.ersatzVoll);
  const basis =
    e.punkteRang == null
      ? (WICHTIGKEIT.gewichtKader * rangAnteil(e.wertRang) + WICHTIGKEIT.gewichtErsatz * ersatz) / (WICHTIGKEIT.gewichtKader + WICHTIGKEIT.gewichtErsatz)
      : WICHTIGKEIT.gewichtPunkte * rangAnteil(e.punkteRang) + WICHTIGKEIT.gewichtKader * rangAnteil(e.wertRang) + WICHTIGKEIT.gewichtErsatz * ersatz;
  return Math.min(1, basis + (e.liebling ? WICHTIGKEIT.liebling : 0) + (e.kapitaen ? WICHTIGKEIT.kapitaen : 0));
}

export function wichtigkeitStufe(punktwert: number): WichtigkeitStufe {
  if (punktwert >= WICHTIGKEIT.abLeistungstraeger) return "leistungstraeger";
  if (punktwert >= WICHTIGKEIT.abStamm) return "stamm";
  return punktwert >= WICHTIGKEIT.abRotation ? "rotation" : "ergaenzung";
}

/** Anteil des Aufschlags, der bei dieser Restlaufzeit (Saisons mit Bruchteil) bleibt: wer bald abloesefrei geht, ist weniger zu verteidigen. */
export function restAnteil(restSaisonen: number): number {
  const min = WICHTIGKEIT.restAnteilLetztesJahr;
  return Math.min(1, Math.max(min, min + (1 - min) * (restSaisonen - (WICHTIGKEIT.vollAbRestSaisons - 1))));
}

export type WichtigkeitDaempfer = { restSaisonen: number; wechsel: "keiner" | "unzufrieden" | "willWeg" | "ehrgeiz"; kasse: "geldnot" | "knapp" | "sonst"; saisonziel: boolean; willAbgeben: boolean };

/** Das Vielfache des Richtpreises aus Stufe und Daempfern. */
export function wichtigkeitFaktor(stufe: WichtigkeitStufe, d: WichtigkeitDaempfer, normal = false): number {
  let aufschlag = (normal ? WICHTIGKEIT.faktorNormal : WICHTIGKEIT.faktor)[stufe] - 1;
  if (aufschlag > 0) {
    // NORMALPREIS: wer ihn abgeben will, verlangt keinen Aufschlag; die Vertragslage steckt schon im Grundpreis.
    if (d.willAbgeben) aufschlag *= normal ? 0 : WICHTIGKEIT.willAbgeben;
    if (d.saisonziel && (stufe === "leistungstraeger" || stufe === "stamm")) aufschlag *= WICHTIGKEIT.saisonzielPlus;
    if (!normal) aufschlag *= restAnteil(d.restSaisonen);
    if (d.wechsel === "willWeg") aufschlag *= WICHTIGKEIT.willWeg;
    else if (d.wechsel === "unzufrieden") aufschlag *= WICHTIGKEIT.unzufrieden;
    if (d.kasse === "geldnot") aufschlag *= WICHTIGKEIT.geldnot;
    else if (d.kasse === "knapp") aufschlag *= WICHTIGKEIT.knapp;
  }
  return Math.round(Math.min(WICHTIGKEIT.faktorMax, 1 + aufschlag) * 1000) / 1000;
}

/** Richtpreis mit Aufschlag. Keine feste Obergrenze: ueber `bremseAbMarktwert` x Marktwert (bzw. dem Richtpreis, wenn der schon darueber liegt) waechst der Preis nur noch gedaempft. */
export function preisMitWichtigkeit(richtpreis: number, marktwert: number, faktor: number): number {
  const schwelle = Math.max(richtpreis, marktwert * WICHTIGKEIT.bremseAbMarktwert);
  return Math.round(weicheBremse(richtpreis * faktor, schwelle, WICHTIGKEIT.bremseStaerke) * 100) / 100;
}

/**
 * NORMALPREIS: die Forderung mit Aufschlag. Bei Stamm und Leistungstraeger sitzt er auf dem Marktwert (der Verein haengt an ihm, die Vertragslage senkt nur den Grundpreis),
 * bei Rotation und Ergaenzung auf dem Grundpreis selbst. Weiche Bremse wie bei `preisMitWichtigkeit`.
 * `vertragsFaktor` (FORDERUNGS_GRENZE, Chris 28.12.): beim Leistungstraeger sinkt auch der Aufschlag im letzten Vertragsjahr und im Winter.
 */
export function preisMitAufschlagNormal(grundpreis: number, marktwertGedrueckt: number, w: Pick<Wichtigkeit, "stufe" | "faktor">, marktwert: number, vertragsFaktor = 1): number {
  const gedrueckt = w.stufe === "leistungstraeger" ? marktwertGedrueckt * vertragsFaktor : marktwertGedrueckt;
  const basis = w.stufe === "leistungstraeger" || w.stufe === "stamm" ? Math.max(grundpreis, gedrueckt) : grundpreis;
  const roh = grundpreis + (w.faktor - 1) * basis;
  const schwelle = Math.max(grundpreis, marktwert * WICHTIGKEIT.bremseAbMarktwert);
  return Math.round(weicheBremse(roh, schwelle, WICHTIGKEIT.bremseStaerke) * 100) / 100;
}

/** Titelrennen oder Abstiegskampf in der eigenen Liga (ohne Tabelle oder ohne Punkte: nein). */
function kaempftUmEtwas(gameState: GameState, teamId: string): boolean {
  const standings = gameState.seasonState.standings ?? {};
  const liga = getLeagueOf(gameState, teamId);
  const ids = liga ? getLeagueTeamIds(gameState, liga) : gameState.teams.map((t) => t.teamId);
  const eigene = standings[teamId]?.points ?? 0;
  if (ids.length === 0 || !ids.some((id) => (standings[id]?.points ?? 0) > 0)) return false;
  const platz = 1 + ids.filter((id) => (standings[id]?.points ?? 0) > eigene).length;
  return platz <= WICHTIGKEIT.titelBis || platz > ids.length - WICHTIGKEIT.abstiegLetzte;
}

function wechselAusMoral(gameState: GameState, teamId: string, playerId: string): "keiner" | "unzufrieden" | "willWeg" {
  try {
    const intent = assessPlayerMorale({ gameState, playerId, teamId })?.contractIntent;
    if (intent === "refuses_extension") return "willWeg";
    if (intent === "considering_exit") return "unzufrieden";
  } catch {
    // Die Moral darf den Preis nie blockieren.
  }
  return "keiner";
}

/** Die Wichtigkeit eines Spielers fuer seinen Klub; `null`, wenn er dort nicht im Kader steht. `gameState` ist die Sicht des Verkaeufers (bei Auslandsklubs `sichtFuerVerein`). */
export function wichtigkeitFuer(gameState: GameState, eingabe: WichtigkeitEingabe): Wichtigkeit | null {
  const { verkaeuferTeamId: teamId, playerId } = eingabe;
  const zeile = kaderSicht(gameState, teamId).get(playerId);
  if (!zeile) return null;
  const liebling = lieblingFuerSaison(gameState, teamId)?.playerId === playerId;
  const kapitaen = (gameState.teamCaptains ?? []).some((c) => c.teamId === teamId && c.seasonId === gameState.season.id && c.playerId === playerId);
  const linie = istLinienTraeger(gameState, teamId, playerId) ? ACHSEN_NAME[philosophieFuer(gameState, teamId)!.haupt] : null;
  const punktwert = Math.min(1, wichtigkeitPunktwert({ ...zeile, liebling, kapitaen }) + (linie ? WICHTIGKEIT.linie : 0));
  // Kerntraeger der Linie zaehlt fuer den Klub immer als Leistungstraeger.
  const talent = istTalentKern(gameState, teamId, playerId);
  const stufe = linie || talent ? "leistungstraeger" : wichtigkeitStufe(punktwert);
  const eintrag = gameState.rosters.find((r) => r.teamId === teamId && r.playerId === playerId);
  const kasse = verkaeuferKassenlage(gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0, kaderJahresgehaltAmSpieltag(gameState, teamId, null));
  const daempfer: WichtigkeitDaempfer = {
    restSaisonen: eintrag ? restSaisonenMitBruchteil(gameState, eintrag) ?? eintrag.contractLength ?? WICHTIGKEIT.vollAbRestSaisons : WICHTIGKEIT.vollAbRestSaisons,
    wechsel: eingabe.wechsel ?? wechselAusMoral(gameState, teamId, playerId),
    kasse: kasse === "geldnot" || kasse === "knapp" ? kasse : "sonst",
    saisonziel: kaempftUmEtwas(gameState, teamId),
    willAbgeben: eingabe.willAbgeben === true,
  };
  const normal = normalPreisAktivFuer(gameState);
  return { stufe, punktwert: Math.round(punktwert * 100) / 100, faktor: wichtigkeitFaktor(stufe, daempfer, normal), satz: wichtigkeitSatz(gameState, playerId, stufe, { ...zeile, liebling, kapitaen, linie, talent }, daempfer, normal) };
}

function wichtigkeitSatz(
  gameState: GameState,
  playerId: string,
  stufe: WichtigkeitStufe,
  z: SpielerZeile & { liebling: boolean; kapitaen: boolean; linie: string | null; talent?: boolean },
  d: WichtigkeitDaempfer,
  normal: boolean,
): string {
  const pr = pronomen(gameState.players.find((p) => p.id === playerId));
  if (d.willAbgeben) return normal ? `Der Klub hat ${pr.ihn} übrig und verlangt keinen Aufschlag.` : `Der Klub hat ${pr.ihn} übrig und verlangt nur wenig mehr.`;
  const merkmale: string[] = [];
  if (z.punkteRang != null && z.punkteRang <= 3) merkmale.push(`Nummer ${z.punkteRang} nach Punkten`);
  else if (z.wertRang <= 3) merkmale.push(`Nummer ${z.wertRang} im Kader nach Marktwert`);
  if (z.ohneErsatz > 0) merkmale.push(z.ohneErsatz === 1 ? "in einer Disziplin ohne Ersatz" : `in ${z.ohneErsatz} Disziplinen ohne Ersatz`);
  if (z.linie) merkmale.push(`trägt die ${z.linie}-Linie des Klubs`);
  if (z.talent) merkmale.push("gilt im Klub als großes Talent");
  if (z.kapitaen) merkmale.push("Kapitän");
  if (z.liebling) merkmale.push("Liebling im Klub");
  const klammer = merkmale.length ? ` (${merkmale.join(", ")})` : "";
  const kern =
    stufe === "leistungstraeger"
      ? `${pr.Er} ist dort Leistungsträger${klammer}. Ohne deutlichen Aufpreis gibt der Klub ${pr.ihn} nicht her.`
      : stufe === "stamm"
        ? `${pr.Er} ist dort Stammkraft${klammer}, dafür will der Klub deutlich mehr.`
        : stufe === "rotation"
          ? `${pr.Er} gehört dort zur Rotation${klammer}, der Klub will einen Aufpreis.`
          : normal
            ? `${pr.Er} ist dort nur Ergänzung, der Klub verlangt keinen Aufschlag.`
            : `${pr.Er} ist dort nur Ergänzung, ein kleinerer Aufpreis reicht.`;
  const mildert: string[] = [];
  if (stufe !== "ergaenzung" && stufe !== "rotation") {
    if (d.restSaisonen <= 1 && !normal) mildert.push("der Vertrag läuft bald aus");
    if (d.wechsel === "willWeg" || d.wechsel === "unzufrieden") mildert.push(`${pr.er} will weg`);
    if (d.kasse !== "sonst") mildert.push("der Klub braucht Geld");
  }
  return mildert.length ? `${kern} Aber ${mildert.join(" und ")}.` : kern;
}
