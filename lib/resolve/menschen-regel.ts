/**
 * REGEL MENSCHEN (26.12., Gesamtkonzept, Spur Menschen, Paket M1; Bauplan `bauplan.md` im Projektordner).
 *
 * Chris (26.12.) zu den acht Lücken rund um die Menschen im Verein: „Ja, so bauen“, Lücke 7 „Bewährung ohne Rauswurf“.
 *
 * EIN GEMEINSAMER STEMPEL für die ganze Spur, mit `teile`: welche Pakete DIESES Spiel hat. NUR NEUE SPIELE, und ein neues
 * Spiel bekommt nur die Teile, die beim Anlegen schon gebaut sind (`MENSCHEN_TEILE`). So schaltet ein später gemergtes Paket
 * nie mitten in einem Spiel ein. Laden, Saisonwechsel und Spieltag führen den Stempel fort und legen nie einen an; ein Spiel
 * ohne Stempel bleibt unverändert.
 *
 * NACHRÜSTEN (28.12., Chris' Konzept „Lebendige Welt“): ein Spiel, das beim Anlegen `nachruesten: true` bekommen hat, erhält
 * beim SAISONWECHSEL (nie mitten in der Saison) die inzwischen gebauten Teile aus `MENSCHEN_NACHRUESTBAR`
 * (`ruesteMenschenTeileNach`), vermerkt in `nachgeruestet` und im Spielprotokoll. Ältere Spiele ohne Markierung bleiben gleich.
 * Ein per `OLY_MENSCHEN_AUS` abgeschalteter Teil wird nicht nachgerüstet; `OLY_MENSCHEN_NACHRUESTEN=aus` stoppt das Nachrüsten.
 *
 * EINZIGE ABFRAGE für die Pakete: `menschenTeilAktiv(gameState, "<teil>")`.
 *
 * SCHALTER (nur Server; der Stand steht im Stempel, damit Browser und Server dasselbe sehen):
 *   `OLY_MENSCHEN=alt`               alles aus ab dem nächsten gewerteten Spieltag
 *   `OLY_MENSCHEN=aus-sofort`        Notbremse, wirkt sofort
 *   `OLY_MENSCHEN_AUS=derby,kabine`  einzelne Teile aus (wirkt ab dem nächsten Laden; Variable leeren schaltet sie wieder ein)
 *   `OLY_MENSCHEN_NACHRUESTEN=aus`   beim Saisonwechsel kommt kein neuer Teil dazu
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

/**
 * DIE GEBAUTEN TEILE. Jedes Paket trägt hier seinen Namen ein, sobald es fertig ist (z. B. "derby"). Was hier nicht steht,
 * bekommt kein neues Spiel.
 *   "chronik" = Vereinschronik (M13, lib/chronik/vereins-chronik.ts)
 *   "gespraech" = Ansprache an einen Spieler (M7a, lib/morale/ansprache.ts)
 *   "beziehungen" = Zusammenwachsen (M3, lib/season/menschen/beziehungen.ts)
 *   "form" = Form lenken (M9a, lib/morale/form-lenken.ts und formwoche.ts)
 *   "karriere" = Karriere-Vorzeichen (M11b, lib/alter/karriere-vorzeichen.ts)
 *   "freundschaft-moral" = Freunde, Rivalen und Abschiede wirken auf die Moral (M5, lib/morale/freundschaft-moral.ts)
 *   "derby" = Derbys mit Wirkung auf Fan-Stimmung und Moral (M4, lib/rivalries/derby.ts)
 *   "derby-lebendig" = Derbys wachsen aus Ereignissen, Nachbarn, Wanderpokal (lib/rivalries/derby.ts, derby-lage.ts)
 *   "moral-verhalten" = Moral wirkt auf Training, Hilfe fuer Junge und Wechselwunsch (M9b, lib/morale/moral-verhalten.ts)
 *   "versprechen" = Versprechen, die zaehlen (M8, lib/morale/versprechen.ts)
 *   "sponsortermin" = Sponsorentermin rechtzeitig, KI-Entscheidung im Postfach (M11a, lib/foundation/inbox-sponsor-termin.ts)
 *   "ansage" = Ansage vor dem Spieltag (P8, lib/ansage/ansage.ts; nur Spiele mit Saisonkalender)
 *   "wechsel-am-tisch" = Wer weg will, verlangt bei der Verlaengerung mehr und der Tisch sagt es (W6, lib/morale/moral-verhalten.ts)
 *   "staerke" = Moral und Form zaehlen in der Arena mehr (M10, lib/morale/form-moral-modifikator.ts)
 *   "wiedersehen" = Wiedersehen mit dem alten Klub (Schritt 10a, lib/klub/wiedersehen.ts)
 *   "abschiedssaison" = Nicht jeder kuendigt sein Karriereende an (Schritt 10b, lib/alter/abschiedssaison-kern.ts)
 *   "nachfolger" = Wer die Karriere beendet, bekommt einen Nachfolger mit eigenem Profil (lib/alter/nachfolger.ts)
 *   "karriere-verletzung" = Eine schwere Verletzung kann die Karriere beenden (lib/alter/karriere-aus.ts)
 *   "verzicht" = Aufloesen mit Verzicht (Schritt 9, lib/market/aufloesung-verzicht.ts)
 *   "herz" = Das Herz spricht mit: Heimkehr zum Herzensklub, Treue und Wanderlust (lib/wechsel/herz.ts)
 *   "frust" = Frustausraster und Streit mit den eigenen Leuten, nur zusammen mit Dirty Sport (arena-engine/20-09, lib/morale/frust.ts)
 *   "schicksal" = Schicksalstage: Weltereignisse mit befristeter Wirkung (lib/schicksal/schicksal-kern.ts)
 *   "endspurt" = Briefe in den letzten Spieltagen, nur mit echtem Anlass (lib/ereignisse/katalog-endspurt.ts)
 *   "ansprache-takt" = KI-Klubs sprechen nach Sportchef-Charakter seltener, wenn nichts draengt (lib/morale/ansprache.ts)
 *   "gehaltsmass" = Lohnregler erst ausserhalb 14 bis 16 Spielern, Verlaengerungen folgen magerer Konjunktur (lib/contracts/gehaltsmass.ts)
 *   "aufloesung-ruhe" = Ein Spieler fragt einen KI-Klub nur, wenn der zustimmt (lib/morale/ai-contract-dissolution-service.ts)
 *   "vertragsende-wert" = Der Vertragswert der KI rechnet am Vertragsende keine Abloese mehr ein (lib/contracts/vertragswert.ts). NOCH IN KEINER LISTE: aus, bis eine Marktmessung da ist
 *   "philosophie" = KI-Klubs kaufen, halten und holen Nachwuchs nach ihrer Linie (Achse der Identitaet, lib/ai/klub-philosophie.ts)
 *   "gespraech-zwei" = Das Gespraech: Beschwerde mit Vergleich, Versprechen, Aufschub, stiller Abschied (Lebendige Welt 5, lib/morale/beschwerde.ts)
 *   "gehalt-wert" = Gehaltsbeschwerde nur bis zum eigenen Wert, fair Bezahlte sind nur neidisch (lib/morale/beschwerde-gehalt.ts, neid.ts)
 *   "reisen" = Auswaertsfahrten kosten nach Entfernung, Reisetopf je Liga (lib/reisen/)
 *   "presse" = Er packt aus: geplatzte Gespraeche stehen im Arenaboten, mit Hitze, Fans und Ansehen (lib/morale/presse-kern.ts)
 *   "presse-geruechte" = Wechselgeruechte aus echtem Interesse, jedes dritte eine Ente mit Richtigstellung (lib/morale/presse-geruechte.ts)
 *   "liga-ansehen" = Unsere Ligen gewinnen mit den Jahren an Ansehen: bessere Ausbildung, Stars bleiben eher (lib/liga/liga-ansehen.ts)
 *   "liste-aufstand" = Wer gekraenkt auf der Transferliste steht, wehrt sich: Brief S93, Freunde, Presse (lib/morale/liste-aufstand.ts)
 *   "backstage" = Backstage-Vorfaelle S94 bis S98: Wette, Freund beim Gegner, Formkarte, Preisschild, Kurve (lib/ereignisse/katalog-backstage.ts)
 *   "tipp" = „Ich kenne da jemanden“: Spieler empfehlen Freunde (ersetzt S36), mit Abrechnung und KI-Merkliste (lib/ereignisse/katalog-tipp.ts)
 *   "ansprache-abnutzung" = Ansprachen nutzen sich je Spieler und je Klub ab und koennen danebengehen (lib/morale/ansprache-kern.ts)
 *   "bekannte" = Wer wechselt, bringt bis zu zwei alte Mannschaftskameraden als Bekannte mit; Tipp beim Neuzugang (lib/beziehungen/bekannte.ts). Nur neue Spiele, nicht nachruestbar
 *   "familie" = Familie und Ehe zaehlen mehr als Freundschaft: Moral, Wechsel, kein Verblassen (lib/beziehungen/familie.ts). NUR NEUE SPIELE, nicht nachruestbar
 */
