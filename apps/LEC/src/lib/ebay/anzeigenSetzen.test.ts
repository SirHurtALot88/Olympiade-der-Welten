import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { beendeAlteKampagne, klemmeSatz, ladeKampagnenStand, ladeLetztesErgebnis, ladeProtokoll, istBeendetMeldung, lecKampagne, LEC_KAMPAGNE_NAME, parseBulk, setzeSaetze, zusammenfassung } from "./anzeigenSetzen";
import { fakeEbay } from "./fakeEbayKampagnen";

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb();
});
afterEach(async () => {
  await db.cleanup();
});

const ads = (o: Record<string, number | null>) => new Map(Object.entries(o));
const opts = (f: ReturnType<typeof fakeEbay>, extra = {}) => ({ fetchFn: f.fetchFn, token: "tok", now: new Date("2026-12-14T10:00:00Z"), sleep: async () => undefined, ...extra });
const lec = (f: ReturnType<typeof fakeEbay>) => f.kampagnen.find((k) => k.name === LEC_KAMPAGNE_NAME);
const schreibend = (f: ReturnType<typeof fakeEbay>) => f.aufrufe.filter((a) => a.methode === "POST");

describe("Sätze", () => {
  it("klemmt auf 2 bis 15 und rundet auf 0,1", () => {
    expect(klemmeSatz(1)).toBe(2);
    expect(klemmeSatz(20)).toBe(20);
    expect(klemmeSatz(25)).toBe(20);
    expect(klemmeSatz(7.26)).toBe(7.3);
  });
  it("Bulk-Antwort: Teilfehler je Eintrag", () => {
    const m = parseBulk({ responses: [{ listingId: "1", statusCode: 200 }, { listingId: "2", statusCode: 400, errors: [{ message: "kaputt" }] }] }, ["1", "2", "3"]);
    expect(m.get("1")?.ok).toBe(true);
    expect(m.get("2")).toMatchObject({ ok: false, meldung: "kaputt" });
    expect(m.get("3")?.ok).toBe(false);
  });
});

describe("LEC-Kampagne", () => {
  it("legt sie an, wenn es keine gibt, und merkt die ID", async () => {
    const f = fakeEbay([]);
    const k = await lecKampagne(db.prisma, "tok", f.fetchFn, { now: new Date("2026-12-14T10:00:00Z") });
    expect(k).toMatchObject({ neu: true, name: LEC_KAMPAGNE_NAME });
    const post = f.aufrufe.find((a) => a.methode === "POST" && a.pfad === "/ad_campaign");
    expect(post?.body).toMatchObject({ campaignName: LEC_KAMPAGNE_NAME, marketplaceId: "EBAY_DE", fundingStrategy: { fundingModel: "COST_PER_SALE", bidPercentage: "9.0" } });
    expect((await db.prisma.appSetting.findUnique({ where: { key: "ebay.lecKampagneId" } }))?.value).toBe(k.id);
  });
  it("findet die laufende am Namen, legt keine zweite an", async () => {
    const f = fakeEbay([{ id: "L1", name: LEC_KAMPAGNE_NAME, ads: ads({}) }]);
    const k = await lecKampagne(db.prisma, "tok", f.fetchFn);
    expect(k).toMatchObject({ id: "L1", neu: false });
    expect(schreibend(f)).toHaveLength(0);
  });
  it("pausierte LEC-Kampagne: Fehler statt zweiter Kampagne", async () => {
    const f = fakeEbay([{ id: "L1", name: LEC_KAMPAGNE_NAME, status: "PAUSED", ads: ads({}) }]);
    await expect(lecKampagne(db.prisma, "tok", f.fetchFn)).rejects.toThrow(/pausiert/);
    expect(schreibend(f)).toHaveLength(0);
  });
});

