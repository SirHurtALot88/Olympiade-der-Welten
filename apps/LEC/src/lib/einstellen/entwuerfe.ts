import { createHash } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { berechneKarten, ZUSTAENDE, type KarteIn } from "./berechne";
import { baueTitel, margeBeiPreis, TITEL_MAX, type Auflage } from "./einstellen";
import { loadArticleAggregatesCached } from "@/lib/dashboard/sortimentCache";
import { shopVolumeFromAggregates } from "@/lib/dashboard/viewModel";
import { getAccessToken, EbayError } from "../ebay/oauth";
import { nameAusTitel } from "../ebay/merkmaleKorrigieren";
import { rarityFromTitle } from "../market/rarity";
import { holeVorlage, ladeFotoHoch, pruefeAntwort, merkmaleFuerAngebot, merkmaleFuerFrei, type MerkmalWert, pruefeAngebot, stelleEin, type AngebotsDaten, type Vorlage } from "../ebay/einstellenEbay";
import { buildGetStoreRequest, kategoriePfadFuerTitel, parseStoreKategorienBaum } from "../ebay/shopKategorien";
import { fetchActiveListings, TRADING_URL, tradingHeaders } from "../ebay/trading";
import { setzeSaetze } from "../ebay/anzeigenSetzen";
import { NEU_ANZEIGENSATZ, startsatzFuerPreis } from "../ads/neueKarten";
import { doppeltMeldung, findeAktiveDoppelte } from "./doppelt";
import { checkAck } from "../ebay/vatTest";
import { BillbeeClient } from "../billbee/client";
import { loadBillbeeConfig } from "../billbee/credentials";
import type { CardCondition } from "../market/condition";
import { EBAY_KARTENZUSTAND } from "./artikelmerkmale";
import { STANDARD_BESCHREIBUNG_HTML } from "./beschreibung";
import { aktiveGleicherPack, verknuepfbar } from "./verknuepfen";

export { verknuepfbar };

/**
 * Entwürfe für neue eBay-Angebote (Chris 27.12.2026). Ablauf: Claude legt Entwürfe an (Status „entwurf“) → Chris ändert und löst den
 * Prüfaufruf aus („geprueft“, mit Gebühren) → Chris gibt frei und LEC stellt ein („gesendet“). Geändert nach dem Prüfen = wieder „entwurf“.
 * Nichts wird gelöscht: verworfene Entwürfe bleiben mit Status „verworfen“.
 */

type FetchFn = typeof fetch;
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));
export const VORLAGE_KEY = "einstellen.vorlageItemId";
export const MAX_FOTO_BYTES = 4_000_000;
/** Neue Display-Sets (Chris/Steuer-Regeln 16.12.): Ware aus Displays, 19 %, kein EK. Alles andere stammt laut Chris (27.12.) meist aus der alten privaten Sammlung (§ 25a), das aber nur mit EK sicher ist. */
export const DISPLAY_SETS = /^(MAMS|MAMO)-/i;

export type EntwurfStatus = "entwurf" | "geprueft" | "sendet" | "gesendet" | "fehler" | "verworfen";

export interface NeuerEntwurf {
  code: string;
  seltenheit: string;
  name?: string;
  auflage?: string;
  zustand?: string;
  pack?: number;
  menge?: number;
  ek?: number | null;
  /** Feldnamen, die Claude nicht sicher erkannt hat (werden auf der Seite markiert). */
  unsicher?: string[];
  quelle?: string;
  fotoBase64?: string;
  fotoMime?: string;
  /** Nur das Foto eines schon offenen Entwurfs ersetzen (z. B. gedreht); Titel, Preis, Seltenheit und Merkmale bleiben, Chris' Änderungen gehen nicht verloren. */
  fotoErsetzen?: boolean;
  cm?: KarteIn["cm"];
  /** Bestehenden LEC-Artikel fortführen (neue eBay-Nummer dort hinterlegen). Fehlt die Angabe und gibt es genau einen passenden alten Artikel, wird er vorbelegt. */
  verknuepfArtikelId?: string;
}

const auflageText = (a: string): Auflage => (a === "Unlimited" || a === "Limitiert" ? a : "1st");
const json = <T>(s: string | null | undefined, fallback: T): T => {
  try {
    return s ? (JSON.parse(s) as T) : fallback;
  } catch {
    return fallback;
  }
};

/**
 * Gesperrt ist ein Entwurf nur, wenn wirklich kein eigener Name da ist: „name“ in `unsicher` UND der Name leer oder gleich dem
 * englischen Katalognamen (steht im Hinweis „nur „…““) UND nicht von Chris bestätigt. Ein abweichender Name vom Foto sperrt nie.
 */
export function nameGesperrt(e: { name: string; unsicher: unknown; hinweise: unknown; merkmale: unknown }): boolean {
  if (!json<string[]>(e.unsicher as string | null, []).includes("name")) return false;
  const name = (e.name ?? "").trim();
  if (!name) return true;
  const mk = json<{ nameBestaetigt?: string } | null>(e.merkmale as string | null, null);
  if (mk?.nameBestaetigt === name) return false;
  const norm = (x: string) => x.toLowerCase().replace(/[^a-zäöüß0-9]/g, "");
  const en = json<string[]>(e.hinweise as string | null, [])
    .map((h) => /\(nur „([^“]+)“\)/.exec(h)?.[1])
    .find(Boolean);
  if (!en) return false;
  return norm(en) === norm(name);
}

/** Anzeige-Form eines Entwurfs ohne Fotodaten. */
export function entwurfAnzeige(e: {
  [k: string]: unknown;
  foto?: unknown;
}) {
  const { foto, merkmale, hinweise, unsicher, schonDa, pruefung, ...rest } = e;
  return { ...rest, nameGesperrt: nameGesperrt({ name: String(rest.name ?? ""), unsicher, hinweise, merkmale }), hatFoto: !!foto || !!rest.fotoMime, merkmale: json(merkmale as string | null, null), hinweise: json<string[]>(hinweise as string | null, []), unsicher: json<string[]>(unsicher as string | null, []), schonDa: json<unknown[]>(schonDa as string | null, []), pruefung: json(pruefung as string | null, null) };
}

/**
 * Prüfsumme der Angaben, die ins Angebot gehen: ändert sich eine, gilt der Prüfaufruf nicht mehr.
 * Preis, Menge und EK gehören bewusst NICHT dazu (Chris 29.12.): ein neuer Preis oder eine neue Menge macht die eBay-Prüfung nicht ungültig;
 * beim Einstellen liest `bereite` den aktuellen Preis frisch aus dem Entwurf und `sendeEntwurf` prüft ihn auf ,99.
 */
export function pruefStandVon(e: { titel: string; preis?: number; menge?: number; zustand: string; steuersatz: string; shopKategorie: string | null; beschreibung: string | null; code: string; name: string; seltenheit: string | null; auflage: string; ebayBildUrl: string | null }): string {
  return createHash("sha1")
    .update(JSON.stringify([e.titel, e.zustand, e.steuersatz, e.shopKategorie, e.beschreibung, e.code, e.name, e.seltenheit, e.auflage, e.ebayBildUrl]))
    .digest("hex");
}

type StandEingabe = Parameters<typeof pruefStandVon>[0];
/** Alte Prüfsumme (bis 29.12. mit Preis und Menge): schon geprüfte Entwürfe von vorher bleiben gültig. */
export function pruefStandAlt(e: StandEingabe): string {
  return createHash("sha1")
    .update(JSON.stringify([e.titel, e.preis, e.menge, e.zustand, e.steuersatz, e.shopKategorie, e.beschreibung, e.code, e.name, e.seltenheit, e.auflage, e.ebayBildUrl]))
    .digest("hex");
}
export const pruefStandGilt = (e: StandEingabe & { pruefStand: string | null }) => !!e.pruefStand && (e.pruefStand === pruefStandVon(e) || e.pruefStand === pruefStandAlt(e));

