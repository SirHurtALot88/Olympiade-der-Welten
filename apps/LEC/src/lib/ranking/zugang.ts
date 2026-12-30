/**
 * Game Ranking: geheimer Link für Claude (Chris 05.12.2026, „mach das mit dem link dann erstelle ich ihn“).
 *
 * Chris erzeugt im Reiter „Dein Profil“ einen Link mit Zufallsschlüssel und gibt ihn Claude im Chat.
 * Über diesen Link darf Claude
 *   - die Rangliste lesen (Spiele mit Chris' Werten, Feedback, Vormerkungen, Profilnotizen) und
 *   - NUR Claude-eigene Felder schreiben (Vorschläge, Scout-Report, Merkmale, Steam-Daten).
 * Chris' Werte, Finished-Bonus, Kommentare, Feedback, Archiv und Koop bleiben für den Link tabu.
 * Chris kann den Link jederzeit neu erzeugen (alter wird ungültig) oder abschalten.
 */
import { randomBytes, timingSafeEqual } from "node:crypto";
import { isPlainObject, type Json, type JsonObject, type StoredDoc } from "./store";

export const ZUGANG_PFAD = "meta/zugang";
/** Eigener Lese-Schlüssel nur für das Handy-Widget (Chris 06.12.2026), getrennt vom Claude-Link. */
export const WIDGET_ZUGANG_PFAD = "meta/widget-zugang";
export const MAX_UPDATES = 500;

/** Felder, die der Claude-Link schreiben darf. Alles andere wird verworfen. */
export const CLAUDE_FELDER = ["claude", "report", "merkmale", "steam", "steamOffen", "claudeQuelle", "subStart", "scoutWunsch", "chatNotizen"] as const;

export function neuerToken(): string {
  return randomBytes(24).toString("hex");
}

/** Vergleich in konstanter Zeit; zu kurze Schlüssel gelten nie. */
export function tokenGleich(erwartet: unknown, gegeben: unknown): boolean {
  if (typeof erwartet !== "string" || typeof gegeben !== "string") return false;
  if (erwartet.length < 32 || gegeben.length !== erwartet.length) return false;
  return timingSafeEqual(Buffer.from(erwartet, "utf8"), Buffer.from(gegeben, "utf8"));
}

const wertVon = (c: Json | undefined, k: string): Json | undefined => {
  if (!isPlainObject(c)) return undefined;
  const e = c[k];
  return isPlainObject(e) ? e.wert : undefined;
};

/**
 * Baut aus einem Update des Claude-Links den erlaubten Patch.
 * Kommt ein neuer Vorschlag (claude), wird die Vormerkung erledigt. Chris' Entscheidungen („übernommen“, „angepasst“ …)
 * werden nur für Kategorien zurückgesetzt, in denen sich Claudes Wert wirklich ändert (Chris 06.12.: Texte verbessern
 * darf seine Entscheidungen nicht löschen). Ohne bekannten Stand (aktuell fehlt) gilt jede Kategorie als geändert.
 */
export function claudePatch(update: unknown, aktuell?: JsonObject | null): JsonObject | null {
  if (!isPlainObject(update)) return null;
  const patch: JsonObject = {};
  for (const f of CLAUDE_FELDER) if (f in update) patch[f] = update[f] as Json;
  if (isPlainObject(patch.claude)) {
    const neu = patch.claude;
    const ent: JsonObject = {};
    for (const k of ["p", "w", "g", "x"]) {
      if (!(k in neu)) continue;
      if (!aktuell || wertVon(aktuell.claude, k) !== wertVon(neu, k)) ent[k] = null;
    }
    if (Object.keys(ent).length) patch.ent = ent;
    if (!("scoutWunsch" in update)) patch.scoutWunsch = false;
  }
  return Object.keys(patch).length ? patch : null;
}

