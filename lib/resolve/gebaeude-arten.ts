/**
 * REGEL GEBAEUDE_ARTEN (21.12., Gebäude-Konzept G3 + G4, Doku `docs/regeln/gebaeude-arten.md`, Endmodell `geldmodell-stadion-21-12.md` Variante V7).
 *
 * Anlass, Chris 21.12.: „Fanshop ist vielleicht ein bisschen übertrieben, würde ich jetzt runterregeln. Gegebenenfalls Mehreinnahmen durch Sponsoren oder das Marketing der Spieler. Und was
 * ist mit Stadion?“; Freigabe 14:40: „Klingt gut, setz das um und balancier es sauber“. Zwei Dinge unter EINEM Stempel, weil sie zusammen die Gebäude-Rendite auf das Modellniveau bringen:
 *  1. G3 FANARTIKEL: der Fanshop zahlt nur noch etwa 1,5 % seiner Baukosten je Saison (statt etwa 17 %), mal einem sanften Fan-Faktor (Fanbasis gegen Liga-Schnitt, Wurzel, 0,75 bis 1,35,
 *     kein harter Deckel), und bremst den Fan-Schwund (5 % je Stufe ab Stufe 2).
 *  2. G4 MARKETING-ZENTRALE: neues Gebäude (fünf Stufen) mit etwa 4,5 % der Baukosten je Saison als Sponsor- und Marketing-Einnahme, mal der Beliebtheit des Teams (wie die Arena).
 *  Das Stadion (etwa 5 %, Fan-Faktor) bleibt, wie es ist.
 *
 * NUR NEUE SPIELE (wie `gebaeudeUeberschuss`, Muster `ursprung`): nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert fort und schalten nie von `alt` auf
 * `neu`. In einem `alt`-Spiel bleibt der Fanshop wie bisher und die Marketing-Zentrale ist nicht baubar. Rückweg `OLY_GEBAEUDE_ARTEN=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`.
 * Abfrage nur `gebaeudeArtenAktivFuer(gameState)`, nie `process.env` in einem Rechenweg. Keine Wertungsänderung (Fingerabdruck unberührt).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { gebaeudeWerteAktivFuer } from "@/lib/resolve/gebaeude-werte";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type GebaeudeArten = "alt" | "neu";

export type GebaeudeArtenWechsel = RegelWechsel<GebaeudeArten>;

/** `ursprung: "neu"` = das Spiel wurde als Gebäude-Arten-Spiel angelegt (einzige Marke, die den Rückweg von der Dauerregel `alt` unterscheidet). */
export type GebaeudeArtenStempel = RegelStempel<GebaeudeArten> & { ursprung?: "neu" };

export const GEBAEUDE_ARTEN_VORGABE: GebaeudeArten = "neu";

const kern = definiereRegelStempel<GebaeudeArten>({
  feld: "gebaeudeArten",
  envName: "OLY_GEBAEUDE_ARTEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: GEBAEUDE_ARTEN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const gebaeudeArtenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { gebaeudeArten?: GebaeudeArtenStempel | null } | null };

/** Wurde dieses Spiel als Gebäude-Arten-Spiel angelegt? Die Marke wandert mit jedem Stempel in die nächste Saison. */
function istGebaeudeArtenSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.gebaeudeArten?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Gebäude-Arten-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): GebaeudeArten {
  return istGebaeudeArtenSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Führt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function gebaeudeArtenStempelNachLaden(gameState: Quelle, schalter?: GebaeudeArten): GebaeudeArtenStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<GebaeudeArten> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: GebaeudeArtenStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).gebaeudeArten;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, gebaeudeArten: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergänzt `seasonState.gebaeudeArten`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleGebaeudeArten<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, gebaeudeArtenStempelNachLaden(gameState as Quelle), istGebaeudeArtenSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleGebaeudeArtenNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.gebaeudeArten) && !istGebaeudeArtenSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function gebaeudeArtenFuer(gameState: Quelle, matchdayId?: string | null): GebaeudeArten {
  const stempel = gameState?.seasonState?.gebaeudeArten;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_GEBAEUDE_ARTEN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function gebaeudeArtenNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_GEBAEUDE_ARTEN"] ?? process.env["OLY_GEBAEUDE_ARTEN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function gebaeudeArtenAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || gebaeudeArtenNotbremse()) return false;
  // Die neuen Geldgebäude (`gebaeudeWerte`, 24.12.) bauen auf Fanartikel-Fanshop und Marketing-Zentrale auf, auch in laufenden Spielen ab dem Saisonwechsel.
  return gebaeudeArtenFuer(gameState, matchdayId) === "neu" || gebaeudeWerteAktivFuer(gameState, matchdayId);
}