export const uuidFuer = (id: string) => createHash("md5").update(`lec-einstellen:${id}`).digest("hex");

export function preisPruefen(preis: number): string | null {
  if (!Number.isFinite(preis) || preis <= 0) return "Preis fehlt.";
  const cent = Math.round(preis * 100) % 100;
  if (cent !== 99) return "Der Preis muss auf ,99 enden (z. B. 4,99).";
  return null;
}

/** Freie Entwürfe (Konvolute, andere Spiele): Code beginnt mit „FREI-“, es gibt keinen Katalog, keine Cardmarket-Version und keinen YGO-Weg. Alles steht im Entwurf selbst. */
export const FREI_PRAEFIX = "FREI-";
export const istFrei = (e: { code: string }) => e.code.startsWith(FREI_PRAEFIX);

export interface FreierEntwurf {
  titel: string;
  preis: number;
  menge?: number;
  /** Zustand in unserer Schreibweise (NM, EX, LP …); fehlt er, bleibt NM und steht als unsicher da. */
  zustand?: string;
  ek?: number | null;
  /** Artikeltext als einfacher Text (Absätze durch Leerzeile); LEC macht daraus HTML. */
  beschreibung: string;
  /** Preisvorschlag (Best Offer) am Angebot erlauben. */
  preisvorschlag?: boolean;
  /** Merkmale, die LEC fest setzt (Name wie in der eBay-Vorlage, z. B. „Spiel“, „Hersteller“, „Sprache“, „Kartenname“). Nicht genannte Vorlage-Merkmale bleiben leer. */
  merkmale: Record<string, string>;
  unsicher?: string[];
  quelle?: string;
  fotoBase64?: string;
  fotoMime?: string;
  /** Weitere Fotos nach dem Hauptfoto (Base64), höchstens 11. */
  weitereFotosBase64?: string[];
  /** Shop-Kategorie als Pfad (z. B. „Weiß Schwarz“); sie muss im eBay-Shop schon angelegt sein. */
  shopKategorie?: string;
  /** Fotos (und Kategorie) eines schon vorhandenen freien Entwurfs ersetzen, auch eines eingestellten; bei eBay ändert sich erst etwas, wenn Chris „Foto/Titel bei eBay korrigieren“ auslöst. */
  ersetzeFotosVon?: string;
}

export interface FreiDaten {
  frei: true;
  preisvorschlag: boolean;
  merkmale: Record<string, string>;
  /** Schon bei eBay hochgeladene Adressen der weiteren Fotos (vom Prüfaufruf gesetzt). */
  weitereBildUrls?: string[];
}

export const freiDaten = (merkmale: unknown): FreiDaten | null => {
  const m = typeof merkmale === "string" ? json<{ frei?: FreiDaten } | null>(merkmale, null) : (merkmale as { frei?: FreiDaten } | null);
  return m?.frei?.frei ? m.frei : null;
};

const escHtml = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** Einfacher Text → eBay-HTML: Leerzeile = Absatz, Zeilenumbruch = <br>. */
export const textZuHtml = (t: string) => `<font face="Arial">${t.trim().split(/\n\s*\n/).map((a) => `<p>${escHtml(a.trim()).replace(/\n/g, "<br>")}</p>`).join("")}</font>`;

const MAX_WEITERE = 11;
function fotosPruefen(k: FreierEntwurf): { haupt: Uint8Array<ArrayBuffer> | null; weitere: string[] } | string {
  const weitere = (k.weitereFotosBase64 ?? []).filter((x) => typeof x === "string" && x.length > 0);
  if (weitere.length > MAX_WEITERE) return `Höchstens ${MAX_WEITERE} weitere Fotos.`;
  let haupt: Uint8Array<ArrayBuffer> | null = null;
  if (k.fotoBase64) {
    haupt = new Uint8Array(Buffer.from(k.fotoBase64, "base64"));
    if (haupt.length > MAX_FOTO_BYTES) return "Foto zu groß (höchstens 4 MB, bitte auf etwa 1600 Pixel verkleinern).";
  }
  for (const w of weitere) if (Buffer.from(w, "base64").length > MAX_FOTO_BYTES) return "Ein weiteres Foto ist zu groß (höchstens 4 MB).";
  return { haupt, weitere };
}

export async function legeFreienEntwurfAn(prisma: PrismaClient, k: FreierEntwurf): Promise<{ id?: string; status: "angelegt" | "schon_offen" | "foto_ersetzt" | "fehler"; meldung?: string }> {
  if (k.ersetzeFotosVon) {
    const vorhanden = await prisma.einstellEntwurf.findUnique({ where: { id: k.ersetzeFotosVon } });
    if (!vorhanden || !istFrei(vorhanden)) return { status: "fehler", meldung: "Kein freier Entwurf mit dieser Nummer." };
    if (!k.fotoBase64) return { status: "fehler", meldung: "fotoBase64 fehlt." };
    const f = fotosPruefen(k);
    if (typeof f === "string") return { status: "fehler", meldung: f };
    const data: Record<string, unknown> = { foto: f.haupt, fotoMime: k.fotoMime === "image/png" ? "image/png" : "image/jpeg", weitereFotos: f.weitere.length ? JSON.stringify(f.weitere) : null };
    if (k.shopKategorie !== undefined) data.shopKategorie = k.shopKategorie.trim() || null;
    // Alte hochgeladene Bild-Adressen gelten nicht mehr; ein noch offener, schon geprüfter Entwurf muss neu geprüft werden.
    if (["entwurf", "geprueft", "fehler"].includes(vorhanden.status)) {
      const mk = freiDaten(vorhanden.merkmale);
      Object.assign(data, { ebayBildUrl: null, pruefStand: null, status: "entwurf", merkmale: JSON.stringify({ frei: { ...(mk ?? {}), weitereBildUrls: undefined } }) });
    }
    await prisma.einstellEntwurf.update({ where: { id: vorhanden.id }, data });
    return { id: vorhanden.id, status: "foto_ersetzt", meldung: vorhanden.status === "gesendet" ? "In LEC ersetzt; bei eBay ändert sich erst etwas mit „Foto/Titel bei eBay korrigieren“." : "Ersetzt, bitte neu prüfen." };
  }
  const titel = k.titel?.trim() ?? "";
  if (!titel) return { status: "fehler", meldung: "Titel fehlt." };
  if (titel.length > TITEL_MAX) return { status: "fehler", meldung: `Der Titel ist ${titel.length} Zeichen lang, erlaubt sind ${TITEL_MAX}.` };
  const pf = preisPruefen(k.preis);
  if (pf) return { status: "fehler", meldung: pf };
  if (!k.beschreibung?.trim()) return { status: "fehler", meldung: "Beschreibung fehlt." };
  const zustand = (ZUSTAENDE as string[]).includes(String(k.zustand)) ? String(k.zustand) : "NM";
  const code = FREI_PRAEFIX + createHash("sha1").update(titel).digest("hex").slice(0, 8).toUpperCase();
  const offen = await prisma.einstellEntwurf.findFirst({ where: { status: { in: ["entwurf", "geprueft", "fehler"] }, code }, select: { id: true } });
  if (offen) return { id: offen.id, status: "schon_offen", meldung: "Für diesen Titel liegt schon ein offener Entwurf vor." };
  const fotos = fotosPruefen(k);
  if (typeof fotos === "string") return { status: "fehler", meldung: fotos };
  const foto = fotos.haupt;
  const ekBekannt = !!(k.ek && k.ek > 0);
  const daten: FreiDaten = { frei: true, preisvorschlag: k.preisvorschlag === true, merkmale: k.merkmale ?? {} };
  const e = await prisma.einstellEntwurf.create({
    data: {
      status: "entwurf",
      code,
      name: titel,
      seltenheit: null,
      auflage: "Unlimited",
      zustand,
      pack: 1,
      titel,
      preis: k.preis,
      menge: Number.isInteger(k.menge) && (k.menge as number) > 0 ? (k.menge as number) : 1,
      ek: ekBekannt ? k.ek! : null,
      steuersatz: ekBekannt ? "keine" : "19",
      beschreibung: textZuHtml(k.beschreibung),
      shopKategorie: k.shopKategorie?.trim() || null,
      weitereFotos: fotos.weitere.length ? JSON.stringify(fotos.weitere) : null,
      merkmale: JSON.stringify({ frei: daten }),
      hinweise: JSON.stringify(["Freies Angebot (kein Yu-Gi-Oh!-Katalog): Titel, Text, Merkmale und Preisvorschlag stehen so im Entwurf.", ...(zustand === "NM" && !(ZUSTAENDE as string[]).includes(String(k.zustand)) ? ["Zustand noch offen: bitte setzen."] : [])]),
      unsicher: JSON.stringify([...(k.unsicher ?? []), ...(k.zustand ? [] : ["zustand"])]),
      schonDa: "[]",
      quelle: k.quelle ?? "frei",
      foto,
      fotoMime: foto ? (k.fotoMime === "image/png" ? "image/png" : "image/jpeg") : null,
    },
    select: { id: true },
  });
  return { id: e.id, status: "angelegt" };
}

