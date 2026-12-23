/**
 * REGEL GEBAEUDE_UEBERSCHUSS (21.12., Gebäude-Konzept G5, Doku `docs/regeln/gebaeude-ueberschuss.md`, Endmodell `geldmodell-stadion-21-12.md` Variante V7).
 *
 * Anlass, Chris 21.12.: „Gebäude als Senke“: Reiche Klubs sollen ihren Überschuss nicht horten, sondern in Gebäude stecken, die Geld bringen (Fanshop, Marketing und Sponsoren,
 * Stadion mit Fans), und nicht nur über die Baufreigabe des Vorstands einen Schritt je Kassensturz. Die Rendite der Gebäude ist die natürliche Senke, keine künstliche Abgabe
 * (Chris: „Fanshop ist vielleicht ein bisschen übertrieben, würde ich jetzt runterregeln. Gegebenenfalls Mehreinnahmen durch Sponsoren oder das Marketing der Spieler. Und was ist mit
 * Stadion?“; Freigabe 21.12. 14:40: „Klingt gut, setz das um und balancier es sauber“).
 *
 * WAS DIE REGEL TUT (nur KI-Klubs und Menschen-Teams mit delegiertem Bereich Gebäude; nach jedem Kassensturz, Spieltag 5, 10, 15):
 *  1. ÜBERSCHUSS = Kasse − 2,5 × Rücklage nach Finanzwert − 5 % der planbaren Einnahmen (Endmodell: Schwelle 5 % statt 10 %, der größte Hebel gegen dicke Polster).
 *  2. JAHRESBUDGET = 50 % des Überschusses der Saison (Endmodell V7: Variantenteil `-b250/5/6/5`, also `ausbau` 0,5, Schwelle 5 %, Verfall 5 %). Gebaut wird nur, was in den Rest dieses Budgets passt (Rest = 0,5 × (Überschuss + schon Verbautes) − schon Verbautes).
 *  3. VIER ARTEN mit festen Anteilen (Bedarf 45 %, Stadion 25 %, Marketing 20 %, Fanshop 10 %; Chris 21.12. „die sollen alle Gebäude benutzen und nicht nur 3“): gebaut wird die Art, in die bisher
 *     (nach Anteil) am wenigsten floss. Bedarf = alle Bedarfs-Gebäude (Reha, Training, Akademie, Scouting, Lagezentrum, Spezialtrakt) nach dem Plan-Wert des Teams (ab 40, Reha ab 28; Rang = Wert − 8 je Stufe).
 *     Marketing und Sponsoren = die Marketing-Zentrale (Stempel `gebaeudeArten`), sonst das Gebäude mit dem besten Plan-Wert; Stadion = ein Arena-Schritt mit voller Auslastung.
 *  4. Einnahmegebäude (Fanshop) zählen nur bis Stufe 3 mit (Konzept 7.2), höchstens zwei Bauten je Kassensturz.
 *  5. Bezahlt aus dem Überschuss, NICHT aus dem Investitionstopf: die Bauten verbrauchen weder Baufreigabe noch Transfer-Topf (Marke `ausUeberschuss` am Ereignis). Die Sparauflage des
 *     Vorstands gilt weiter (keine Gebäude), Kasse, Bauzeit und Obergrenzen auch.
 *
 * NUR NEUE SPIELE (wie `lohnUnten`, Muster `ursprung`): nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert fort und schalten nie von `alt` auf `neu`.
 * Rückweg `OLY_GEBAEUDE_UEBERSCHUSS=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort` (sofort für jeden Spielstand). Abfrage nur `gebaeudeUeberschussAktivFuer(gameState)`,
 * nie `process.env` in einem Rechenweg. Keine Wertungsänderung (Fingerabdruck unberührt).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type GebaeudeUeberschuss = "alt" | "neu";

export type GebaeudeUeberschussWechsel = RegelWechsel<GebaeudeUeberschuss>;

/** `ursprung: "neu"` = das Spiel wurde als Gebäude-Überschuss-Spiel angelegt (einzige Marke, die den Rückweg von der Dauerregel `alt` unterscheidet). */
export type GebaeudeUeberschussStempel = RegelStempel<GebaeudeUeberschuss> & { ursprung?: "neu" };

export const GEBAEUDE_UEBERSCHUSS_VORGABE: GebaeudeUeberschuss = "neu";

