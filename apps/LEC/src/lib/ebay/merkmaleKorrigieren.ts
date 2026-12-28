import type { PrismaClient } from "@prisma/client";
import { artikelmerkmale, type KartenDetails } from "../einstellen/artikelmerkmale";
import { conditionOf } from "../market/condition";
import { rarityFromTitle } from "../market/rarity";
import { nameKey, titleNameMismatch, type CodeName } from "../market/names";
import { toEnglishSetCode } from "../images/ygoprodeck";
import type { Auflage } from "../einstellen/einstellen";
import { merkmaleFuerAngebot, xmlEsc, ZUSTAND_WERT } from "./einstellenEbay";
import { EBAY_KARTENZUSTAND } from "../einstellen/artikelmerkmale";
import { EbayError, getAccessToken } from "./oauth";
import { fetchActiveListings, TRADING_URL, tradingHeaders } from "./trading";
import { checkAck, parseItemVat } from "./vatTest";
import { kategoriePfadFuerTitel } from "./shopKategorien";

/**
 * Artikelmerkmale („Item Specifics“) der ALTEN Karten-Angebote bei eBay korrigieren (Chris 28.12.2026: „Kartenname und Eigenschaften bei alten Karten
 * können falsch sein“, „Ursprung immer Belgien“). Anlass: RA05-DE033 stand mit Kartenname „Sternenstaubdrache“, Kartentyp „Effekt“, Monstertyp
 * „Psi / Ritter“ und ohne Kartennummer, Angriff, Verteidigung.
 *
 * Soll-Merkmale = dieselbe Rechnung wie bei neu eingestellten Karten (`merkmaleFuerAngebot`, Namen und Reihenfolge aus einem Referenz-Angebot, das
 * neu eingestellt wurde und stimmt). Quelle der Werte: Code und Seltenheit aus dem Titel, Kartendaten aus YGOPRODeck. Pokémon-Karten: nur
 * Ursprungsland Belgien, sonst bleibt alles stehen. Alles andere (Zubehör) wird nicht angefasst.
 * Sicherheit: `ReviseItem` ersetzt die Merkmalsliste als Ganzes, darum wird immer die vollständige Soll-Liste gesendet. Unklare Karten (Code unbekannt,
 * Name im Titel passt nicht zum Code, keine Kartendaten) werden NIE geändert, sondern gemeldet. Danach liest `GetItem` zurück und prüft Titel, Preis,
 * Menge und die Merkmale. Ändert nichts an Titel, Preis, Menge, Beschreibung, Bild, Anzeigen.
 */

type FetchFn = typeof fetch;
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

export const REFERENZ_ITEM = "227680998166";
/** Ab diesem Start gelten Angebote als „neu eingestellt“ (Einstellen über LEC) und bleiben unberührt. */
export const NEU_AB = "2026-12-28";
export const URSPRUNGSLAND = { name: "Ursprungsland", wert: "Belgien" } as const;

export interface Merkmal {
  name: string;
  werte: string[];
}

const unesc = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

/** Merkmale aus einer GetItem-Antwort (ItemSpecifics). */
export function parseMerkmale(xml: string): Merkmal[] {
  const block = /<ItemSpecifics(?:\s[^>]*)?>([\s\S]*?)<\/ItemSpecifics>/.exec(xml)?.[1] ?? "";
  return [...block.matchAll(/<NameValueList(?:\s[^>]*)?>([\s\S]*?)<\/NameValueList>/g)]
    .map((m) => ({
      name: unesc(/<Name>([\s\S]*?)<\/Name>/.exec(m[1])?.[1]?.trim() ?? ""),
      werte: [...m[1].matchAll(/<Value>([\s\S]*?)<\/Value>/g)].map((v) => unesc(v[1].trim())),
    }))
    .filter((m) => m.name);
}

export const buildGetItemMerkmale = (itemId: string) => `<?xml version="1.0" encoding="utf-8"?>
<GetItemRequest xmlns="urn:ebay:apis:eBLBaseComponents">
  <ItemID>${xmlEsc(itemId)}</ItemID>
  <DetailLevel>ReturnAll</DetailLevel>
  <IncludeItemSpecifics>true</IncludeItemSpecifics>
</GetItemRequest>`;

export interface Deskriptor {
  name: string;
  wert: string;
}

