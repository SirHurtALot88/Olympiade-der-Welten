import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { fakeEbay } from "../ebay/fakeEbayKampagnen";
import { LEC_KAMPAGNE_NAME } from "../ebay/anzeigenSetzen";

const uebernehme = vi.fn(async () => ({ ok: false as const, status: 409, fehler: "schon übernommen" }));
vi.mock("./regelwerkLoad", () => ({ uebernehmeRunde: (...a: unknown[]) => (uebernehme as (...x: unknown[]) => unknown)(...a) }));
vi.mock("../ebay/adsSync", () => ({ isEbayConnected: async () => true }));
vi.mock("../ebay/oauth", async (orig) => ({ ...(await orig<typeof import("../ebay/oauth")>()), getAccessToken: async () => "tok" }));

import {
  automatikPlan,
  ladeAlleZiele,
  ladeAnzeigenSetzenStand,
  LEERER_STAND,
  runAnzeigenAutomatikIfDue,
  setzeAlleJetzt,
  setzeAutomatik,
  uebernehmeAlteKampagne,
  vorschauAlle,
  anzeigenSetzenZusammenfassung,
  type AutomatikState,
} from "./anzeigenAutomatik";

const an: AutomatikState = { ...LEERER_STAND, automatik: true, ersterLaufAm: "2026-12-14T09:00:00Z" };
// 2026-12-14 ist ein Montag; Berlin = UTC+1.
const MO_10 = new Date("2026-12-14T09:30:00Z");
const MO_09 = new Date("2026-12-14T08:00:00Z");
const MO_08_BERLIN = new Date("2026-12-14T07:00:00Z");
const DI_NACHT = new Date("2026-12-15T02:30:00Z");
const DI_10 = new Date("2026-12-15T09:30:00Z");
const SO_10 = new Date("2026-12-13T09:30:00Z");
const MO_VORHER = new Date("2026-12-07T09:30:00Z");

describe("Automatik-Plan", () => {
  it("aus: nie etwas", () => {
    for (const d of [MO_10, DI_NACHT]) expect(automatikPlan({ ...an, automatik: false }, true, d)).toBeNull();
  });
  it("ohne eBay-Verbindung nichts", () => {
    expect(automatikPlan(an, false, MO_10)).toBeNull();
  });
  it("Montag ab 10 Uhr Berliner Zeit: Runde; vorher (6 bis 9 Uhr) nicht", () => {
    expect(automatikPlan(an, true, MO_10)).toMatchObject({ art: "runde", charge: "runde-2026-12-14" });
    expect(automatikPlan(an, true, MO_09)).toBeNull();
    expect(automatikPlan(an, true, MO_08_BERLIN)).toBeNull();
  });
  it("einmal je Runde", () => {
    expect(automatikPlan({ ...an, letzteRunde: "runde-2026-12-14" }, true, MO_10)).toBeNull();
  });
  it("nur montags und erst ab dem Start des Regelwerks", () => {
    expect(automatikPlan(an, true, DI_10)).toBeNull();
    expect(automatikPlan(an, true, SO_10)).toBeNull();
    expect(automatikPlan(an, true, MO_VORHER)).toBeNull();
  });
  it("nachts neue Angebote, einmal am Tag, erst nach dem ersten Lauf", () => {
    expect(automatikPlan(an, true, DI_NACHT)).toMatchObject({ art: "neue", tag: "2026-12-15" });
    expect(automatikPlan({ ...an, letzteNacht: "2026-12-15" }, true, DI_NACHT)).toBeNull();
    // ohne ersten Lauf: erst der erste Lauf (alle Angebote), nie zwischen 6 und 9 Uhr
    expect(automatikPlan({ ...an, ersterLaufAm: null }, true, DI_NACHT)).toMatchObject({ art: "erster" });
    expect(automatikPlan({ ...an, ersterLaufAm: null }, true, MO_08_BERLIN)).toBeNull();
  });
  it("nach einem Fehler erst nach der Wartezeit wieder", () => {
    const s = { ...an, letzterFehler: "x", letzterVersuchAt: "2026-12-14T09:00:00Z" };
    expect(automatikPlan(s, true, MO_10)).toBeNull();
    expect(automatikPlan(s, true, new Date("2026-12-14T12:30:00Z"))).toMatchObject({ art: "runde" });
  });
});

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb();
  uebernehme.mockClear();
});
afterEach(async () => {
  await db.cleanup();
});

async function artikel(n: number) {
  const out = [];
  for (let i = 1; i <= n; i++)
    out.push(await db.prisma.article.create({ data: { nameNormalized: `karte ${i}`, nameRaw: `Karte ${i}`, ebayItemId: String(900 + i), stock: i === n ? 0 : 2, ebayActive: true, currentVk: 10 } }));
  return out;
}
const f0 = () => fakeEbay([{ id: "M1", name: "Handverlesen", ads: new Map([["901", 11]]) }]);