/** Was der Link pro Spiel zeigt: genug zum Scouten und Kalibrieren, ohne Protokoll und Interna. */
export function exportSpiel(d: StoredDoc): JsonObject {
  const g = d.data;
  const s = isPlainObject(g.steam) ? g.steam : null;
  return {
    id: d.id,
    name: g.name ?? d.id,
    genre: g.genre ?? null,
    sub: g.subStart ?? null,
    tags: Array.isArray(g.tags) ? g.tags : [],
    merkmale: Array.isArray(g.merkmale) ? g.merkmale : [],
    chris: isPlainObject(g.chris) ? g.chris : {},
    finished: g.finished ?? null,
    kommentar: g.kommentar ?? "",
    feedback: g.feedback ?? "",
    koop: g.koop ?? null,
    archiv: !!g.archiv,
    scoutWunsch: !!g.scoutWunsch,
    hatVorschlag: isPlainObject(g.claude),
    claude: isPlainObject(g.claude) ? g.claude : null,
    report: isPlainObject(g.report) ? g.report : null,
    ent: isPlainObject(g.ent) ? g.ent : {},
    chatNotizen: Array.isArray(g.chatNotizen) ? g.chatNotizen : [],
    steam: s ? { appid: s.appid ?? null, positiv: s.positiv ?? null, negativ: s.negativ ?? null, stand: s.stand ?? null } : null,
  };
}

/**
 * Chat-Wissen (Chris 27.12.2026): Was Chris im Projektchat über Spiele und seinen Geschmack sagt, mit Begründung.
 * Gehört Claude (schreibbar über den Link), Chris sieht es im Reiter „Dein Profil“. Anders als chatNotizen am Spiel
 * funktioniert es auch für Spiele, die nicht in der Liste stehen (abgelehnt oder nie besessen), und für allgemeine
 * Aussagen („Schleichen stresst“). Aussagen über Chris und über Ramona bleiben getrennt (Feld wer).
 */
export const CHAT_WISSEN_PFAD = "meta/chatwissen";
export const CHAT_WISSEN_MAX = 500;
const ARTEN = ["spiel", "geschmack"] as const;
const WER = ["chris", "ramona", "beide"] as const;
const URTEILE = ["mag", "stoert", "gemischt", "offen"] as const;

const text = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Prüft einen Eintrag; ungültige werden verworfen (null). */
export function chatWissenEintrag(e: unknown): JsonObject | null {
  if (!isPlainObject(e)) return null;
  const id = text(e.id, 80).replace(/[^a-z0-9._-]/gi, "-").toLowerCase();
  const art = ARTEN.find((a) => a === e.art);
  const wer = WER.find((w) => w === e.wer);
  const urteil = URTEILE.find((u) => u === e.urteil);
  const t = text(e.text, 600);
  if (!id || !art || !wer || !urteil || !t) return null;
  const tags = Array.isArray(e.tags) ? e.tags.map((x) => text(x, 40)).filter(Boolean).slice(0, 8) : [];
  const name = text(e.name, 120);
  const appid = typeof e.appid === "number" && Number.isFinite(e.appid) ? Math.trunc(e.appid) : null;
  return { id, art, wer, urteil, text: t, tags, name, appid, datum: text(e.datum, 40), quelle: text(e.quelle, 120) };
}

/**
 * Wendet { upsert: [...], entfernen: [id, …] } auf den Bestand an (gleiche id ersetzt den Eintrag).
 * Gibt null zurück, wenn nichts Gültiges drin ist oder der Bestand über CHAT_WISSEN_MAX wüchse.
 */
export function chatWissenAnwenden(aktuell: unknown, eingabe: unknown): { eintraege: JsonObject[] } | null {
  if (!isPlainObject(eingabe)) return null;
  const alt = isPlainObject(aktuell) && Array.isArray(aktuell.eintraege) ? aktuell.eintraege.filter(isPlainObject) : [];
  const map = new Map<string, JsonObject>(alt.map((e) => [String(e.id), e]));
  let geaendert = false;
  for (const e of Array.isArray(eingabe.upsert) ? eingabe.upsert : []) {
    const ok = chatWissenEintrag(e);
    if (ok) {
      map.set(String(ok.id), ok);
      geaendert = true;
    }
  }
  for (const id of Array.isArray(eingabe.entfernen) ? eingabe.entfernen : []) {
    if (typeof id === "string" && map.delete(id)) geaendert = true;
  }
  if (!geaendert || map.size > CHAT_WISSEN_MAX) return null;
  return { eintraege: [...map.values()] };
}

/**
 * Spieleabende (Chris 28.12.2026, Reiter „Spieleabend“): geplante und gespielte Abende mit Ramona, Franky oder allein, samt
 * Vorbereitung (Figur, Dauer, was auf Ramonas Konto passieren muss) und dem Ergebnis danach. Chris pflegt sie auf der Seite
 * (abende/<id>), Claude legt über den Link Abende an und trägt Ergebnisse aus dem Chat ein.
 */
