import type { PrismaClient } from "@prisma/client";
import { normalizeArticleName } from "../parsing/name";
import { matchSaleBySetCode, packCountOf } from "../billbee/map";
import { rarityFromTitle } from "../market/rarity";
import { loadAliasMap } from "../pipeline/aliases";
import { getAccessToken } from "./oauth";
import { fetchActiveListings, type EbayListing } from "./trading";
import { isEbayConnected } from "./adsSync";
import { ladeEbayBilder } from "./bilder";
import { verknuepfbar } from "../einstellen/verknuepfen";
import { haltLagerwertWoechentlichFest } from "./lagerwertVerlauf";

/**
 * Direkter Abgleich der aktiven eBay-Angebote (Chris, 15.12.2026: „aktive Preisabgleiche DIREKT über eBay“).
 *
 * Quelle ist allein eBay (Trading-API `GetMyeBaySelling`, nur lesen): Angebotsnummer, Preis, Aktionspreis, Menge, Startdatum.
 * Bisher kam der „VK bei eBay“ aus dem Billbee-Artikelstamm (Billbee übernimmt bei eBay geänderte Preise nicht) und die Angebotsnummer
 * aus Billbee bzw. dem Shop-Abruf (seit Wochen mit HTTP 403 gesperrt). Folge: falsche Preise (MP22-DE209: 12,99 statt 16,99 €) und alte
 * Nummern (RA03-DE184: eBay-Fehler 17, das Angebot ist längst beendet und gelöscht).
 *
 * Zuordnung je Angebot, in dieser Reihenfolge:
 * 1. LEC-Angebotsnummer des Artikels (eindeutig).
 * 2. Name (Titel normalisiert == Artikelname, dann gelernte Namensvarianten), Pack-Menge muss passen.
 * 3. Set-Code + Seltenheit + Pack-Menge, nur wenn genau ein Artikel passt.
 * Ein Artikel, dessen gespeicherte Nummer nicht mehr aktiv ist, bekommt die Nummer des über 2./3. gefundenen aktiven Angebots
 * (protokolliert mit alter und neuer Nummer). Zwei Angebote für denselben Artikel: das mit passender Pack-Menge, sonst wird nicht geraten.
 *
 * Geschrieben wird nur am Artikel: ebayItemId, ebayPrice (Normalpreis), ebaySalePrice (Aktionspreis), ebayPriceAt, ebayActive,
 * ebayListedAt, ebayEndedAt. Nichts wird gelöscht oder ausgeblendet, bei eBay wird nichts geändert.
 */

export const ABGLEICH_KEY = "ebay.angeboteAbgleich";
/** Unter so vielen aktiven Angeboten gilt der Abruf als unvollständig: dann wird nichts als beendet markiert. */
export const MIN_ANGEBOTE_FUER_BEENDET = 100;
const LISTEN_CAP = 500;

export type AbgleichWeg = "nummer" | "name" | "alias" | "set_code";

export interface AbgleichArtikel {
  id: string;
  nameRaw: string;
  nameNormalized: string;
  packQty: number;
  setCode: string | null;
  ebayItemId: string | null;
  ebayPrice: number | null;
  ebayActive: boolean | null;
  ebayEndedAt: Date | null;
}

export interface Zuordnung {
  articleId: string;
  listing: EbayListing;
  weg: AbgleichWeg;
  /** Bisherige Nummer, wenn sie sich ändert (sonst null). */
  alteNummer: string | null;
}

export interface AbgleichPlan {
  zuordnungen: Zuordnung[];
  /** Aktive Angebote ohne passenden Artikel. */
  ohneArtikel: EbayListing[];
  /** Artikel mit Nummer, deren Angebot nicht (mehr) aktiv ist und für die kein anderes aktives Angebot gefunden wurde. */
  nichtAktiv: string[];
  /** Gesperrte alte Artikel, die die Nummer eines Angebots aus „Karten einstellen“ tragen: Nummer wieder herausnehmen. */
  entknuepfen: { articleId: string; itemId: string }[];
}