export const MENSCHEN_TEILE: readonly string[] = ["chronik", "gespraech", "beziehungen", "form", "karriere", "freundschaft-moral", "derby", "moral-verhalten", "versprechen", "sponsortermin", "kabine", "kabine-paare", "staerke", "wechsel-pflege", "ansage", "wechsel-am-tisch", "frust", "zwei-ja", "wiedersehen", "herz", "gespraech-zwei", "abschiedssaison", "verzicht", "derby-lebendig", "reisen", "presse", "presse-geruechte", "spieler-tisch", "nachfolger", "schicksal", "endspurt", "ansprache-takt", "liga-ansehen", "gehaltsmass", "aufloesung-ruhe", "philosophie", "karriere-verletzung", "gehalt-wert", "liste-aufstand", "backstage", "ansprache-abnutzung", "tipp", "familie", "bekannte"];

/**
 * TEILE, DIE BEIM SAISONWECHSEL IN MARKIERTE LAUFENDE SPIELE NACHKOMMEN DÜRFEN (Konzept „Lebendige Welt“, Schritte 5 bis 11).
 * Ein Name wirkt erst, wenn er auch in `MENSCHEN_TEILE` steht (Teil fertig gebaut). Ein Teil kommt nur hierher, wenn er
 * mitten in einer Laufbahn ohne Vorgeschichte starten kann (fehlende Daten = leer, keine Einrichtung beim Anlegen).
 */