describe("Doppel-Schutz", () => {
  it("Angebot in anderer Kampagne mit einzelnen Angeboten: erst dort löschen, dann in LEC anlegen", async () => {
    const f = fakeEbay([{ id: "M1", name: "Handverlesen", ads: ads({ "111": 11 }) }, { id: "L1", name: LEC_KAMPAGNE_NAME, ads: ads({}) }]);
    const r = await setzeSaetze(db.prisma, [{ listingId: "111", satz: 6.5 }], opts(f));
    expect(r.eintraege[0]).toMatchObject({ status: "verschoben", alt: 11, altKampagne: "Handverlesen", satz: 6.5 });
    const reihenfolge = schreibend(f).map((a) => a.pfad);
    expect(reihenfolge.indexOf("/ad_campaign/M1/bulk_delete_ads_by_listing_id")).toBeLessThan(reihenfolge.indexOf("/ad_campaign/L1/bulk_create_ads_by_listing_id"));
    expect(f.kampagnen[0].ads.has("111")).toBe(false);
    expect(lec(f)?.ads.get("111")).toBe(6.5);
    expect(r.zaehler.abweichungen).toBe(0);
  });
  it("regelbasierte Kampagne: blockiert, nichts angelegt, nichts gelöscht", async () => {
    const f = fakeEbay([{ id: "R1", name: "Alle Karten", regelbasiert: true, dynamisch: true, ads: ads({ "222": null }) }]);
    const r = await setzeSaetze(db.prisma, [{ listingId: "222", satz: 7 }], opts(f));
    expect(r.eintraege[0].status).toBe("blockiert");
    expect(r.eintraege[0].hinweis).toContain("Alle Karten");
    expect(schreibend(f).filter((a) => a.pfad.includes("bulk_"))).toHaveLength(0);
    expect(f.kampagnen[0].ads.has("222")).toBe(true);
  });
  it("Löschen scheitert: Angebot bleibt, wo es ist, wird nicht angelegt", async () => {
    const f = fakeEbay([{ id: "M1", name: "Handverlesen", ads: ads({ "111": 11 }) }, { id: "L1", name: LEC_KAMPAGNE_NAME, ads: ads({}) }]);
    f.fehler["delete:111"] = "gesperrt";
    const r = await setzeSaetze(db.prisma, [{ listingId: "111", satz: 6 }], opts(f));
    expect(r.eintraege[0].status).toBe("fehler");
    expect(r.eintraege[0].hinweis).toContain("gesperrt");
    expect(lec(f)?.ads.size).toBe(0);
    expect(f.kampagnen[0].ads.has("111")).toBe(true);
  });
  it("Anlegen nach dem Löschen scheitert: Angebot kommt zurück in die alte Kampagne", async () => {
    const f = fakeEbay([{ id: "M1", name: "Handverlesen", ads: ads({ "111": 11 }) }, { id: "L1", name: LEC_KAMPAGNE_NAME, ads: ads({}) }]);
    f.anlegenScheitertNoch["111"] = 1;
    const r = await setzeSaetze(db.prisma, [{ listingId: "111", satz: 6 }], opts(f));
    expect(r.eintraege[0].status).toBe("fehler");
    expect(r.eintraege[0].hinweis).toContain("zurück in „Handverlesen“");
    expect(f.kampagnen[0].ads.get("111")).toBe(11);
  });
  it("Rücklesen findet ein Angebot, das in zwei Kampagnen steckt", async () => {
    const f = fakeEbay([{ id: "M1", name: "Handverlesen", ads: ads({ "111": 11 }) }, { id: "L1", name: LEC_KAMPAGNE_NAME, ads: ads({ "333": 5 }) }]);
    // Abweichung simulieren: nach dem Update taucht 333 zusätzlich in der anderen Kampagne auf.
    const echt = f.fetchFn;
    let n = 0;
    const fetchFn = (async (url: string | URL, init?: RequestInit) => {
      const res = await echt(url, init);
      if (String(url).includes("bulk_update")) {
        f.kampagnen[0].ads.set("333", 9);
        n++;
      }
      return res;
    }) as typeof fetch;
    const r = await setzeSaetze(db.prisma, [{ listingId: "333", satz: 8 }], { ...opts(f), fetchFn });
    expect(n).toBe(1);
    expect(r.eintraege[0].status).toBe("aktualisiert");
    expect(r.eintraege[0].abweichung).toContain("2 Kampagnen");
    expect(r.zaehler.abweichungen).toBe(1);
  });
  it("Rücklesen findet einen falschen Satz", async () => {
    const f = fakeEbay([{ id: "L1", name: LEC_KAMPAGNE_NAME, ads: ads({ "333": 5 }) }]);
    const echt = f.fetchFn;
    const fetchFn = (async (url: string | URL, init?: RequestInit) => {
      const res = await echt(url, init);
      if (String(url).includes("bulk_update")) f.kampagnen[0].ads.set("333", 5);
      return res;
    }) as typeof fetch;
    const r = await setzeSaetze(db.prisma, [{ listingId: "333", satz: 8 }], { ...opts(f), fetchFn });
    expect(r.eintraege[0].abweichung).toContain("statt 8.0 %");
  });
});