const RANG: Record<AbgleichWeg, number> = { nummer: 0, name: 1, alias: 2, set_code: 3 };

/**
 * Über „Karten einstellen“ angelegte Angebote (Chris 28.12.2026: inaktive alte Artikel nie verknüpfen, neu anlegen): je eBay-Nummer die
 * alten Artikel, die das Angebot NICHT bekommen dürfen. Solche Angebote werden nie über Name, Namensvariante oder Set-Code zugeordnet,
 * sondern nur über die Nummer, und auch dann nicht an einen der gesperrten alten Artikel. Sonst hinge das neue Angebot am alten
 * Eintrag und dessen Steuertopf (z. B. § 25a aus alten Losen) statt am Topf des Entwurfs.
 */
export type EntwurfSperren = Map<string, Set<string>>;

/** Reine Rechnung: ordnet die aktiven Angebote den Artikeln zu. */
export function planeAbgleich(listings: readonly EbayListing[], artikel: readonly AbgleichArtikel[], aliases: Map<string, string> = new Map(), entwurfSperren: EntwurfSperren = new Map()): AbgleichPlan {
  const byItem = new Map<string, AbgleichArtikel>();
  for (const a of artikel) if (a.ebayItemId) byItem.set(a.ebayItemId, a);
  const byName = new Map(artikel.map((a) => [a.nameNormalized, a]));
  const aktiveIds = new Set(listings.map((l) => l.itemId));

  type Kandidat = { articleId: string; listing: EbayListing; weg: AbgleichWeg; packPasst: boolean };
  const best = new Map<string, Kandidat>();
  const besser = (a: Kandidat, b: Kandidat) => (RANG[a.weg] !== RANG[b.weg] ? RANG[a.weg] < RANG[b.weg] : a.packPasst && !b.packPasst);
  const nehmen = (k: Kandidat) => {
    const cur = best.get(k.articleId);
    if (!cur || besser(k, cur)) best.set(k.articleId, k);
  };

  const rest: EbayListing[] = [];
  const falscheNummer = new Map<string, string>();
  for (const l of listings) {
    const perNummer = byItem.get(l.itemId);
    const sperre = entwurfSperren.get(l.itemId);
    if (sperre) {
      // Angebot aus „Karten einstellen“: nur über die Nummer, nie an einen gesperrten alten Artikel; sonst vorerst ohne Artikel.
      if (perNummer && !sperre.has(perNummer.id)) nehmen({ articleId: perNummer.id, listing: l, weg: "nummer", packPasst: true });
      continue;
    }
    const { normalized, packQty } = normalizeArticleName(l.title);
    if (perNummer) {
      // Vertauschte Nummer (Chris 02.01.2027, Tiefseetaucher RA03-DE004): trägt der Artikel die Nummer, das Angebot gehört aber nach Titel eindeutig
      // zu einem ANDEREN Artikel (gleicher Name, andere Seltenheit), bekommt dieser es; der Träger verliert die falsche Nummer (unten, entknuepfen).
      const eigentlich = byName.get(normalized);
      const ra = rarityFromTitle(perNummer.nameRaw);
      const rb = rarityFromTitle(l.title);
      if (eigentlich && eigentlich.id !== perNummer.id && perNummer.nameNormalized !== normalized && ra && rb && ra !== rb && !(eigentlich.ebayItemId && aktiveIds.has(eigentlich.ebayItemId))) {
        falscheNummer.set(perNummer.id, l.itemId);
        nehmen({ articleId: eigentlich.id, listing: l, weg: "name", packPasst: packQty === eigentlich.packQty });
        continue;
      }
      nehmen({ articleId: perNummer.id, listing: l, weg: "nummer", packPasst: true });
      continue;
    }
    // Ein Artikel, dessen eigene Nummer aktiv ist, bekommt kein zweites Angebot über den Namen.
    const frei = (a: AbgleichArtikel | undefined) => a && !(a.ebayItemId && aktiveIds.has(a.ebayItemId)) ? a : undefined;
    const perName = frei(byName.get(normalized));
    if (perName) {
      nehmen({ articleId: perName.id, listing: l, weg: "name", packPasst: packQty === perName.packQty });
      continue;
    }
    const ziel = aliases.get(normalized);
    const perAlias = ziel ? frei(byName.get(ziel)) : undefined;
    if (perAlias) {
      nehmen({ articleId: perAlias.id, listing: l, weg: "alias", packPasst: packQty === perAlias.packQty });
      continue;
    }
    rest.push(l);
  }

  // Set-Code: nur für Artikel, die noch kein Angebot haben, und nur eindeutig (ein Angebot je Artikel, Pack-Menge gleich).
  const vergeben = new Set(best.keys());
  const kandidaten = artikel.filter((a) => !vergeben.has(a.id) && a.setCode && !(a.ebayItemId && aktiveIds.has(a.ebayItemId)));
  const claims = new Map<string, EbayListing[]>();
  const ohneArtikel: EbayListing[] = [];
  for (const l of rest) {
    const id = matchSaleBySetCode(l.title, kandidaten, rarityFromTitle);
    const a = id ? kandidaten.find((c) => c.id === id) : undefined;
    if (!a || packCountOf(a.nameRaw) !== packCountOf(l.title)) {
      ohneArtikel.push(l);
      continue;
    }
    claims.set(a.id, [...(claims.get(a.id) ?? []), l]);
  }
  for (const [articleId, ls] of claims) {
    if (ls.length !== 1) {
      ohneArtikel.push(...ls); // zwei Angebote für denselben Artikel: nicht raten
      continue;
    }
    best.set(articleId, { articleId, listing: ls[0], weg: "set_code", packPasst: true });
  }

  // Angebote, die einen Artikel nur knapp verloren haben (zweites Angebot auf denselben Namen), bleiben „ohne Artikel“ sichtbar.
  const genutzt = new Set([...best.values()].map((k) => k.listing.itemId));
  for (const l of listings) if (!genutzt.has(l.itemId) && !ohneArtikel.includes(l)) ohneArtikel.push(l);

  const art = new Map(artikel.map((a) => [a.id, a]));
  const zuordnungen: Zuordnung[] = [...best.values()].map((k) => {
    const alt = art.get(k.articleId)?.ebayItemId ?? null;
    return { articleId: k.articleId, listing: k.listing, weg: k.weg, alteNummer: alt && alt !== k.listing.itemId ? alt : null };
  });
  const zugeordnet = new Set(zuordnungen.map((z) => z.articleId));
  // Ein gesperrter alter Artikel, der die Nummer eines Entwurfs-Angebots trägt, verliert sie wie bei einem beendeten Angebot.
  const gesperrt = (a: AbgleichArtikel) => !!a.ebayItemId && !!entwurfSperren.get(a.ebayItemId)?.has(a.id);
  const nichtAktiv = artikel.filter((a) => a.ebayItemId && (!aktiveIds.has(a.ebayItemId) || gesperrt(a)) && !zugeordnet.has(a.id)).map((a) => a.id);
  const entknuepfen = artikel.filter((a) => gesperrt(a) && !zugeordnet.has(a.id)).map((a) => ({ articleId: a.id, itemId: a.ebayItemId as string }));
  // Träger einer vertauschten Nummer: Nummer herausnehmen, wenn das Angebot bei dem anderen Artikel gelandet ist und er selbst kein Angebot bekam.
  for (const [articleId, itemId] of falscheNummer) {
    if (zugeordnet.has(articleId) || entknuepfen.some((x) => x.articleId === articleId)) continue;
    if (zuordnungen.some((z) => z.listing.itemId === itemId)) entknuepfen.push({ articleId, itemId });
  }
  return { zuordnungen, ohneArtikel, nichtAktiv, entknuepfen };
}

