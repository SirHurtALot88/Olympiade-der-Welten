/**
 * VORSTAND_GESPRAECH_REGEL „neu" (13.12.): die Ersatzangebote beim Tauschen eines Saisonziels im Vorstandsgespraech.
 * Konzept `docs/design/vorstand-ziel-tausch-07-12.md` (Befund: der Tausch scheiterte mit `kein_ersatz`, weil der Pool je Zielart
 * genau eine Latte kennt), Mockup `public/mockups/vorstand-gespraech-13-12.html` (#ersatz).
 *
 * EINE Quelle fuer Anzeige, Einschaetzung und Buchung (gezeigt = gebucht): `zielTauschAngebote` liefert bis zu drei Plaetze,
 * `tauscheZielMitAngebot` bucht genau das gewaehlte Angebot. Rein auf dem GameState.
 *
 *   Platz 1  gleicher Bereich, andere Zielart (ein schon erfuelltes Ziel kommt mit angehobener Latte, nie als geschenkter Erfolg)
 *   Platz 2  dasselbe Ziel mit anderer Latte, leichter (halber Lohn) oder schwerer (anderthalbfacher Lohn); die Garantie, dass es
 *            bei jedem Ziel mit einer Zahl als Marke ein Angebot gibt
 *   Platz 3  anderer Bereich, nach dem Charakter des Vorstands vorsortiert; fuellt auch Platz 1, wenn dort nichts passt
 * Scheintausche (dasselbe Rangziel unter anderem Namen) fallen weg. Die Widerspruchspruefung bleibt wie bei der Vergabe.
 */
import { vorstandEinZielAktivFuer } from "@/lib/resolve/vorstand-ein-ziel";
import { vereinbarteZielVerschiebung } from "@/lib/finance/vereinbartes-ziel";
import { bereichDesZiels, ersterWiderspruch, kaderUnterSoll, type ZielBereich } from "@/lib/board/vorstand-ziele-erweitert";
import {
  getTeamObjectivePool,
  istZielTauschbar, zielTauschImPool,
  zielTauschZeitfenster,
  type ZielTauschErgebnis,
} from "@/lib/board/team-season-objectives-service";
import {
  lattenArtVon,
  lattenStand,
  LATTE_LOHN_LEICHTER,
  LATTE_LOHN_SCHWERER,
  markeAlsWert,
  neueMarke,
  statusFuerLatte,
  zielLohn,
  type LattenArt,
  type ZielLatte,
} from "@/lib/board/ziel-latte";
import { zielVertrauen } from "@/lib/board/ziel-vertrauen";
import type { GameState, TeamSeasonObjectiveRecord } from "@/lib/data/olyDataTypes";
import { rangRaumDesTeams } from "@/lib/season/rang-schwelle";

export type TauschCharakter = "antreiber" | "kaufmann" | "kassenwart";

export type ZielTauschArt = "gleicher_bereich" | "latte" | "anderer_bereich";

/** Preisaufschlag je Angebot und Charakter auf den Grundpreis 6 (Startwerte, zum Messen; Konzept Abschnitt 2). */
export const ZIELTAUSCH_AUFSCHLAG = {
  gleichwertig: { antreiber: 0, kaufmann: 0, kassenwart: 0 } as Record<TauschCharakter, number>,
  andererBereich: { antreiber: 3, kaufmann: 3, kassenwart: 3 } as Record<TauschCharakter, number>,
  leichter: { antreiber: 8, kaufmann: 5, kassenwart: 3 } as Record<TauschCharakter, number>,
  schwerer: { antreiber: -4, kaufmann: -3, kassenwart: -2 } as Record<TauschCharakter, number>,
};

/** Welchen Bereich der Charakter als Ersatz bevorzugt (Konzept Abschnitt 1, Platz 3). */
export const ZIELTAUSCH_BEVORZUGT: Record<TauschCharakter, ZielBereich[]> = {
  antreiber: ["sport", "kabine", "kader", "finanzen"],
  kaufmann: ["kader", "finanzen", "sport", "kabine"],
  kassenwart: ["finanzen", "kader", "kabine", "sport"],
};