/**
 * ZAHLEN (21.12., Endmodell V7 `gebaeudeArten`: Fanshop 1,5 %, Marketing 4,5 %, Stadion 5 % Rendite auf den Bestand; Verfall 5 % = Unterhalt plus Pflege der Gebäude).
 * Die Beträge sind die Rendite auf die AUFGELAUFENEN Baukosten der Stufe (Fanshop 10/29/52/88/144 C, Marketing-Zentrale 8/22/45/81/137 C), gerundet auf 0,1 C. Alles weiche Zahlen,
 * kein harter Deckel; geeicht am Benchmark-Modell (`scripts/wirtschafts-benchmark/gebaeude-arten-21-12.ts`, `docs/regeln/gebaeude-arten.md`).
 */
export const GEBAEUDE_ARTEN = {
  /** FANARTIKEL: Einnahme je Saison (C) auf Stufe 1 bis 5 bei Fan-Faktor 1 (alt: 3,9/7,8/11,7/17,2/25,0). */
  fanartikelBetrag: [0.2, 0.4, 0.8, 1.3, 2.2] as readonly number[],
  /** Fan-Faktor = Wurzel aus (Fanbasis des Teams ÷ Schnitt der Liga), weich begrenzt auf diesen Bereich. */
  fanFaktorMin: 0.75,
  fanFaktorMax: 1.35,
  /** Fanbindung: der Abkühl-Schwund der Fanbasis je Spieltag sinkt um diesen Anteil je Stufe (Stufe 5 = 25 %). */
  schwundBremseJeStufe: 0.05,
} as const;

/** Fanartikel-Betrag der Stufe (C je Saison, vor Zustand und Liga-Rabatt). */
export function fanartikelBetragFuerStufe(stufe: number, fanFaktor = 1): number {
  const i = Math.max(0, Math.min(5, Math.round(stufe))) - 1;
  if (i < 0) return 0;
  return (GEBAEUDE_ARTEN.fanartikelBetrag[i] ?? 0) * fanFaktor;
}

/** WEICHE Grenze statt hartem Deckel (Chris 20.12.): Wurzelwert r um 1, nach oben und unten gleitend gegen 1,35 bzw. 0,75 (tanh), nie ein Knick. Nahe 1 ist der Faktor r selbst. */
function weicheGrenze(r: number): number {
  const oben = GEBAEUDE_ARTEN.fanFaktorMax - 1;
  const unten = 1 - GEBAEUDE_ARTEN.fanFaktorMin;
  return r >= 1 ? 1 + oben * Math.tanh((r - 1) / oben) : 1 - unten * Math.tanh((1 - r) / unten);
}

/** Fan-Faktor eines Teams: Wurzel aus Fanbasis ÷ Schnitt aller gespeicherten Arena-Stände, weich gegen 0,75 bis 1,35 (nie ein harter Deckel). 1 ohne Daten. Liest nur den Spielstand, rein. */
export function fanartikelFanFaktor(gameState: Pick<GameState, "seasonState"> | null | undefined, teamId: string): number {
  const staende = gameState?.seasonState?.arena as Record<string, { fanbasis?: number } | undefined> | undefined;
  const eigen = staende?.[teamId]?.fanbasis;
  if (!staende || typeof eigen !== "number" || !(eigen > 0)) return 1;
  let summe = 0;
  let n = 0;
  for (const s of Object.values(staende)) {
    const f = s?.fanbasis;
    if (typeof f === "number" && f > 0) {
      summe += f;
      n += 1;
    }
  }
  if (n === 0 || !(summe > 0)) return 1;
  return weicheGrenze(Math.sqrt(eigen / (summe / n)));
}

/** Wirkungstext der Fanartikel-Stufe (ersetzt „+25.0 Cash/Saison“ im neuen Regelstand): Betrag bei Fan-Faktor 1, Fanbindung in Prozent. */
export function fanartikelWirkungText(stufe: number): string {
  const s = Math.max(1, Math.min(5, Math.round(stufe)));
  const betrag = fanartikelBetragFuerStufe(s).toFixed(1);
  const bremse = Math.round(GEBAEUDE_ARTEN.schwundBremseJeStufe * s * 100);
  return `+${betrag} Cash/Saison × Fan-Faktor · Fan-Schwund −${bremse} %`;
}

/** Beschreibung des Fanshops als Fanartikel-Gebäude (ersetzt „Erzeugt langsames saisonales Cash-Income“ im neuen Regelstand). */
export const FANARTIKEL_BESCHREIBUNG = "Fanartikel für die Fans: kleiner Ertrag mal Fan-Faktor, bremst den Fan-Schwund. Eine Senke, kein Geldbringer.";

/** Wird die Beliebtheit des Teams auf die Einnahme gerechnet (Arena und Marketing-Zentrale)? EINE Frage für Buchung, Vorschau, Anzeige. */
export function einnahmeBeliebtheitSkaliert(facilityId: string, teamFacilities?: { gebaeudeWerte?: { geld?: unknown } } | null): boolean {
  // GEBAEUDE_WERTE (24.12., Scheibe 3): die neue Marketing-Zentrale schlägt Prozente auf das Marketing-Geld auf, in dem die Beliebtheit schon steckt.
  if (facilityId === "marketing_center" && teamFacilities?.gebaeudeWerte?.geld) return false;
  return facilityId === "arena_upgrade" || facilityId === "marketing_center";
}