describe("Setzen in der LEC-Kampagne", () => {
  it("aktualisiert bestehende, lässt gleiche unverändert und legt neue an (Grenzen eingehalten)", async () => {
    const f = fakeEbay([{ id: "L1", name: LEC_KAMPAGNE_NAME, ads: ads({ "1": 5, "2": 7 }) }]);
    const r = await setzeSaetze(db.prisma, [{ listingId: "1", satz: 6 }, { listingId: "2", satz: 7 }, { listingId: "3", satz: 40 }, { listingId: "4", satz: 0.5 }], opts(f));
    const st = Object.fromEntries(r.eintraege.map((e) => [e.listingId, e.status]));
    expect(st).toEqual({ "1": "aktualisiert", "2": "unveraendert", "3": "gesetzt", "4": "gesetzt" });
    expect(f.kampagnen[0].ads.get("3")).toBe(20);
    expect(f.kampagnen[0].ads.get("4")).toBe(2);
    expect(f.kampagnen[0].ads.get("1")).toBe(6);
    const upd = f.aufrufe.find((a) => a.pfad.endsWith("bulk_update_ads_bid_by_listing_id"));
    expect(upd?.body).toEqual({ requests: [{ listingId: "1", bidPercentage: "6.0" }] });
  });
  it("Teilfehler: nur das betroffene Angebot ist Fehler, die anderen laufen durch", async () => {
    const f = fakeEbay([{ id: "L1", name: LEC_KAMPAGNE_NAME, ads: ads({}) }]);
    f.fehler["create:2"] = "Preis ungültig";
    const r = await setzeSaetze(db.prisma, [{ listingId: "1", satz: 5 }, { listingId: "2", satz: 5 }, { listingId: "3", satz: 5 }], opts(f));
    expect(r.zaehler).toMatchObject({ gesetzt: 2, fehler: 1, beendet: 0 });
    expect(r.eintraege.find((e) => e.listingId === "2")?.hinweis).toContain("Preis ungültig");
  });
  it("beendete Angebote: eigener Status, kein Fehler, in LEC ebayActive=false; Preis und Bestand unberührt", async () => {
    const art = await db.prisma.article.create({ data: { nameNormalized: "beendet-a", nameRaw: "Beendet A", ebayItemId: "777", stock: 3, currentVk: 4.5, ebayActive: true } });
    const f = fakeEbay([{ id: "L1", name: LEC_KAMPAGNE_NAME, ads: ads({ "8": 5 }) }]);
    f.fehler["create:777"] = "The listing has ended.";
    f.fehler["update:8"] = "Angebot ist beendet";
    const r = await setzeSaetze(db.prisma, [{ listingId: "777", satz: 5 }, { listingId: "8", satz: 6 }, { listingId: "9", satz: 5 }], opts(f));
    expect(r.zaehler).toMatchObject({ beendet: 2, fehler: 0, gesetzt: 1 });
    expect(zusammenfassung(r)).toContain("2 beendet, übersprungen");
    expect(zusammenfassung(r)).not.toContain("Fehler");
    const a = await db.prisma.article.findUnique({ where: { id: art.id } });
    expect(a).toMatchObject({ ebayActive: false, stock: 3, currentVk: 4.5 });
  });
  it("Vorschau (trocken) markiert nichts als beendet", async () => {
    const art = await db.prisma.article.create({ data: { nameNormalized: "beendet-b", nameRaw: "Beendet B", ebayItemId: "778", stock: 1, currentVk: 2, ebayActive: true } });
    const f = fakeEbay([{ id: "L1", name: LEC_KAMPAGNE_NAME, ads: ads({}) }]);
    f.fehler["create:778"] = "listing ended";
    await setzeSaetze(db.prisma, [{ listingId: "778", satz: 5 }], opts(f, { trocken: true }));
    expect((await db.prisma.article.findUnique({ where: { id: art.id } }))?.ebayActive).toBe(true);
  });
  it("istBeendetMeldung erkennt beendet-Texte, aber keine anderen Fehler", () => {
    for (const t of ["Angebot beendet", "Das Angebot ist beendet.", "The listing has ended", "listing is no longer active", "Listing 123 is not active", "ended listing", "Item is inactive"]) expect(istBeendetMeldung(t)).toBe(true);
    for (const t of ["Preis ungültig", "HTTP 500", "keine Antwort von eBay zu diesem Angebot", "Status 400", "", null, undefined, "Bid percentage must be between 2 and 15"]) expect(istBeendetMeldung(t as string)).toBe(false);
  });
  it("teilt Bulk-Aufrufe in Pakete zu höchstens 500", async () => {
    const f = fakeEbay([{ id: "L1", name: LEC_KAMPAGNE_NAME, ads: ads({}) }]);
    const ziele = Array.from({ length: 1100 }, (_, i) => ({ listingId: String(100000 + i), satz: 5 }));
    await setzeSaetze(db.prisma, ziele, opts(f));
    const creates = f.aufrufe.filter((a) => a.pfad.endsWith("bulk_create_ads_by_listing_id"));
    expect(creates.map((c) => (c.body as { requests: unknown[] }).requests.length)).toEqual([500, 500, 100]);
    expect(f.kampagnen[0].ads.size).toBe(1100);
  });
  it("legt die Kampagne an, wenn sie fehlt, und speichert Ergebnis und Protokoll", async () => {
    const f = fakeEbay([]);
    const r = await setzeSaetze(db.prisma, [{ listingId: "1", satz: 9 }], opts(f, { wer: "Test" }));
    expect(r.kampagneNeu).toBe(true);
    expect(lec(f)?.ads.get("1")).toBe(9);
    expect((await ladeLetztesErgebnis(db.prisma))?.zaehler.gesetzt).toBe(1);
    expect((await ladeProtokoll(db.prisma))[0]).toMatchObject({ wer: "Test" });
  });
  it("Vorschau (trocken) ändert bei eBay nichts, legt nichts an und speichert nichts", async () => {
    const f = fakeEbay([{ id: "M1", name: "Handverlesen", ads: ads({ "111": 11 }) }]);
    const r = await setzeSaetze(db.prisma, [{ listingId: "111", satz: 6 }, { listingId: "5", satz: 6 }], opts(f, { trocken: true }));
    expect(r.trocken).toBe(true);
    expect(r.eintraege.map((e) => e.status)).toEqual(["verschoben", "gesetzt"]);
    expect(schreibend(f)).toHaveLength(0);
    expect(await ladeLetztesErgebnis(db.prisma)).toBeNull();
  });
  it("nurNeue lässt Angebote aus, die schon in der LEC-Kampagne stecken", async () => {
    const f = fakeEbay([{ id: "L1", name: LEC_KAMPAGNE_NAME, ads: ads({ "1": 5 }) }]);
    const r = await setzeSaetze(db.prisma, [{ listingId: "1", satz: 8 }, { listingId: "2", satz: 9 }], opts(f, { nurNeue: true }));
    expect(r.eintraege.map((e) => e.listingId)).toEqual(["2"]);
    expect(f.kampagnen[0].ads.get("1")).toBe(5);
  });
  it("waisenUebernehmen holt Angebote aus der alten Kampagne, die nicht in den Zielen stehen, mit Startsatz in die LEC-Kampagne", async () => {
    const f = fakeEbay([{ id: "M1", name: "Kampagne für Alle", ads: ads({ "7": 11, "8": 11 }) }, { id: "L1", name: LEC_KAMPAGNE_NAME, ads: ads({ "1": 5 }) }]);
    const r = await setzeSaetze(db.prisma, [{ listingId: "1", satz: 5 }], opts(f, { waisenUebernehmen: true }));
    expect(r.zaehler.verschoben).toBe(2);
    expect(f.kampagnen[0].ads.size).toBe(0);
    expect(lec(f)?.ads.get("7")).toBe(9);
    expect(r.zaehler.abweichungen).toBe(0);
  });
  it("ohne waisenUebernehmen bleiben fremde Angebote unberührt", async () => {
    const f = fakeEbay([{ id: "M1", name: "Kampagne für Alle", ads: ads({ "7": 11 }) }, { id: "L1", name: LEC_KAMPAGNE_NAME, ads: ads({}) }]);
    await setzeSaetze(db.prisma, [{ listingId: "1", satz: 5 }], opts(f));
    expect(f.kampagnen[0].ads.has("7")).toBe(true);
  });
  it("403 wird verständlich: einmal neu mit eBay verbinden", async () => {
    const fetchFn = (async () => ({ ok: false, status: 403, text: async () => "{}", headers: { get: () => null } })) as unknown as typeof fetch;
    await expect(ladeKampagnenStand("tok", fetchFn)).rejects.toThrow(/neu mit eBay verbinden/);
  });
});

