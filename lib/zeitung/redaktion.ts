/**
 * DIE REDAKTION (02.01.): Claude (Sonnet) schreibt Ueberschriften und Texte des Arenaboten. Doku `docs/regeln/zeitung.md`.
 *
 *  - Reine Anzeige, kein Regel-Stempel. SCHALTER `OLY_ZEITUNG_CLAUDE=an` (Standard AUS), Schluessel `OLY_CLAUDE_KEY` oder `ANTHROPIC_API_KEY`.
 *  - Einmal je Meldung: vor dem Aufruf wird die Zeile in `zeitung_texte` belegt. Was bezahlt wurde (auch verworfen oder
 *    Zeitlimit), wird nie neu angefragt; nach einem Fehler ohne Antwort (Schluessel, Guthaben, Netz) nach einer Pause wieder.
 *  - Nie warten: die Seite liefert sofort die Vorlagen, der Aufruf laeuft im Hintergrund.
 *  - Dieselbe Anbindung, derselbe Monatsdeckel und dieselbe Ersteller-Sperre wie der Claude-Draft (`lib/draft/claude-draft.ts`).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { claudeDraftErstellerGesperrt, frageClaudeMitZeitlimit, schluessel as serverSchluessel } from "@/lib/draft/claude-draft";
import { bucheAufruf, deckelErreicht, kostenUsd } from "@/lib/draft/claude-draft-budget";
import { managerZiele } from "@/lib/namen/manager";
import type { PersistenceService } from "@/lib/persistence/types";
import { getDatabase } from "@/lib/persistence/sqlite";
import { ladeSaison, zeitungsLigen, type Saison } from "@/lib/zeitung/lage";
import { REDAKTION_FORMAT, REDAKTION_SYSTEM, baueAuftrag, istBeschreibbar, leseAntwort, mitGeschriebenen, pruefeText, schluesselJe, setzeText, zuSchreiben, type Namen, type RedaktionsText } from "@/lib/zeitung/redaktion-text";
import type { Ausgabe, Meldung } from "@/lib/zeitung/typen";
import { klubAnzeige } from "@/lib/zeitung/wechsel";
import { kuerzelVon } from "@/lib/zeitung/verlinken";

export const REDAKTION_MODELL_STANDARD = "claude-sonnet-5-6";
const modell = () => process.env.OLY_ZEITUNG_CLAUDE_MODELL || REDAKTION_MODELL_STANDARD;
const zeitMs = () => Number(process.env.OLY_ZEITUNG_CLAUDE_ZEIT_MS) || 120_000;
/** Nach einem Fehler ohne Antwort (nichts bezahlt) so lange nicht mehr versuchen. */
export const PAUSE_NACH_FEHLER_MS = 10 * 60_000;

export const redaktionAn = () => (process.env.OLY_ZEITUNG_CLAUDE ?? "").trim().toLowerCase() === "an" && Boolean(serverSchluessel());

type Ziel = { saveId: string; seasonId: string; nr: number };
type Zeile = { schluessel: string; status: string; payload_json: string | null };

const zeilen = ({ saveId, seasonId, nr }: Ziel) =>
  getDatabase().prepare("SELECT schluessel, status, payload_json FROM zeitung_texte WHERE save_id = ? AND season_id = ? AND nr = ?").all(saveId, seasonId, nr) as Zeile[];

/** Alle Namen, gegen die ein Text geprueft wird: jeder Spieler und jeder Klub, auch aus der Welt draussen. */
function namenVon(saison: Saison, meldungen: Meldung[]): Namen {
  const gs = saison.gameState;
  const spielerIds = new Set([...gs.players.map((p) => p.id), ...meldungen.flatMap((m) => m.spieler)]);
  const klubs = new Map<string, string>();
  for (const k of [...saison.klubs.values(), ...saison.andere.values()]) klubs.set(k.id, k.name);
  for (const id of [...(gs.schattenWelt?.teams ?? []).map((t) => t.id), ...meldungen.flatMap((m) => m.klubs)]) {
    if (!klubs.has(id)) klubs.set(id, klubAnzeige(saison, id).name);
  }
  return {
    spieler: [...spielerIds].flatMap((id) => {
      const p = saison.spieler(id);
      return p ? [{ id, name: p.name }] : [];
    }),
    klubs: [...klubs].map(([id, name]) => ({ id, name })),
    manager: managerZiele(gs),
  };
}