export type ZielTauschAngebot = {
  /** „ersatz:<objectiveId>", „latte:leichter" oder „latte:schwerer". */
  id: string;
  art: ZielTauschArt;
  wie: "ersatz" | "leichter" | "schwerer";
  bereich: ZielBereich;
  /** Das fertige Ziel, wie es im Spielstand stuende (Stand, Status, Marke, Wirkung). */
  ziel: TeamSeasonObjectiveRecord;
  /** Aufschlag auf den Grundpreis je Charakter. */
  aufschlag: Record<TauschCharakter, number>;
  /** 1 leicht, 2 mittel, 3 schwer (aus dem Abstand zur Marke). */
  schwierigkeit: 1 | 2 | 3;
  markeText: string;
  standText: string;
  abstandText: string;
  /** Vertrauen bei Erreichen (positiv) und bei Verfehlen (positiv geschrieben, wirkt als Abzug). */
  lohnOk: number;
  lohnFail: number;
  rewardCash: number;
  /** Ein Satz: woher das Angebot kommt. */
  herkunft: string;
  /** Wo man es verfolgt. */
  verfolgen: string;
};

const r2 = (v: number) => Math.round(v * 100) / 100;

function einheitC(text: string): string {
  // Einheit C statt „M“ in den Zieltexten (Fund 4 im Konzept: „24M“ statt „24 C“).
  return text.replace(/(\d+(?:[.,]\d+)?)\s?M\b/g, "$1 C");
}

function zeigeZahl(v: unknown): string {
  if (v == null) return "offen";
  if (typeof v === "number") return Number.isInteger(v) ? String(v) : String(Math.round(v * 10) / 10).replace(".", ",");
  return String(v);
}

function labelFuerMarke(o: TeamSeasonObjectiveRecord, art: LattenArt, marke: number): string {
  const id = o.objectiveId;
  if (id === "finance-salary-ratio") return `Gehaltsquote: Ligarang ${marke} oder besser`;
  if (id === "finance-net-transfer-balance") return art.richtung === "min" ? `Cash-Reserve von ${marke} C halten` : `Transferbilanz: Ligarang ${marke} oder besser`;
  if (id === "morale-team-average") return `Team-Moral: Schnitt mindestens ${marke}`;
  if (/Top \d+/.test(o.label)) return o.label.replace(/Top \d+/, `Top ${marke}`);
  return `${einheitC(o.label)} (Marke ${marke})`;
}

function markeText(art: Pick<LattenArt, "richtung">, marke: number): string {
  return art.richtung === "rang" ? `Rang ${zeigeZahl(marke)}` : zeigeZahl(marke);
}

function standUndAbstand(o: TeamSeasonObjectiveRecord, art: LattenArt | null): { stand: string; abstand: string } {
  const stand = lattenStand(o);
  if (!art) return { stand: zeigeZahl(o.currentValue), abstand: "offen" };
  if (stand == null) return { stand: "offen", abstand: "offen" };
  if (art.richtung === "rang") {
    const luft = art.marke - stand;
    return {
      stand: `Rang ${zeigeZahl(stand)}`,
      abstand: luft >= 0 ? `${luft} ${luft === 1 ? "Platz" : "Plätze"} Luft` : `${-luft} ${-luft === 1 ? "Platz" : "Plätze"}`,
    };
  }
  const d = Math.round((art.marke - stand) * 10) / 10;
  return { stand: zeigeZahl(stand), abstand: d <= 0 ? `${zeigeZahl(-d)} Luft` : `${zeigeZahl(d)} fehlen` };
}

function schwierigkeitVon(status: TeamSeasonObjectiveRecord["status"]): 1 | 2 | 3 {
  if (status === "completed") return 1;
  if (status === "failed") return 3;
  return 2;
}

function verfolgenText(o: TeamSeasonObjectiveRecord): string {
  const id = o.objectiveId;
  if (id === "finance-salary-ratio") return "Finanzen › Gehalt zeigt Quote und Ligarang.";
  if (id === "finance-net-transfer-balance") return o.label.startsWith("Cash-Reserve") ? "Die Kasse steht oben im Band und unter Finanzen › Verlauf." : "Finanzen › Transfers zeigt die Bilanz im Ligavergleich.";
  if (id === "morale-team-average") return "Kader › Form und Moral zeigt den Schnitt als Gesicht mit Zahl.";
  if (id === "expectation-rank" || id.startsWith("sport-rank-")) return "Die Tabelle und die Zielkarte zeigen den Rang nach jedem Spieltag.";
  if (id.startsWith("sport-axis-rank-")) return "Ranks › Achsen zeigt den Rang auf dieser Achse.";
  return "Die Zielkarte im Reiter Vorstand zeigt den Stand nach jedem Spieltag.";
}