/** Normalpreis und Aktionspreis eines Angebots. Ein Aktionspreis wird nie als Normalpreis übernommen (Chris, 02.12.). */
export function preiseVon(l: EbayListing): { normal: number | null; aktion: number | null } {
  if (l.originalPrice != null && l.price != null && l.originalPrice > l.price + 0.004) return { normal: l.originalPrice, aktion: l.price };
  return { normal: l.price, aktion: null };
}

export interface NummerWechsel {
  articleId: string;
  name: string;
  alt: string;
  neu: string;
  weg: AbgleichWeg;
  at: string;
}

export interface AngebotOhneArtikel {
  itemId: string;
  title: string;
  price: number | null;
  quantity: number | null;
  /** Angebotsstart laut eBay (ISO), falls geliefert. */
  startTime?: string | null;
}

export interface AbgleichStand {
  lastAttemptAt: string | null;
  lastOkAt: string | null;
  lastError: string | null;
  angebote: number;
  zugeordnet: number;
  preiseGeaendert: number;
  nummernKorrigiert: number;
  beendet: number;
  /** Eigene eBay-Bilder im letzten Lauf: neu geladen / nicht geladen (Fehler). */
  bilderGeladen: number;
  bilderFehler: number;
  /** Letzte Nummernwechsel (neueste zuerst, höchstens 500). */
  wechsel: NummerWechsel[];
  ohneArtikel: AngebotOhneArtikel[];
}