const saisonDerAusgabe = (gameState: GameState, saveId: string) => ladeSaison(gameState, { saveId, liga: zeitungsLigen(gameState).haupt });

/** Gespeicherte Texte in die Ausgabe setzen. Jeder wird gegen die heutigen Fakten neu geprueft; sonst bleibt die Vorlage. */
export function mitRedaktion(gameState: GameState, saveId: string, ausgabe: Ausgabe): Ausgabe {
  const gespeichert = new Map(
    zeilen({ saveId, seasonId: gameState.season.id, nr: ausgabe.spieltag })
      .filter((z) => z.status === "fertig" && z.payload_json)
      .map((z) => [z.schluessel, JSON.parse(z.payload_json!) as RedaktionsText]),
  );
  if (!gespeichert.size) return ausgabe;
  const saison = saisonDerAusgabe(gameState, saveId);
  const alle = zuSchreiben(ausgabe);
  const namen = namenVon(saison, alle);
  const kuerzel = kuerzelVon(saison, ausgabe.spieltag);
  const schluessel = schluesselJe(alle);
  const meldungen = alle.map((m, i) => {
    const t = gespeichert.get(schluessel[i]!);
    return t && istBeschreibbar(m) && !pruefeText(m, t, namen) ? setzeText(m, t, namen, kuerzel) : m;
  });
  return mitGeschriebenen(ausgabe, meldungen);
}

const laufend = new Map<string, Promise<RedaktionsErgebnis | null>>();
const pauseBis = new Map<string, number>();

export type RedaktionsErgebnis = { gefragt: number; uebernommen: number; verworfen: string[]; tokensEin: number; tokensAus: number; usd: number; ms: number; fehler?: string };

/** Was dieser Ausgabe noch fehlt (ohne Zeile in `zeitung_texte`). */
function offene(ziel: Ziel, meldungen: Meldung[]) {
  const da = new Set(zeilen(ziel).map((z) => z.schluessel));
  const schluessel = schluesselJe(meldungen);
  return meldungen.flatMap((m, i) => (istBeschreibbar(m) && !da.has(schluessel[i]!) ? [{ schluessel: schluessel[i]!, m }] : []));
}