describe("Alte Kampagne beenden", () => {
  it("nur per Aufruf: Setzen beendet nie eine Kampagne", async () => {
    const f = fakeEbay([{ id: "R1", name: "Alle Karten", regelbasiert: true, dynamisch: true, ads: ads({ "1": null }) }]);
    await setzeSaetze(db.prisma, [{ listingId: "1", satz: 8 }], opts(f));
    expect(f.aufrufe.some((a) => a.pfad.endsWith("/end"))).toBe(false);
    expect(f.kampagnen[0].status).toBe("RUNNING");
  });
  it("beendet auf Aufruf, protokolliert, und verweigert die LEC-Kampagne", async () => {
    const f = fakeEbay([{ id: "R1", name: "Alle Karten", regelbasiert: true, dynamisch: true, ads: ads({ "1": null }) }, { id: "L1", name: LEC_KAMPAGNE_NAME, ads: ads({}) }]);
    const r = await beendeAlteKampagne(db.prisma, "tok", "R1", f.fetchFn, { wer: "Chris" });
    expect(r.name).toBe("Alle Karten");
    expect(f.kampagnen[0].status).toBe("ENDED");
    expect((await ladeProtokoll(db.prisma))[0].text).toContain("beendet");
    await expect(beendeAlteKampagne(db.prisma, "tok", "L1", f.fetchFn)).rejects.toThrow(/nie von LEC beendet/);
    expect(f.kampagnen[1].status).toBe("RUNNING");
  });
});