export const LEERER_STAND: AbgleichStand = {
  lastAttemptAt: null,
  lastOkAt: null,
  lastError: null,
  angebote: 0,
  zugeordnet: 0,
  preiseGeaendert: 0,
  nummernKorrigiert: 0,
  beendet: 0,
  bilderGeladen: 0,
  bilderFehler: 0,
  wechsel: [],
  ohneArtikel: [],
};

export async function ladeAbgleichStand(prisma: PrismaClient): Promise<AbgleichStand> {
  const row = await prisma.appSetting.findUnique({ where: { key: ABGLEICH_KEY } });
  if (!row) return LEERER_STAND;
  try {
    return { ...LEERER_STAND, ...(JSON.parse(row.value) as Partial<AbgleichStand>) };
  } catch {
    return LEERER_STAND;
  }
}

async function speichereStand(prisma: PrismaClient, s: AbgleichStand): Promise<void> {
  const value = JSON.stringify(s);
  await prisma.appSetting.upsert({ where: { key: ABGLEICH_KEY }, create: { key: ABGLEICH_KEY, value }, update: { value } });
}

/** War der letzte direkte Abgleich erfolgreich und jünger als `maxAgeMs`? Dann fasst der alte Shop-Abruf Preise und Nummern nicht mehr an. */
export async function direkterAbgleichAktiv(prisma: PrismaClient, now: Date = new Date(), maxAgeMs = 26 * 3_600_000): Promise<boolean> {
  const s = await ladeAbgleichStand(prisma);
  return !!s.lastOkAt && now.getTime() - Date.parse(s.lastOkAt) < maxAgeMs;
}

const runden = (n: number) => Math.round(n * 100) / 100;

/**
 * Gesperrte alte Artikel je eingestelltem Entwurfs-Angebot: alle Treffer aus „Gibt es schon“, außer dem erlaubten Verknüpfungsziel.
 * `vorher` merkt je gesperrtem Artikel die eBay-Nummer, die er beim Anlegen des Entwurfs trug (zum Zurücksetzen).
 */