describe("Läufe", () => {
  it("Ziele: aktive Angebote mit Bestand, Satz aus dem Verlauf, sonst 9 %", async () => {
    const [a] = await artikel(3);
    await db.prisma.adRate.create({ data: { articleId: a.id, rate: 6.5, source: "regel", batch: "runde-2026-12-14" } });
    const z = await ladeAlleZiele(db.prisma);
    expect(z.map((x) => [x.listingId, x.satz]).sort()).toEqual([["901", 6.5], ["902", 9]]);
  });
  it("Schalter aus: der Takt tut nichts (Voreinstellung seit Chris' Freigabe 12.12. an)", async () => {
    await artikel(2);
    expect((await ladeAnzeigenSetzenStand(db.prisma)).state.automatik).toBe(true);
    await setzeAutomatik(db.prisma, false);
    const f = f0();
    const r = await runAnzeigenAutomatikIfDue(db.prisma, { fetchFn: f.fetchFn, now: MO_10 });
    expect(r).toBeNull();
    expect(f.aufrufe).toHaveLength(0);
    expect(uebernehme).not.toHaveBeenCalled();
  });
  it("erster Lauf setzt alle Angebote, danach die Montags-Runde (übernehmen), nur einmal je Runde", async () => {
    await artikel(3);
    const f = f0();
    const r = await runAnzeigenAutomatikIfDue(db.prisma, { fetchFn: f.fetchFn, now: MO_10, sleep: async () => undefined });
    expect(uebernehme).not.toHaveBeenCalled();
    expect(r?.zaehler).toMatchObject({ verschoben: 1, gesetzt: 1, fehler: 0 });
    await runAnzeigenAutomatikIfDue(db.prisma, { fetchFn: f.fetchFn, now: new Date("2026-12-14T10:30:00Z"), sleep: async () => undefined });
    expect(uebernehme).toHaveBeenCalledTimes(1);
    const lec = f.kampagnen.find((k) => k.name === LEC_KAMPAGNE_NAME);
    expect([...(lec?.ads.keys() ?? [])].sort()).toEqual(["901", "902"]);
    const s = await ladeAnzeigenSetzenStand(db.prisma);
    expect(s.state).toMatchObject({ letzteRunde: "runde-2026-12-14", letzterFehler: null });
    expect(s.state.ersterLaufAm).toBeTruthy();
    const n = f.aufrufe.length;
    expect(await runAnzeigenAutomatikIfDue(db.prisma, { fetchFn: f.fetchFn, now: new Date("2026-12-14T15:00:00Z") })).toBeNull();
    expect(f.aufrufe.length).toBe(n);
  });
  it("Folge-Runde gleicht ALLE Angebote ab: geänderter Satz gesetzt, unveränderte bleiben (Review 12.12.2026)", async () => {
    const [a] = await artikel(3);
    const f = fakeEbay([{ id: "L1", name: LEC_KAMPAGNE_NAME, ads: new Map([["901", 9], ["902", 9]]) }]);
    await db.prisma.appSetting.create({ data: { key: "ebay.anzeigenSetzen.state", value: JSON.stringify(an) } });
    await db.prisma.adRate.create({ data: { articleId: a.id, rate: 7, source: "regel", batch: "runde-2026-12-14" } });
    const r = await runAnzeigenAutomatikIfDue(db.prisma, { fetchFn: f.fetchFn, now: MO_10 });
    // 903 hat keinen Bestand und ist kein Ziel.
    expect(r?.eintraege.map((e) => [e.listingId, e.status])).toEqual([["901", "aktualisiert"], ["902", "unveraendert"]]);
    expect(f.kampagnen[0].ads.get("901")).toBe(7);
    expect(f.kampagnen[0].ads.get("902")).toBe(9);
  });
  it("nachts: neue Angebote mit Startsatz 9 %, Abweichungen werden auf den LEC-Satz gebracht", async () => {
    await artikel(3);
    const f = fakeEbay([{ id: "L1", name: LEC_KAMPAGNE_NAME, ads: new Map([["901", 5]]) }]);
    await db.prisma.appSetting.create({ data: { key: "ebay.anzeigenSetzen.state", value: JSON.stringify(an) } });
    const r = await runAnzeigenAutomatikIfDue(db.prisma, { fetchFn: f.fetchFn, now: DI_NACHT });
    expect(r?.eintraege.map((e) => [e.listingId, e.status])).toEqual([["901", "aktualisiert"], ["902", "gesetzt"]]);
    expect(f.kampagnen[0].ads.get("902")).toBe(9);
    expect(f.kampagnen[0].ads.get("901")).toBe(9);
    expect(uebernehme).not.toHaveBeenCalled();
  });
  it("Fehler bleibt im Zustand, der Takt wirft nicht", async () => {
    await artikel(2);
    await db.prisma.appSetting.create({ data: { key: "ebay.anzeigenSetzen.state", value: JSON.stringify(an) } });
    const fetchFn = (async () => ({ ok: false, status: 403, text: async () => "", headers: { get: () => null } })) as unknown as typeof fetch;
    expect(await runAnzeigenAutomatikIfDue(db.prisma, { fetchFn, now: MO_10 })).toBeNull();
    const s = await ladeAnzeigenSetzenStand(db.prisma);
    expect(s.state.letzterFehler).toContain("neu mit eBay verbinden");
    expect(s.state.letzteRunde).toBeNull();
  });
  it("Vorschau ändert nichts; „Jetzt setzen“ setzt und merkt den ersten Lauf", async () => {
    await artikel(3);
    const f = f0();
    const v = await vorschauAlle(db.prisma, { fetchFn: f.fetchFn, now: MO_10 });
    expect(v.trocken).toBe(true);
    expect(f.aufrufe.filter((a) => a.methode === "POST")).toHaveLength(0);
    const r = await setzeAlleJetzt(db.prisma, "Test", { fetchFn: f.fetchFn, now: MO_10 });
    expect(r?.zaehler.fehler).toBe(0);
    expect((await ladeAnzeigenSetzenStand(db.prisma)).state.ersterLaufAm).toBeTruthy();
    const txt = anzeigenSetzenZusammenfassung(await ladeAnzeigenSetzenStand(db.prisma)).join(" ");
    expect(txt).toContain("Sätze bei eBay");
  });
});