export const ABEND_MAX = 200;
const ABEND_FUER = ["ramona", "franky", "allein"] as const;
const ABEND_STATUS = ["geplant", "gespielt", "verworfen"] as const;
const ABEND_URTEIL = ["top", "ok", "raus", "offen"] as const;

/** Prüft einen Abend; ungültige werden verworfen (null). */
export function abendEintrag(e: unknown): JsonObject | null {
  if (!isPlainObject(e)) return null;
  const id = text(e.id, 80).replace(/[^a-z0-9._-]/gi, "-").toLowerCase();
  const spiel = text(e.spiel, 120);
  if (!id || !spiel) return null;
  const fuer = ABEND_FUER.find((x) => x === e.fuer) ?? "ramona";
  const status = ABEND_STATUS.find((x) => x === e.status) ?? "geplant";
  const urteil = ABEND_URTEIL.find((x) => x === e.urteil) ?? "offen";
  const datum = /^\d{4}-\d{2}-\d{2}$/.test(text(e.datum, 10)) ? text(e.datum, 10) : "";
  const appid = typeof e.appid === "number" && Number.isFinite(e.appid) ? Math.trunc(e.appid) : null;
  const dauerMin = typeof e.dauerMin === "number" && e.dauerMin >= 0 && e.dauerMin <= 600 ? Math.round(e.dauerMin) : null;
  const vorbereitung = Array.isArray(e.vorbereitung)
    ? e.vorbereitung
        .filter(isPlainObject)
        .map((v) => ({ text: text(v.text, 160), erledigt: v.erledigt === true }))
        .filter((v) => v.text)
        .slice(0, 12)
    : [];
  return { id, spiel, appid, fuer, status, urteil, datum, figur: text(e.figur, 120), dauerMin, vorbereitung, notiz: text(e.notiz, 600) };
}

/** { upsert: [...], entfernen: [id] } → Liste gültiger Abende und zu löschender IDs. */
export function abendeAnwenden(eingabe: unknown): { upsert: JsonObject[]; entfernen: string[] } | null {
  if (!isPlainObject(eingabe)) return null;
  const upsert = (Array.isArray(eingabe.upsert) ? eingabe.upsert : []).map(abendEintrag).filter((x): x is JsonObject => !!x).slice(0, ABEND_MAX);
  const entfernen = (Array.isArray(eingabe.entfernen) ? eingabe.entfernen : []).filter((x): x is string => typeof x === "string" && /^[a-z0-9._-]{1,80}$/i.test(x));
  return upsert.length || entfernen.length ? { upsert, entfernen } : null;
}

/**
 * Forecast-Prüfung durch den Nachtlauf (Chris 28.12.2026: „soll er“): Zu Spielen im Forecast liest Claude Tests und Spielermeinungen
 * und prüft Punkte wie „startet zäh“, „trägt die Story“, „Kampf früh vielfältig“, No-Gos wie Schleichen. Das Ergebnis steht je Spiel in
 * fcpruefung/<appid> (Claude-eigen, schreibbar über den Link) und fließt mit kurzer Begründung als Abzug oder Bonus in „Passt zu Chris“ ein.
 * Die Seite zählt nur Prüfungen bis FC_PRUEFUNG_TAGE Tage alt (Spiele ändern sich per Patch).
 */
export const FC_PRUEFUNG_MAX = 40;
export const FC_DELTA_MIN = -20;
export const FC_DELTA_MAX = 10;
const FC_URTEILE = ["plus", "minus", "nogo", "neutral"] as const;

export function fcPruefungEintrag(e: unknown): JsonObject | null {
  if (!isPlainObject(e)) return null;
  const appid = typeof e.appid === "number" && Number.isInteger(e.appid) && e.appid > 0 ? e.appid : null;
  const delta = typeof e.delta === "number" && Number.isFinite(e.delta) ? Math.max(FC_DELTA_MIN, Math.min(FC_DELTA_MAX, Math.round(e.delta))) : null;
  if (!appid || delta === null) return null;
  const punkte = (Array.isArray(e.punkte) ? e.punkte : [])
    .filter(isPlainObject)
    .map((p) => ({ k: text(p.k, 40), urteil: FC_URTEILE.find((u) => u === p.urteil) ?? "neutral", warum: text(p.warum, 200) }))
    .filter((p) => p.k)
    .slice(0, 6);
  return { appid, name: text(e.name, 120), delta, punkte, kurz: text(e.kurz, 240), datum: text(e.datum, 10), quelle: text(e.quelle, 160) };
}