export async function ladeEntwurfSperren(prisma: PrismaClient): Promise<{ sperren: EntwurfSperren; vorher: Map<string, string | null> }> {
  const entw = await prisma.einstellEntwurf.findMany({ where: { status: "gesendet", ebayItemId: { not: null } }, select: { ebayItemId: true, schonDa: true, verknuepfArtikelId: true, titel: true } });
  // Hat der alte Eintrag genau den Namen des neuen Angebots, führt LEC Billbees neuen Artikel ohnehin unter ihm (Zuordnung über den Namen);
  // dann ist er der richtige Träger und wird nicht gesperrt (der Topf kommt aus dem Entwurf, tax/entwurfTopf.ts).
  const namen = await prisma.article.findMany({ where: { nameNormalized: { in: entw.map((e) => normalizeArticleName(e.titel).normalized) } }, select: { id: true, nameNormalized: true } });
  const sperren: EntwurfSperren = new Map();
  const vorher = new Map<string, string | null>();
  for (const e of entw) {
    let liste: { id?: string; ebayItemId?: string | null }[] = [];
    try {
      const v = JSON.parse(e.schonDa ?? "[]") as unknown;
      if (Array.isArray(v)) liste = v as { id?: string; ebayItemId?: string | null }[];
    } catch {
      /* leer */
    }
    const erlaubt = verknuepfbar(e.schonDa, e.verknuepfArtikelId) ? e.verknuepfArtikelId : null;
    const gleicherName = normalizeArticleName(e.titel).normalized;
    const traeger = new Set(namen.filter((n) => n.nameNormalized === gleicherName).map((n) => n.id));
    const ids = new Set<string>();
    for (const a of liste) {
      if (!a.id || a.id === erlaubt || traeger.has(a.id)) continue;
      ids.add(a.id);
      vorher.set(a.id, a.ebayItemId && a.ebayItemId !== e.ebayItemId ? a.ebayItemId : null);
    }
    sperren.set(e.ebayItemId as string, ids);
  }
  return { sperren, vorher };
}

/** Protokoll der herausgenommenen Nummern (nichts geht verloren: Artikel, Nummer, vorige Nummer, Zeit). */
export const ENTKNUEPFT_KEY = "einstellen.entknuepft";

/** Schreibt einen Plan in die Datenbank. Gibt die Zahlen und Nummernwechsel zurück. */
export async function wendeAbgleichAn(prisma: PrismaClient, listings: readonly EbayListing[], now: Date = new Date(), opts: { preisAenderungLoggen?: boolean } = {}) {
  const artikel = await prisma.article.findMany({
    select: { id: true, nameRaw: true, nameNormalized: true, packQty: true, setCode: true, ebayItemId: true, ebayPrice: true, ebayActive: true, ebayEndedAt: true },
  });
  const aliases = await loadAliasMap(prisma);
  const { sperren, vorher } = await ladeEntwurfSperren(prisma);
  const plan = planeAbgleich(listings, artikel, aliases, sperren);
  const art = new Map(artikel.map((a) => [a.id, a]));

  let preiseGeaendert = 0;
  const wechsel: NummerWechsel[] = [];
  const ops = [];
  for (const z of plan.zuordnungen) {
    const a = art.get(z.articleId)!;
    const { normal, aktion } = preiseVon(z.listing);
    if (normal !== null && a.ebayPrice !== null && Math.abs(a.ebayPrice - normal) > 0.004) {
      preiseGeaendert++;
      // Beim ersten Lauf stehen noch veraltete Shop-Preise in ebayPrice: das sind keine echten Preisänderungen, also nicht protokollieren.
      if (opts.preisAenderungLoggen !== false) ops.push(prisma.priceChange.create({ data: { articleId: a.id, at: now, before: a.ebayPrice, after: runden(normal) } }));
    }
    if (z.alteNummer) wechsel.push({ articleId: a.id, name: a.nameRaw, alt: z.alteNummer, neu: z.listing.itemId, weg: z.weg, at: now.toISOString() });
    const start = z.listing.startTime ? new Date(z.listing.startTime) : null;
    ops.push(
      prisma.article.update({
        where: { id: a.id },
        data: {
          ebayItemId: z.listing.itemId,
          ...(normal !== null ? { ebayPrice: runden(normal), ebaySalePrice: aktion !== null ? runden(aktion) : null, ebayPriceAt: now } : {}),
          ebayActive: true,
          ebayEndedAt: null,
          ...(start && Number.isFinite(start.getTime()) ? { ebayListedAt: start } : {}),
        },
      }),
    );
  }

  // Nicht mehr aktiv: nur bei vollständigem Abruf. Kein Ausblenden, kein Löschen; der Preis gilt nicht mehr als aktueller eBay-Preis.
  let beendet = 0;
  if (listings.length >= MIN_ANGEBOTE_FUER_BEENDET && plan.nichtAktiv.length > 0) {
    beendet = plan.nichtAktiv.length;
    ops.push(prisma.article.updateMany({ where: { id: { in: plan.nichtAktiv } }, data: { ebayActive: false, ebayPrice: null, ebaySalePrice: null } }));
    ops.push(prisma.article.updateMany({ where: { id: { in: plan.nichtAktiv }, ebayEndedAt: null }, data: { ebayEndedAt: now } }));
  }
  // Angebote aus „Karten einstellen“, die an einem gesperrten alten Artikel hingen (Chris 28.12.: nie verknüpfen, neu anlegen):
  // die vorige Nummer zurück, alles protokolliert. Nur bei vollständigem Abruf.
  if (listings.length >= MIN_ANGEBOTE_FUER_BEENDET && plan.entknuepfen.length > 0) {
    const row = await prisma.appSetting.findUnique({ where: { key: ENTKNUEPFT_KEY } });
    let log: { articleId: string; itemId: string; vorher: string | null; at: string }[] = [];
    try {
      log = row ? (JSON.parse(row.value) as typeof log) : [];
    } catch {
      log = [];
    }
    for (const x of plan.entknuepfen) {
      const alt = vorher.get(x.articleId) ?? null;
      ops.push(prisma.article.update({ where: { id: x.articleId }, data: { ebayItemId: alt } }));
      log.unshift({ articleId: x.articleId, itemId: x.itemId, vorher: alt, at: now.toISOString() });
    }
    const value = JSON.stringify(log.slice(0, 500));
    ops.push(prisma.appSetting.upsert({ where: { key: ENTKNUEPFT_KEY }, create: { key: ENTKNUEPFT_KEY, value }, update: { value } }));
  }
  // Batches, damit eine große Transaktion SQLite nicht lange sperrt.
  for (let i = 0; i < ops.length; i += 200) await prisma.$transaction(ops.slice(i, i + 200));

  return { plan, preiseGeaendert, wechsel, beendet };
}