/**
 * Die vier Arten (Endmodell `gebaeudeArten` plus BEDARF, Chris 21.12. „die sollen alle Gebäude benutzen und nicht nur 3“): drei Ertrags-Arten (Fanshop, Marketing, Stadion)
 * und die Art „bedarf“ für alle Bedarfs-Gebäude (Reha, Trainingszentrum, Akademie, Scouting, Lagezentrum, Spezialtrakt), gewählt nach dem Bedarf des Teams.
 */
export type UeberschussArt = "fanshop" | "marketing" | "stadion" | "bedarf";
export const UEBERSCHUSS_ARTEN: readonly UeberschussArt[] = ["bedarf", "marketing", "stadion", "fanshop"] as const;

/**
 * Zahlen des Endmodells V7 (`scripts/wirtschafts-benchmark/lang-21-12.ts`, Schalter `-gb34/15/33/45/33/50/…`, Schwelle 5 %). Die Renditen stehen hier nur zur Dokumentation und für die
 * Messung: im Spiel entstehen sie aus den Gebäuden selbst (Fanshop-Betrag, Sponsor-Achse, Ticketeinnahmen).
 */
export const GEBAEUDE_UEBERSCHUSS = {
  /** Schwelle: Überschuss zählt erst über 2,5 × Rücklage plus diesem Anteil der planbaren Einnahmen. */
  schwelleEinnahmen: 0.05,
  /** Vielfaches der Rücklage nach Finanzwert, das der Klub zusätzlich zur Schwelle behält. */
  ruecklageVielfaches: 2.5,
  /** Anteil des Überschusses, der je Saison in Gebäude geht (Endmodell V7, `-b250/5/6/5`: `ausbau` 0,5). */
  jahresAnteil: 0.5,
  /** Verfall der Anlagen je Saison im Modell (5 %); im Spiel sind es Zustand, Unterhalt und Pflege der Gebäude. Nur Dokumentation und Messung. */
  verfall: 0.05,
  /** Stadion-Kapazität im Modell: wirksamer Bestand = Bestand ÷ (1 + Bestand ÷ (Kapazität × Einnahmen)); Fan-Exponent auf Ruf ÷ 55. Nur Dokumentation und Messung. */
  stadionKapazitaet: 3,
  stadionFanExponent: 1.5,
  /**
   * Anteil je Art am Ausbaugeld. Die Ertrags-Arten behalten zusammen 55 % (die Geldsenke bleibt, Fanshop am kleinsten), die Bedarfs-Gebäude bekommen 45 % (Chris 21.12.: alle lebenden Gebäude nutzen,
   * nicht nur Fanshop, Marketing und Stadion). Vorher 34/33/33 (Fanshop/Marketing/Stadion).
   */
  artAnteil: { fanshop: 0.1, marketing: 0.2, stadion: 0.25, bedarf: 0.45 } as Record<UeberschussArt, number>,
  /** Rendite je Saison auf den Bestand (Modell): nur Dokumentation und Messung. Bedarfs-Gebäude bringen kein Geld, sie wirken über Reha, Training, Scouting usw. */
  rendite: { fanshop: 0.015, marketing: 0.045, stadion: 0.05, bedarf: 0 } as Record<UeberschussArt, number>,
  /** Bedarf: ein Gebäude kommt erst ab diesem Wert im KI-Plan in Frage (die Reha schon ab 28, wie die Bau-Schwelle des Plans bei echtem Verletzungs- und Ermüdungsdruck). */
  bedarfSchwelle: 40,
  bedarfSchwelleReha: 28,
  /** Bedarf: Abzug je schon gebaute Stufe beim Reihen, damit zuerst viele Gebäude entstehen und nicht eines sofort auf Stufe 5 geht (die Wahl bleibt am Bedarf: unter der Schwelle wird nie gebaut). */
  bedarfStufenAbzug: 8,
  /** Einnahmegebäude (Fanshop) zählen nur bis zu dieser Stufe mit (Konzept 7.2). */
  einnahmeGebaeudeMaxStufe: 3,
  /** Höchstens so viele Bauten je Kassensturz und Team. */
  maxBautenJeKassensturz: 2,
  /** Stadion: ein Schritt nur, wenn der Schnitt der letzten Heimspiele so voll war (Kapazität sättigt: voll heißt, es lohnt). */
  stadionAuslastungAb: 0.8,
} as const;