/** Zustandsangaben (ConditionDescriptors, Name 40001 = Kartenzustand) aus einer GetItem-Antwort. */
export function parseDeskriptoren(xml: string): Deskriptor[] {
  const block = /<ConditionDescriptors(?:\s[^>]*)?>([\s\S]*?)<\/ConditionDescriptors>/.exec(xml)?.[1] ?? "";
  return [...block.matchAll(/<ConditionDescriptor(?:\s[^>]*)?>([\s\S]*?)<\/ConditionDescriptor>/g)]
    .map((m) => ({ name: /<Name>([\s\S]*?)<\/Name>/.exec(m[1])?.[1]?.trim() ?? "", wert: /<Value>([\s\S]*?)<\/Value>/.exec(m[1])?.[1]?.trim() ?? "" }))
    .filter((d) => d.name && d.wert);
}

/**
 * Soll des Kartenzustands (Chris 28.12.: EX = Excellent, GD = Good, LP = Light Played, PL = Played im Titel; der Zustand darf dann nicht auf Near Mint
 * stehen). Nur wenn der Titel einen Zustand NENNT; sonst null = nicht anfassen. Wert nach `ZUSTAND_WERT` (eBay kennt vier Stufen).
 */
export function sollZustandWert(titel: string): string | null {
  const z = conditionOf(titel);
  const genannt = z !== "NM" || /\b(NM|near\s*mint|mint)\b/i.test(titel);
  return genannt ? (ZUSTAND_WERT[EBAY_KARTENZUSTAND[z]] ?? null) : null;
}

export function mitZustand(ist: Deskriptor[], wert: string | null): Deskriptor[] | null {
  if (!wert) return null;
  const aktuell = ist.find((d) => d.name === "40001");
  if (aktuell?.wert === wert) return null;
  return [...ist.filter((d) => d.name !== "40001"), { name: "40001", wert }];
}

/** ReviseItem NUR mit Merkmalsliste (eBay ersetzt sie als Ganzes) und, falls nötig, dem Kartenzustand. */
export const buildReviseMerkmale = (itemId: string, merkmale: Merkmal[] | null, deskriptoren: Deskriptor[] | null = null) => `<?xml version="1.0" encoding="utf-8"?>
<ReviseItemRequest xmlns="urn:ebay:apis:eBLBaseComponents">
  <ErrorLanguage>de_DE</ErrorLanguage>
  <Item>
    <ItemID>${xmlEsc(itemId)}</ItemID>
    ${deskriptoren ? `<ConditionDescriptors>${deskriptoren.map((d) => `<ConditionDescriptor><Name>${xmlEsc(d.name)}</Name><Value>${xmlEsc(d.wert)}</Value></ConditionDescriptor>`).join("")}</ConditionDescriptors>` : ""}
    ${merkmale ? `<ItemSpecifics>${merkmale.map((x) => `<NameValueList><Name>${xmlEsc(x.name)}</Name>${x.werte.map((w) => `<Value>${xmlEsc(w)}</Value>`).join("")}</NameValueList>`).join("")}</ItemSpecifics>` : ""}
  </Item>
</ReviseItemRequest>`;

/** Gleiche Merkmale unabhängig von Reihenfolge der Namen und Werte. */
export function gleicheMerkmale(a: Merkmal[], b: Merkmal[]): boolean {
  const norm = (l: Merkmal[]) => JSON.stringify(l.map((m) => [m.name, [...m.werte].sort()]).sort((x, y) => String(x[0]).localeCompare(String(y[0]))));
  return norm(a) === norm(b);
}

export function mitUrsprungsland(liste: Merkmal[]): Merkmal[] {
  const i = liste.findIndex((m) => m.name.toLowerCase() === URSPRUNGSLAND.name.toLowerCase());
  const neu = { name: i >= 0 ? liste[i].name : URSPRUNGSLAND.name, werte: [URSPRUNGSLAND.wert] };
  return i >= 0 ? liste.map((m, k) => (k === i ? neu : m)) : [...liste, neu];
}

const CODE = /\b([A-Z0-9]{2,5}-(?:DE|EN|E|G)?[A-Z]{0,2}\d{1,3})\b/;

export function auflageAusTitel(titel: string): Auflage | null {
  if (/\b1st\b/i.test(titel)) return "1st";
  if (/\bunlimited\b|\bunl\b/i.test(titel)) return "Unlimited";
  if (/\blimited\b|\blimitiert\w*/i.test(titel)) return "Limitiert";
  return null;
}