export function fcPruefungAnwenden(eingabe: unknown): { upsert: JsonObject[] } | null {
  if (!isPlainObject(eingabe)) return null;
  const upsert = (Array.isArray(eingabe.upsert) ? eingabe.upsert : []).map(fcPruefungEintrag).filter((x): x is JsonObject => !!x).slice(0, FC_PRUEFUNG_MAX);
  return upsert.length ? { upsert } : null;
}

/**
 * Koop-Startpaket (Chris 28.12.2026, Idee 5): Zu einem Koop-Tipp liefert der Nachtlauf, welche Figur zu Ramona passt, wie lange die Vorbereitung dauert
 * und worauf beim Controller zu achten ist. Speicher koopstart/<appid>, Claude-eigen, die Seite zeigt es am Koop-Tipp.
 */
export const KOOP_START_MAX = 30;

const KS_CTRL = ["ja", "teilweise", "unsicher", "nein"] as const;
const zahl = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.min(600, Math.round(v)) : null);

/**
 * Strukturiert (30.12.2026, Chris: „sauber strukturiert“): je Bereich ein kurzes Ergebnis plus Details.
 * figurKurz/figurChrisKurz = Klasse/Rolle in wenigen Wörtern, figur/figurChris = Begründung; tutorialMin und koopAbMin = Minuten Tutorial und Minuten bis Koop möglich (null = unbekannt, nie schätzen);
 * controllerStatus ja|teilweise|unsicher|nein + controller (Details nur zum Controller); technik = Risiken mit Stichwort und Satz.
 * Ältere Einträge (nur figur/vorbereitung/controller/hinweis als Text) zeigt die Seite weiter an.
 */
export function koopStartEintrag(e: unknown): JsonObject | null {
  if (!isPlainObject(e)) return null;
  const appid = typeof e.appid === "number" && Number.isInteger(e.appid) && e.appid > 0 ? e.appid : null;
  if (!appid) return null;
  const minuten = typeof e.minuten === "number" && Number.isFinite(e.minuten) ? Math.max(0, Math.min(240, Math.round(e.minuten))) : null;
  const figur = text(e.figur, 500);
  const vorbereitung = text(e.vorbereitung, 500);
  const tutorialMin = zahl(e.tutorialMin);
  const koopAbMin = zahl(e.koopAbMin);
  if (!figur && !vorbereitung && tutorialMin === null && koopAbMin === null) return null;
  const technik = (Array.isArray(e.technik) ? e.technik : [])
    .filter(isPlainObject)
    .map((t) => ({ punkt: text(t.punkt, 40), warum: text(t.warum, 300) }))
    .filter((t) => t.punkt || t.warum)
    .slice(0, 5);
  const controllerStatus = KS_CTRL.find((c) => c === e.controllerStatus) ?? "";
  return {
    appid,
    name: text(e.name, 120),
    figurKurz: text(e.figurKurz, 60),
    figur,
    figurChrisKurz: text(e.figurChrisKurz, 60),
    figurChris: text(e.figurChris, 500),
    vorbereitung,
    minuten,
    tutorialMin: zahl(e.tutorialMin),
    tutorialText: text(e.tutorialText, 80),
    koopAbMin: zahl(e.koopAbMin),
    koopAbText: text(e.koopAbText, 100),
    controllerStatus,
    controller: text(e.controller, 400),
    technik,
    hinweis: text(e.hinweis, 400),
    datum: text(e.datum, 10),
    quelle: text(e.quelle, 160),
  };
}

export function koopStartAnwenden(eingabe: unknown): { upsert: JsonObject[] } | null {
  if (!isPlainObject(eingabe)) return null;
  const upsert = (Array.isArray(eingabe.upsert) ? eingabe.upsert : []).map(koopStartEintrag).filter((x): x is JsonObject => !!x).slice(0, KOOP_START_MAX);
  return upsert.length ? { upsert } : null;
}