const kern = definiereRegelStempel<GebaeudeUeberschuss>({
  feld: "gebaeudeUeberschuss",
  envName: "OLY_GEBAEUDE_UEBERSCHUSS",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: GEBAEUDE_UEBERSCHUSS_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const gebaeudeUeberschussSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { gebaeudeUeberschuss?: GebaeudeUeberschussStempel | null } | null };

/** Wurde dieses Spiel als Gebäude-Überschuss-Spiel angelegt? Die Marke wandert mit jedem Stempel in die nächste Saison. */
function istGebaeudeUeberschussSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.gebaeudeUeberschuss?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Gebäude-Überschuss-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): GebaeudeUeberschuss {
  return istGebaeudeUeberschussSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Führt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function gebaeudeUeberschussStempelNachLaden(gameState: Quelle, schalter?: GebaeudeUeberschuss): GebaeudeUeberschussStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<GebaeudeUeberschuss> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: GebaeudeUeberschussStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).gebaeudeUeberschuss;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, gebaeudeUeberschuss: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergänzt `seasonState.gebaeudeUeberschuss`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleGebaeudeUeberschuss<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, gebaeudeUeberschussStempelNachLaden(gameState as Quelle), istGebaeudeUeberschussSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleGebaeudeUeberschussNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.gebaeudeUeberschuss) && !istGebaeudeUeberschussSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function gebaeudeUeberschussFuer(gameState: Quelle, matchdayId?: string | null): GebaeudeUeberschuss {
  const stempel = gameState?.seasonState?.gebaeudeUeberschuss;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_GEBAEUDE_UEBERSCHUSS=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function gebaeudeUeberschussNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_GEBAEUDE_UEBERSCHUSS"] ?? process.env["OLY_GEBAEUDE_UEBERSCHUSS"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function gebaeudeUeberschussAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || gebaeudeUeberschussNotbremse()) return false;
  return gebaeudeUeberschussFuer(gameState, matchdayId) === "neu";
}

/** Überschuss in C: Kasse − 2,5 × Rücklage − 5 % der Einnahmen (nie unter 0). Rein, EINE Rechnung für KI-Lauf, Messung und Anzeige. */
export function gebaeudeUeberschussBetrag(input: { kasse: number; ruecklage: number; einnahmen: number }): number {
  const z = GEBAEUDE_UEBERSCHUSS;
  return Math.max(0, input.kasse - z.ruecklageVielfaches * input.ruecklage - z.schwelleEinnahmen * input.einnahmen);
}

/**
 * Was die Saison noch in Gebäude gehen darf: Jahresanteil (50 %) des Überschusses VOR den Bauten dieser Saison, abzüglich dessen, was schon verbaut ist (nie unter 0).
 * `schonVerbaut` = Summe der Kosten der Überschuss-Bauten dieser Saison; der Überschuss `ueberschuss` ist der heutige (nach diesen Bauten), der vor den Bauten ist `ueberschuss + schonVerbaut`.
 */
export function gebaeudeUeberschussRest(ueberschuss: number, schonVerbaut: number): number {
  const a = GEBAEUDE_UEBERSCHUSS.jahresAnteil;
  return Math.max(0, a * (Math.max(0, ueberschuss) + Math.max(0, schonVerbaut)) - Math.max(0, schonVerbaut));
}

/** Reihenfolge der Arten für den nächsten Bau: die mit dem geringsten bisherigen Anteil am Budget zuerst (Gleichstand: Bedarf, Marketing, Stadion, Fanshop: wer nichts verbaut hat, beginnt mit den Bedarfs-Gebäuden). */
export function ueberschussArtenReihenfolge(verbautJeArt: Partial<Record<UeberschussArt, number>>, anteile?: Record<UeberschussArt, number>): UeberschussArt[] {
  const z = anteile ?? GEBAEUDE_UEBERSCHUSS.artAnteil;
  return [...UEBERSCHUSS_ARTEN].sort((a, b) => {
    const da = (verbautJeArt[a] ?? 0) / z[a];
    const db = (verbautJeArt[b] ?? 0) / z[b];
    return da - db || UEBERSCHUSS_ARTEN.indexOf(a) - UEBERSCHUSS_ARTEN.indexOf(b);
  });
}