/** Kartenname aus dem Titel: alles zwischen Code und Seltenheit (für neue Karten, zu denen YGOPRODeck noch keinen deutschen Namen hat). */
export function nameAusTitel(titel: string, code: string, seltenheit: string): string | null {
  const rest = titel.replace(/^\s*\d+x\s+/i, "").replace(/Yu-?Gi-?Oh!?/i, "").replace(code, "").trim();
  const t = rest.split(/\s+/).filter(Boolean);
  for (let i = t.length - 1; i > 0; i--) {
    if (rarityFromTitle(t.slice(i).join(" ")) === seltenheit) return t.slice(0, i).join(" ").replace(/\s+25th$/i, "").trim() || null;
  }
  return null;
}

export interface KatalogLeicht {
  namen: Map<string, CodeName>;
  details: Map<string, KartenDetails>;
}

const NAMEN_INDEX = new WeakMap<Map<string, CodeName>, Map<string, string[]>>();

/** Namensschlüssel (deutsch und englisch) → alle Set-Codes (englisch) der Karte. Einmal je Katalog gebaut. */
function namensIndex(namen: Map<string, CodeName>): Map<string, string[]> {
  let idx = NAMEN_INDEX.get(namen);
  if (idx) return idx;
  idx = new Map();
  for (const [code, n] of namen) {
    for (const nm of [n.de, n.en]) {
      if (!nm) continue;
      const k = nameKey(nm);
      const l = idx.get(k);
      if (l) l.push(code);
      else idx.set(k, [code]);
    }
  }
  NAMEN_INDEX.set(namen, idx);
  return idx;
}

/**
 * Ersatzweg für Codes, die YGOPRODeck nicht kennt (Sonderauflagen wie DESE1, alte G-Codes, neue Sets): die Karte über den NAMEN im Titel finden.
 * Nur wenn der Name genau EINE Karte trifft und der Set-Kürzel des Titel-Codes zu einem Set dieser Karte passt oder der Code eine Sonderauflage ist.
 */
export function kartePerName(katalog: KatalogLeicht, name: string, code: string, ohnePrefix = false): { namen: CodeName; details: KartenDetails } | null {
  const codes = namensIndex(katalog.namen).get(nameKey(name));
  if (!codes?.length) return null;
  const karten = new Set(codes.map((c) => katalog.namen.get(c)!.en));
  if (karten.size !== 1) return null;
  const prefix = code.split("-")[0];
  const passt = ohnePrefix || codes.some((c) => c.split("-")[0] === prefix) || /-(?:DE|EN)?(?:SE|SP|PP)\d+$/.test(code);
  if (!passt) return null;
  const c0 = codes.find((c) => katalog.details.has(c));
  if (!c0) return null;
  return { namen: katalog.namen.get(c0)!, details: katalog.details.get(c0)! };
}

export type SollStatus = "korrigieren" | "nur_ursprung" | "unklar" | "ausgelassen";
export interface Soll {
  status: SollStatus;
  soll?: Merkmal[];
  grund?: string;
}

export const istPokemon = (titel: string) => /^\s*(\d+x\s+)?Pok[eé]mon/i.test(titel);

/** Soll-Merkmale eines vorhandenen Angebots. `referenz` = Merkmale des Referenz-Angebots (Namen und konstante Werte). */
/** Von Hand am Foto geprüfte Angabe zu EINEM Angebot (Kartenname laut Karte). Der Katalog muss sie bestätigen: sonst bleibt die Karte unklar. */
export interface FotoAngabe {
  name: string;
  /** Die Karte auf dem Foto ist englisch (Sonderauflagen wie IOC-SE1 tragen keine Sprachkennung im Code). */
  englisch?: boolean;
}