export type AbgleichErgebnis = { ok: true; stand: AbgleichStand } | { ok: false; error: string; stand: AbgleichStand };

const LAUF_KEY = Symbol.for("lec.angeboteAbgleich.laeuft");
type LaufHalter = { [LAUF_KEY]?: boolean };

/** Holt alle aktiven Angebote direkt bei eBay und gleicht sie ab. Wirft nie. */
export async function runAngeboteAbgleich(prisma: PrismaClient, fetchFn: typeof fetch = fetch, now: Date = new Date(), imageDir?: string): Promise<AbgleichErgebnis> {
  const g = globalThis as LaufHalter;
  const vorher = await ladeAbgleichStand(prisma);
  if (g[LAUF_KEY]) return { ok: false, error: "Der Abgleich läuft gerade schon.", stand: vorher };
  g[LAUF_KEY] = true;
  let stand: AbgleichStand = { ...vorher, lastAttemptAt: now.toISOString() };
  try {
    const token = await getAccessToken(prisma, fetchFn, now);
    const listings = await fetchActiveListings(token, fetchFn);
    if (listings.length === 0) throw new Error("eBay hat keine aktiven Angebote geliefert; nichts geändert.");
    const r = await wendeAbgleichAn(prisma, listings, now, { preisAenderungLoggen: vorher.lastOkAt !== null });
    // Wöchentlicher Lagerwert der aktiven Angebote (Chris, 29.12.2026). Ein Fehler hier lässt den Abgleich nicht scheitern.
    try {
      await haltLagerwertWoechentlichFest(prisma, listings, now);
    } catch {
      /* wird beim nächsten Lauf erneut versucht */
    }
    // Eigene Bilder aus den Angeboten (Chris, 16.12.2026). Ein Fehler hier lässt den Abgleich nicht scheitern.
    let bilderGeladen = 0;
    let bilderFehler = 0;
    try {
      const dir = imageDir ?? (await import("../db/client")).resolveImageDir();
      const b = await ladeEbayBilder(prisma, r.plan.zuordnungen, dir, fetchFn, now);
      bilderGeladen = b.geladen;
      bilderFehler = b.fehler.length;
    } catch {
      bilderFehler = -1;
    }
    // Wechsel dedupliziert (gleicher Artikel, gleiche neue Nummer), neueste zuerst.
    const alle = [...r.wechsel, ...vorher.wechsel];
    const gesehen = new Set<string>();
    const wechsel = alle.filter((w) => {
      const k = `${w.articleId}:${w.neu}`;
      if (gesehen.has(k)) return false;
      gesehen.add(k);
      return true;
    });
    stand = {
      ...stand,
      lastOkAt: now.toISOString(),
      lastError: null,
      angebote: listings.length,
      zugeordnet: r.plan.zuordnungen.length,
      preiseGeaendert: r.preiseGeaendert,
      nummernKorrigiert: r.wechsel.length,
      beendet: r.beendet,
      bilderGeladen,
      bilderFehler,
      wechsel: wechsel.slice(0, LISTEN_CAP),
      ohneArtikel: r.plan.ohneArtikel.slice(0, LISTEN_CAP).map((l) => ({ itemId: l.itemId, title: l.title, price: l.price, quantity: l.quantity, startTime: l.startTime ?? null })),
    };
    await speichereStand(prisma, stand);
    // Beendete Angebote (seit mindestens einem Tag) stilllegen: Bestand in Billbee und LEC auf 0 (Chris 02.01.2027). Nur bei vollständigem Abruf; ein Fehler lässt den Abgleich nicht scheitern.
    if (listings.length >= MIN_ANGEBOTE_FUER_BEENDET) {
      try {
        await (await import("../billbee/stilllegung")).stilllegeBeendete(prisma, { now });
      } catch {
        /* wird beim nächsten Lauf erneut versucht */
      }
    }
    return { ok: true, stand };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    stand = { ...stand, lastError: error };
    await speichereStand(prisma, stand);
    return { ok: false, error, stand };
  } finally {
    g[LAUF_KEY] = false;
  }
}

