/**
 * Ein Aufruf an Claude fuer den Messlauf: Kassenbuch (harte Grenze ueber alle Laeufe), Antwort sofort auf Platte (ein abgebrochener Lauf
 * fragt nichts doppelt), nachgemachte Antworten ohne API fuer den Probelauf.
 */
import fs from "node:fs";
import path from "node:path";

/** Harte Grenze je Kassenbuch (ueber alle Prozesse, die es teilen). Chris 22.12.: 15 $ fuer den Lauf ueber 3 Saisons (`OLY_CLAUDE_DECKEL_USD`), Standard 10 $. */
export const DECKEL_GESAMT_USD = Number(process.env.OLY_CLAUDE_DECKEL_USD ?? 10);
const MODELL = process.env.OLY_HANDEL_CLAUDE_MODELL ?? "claude-opus-5-6";
// Listenpreise in $ je Million Tokens (Eingabe, Ausgabe); unbekannte Modelle rechnen mit dem teureren Satz, damit der Deckel haelt.
const PREISE: Record<string, [number, number]> = { "claude-opus-5-6": [4, 20], "claude-sonnet-5-6": [2, 10], "claude-sonnet-5-5": [2, 10], "claude-sonnet-5": [2, 10] };
const preisVon = (modell: string): [number, number] => {
  const [ein, aus] = PREISE[modell] ?? [10, 50];
  return [ein / 1e6, aus / 1e6];
};
const [PREIS_EIN, PREIS_AUS] = preisVon(MODELL);
const MAX_AUSGABE = 6000;

export type Json = Record<string, any>;

export type Kasse = { usd: number; aufrufe: number; fehler: number; ausgelassen: number; ausPlatte: number; ein: number; aus: number; offen: number };

export type AufrufOptionen = {
  /** Ordner des Laufs; darin `antworten/`. */
  ordner: string;
  kassenbuch: string;
  deckelLauf: number;
  /** Nachgemachte Antworten ohne API. */
  attrappe: boolean;
};

export function neueKasse(): Kasse {
  return { usd: 0, aufrufe: 0, fehler: 0, ausgelassen: 0, ausPlatte: 0, ein: 0, aus: 0, offen: 0 };
}

function buchStand(datei: string): { usd: number; eintraege: Json[] } {
  if (!fs.existsSync(datei)) return { usd: 0, eintraege: [] };
  // Ein unlesbares Kassenbuch ist ein Abbruch, kein Neuanfang: sonst waere der Gesamtdeckel weg.
  return JSON.parse(fs.readFileSync(datei, "utf8"));
}

function buche(datei: string, usd: number, art: string) {
  const b = buchStand(datei);
  b.usd = Math.round((b.usd + usd) * 1e6) / 1e6;
  b.eintraege.push({ zeit: new Date().toISOString(), modell: MODELL, art, usd: Math.round(usd * 1e4) / 1e4 });
  fs.mkdirSync(path.dirname(datei), { recursive: true });
  fs.writeFileSync(datei, JSON.stringify(b, null, 1));
}

export function gesamtVerbrauch(kassenbuch: string): number {
  return buchStand(kassenbuch).usd;
}

export type Antwort = { ok: true; json: Json; ausPlatte: boolean } | { ok: false; meldung: string };