export async function legeEntwuerfeAn(prisma: PrismaClient, eingaben: NeuerEntwurf[]) {
  const res = await berechneKarten(
    eingaben.map((k) => ({ code: k.code, seltenheit: k.seltenheit, name: k.name, auflage: k.auflage, zustand: k.zustand, pack: k.pack, ek: k.ek ?? undefined, cm: k.cm })),
  );
  const out: { id?: string; code: string; status: "angelegt" | "schon_offen" | "foto_ersetzt" | "fehler"; meldung?: string }[] = [];
  for (let i = 0; i < eingaben.length; i++) {
    const k = eingaben[i];
    const r = res.karten[i] as Record<string, unknown>;
    if (r.fehler) {
      out.push({ code: k.code, status: "fehler", meldung: String(r.fehler) });
      continue;
    }
    const preis = r.preis as { einstieg?: number } | null;
    const titel = String(r.titel);
    const auflage = auflageText(String(k.auflage ?? "1st"));
    const zustand = String(r.zustand);
    if (k.fotoErsetzen) {
      // Nur das Foto eines vorhandenen Entwurfs tauschen, nie einen neuen anlegen. Auch bei eingestellten (gesendet): dort ändert sich das Angebot bei eBay erst, wenn Chris die Korrektur auslöst.
      const vorhanden = await prisma.einstellEntwurf.findFirst({
        where: { status: { in: ["entwurf", "geprueft", "fehler", "gesendet"] }, code: String(r.code), seltenheit: (r.seltenheit as string | null) ?? null, auflage, zustand, pack: Number(r.pack) },
        orderBy: { createdAt: "desc" },
        select: { id: true, status: true, ebayBildUrl: true },
      });
      if (!vorhanden || !k.fotoBase64) {
        out.push({ code: k.code, status: "fehler", meldung: !vorhanden ? "Kein Entwurf mit diesen Angaben (Code, Seltenheit, Auflage, Zustand, Pack) gefunden; es wird nichts angelegt." : "fotoBase64 fehlt." });
        continue;
      }
      const neu = new Uint8Array(Buffer.from(k.fotoBase64, "base64"));
      if (neu.length > MAX_FOTO_BYTES) {
        out.push({ id: vorhanden.id, code: k.code, status: "fehler", meldung: "Foto zu groß (höchstens 4 MB, bitte auf etwa 1600 Pixel verkleinern)." });
        continue;
      }
      const data: { foto: Uint8Array<ArrayBuffer>; fotoMime: string; ebayBildUrl?: null; pruefStand?: null; status?: "entwurf" } = { foto: neu, fotoMime: k.fotoMime ?? "image/jpeg" };
      // Geprüft mit schon hochgeladenem eBay-Bild: Bild verwerfen und neu prüfen lassen (das Prüfen lädt das neue Foto hoch).
      if (vorhanden.status === "geprueft" && vorhanden.ebayBildUrl) Object.assign(data, { ebayBildUrl: null, pruefStand: null, status: "entwurf" });
      await prisma.einstellEntwurf.update({ where: { id: vorhanden.id }, data });
      out.push({ id: vorhanden.id, code: k.code, status: "foto_ersetzt", meldung: vorhanden.status === "gesendet" ? "Foto in LEC ersetzt; bei eBay noch nicht geändert." : data.status ? "Foto ersetzt, bitte neu prüfen." : "Nur das Foto wurde ersetzt." });
      continue;
    }
    const offen = await prisma.einstellEntwurf.findFirst({
      where: { status: { in: ["entwurf", "geprueft", "fehler"] }, code: String(r.code), seltenheit: (r.seltenheit as string | null) ?? null, auflage, zustand, pack: Number(r.pack) },
      select: { id: true },
    });
    if (offen) {
      out.push({ id: offen.id, code: k.code, status: "schon_offen", meldung: "Für diese Karte liegt schon ein offener Entwurf vor." });
      continue;
    }
    let foto: Uint8Array<ArrayBuffer> | null = null;
    if (k.fotoBase64) {
      foto = new Uint8Array(Buffer.from(k.fotoBase64, "base64"));
      if (foto.length > MAX_FOTO_BYTES) {
        out.push({ code: k.code, status: "fehler", meldung: "Foto zu groß (höchstens 4 MB, bitte auf etwa 1600 Pixel verkleinern)." });
        continue;
      }
    }
    const hinweise = [...(r.hinweise as string[])];
    if (!preis?.einstieg) hinweise.push("Kein Preisvorschlag: Preis von Hand eintragen.");
    const steuer = r.steuer as { topf: "§ 25a" | "19 %" };
    const display = DISPLAY_SETS.test(String(r.code));
    const ekBekannt = !!(k.ek && k.ek > 0);
    // Aus der alten privaten Sammlung (kein Display-Set): § 25a, ohne EK (Chris 27.12.: kein Wert je Karte; „sicherheitshalber alle auf 19 %“). 19 % ist der Standard, § 25a nur mit bekanntem EK (z. B. Dreireich-Riss). Kein Fehler, nur Hinweis; EK wird nie geschätzt.
    const steuerUnsicher: string[] = [];
    const schonDaListe = (r.schonDa as { id: string; ebayAktiv?: boolean }[] | undefined) ?? [];
    const schonAktiv = schonDaListe.filter((a) => a.ebayAktiv === true);
    // Nur bei eBay aktive Artikel sind Verknüpfungsziel (Chris 28.12.: inaktive nie verknüpfen, neu anlegen).
    const verknuepf = k.verknuepfArtikelId && schonAktiv.some((a) => a.id === k.verknuepfArtikelId) ? k.verknuepfArtikelId : schonAktiv.length === 1 ? schonAktiv[0].id : null;
    const e = await prisma.einstellEntwurf.create({
      data: {
        verknuepfArtikelId: verknuepf,
        status: "entwurf",
        code: String(r.code),
        name: String(r.name),
        seltenheit: (r.seltenheit as string | null) ?? null,
        auflage,
        zustand,
        pack: Number(r.pack),
        titel,
        preis: preis?.einstieg ?? 4.99,
        menge: Number.isInteger(k.menge) && (k.menge as number) > 0 ? (k.menge as number) : 1,
        ek: k.ek && k.ek > 0 ? k.ek : null,
        steuersatz: ekBekannt ? "keine" : "19",
        merkmale: JSON.stringify({ artikelmerkmale: r.artikelmerkmale, steuer, preis, cardmarket: r.cardmarket, alternativen: r.alternativen }),
        hinweise: JSON.stringify(hinweise),
        unsicher: JSON.stringify([...new Set([...(k.unsicher ?? []), ...steuerUnsicher, ...(r.seltenheitUnsicher ? ["seltenheit"] : []), ...(r.nameFehlt ? ["name"] : [])])]),
        schonDa: JSON.stringify(r.schonDa ?? []),
        quelle: k.quelle ?? null,
        foto,
        fotoMime: foto ? (k.fotoMime === "image/png" ? "image/png" : "image/jpeg") : null,
      },
      select: { id: true },
    });
    out.push({ id: e.id, code: k.code, status: "angelegt" });
  }
  return out;
}

