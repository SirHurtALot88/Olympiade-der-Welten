import { prisma } from "@/lib/db/client";
import { loadArticleAggregatesCached } from "@/lib/dashboard/sortimentCache";
import { shopVolumeFromAggregates } from "@/lib/dashboard/viewModel";
import { cardmarketCode } from "@/lib/dashboard/board";
import { resolveMarket } from "@/lib/market/catalog";
import { cardmarketDirektPfad } from "@/lib/market/cardmarketDirekt";
import { cardmarketPfadFuerProdukt } from "@/lib/market/catalog";
import { CONDITION_FACTOR, type CardCondition } from "@/lib/market/condition";
import { parseSetCode, rarityFromTitle } from "@/lib/market/rarity";
import { buildCardmarketSearchUrl, buildCardmarketUrl } from "@/lib/pricing/marketPrice";
import { toEnglishSetCode } from "@/lib/images/ygoprodeck";
import { baueTitel, preisVorschlag, type Auflage } from "@/lib/einstellen/einstellen";
import { einstellKatalog } from "@/lib/einstellen/katalog";
import { aktiveEbayAngebote } from "@/lib/einstellen/aktivEbay";
import { packCountOf } from "@/lib/billbee/map";
import { alternativenFuer } from "@/lib/einstellen/alternativen";
import { artikelmerkmale, steuertopfHinweis } from "@/lib/einstellen/artikelmerkmale";

/** Rechnung für „Karten einstellen“ (Titel, Merkmale, Preis, Steuertopf, schonDa), von der Abfrage-Route und den Entwürfen gemeinsam genutzt. Nur lesen. */
export class KatalogFehler extends Error {}

export const MAX_KARTEN = 60;
export interface KarteIn {
  code?: unknown;
  seltenheit?: unknown;
  name?: unknown;
  auflage?: unknown;
  zustand?: unknown;
  pack?: unknown;
  ek?: unknown;
  /** Werte der richtigen Cardmarket-Version, von Chris abgelesen (bei mehrdeutiger Version): { trend, avg1, avg7, avg30, ab? }. */
  cm?: unknown;
  /** Cardmarket-Produkt (idProduct) erzwingen, z. B. wenn Chris auf der Seite eine andere Version wählt. */
  cmProdukt?: unknown;
}

export const ZUSTAENDE = Object.keys(CONDITION_FACTOR) as CardCondition[];

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const zahl = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v.replace(",", ".")) : NaN);

export function auflageVon(v: unknown): Auflage {
  const s = text(v).toLowerCase();
  if (s.startsWith("unl")) return "Unlimited";
  if (s.startsWith("lim")) return "Limitiert";
  return "1st";
}


/** Artikel mit gleichem Kartennamen in LEC, die nicht genau diese Karte (Code + Seltenheit) sind: andere Drucke und Seltenheiten. */
export async function gleicherNameHinweise(name: string, code: string, seltenheit: string | null, aktivIds: Set<string> | null = null): Promise<string[]> {
  const n = name.trim();
  if (n.length < 4) return [];
  const treffer = await prisma.article.findMany({
    where: { nameRaw: { contains: n } },
    select: { nameRaw: true, setCode: true, stock: true, active: true, hidden: true, ebayEndedAt: true, ebayItemId: true },
    take: 40,
  });
  const andere = treffer.filter((a) => !((a.setCode ?? "").toUpperCase() === code && (!seltenheit || rarityFromTitle(a.nameRaw) === seltenheit)));
  if (andere.length === 0) return [];
  const status = (a: (typeof andere)[number]) => ((aktivIds ? !!a.ebayItemId && aktivIds.has(a.ebayItemId) : a.active && !a.hidden && !a.ebayEndedAt && a.stock > 0) ? `bei eBay aktiv, Bestand ${a.stock}` : "bei eBay nicht aktiv");
  const zeilen = andere.slice(0, 8).map((a) => `${a.nameRaw} (${status(a)})`);
  return [`Den Namen „${n}“ gibt es in LEC schon als anderen Druck oder andere Seltenheit: ${zeilen.join("; ")}${andere.length > 8 ? ` … und ${andere.length - 8} weitere` : ""}. Prüfen, dass es nicht dieselbe Karte ist.`];
}