export function sollMerkmale(p: { titel: string; ist: Merkmal[]; referenz: Merkmal[]; katalog: KatalogLeicht; foto?: FotoAngabe }): Soll {
  const { titel, ist, referenz, katalog, foto } = p;
  if (istPokemon(titel)) return { status: "nur_ursprung", soll: mitUrsprungsland(ist) };
  if (!kategoriePfadFuerTitel(titel)) return { status: "ausgelassen", grund: "keine Karte" };
  const code = CODE.exec(titel)?.[1]?.toUpperCase();
  if (!code) return { status: "unklar", grund: "kein Set-Code im Titel" };
  const en = toEnglishSetCode(code);
  let namen = katalog.namen.get(en);
  let details = katalog.details.get(en) ?? null;
  let perName = false;
  const nameImTitel = foto?.name ?? titel.replace(/^\s*\d+x\s+/i, "").replace(/Yu-?Gi-?Oh!?/i, "").replace(code, "").replace(/^\s*z\.B\.\s*/i, "").trim();
  if (!namen || !details) {
    const selt0 = rarityFromTitle(titel);
    const n0 = foto?.name ?? (selt0 ? nameAusTitel(titel, code, selt0) : null);
    const k = n0 ? kartePerName(katalog, n0, code, !!foto) : null;
    if (!k) return { status: "unklar", grund: !namen ? `Code ${code} nicht in YGOPRODeck` : `Keine Kartendaten zu ${code}` };
    namen = k.namen;
    details = k.details;
    perName = true;
  }
  if (!perName && titleNameMismatch(nameImTitel, namen)) {
    const k = foto ? kartePerName(katalog, foto.name, code, true) : null;
    if (k) {
      namen = k.namen;
      details = k.details;
      perName = true;
    }
  }
  if (!perName && titleNameMismatch(nameImTitel, namen)) return { status: "unklar", grund: `Name im Titel passt nicht zum Code (Katalog: ${namen.de ?? namen.en})` };
  // Fehlt die Seltenheit im Titel, bleibt die vorhandene des Angebots; fehlt auch die, bleibt das Merkmal leer. Ohne „1st“ im Titel gilt unlimitiert.
  const titelSelt = rarityFromTitle(titel);
  const seltenheit = titelSelt ?? ist.find((x) => /^seltenheit$/i.test(x.name))?.werte[0] ?? null;
  const auflage = auflageAusTitel(titel) ?? "Unlimited";
  const englisch = !!foto?.englisch || /-EN|-E\d/.test(code);
  const name = englisch ? namen.en : namen.de ?? foto?.name ?? (titelSelt ? nameAusTitel(titel, code, titelSelt) : null);
  if (!name) return { status: "unklar", grund: "Deutscher Kartenname weder im Katalog noch im Titel erkennbar" };
  // YGOPRODeck führt „?“-Werte (Ra, Slifer, Obelisk) als -1: das ist kein Angriffswert und bleibt leer.
  const d2 = { ...details, atk: details.atk != null && details.atk >= 0 ? details.atk : null, def: details.def != null && details.def >= 0 ? details.def : null };
  const m = artikelmerkmale({ code, name, seltenheit, zustand: conditionOf(titel), auflage, details: d2 });
  const { gesetzt } = merkmaleFuerAngebot({ merkmale: referenz }, m);
  const liste = gesetzt.map((g) => ({ name: g.name, werte: Array.isArray(g.wert) ? g.wert : [g.wert] }));
  if (foto?.englisch) {
    const i = liste.findIndex((x) => /sprache/i.test(x.name));
    if (i >= 0) liste[i] = { ...liste[i], werte: ["Englisch"] };
    else {
      const r = referenz.find((x) => /sprache/i.test(x.name));
      if (r) liste.push({ name: r.name, werte: ["Englisch"] });
    }
  }
  const soll = mitUrsprungsland(liste);
  return { status: "korrigieren", soll };
}

async function call(token: string, name: string, body: string, fetchFn: FetchFn): Promise<string> {
  let res: Response;
  try {
    res = await fetchFn(TRADING_URL, { method: "POST", headers: tradingHeaders(token, name), body });
  } catch (e) {
    throw new EbayError(`Verbindung zu eBay fehlgeschlagen: ${msg(e)}`);
  }
  const text = await res.text();
  if (!res.ok && !text.includes("<Ack>")) throw new EbayError(`eBay antwortet bei ${name} mit Fehler ${res.status}.`, res.status);
  return text;
}

const startPrice = (xml: string) => /<StartPrice[^>]*>([\d.]+)<\/StartPrice>/.exec(xml)?.[1] ?? null;