export interface Aenderung {
  titel?: string;
  preis?: number;
  menge?: number;
  name?: string;
  /** Name stimmt so (z. B. Deutsch = Englisch): hebt die Namenssperre auf, ohne den Entwurf neu prüfen zu müssen. */
  nameBestaetigt?: boolean;
  seltenheit?: string | null;
  auflage?: string;
  zustand?: string;
  pack?: number;
  steuersatz?: string;
  /** Einkaufspreis je Verkaufseinheit (€), null = leer. Nie geschätzt. */
  ek?: number | null;
  shopKategorie?: string | null;
  beschreibung?: string | null;
  /** Bestehenden Artikel fortführen (Id) oder null = neuer Artikel. */
  verknuepfArtikelId?: string | null;
  /** Titel aus den Feldern neu bauen. */
  titelNeu?: boolean;
}

/** Entwurf ändern (nur offene). Setzt den Prüfstand zurück: nach jeder Änderung muss neu geprüft werden. */
export async function aendereEntwurf(prisma: PrismaClient, id: string, a: Aenderung): Promise<{ ok: true } | { ok: false; meldung: string }> {
  const e = await prisma.einstellEntwurf.findUnique({ where: { id } });
  if (!e) return { ok: false, meldung: "Entwurf nicht gefunden." };
  if (!["entwurf", "geprueft", "fehler"].includes(e.status)) return { ok: false, meldung: `Ein Entwurf mit Status „${e.status}“ lässt sich nicht mehr ändern.` };
  const data: Record<string, unknown> = {};
  if (a.nameBestaetigt && typeof a.name !== "string") {
    const u = json<string[]>(e.unsicher, []).filter((x) => x !== "name");
    const mk = json<Record<string, unknown>>(e.merkmale, {});
    await prisma.einstellEntwurf.update({ where: { id }, data: { unsicher: JSON.stringify(u), merkmale: JSON.stringify({ ...mk, nameBestaetigt: e.name.trim() }) } });
    return { ok: true };
  }
  if (typeof a.preis === "number") {
    const f = preisPruefen(a.preis);
    if (f) return { ok: false, meldung: f };
    data.preis = a.preis;
  }
  if (typeof a.menge === "number") {
    if (!Number.isInteger(a.menge) || a.menge < 1 || a.menge > 99) return { ok: false, meldung: "Menge muss eine ganze Zahl von 1 bis 99 sein." };
    data.menge = a.menge;
  }
  if (typeof a.pack === "number") {
    if (!Number.isInteger(a.pack) || a.pack < 1 || a.pack > 10) return { ok: false, meldung: "Pack-Größe muss 1 bis 10 sein." };
    data.pack = a.pack;
  }
  if (typeof a.name === "string") {
    data.name = a.name.trim();
    if (data.name !== e.name) {
      const u = json<string[]>(e.unsicher, []).filter((x) => x !== "name");
      data.unsicher = JSON.stringify(u);
    }
  }
  if (a.seltenheit !== undefined) data.seltenheit = a.seltenheit ? a.seltenheit.trim() : null;
  if (typeof a.auflage === "string") data.auflage = auflageText(a.auflage);
  if (typeof a.zustand === "string") {
    if (!(ZUSTAENDE as string[]).includes(a.zustand)) return { ok: false, meldung: "Zustand unbekannt." };
    data.zustand = a.zustand;
  }
  if (a.steuersatz !== undefined) {
    if (a.steuersatz !== "19" && a.steuersatz !== "keine") return { ok: false, meldung: "Steuersatz: 19 oder keine." };
    data.steuersatz = a.steuersatz;
  }
  if (a.verknuepfArtikelId !== undefined) {
    if (a.verknuepfArtikelId !== null) {
      const art = await prisma.article.findUnique({ where: { id: a.verknuepfArtikelId }, select: { id: true } });
      if (!art) return { ok: false, meldung: "Artikel zum Verknüpfen nicht gefunden." };
    }
    // Ein bei eBay inaktiver alter Artikel ist kein Verknüpfungsziel (Chris 28.12.): still auf „neuer Artikel“ setzen, damit ältere Entwürfe speicherbar bleiben.
    data.verknuepfArtikelId = verknuepfbar(e.schonDa, a.verknuepfArtikelId, (data.pack as number | undefined) ?? e.pack) ? a.verknuepfArtikelId : null;
  }
  if (a.ek !== undefined) {
    if (a.ek !== null && (!Number.isFinite(a.ek) || a.ek <= 0 || a.ek > 5000)) return { ok: false, meldung: "EK muss größer als 0 sein (oder leer)." };
    data.ek = a.ek;
  }
  if (a.shopKategorie !== undefined) data.shopKategorie = a.shopKategorie ? a.shopKategorie.trim() : null;
  if (a.beschreibung !== undefined) data.beschreibung = a.beschreibung ? a.beschreibung : null;
  if (typeof a.titel === "string") {
    const t = a.titel.trim();
    if (!t) return { ok: false, meldung: "Titel fehlt." };
    if (t.length > TITEL_MAX) return { ok: false, meldung: `Der Titel ist ${t.length} Zeichen lang, erlaubt sind ${TITEL_MAX}.` };
    data.titel = t;
  } else if (!istFrei(e) && (a.titelNeu || ["name", "seltenheit", "auflage", "zustand", "pack"].some((k) => k in data))) {
    const v = { ...e, ...data } as typeof e;
    data.titel = baueTitel({ code: v.code, name: v.name, seltenheit: v.seltenheit ?? "<Seltenheit>", zustand: v.zustand as CardCondition, auflage: auflageText(v.auflage), pack: v.pack });
  }
  // Preis oder EK geändert: Marge und Gewinn neu rechnen (sonst blieben die Zahlen des Vorschlags stehen).
  if ("preis" in data || "ek" in data) {
    const alt = json<{ preis?: { ekRechnung?: number; marge?: number; gewinn?: number; marktwert?: number } | null }>(e.merkmale, {});
    if (alt.preis && typeof alt.preis.ekRechnung === "number") {
      try {
        const { allAggregates, costSettings } = await loadArticleAggregatesCached(prisma);
        const shop = shopVolumeFromAggregates(allAggregates, costSettings);
        const ekNeu = "ek" in data ? (data.ek as number | null) : e.ek;
        const ekRechnung = ekNeu != null && ekNeu > 0 ? ekNeu : alt.preis.ekRechnung;
        const preisNeu = (data.preis as number | undefined) ?? e.preis;
        const m = margeBeiPreis(preisNeu, { pack: (data.pack as number | undefined) ?? e.pack, ekRechnung }, costSettings, shop);
        data.merkmale = JSON.stringify({ ...alt, preis: { ...alt.preis, ekRechnung, marge: m.marge, gewinn: m.gewinn } });
      } catch {
        // Marge ist nur Anzeige: schlägt die Rechnung fehl, bleibt der Entwurf trotzdem änderbar.
      }
    }
  }
  // Nur Preis/EK (samt Marge) geändert und schon geprüft: Prüfung bleibt gültig, Freigabe sofort möglich.
  const echteAenderung = Object.keys(data).filter((k) => !["preis", "menge", "ek", "merkmale"].includes(k) && data[k] !== (e as Record<string, unknown>)[k]);
  const nurPreis = e.status === "geprueft" && pruefStandGilt(e) && echteAenderung.length === 0;
  if (nurPreis) {
    if ("preis" in data) {
      const pf = preisPruefen(data.preis as number);
      if (pf) return { ok: false, meldung: pf };
    }
    const nur: Record<string, unknown> = {};
    for (const k of ["preis", "menge", "ek", "merkmale"]) if (k in data) nur[k] = data[k];
    await prisma.einstellEntwurf.update({ where: { id }, data: { ...nur, pruefStand: pruefStandVon(e), fehler: null } });
    return { ok: true };
  }
  await prisma.einstellEntwurf.update({ where: { id }, data: { ...data, status: "entwurf", pruefung: null, pruefStand: null, fehler: null } });
  return { ok: true };
}