export const MENSCHEN_NACHRUESTBAR: readonly string[] = [
  "gespraech-zwei", // Schritt 5: Das Gespräch
  "spieler-tisch", // Schritt 6: Am Tisch mit dem Spieler
  "markt-antwortet", // Schritt 7: Der Markt antwortet
  "herz", // Schritt 8: Das Herz spricht mit
  "verzicht", // Schritt 9: Auflösen mit Verzicht
  "wiedersehen", // Schritt 10a
  "abschiedssaison", // Schritt 10b
  "legenden", // Schritt 10c
  "mentor", // Schritt 11
  "nachfolger", // K0: Nachfolger statt Wiedergeburt
  "karriere-verletzung", // Karriereende durch schwere Verletzung
  "derby-lebendig", // Heimat, Schritt 2: Derbys wachsen aus Ereignissen
  "reisen", // Heimat und Reisen, Schritt 3
  "presse", // Presse P1: Er packt aus (nur laufende Saison, ohne Vorgeschichte)
  "presse-geruechte", // Presse P2: Gerüchte (nur laufende Saison, ohne Vorgeschichte)
  "schicksal", // Schicksalstage
  "endspurt", // 29.12.: Endspurt-Briefe
  "ansprache-takt", // 29.12.: KI-Ansprache seltener
  "liga-ansehen", // Unsere Ligen gewinnen gegen das Ausland an Ansehen
  "gehaltsmass",
  "gehalt-wert", // 31.12.: Gehaltsbeschwerde nach eigenem Wert
  "aufloesung-ruhe",
  "liste-aufstand", // 31.12.: Aufstand gegen die Transferliste (ohne Vorgeschichte)
  "backstage", // 01.01.: Backstage-Vorfälle S94 bis S98 (ohne Vorgeschichte)
  "philosophie", // KI-Klubs nach eigener Linie (29.12.)
];