/** Ein Ziel mit anderer Latte als fertiger Ersatz. `wie`: leichter, schwerer, oder „angehoben“ (schon erfuellt, anderthalbfach). */
function mitLatte(
  gameState: GameState,
  teamId: string,
  o: TeamSeasonObjectiveRecord,
  wie: "leichter" | "schwerer",
  angehoben: boolean,
  ersetzt: { label: string; weil: string },
): { ziel: TeamSeasonObjectiveRecord; marke: number } | null {
  const art = lattenArtVon(o);
  if (!art) return null;
  const teamCount = rangRaumDesTeams(gameState, teamId);
  const marke = neueMarke(art, wie, teamCount, angehoben);
  if (marke === art.marke) return null;
  // Eine Latte, die schon mit dem heutigen Stand erreicht oder nie erreichbar waere, ist kein Angebot: leichter nur, wenn es
  // wirklich leichter wird (der Rang kann nicht unter 1 oder ueber die Ligagroesse).
  const lohn = zielLohn(o);
  const faktor = wie === "leichter" ? LATTE_LOHN_LEICHTER : angehoben ? 1 : LATTE_LOHN_SCHWERER;
  const latte: ZielLatte = {
    richtung: art.richtung,
    marke,
    format: art.format,
    deltaOk: r2(lohn.ok * faktor),
    deltaFail: lohn.fail,
    rewardCash: o.rewardCash && o.rewardCash > 0 ? Math.round(o.rewardCash * faktor * 10) / 10 : undefined,
    // Spaeter Vereinbartes wird nur als Differenz zu dem hier schon Geltenden auf die neue Marke gelegt.
    ...(o.objectiveId === "expectation-rank" && vereinbarteZielVerschiebung(gameState, teamId) ? { verschiebung: vereinbarteZielVerschiebung(gameState, teamId) } : {}),
  };
  const stand = lattenStand(o);
  const status = statusFuerLatte(latte, stand);
  const label = labelFuerMarke(o, art, marke);
  const ziel: TeamSeasonObjectiveRecord = {
    ...o,
    label,
    detail: `Im Gespräch auf eine andere Latte getauscht: ${markeText(art, art.marke)} wird ${markeText(art, marke)}. ${einheitC(o.detail ?? "")}`.trim(),
    targetValue: markeAlsWert(latte, marke),
    status,
    boardConfidenceDelta: status === "completed" ? latte.deltaOk : status === "failed" ? -latte.deltaFail : status === "at_risk" ? -0.15 : 0,
    rewardCash: latte.rewardCash,
    penaltyCash: undefined,
    lattenTausch: latte,
    source: `${o.source}+gespraech_tausch`,
    ersetzt,
  };
  return { ziel, marke };
}

function karte(
  gameState: GameState,
  teamId: string,
  id: string,
  art: ZielTauschArt,
  wie: ZielTauschAngebot["wie"],
  ziel: TeamSeasonObjectiveRecord,
  aufschlag: Record<TauschCharakter, number>,
  herkunft: string,
): ZielTauschAngebot {
  void gameState;
  void teamId;
  const lart = lattenArtVon(ziel);
  const { stand, abstand } = standUndAbstand(ziel, lart);
  // Ziele mit fester Stufe (auch die Pool-Ziele) zeigen am Tisch dieselben Werte wie spaeter in der Liste.
  const fest = zielVertrauen(ziel.objectiveId);
  const lohn = ziel.lattenTausch ? { ok: ziel.lattenTausch.deltaOk, fail: ziel.lattenTausch.deltaFail } : fest ? { ok: fest.erfuellt, fail: Math.abs(fest.verfehlt) } : zielLohn(ziel);
  return {
    id,
    art,
    wie,
    bereich: bereichDesZiels(ziel),
    ziel,
    aufschlag,
    schwierigkeit: schwierigkeitVon(ziel.status),
    markeText: lart ? markeText(lart, lart.marke) : zeigeZahl(ziel.targetValue),
    standText: stand,
    abstandText: abstand,
    lohnOk: lohn.ok,
    lohnFail: lohn.fail,
    rewardCash: ziel.rewardCash ?? 0,
    herkunft,
    verfolgen: verfolgenText(ziel),
  };
}

/** Der Aufschlag eines Angebots fuer einen Charakter. */
export function angebotAufschlag(angebot: Pick<ZielTauschAngebot, "aufschlag">, charakter: TauschCharakter): number {
  return angebot.aufschlag[charakter];
}

/**
 * Bis zu drei Plaetze (die Latte zaehlt mit beiden Richtungen als zwei Karten desselben Platzes). Rein lesend. Leer nur, wenn das
 * Ziel nicht tauschbar ist, das Zeitfenster zu ist, oder weder eine andere Zielart noch eine andere Latte noch ein Ziel eines
 * anderen Bereichs zur Verfuegung steht.
 */