export interface KorrekturOptionen {
  modus: "vorschau" | "aendern";
  itemId?: string;
  start?: number;
  limit?: number;
  /** Am Foto geprüfter Kartenname, nur zusammen mit `itemId`. */
  foto?: FotoAngabe;
  /** Referenz-Angebot für Namen/konstante Werte (Standard: das neu eingestellte DUAD-DE035). */
  referenz?: string;
}

export interface KorrekturErgebnis {
  itemId: string;
  title: string;
  status: "geaendert" | "unveraendert" | "vorschau" | "unklar" | "ausgelassen" | "fehler";
  art?: SollStatus;
  grund?: string;
  /** Unterschiede: Merkmal → [ist, soll]. */
  diff?: Record<string, [string[] | null, string[] | null]>;
}

export function diffMerkmale(ist: Merkmal[], soll: Merkmal[]): Record<string, [string[] | null, string[] | null]> {
  const a = new Map(ist.map((m) => [m.name, m.werte]));
  const b = new Map(soll.map((m) => [m.name, m.werte]));
  const out: Record<string, [string[] | null, string[] | null]> = {};
  for (const n of new Set([...a.keys(), ...b.keys()])) {
    const x = a.get(n) ?? null;
    const y = b.get(n) ?? null;
    if (JSON.stringify(x === null ? null : [...x].sort()) !== JSON.stringify(y === null ? null : [...y].sort())) out[n] = [x, y];
  }
  return out;
}

export interface KorrekturAntwort {
  gesamt: number;
  start: number;
  verarbeitet: number;
  naechsterStart: number | null;
  referenz: Merkmal[];
  zaehlung: Record<string, number>;
  ergebnisse: KorrekturErgebnis[];
}

export async function korrigiereMerkmale(
  prisma: PrismaClient,
  katalog: KatalogLeicht,
  opt: KorrekturOptionen,
  fetchFn: FetchFn = fetch,
  now: Date = new Date(),
): Promise<KorrekturAntwort> {
  const token = await getAccessToken(prisma, fetchFn, now);
  const refXml = await call(token, "GetItem", buildGetItemMerkmale(opt.referenz ?? REFERENZ_ITEM), fetchFn);
  checkAck(refXml);
  const referenz = parseMerkmale(refXml);
  if (referenz.length < 8) throw new EbayError(`Referenz-Angebot hat nur ${referenz.length} Merkmale, das ist zu wenig für eine Vorlage.`);
  const alle = (await fetchActiveListings(token, fetchFn)).filter((l) => (opt.itemId ? l.itemId === opt.itemId : true));
  alle.sort((a, b) => a.itemId.localeCompare(b.itemId));
  const start = Math.max(0, opt.start ?? 0);
  const limit = Math.min(opt.limit ?? 30, 60);
  const teil = opt.itemId ? alle : alle.slice(start, start + limit);
  const ergebnisse: KorrekturErgebnis[] = [];
  for (const l of teil) {
    try {
      // Angebote, die LEC selbst ab dem 28.12.2026 neu eingestellt hat, haben die richtigen Merkmale und werden nicht angefasst.
      if (l.startTime && l.startTime >= NEU_AB) {
        ergebnisse.push({ itemId: l.itemId, title: l.title, status: "ausgelassen", art: "ausgelassen", grund: "neu eingestellt über LEC" });
        continue;
      }
      const vorXml = await call(token, "GetItem", buildGetItemMerkmale(l.itemId), fetchFn);
      checkAck(vorXml);
      const ist = parseMerkmale(vorXml);
      const s = sollMerkmale({ titel: l.title, ist, referenz, katalog, foto: opt.itemId ? opt.foto : undefined });
      if (s.status === "ausgelassen") {
        ergebnisse.push({ itemId: l.itemId, title: l.title, status: "ausgelassen", art: s.status, grund: s.grund });
        continue;
      }
      const deskIst = parseDeskriptoren(vorXml);
      // Der Kartenzustand passt auch bei „unklaren“ Karten zum Titel; die Merkmalsliste bleibt dort unangetastet (soll = null).
      const nurKarte = kategoriePfadFuerTitel(l.title) !== null && !istPokemon(l.title);
      const deskSoll = nurKarte ? mitZustand(deskIst, sollZustandWert(l.title)) : null;
      const soll = s.soll ?? null;
      if ((!soll || gleicheMerkmale(ist, soll)) && !deskSoll) {
        ergebnisse.push(s.status === "unklar" ? { itemId: l.itemId, title: l.title, status: "unklar", art: s.status, grund: s.grund } : { itemId: l.itemId, title: l.title, status: "unveraendert", art: s.status });
        continue;
      }
      const diff = soll ? diffMerkmale(ist, soll) : {};
      if (deskSoll) diff["Zustand (40001)"] = [[deskIst.find((d) => d.name === "40001")?.wert ?? ""], [deskSoll.find((d) => d.name === "40001")!.wert]];
      if (opt.modus === "vorschau") {
        ergebnisse.push({ itemId: l.itemId, title: l.title, status: "vorschau", art: s.status, diff });
        continue;
      }
      checkAck(await call(token, "ReviseItem", buildReviseMerkmale(l.itemId, soll, deskSoll), fetchFn));
      const nachXml = await call(token, "GetItem", buildGetItemMerkmale(l.itemId), fetchFn);
      checkAck(nachXml);
      const vor = parseItemVat(vorXml);
      const nac = parseItemVat(nachXml);
      const probleme: string[] = [];
      if (vor.title !== nac.title) probleme.push("Titel hat sich geändert");
      if (startPrice(vorXml) !== startPrice(nachXml)) probleme.push("Preis hat sich geändert");
      if (vor.quantity !== nac.quantity) probleme.push("Menge hat sich geändert");
      if (soll && !gleicheMerkmale(parseMerkmale(nachXml), soll)) probleme.push("Merkmale bei eBay weichen vom Soll ab");
      if (deskSoll && parseDeskriptoren(nachXml).find((d) => d.name === "40001")?.wert !== deskSoll.find((d) => d.name === "40001")!.wert) probleme.push("Kartenzustand bei eBay weicht vom Soll ab");
      ergebnisse.push(probleme.length ? { itemId: l.itemId, title: l.title, status: "fehler", art: s.status, grund: probleme.join("; "), diff } : { itemId: l.itemId, title: l.title, status: "geaendert", art: s.status, diff });
    } catch (e) {
      ergebnisse.push({ itemId: l.itemId, title: l.title, status: "fehler", grund: msg(e) });
    }
  }
  const zaehlung: Record<string, number> = {};
  for (const e of ergebnisse) zaehlung[e.status] = (zaehlung[e.status] ?? 0) + 1;
  const naechster = opt.itemId ? null : start + limit < alle.length ? start + limit : null;
  return { gesamt: alle.length, start, verarbeitet: teil.length, naechsterStart: naechster, referenz, zaehlung, ergebnisse };
}