/**
 * Andere Cardmarket-Version wählen (Chris sieht auf der Seite die Alternativen): Preis, Seltenheit und Titel werden neu berechnet,
 * der Prüfstand fällt weg. `seltenheit` kommt aus der Alternative (leer = Seltenheit bleibt).
 */
export async function waehleVersion(prisma: PrismaClient, id: string, idProduct: number | null, seltenheit: string | null, preisBehalten?: number | null): Promise<{ ok: true } | { ok: false; meldung: string }> {
  const e = await prisma.einstellEntwurf.findUnique({ where: { id } });
  if (!e) return { ok: false, meldung: "Entwurf nicht gefunden." };
  if (!["entwurf", "geprueft", "fehler"].includes(e.status)) return { ok: false, meldung: `Status „${e.status}“: nicht mehr änderbar.` };
  if (istFrei(e)) return { ok: false, meldung: "Freies Angebot: es gibt keine Cardmarket-Version." };
  const sel = seltenheit?.trim() || e.seltenheit || "";
  const r = (await berechneKarten([{ code: e.code, seltenheit: sel, name: e.name, auflage: e.auflage, zustand: e.zustand, pack: e.pack, ek: e.ek ?? undefined, ...(idProduct != null ? { cmProdukt: idProduct } : {}) }])).karten[0] as Record<string, unknown>;
  const preis = r.preis as { einstieg?: number } | null;
  if (r.fehler || !preis?.einstieg) return { ok: false, meldung: "Für diese Version gibt es keinen Preisvorschlag." };
  const alt = json<Record<string, unknown>>(e.merkmale, {});
  await prisma.einstellEntwurf.update({
    where: { id },
    data: {
      seltenheit: (r.seltenheit as string | null) ?? e.seltenheit,
      titel: String(r.titel),
      // Ein von Chris selbst eingetragener Preis (preisBehalten) wird nie überschrieben.
      preis: preisBehalten != null && preisBehalten > 0 && !preisPruefen(preisBehalten) ? preisBehalten : preis.einstieg,
      merkmale: JSON.stringify({ ...alt, artikelmerkmale: r.artikelmerkmale, preis, cardmarket: r.cardmarket, alternativen: r.alternativen }),
      status: "entwurf",
      pruefung: null,
      pruefStand: null,
      fehler: null,
    },
  });
  return { ok: true };
}

export async function verwirfEntwurf(prisma: PrismaClient, id: string): Promise<boolean> {
  const r = await prisma.einstellEntwurf.updateMany({ where: { id, status: { in: ["entwurf", "geprueft", "fehler"] } }, data: { status: "verworfen" } });
  return r.count === 1;
}

/** Vorlage-Angebot: eingestellte Nummer, sonst das zuletzt gestartete aktive Einzelkarten-Angebot (kein Pack, kein Pokémon). */
export async function vorlageItemId(prisma: PrismaClient): Promise<string | null> {
  const s = await prisma.appSetting.findUnique({ where: { key: VORLAGE_KEY } });
  if (s?.value && /^\d{9,15}$/.test(s.value)) return s.value;
  const a = await prisma.article.findFirst({
    where: { ebayActive: true, ebayItemId: { not: null }, hidden: false, nameRaw: { startsWith: "Yu-Gi-Oh!" }, setCode: { not: null } },
    orderBy: { ebayListedAt: "desc" },
    select: { ebayItemId: true },
  });
  return a?.ebayItemId ?? null;
}

export async function shopKategorieId(token: string, titel: string, vorgabe: string | null, fetchFn: FetchFn): Promise<{ id: string | null; pfad: string | null }> {
  const pfad = vorgabe || kategoriePfadFuerTitel(titel)?.join(" > ") || null;
  if (!pfad) return { id: null, pfad: null };
  const res = await fetchFn(TRADING_URL, { method: "POST", headers: tradingHeaders(token, "GetStore"), body: buildGetStoreRequest() });
  const xml = await res.text();
  pruefeAntwort("GetStore (Shop-Kategorien)", res.status, xml);
  return { id: parseStoreKategorienBaum(xml).get(pfad) ?? null, pfad };
}

/** SKU des Billbee-Artikels zu einem LEC-Artikel (nur lesen). Ohne Billbee-Verknüpfung null; ist Billbee nicht lesbar, wird abgebrochen statt einen Doppelartikel zu riskieren. */
async function billbeeSkuVon(prisma: PrismaClient, articleId: string): Promise<string | null> {
  const art = await prisma.article.findUnique({ where: { id: articleId }, select: { billbeeId: true } });
  if (!art?.billbeeId) return null;
  const { config } = await loadBillbeeConfig(prisma);
  if (!config) throw new EbayError("Billbee ist in LEC nicht eingerichtet: die SKU des bestehenden Artikels ist nicht lesbar.");
  try {
    const res = await new BillbeeClient(config, { maxRetries: 1 }).get<Record<string, unknown>>(`/products/${encodeURIComponent(art.billbeeId)}`, { lookupBy: "id" });
    const sku = String(((res?.Data ?? {}) as Record<string, unknown>).SKU ?? "").trim();
    if (!sku) throw new Error("Billbee-Artikel hat keine SKU");
    return sku;
  } catch (e) {
    throw new EbayError(`SKU des bestehenden Billbee-Artikels nicht lesbar (${msg(e)}). Aus Sicherheit vor einem Doppelartikel wird nichts eingestellt.`);
  }
}

/**
 * Nach dem Einstellen: die neue eBay-Nummer am bestehenden LEC-Artikel hinterlegen, damit Verkäufe und Historie dort weiterlaufen.
 * ebayPrice wird gesetzt, weil der Billbee-Abgleich eine eBay-Nummer nur bei Artikeln ohne ebayPrice einträgt (er trennt die Verknüpfung nicht wieder);
 * der eBay-Abgleich ordnet Angebote zuerst über die Nummer zu. Der Artikel wird wieder sichtbar (nicht ausgeblendet, nicht zum Auslisten markiert).
 */