/** Schreibt die fehlenden Texte einer Ausgabe mit EINEM Aufruf. Wirft nie; `null` = nichts zu tun. */
export async function schreibeAusgabe(gameState: GameState, saveId: string, ausgabe: Ausgabe): Promise<RedaktionsErgebnis | null> {
  const ziel = { saveId, seasonId: gameState.season.id, nr: ausgabe.spieltag };
  const key = `${saveId}|${ziel.seasonId}|${ziel.nr}`;
  const lauf = laufend.get(key);
  if (lauf) return lauf;
  if (!redaktionAn() || (pauseBis.get(key) ?? 0) > Date.now() || deckelErreicht().erreicht) return null;
  const arbeit = (async (): Promise<RedaktionsErgebnis | null> => {
    const db = getDatabase();
    const fehlt = offene(ziel, zuSchreiben(ausgabe));
    if (!fehlt.length) return null;
    const belege = db.prepare("INSERT OR IGNORE INTO zeitung_texte (save_id, season_id, nr, schluessel, status, created_at) VALUES (?, ?, ?, ?, 'laeuft', ?)");
    const jetzt = new Date().toISOString();
    const meine = db.transaction(() => fehlt.filter((e) => belege.run(saveId, ziel.seasonId, ziel.nr, e.schluessel, jetzt).changes > 0))();
    if (!meine.length) return null;
    const eintraege = meine.map((e, i) => ({ id: `m${i + 1}`, ...e }));
    const frage = baueAuftrag({ saison: ausgabe.saison, spieltag: ausgabe.spieltag }, eintraege);
    const antwort = await frageClaudeMitZeitlimit(frage, { system: REDAKTION_SYSTEM, modell: modell(), maxTokens: 8000, zeitMs: zeitMs(), format: REDAKTION_FORMAT });
    const setze = db.prepare("UPDATE zeitung_texte SET status = ?, payload_json = ? WHERE save_id = ? AND season_id = ? AND nr = ? AND schluessel = ?");
    const merke = (schluessel: string, status: "fertig" | "verworfen", inhalt: unknown) =>
      setze.run(status, JSON.stringify(inhalt), saveId, ziel.seasonId, ziel.nr, schluessel);
    const leer = { gefragt: eintraege.length, uebernommen: 0, verworfen: [] as string[], tokensEin: 0, tokensAus: 0, usd: 0, ms: antwort.ms };
    if (!antwort.ok) {
      // Beim Zeitlimit ist der Aufruf meist trotzdem berechnet: nicht noch einmal. Sonst Belege zuruecknehmen und pausieren.
      bucheAufruf({ modell: modell(), tokensEin: antwort.grund === "zeit" ? Math.ceil(frage.length / 3) : 0, tokensAus: 0, fehler: true });
      if (antwort.grund === "zeit") eintraege.forEach((e) => merke(e.schluessel, "verworfen", { grund: antwort.meldung }));
      else {
        const weg = db.prepare("DELETE FROM zeitung_texte WHERE save_id = ? AND season_id = ? AND nr = ? AND schluessel = ?");
        eintraege.forEach((e) => weg.run(saveId, ziel.seasonId, ziel.nr, e.schluessel));
        pauseBis.set(key, Date.now() + PAUSE_NACH_FEHLER_MS);
      }
      return { ...leer, fehler: antwort.meldung };
    }
    bucheAufruf({ modell: modell(), tokensEin: antwort.tokensEin, tokensAus: antwort.tokensAus });
    const texte = antwort.ende && antwort.ende !== "end_turn" ? new Map<string, RedaktionsText>() : leseAntwort(antwort.text);
    const namen = namenVon(saisonDerAusgabe(gameState, saveId), zuSchreiben(ausgabe));
    const ergebnis = { ...leer, tokensEin: antwort.tokensEin, tokensAus: antwort.tokensAus, usd: kostenUsd(modell(), antwort.tokensEin, antwort.tokensAus) };
    for (const e of eintraege) {
      const t = texte.get(e.id);
      const grund = t ? pruefeText(e.m, t, namen) : `keine Antwort (${antwort.ende ?? "unlesbar"})`;
      if (grund) ergebnis.verworfen.push(`${e.m.z}: ${grund}`);
      else ergebnis.uebernommen += 1;
      merke(e.schluessel, grund ? "verworfen" : "fertig", grund ? { grund, ...t } : t);
    }
    return ergebnis;
  })()
    .catch((fehler) => {
      console.warn("[zeitung-redaktion]", fehler instanceof Error ? fehler.message : fehler);
      pauseBis.set(key, Date.now() + PAUSE_NACH_FEHLER_MS);
      return null;
    })
    .finally(() => laufend.delete(key));
  laufend.set(key, arbeit);
  return arbeit;
}

/**
 * Fuer die Seite: setzt, was schon geschrieben ist, und laesst den Rest der JUENGSTEN Ausgabe im Hintergrund schreiben (alte
 * Ausgaben beim Blaettern kosten nichts). `schreibt` = gleich noch einmal nachsehen lohnt sich.
 */
export function redigiere(
  persistence: Partial<Pick<PersistenceService, "listSaves">>,
  gameState: GameState,
  saveId: string,
  ausgabe: Ausgabe,
): { ausgabe: Ausgabe; schreibt: boolean } {
  try {
    const fertig = mitRedaktion(gameState, saveId, ausgabe);
    const juengste = ausgabe.verfuegbar[ausgabe.verfuegbar.length - 1];
    if (!redaktionAn() || ausgabe.spieltag !== juengste || claudeDraftErstellerGesperrt(persistence, saveId)) return { ausgabe: fertig, schreibt: false };
    const ziel = { saveId, seasonId: gameState.season.id, nr: ausgabe.spieltag };
    const key = `${saveId}|${ziel.seasonId}|${ziel.nr}`;
    const will = laufend.has(key) || ((pauseBis.get(key) ?? 0) <= Date.now() && !deckelErreicht().erreicht && offene(ziel, zuSchreiben(ausgabe)).length > 0);
    // Erst antworten, dann schreiben: der Aufbau der Anfrage soll die Seite nicht aufhalten.
    if (will && !laufend.has(key)) setImmediate(() => void schreibeAusgabe(gameState, saveId, ausgabe));
    return { ausgabe: fertig, schreibt: will };
  } catch (fehler) {
    console.warn("[zeitung-redaktion]", fehler instanceof Error ? fehler.message : fehler);
    return { ausgabe, schreibt: false };
  }
}