describe("Neue Karten über LEC (Startsatz 7 %)", () => {
  const entwurf = (itemId: string, gesendetAt: Date) =>
    db.prisma.einstellEntwurf.create({ data: { status: "gesendet", code: "X-DE001", name: "Neu", titel: "Neue Karte", preis: 6.99, ebayItemId: itemId, gesendetAt } });
  it("Ziele: neue Karte ohne Verlauf startet mit 7 %, andere mit 9 %", async () => {
    await artikel(3);
    await entwurf("902", new Date("2026-12-10T10:00:00Z"));
    const z = await ladeAlleZiele(db.prisma);
    expect(z.map((x) => [x.listingId, x.satz]).sort()).toEqual([["901", 9], ["902", 7]]);
  });
  it("nachts: Startsatz 7 % kommt in den Verlauf und bleibt bei eBay stehen, Karte ohne Artikel wird nachgetragen", async () => {
    await artikel(3);
    await entwurf("902", new Date("2026-12-14T10:00:00Z"));
    await entwurf("777", new Date("2026-12-14T10:00:00Z"));
    const f = fakeEbay([{ id: "L1", name: LEC_KAMPAGNE_NAME, ads: new Map([["901", 9], ["902", 7]]) }]);
    await db.prisma.appSetting.create({ data: { key: "ebay.anzeigenSetzen.state", value: JSON.stringify(an) } });
    await runAnzeigenAutomatikIfDue(db.prisma, { fetchFn: f.fetchFn, now: DI_NACHT, sleep: async () => undefined });
    expect(f.kampagnen[0].ads.get("902")).toBe(7);
    expect(f.kampagnen[0].ads.get("777")).toBe(7);
    const a902 = await db.prisma.article.findFirstOrThrow({ where: { ebayItemId: "902" } });
    expect(await db.prisma.adRate.findMany({ where: { articleId: a902.id } })).toMatchObject([{ rate: 7, source: "start" }]);
  });
});

describe("Alte Kampagne übernehmen", () => {
  it("beendet nur die genannte regelbasierte Kampagne und setzt danach sofort alle Angebote", async () => {
    await artikel(3);
    const f = fakeEbay([{ id: "R1", name: "Alle Karten", regelbasiert: true, dynamisch: true, ads: new Map([["901", null], ["902", null]]) }]);
    // eBay gibt die Angebote nach dem Beenden verzögert frei: erster Anlegeversuch scheitert, die Wiederholung klappt.
    f.anlegenScheitertNoch["901"] = 1;
    const r = await uebernehmeAlteKampagne(db.prisma, "R1", "Test", { fetchFn: f.fetchFn, now: MO_10, sleep: async () => undefined });
    expect(r?.beendet).toBe("Alle Karten");
    expect(f.kampagnen.find((k) => k.id === "R1")?.status).toBe("ENDED");
    const lec = f.kampagnen.find((k) => k.name === LEC_KAMPAGNE_NAME);
    expect([...(lec?.ads.entries() ?? [])].sort()).toEqual([["901", 9], ["902", 9]]);
    expect(r?.ergebnis.zaehler).toMatchObject({ gesetzt: 2, fehler: 0, abweichungen: 0 });
    expect(f.aufrufe.filter((a) => a.pfad.endsWith("/end"))).toHaveLength(1);
  });
});