export async function verknuepfeArtikel(prisma: PrismaClient, articleId: string, itemId: string, preis: number, now: Date): Promise<void> {
  await prisma.article.update({
    where: { id: articleId },
    data: { ebayItemId: itemId, ebayPrice: preis, ebaySalePrice: null, ebayPriceAt: now, ebayActive: true, ebayEndedAt: null, ebayListedAt: now, hidden: false, delistMarkedAt: null },
  });
}

interface Vorbereitet {
  vorlage: Vorlage;
  daten: AngebotsDaten;
  token: string;
  pfad: string | null;
  merkmaleOhneWert: string[];
}

async function bereite(prisma: PrismaClient, id: string, fetchFn: FetchFn, now: Date, mitFoto: boolean): Promise<Vorbereitet> {
  const e = await prisma.einstellEntwurf.findUnique({ where: { id } });
  if (!e) throw new EbayError("Entwurf nicht gefunden.");
  const token = await getAccessToken(prisma, fetchFn, now);
  const vid = await vorlageItemId(prisma);
  if (!vid) throw new EbayError("Kein Vorlage-Angebot gefunden. Auf der Seite eine eBay-Nummer eines aktiven Angebots als Vorlage eintragen.");
  const vorlage = await holeVorlage(token, vid, fetchFn);
  let bildUrl = e.ebayBildUrl;
  if (!bildUrl && mitFoto) {
    if (!e.foto) throw new EbayError("Zu diesem Entwurf gibt es kein Foto.");
    bildUrl = await ladeFotoHoch(token, e.titel.slice(0, 60), e.foto, e.fotoMime ?? "image/jpeg", fetchFn);
    await prisma.einstellEntwurf.update({ where: { id }, data: { ebayBildUrl: bildUrl } });
  }
  const frei = istFrei(e) ? freiDaten(e.merkmale) : null;
  if (istFrei(e) && !frei) throw new EbayError("Freier Entwurf ohne Angaben.");
  let weitereBildUrls: string[] = frei?.weitereBildUrls ?? [];
  if (frei && mitFoto && !e.ebayBildUrl) weitereBildUrls = [];
  const extra = frei ? json<string[]>(e.weitereFotos, []) : [];
  if (frei && mitFoto && weitereBildUrls.length < extra.length) {
    weitereBildUrls = [];
    for (const b64 of extra) weitereBildUrls.push(await ladeFotoHoch(token, e.titel.slice(0, 60), new Uint8Array(Buffer.from(b64, "base64")), "image/jpeg", fetchFn));
    await prisma.einstellEntwurf.update({ where: { id }, data: { merkmale: JSON.stringify({ frei: { ...frei, weitereBildUrls } }) } });
  }
  let kartenzustand: string;
  let gesetzt: { name: string; wert: MerkmalWert }[];
  let ohneWert: string[];
  if (frei) {
    kartenzustand = EBAY_KARTENZUSTAND[e.zustand as CardCondition] ?? EBAY_KARTENZUSTAND.NM;
    ({ gesetzt, ohneWert } = merkmaleFuerFrei(vorlage, frei.merkmale, kartenzustand));
  } else {
    const r = (await berechneKarten([{ code: e.code, seltenheit: e.seltenheit ?? "", name: e.name, auflage: e.auflage, zustand: e.zustand, pack: e.pack }])).karten[0] as { artikelmerkmale?: import("./artikelmerkmale").Artikelmerkmale };
    if (!r.artikelmerkmale) throw new EbayError("Artikelmerkmale nicht berechenbar (Set-Code prüfen).");
    kartenzustand = r.artikelmerkmale.ebayZustand.kartenzustand;
    ({ gesetzt, ohneWert } = merkmaleFuerAngebot(vorlage, r.artikelmerkmale));
  }
  const shop = await shopKategorieId(token, e.titel, e.shopKategorie, fetchFn);
  const sku = !frei && verknuepfbar(e.schonDa, e.verknuepfArtikelId, e.pack) ? await billbeeSkuVon(prisma, e.verknuepfArtikelId!) : null;
  return {
    vorlage,
    token,
    pfad: shop.pfad,
    merkmaleOhneWert: ohneWert,
    daten: {
      titel: e.titel,
      preis: e.preis,
      menge: e.menge,
      kartenzustand,
      preisvorschlag: frei?.preisvorschlag === true,
      beschreibung: e.beschreibung ?? STANDARD_BESCHREIBUNG_HTML,
      bildUrl: bildUrl ?? "",
      weitereBildUrls,
      steuersatz: e.steuersatz === "keine" ? "keine" : "19",
      shopKategorieId: shop.id,
      merkmale: gesetzt,
      sku,
      uuid: uuidFuer(e.id),
    },
  };
}

export interface PruefErgebnis {
  ok: boolean;
  meldung?: string;
}

/** Prüfaufruf bei eBay (legt nichts an): Foto hochladen (einmal), Gebühren und Warnungen holen, Entwurf auf „geprueft“ setzen. */
/**
 * Hängengebliebene „sendet“-Einträge (Serverneustart mitten im Einstellen, älter als 3 Minuten): erst bei eBay nachsehen, ob das Angebot schon
 * online ist (dann als eingestellt übernehmen), sonst als Fehler zurück auf „erneut prüfen“. Doppelt anlegen geht nicht (UUID je Entwurf).
 */
export async function repariereHaengende(prisma: PrismaClient, fetchFn: FetchFn = fetch, jetzt: Date = new Date(), minuten = 3): Promise<number> {
  // Beim Serverstart minuten=0: in einem frisch gestarteten Prozess kann nichts mehr senden, alles „sendet“ ist von einem Neustart unterbrochen.
  const alt = await prisma.einstellEntwurf.findMany({ where: { status: "sendet", updatedAt: { lt: new Date(jetzt.getTime() - minuten * 60_000) } } });
  if (alt.length === 0) return 0;
  let aktive: Awaited<ReturnType<typeof fetchActiveListings>> | null = null;
  try {
    aktive = await fetchActiveListings(await getAccessToken(prisma, fetchFn, jetzt), fetchFn);
  } catch {
    aktive = null;
  }
  // eBay nicht erreichbar: nichts ändern (der Eintrag bleibt „sendet“, der nächste Takt versucht es erneut); sonst könnte ein online gegangenes Angebot als Fehler gelten.
  if (!aktive) return 0;
  for (const e of alt) {
    const treffer = findeAktiveDoppelte(aktive, e);
    if (treffer.length > 0) await prisma.einstellEntwurf.updateMany({ where: { id: e.id, status: "sendet" }, data: { status: "gesendet", ebayItemId: treffer[0].itemId, gesendetAt: jetzt, fehler: null } });
    else await prisma.einstellEntwurf.updateMany({ where: { id: e.id, status: "sendet" }, data: { status: "fehler", pruefStand: null, fehler: "Unterbrochen (Neustart?) und bei eBay nicht gefunden: bitte erneut prüfen und einstellen." } });
  }
  return alt.length;
}

let pruefKette: Promise<unknown> = Promise.resolve();
/** Neue Entwürfe im Hintergrund nacheinander bei eBay prüfen (Chris muss nicht auf die Prüfung warten). */
export function pruefeImHintergrund(prisma: PrismaClient, ids: string[]): void {
  for (const id of ids) pruefKette = pruefKette.then(() => pruefeEntwurf(prisma, id).catch(() => undefined));
}