export function zielTauschAngebote(gameState: GameState, teamId: string, zielId: string, charakter: TauschCharakter = "kaufmann"): ZielTauschAngebot[] {
  const stored = (gameState.seasonState.teamSeasonObjectives ?? []).filter((o) => o.seasonId === gameState.season.id && o.teamId === teamId);
  const alt = stored.find((o) => o.objectiveId === zielId);
  if (!alt || !istZielTauschbar(alt) || !zielTauschZeitfenster(gameState).erlaubt) return [];
  const bereich = bereichDesZiels(alt);
  const uebrige = stored.filter((o) => o.objectiveId !== alt.objectiveId);
  const kontext = { kaderUnterSoll: kaderUnterSoll(gameState, teamId) };
  const vorhanden = new Set(stored.map((o) => o.objectiveId));
  const pool = getTeamObjectivePool(gameState, teamId);
  const weil = { label: alt.label, weil: "Im Gespräch mit dem Vorstand getauscht." };
  const altArt = lattenArtVon(alt);

  // EIN ZIEL: steht schon ein Saisonziel (Liga-Rang), kommt kein zweites dazu.
  const hatSaisonZiel = vorstandEinZielAktivFuer(gameState) && uebrige.some((o) => istSaisonRang(o.objectiveId));
  const zweitesZiel = (k: TeamSeasonObjectiveRecord) => hatSaisonZiel && istSaisonRang(k.objectiveId);
  const grundTaugt = (k: TeamSeasonObjectiveRecord) =>
    !vorhanden.has(k.objectiveId) && istZielTauschbar(k) && k.status !== "failed" && !ersterWiderspruch(uebrige, k, kontext) && !istScheintausch(alt, k) && !zweitesZiel(k) && zielTauschImPool(gameState, uebrige, k);

  /** Ein Kandidat als Angebot: offen wie er ist, schon erfuellt mit angehobener Latte (nie ein geschenkter Erfolg). */
  const alsAngebot = (k: TeamSeasonObjectiveRecord, art: ZielTauschArt, aufschlag: Record<TauschCharakter, number>): ZielTauschAngebot | null => {
    if (k.status === "completed") {
      const hoch = mitLatte(gameState, teamId, k, "schwerer", true, weil);
      if (!hoch) return null;
      return karte(gameState, teamId, `ersatz:${k.objectiveId}`, art, "ersatz", hoch.ziel, aufschlag, `Dieses Ziel ist heute schon erfüllt, darum liegt die Marke höher (${markeText(lattenArtVon(hoch.ziel)!, hoch.marke)}).`);
    }
    const ziel: TeamSeasonObjectiveRecord = { ...k, source: `${k.source}+gespraech_tausch`, ersetzt: weil };
    return karte(gameState, teamId, `ersatz:${k.objectiveId}`, art, "ersatz", ziel, aufschlag, art === "gleicher_bereich" ? "Anderes Ziel im selben Bereich." : "Ziel aus einem anderen Bereich.");
  };

  const kandidaten = pool.filter(grundTaugt);
  const gleicher = kandidaten.filter((k) => bereichDesZiels(k) === bereich);
  const andere = kandidaten
    .filter((k) => bereichDesZiels(k) !== bereich)
    .sort((a, b) => ZIELTAUSCH_BEVORZUGT[charakter].indexOf(bereichDesZiels(a)) - ZIELTAUSCH_BEVORZUGT[charakter].indexOf(bereichDesZiels(b)));

  const ergebnis: ZielTauschAngebot[] = [];
  const nimm = (liste: TeamSeasonObjectiveRecord[], art: ZielTauschArt, aufschlag: Record<TauschCharakter, number>): boolean => {
    for (const k of liste) {
      if (ergebnis.some((e) => e.id === `ersatz:${k.objectiveId}`)) continue;
      const a = alsAngebot(k, art, aufschlag);
      if (a) {
        ergebnis.push(a);
        return true;
      }
    }
    return false;
  };

  // Platz 1: gleicher Bereich.
  const platz1 = nimm(gleicher, "gleicher_bereich", ZIELTAUSCH_AUFSCHLAG.gleichwertig);
  // Platz 2: dasselbe Ziel, andere Latte (leichter und schwerer).
  if (altArt) {
    const leichter = mitLatte(gameState, teamId, alt, "leichter", false, weil);
    const schwerer = mitLatte(gameState, teamId, alt, "schwerer", false, weil);
    if (leichter) ergebnis.push(karte(gameState, teamId, "latte:leichter", "latte", "leichter", leichter.ziel, ZIELTAUSCH_AUFSCHLAG.leichter, "Dieselbe Rechnung mit weicherer Marke: halber Lohn."));
    if (schwerer) ergebnis.push(karte(gameState, teamId, "latte:schwerer", "latte", "schwerer", schwerer.ziel, ZIELTAUSCH_AUFSCHLAG.schwerer, "Dieselbe Rechnung mit härterer Marke: anderthalbfacher Lohn."));
  }
  // Platz 3: anderer Bereich (und Ersatz fuer einen leeren Platz 1).
  nimm(andere, "anderer_bereich", ZIELTAUSCH_AUFSCHLAG.andererBereich);
  if (!platz1) nimm(andere, "anderer_bereich", ZIELTAUSCH_AUFSCHLAG.andererBereich);
  // Letzte Reserve: der Widerspruchsfilter ist fuer die Vergabe gedacht; ein Tausch darf nie ohne Angebot enden.
  if (ergebnis.length === 0) {
    const frei = pool.filter((k) => !vorhanden.has(k.objectiveId) && istZielTauschbar(k) && k.status !== "failed" && !istScheintausch(alt, k) && !zweitesZiel(k) && zielTauschImPool(gameState, uebrige, k));
    nimm(frei.filter((k) => bereichDesZiels(k) === bereich), "gleicher_bereich", ZIELTAUSCH_AUFSCHLAG.gleichwertig) ||
      nimm(frei, "anderer_bereich", ZIELTAUSCH_AUFSCHLAG.andererBereich);
  }
  return ergebnis;
}