export async function frageClaude(
  o: AufrufOptionen,
  kasse: Kasse,
  frage: { schluessel: string; system: string; user: string; schema: Json; attrappe: () => Json },
): Promise<Antwort> {
  const ablage = path.join(o.ordner, "antworten", `${frage.schluessel.replace(/[^A-Za-z0-9_.-]/g, "_")}.json`);
  if (fs.existsSync(ablage)) {
    const alt = JSON.parse(fs.readFileSync(ablage, "utf8"));
    kasse.ausPlatte += 1;
    return { ok: true, json: alt.antwort, ausPlatte: true };
  }
  const lege = (antwort: Json, usd: number, tokens?: { ein: number; aus: number }) => {
    fs.mkdirSync(path.dirname(ablage), { recursive: true });
    fs.writeFileSync(ablage, JSON.stringify({ zeit: new Date().toISOString(), attrappe: o.attrappe, modell: MODELL, usd, tokens, system: frage.system, frage: frage.user, antwort }, null, 1));
  };
  if (o.attrappe) {
    const json = frage.attrappe();
    lege(json, 0);
    kasse.aufrufe += 1;
    kasse.ein += (frage.system.length + frage.user.length) / 3.5;
    return { ok: true, json, ausPlatte: false };
  }
  const key = process.env.OLY_CLAUDE_KEY || process.env.ANTHROPIC_API_KEY;
  if (!key) return { ok: false, meldung: "kein Schluessel (OLY_CLAUDE_KEY)" };
  // Schlimmster Fall: etwa 2,5 Zeichen je Token in der Eingabe, volle Ausgabe.
  const reserve = ((frage.system.length + frage.user.length) / 2.5) * PREIS_EIN + MAX_AUSGABE * PREIS_AUS;
  for (let versuch = 0; versuch < 3; versuch += 1) {
    if (kasse.usd + kasse.offen + reserve > o.deckelLauf || buchStand(o.kassenbuch).usd + kasse.offen + reserve > DECKEL_GESAMT_USD) {
      kasse.ausgelassen += 1;
      return { ok: false, meldung: "Kostendeckel: nicht gefragt" };
    }
    kasse.offen += reserve;
    let status = 0;
    try {
      const antwort = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01", "anthropic-beta": "server-side-fallback-2026-07-01" },
        body: JSON.stringify({
          model: MODELL,
          max_tokens: MAX_AUSGABE,
          fallbacks: "default",
          output_config: { effort: "low", format: { type: "json_schema", schema: frage.schema } },
          system: frage.system,
          messages: [{ role: "user", content: frage.user }],
        }),
        signal: AbortSignal.timeout(240_000),
      });
      status = antwort.status;
      const roh = await antwort.text();
      kasse.offen -= reserve;
      if (!antwort.ok) {
        // Abgelehnte Aufrufe kosten nichts.
        if (status === 429 || status >= 500) {
          await new Promise((r) => setTimeout(r, 4000 * (versuch + 1)));
          continue;
        }
        kasse.fehler += 1;
        return { ok: false, meldung: `HTTP ${status} ${roh.slice(0, 300)}` };
      }
      const j = JSON.parse(roh);
      const ein = (j.usage?.input_tokens ?? 0) + (j.usage?.cache_creation_input_tokens ?? 0) * 1.25 + (j.usage?.cache_read_input_tokens ?? 0) * 0.1;
      const aus = j.usage?.output_tokens ?? 0;
      // Antwortet ein Ersatzmodell (fallbacks), zaehlt dessen Preis.
      const [preisEin, preisAus] = preisVon(typeof j.model === "string" ? j.model : MODELL);
      const usd = ein * preisEin + aus * preisAus;
      kasse.aufrufe += 1;
      kasse.ein += ein;
      kasse.aus += aus;
      kasse.usd += usd;
      buche(o.kassenbuch, usd, frage.schluessel);
      if (j.stop_reason !== "end_turn") {
        kasse.fehler += 1;
        return { ok: false, meldung: `stop_reason ${j.stop_reason}` };
      }
      const json = JSON.parse((j.content ?? []).filter((b: Json) => b.type === "text").map((b: Json) => b.text).join(""));
      lege(json, usd, { ein, aus });
      return { ok: true, json, ausPlatte: false };
    } catch (fehler) {
      // Antwort verloren oder unlesbar: war die Anfrage draussen, zaehlt der schlimmste Fall.
      if (status === 0) {
        kasse.offen -= reserve;
        kasse.usd += reserve;
        buche(o.kassenbuch, reserve, `${frage.schluessel} (ohne Antwort, geschaetzt)`);
      }
      kasse.fehler += 1;
      return { ok: false, meldung: fehler instanceof Error ? fehler.message : String(fehler) };
    }
  }
  kasse.fehler += 1;
  return { ok: false, meldung: "drei Versuche erfolglos" };
}