export async function berechneKarten(karten: KarteIn[]) {
  let katalog;
  try {
    katalog = await einstellKatalog();
  } catch (e) {
    throw new KatalogFehler(`Katalog nicht ladbar: ${e instanceof Error ? e.message : "unbekannt"}`);
  }
  const { allAggregates, costSettings } = await loadArticleAggregatesCached(prisma);
  const shop = shopVolumeFromAggregates(allAggregates, costSettings);

  const aktivListe = await aktiveEbayAngebote();
  const aktivIds = aktivListe ? new Set(aktivListe.map((l) => l.itemId)) : null;

  const codes = [...new Set(karten.map((k) => text(k.code).toUpperCase()).filter(Boolean))];
  const vorhanden = codes.length
    ? await prisma.article.findMany({
        where: { setCode: { in: codes } },
        select: { id: true, nameRaw: true, setCode: true, stock: true, active: true, hidden: true, currentVk: true, ebayItemId: true, billbeeId: true, ebayEndedAt: true, delistMarkedAt: true },
      })
    : [];

  const ergebnis = await Promise.all(karten.map(async (k) => {
    const code = text(k.code).toUpperCase();
    const seltenheit = text(k.seltenheit);
    const zustandRoh = text(k.zustand).toUpperCase();
    const zustand: CardCondition = (ZUSTAENDE as string[]).includes(zustandRoh) ? (zustandRoh as CardCondition) : "NM";
    const pack = Number.isInteger(zahl(k.pack)) && zahl(k.pack) > 1 ? zahl(k.pack) : 1;
    const ekZahl = zahl(k.ek);
    const ek = Number.isFinite(ekZahl) && ekZahl > 0 ? ekZahl : null;
    const hinweise: string[] = [];
    if (!parseSetCode(code)) return { code, fehler: "Set-Code nicht lesbar (Muster SET-DE123)." };
    const seltenheitName = rarityFromTitle(`x ${seltenheit}`) ?? (seltenheit || null);
    if (!seltenheitName) hinweise.push("Seltenheit fehlt: ohne sie ist die Cardmarket-Version bei mehreren Seltenheiten nicht eindeutig.");

    const namen = katalog.namen.get(toEnglishSetCode(code)) ?? null;
    const englisch = /-EN/i.test(code);
    // Der Katalogname zum Code gilt (Chris 28.12.: „übernimm den Text wie vorgegeben, nicht wie auf dem Bild erkannt“). Der Fotoname bleibt nur, wenn der Katalog den Code nicht kennt.
    const fotoName = text(k.name);
    const katalogName = englisch ? namen?.en : namen?.de ?? namen?.en;
    // Kennt der Katalog nur den englischen Namen, gilt der eingetragene (deutsche) Name, nicht der englische.
    const nurEnglisch = !englisch && !!namen && !namen.de && !!namen.en;
    const name = (nurEnglisch && fotoName && fotoName !== namen?.en ? fotoName : katalogName) || fotoName || "";
    if (!name) hinweise.push("Kartenname unbekannt: bitte vom Foto übernehmen.");
    const norm = (x: string) => x.toLowerCase().replace(/[^a-zäöüß0-9]/g, "");
    if (!nurEnglisch && fotoName && katalogName && norm(fotoName) !== norm(katalogName) && !norm(katalogName).includes(norm(fotoName)) && !norm(fotoName).includes(norm(katalogName)))
      hinweise.push(`Der Name auf dem Foto („${fotoName}“) ist ein ganz anderer als der Katalogname zum Code („${katalogName}“): Code vermutlich falsch gelesen, bitte prüfen. Übernommen ist der Katalogname.`);
    if (!englisch && namen && !namen.de && namen.en) hinweise.push(`Kein deutscher Name im Katalog (nur „${namen.en}“): bitte den deutschen Namen vom Foto eintragen. Einstellen ist bis dahin gesperrt.`);
    const titel = baueTitel({ code, name: name || "<Name>", seltenheit: seltenheitName ?? "<Seltenheit>", zustand, auflage: auflageVon(k.auflage), pack });

    const erzwungen = Number(k.cmProdukt);
    const erzwungenPreis = Number.isInteger(erzwungen) ? katalog.index.prices.get(erzwungen) : undefined;
    const res: ReturnType<typeof resolveMarket> = erzwungenPreis
      ? { quality: "eindeutig", idProduct: erzwungen, price: erzwungenPreis, how: "seltenheit" }
      : resolveMarket(katalog.index, code, `${titel}`, katalog.rarityMap);
    const pre = parseSetCode(code)?.prefix;
    const pfad =
      cardmarketDirektPfad(code, seltenheitName) ??
      (res.quality === "eindeutig" && res.how === "seltenheit" && res.mehrere !== "mittel" && !res.edition && pre && seltenheitName ? cardmarketPfadFuerProdukt(katalog.index, res.idProduct, pre, seltenheitName) : null);
    const link = pfad
      ? buildCardmarketUrl(`https://www.cardmarket.com/de/YuGiOh/Products/Singles/${pfad}`, pack, englisch ? "EN" : "DE")
      : buildCardmarketSearchUrl(cardmarketCode(code), pack);
    let preis = null;
    const cmIn = k.cm && typeof k.cm === "object" ? (k.cm as Record<string, unknown>) : null;
    const cmWert = (key: string) => {
      const v = cmIn ? zahl(cmIn[key]) : NaN;
      return Number.isFinite(v) && v > 0 ? v : null;
    };
    const vonHand = cmIn && [cmWert("trend"), cmWert("avg1"), cmWert("avg7"), cmWert("avg30")].some((v) => v !== null);
    if (vonHand) {
      preis = preisVorschlag({ idProduct: 0, avg: null, low: cmWert("ab"), trend: cmWert("trend"), avg1: cmWert("avg1"), avg7: cmWert("avg7"), avg30: cmWert("avg30") }, { pack, zustand, ek }, costSettings, shop);
      hinweise.push("Cardmarket-Werte von Hand übergeben (abgelesen), nicht aus dem Preisführer.");
    } else if (res.quality === "eindeutig") {
      preis = preisVorschlag(res.price, { pack, zustand, ek }, costSettings, shop);
      if (!preis) hinweise.push("Cardmarket hat für diese Version keine Preise.");
    } else if (res.quality === "mehrdeutig") {
      hinweise.push(
        `Cardmarket-Version nicht eindeutig (${res.variants} Versionen, ${res.why}); Spanne der Werte ${res.trendMin ?? "?"} bis ${res.trendMax ?? "?"} €. Version über den Link prüfen, Chris Trend, Ø 1, Ø 7, Ø 30 der richtigen Version ablesen lassen und mit "cm" erneut abfragen.`,
      );
    } else hinweise.push(`Kein Cardmarket-Eintrag gefunden (${res.reason}).`);
    if (preis && !preis.spanne.margeErreichbar) hinweise.push("Der Markt gibt die 25-%-Marge nicht her (Marktdeckel): Einstieg am Deckel.");
    if (preis && preis.marktwert >= 25 && !ek) hinweise.push("Teure Karte (Marktwert ab 25 €): Marge mit EK 25 € gerechnet (Einmalverkauf); echten EK angeben, falls bekannt.");

    const gleich = vorhanden.filter((a) => (a.setCode ?? "").toUpperCase() === code);
    const gleicheSeltenheit = seltenheitName ? gleich.filter((a) => rarityFromTitle(a.nameRaw) === seltenheitName) : gleich;
    const letzterVerkauf = new Map<string, { soldAt: Date; unitPrice: number }>();
    for (const a of gleicheSeltenheit) {
      const v = await prisma.sale.findFirst({ where: { articleId: a.id }, orderBy: { soldAt: "desc" }, select: { soldAt: true, unitPrice: true } });
      if (v) letzterVerkauf.set(a.id, v);
    }
    const lecAktiv = (a: (typeof gleicheSeltenheit)[number]) => a.active && !a.hidden && !a.ebayEndedAt && a.stock > 0;
    // Maßstab ist eBay selbst: ein Artikel gilt nur als vorhanden, wenn seine eBay-Nummer in der Liste der aktiven Angebote steht.
    // Andere Packgröße (Einzelkarte gegen 3er-Pack) ist ein anderer Artikel: kein „schon da“, nur der Hinweis (Chris 29.12.).
    const ebayAktiv = (a: (typeof gleicheSeltenheit)[number]) => packCountOf(a.nameRaw) === Math.max(1, pack) && (aktivIds ? !!a.ebayItemId && aktivIds.has(a.ebayItemId) : lecAktiv(a));
    const grund = (a: (typeof gleicheSeltenheit)[number]) =>
      ebayAktiv(a) ? (aktivIds ? "bei eBay aktiv" : "in LEC aktiv (eBay-Liste nicht abrufbar)") : a.delistMarkedAt ? "bei eBay nicht aktiv, zum Auslisten markiert" : a.hidden ? "bei eBay nicht aktiv, ausgeblendet" : a.ebayEndedAt ? "bei eBay beendet" : "bei eBay nicht aktiv";
    const schonDa = gleicheSeltenheit.map((a) => {
      const v = letzterVerkauf.get(a.id);
      return {
        id: a.id,
        titel: a.nameRaw,
        bestand: a.stock,
        aktiv: ebayAktiv(a),
        ebayAktiv: ebayAktiv(a),
        vk: a.currentVk,
        ebayItemId: a.ebayItemId,
        billbeeId: a.billbeeId,
        grund: grund(a),
        letzterVerkauf: v ? { am: v.soldAt.toISOString().slice(0, 10), preis: v.unitPrice } : null,
      };
    });
    const aktivSchon = schonDa.filter((a) => a.ebayAktiv);
    if (aktivSchon.length > 0) {
      hinweise.push("Gibt es schon (bei eBay aktiv): bei gleicher Auflage und gleichem Zustand nur den Bestand am bestehenden Artikel erhöhen, kein neues Angebot.");
    } else if (schonDa.length > 0) {
      hinweise.push("Früher eingestellt, bei eBay aktuell nicht aktiv: ein neues Angebot ist richtig. Es wird ein neuer, eigener Artikel (keine Verknüpfung mit dem alten, Chris 28.12.).");
    }
    for (const a of schonDa)
      hinweise.push(
        `War schon einmal eingestellt: ${a.titel} (${a.grund}, Bestand ${a.bestand}${a.vk != null ? `, letzter Preis ${a.vk.toFixed(2).replace(".", ",")} €` : ""}${a.letzterVerkauf ? `, letzter Verkauf ${a.letzterVerkauf.am} für ${a.letzterVerkauf.preis.toFixed(2).replace(".", ",")} €` : ", nie verkauft"})${a.billbeeId && a.ebayAktiv ? `. Billbee-Artikel ${a.billbeeId} vorhanden: dessen SKU weiterverwenden, sonst entsteht ein doppelter Artikel.` : "."}`,
      );
    // Einzelkarte gegen 3er-Pack (und umgekehrt): nur gegen aktive eBay-Angebote.
    if (aktivListe) {
      const andereGroesse = aktivListe.filter((l) => l.title.toUpperCase().includes(code) && packCountOf(l.title) !== Math.max(1, pack)).slice(0, 3);
      if (andereGroesse.length > 0)
        hinweise.push(`Bei eBay aktiv in anderer Packgröße (${pack > 1 ? `du stellst ein ${pack}er-Pack ein` : "du stellst eine Einzelkarte ein"}): ${andereGroesse.map((l) => `${l.itemId} „${l.title}“`).join("; ")}.`);
    }

    // Gleicher Code in anderer Seltenheit aktiv: nur Hinweis (eigene Karte, keine Sperre).
    if (aktivListe) {
      const wunsch = seltenheitName ? rarityFromTitle(`x ${seltenheitName}`) ?? seltenheitName : null;
      const andere = aktivListe.filter((l) => l.title.toUpperCase().includes(code) && packCountOf(l.title) === Math.max(1, pack) && wunsch && rarityFromTitle(l.title) && rarityFromTitle(l.title) !== wunsch).slice(0, 3);
      if (andere.length > 0)
        hinweise.push(`Bei eBay aktiv in anderer Seltenheit (du: ${seltenheitName}): ${andere.map((l) => `${l.itemId} „${l.title}“ (als ${rarityFromTitle(l.title)})`).join("; ")}.`);
    }

    // Namensprüfung (Chris 28.12.): gibt es die Karte unter dem Namen schon, auch als anderer Druck oder in anderer Seltenheit?
    hinweise.push(...(await gleicherNameHinweise(name, code, seltenheitName, aktivIds)));

    const alt = alternativenFuer(katalog.index, katalog.rarityMap, code, res.quality === "eindeutig" ? res.idProduct : null, res.quality === "eindeutig" ? res.edition : undefined, pack, englisch);
    const seltenheiten = [...new Set(alt.map((a) => a.seltenheit ?? "unbekannt"))];

    return {
      code,
      titel,
      titelLaenge: titel.length,
      name,
      seltenheit: seltenheitName,
      zustand,
      pack,
      artikelmerkmale: artikelmerkmale({
        code,
        name,
        seltenheit: seltenheitName,
        zustand,
        auflage: auflageVon(k.auflage),
        details: katalog.details.get(toEnglishSetCode(code)) ?? null,
      }),
      steuer: steuertopfHinweis(ek),
      cardmarket: {
        qualitaet: res.quality,
        idProduct: res.quality === "eindeutig" ? res.idProduct : null,
        link,
        direktlink: !!pfad,
      },
      preis,
      alternativen: alt,
      nameFehlt: nurEnglisch && (!fotoName || fotoName === namen?.en),
      seltenheitUnsicher: alt.length > 1 && seltenheiten.length > 1,
      schonDa,
      hinweise,
    };
  }));

  return { preisfuehrerStand: katalog.preisStand, karten: ergebnis };
}