export type MenschenRegel = "alt" | "neu";

export type MenschenRegelWechsel = RegelWechsel<MenschenRegel>;

/** `ursprung: "neu"` = mit der Regel angelegt; `teile` = beim Anlegen gebaut; `aus` = derzeit per `OLY_MENSCHEN_AUS` abgeschaltet;
 *  `nachruesten` = beim Anlegen für spätere Teile markiert; `nachgeruestet` = was bei welchem Saisonwechsel dazukam. */
export type MenschenRegelStempel = RegelStempel<MenschenRegel> & {
  ursprung?: "neu";
  teile?: string[];
  aus?: string[];
  nachruesten?: boolean;
  nachgeruestet?: Array<{ seasonId: string; teile: string[] }>;
};

export const MENSCHEN_REGEL_VORGABE: MenschenRegel = "neu";

const kern = definiereRegelStempel<MenschenRegel>({
  feld: "menschenRegel",
  envName: "OLY_MENSCHEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: MENSCHEN_REGEL_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const menschenRegelSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { menschenRegel?: MenschenRegelStempel | null } | null };

/** Die per `OLY_MENSCHEN_AUS` abgeschalteten Teile (Komma- oder Leerzeichen-Liste). */
export function menschenTeileAusSchalter(): string[] {
  const roh = process.env["NEXT_PUBLIC_OLY_MENSCHEN_AUS"] || process.env["OLY_MENSCHEN_AUS"] || "";
  return [...new Set(roh.toLowerCase().split(/[\s,;]+/).filter(Boolean))].sort();
}

function notbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_MENSCHEN"] || process.env["OLY_MENSCHEN"] || "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

function stempelVon(gameState: Quelle | null | undefined): MenschenRegelStempel | null {
  const stempel = gameState?.seasonState?.menschenRegel;
  return stempel?.ursprung === "neu" && stempel.wechsel?.length ? stempel : null;
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(
  gameState: T,
  stempel: RegelStempel<MenschenRegel> | null,
  teile: readonly string[],
  nachruestung: Pick<MenschenRegelStempel, "nachruesten" | "nachgeruestet"> = {},
): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const aus = menschenTeileAusSchalter();
  const neu: MenschenRegelStempel = {
    seasonId: stempel.seasonId,
    wechsel: stempel.wechsel,
    ursprung: "neu",
    teile: [...teile],
    ...(aus.length ? { aus } : {}),
    ...(nachruestung.nachruesten ? { nachruesten: true } : {}),
    ...(nachruestung.nachgeruestet?.length ? { nachgeruestet: nachruestung.nachgeruestet } : {}),
  };
  if (JSON.stringify(gameState.seasonState.menschenRegel) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, menschenRegel: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: führt einen vorhandenen Stempel fort, legt nie einen an. Rein und idempotent. */
export function stempleMenschenRegel<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  const vorhanden = stempelVon(gameState as Quelle);
  if (!vorhanden) return gameState;
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, kern.schalter()), vorhanden.teile ?? [], vorhanden);
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit den heute gebauten Teilen. Rein und idempotent. */
export function stempleMenschenRegelNeuesSpiel<T extends Pick<GameState, "seasonState" | "season">>(
  gameState: T,
  teile: readonly string[] = MENSCHEN_TEILE,
): T {
  if (!gameState?.seasonState) return gameState;
  if (stempelVon(gameState as Quelle)) return stempleMenschenRegel(gameState);
  if (kern.schalter() === "alt") return gameState;
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, "neu"), teile, { nachruesten: true });
}

function nachruestenAbgeschaltet(): boolean {
  const roh = (process.env["OLY_MENSCHEN_NACHRUESTEN"] ?? "").trim().toLowerCase();
  return ["alt", "aus", "0", "false", "nein", "off"].includes(roh);
}