/** Stündlicher Takt: läuft, wenn eBay verbunden ist und der letzte Versuch mindestens 55 Minuten her ist. */
export async function runAngeboteAbgleichIfDue(prisma: PrismaClient, fetchFn: typeof fetch = fetch, now: Date = new Date()): Promise<AbgleichErgebnis | null> {
  if (!(await isEbayConnected(prisma, now))) return null;
  const s = await ladeAbgleichStand(prisma);
  if (s.lastAttemptAt && now.getTime() - Date.parse(s.lastAttemptAt) < 55 * 60_000) return null;
  return runAngeboteAbgleich(prisma, fetchFn, now);
}

export interface OhneAngebotZeile {
  id: string;
  name: string;
  setCode: string | null;
  bestand: number;
  billbeeVk: number | null;
  ebayItemId: string | null;
  ebayEndedAt: Date | null;
  ausgeblendet: boolean;
  auslistenVorgemerkt: boolean;
}

/** Artikel mit Bestand (aktiv im Billbee-Stamm), die nach dem letzten Abgleich kein aktives eBay-Angebot haben. */
export async function ladeBestandOhneAngebot(prisma: PrismaClient): Promise<OhneAngebotZeile[]> {
  const rows = await prisma.article.findMany({
    where: { stock: { gt: 0 }, active: true, OR: [{ ebayActive: null }, { ebayActive: false }] },
    select: { id: true, nameRaw: true, setCode: true, stock: true, currentVk: true, ebayItemId: true, ebayEndedAt: true, hidden: true, delistMarkedAt: true },
    orderBy: { nameRaw: "asc" },
  });
  return rows.map((r) => ({
    id: r.id,
    name: r.nameRaw,
    setCode: r.setCode,
    bestand: r.stock,
    billbeeVk: r.currentVk,
    ebayItemId: r.ebayItemId,
    ebayEndedAt: r.ebayEndedAt,
    ausgeblendet: r.hidden,
    auslistenVorgemerkt: r.delistMarkedAt !== null,
  }));
}