/**
 * Titel-Korrekturen (Chris 28.12.2026: „Ja falsche Titel anpassen“). Nur diese feste Liste, jede Zeile nur, wenn der aktuelle Titel noch genau `alt` ist
 * (sonst „abweichend“, nichts passiert). Geändert wird nur der Titel; danach GetItem-Gegenprobe auf Titel, Preis und Menge.
 */
export const TITEL_KORREKTUREN: { itemId: string; alt: string; neu: string }[] = [
  { itemId: "227310499806", alt: "Yu-Gi-Oh! MRD-25TH-000 Torwächter Secret Rare NM", neu: "Yu-Gi-Oh! MRD-DE000 Torwächter Secret Rare NM" },
  { itemId: "227289574577", alt: "Yu-Gi-Oh! RA03-DE174 Kauz & Schlossvogel Ultimate Rare NM 1st", neu: "Yu-Gi-Oh! RA02-DE006 Kauz & Schlossvogel Ultimate Rare NM 1st" },
  { itemId: "226616301302", alt: "Yu-Gi-Oh! RA03-DE054 Sechs Samurai Collectors Rare NM 1st", neu: "Yu-Gi-Oh! RA03-DE054 Sechs Samurai vereint Collectors Rare NM 1st" },
  { itemId: "227289481256", alt: "Yu-Gi-Oh! EXVC-DE043 T.G.G Hellebardfenkanone Ultimate Rare NM 1st", neu: "Yu-Gi-Oh! EXVC-DE043 T.G. Hellebardenkanone Ultimate Rare NM 1st" },
  { itemId: "227310659158", alt: "Yu-Gi-Oh! RA05-DE014 Endloskette Mahdrescher Platinum Secret Rare 1st NM", neu: "Yu-Gi-Oh! RA05-DE014 Endloskette Mähdrescher Platinum Secret Rare 1st NM" },
  { itemId: "227444354423", alt: "Yu-Gi-Oh! REDU-ENSE2 Nummer 30: Säuregolem der Zerstörung Ultra Rare NM 1st", neu: "Yu-Gi-Oh! REDU-ENSE2 Number 30: Acid Golem of Destruction Ultra Rare NM 1st" },
  { itemId: "226719880991", alt: "Yu-Gi-Oh! Gefahr!? Tsuchinoko? Plat SecR NM 1st", neu: "Yu-Gi-Oh! RA04-DE027 Gefahr!? Tsuchinoko? Platinum Secret Rare NM 1st" },
  { itemId: "227208105000", alt: "Yu-Gi-Oh! D.D. Krähe Platinum Secret Rare NM 1st", neu: "Yu-Gi-Oh! RA02-DE002 D.D. Krähe Platinum Secret Rare NM 1st" },
];