/**
 * Teile, die auch ein ALTSTAND ganz ohne Stempel am Saisonwechsel bekommt (Chris 31.12.: laufende Spiele ab dem naechsten
 * Saisonwechsel). Bewusst einzeln benannt: ein Altstand bekommt dadurch NICHT die ganze Spur Menschen.
 */
export const MENSCHEN_ALTSTAND: readonly string[] = ["liste-aufstand", "backstage"];

/**
 * NUR VOM SAISONWECHSEL GERUFEN, auf dem Stand der NEUEN Saison: ergänzt fertige, nachrüstbare Teile, die diesem Spiel
 * fehlen, und führt den Stempel auf die neue Saison. Trägt der Stempel die Saison schon, passiert nichts (ein zweiter
 * Aufruf oder ein späteres Update kann so nie mitten in der Saison etwas ändern).
 */
export function ruesteMenschenTeileNach<T extends Pick<GameState, "seasonState" | "season">>(
  gameState: T,
  gebaut: readonly string[] = MENSCHEN_TEILE,
  nachruestbar: readonly string[] = MENSCHEN_NACHRUESTBAR,
): { gameState: T; neu: string[] } {
  const vorhanden = stempelVon(gameState as Quelle);
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  const altstand = !gameState?.seasonState?.menschenRegel;
  if (!saisonId || (!altstand && (!vorhanden?.nachruesten || vorhanden.seasonId === saisonId))) return { gameState, neu: [] };
  if (notbremse() || kern.schalter() === "alt" || nachruestenAbgeschaltet()) return { gameState, neu: [] };
  if (!vorhanden) {
    // ALTSTAND: nur die benannten Teile, ohne `nachruesten`, damit spaetere Pakete nicht von selbst dazukommen.
    const aus = menschenTeileAusSchalter();
    const neu = MENSCHEN_ALTSTAND.filter((t) => gebaut.includes(t) && !aus.includes(t));
    if (!neu.length) return { gameState, neu: [] };
    return { gameState: schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, "neu"), neu, { nachgeruestet: [{ seasonId: saisonId, teile: neu }] }), neu };
  }
  const teile = vorhanden.teile ?? [];
  const aus = menschenTeileAusSchalter();
  const neu = gebaut.filter((t) => nachruestbar.includes(t) && !teile.includes(t) && !aus.includes(t));
  const nachgeruestet = [...(vorhanden.nachgeruestet ?? []), ...(neu.length ? [{ seasonId: saisonId, teile: neu }] : [])];
  return {
    gameState: schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, "neu"), [...teile, ...neu], {
      nachruesten: true,
      nachgeruestet,
    }),
    neu,
  };
}

/** Gilt die Spur Menschen an diesem Spieltag? Ohne Stempel immer `alt`. */
export function menschenRegelFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): MenschenRegel {
  const stempel = stempelVon(gameState);
  if (!stempel || notbremse()) return "alt";
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  // Zwischen Saisonwechsel und erstem Stempeln gilt der zuletzt gueltige Wert weiter.
  if (stempel.seasonId !== saisonId) return stempel.wechsel[stempel.wechsel.length - 1].format;
  return kern.fuer(gameState, matchdayId);
}

/** EINE Frage fuer alle Pakete der Spur: hat dieses Spiel den Teil, und ist er an? */
export function menschenTeilAktiv(gameState: Quelle | null | undefined, teil: string, matchdayId?: string | null): boolean {
  const stempel = stempelVon(gameState);
  if (!stempel?.teile?.includes(teil) || stempel.aus?.includes(teil)) return false;
  return menschenRegelFuer(gameState, matchdayId) === "neu";
}

/** Bekommt ein Karriereende dieser Saison einen Nachfolger? Auch, wenn der Teil erst beim Saisonwechsel nachgeruestet wird. */
export function nachfolgerKommt(gameState: Quelle | null | undefined): boolean {
  if (menschenTeilAktiv(gameState, "nachfolger")) return true;
  const stempel = stempelVon(gameState);
  return Boolean(stempel?.nachruesten) && !notbremse() && !nachruestenAbgeschaltet() && kern.schalter() === "neu" && !menschenTeileAusSchalter().includes("nachfolger");
}