export async function pruefeEntwurf(prisma: PrismaClient, id: string, fetchFn: FetchFn = fetch, now: Date = new Date()): Promise<PruefErgebnis> {
  const e = await prisma.einstellEntwurf.findUnique({ where: { id } });
  if (!e) return { ok: false, meldung: "Entwurf nicht gefunden." };
  if (!["entwurf", "geprueft", "fehler"].includes(e.status)) return { ok: false, meldung: `Status „${e.status}“: nichts zu prüfen.` };
  const f = preisPruefen(e.preis);
  if (f) return { ok: false, meldung: f };
  try {
    const b = await bereite(prisma, id, fetchFn, now, true);
    const doppelt = istFrei(e) ? [] : findeAktiveDoppelte(await fetchActiveListings(b.token, fetchFn), e);
    if (doppelt.length) throw new EbayError(doppeltMeldung(doppelt));
    if (!b.daten.shopKategorieId && b.pfad) throw new EbayError(`Shop-Kategorie „${b.pfad}“ gibt es im eBay-Shop nicht (im Cockpit anlegen oder einen anderen Pfad wählen).`);
    const p = await pruefeAngebot(b.token, b.vorlage, b.daten, fetchFn);
    const frisch = await prisma.einstellEntwurf.findUniqueOrThrow({ where: { id } });
    await prisma.einstellEntwurf.update({
      where: { id },
      data: {
        status: "geprueft",
        fehler: null,
        pruefStand: pruefStandVon(frisch),
        pruefung: JSON.stringify({
          at: now.toISOString(),
          gebuehren: p.gebuehren,
          warnungen: p.warnungen,
          vorlageItemId: b.vorlage.itemId,
          vorlageKategorie: b.vorlage.kategorieName ?? b.vorlage.kategorieId,
          shopKategorie: b.pfad,
          merkmale: b.daten.merkmale,
          merkmaleOhneWert: b.merkmaleOhneWert,
        }),
      },
    });
    return { ok: true };
  } catch (err) {
    await prisma.einstellEntwurf.update({ where: { id }, data: { status: "fehler", fehler: msg(err), pruefung: null, pruefStand: null } });
    return { ok: false, meldung: msg(err) };
  }
}

export interface SendeErgebnis {
  ok: boolean;
  itemId?: string;
  meldung?: string;
}

/**
 * Wirklich bei eBay einstellen. Nur wenn der Entwurf „geprueft“ ist UND sich seither nichts geändert hat. Der Wechsel auf „sendet“ ist
 * atomar (zweiter Klick geht ins Leere); zusätzlich trägt das Angebot einen UUID, mit dem eBay Doppelanlagen ablehnt.
 * `trotzdemNeu`: nötig, wenn es die Karte schon gibt (sonst lieber Menge am bestehenden Artikel erhöhen).
 */
/** Anzeigensatz neu eingestellter Karten (Chris 28.12.: erstmal 7 %). Best effort: schlägt es fehl, ist das Angebot trotzdem online. */
export { NEU_ANZEIGENSATZ };
export async function setzeNeuSatz(prisma: PrismaClient, itemId: string, titel: string, preis: number | null, fetchFn: FetchFn = fetch): Promise<string> {
  const satzNeu = startsatzFuerPreis(preis);
  try {
    const erg = await setzeSaetze(prisma, [{ listingId: itemId, satz: satzNeu, name: titel }], { wer: "Karten einstellen", fetchFn });
    const x = erg.eintraege[0];
    if (!x || x.status === "fehler" || x.status === "blockiert") return `Anzeigensatz ${satzNeu} % konnte nicht gesetzt werden (${x?.hinweis ?? "keine Antwort"}).`;
    return `Anzeigensatz ${satzNeu} % gesetzt.`;
  } catch (err) {
    return `Anzeigensatz ${satzNeu} % konnte nicht gesetzt werden (${msg(err)}).`;
  }
}

export async function sendeEntwurf(prisma: PrismaClient, id: string, trotzdemNeu: boolean, fetchFn: FetchFn = fetch, now: Date = new Date(), hintergrund = false): Promise<SendeErgebnis> {
  const e = await prisma.einstellEntwurf.findUnique({ where: { id } });
  if (!e) return { ok: false, meldung: "Entwurf nicht gefunden." };
  if (e.status === "gesendet") return { ok: true, itemId: e.ebayItemId ?? undefined, meldung: "Schon eingestellt." };
  if (e.status !== "geprueft") return { ok: false, meldung: "Erst prüfen: nur geprüfte Entwürfe lassen sich einstellen." };
  if (!pruefStandGilt(e)) return { ok: false, meldung: "Der Entwurf wurde nach dem Prüfen geändert. Bitte noch einmal prüfen." };
  const preisFehler = preisPruefen(e.preis);
  if (preisFehler) return { ok: false, meldung: preisFehler };
  if (nameGesperrt(e)) return { ok: false, meldung: "Kein eigener deutscher Name: bitte den Namen eintragen oder „Name stimmt so“ bestätigen." };
  const schon = aktiveGleicherPack(e.schonDa, e.pack, { code: e.code, seltenheit: e.seltenheit });
  if (schon.length > 0 && !trotzdemNeu) return { ok: false, meldung: "Diese Karte gibt es schon. Besser die Menge am bestehenden Artikel erhöhen; sonst ausdrücklich „trotzdem neues Angebot“ bestätigen." };
  const claim = await prisma.einstellEntwurf.updateMany({ where: { id, status: "geprueft", pruefStand: e.pruefStand }, data: { status: "sendet" } });
  if (claim.count !== 1) return { ok: false, meldung: "Wird gerade eingestellt oder wurde geändert." };
  const ausfuehren = async (): Promise<SendeErgebnis> => {
  const t0 = Date.now();
  const phasen: string[] = [];
  const lap = (n: string, von: number) => phasen.push(`${n} ${Date.now() - von} ms`);
  try {
    const tok = getAccessToken(prisma, fetchFn, now);
    const tB = Date.now();
    // Vorbereitung und frische Dubletten-Prüfung laufen gleichzeitig (die Prüfung bleibt vor dem Einstellen Pflicht).
    const [b, aktive] = await Promise.all([bereite(prisma, id, fetchFn, now, false), tok.then((t) => fetchActiveListings(t, fetchFn))]);
    lap("Vorbereitung und Dublettenprüfung", tB);
    if (!b.daten.bildUrl) throw new EbayError("Foto fehlt: bitte erst prüfen.");
    // Frische Prüfung direkt vor dem Einstellen: ist die Karte inzwischen bei eBay aktiv (auch von Hand eingestellt), wird gesperrt.
    const doppelt = istFrei(e) ? [] : findeAktiveDoppelte(aktive, e);
    if (doppelt.length) throw new EbayError(doppeltMeldung(doppelt));
    if (!b.daten.shopKategorieId && b.pfad) throw new EbayError(`Shop-Kategorie „${b.pfad}“ nicht gefunden.`);
    const tE = Date.now();
    const r = await stelleEin(b.token, b.vorlage, b.daten, fetchFn);
    lap("AddFixedPriceItem", tE);
    await prisma.einstellEntwurf.update({ where: { id }, data: { status: "gesendet", ebayItemId: r.itemId, gesendetAt: now, fehler: null } });
    let hinweis = r.schonAngelegt ? "Das Angebot war bei eBay schon angelegt." : undefined;
    if (e.verknuepfArtikelId && verknuepfbar(e.schonDa, e.verknuepfArtikelId, e.pack)) {
      try {
        await verknuepfeArtikel(prisma, e.verknuepfArtikelId, r.itemId, e.preis, now);
        hinweis = `${hinweis ? `${hinweis} ` : ""}Neue eBay-Nummer am bestehenden Artikel hinterlegt.`;
      } catch (err) {
        hinweis = `Eingestellt, aber die Verknüpfung mit dem alten Artikel ist fehlgeschlagen (${msg(err)}). Bitte melden.`;
      }
    }
    const tS = Date.now();
    const satz = await setzeNeuSatz(prisma, r.itemId, e.titel, e.preis, fetchFn);
    lap("Anzeigensatz", tS);
    hinweis = `${hinweis ? `${hinweis} ` : ""}${satz}`;
    console.log(`[einstellen] ${e.code} gesamt ${Date.now() - t0} ms: ${phasen.join(", ")}`);
    if (hintergrund) {
      const frisch = await prisma.einstellEntwurf.findUnique({ where: { id }, select: { hinweise: true } });
      await prisma.einstellEntwurf.update({ where: { id }, data: { hinweise: JSON.stringify([...json<string[]>(frisch?.hinweise ?? null, []), hinweis]) } }).catch(() => undefined);
    }
    return { ok: true, itemId: r.itemId, meldung: hinweis };
  } catch (err) {
    await prisma.einstellEntwurf.update({ where: { id }, data: { status: "fehler", fehler: msg(err), pruefStand: null } });
    return { ok: false, meldung: msg(err) };
  }
  };
  if (hintergrund) {
    // Sofort zurück: das Einstellen läuft im Hintergrund weiter, die Seite sieht den Status „sendet“ und dann „gesendet“ oder „fehler“.
    void ausfuehren().catch((err) => console.error("[einstellen] Hintergrundlauf", msg(err)));
    return { ok: true, meldung: "Angenommen, wird eingestellt." };
  }
  return ausfuehren();
}