export const buildReviseTitel = (itemId: string, titel: string) => `<?xml version="1.0" encoding="utf-8"?>
<ReviseItemRequest xmlns="urn:ebay:apis:eBLBaseComponents">
  <ErrorLanguage>de_DE</ErrorLanguage>
  <Item>
    <ItemID>${xmlEsc(itemId)}</ItemID>
    <Title>${xmlEsc(titel)}</Title>
  </Item>
</ReviseItemRequest>`;

const buildGetItemKurz = (itemId: string) => `<?xml version="1.0" encoding="utf-8"?>
<GetItemRequest xmlns="urn:ebay:apis:eBLBaseComponents">
  <ErrorLanguage>de_DE</ErrorLanguage>
  <ItemID>${xmlEsc(itemId)}</ItemID>
  <DetailLevel>ReturnAll</DetailLevel>
</GetItemRequest>`;

const xmlText = (xml: string, tag: string) => (new RegExp(`<${tag}>([^<]*)</${tag}>`).exec(xml)?.[1] ?? "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'");

export interface TitelErgebnis {
  itemId: string;
  status: "geaendert" | "bereits_neu" | "abweichend" | "fehler" | "vorschau";
  alt?: string;
  neu: string;
  grund?: string;
}

export async function korrigiereTitel(
  prisma: PrismaClient,
  opt: { modus: "vorschau" | "aendern"; itemId?: string },
  fetchFn: FetchFn = fetch,
  now: Date = new Date(),
): Promise<TitelErgebnis[]> {
  const token = await getAccessToken(prisma, fetchFn, now);
  const out: TitelErgebnis[] = [];
  for (const z of TITEL_KORREKTUREN.filter((x) => !opt.itemId || x.itemId === opt.itemId)) {
    try {
      if (z.neu.length > 80) throw new EbayError(`Neuer Titel hat ${z.neu.length} Zeichen (erlaubt 80).`);
      const vor = await call(token, "GetItem", buildGetItemKurz(z.itemId), fetchFn);
      checkAck(vor);
      const titel = xmlText(vor, "Title");
      if (titel === z.neu) {
        out.push({ itemId: z.itemId, status: "bereits_neu", alt: titel, neu: z.neu });
        continue;
      }
      if (titel !== z.alt) {
        out.push({ itemId: z.itemId, status: "abweichend", alt: titel, neu: z.neu, grund: "aktueller Titel ist nicht der erwartete alte" });
        continue;
      }
      if (opt.modus === "vorschau") {
        out.push({ itemId: z.itemId, status: "vorschau", alt: titel, neu: z.neu });
        continue;
      }
      checkAck(await call(token, "ReviseItem", buildReviseTitel(z.itemId, z.neu), fetchFn));
      const nach = await call(token, "GetItem", buildGetItemKurz(z.itemId), fetchFn);
      checkAck(nach);
      const ok = xmlText(nach, "Title") === z.neu && startPrice(nach) === startPrice(vor) && xmlText(nach, "Quantity") === xmlText(vor, "Quantity");
      out.push(ok ? { itemId: z.itemId, status: "geaendert", alt: titel, neu: z.neu } : { itemId: z.itemId, status: "fehler", alt: titel, neu: z.neu, grund: "Gegenprobe: Titel, Preis oder Menge weichen ab" });
    } catch (e) {
      out.push({ itemId: z.itemId, status: "fehler", neu: z.neu, grund: msg(e) });
    }
  }
  return out;
}