/** Das Saisonziel ist der Liga-Rang: die Erwartung oder der feste Rang. */
const istSaisonRang = (id: string) => id === "expectation-rank" || /^sport-rank-\d+$/.test(id);

/** Dasselbe Rangziel unter anderem Namen (Rangziel gegen Rangziel gleicher Marke) ist kein Tausch. */
function istScheintausch(alt: TeamSeasonObjectiveRecord, k: TeamSeasonObjectiveRecord): boolean {
  if (!istSaisonRang(alt.objectiveId) || !istSaisonRang(k.objectiveId)) return false;
  const a = lattenArtVon(alt);
  const b = lattenArtVon(k);
  return a != null && b != null && a.marke === b.marke;
}

/** Das gewaehlte Angebot buchen: das Ziel wird getauscht, sonst nichts. Der Aufrufer (Gespraech) verbraucht und bindet. */
export function tauscheZielMitAngebot(gameState: GameState, teamId: string, zielId: string, angebotId: string, charakter: TauschCharakter = "kaufmann"): ZielTauschErgebnis {
  const fehler = (reason: string, meldung: string): ZielTauschErgebnis => ({ ok: false, reason, meldung, gameState });
  const stored = (gameState.seasonState.teamSeasonObjectives ?? []).filter((o) => o.seasonId === gameState.season.id && o.teamId === teamId);
  const alt = stored.find((o) => o.objectiveId === zielId);
  if (!alt) return fehler("ziel_unbekannt", "Dieses Ziel gibt es nicht.");
  if (!istZielTauschbar(alt)) return fehler("ziel_nicht_tauschbar", "Dieses Ziel kann nicht getauscht werden.");
  const zeit = zielTauschZeitfenster(gameState);
  if (!zeit.erlaubt) return fehler("tausch_zu_spaet", zeit.grund ?? "Der Tausch ist jetzt nicht mehr möglich.");
  const angebot = zielTauschAngebote(gameState, teamId, zielId, charakter).find((a) => a.id === angebotId);
  if (!angebot) return fehler("kein_angebot", "Dieses Angebot gibt es nicht (mehr).");
  const neu = angebot.ziel;
  // Beim Tausch gegen dasselbe Ziel (andere Latte) bleibt die Kennung; sonst die des Ersatzziels.
  const teamZiele = stored.map((o) => (o.objectiveId === zielId ? neu : o));
  const andere = (gameState.seasonState.teamSeasonObjectives ?? []).filter((o) => !(o.seasonId === gameState.season.id && o.teamId === teamId));
  const next: GameState = { ...gameState, seasonState: { ...gameState.seasonState, teamSeasonObjectives: [...andere, ...teamZiele] } };
  return {
    ok: true,
    reason: null,
    meldung: `Ziel getauscht: „${alt.label}“ gegen „${neu.label}“.`,
    gameState: next,
    alt: { objectiveId: alt.objectiveId, label: alt.label },
    neu: { objectiveId: neu.objectiveId, label: neu.label },
  };
}