/**
 * Frische Namensprüfung und Version-Hinweise für einen offenen Entwurf (die Entwürfe vom 27.12. kamen vor dieser Prüfung).
 * Ändert weder Preis, Titel noch Menge; ersetzt nur die Hinweiszeilen zum Namen und zur Seltenheit und füllt die Cardmarket-Versionen nach.
 */
/**
 * Fehlt dem Katalog der deutsche Name (er liefert dann den englischen), gilt der Name aus bestehenden LEC-Artikeln mit demselben Code
 * (Chris 28.12.: immer der deutsche Name). Bevorzugt der Name mit einem Verkauf, sonst der häufigste.
 */
export function deutscherNameAusLec(name: string, code: string, seltenheit: string | null, schonDa: { titel: string; letzterVerkauf?: unknown }[]): string | null {
  if (!/^[\x00-\x7F]+$/.test(name)) return null;
  const zaehler = new Map<string, number>();
  for (const a of schonDa) {
    const n = nameAusTitel(a.titel, code, seltenheit ?? rarityFromTitle(a.titel) ?? "");
    if (!n || n === name || /^[\x00-\x7F]+$/.test(n) && n.toLowerCase() === name.toLowerCase()) continue;
    zaehler.set(n, (zaehler.get(n) ?? 0) + (a.letzterVerkauf ? 2 : 1));
  }
  return [...zaehler.entries()].sort((x, y) => y[1] - x[1])[0]?.[0] ?? null;
}

export async function aktualisiereHinweise(prisma: PrismaClient, id: string): Promise<{ ok: boolean; meldung?: string }> {
  const e = await prisma.einstellEntwurf.findUnique({ where: { id } });
  if (!e) return { ok: false, meldung: "Entwurf nicht gefunden." };
  if (!["entwurf", "geprueft", "fehler"].includes(e.status) || istFrei(e)) return { ok: true };
  const r = (await berechneKarten([{ code: e.code, seltenheit: e.seltenheit ?? "", name: e.name, auflage: e.auflage, zustand: e.zustand, pack: e.pack, ek: e.ek ?? undefined }])).karten[0] as Record<string, unknown>;
  if (r.fehler) return { ok: false, meldung: String(r.fehler) };
  const mine = (h: string) => h.startsWith("Gibt es schon") || h.startsWith("Früher eingestellt") || h.startsWith("War schon einmal eingestellt") || h.startsWith("Bei eBay aktiv in anderer Packgröße") || h.startsWith("Bei eBay aktiv in anderer Seltenheit") || h.startsWith("Den Namen „") || h.startsWith("EK fehlt") || h.startsWith("Seltenheit nicht sicher") || h.startsWith("Der Name auf dem Foto") || h.startsWith("Name auf dem Foto weicht");
  const neu = (r.hinweise as string[]).filter(mine);
  const alt = json<string[]>(e.hinweise, []).filter((h) => !mine(h));
  // Katalogname zum Code gilt (Chris 28.12.): Name und Titel nachziehen.
  const katalogName = String(r.name ?? "");
  const lecName = deutscherNameAusLec(katalogName || e.name, e.code, e.seltenheit, (r.schonDa as { titel: string; letzterVerkauf?: unknown }[] | undefined) ?? []);
  const nameWahl = lecName ?? katalogName;
  const nameNeu = nameWahl && nameWahl !== e.name ? nameWahl : null;
  const mk = json<Record<string, unknown>>(e.merkmale, {});
  const unsicher = new Set(json<string[]>(e.unsicher, []));
  if (r.seltenheitUnsicher) unsicher.add("seltenheit");
  const bestaetigt = json<{ nameBestaetigt?: string }>(e.merkmale, {}).nameBestaetigt === (nameNeu ?? e.name).trim();
  if (r.nameFehlt && !nameNeu && !bestaetigt) unsicher.add("name");
  else unsicher.delete("name");
  await prisma.einstellEntwurf.update({
    where: { id },
    data: { schonDa: JSON.stringify(r.schonDa ?? []), ...(nameNeu ? { name: nameNeu, titel: e.titel.includes(e.name) ? e.titel.replace(e.name, nameNeu) : e.titel } : {}), hinweise: JSON.stringify([...alt, ...neu]), unsicher: JSON.stringify([...unsicher]), merkmale: JSON.stringify({ ...mk, alternativen: r.alternativen, cardmarket: mk.cardmarket ?? r.cardmarket }) },
  });
  return { ok: true };
}


/**
 * Versionsliste (Cardmarket-Alternativen) eines offenen Entwurfs neu rechnen (Chris 29.12.: alte Listen hatten zwei Expansionen gemischt
 * oder waren auf 12 gekürzt). Fasst Preis, Titel, Menge, Seltenheit, Marktwert und Prüfstand NICHT an, ersetzt nur `merkmale.alternativen`.
 */
export async function aktualisiereVersionen(prisma: PrismaClient, id: string): Promise<boolean> {
  const e = await prisma.einstellEntwurf.findUnique({ where: { id } });
  if (!e || istFrei(e) || !["entwurf", "geprueft", "fehler"].includes(e.status)) return false;
  const mk = json<Record<string, unknown> & { cardmarket?: { idProduct?: number | null } }>(e.merkmale, {});
  const idProduct = mk.cardmarket?.idProduct ?? null;
  const r = (await berechneKarten([{ code: e.code, seltenheit: e.seltenheit ?? "", name: e.name, auflage: e.auflage, zustand: e.zustand, pack: e.pack, ek: e.ek ?? undefined, ...(idProduct != null ? { cmProdukt: idProduct } : {}) }])).karten[0] as Record<string, unknown>;
  if (r.fehler || !Array.isArray(r.alternativen)) return false;
  await prisma.einstellEntwurf.update({ where: { id }, data: { merkmale: JSON.stringify({ ...mk, alternativen: r.alternativen, alternativenV: 2 }) } });
  return true;
}
